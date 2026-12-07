const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { createInterface } = require("node:readline");
const { pipeline } = require("node:stream/promises");
const { Transform } = require("node:stream");
const { isDeepStrictEqual } = require("node:util");
const { dateAction, isSnapshotTransferDate } = require("../admin/snapshot-dates.js");
const { PREPARED, snapshotTime } = require("./snapshot-service.js");
const { RAW_FILES, SnapshotFiles, sameFile, snapshotError, validateFavorite, validateInventory } = require("./snapshot-sync.js");

const JOB_KEY = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const REQUIRED_FILES = [PREPARED, ...RAW_FILES];
const DOWNLOAD_STAGES = new Set([
  "pressure-queued", "pressure-waiting", "pressure-downloading",
  "single-queued", "single-waiting", "single-downloading", "checking", "preparing",
]);
const COMPLETE_MS = 20_000;

function matchesFiles(actual, expected) {
  return Object.entries(expected).every(([name, file]) => sameFile(actual?.[name], file));
}

function publicDownload(id, job) {
  return { id, key: job.key, initializationTime: snapshotTime(id), startedAt: job.startedAt,
    stage: job.stage, stopping: Boolean(job.stopping), ...(job.kind === "upload" ? { kind: "upload" } : {}) };
}

class DownloadStaging {
  constructor(root) {
    this.root = root;
    this.jobs = new Map();
  }

  files(key) {
    if (!JOB_KEY.test(key)) throw snapshotError("Invalid snapshot download identifier.");
    if (!this.jobs.has(key)) this.jobs.set(key, new SnapshotFiles(path.join(this.root, key)));
    return this.jobs.get(key);
  }

  keys() {
    let entries;
    try {
      entries = fs.readdirSync(this.root, { withFileTypes: true });
    } catch (error) { if (error.code !== "ENOENT") throw error; entries = []; }
    return new Set([...this.jobs.keys(), ...entries.filter((item) => item.isDirectory() && JOB_KEY.test(item.name)).map((item) => item.name)]);
  }

  discard(key) {
    fs.rmSync(this.files(key).workDir, { recursive: true, force: true });
    this.jobs.delete(key);
  }
}

class SnapshotDownloads {
  constructor(clusterSnapshots) {
    this.sync = clusterSnapshots;
    this.catalog = clusterSnapshots.catalog;
    this.workerState = clusterSnapshots.workerState;
    this.files = clusterSnapshots.files;
    this.masterStaging = new DownloadStaging(path.join(this.files.workDir, ".snapshot-downloads"));
    this.workerStaging = new DownloadStaging(path.join(this.files.workDir, ".snapshot-transfers"));
    this.processes = new Map();
    this.transfers = new Map();
    this.uploading = new Set();
    this.uploadRequests = new Map();
    this.liveUploads = new Set();
    this.activeDownload = null;
    this.closed = false;
  }

  jobs() { return this.catalog.state.downloads; }

  list() { return Object.entries(this.jobs()).map(([id, job]) => publicDownload(id, job)); }

  downloadCards() {
    const recent = Object.values(this.catalog.state.downloadResults || {})
      .filter(({ completedAt }) => !completedAt || Date.now() - completedAt < COMPLETE_MS);
    return [...this.list().filter(job => job.kind !== "upload"), ...recent];
  }

  save(id, job, snapshot, result, favorite) {
    const state = this.catalog.state;
    const downloads = { ...state.downloads };
    if (job) downloads[id] = job;
    else delete downloads[id];
    const next = { ...state, downloads };
    if (result || job?.stage === "queued") {
      const results = Object.values(state.downloadResults || {}).filter(entry => entry.id !== id
        && (!entry.completedAt || Date.now() - entry.completedAt < COMPLETE_MS));
      if (result) results.push(result);
      next.downloadResults = Object.fromEntries(results.map(entry => [entry.key, entry]));
    }
    if (snapshot) {
      next.snapshots = { ...state.snapshots, [id]: snapshot };
      if (favorite) next.favorites = { ...state.favorites, [id]: favorite };
      next.deleted = { ...state.deleted };
      delete next.deleted[id];
    }
    this.catalog.save(next);
  }

  beginUpload(date, favorite) {
    if (this.sync.cluster.software?.maintenance() || this.sync.cluster.software?.localTask) throw snapshotError("Wait for the software update to finish before uploading.");
    if (!isSnapshotTransferDate(date)) throw snapshotError("Choose a valid date other than January 1.");
    const id = `${date.replaceAll("-", "")}T0000Z`;
    const state = this.catalog.state;
    const datePrefix = `${date.replaceAll("-", "")}T`;
    if ([state.snapshots, state.downloads, state.reservations].some(entries => Object.keys(entries).some(other => other.startsWith(datePrefix)))) throw snapshotError("This date is already saved or in use.", "SNAPSHOT_IN_USE");
    const job = { key: randomUUID(), startedAt: new Date().toISOString(), kind: "upload", stage: "uploading", received: {}, updatedAt: new Date().toISOString(),
      ...(favorite != null && { favorite: validateFavorite(favorite, date) }) };
    fs.mkdirSync(this.masterStaging.files(job.key).workDir, { recursive: true });
    this.save(id, job);
    this.liveUploads.add(job.key);
    return { id, ...job };
  }

  uploadJob(key) {
    const entry = Object.entries(this.jobs()).find(([, job]) => job.key === key && job.kind === "upload");
    if (!entry) throw snapshotError("This upload no longer exists.", "SNAPSHOT_NOT_FOUND");
    return entry;
  }

  uploadResults() { return this.catalog.state.uploadResults || {}; }

  recordUploadResult(result) {
    const results = { ...this.uploadResults(), [result.key]: result };
    for (const [key, entry] of Object.entries(results)) if (entry.stage === "complete" && Date.now() - entry.completedAt > 20_000) delete results[key];
    this.catalog.save({ ...this.catalog.state, uploadResults: results });
  }

  listUploads() {
    const active = Object.entries(this.jobs()).filter(([, job]) => job.kind === "upload").map(([id, job]) => ({ id, ...job }));
    return [...active, ...Object.values(this.uploadResults()).filter(entry => entry.stage !== "complete" || Date.now() - entry.completedAt < 20_000)];
  }

  dismissUpload(key) {
    const results = { ...this.uploadResults() };
    if (!results[key]) throw snapshotError("Upload not found.", "SNAPSHOT_NOT_FOUND");
    delete results[key];
    this.catalog.save({ ...this.catalog.state, uploadResults: results });
  }

  interruptUpload(key) {
    const [id, job] = this.uploadJob(key);
    if (job.stage !== "uploading" || job.stopping) return this.uploadStatus(key);
    if (this.uploading.has(key) || Date.now() - Date.parse(job.updatedAt || job.startedAt) < 5000) return this.uploadStatus(key);
    if (job.received?.pressure && job.received?.single) return this.processUpload(key);
    for (const kind of ["pressure", "single"]) fs.rmSync(path.join(this.masterStaging.files(key).workDir, `${kind}.upload`), { force: true });
    this.save(id, { ...job, stage: "error", failedAt: "uploading", received: {}, updatedAt: new Date().toISOString(), error: "The file transfer was interrupted. Select both files again to retry." });
    return this.uploadStatus(key);
  }

  uploadStatus(key) {
    const entry = Object.entries(this.jobs()).find(([, job]) => job.key === key && job.kind === "upload");
    return entry ? { id: entry[0], ...entry[1] } : this.uploadResults()[key] || null;
  }

  async receiveUpload(key, kind, request) {
    const [id, job] = this.uploadJob(key);
    if (!["pressure", "single"].includes(kind) || !["uploading", "error"].includes(job.stage) || this.uploading.has(key)) throw snapshotError("This file cannot be uploaded now.");
    const length = Number(request.headers["content-length"]);
    if (!Number.isSafeInteger(length) || length <= 0 || length > 8 * 1024 ** 3) throw snapshotError("File must be between 1 byte and 8 GB.");
    const directory = this.masterStaging.files(key).workDir;
    const target = path.join(directory, `${kind}.upload`);
    const temporary = `${target}.part`;
    this.uploading.add(key);
    let release;
    const finished = new Promise(resolve => { release = resolve; });
    this.uploadRequests.set(key, { request, finished });
    let count = 0;
    try {
      const limit = new Transform({ transform(chunk, encoding, callback) { count += chunk.length; callback(count > length ? new Error("Upload exceeded its declared size.") : null, chunk); } });
      await pipeline(request, limit, fs.createWriteStream(temporary, { flags: "w" }));
      if (count !== length || this.jobs()[id]?.key !== key) throw new Error("Upload was interrupted.");
      fs.renameSync(temporary, target);
      this.save(id, { ...this.jobs()[id], stage: "uploading", error: null, updatedAt: new Date().toISOString(), received: { ...this.jobs()[id].received, [kind]: true } });
    } catch (error) {
      const current = this.jobs()[id];
      if (current?.key === key && !current.stopping) {
        for (const fileKind of ["pressure", "single"]) fs.rmSync(path.join(directory, `${fileKind}.upload`), { force: true });
        this.save(id, { ...current, stage: "error", failedAt: "uploading", received: {}, updatedAt: new Date().toISOString(), error: error.code === "ENOSPC" ? "The server is out of storage. Free space and select both files again to retry." : "The file transfer was interrupted. Select both files again to retry." });
      }
      throw error;
    } finally { this.uploading.delete(key); this.uploadRequests.delete(key); fs.rmSync(temporary, { force: true }); release(); }
    const current = this.jobs()[id];
    if (current?.key === key && !current.stopping && current.received?.pressure && current.received?.single) {
      try { this.processUpload(key); }
      catch (error) { this.save(id, { ...current, stage: "error", failedAt: "checking", error: error.message, updatedAt: new Date().toISOString() }); }
    }
    return this.uploadStatus(key);
  }

  processUpload(key) {
    const [id, job] = this.uploadJob(key);
    if (this.uploading.has(key) || !job.received?.pressure || !job.received?.single || !["uploading", "error"].includes(job.stage)) throw snapshotError("Upload both files before submitting.");
    const datePrefix = id.slice(0, 9);
    if ([this.catalog.state.snapshots, this.catalog.state.reservations].some(entries => Object.keys(entries).some(other => other.startsWith(datePrefix)))) throw snapshotError("This date is already saved or in use.", "SNAPSHOT_IN_USE");
    const staging = this.masterStaging.files(key);
    const python = this.sync.cluster.adminService._pythonCommand();
    if (!fs.existsSync(python)) throw snapshotError("Pipeline environment is not installed.");
    fs.rmSync(path.join(staging.workDir, id), { recursive: true, force: true });
    const script = path.join(this.sync.cluster.adminService.pipelineRoot, "scripts", "prepare_uploaded_snapshot.py");
    const child = spawn(python, [script, snapshotTime(id).slice(0, 10), path.join(staging.workDir, "pressure.upload"), path.join(staging.workDir, "single.upload"), staging.workDir], { stdio: ["ignore", "pipe", "pipe"] });
    this.save(id, { ...job, stage: "checking", error: null });
    let details = "";
    child.on("error", error => { details = error.message; });
    child.stderr.on("data", chunk => { details = (details + chunk).slice(-4000); });
    child.stdout.on("data", chunk => { if (String(chunk).includes("preparing") && this.jobs()[id]?.key === key) this.save(id, { ...this.jobs()[id], stage: "preparing" }); });
    const process = { child };
    this.processes.set(key, process);
    process.done = new Promise(resolve => child.once("close", resolve)).then(async code => {
      const current = this.jobs()[id];
      if (!current || current.key !== key || current.stopping || this.closed) return;
      if (code !== 0) throw new Error(details.trim() || "File checking or preparation failed.");
      const files = await staging.inspectSnapshot(id);
      if (!REQUIRED_FILES.every(name => files[name])) throw new Error("The prepared snapshot is incomplete.");
      if ([this.catalog.state.snapshots, this.catalog.state.reservations].some(entries => Object.keys(entries).some(other => other.startsWith(id.slice(0, 9))))) throw new Error("This date is already saved or in use.");
      if (this.jobs()[id]?.key !== key || this.jobs()[id].stopping) return;
      this.save(id, { ...current, stage: "syncing", files });
      this.sync.refresh();
    }).catch(error => {
      if (this.jobs()[id]?.key === key && !this.jobs()[id].stopping) this.save(id, { ...this.jobs()[id], failedAt: this.jobs()[id].stage, stage: "error", updatedAt: new Date().toISOString(), error: error.message });
    }).finally(() => this.processes.delete(key));
    return this.uploadStatus(key);
  }

  start(date, coverage, favorite) {
    if (!isSnapshotTransferDate(date)) throw snapshotError("Choose a valid date other than January 1.");
    const id = `${date.replaceAll("-", "")}T0000Z`;
    const state = this.catalog.state;
    const sameDate = other => other.startsWith(id.slice(0, 9));
    const tag = favorite == null ? null : validateFavorite(favorite, date);
    const queued = state.downloads[id];
    if (queued && queued.kind !== "upload") {
      if (tag && !isDeepStrictEqual(tag, queued.favorite)) {
        throw snapshotError("A download for this date is already in progress. Add the favorite from the Snapshot List once it is saved.", "SNAPSHOT_IN_USE");
      }
      return publicDownload(id, queued);
    }
    if ([state.downloads, state.snapshots, state.reservations].some(entries => Object.keys(entries).some(sameDate))) {
      throw snapshotError("This date is already saved or in use.", "SNAPSHOT_IN_USE");
    }
    const { kind } = dateAction([], date, coverage);
    if (kind === "unknown") throw snapshotError("Could not check ERA5T availability. Try again in a moment.");
    if (kind !== "download") throw snapshotError("ERA5T data is unavailable for this date.");

    const job = { key: randomUUID(), startedAt: new Date().toISOString(), stage: "queued", ...(tag && { favorite: tag }) };
    this.save(id, job);
    this.startNext();
    return publicDownload(id, this.jobs()[id] || job);
  }

  startNext() {
    if (this.closed || this.activeDownload || !this.sync.cluster.isMaster()) return;
    const pending = Object.entries(this.jobs()).filter(([, job]) => job.kind !== "upload" && job.stage && !job.files && !job.stopping);
    const next = pending.find(([, job]) => job.stage !== "queued") || pending[0];
    if (!next) return;
    const [id, job] = next;
    const staging = this.masterStaging.files(job.key);
    try {
      const child = this.sync.cluster.adminService.spawnSnapshotDownload(snapshotTime(id), staging.workDir);
      this.trackDownload(id, job, child, staging);
    } catch (error) {
      this.fail(id, job, error);
    }
  }

  trackDownload(id, job, child, staging) {
    this.activeDownload = job.key;
    const process = { child };
    this.processes.set(job.key, process);
    const lines = createInterface({ input: child.stdout });
    let details = "";
    lines.on("line", stage => {
      const current = this.jobs()[id];
      if (!this.closed && current?.key === job.key && !current.stopping && DOWNLOAD_STAGES.has(stage) && stage !== current.stage) {
        this.save(id, { ...current, stage });
      }
    });
    child.stderr.on("data", (chunk) => { details = (details + chunk).slice(-4000); });
    child.on("error", (error) => { details = error.message; });
    process.done = new Promise((resolve) => child.once("close", resolve))
      .then(async (code) => {
        const current = this.jobs()[id];
        if (this.closed || current?.key !== job.key || current.stopping) return;
        if (code !== 0) {
          if (details.trim()) console.error(`ERA5T download for ${id}: ${details.trim()}`);
          throw snapshotError(details.trim() || "ERA5T retrieval or preparation failed. Check Main’s server log for details.");
        }
        const files = await staging.inspectSnapshot(id);
        if (this.closed || this.jobs()[id] !== current) return;
        if (!REQUIRED_FILES.every((name) => files[name])) throw snapshotError("ERA5T returned an incomplete snapshot.");
        this.save(id, { ...current, stage: "syncing", files });
      }).catch((error) => {
        if (!this.closed && this.jobs()[id]?.key === job.key && !this.jobs()[id].stopping) this.fail(id, this.jobs()[id], error);
      }).catch((error) => {
        console.error(`Could not clean up the ERA5T download for ${id}: ${error.message}`);
      }).finally(() => {
        lines.close();
        this.processes.delete(job.key);
        this.activeDownload = null;
        if (!this.closed) {
          this.startNext();
          this.sync.refresh();
        }
      });
  }

  fail(id, job, error) {
    if (job.kind === "upload") this.recordUploadResult({ id, key: job.key, stage: "error", error: error.message, favorite: job.favorite });
    const result = job.kind === "upload" ? undefined : { ...publicDownload(id, job), stage: "error", error: error.message };
    this.discard(id, job, result);
  }

  discard(id, job, result) {
    if (job.files) this.files.removeStagedLinks(id, this.masterStaging.files(job.key), Object.keys(job.files));
    this.masterStaging.discard(job.key);
    this.liveUploads.delete(job.key);
    this.save(id, null, undefined, result);
  }

  async stopDownload(key) {
    const result = this.catalog.state.downloadResults?.[key];
    if (result?.stage === "error") {
      const downloadResults = { ...this.catalog.state.downloadResults };
      delete downloadResults[key];
      this.catalog.save({ ...this.catalog.state, downloadResults });
      return result;
    }
    if (!Object.values(this.jobs()).some(job => job.key === key && job.kind !== "upload")) {
      throw snapshotError("This download has already ended.", "SNAPSHOT_NOT_FOUND");
    }
    return this.stop(key);
  }

  async stop(key) {
    const found = Object.entries(this.jobs()).find(([, job]) => job.key === key);
    if (!found) throw snapshotError("This download has already ended.", "SNAPSHOT_NOT_FOUND");
    const [id, job] = found;
    if (job.stopping) return publicDownload(id, job);
    this.save(id, { ...job, stopping: true });
    const incoming = this.uploadRequests.get(key);
    if (incoming) { incoming.request.destroy(); await incoming.finished; }
    for (const { jobKey, controller } of this.transfers.values()) {
      if (jobKey === key) controller.abort();
    }
    await this.stopProcess(this.processes.get(key));
    if (this.jobs()[id]?.key === key) this.discard(id, job);
    this.sync.refresh();
    return publicDownload(id, { ...job, stopping: true });
  }

  async stopProcess(process) {
    if (!process) return;
    process.child.kill("SIGTERM");
    const force = setTimeout(() => process.child.kill("SIGKILL"), 5_000);
    force.unref();
    try { await process.done; } finally { clearTimeout(force); }
  }

  close() {
    this.closed = true;
    for (const { controller } of this.transfers.values()) controller.abort();
    for (const process of this.processes.values()) process.child.kill("SIGTERM");
  }

  recover() {
    for (const [id, job] of Object.entries(this.jobs())) {
      if (job.kind === "upload" && this.liveUploads.has(job.key) && !this.uploading.has(job.key) && job.stage === "uploading" && Date.now() - Date.parse(job.updatedAt || job.startedAt) > 30 * 1000) { this.interruptUpload(job.key); continue; }
      if (this.processes.has(job.key) || (job.kind === "upload" && this.liveUploads.has(job.key))) continue;
      if (job.stopping) this.discard(id, job);
      else if (job.kind === "upload") {
        this.recordUploadResult({ id, key: job.key, stage: "error", favorite: job.favorite, error: job.stage === "error" && job.error ? job.error : "The server restarted before the upload finished. Select both files again to retry." });
        this.discard(id, job);
      } else if (!job.files && !job.stage) this.fail(id, job, snapshotError("This download started before restart recovery was available. Start it again to download the snapshot."));
    }
    const active = new Set(Object.values(this.jobs()).map((job) => job.key));
    for (const key of this.masterStaging.keys()) {
      if (!active.has(key)) this.masterStaging.discard(key);
    }
    this.startNext();
  }

  manifests() {
    return Object.fromEntries(Object.entries(this.jobs()).filter(([, job]) => job.files && !job.stopping)
      .map(([id, { key, files }]) => [id, { key, files }]));
  }

  async reconcile(profile, peers) {
    let published = false;
    for (const [id, job] of Object.entries(this.jobs())) {
      if (!job.files || job.stopping || this.closed) continue;
      const staging = this.masterStaging.files(job.key);
      const online = () => [...this.sync.cluster.registry.values()].filter((entry) => this.sync.cluster.nodeConnected(entry));
      const ready = () => online().every((entry) => peers.some((peer) => peer.entry.profile.id === entry.profile.id
        && peer.entry.token === entry.token && peer.entry.baseUrl === entry.baseUrl
        && matchesFiles(peer.downloadInventory?.[job.key], job.files)
        && Object.entries(job.files).every(([name, expected]) => !peer.inventory[id]?.[name]
          || sameFile(peer.inventory[id][name], expected))));
      if (ready()) {
        if (!matchesFiles(await staging.inspectSnapshot(id), job.files)) {
          if (this.jobs()[id] === job) this.fail(id, job, snapshotError("The staged files failed verification."));
          continue;
        }
        try {
          await this.files.inspectSnapshot(id);
          if (this.closed || this.sync.cluster.profile !== profile || this.jobs()[id] !== job || !ready()) continue;
          this.files.installStaged(id, staging, job.files);
        }
        catch (error) {
          if (this.jobs()[id] === job) this.fail(id, job, error);
          continue;
        }
        if (job.kind === "upload") this.recordUploadResult({ id, key: job.key, stage: "complete", completedAt: Date.now() });
        this.liveUploads.delete(job.key);
        const result = job.kind === "upload" ? undefined
          : { ...publicDownload(id, job), stage: "complete", completedAt: Date.now() };
        this.save(id, null, job.files, result, job.favorite);
        this.sync.inventories.get(profile.id)[id] = job.files;
        this.masterStaging.discard(job.key);
        published = true;
      } else {
        for (const peer of peers) this.transfer(peer, id, job, staging);
      }
    }
    return published;
  }

  transfer({ entry, downloadInventory }, id, job, staging) {
    const key = `${entry.profile.id}/${job.key}`;
    if (!downloadInventory || this.transfers.has(key)) return;
    const missing = Object.entries(job.files).filter(([name, expected]) => !sameFile(downloadInventory[job.key]?.[name], expected));
    if (!missing.length) return;
    const controller = new AbortController();
    const task = (async () => {
      for (const [name, expected] of missing) {
        if (controller.signal.aborted || this.jobs()[id] !== job) return;
        await this.sync.push(entry, id, name, expected, {
          path: `/download/${job.key}${this.sync.peerFile(id, name)}`,
          source: staging.filePath(id, name), signal: controller.signal,
        });
      }
    })().catch((error) => {
      if (!controller.signal.aborted) this.sync.errors.set(entry.profile.id, error.message);
    }).finally(() => this.transfers.delete(key));
    this.transfers.set(key, { jobKey: job.key, task, controller });
  }

  validateManifests(manifests) {
    if (!manifests || typeof manifests !== "object" || Array.isArray(manifests)) throw snapshotError("Invalid download manifest.");
    return Object.fromEntries(Object.entries(manifests).map(([id, job]) => {
      if (!JOB_KEY.test(job?.key)) throw snapshotError("Invalid snapshot download identifier.");
      const files = validateInventory({ [id]: job.files })[id];
      if (!REQUIRED_FILES.every((name) => files[name])) throw snapshotError("Incomplete download manifest.");
      return [id, { key: job.key, files }];
    }));
  }

  async reconcileWorker() {
    const { downloads, snapshots } = this.workerState.state;
    const active = new Set(Object.values(downloads).map((job) => job.key));
    for (const key of this.workerStaging.keys()) {
      if (active.has(key)) continue;
      const staging = this.workerStaging.files(key);
      for (const [id, files] of Object.entries(await staging.inventory())) {
        if (!snapshots[id] || !matchesFiles(files, snapshots[id])) continue;
        await this.files.inspectSnapshot(id);
        if (this.workerState.state.snapshots[id] !== snapshots[id]) continue;
        try { this.files.installStaged(id, staging, snapshots[id]); }
        catch (error) {
          if (error.code !== "SNAPSHOT_CONFLICT") throw error;
          // Leave conflicting files in place for the normal sync status to report.
        }
      }
      this.workerStaging.discard(key);
    }
    return Object.fromEntries(await Promise.all(Object.entries(downloads).map(async ([id, job]) =>
      [job.key, await this.workerStaging.files(job.key).inspectSnapshot(id)])));
  }

  receive(key, id, name, request) {
    const job = this.workerState.state.downloads[id];
    const expected = job?.key === key && job.files[name];
    if (!expected || expected.sha256 !== request.headers["x-snapshot-sha256"] || expected.bytes !== Number(request.headers["content-length"])) {
      throw snapshotError("The transfer does not match the pending download.");
    }
    return this.workerStaging.files(key).receive(id, name, expected, request, () => {
      const current = this.workerState.state.downloads[id];
      return current?.key === key && sameFile(current.files[name], expected);
    });
  }
}

module.exports = { SnapshotDownloads };
