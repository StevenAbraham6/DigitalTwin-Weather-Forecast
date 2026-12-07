const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { Readable } = require("node:stream");
const { pipeline } = require("node:stream/promises");
const { isDeepStrictEqual } = require("node:util");
const { executionDateAction } = require("../admin/snapshot-dates.js");
const { PREPARED, snapshotTime } = require("./snapshot-service.js");
const { SnapshotDownloads } = require("./snapshot-downloads.js");
const { SnapshotCatalog, SnapshotFiles, sameFile, snapshotError, validateFavorite, validateFavorites, validateInventory } = require("./snapshot-sync.js");

const ROUTE = "/api/cluster/snapshot-sync";
const TRANSFER_TIMEOUT = 5 * 60_000;

class ClusterSnapshots {
  constructor(cluster, requestJson) {
    this.cluster = cluster;
    this.requestJson = requestJson;
    this.files = new SnapshotFiles(cluster.adminService.workDir);
    this.catalog = new SnapshotCatalog(path.join(cluster.dataRoot, "snapshot-catalog.json"));
    this.workerState = new SnapshotCatalog(path.join(cluster.dataRoot, "snapshot-worker-state.json"));
    this.inventories = new Map();
    this.errors = new Map();
    this.localToken = crypto.randomBytes(32).toString("base64url");
    this.workerCatalogReceived = false;
    this.task = null;
    this.rawTransfers = new Map();
    this.downloads = new SnapshotDownloads(this);
  }

  currentCatalog() { return this.cluster.isMaster() ? this.catalog : this.workerState; }

  summary(nodeId) {
    const inventory = this.inventories.get(nodeId);
    const rows = this.currentCatalog().view(inventory);
    const conflicts = rows.filter((row) => row.conflict).length;
    const prepared = rows.filter((row) => row.ready).length;
    const complete = rows.filter((row) => row.complete).length;
    const rawPending = rows.some((row) => row.ready && !row.conflict && Object.entries(this.currentCatalog().state.snapshots[row.id])
      .some(([name, file]) => name !== PREPARED && !sameFile(inventory?.[row.id]?.[name], file)));
    const unavailable = rows.filter((row) => row.missingRaw).length;
    return { total: rows.length, prepared, complete, conflicts, rawPending, unavailable, checked: Boolean(inventory), error: this.errors.get(nodeId) || null };
  }

  isReady(nodeId, requestedDate, requestedSnapshotId) {
    if (requestedDate) {
      const selected = executionDateAction(this.rows(nodeId, false), requestedDate, requestedSnapshotId);
      if (selected.snapshot) return selected.snapshot.ready;
    }
    if (requestedSnapshotId != null) return false;
    const summary = this.summary(nodeId);
    return summary.checked && summary.prepared === summary.total;
  }

  rows(nodeId, detailed) {
    const inventory = this.inventories.get(nodeId);
    const rows = this.currentCatalog().view(inventory);
    return rows.map((row) => ({ ...row, inUse: this.inUse(row.id), ...(detailed ? {} : { bytes: undefined }) }));
  }

  inUse(id) {
    const initialization = snapshotTime(id);
    return Boolean(this.cluster.isMaster() && (this.catalog.state.reservations[id] || this.catalog.state.downloads[id]
      || Object.values(this.catalog.state.readers).some((reader) => reader.id === id)))
      || this.cluster.adminService.state.runs.some((run) => run.status === "running"
      && (!run.initializationTime || Date.parse(run.initializationTime) === Date.parse(initialization)));
  }

  reserve(nodeId, { id, runId, inference }) {
    if (!snapshotTime(id) || typeof runId !== "string" || !/^[a-zA-Z0-9-]{1,72}$/.test(runId)) throw snapshotError("Invalid snapshot execution.");
    const state = this.catalog.state;
    if (state.downloads[id]) return { action: "wait" };
    const files = state.snapshots[id];
    if (files) {
      if (!sameFile(this.inventories.get(nodeId)?.[id]?.[PREPARED], files[PREPARED])) return { action: "wait" };
      if (!state.readers[runId]) this.catalog.save({ ...state, readers: { ...state.readers, [runId]: { id, nodeId } } });
      return { action: "reuse" };
    }
    if (inference) throw snapshotError("The prepared snapshot is absent from the cluster catalog.", "SNAPSHOT_NOT_FOUND");
    const owner = state.reservations[id];
    if (owner) return { action: owner.nodeId === nodeId && owner.runId === runId ? "download" : "wait" };
    this.catalog.save({ ...state, reservations: { ...state.reservations, [id]: { nodeId, runId } } });
    return { action: "download" };
  }

  localRunningExecutions() {
    const nodeId = this.cluster.profile.id;
    return this.cluster.adminService.state.runs.filter((run) => {
      if ((run.nodeId && run.nodeId !== nodeId) || !Number.isSafeInteger(run.snapshotProcessId) || run.snapshotProcessId <= 0) return false;
      try { process.kill(run.snapshotProcessId, 0); return true; }
      catch (error) { return error.code !== "ESRCH"; }
    }).map((run) => run.id);
  }

  releaseFinishedRuns(finished, inspected, running) {
    const state = this.catalog.state;
    const reservations = Object.fromEntries(Object.entries(state.reservations)
      .filter(([, entry]) => !finished.has(entry.runId) || !inspected.has(entry.nodeId) || running.has(entry.runId)));
    const readers = Object.fromEntries(Object.entries(state.readers)
      .filter(([id, entry]) => !finished.has(id) || !inspected.has(entry.nodeId) || running.has(id)));
    if (Object.keys(reservations).length !== Object.keys(state.reservations).length || Object.keys(readers).length !== Object.keys(state.readers).length) {
      this.catalog.save({ ...state, reservations, readers });
    }
  }

  peerOptions(entry, options = {}) {
    return { ...options, headers: { Authorization: `Bearer ${entry.token}`, ...options.headers } };
  }

  peerJson(entry, suffix, options) {
    return this.requestJson(`${entry.baseUrl}${ROUTE}${suffix}`, this.peerOptions(entry, options));
  }

  peerFile(id, name) { return `/file/${id}/${encodeURIComponent(name)}`; }

  async pull(entry, id, name, expected) {
    const response = await fetch(`${entry.baseUrl}${ROUTE}${this.peerFile(id, name)}`,
      this.peerOptions(entry, { signal: AbortSignal.timeout(TRANSFER_TIMEOUT) }));
    if (!response.ok || !response.body) throw snapshotError(`Snapshot transfer returned HTTP ${response.status}.`);
    return this.files.receive(id, name, expected, Readable.fromWeb(response.body),
      () => sameFile(this.catalog.state.snapshots[id]?.[name], expected));
  }

  async push(entry, id, name, expected, { path = this.peerFile(id, name), source = this.files.filePath(id, name), signal } = {}) {
    const body = fs.createReadStream(source, { flags: fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW });
    const timeout = AbortSignal.timeout(TRANSFER_TIMEOUT);
    try {
      await this.peerJson(entry, path, {
        method: "PUT", body, duplex: "half", signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        headers: { "Content-Type": "application/octet-stream", "Content-Length": String(expected.bytes), "X-Snapshot-Sha256": expected.sha256 },
      });
    } finally { body.destroy(); }
  }

  async refresh() {
    if (!this.cluster.isMaster() || this.task) return this.task;
    const profile = this.cluster.profile;
    this.task = this.reconcile(profile).catch((error) => { this.errors.set(profile.id, error.message); })
      .finally(() => { this.task = null; });
    return this.task;
  }

  async reconcile(profile) {
    this.downloads.recover();
    const finished = new Set(this.cluster.adminService.state.runs
      .filter((run) => ["complete", "failed", "canceled"].includes(run.status)).map((run) => run.id));
    const localRunning = this.localRunningExecutions();
    const state = this.catalog.state;
    for (const id of Object.keys(state.deleted)) {
      if (!state.snapshots[id] && !state.reservations[id] && !this.inUse(id)) this.files.remove(id);
    }
    const active = [...this.cluster.registry.values()].filter((entry) => entry.pipeline?.snapshotSync === true
      && this.cluster.nodeConnected(entry));
    const local = await this.files.inventory();
    const workers = await Promise.all(active.map(async (entry) => {
      try {
        const { inventory, running } = await this.peerJson(entry, "/inventory");
        this.errors.delete(entry.profile.id);
        return { entry, inventory: validateInventory(inventory), running: Array.isArray(running) ? running : [] };
      } catch (error) {
        this.errors.set(entry.profile.id, error.message);
        this.inventories.delete(entry.profile.id);
        return null;
      }
    }));
    if (profile !== this.cluster.profile) return;
    if (!this.rawTransfers.size) this.errors.delete(profile.id);
    const peers = workers.filter(Boolean);
    this.inventories.set(profile.id, local);
    for (const { entry, inventory } of peers) this.inventories.set(entry.profile.id, inventory);
    this.catalog.merge(local, (id) => this.catalog.state.reservations[id]?.nodeId === profile.id);
    for (const { entry, inventory } of peers) {
      this.catalog.merge(inventory, (id) => this.catalog.state.reservations[id]?.nodeId === entry.profile.id);
    }
    this.releaseFinishedRuns(finished, new Set([profile.id, ...peers.map(({ entry }) => entry.profile.id)]),
      new Set([...localRunning, ...peers.flatMap(({ running }) => running)]));
    await this.tellWorkers(peers);
    if (await this.downloads.reconcile(profile, peers)) await this.tellWorkers(peers);
    await this.transferPrepared(profile, local, peers);
    if (profile !== this.cluster.profile) return;
    await this.tellWorkers(peers);
    this.transferRaw(profile, local, peers);
  }

  async tellWorkers(peers) {
    await Promise.all(peers.map(async (peer) => {
      const { entry, inventory } = peer;
      try {
        const { deleted, snapshots, favorites } = this.catalog.state;
        const result = await this.peerJson(entry, "/state", {
          method: "PUT", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ deleted, snapshots, favorites, downloads: this.downloads.manifests() }),
        });
        const refreshed = validateInventory(result.inventory);
        for (const id of Object.keys(inventory)) delete inventory[id];
        Object.assign(inventory, refreshed);
        peer.downloadInventory = result.downloadInventory;
      } catch (error) {
        delete peer.downloadInventory;
        this.errors.set(entry.profile.id, error.message);
      }
    }));
  }

  async transferPrepared(profile, local, peers) {
    for (const [id, files] of Object.entries(this.catalog.state.snapshots)) {
      if (profile !== this.cluster.profile) return;
      const expected = files[PREPARED];
      if (!sameFile(this.catalog.state.snapshots[id]?.[PREPARED], expected)) continue;
      if (!local[id]?.[PREPARED]) {
        const peer = peers.find(({ inventory }) => sameFile(inventory[id]?.[PREPARED], expected));
        if (peer) {
          try { (local[id] ??= {})[PREPARED] = await this.pull(peer.entry, id, PREPARED, expected); }
          catch (error) { this.errors.set(profile.id, error.message); }
        }
      }
      if (!sameFile(local[id]?.[PREPARED], expected) || !sameFile(this.catalog.state.snapshots[id]?.[PREPARED], expected)) continue;
      await Promise.all(peers.map(async ({ entry, inventory }) => {
        if (inventory[id]?.[PREPARED]) return;
        try {
          await this.push(entry, id, PREPARED, expected);
          (inventory[id] ??= {})[PREPARED] = expected;
        } catch (error) { this.errors.set(entry.profile.id, error.message); }
      }));
    }
  }

  startRawTransfer(key, nodeId, transfer) {
    if (this.rawTransfers.has(key)) return;
    this.rawTransfers.set(key, transfer().then(() => this.errors.delete(nodeId))
      .catch((error) => this.errors.set(nodeId, error.message)).finally(() => this.rawTransfers.delete(key)));
  }

  transferRaw(profile, local, peers) {
    for (const [id, files] of Object.entries(this.catalog.state.snapshots)) {
      const localFiles = local[id];
      if (!sameFile(localFiles?.[PREPARED], files[PREPARED])) continue;
      for (const [name, expected] of Object.entries(files)) {
        if (name === PREPARED) continue;
        if (!localFiles[name]) {
          const peer = peers.find(({ inventory }) => sameFile(inventory[id]?.[name], expected));
          if (peer) this.startRawTransfer("receive", profile.id, () => this.pull(peer.entry, id, name, expected));
          continue;
        }
        if (!sameFile(localFiles[name], expected)) continue;
        for (const { entry, inventory } of peers) {
          if (inventory[id]?.[name] || !sameFile(inventory[id]?.[PREPARED], files[PREPARED])) continue;
          this.startRawTransfer(`send:${entry.profile.id}`, entry.profile.id, async () => {
            await this.push(entry, id, name, expected);
          });
        }
      }
    }
  }

  async acceptState({ snapshots, deleted, favorites = {}, downloads = {} }) {
    const catalog = validateInventory(snapshots);
    const savedFavorites = validateFavorites(favorites, catalog);
    const manifests = this.downloads.validateManifests(downloads);
    if (!deleted || typeof deleted !== "object" || Array.isArray(deleted)
      || Object.entries(deleted).some(([id, stamp]) => !snapshotTime(id) || !Number.isFinite(Date.parse(stamp)))) {
      throw snapshotError("Invalid snapshot deletion history.");
    }
    const previous = this.workerState.state;
    for (const [id, stamp] of Object.entries(deleted)) {
      if (previous.deleted[id] !== stamp) {
        if (this.inUse(id)) throw snapshotError("The snapshot is in use.", "SNAPSHOT_IN_USE");
        this.files.remove(id);
      }
    }
    if (JSON.stringify({ snapshots: previous.snapshots, deleted: previous.deleted, favorites: previous.favorites, downloads: previous.downloads })
      !== JSON.stringify({ snapshots: catalog, deleted, favorites: savedFavorites, downloads: manifests })) {
      this.workerState.save({ ...previous, snapshots: catalog, deleted, favorites: savedFavorites, downloads: manifests });
    }
    const downloadInventory = await this.downloads.reconcileWorker();
    const inventory = await this.refreshWorkerLocal();
    this.workerCatalogReceived = true;
    return { inventory, downloadInventory };
  }

  async refreshWorkerLocal() {
    const profile = this.cluster.profile;
    const inventory = await this.files.inventory();
    if (profile === this.cluster.profile) this.inventories.set(profile.id, inventory);
    return inventory;
  }

  setFavorite(id, value) {
    const time = typeof id === "string" && snapshotTime(id);
    if (!time) throw snapshotError("Invalid snapshot identifier.");
    const state = this.catalog.state;
    if (!state.snapshots[id]?.[PREPARED]) throw snapshotError("The saved snapshot was not found.", "SNAPSHOT_NOT_FOUND");
    const favorite = value === null ? null : validateFavorite(value, time.slice(0, 10));
    if (!isDeepStrictEqual(state.favorites[id] ?? null, favorite)) {
      const favorites = { ...state.favorites };
      if (favorite) favorites[id] = favorite;
      else delete favorites[id];
      this.catalog.save({ ...state, favorites });
      this.refresh();
    }
    return { favorite };
  }

  async remove(id) {
    if (!snapshotTime(id)) throw snapshotError("Invalid snapshot identifier.");
    if (!this.catalog.state.snapshots[id]) throw snapshotError("The saved snapshot was not found.", "SNAPSHOT_NOT_FOUND");
    if (this.inUse(id)) throw snapshotError("The snapshot is in use by an active execution.", "SNAPSHOT_IN_USE");
    this.catalog.delete(id);
    this.files.remove(id);
    for (const inventory of this.inventories.values()) delete inventory[id];
    this.refresh();
    return { deleted: id };
  }

  async serveFile(response, id, name) {
    const file = this.files.filePath(id, name);
    const stat = fs.lstatSync(file, { throwIfNoEntry: false });
    if (!stat?.isFile()) throw snapshotError("The snapshot file was not found.", "SNAPSHOT_NOT_FOUND");
    response.writeHead(200, { "Content-Type": "application/octet-stream", "Content-Length": stat.size });
    await pipeline(fs.createReadStream(file, { flags: fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW }), response);
  }
}

module.exports = { ClusterSnapshots, ROUTE };
