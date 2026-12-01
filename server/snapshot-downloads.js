const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { dateAction, isDate } = require("../admin/snapshot-dates.js");
const { PREPARED, snapshotTime } = require("./snapshot-service.js");
const { RAW_FILES, SnapshotFiles, sameFile, snapshotError, validateInventory } = require("./snapshot-sync.js");

const JOB_KEY = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const REQUIRED_FILES = [PREPARED, ...RAW_FILES];

function matchesFiles(actual, expected) {
  return Object.entries(expected).every(([name, file]) => sameFile(actual?.[name], file));
}

function publicDownload(id, job) {
  return { id, key: job.key, initializationTime: snapshotTime(id), startedAt: job.startedAt, stopping: Boolean(job.stopping) };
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
    this.error = null;
    this.closed = false;
  }

  jobs() { return this.catalog.state.downloads; }

  list() { return Object.entries(this.jobs()).map(([id, job]) => publicDownload(id, job)); }

  save(id, job, snapshot) {
    const state = this.catalog.state;
    const downloads = { ...state.downloads };
    if (job) downloads[id] = job;
    else delete downloads[id];
    const next = { ...state, downloads };
    if (snapshot) {
      next.snapshots = { ...state.snapshots, [id]: snapshot };
      next.deleted = { ...state.deleted };
      delete next.deleted[id];
    }
    this.catalog.save(next);
  }

  start(date, coverage) {
    if (!isDate(date)) throw snapshotError("Choose a valid UTC date.");
    const id = `${date.replaceAll("-", "")}T0000Z`;
    const state = this.catalog.state;
    if (state.downloads[id]) return publicDownload(id, state.downloads[id]);
    if (state.snapshots[id]) throw snapshotError("This snapshot is already saved.", "SNAPSHOT_IN_USE");
    if (state.reservations[id]) throw snapshotError("An execution is already fetching this snapshot.", "SNAPSHOT_IN_USE");
    const { kind } = dateAction([], date, coverage);
    if (kind === "unknown") throw snapshotError("Could not check ERA5T availability. Try again in a moment.");
    if (kind !== "download") throw snapshotError("ERA5T data is unavailable for this date.");

    const job = { key: randomUUID(), startedAt: new Date().toISOString() };
    const staging = this.masterStaging.files(job.key);
    this.save(id, job);
    let child;
    try {
      child = this.sync.cluster.adminService.spawnSnapshotDownload(job.key, snapshotTime(id), staging.workDir);
    } catch (error) {
      this.discard(id, job);
      throw error;
    }
    this.error = null;
    const process = { child };
    this.processes.set(job.key, process);
    let details = "";
    child.stderr.on("data", (chunk) => { details = (details + chunk).slice(-4000); });
    child.on("error", (error) => { details = error.message; });
    process.done = new Promise((resolve) => child.once("close", resolve))
      .then(async (code) => {
        const current = this.jobs()[id];
        if (this.closed || current?.key !== job.key || current.stopping) return;
        if (code !== 0) {
          if (details.trim()) console.error(`ERA5T download for ${id}: ${details.trim()}`);
          throw snapshotError("ERA5T retrieval or preparation failed. Check Main’s server log for details.");
        }
        const files = await staging.inspectSnapshot(id);
        if (this.closed || this.jobs()[id] !== current) return;
        if (!REQUIRED_FILES.every((name) => files[name])) throw snapshotError("ERA5T returned an incomplete snapshot.");
        this.save(id, { ...job, files });
      }).catch((error) => {
        if (this.jobs()[id]?.key === job.key && !this.jobs()[id].stopping) this.fail(id, job, error);
      }).catch((error) => {
        console.error(`Could not clean up the ERA5T download for ${id}: ${error.message}`);
      }).finally(() => {
        this.processes.delete(job.key);
        if (!this.closed) this.sync.refresh();
      });
    return publicDownload(id, job);
  }

  fail(id, job, error) {
    this.error = `${snapshotTime(id)} · ${error.message}`;
    this.discard(id, job);
  }

  discard(id, job) {
    if (job.files) this.files.removeStagedLinks(id, this.masterStaging.files(job.key), Object.keys(job.files));
    this.masterStaging.discard(job.key);
    this.save(id, null);
  }

  async stop(key) {
    const found = Object.entries(this.jobs()).find(([, job]) => job.key === key);
    if (!found) throw snapshotError("This download has already ended.", "SNAPSHOT_NOT_FOUND");
    const [id, job] = found;
    if (job.stopping) return publicDownload(id, job);
    this.save(id, { ...job, stopping: true });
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
      if (this.processes.has(job.key)) continue;
      if (job.stopping) this.discard(id, job);
      else if (!job.files) this.fail(id, job, snapshotError("The server stopped before the snapshot was downloaded."));
    }
    const active = new Set(Object.values(this.jobs()).map((job) => job.key));
    for (const key of this.masterStaging.keys()) {
      if (!active.has(key)) this.masterStaging.discard(key);
    }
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
        this.save(id, null, job.files);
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
