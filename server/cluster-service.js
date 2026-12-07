const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { isFinishedRun } = require("./admin-service.js");
const { TelemetryService } = require("./telemetry-service.js");
const { models: NODE_MODELS, slots: CHASSIS_SLOTS, occupiedSlots } = require("../admin/chassis-layout.js");
const { getCdsCoverage } = require("./snapshot-service.js");
const { ClusterSnapshots, ROUTE: SNAPSHOT_SYNC_ROUTE } = require("./cluster-snapshots.js");
const { ClusterUpdates } = require("./cluster-updates.js");
const { ClusterHistory, HISTORY_ROUTE, workerRunChecksum } = require("./cluster-history.js");

const NODE_CONFIGS = ["cpu_12c", "cpu_20c", "cpu_32c", "gpu_amd", "gpu_l4", "gpu_rtx_pro_4500"];
const CONFIG_LABELS = {
  cpu_12c: "CPU 12c",
  cpu_20c: "CPU 20c",
  cpu_32c: "CPU 32c",
  gpu_amd: "GPU AMD Radeon AI PRO R9700",
  gpu_l4: "GPU Nvidia L4",
  gpu_rtx_pro_4500: "GPU Nvidia RTX PRO 4500",
};
const MAX_SLAVES = CHASSIS_SLOTS.length - 1;
const ONLINE_WINDOW_MS = 20_000;

function readJson(filePath, fallback) {
  try { return JSON.parse(fs.readFileSync(filePath, "utf8")); } catch { return fallback; }
}

function writeJson(filePath, value, mode) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const temporary = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, { encoding: "utf8", mode });
  fs.renameSync(temporary, filePath);
}

function collectBody(request, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("Request body is too large."));
        request.destroy();
      } else chunks.push(chunk);
    });
    request.on("end", () => resolve(Buffer.concat(chunks)));
    request.on("error", reject);
  });
}

async function collectJson(request, maxBytes) {
  const body = await collectBody(request, maxBytes);
  if (!body.length) return {};
  try { return JSON.parse(body.toString("utf8")); } catch { throw new Error("Request body must be valid JSON."); }
}

function sendJson(response, status, value) {
  const body = JSON.stringify(value);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(body);
}

function sameOrigin(request) {
  if (request.headers["content-type"] !== "application/json") throw new Error("Admin changes require an application/json request.");
  const origin = request.headers.origin;
  if (origin && new URL(origin).host !== request.headers.host) throw new Error("Cross-origin admin changes are not allowed.");
}

function normalizeMasterUrl(value) {
  let text = String(value || "").trim();
  if (!text) throw new Error("Master server IP or URL is required for a slave node.");
  if (!/^https?:\/\//i.test(text)) text = `http://${text}`;
  const url = new URL(text);
  if (!url.hostname || (url.protocol !== "http:" && url.protocol !== "https:")) throw new Error("Enter a valid master server IP or URL.");
  return url.origin;
}

function validateProfile(input, existingId) {
  const role = input?.role;
  if (role !== "master" && role !== "slave") throw new Error("Choose master or slave node.");
  const name = String(input?.name || "").trim();
  if (!name || name.length > 60) throw new Error("Node name is required and must be 60 characters or fewer.");
  const serverModel = String(input?.serverModel || "");
  if (!NODE_MODELS.includes(serverModel)) throw new Error("Choose a supported server model.");
  const config = [...new Set(Array.isArray(input?.config) ? input.config : [])];
  if (!config.length || config.some((item) => !NODE_CONFIGS.includes(item))) throw new Error("Choose at least one supported compute configuration.");
  const masterUrl = role === "slave" ? normalizeMasterUrl(input.masterUrl) : null;
  const slot = input.slot ?? null;
  if (slot !== null && !occupiedSlots(serverModel, slot).length) {
    throw new Error("Choose a chassis slot that fits this server model.");
  }
  return {
    id: existingId || crypto.randomUUID(),
    role,
    name,
    serverModel,
    slot,
    config,
    masterUrl,
  };
}

function computeDeviceFor(config) {
  if (config === "gpu_amd") return "gpu_amd";
  if (config === "gpu_l4") return "gpu_l4";
  if (config === "gpu_rtx_pro_4500") return "gpu_rtx_pro_4500";
  if (String(config).startsWith("cpu_")) return "cpu";
  throw new Error("The selected compute option is not available on this node.");
}

function publicNode(profile, extra = {}) {
  return {
    id: profile.id,
    role: profile.role,
    name: profile.name,
    serverModel: profile.serverModel,
    slot: profile.slot ?? null,
    config: profile.config,
    configLabels: profile.config.map((item) => CONFIG_LABELS[item]),
    ...extra,
  };
}

function safeRelativeFile(value) {
  const normalized = path.posix.normalize(String(value || "").replaceAll("\\", "/"));
  if (!normalized || normalized === "." || normalized.startsWith("../") || path.posix.isAbsolute(normalized)) return null;
  return normalized;
}

function publishedForecast(root) {
  const latestPath = "models/google-graphcast-small/latest/manifest.json";
  const latest = readJson(path.join(root, latestPath), null);
  if (typeof latest?.runId !== "string") return {};
  const manifestPath = latest.manifestPath
    ? safeRelativeFile(path.posix.join(path.posix.dirname(latestPath), latest.manifestPath))
    : latestPath;
  return { forecastRunId: latest.runId, forecastManifestPath: manifestPath };
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000), ...options });
  const text = await response.text();
  let body = {};
  try { body = text ? JSON.parse(text) : {}; } catch { body = { error: text || `Request failed (${response.status})` }; }
  if (!response.ok) {
    const error = new Error(body.error || `Request failed (${response.status})`);
    error.code = body.code;
    error.body = body;
    throw error;
  }
  return body;
}

class ClusterService {
  constructor({ projectRoot, publishRoot, adminService, publicUrl, localUrl = publicUrl, dataRoot = null, telemetryService = null, enableSoftwareUpdates = false, serviceStatus = null }) {
    this.projectRoot = projectRoot;
    this.publishRoot = publishRoot;
    this.adminService = adminService;
    this.serviceStatus = serviceStatus;
    this.publicUrl = publicUrl;
    this.localUrl = localUrl;
    this.dataRoot = dataRoot || path.join(projectRoot, "pipeline", "admin-data");
    this.profilePath = path.join(this.dataRoot, "node-profile.json");
    this.registryPath = path.join(this.dataRoot, "cluster-registry.json");
    this.masterCredentialsPath = path.join(this.dataRoot, "snapshot-master-credentials.json");
    this.forecastRoot = path.join(this.dataRoot, "node-forecasts");
    this.telemetry = telemetryService || new TelemetryService({ dataRoot: this.dataRoot });
    this.savedProfile = readJson(this.profilePath, { id: crypto.randomUUID(), role: "master", name: "Master", serverModel: "XE130c M8", config: ["cpu_12c"] });
    this.profile = null;
    this.masterToken = null;
    this.chassisRegistrationError = null;
    this.registry = new Map(Object.entries(readJson(this.registryPath, {})));
    for (const entry of this.registry.values()) entry.lastSeen = null;
    this.registrationTimer = null;
    this.reportTimers = new Map();
    this.remoteRunTimings = new Map();
    this.pendingTelemetryUploads = new Map();
    this.telemetryTasks = new Map();
    this.flushingTelemetry = false;
    this.creatingSchedule = false;
    this.snapshots = adminService.workDir ? new ClusterSnapshots(this, requestJson) : null;
    this.history = adminService.state ? new ClusterHistory(this, requestJson) : null;
    this.snapshotTimer = null;
    this.masterSeenAt = 0;
    this.registration = null;
    this.software = enableSoftwareUpdates ? new ClusterUpdates(this) : null;
    adminService.setCallbacks({
      onRunUpdated: (run, finished) => this.handleRunUpdated(run, finished),
      onScheduleRun: (trigger, options) => this.startRun(trigger, options),
      onValidateSchedule: (schedule, body) => this.validateScheduledRun(schedule, body),
      canSchedule: () => {
        const schedule = this.adminService.state?.schedule;
        return this.isConfigured() && !this.software?.maintenance() && !this.software?.mismatch
          && this.snapshotReady(schedule?.nodeId || this.profile.id,
            schedule?.requestedSnapshotId ? schedule.requestedDate : undefined, schedule?.requestedSnapshotId);
      },
      snapshotEnvironment: () => this.snapshotEnvironment(),
      snapshotSelection: () => this.snapshots?.rows(this.profile.id, false),
      runMetadata: () => this.profile ? this.nodeMetadata(this.profile) : {},
    });
  }

  close() {
    this.software?.close();
    this.serviceStatus?.stop();
    if (this.registrationTimer) clearInterval(this.registrationTimer);
    if (this.snapshotTimer) clearInterval(this.snapshotTimer);
    for (const timer of this.reportTimers.values()) clearTimeout(timer);
    this.snapshots?.downloads.close();
    this.telemetry.close();
  }

  isMaster() { return this.profile?.role === "master"; }
  isSlave() { return this.profile?.role === "slave"; }
  isConfigured() { return Boolean(this.profile); }

  versionMatches(commit) { return !this.software || Boolean(this.software.release.commit && this.software.release.commit === commit); }

  nodeConnected(entry) {
    return Boolean(this.versionMatches(entry.software?.commit) && entry.lastSeen && Date.now() - Date.parse(entry.lastSeen) < ONLINE_WINDOW_MS);
  }

  executionBlocked(node) {
    return node?.versionMismatch ? `${node.name} is running a different software version.` : null;
  }

  snapshotReady(nodeId, requestedDate, requestedSnapshotId) {
    if (!this.snapshots) return true;
    if (this.isSlave() && (!this.snapshots.workerCatalogReceived || Date.now() - this.masterSeenAt >= ONLINE_WINDOW_MS)) return false;
    if (this.isMaster() && nodeId !== this.profile.id) {
      const entry = this.registry.get(nodeId);
      if (entry?.pipeline?.snapshotSync !== true || !this.nodeConnected(entry)) return false;
    }
    return this.snapshots.isReady(nodeId, requestedDate, requestedSnapshotId);
  }

  requireSnapshotReady(nodeId, requestedDate, requestedSnapshotId) {
    if (!this.snapshotReady(nodeId, requestedDate, requestedSnapshotId)) throw Object.assign(new Error("The selected snapshot is unavailable or still syncing on the execution node."), { code: "SNAPSHOT_SYNC" });
  }

  snapshotEnvironment() {
    if (!this.snapshots || !this.profile) return {};
    const base = this.isMaster() ? this.localUrl() : this.profile.masterUrl;
    return {
      FORECAST_SNAPSHOT_COORDINATOR: `${base}${SNAPSHOT_SYNC_ROUTE}/reserve?nodeId=${encodeURIComponent(this.profile.id)}`,
      FORECAST_SNAPSHOT_TOKEN: (this.isMaster() ? this.snapshots.localToken : this.masterToken) || "",
    };
  }

  nodeMetadata(profile) {
    return { nodeId: profile.id, nodeName: profile.name, serverModel: profile.serverModel, nodeConfig: profile.config };
  }

  configure(input) {
    const profile = validateProfile(input, this.savedProfile.id);
    if (profile.slot === null) throw new Error("Choose a chassis slot for this node.");
    if (profile.role === "master") this.validateChassisPlacement(profile);
    writeJson(this.profilePath, profile);
    this.savedProfile = profile;
    this.profile = profile;
    this.telemetry.setGpuConfigs(profile.config);
    this.masterToken = null;
    this.masterSeenAt = 0;
    this.history?.reset();
    this.pendingTelemetryUploads.clear();
    if (this.software) this.software.mismatch = null;
    this.chassisRegistrationError = null;
    if (this.registrationTimer) clearInterval(this.registrationTimer);
    if (this.snapshotTimer) clearInterval(this.snapshotTimer);
    if (this.snapshots) {
      this.snapshots.inventories.clear();
      this.snapshots.workerCatalogReceived = false;
      if (this.isMaster()) {
        this.snapshots.refresh();
        this.snapshotTimer = setInterval(() => this.snapshots.refresh(), 2_500);
        this.snapshotTimer.unref();
      }
    }
    if (this.isSlave()) {
      this.serviceStatus?.stop();
      const credentials = this.snapshots && readJson(this.masterCredentialsPath, null);
      if (credentials?.masterUrl === profile.masterUrl) this.masterToken = credentials.token;
      this.registerWithMaster();
      this.registrationTimer = setInterval(() => this.registerWithMaster(), 5_000);
      this.registrationTimer.unref();
    }
    if (this.isMaster()) this.serviceStatus?.start();
    return profile;
  }

  validateChassisPlacement(profile) {
    const requested = occupiedSlots(profile.serverModel, profile.slot);
    const installed = [this.profile, ...Array.from(this.registry.values(), (entry) => entry.profile)];
    for (const other of installed) {
      if (!other || other.id === profile.id) continue;
      const shared = occupiedSlots(other.serverModel, other.slot).find((slot) => requested.includes(slot));
      if (shared) {
        const error = new Error(`Chassis slot ${shared.number} is assigned to ${other.name}.`);
        error.code = "SLOT_OCCUPIED";
        throw error;
      }
    }
  }

  localNode(status, historyManifest) {
    const profile = this.profile;
    const activeRun = status.runs.find((run) => (
      ["queued", "running"].includes(run.status)
      && (!run.nodeId || run.nodeId === profile.id)
    ));
    return publicNode(profile, {
      self: true,
      connected: true,
      lastSeen: new Date().toISOString(),
      pipelineReady: status.pipeline.ready,
      active: Boolean(activeRun || status.pipeline.active),
      activeRunId: activeRun?.id || null,
      reusableBaseData: status.pipeline.reusableBaseData,
      snapshotDates: Boolean(status.pipeline.snapshotDates),
      snapshotReady: this.snapshotReady(profile.id),
      versionMismatch: this.software?.mismatch || null,
      snapshotSync: this.snapshots?.summary(profile.id),
      historySync: this.isMaster() && historyManifest
        ? { checked: true, applied: Object.keys(historyManifest.entries).length, total: Object.keys(historyManifest.entries).length, synced: true }
        : this.history?.workerSummary(profile, Date.now() - this.masterSeenAt < ONLINE_WINDOW_MS),
      forecastAvailable: fs.existsSync(path.join(this.publishRoot, "catalog.json")),
      telemetry: this.telemetry.latest,
    });
  }

  nodes(status) {
    if (!this.profile) return [];
    const historyManifest = this.isMaster() ? this.history?.manifest() : null;
    const nodes = [this.localNode(status, historyManifest)];
    if (!this.isMaster()) return nodes;
    for (const entry of this.registry.values()) {
      const connected = this.nodeConnected(entry);
      const activeRun = status.runs.find((run) => ["queued", "running"].includes(run.status) && run.nodeId === entry.profile.id);
      nodes.push(publicNode(entry.profile, {
        self: false,
        connected,
        lastSeen: entry.lastSeen,
        pipelineReady: Boolean(entry.pipeline?.ready),
        active: Boolean(activeRun || entry.pipeline?.active),
        activeRunId: activeRun?.id || null,
        reusableBaseData: entry.pipeline?.reusableBaseData || null,
        snapshotDates: Boolean(entry.pipeline?.snapshotDates),
        snapshotReady: connected && this.snapshotReady(entry.profile.id),
        versionMismatch: this.software?.reachable(entry.profile.id) && !this.versionMatches(entry.software?.commit) ? {
          actual: entry.software?.commit || null, expected: this.software.release.commit,
        } : null,
        snapshotSync: this.snapshots?.summary(entry.profile.id),
        historySync: this.history?.summary(historyManifest, entry.historyInventory),
        forecastAvailable: fs.existsSync(path.join(this.forecastRoot, entry.profile.id, "catalog.json")),
        telemetry: entry.telemetry || null,
      }));
    }
    return nodes;
  }

  async status() {
    await this.enforceHistoryLimit();
    await Promise.all(this.adminService.pendingHistoryDeletions().map((id) => this.tryFinishHistoryDeletion(id)));
    const status = await this.adminService.status();
    if (!this.profile) return { ...status, configured: false, savedProfile: this.savedProfile, node: null, nodes: [] };
    const nodes = this.nodes(status);
    const activeRuns = status.runs
      .filter((run) => run.status === "running" || run.status === "queued")
      .map((run) => run.status === "queued" && run.requestedDate
        ? { ...run, snapshotReady: this.snapshotReady(run.nodeId || this.profile.id, run.requestedDate, run.requestedSnapshotId) }
        : this.runWithElapsed(run));
    const currentRun = activeRuns[0] || null;
    return {
      ...status,
      runs: this.history ? this.history.visibleRuns(this.profile, status.runs) : status.runs,
      configured: true,
      savedProfile: this.savedProfile,
      node: publicNode(this.profile),
      canDownloadSnapshots: this.isMaster() && Boolean(this.snapshots),
      snapshotDownloads: this.isMaster() ? this.snapshots?.downloads.downloadCards() || [] : [],
      nodes,
      currentRun,
      activeRuns,
      chassisRegistrationError: this.chassisRegistrationError,
      softwareMismatch: this.software?.mismatch || null,
      softwareMaintenance: Boolean(this.software?.maintenance()),
      serviceStatus: this.isMaster() ? this.serviceStatus?.status() : undefined,
      pipeline: { ...status.pipeline, active: nodes.some((node) => node.active) },
    };
  }

  runWithElapsed(run) {
    if (run.status !== "running") return run;
    if (!run.nodeId || run.nodeId === this.profile.id) {
      return { ...run, elapsedMs: this.adminService.runningElapsedMs(run.id) };
    }
    const timing = this.remoteRunTimings.get(run.nodeId);
    if (timing?.runId !== run.id) return { ...run, elapsedMs: null };
    const sampleAge = performance.now() - timing.receivedAt;
    return {
      ...run,
      elapsedMs: Math.floor(timing.elapsedMs + Math.min(sampleAge, ONLINE_WINDOW_MS)),
      elapsedStale: sampleAge >= ONLINE_WINDOW_MS,
    };
  }

  adminRunResponse(run) {
    return { run: this.runWithElapsed(run), serverTime: new Date().toISOString() };
  }

  localRunTiming(run) {
    if (run?.status !== "running") return null;
    const elapsedMs = this.adminService.runningElapsedMs(run.id);
    return elapsedMs === null ? null : { runId: run.id, elapsedMs };
  }

  recordRunTiming(nodeId, timing) {
    if (typeof timing?.runId !== "string" || !Number.isFinite(timing.elapsedMs) || timing.elapsedMs < 0) return;
    if (this.adminService.historyDeletion(timing.runId)) return;
    const previous = this.remoteRunTimings.get(nodeId);
    if (previous?.runId === timing.runId && previous.elapsedMs >= timing.elapsedMs) return;
    this.remoteRunTimings.set(nodeId, { runId: timing.runId, elapsedMs: timing.elapsedMs, receivedAt: performance.now() });
  }

  recordRemoteRun(nodeId, { run, timing }) {
    const known = this.adminService.historyRun?.(run.id);
    if (known?.name !== undefined) run = { ...run, name: known.name };
    const saved = this.adminService.upsertExternalRun(run);
    this.adminService.observeScheduledFirstRun?.(saved);
    if (saved.status === "running" && timing?.runId === saved.id) this.recordRunTiming(nodeId, timing);
    return saved;
  }

  runTelemetryTask(id, operation) {
    // A deletion must wait for any telemetry write that has already started.
    const task = Promise.resolve(this.telemetryTasks.get(id)).catch(() => {}).then(operation);
    this.telemetryTasks.set(id, task);
    return task.finally(() => {
      if (this.telemetryTasks.get(id) === task) this.telemetryTasks.delete(id);
    });
  }

  finishHistoryDeletion(id) {
    return this.runTelemetryTask(id, async () => {
      if (this.adminService.historyDeletion(id) !== true) {
        this.pendingTelemetryUploads.delete(id);
        await this.telemetry.remove(id);
        this.adminService.finishHistoryDeletion(id, this.isMaster());
      }
      return { deleted: id };
    });
  }

  async tryFinishHistoryDeletion(id) {
    try {
      return await this.finishHistoryDeletion(id);
    } catch (error) {
      console.warn(`Could not finish deleting execution ${id}: ${error.message}`);
      return { pending: true, runId: id };
    }
  }

  async deleteHistoryEntry(id) {
    if (!this.profile) throw new Error("Configure this server before deleting history entries.");
    if (this.isSlave()) {
      const result = await this.requestMasterHistory(id, "DELETE");
      const local = this.adminService.historyRun(id);
      if (local && (!local.nodeId || local.nodeId === this.profile.id)) {
        this.adminService.requestHistoryDeletion(id);
        await this.tryFinishHistoryDeletion(id);
      }
      return result;
    }
    const deletion = this.adminService.requestHistoryDeletion(id, { masterId: this.profile.id });
    if (deletion === true) return { deleted: id };
    if (deletion.workerId) return { pending: true, runId: id };
    return this.tryFinishHistoryDeletion(id);
  }

  async enforceHistoryLimit() {
    if (!this.isMaster()) return;
    try {
      await Promise.all(this.adminService.historyOverflow().map((id) => this.deleteHistoryEntry(id)));
    } catch (error) {
      console.warn(`Could not clean up older execution history: ${error.message}`);
    }
  }

  async requestMasterHistory(id, method, change = {}) {
    const run = this.adminService.historyRun(id);
    const owned = run && (!run.nodeId || run.nodeId === this.profile.id);
    const known = this.history?.findRun(this.profile, id);
    if (!owned && !known && !this.adminService.historyDeletion(id)) {
      const error = new Error("Execution not found.");
      error.code = "RUN_NOT_FOUND";
      throw error;
    }
    if (!this.masterToken) await this.registerWithMaster();
    if (!this.masterToken) throw new Error("Connect to the master to change execution history.");
    return requestJson(`${this.profile.masterUrl}/api/cluster/runs/${encodeURIComponent(id)}/history`, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.masterToken}` },
      body: JSON.stringify({ nodeId: this.profile.id, ...(owned && !known && { run }), ...change }),
    });
  }

  async setHistoryPin(id, pinned, confirmedDeletion) {
    if (!this.profile) throw new Error("Configure this server before pinning history entries.");
    if (this.isSlave()) {
      const result = await this.requestMasterHistory(id, "PUT", { pinned, confirmedDeletion });
      if (result.unpinConfirmation) return result;
      this.adminService.syncHistoryPins(result.masterId, result.historyPins);
      return { historyPin: result.historyPin };
    }
    const result = this.adminService.setHistoryPin(id, pinned, confirmedDeletion);
    if (!result.unpinConfirmation) await this.enforceHistoryLimit();
    return result;
  }

  async renameHistoryRun(id, name) {
    if (!this.profile) throw new Error("Configure this server before renaming history entries.");
    if (this.isSlave()) return this.requestMasterHistory(id, "PATCH", { name });
    return { run: this.adminService.renameHistoryRun(id, name) };
  }

  findNode(nodeId, status) {
    return this.nodes(status).find((node) => node.id === nodeId);
  }

  validateCompute(node, computeConfig) {
    const selected = computeConfig || node.config[0];
    if (!node.config.includes(selected)) throw new Error(`Compute ${CONFIG_LABELS[selected] || selected} is not configured on ${node.name}.`);
    return { computeConfig: selected, computeDevice: computeDeviceFor(selected) };
  }

  async validateScheduledRun(schedule, body) {
    const status = await this.adminService.status();
    const node = this.findNode(body.nodeId || this.profile.id, status);
    if (!node || !node.connected) throw new Error("The scheduled node is not connected.");
    if (schedule.enabled) this.requireSnapshotReady(node.id);
    const compute = this.validateCompute(node, body.computeConfig);
    schedule.computeDevice = compute.computeDevice;
    if (schedule.enabled && schedule.mode === "inference" && !node.reusableBaseData) throw new Error("An inference-only schedule requires base data from a previous full pipeline run on that node.");
  }

  async startRun(trigger, options = {}) {
    return this.createRun(trigger, options, false);
  }

  async queueRun(trigger, options = {}) {
    return this.createRun(trigger, options, true);
  }

  async createRun(trigger, options = {}, queueOnly = false) {
    if (!options.schedule) return this.createRunInternal(trigger, options, queueOnly);
    if (this.creatingSchedule) throw new Error("A schedule is already being created.");
    this.creatingSchedule = true;
    try { return await this.createRunInternal(trigger, options, queueOnly); }
    finally { this.creatingSchedule = false; }
  }

  async createRunInternal(trigger, options = {}, queueOnly = false) {
    if (!this.profile) throw new Error("Configure this server as a master or slave node first.");
    this.software?.assertJobAllowed();
    const schedule = options.schedule;
    if (schedule) {
      this.adminService.validateNewSchedule(schedule);
    }
    const status = await this.adminService.status();
    const nodeId = options.nodeId || this.profile.id;
    const node = this.findNode(nodeId, status);
    if (!node) throw new Error("Selected node was not found.");
    if (this.executionBlocked(node)) throw new Error(this.executionBlocked(node));
    if (!node.connected) throw new Error(`${node.name} is offline.`);
    this.requireSnapshotReady(nodeId, options.requestedDate, options.requestedSnapshotId);
    if (options.requestedDate != null && !node.snapshotDates) throw new Error(`${node.name} needs the date picker update.`);
    if (node.active) {
      const error = new Error(`${node.name} is already running a pipeline execution.`);
      error.code = "RUN_ACTIVE";
      throw error;
    }
    const compute = this.validateCompute(node, options.computeConfig);
    const runOptions = { ...options, ...compute, nodeId };
    delete runOptions.schedule;
    this.software?.assertJobAllowed();
    if (nodeId === this.profile.id) {
      const run = queueOnly ? this.adminService.queueRun(trigger, runOptions)
        : await this.startLocalJob(() => this.adminService.startRun(trigger, runOptions));
      if (schedule) this.adminService.beginSchedule(schedule, run);
      return run;
    }
    if (!this.isMaster()) throw new Error("Only a master node can trigger another node.");
    const entry = this.registry.get(nodeId);
    const result = await requestJson(`${entry.baseUrl}/api/cluster/trigger`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${entry.token}` },
      body: JSON.stringify({ trigger: "master", options: runOptions, queueOnly }),
    });
    const run = this.recordRemoteRun(nodeId, result);
    if (schedule) this.adminService.beginSchedule(schedule, run);
    return run;
  }

  async nodeSnapshots(nodeId, snapshotId, detailed) {
    if (!this.profile) throw new Error("Configure this server before managing snapshots.");
    if (this.snapshots) {
      if (nodeId !== this.profile.id && (!this.isMaster() || !this.registry.has(nodeId))) throw new Error("Selected node was not found.");
      if (snapshotId === null) return {
        snapshots: this.snapshots.rows(nodeId, detailed),
        ...(this.isMaster() ? {
          downloads: this.snapshots.downloads.list(),
          serverTime: new Date().toISOString(),
        } : {}),
      };
      if (this.isMaster()) return this.snapshots.remove(snapshotId);
      if (!this.masterToken) throw new Error("Connect to the master before deleting a cluster snapshot.");
      return requestJson(`${this.profile.masterUrl}${SNAPSHOT_SYNC_ROUTE}/delete?nodeId=${encodeURIComponent(this.profile.id)}`, {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.masterToken}` },
        body: JSON.stringify({ id: snapshotId }),
      });
    }
    if (nodeId === this.profile.id) return snapshotId === null
      ? { snapshots: this.adminService.savedSnapshots(detailed) }
      : this.adminService.removeSnapshot(snapshotId);

    const entry = this.isMaster() && this.registry.get(nodeId);
    if (!entry) throw new Error("Selected node was not found.");
    if (!entry.lastSeen || Date.now() - Date.parse(entry.lastSeen) >= ONLINE_WINDOW_MS) {
      throw new Error(`${entry.profile.name} is offline.`);
    }
    if (!entry.pipeline?.snapshotDates) throw new Error(`${entry.profile.name} needs the date picker update.`);
    const suffix = snapshotId === null ? (detailed ? "?detail=1" : "") : `/${encodeURIComponent(snapshotId)}`;
    return requestJson(`${entry.baseUrl}/api/cluster/snapshots${suffix}`, {
      method: snapshotId === null ? "GET" : "DELETE",
      headers: { Authorization: `Bearer ${entry.token}` },
    });
  }

  async calendarCoverage() {
    if (this.isMaster()) return getCdsCoverage();
    if (!this.isSlave() || !this.masterToken) return null;
    const query = new URLSearchParams({ nodeId: this.profile.id });
    try {
      const { coverage } = await requestJson(`${this.profile.masterUrl}/api/cluster/source-coverage?${query}`, {
        headers: { Authorization: `Bearer ${this.masterToken}` },
        signal: AbortSignal.timeout(6500),
      });
      return coverage ?? null;
    } catch {
      return null;
    }
  }

  async setSnapshotFavorite(nodeId, id, favorite) {
    if (!this.profile || !this.snapshots) throw new Error("Configure this server before managing snapshot favorites.");
    if (nodeId !== this.profile.id && (!this.isMaster() || !this.registry.has(nodeId))) throw new Error("Selected node was not found.");
    if (this.isMaster()) return this.snapshots.setFavorite(id, favorite);
    if (!this.masterToken) throw new Error("Connect to Main before changing snapshot favorites.");
    return requestJson(`${this.profile.masterUrl}${SNAPSHOT_SYNC_ROUTE}/favorite?nodeId=${encodeURIComponent(this.profile.id)}`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.masterToken}` },
      body: JSON.stringify({ id, favorite }),
    });
  }

  async startQueuedRun(runId) {
    if (!this.profile) throw new Error("Configure this server as a master or slave node first.");
    this.software?.assertJobAllowed();
    const status = await this.adminService.status();
    const run = status.runs.find((candidate) => candidate.id === runId);
    if (!run) {
      const error = new Error("Execution not found.");
      error.code = "RUN_NOT_FOUND";
      throw error;
    }
    if (run.status !== "queued") throw new Error("This pipeline execution is not queued.");
    const nodeId = run.nodeId || this.profile.id;
    const node = this.findNode(nodeId, status);
    if (this.executionBlocked(node)) throw new Error(this.executionBlocked(node));
    this.requireSnapshotReady(nodeId, run.requestedDate, run.requestedSnapshotId);
    this.software?.assertJobAllowed();
    if (nodeId === this.profile.id) return this.startLocalJob(() => this.adminService.startQueuedRun(runId));
    if (!this.isMaster()) throw new Error("Only a master node can start another node's queued execution.");
    const entry = this.registry.get(nodeId);
    if (!entry || !node?.connected) throw new Error("The queued execution node is offline.");
    const result = await requestJson(`${entry.baseUrl}/api/cluster/runs/${encodeURIComponent(runId)}/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${entry.token}` },
      body: "{}",
    });
    return this.recordRemoteRun(nodeId, result);
  }

  async cancelRun(runId) {
    if (!this.profile) throw new Error("Configure this server as a master or slave node first.");
    const status = await this.adminService.status();
    const run = status.runs.find((candidate) => candidate.id === runId);
    if (!run) {
      const error = new Error("Execution not found.");
      error.code = "RUN_NOT_FOUND";
      throw error;
    }
    if (!["queued", "running"].includes(run.status)) {
      const error = new Error("This pipeline execution is no longer running.");
      error.code = "RUN_NOT_ACTIVE";
      throw error;
    }
    const nodeId = run.nodeId || this.profile.id;
    if (nodeId === this.profile.id) return this.adminService.cancelRun(runId);
    if (!this.isMaster()) throw new Error("Only a master node can stop another node's execution.");
    const entry = this.registry.get(nodeId);
    if (!entry) throw new Error("The execution node was not found.");
    const node = this.findNode(nodeId, status);
    if (!node?.connected) throw new Error("The execution node is offline, so the stop request could not be delivered.");
    const result = await requestJson(`${entry.baseUrl}/api/cluster/runs/${encodeURIComponent(runId)}/cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${entry.token}` },
      body: "{}",
    });
    return this.recordRemoteRun(nodeId, result);
  }

  authorized(request, token) {
    const candidate = String(request.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!token || !candidate) return false;
    const candidateBytes = Buffer.from(candidate);
    const tokenBytes = Buffer.from(token);
    return candidateBytes.length === tokenBytes.length && crypto.timingSafeEqual(candidateBytes, tokenBytes);
  }

  registryEntryForRequest(request, nodeId) {
    const entry = this.registry.get(nodeId);
    return entry && this.versionMatches(entry.software?.commit) && this.authorized(request, entry.token) ? entry : null;
  }

  startLocalJob(start) { return this.software ? this.software.startJob(start) : start(); }

  reserveSoftwareJob(lease, released) {
    return requestJson(`${this.profile.masterUrl}/api/cluster/job-lease`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.masterToken}` },
      body: JSON.stringify({ nodeId: this.profile.id, lease, released }),
    });
  }

  saveRegistry() {
    const serializable = {};
    for (const [id, entry] of this.registry) serializable[id] = entry;
    writeJson(this.registryPath, serializable);
  }

  registerWithMaster() {
    if (this.registration) return this.registration;
    this.registration = this.sendRegistration().finally(() => { this.registration = null; });
    return this.registration;
  }

  async sendRegistration() {
    if (!this.isSlave()) return;
    const profile = this.profile;
    try {
      const status = await this.adminService.status();
      if (profile !== this.profile) return;
      const ownedHistory = status.runs.filter((run) => isFinishedRun(run) && !run.historyDeletionPending
        && (!run.nodeId || run.nodeId === profile.id));
      if (this.snapshots && !this.masterToken) {
        this.masterToken = crypto.randomBytes(32).toString("base64url");
        writeJson(this.masterCredentialsPath, { masterUrl: profile.masterUrl, token: this.masterToken }, 0o600);
      }
      const result = await requestJson(`${profile.masterUrl}/api/cluster/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(this.masterToken ? { Authorization: `Bearer ${this.masterToken}` } : {}) },
        body: JSON.stringify({
          profile,
          software: this.software?.version(),
          softwareJob: this.software?.jobReport(),
          softwareUpdate: this.software?.workerReport(),
          baseUrl: this.publicUrl(),
          pipeline: {
            ready: status.pipeline.ready,
            active: status.pipeline.active,
            reusableBaseData: status.pipeline.reusableBaseData,
            snapshotDates: status.pipeline.snapshotDates,
            snapshotSync: Boolean(this.snapshots),
          },
          telemetry: this.telemetry.latest,
          timing: this.localRunTiming(status.currentRun),
          finishedHistory: ownedHistory.map((run) => run.id),
          ...(this.history && {
            historyInventory: this.history.inventory(profile),
            historyTelemetry: ownedHistory.filter((run) => this.telemetry.has(run.id)).map((run) => run.id),
            historyReports: Object.fromEntries(ownedHistory.map((run) => [run.id, workerRunChecksum(run)])),
          }),
        }),
      });
      if (profile !== this.profile) return;
      if (this.snapshots && this.masterToken !== result.token) {
        writeJson(this.masterCredentialsPath, { masterUrl: profile.masterUrl, token: result.token }, 0o600);
      }
      this.masterToken = result.token;
      this.masterSeenAt = Date.now();
      this.chassisRegistrationError = null;
      if (this.software) this.software.mismatch = null;
      this.software?.receive(result.softwareDirective);
      this.adminService.syncHistoryPins(result.master?.id, result.historyPins);
      for (const id of result.historyDeletions || []) {
        if (profile !== this.profile) return;
        try {
          this.adminService.requestHistoryDeletion(id, { allowMissing: true });
          await this.finishHistoryDeletion(id);
          await requestJson(`${profile.masterUrl}/api/cluster/runs/${encodeURIComponent(id)}/deletion-confirmation`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${result.token}` },
            body: JSON.stringify({ nodeId: profile.id }),
          });
        } catch (error) {
          console.warn(`Could not confirm deletion of execution ${id}: ${error.message}`);
        }
      }
      for (const id of result.historySync || []) {
        if (profile !== this.profile) return;
        const run = this.adminService.historyRun(id);
        if (isFinishedRun(run) && !this.adminService.historyDeletion(id)) {
          await this.sendRunToMaster(run, false, true);
        }
      }
      for (const id of result.historyTelemetryNeeded || []) {
        const run = this.adminService.historyRun(id);
        if (isFinishedRun(run) && (!run.nodeId || run.nodeId === profile.id) && !this.adminService.historyDeletion(id)) {
          this.pendingTelemetryUploads.set(id, run);
        }
      }
      if (profile === this.profile && result.history && this.history) {
        const pending = Boolean(result.historySync?.length || result.historyDeletions?.length || result.historyTelemetryNeeded?.length);
        await this.history.receive(profile, result.token, result.history, pending);
      }
      if (profile === this.profile) await this.flushPendingTelemetry();
    } catch (error) {
      if (profile !== this.profile) return;
      if (error.code === "SLOT_OCCUPIED") this.chassisRegistrationError = error.message;
      if (error.code === "VERSION_MISMATCH" && this.software) {
        this.masterSeenAt = 0;
        if (this.snapshots) this.snapshots.workerCatalogReceived = false;
        this.software.mismatch = {
          actual: this.software.release.commit, expected: error.body?.expected || null,
          updating: error.body?.softwareUpdating === true, message: error.message,
        };
        try { this.software.receive(error.body?.softwareDirective); }
        catch (directiveError) { console.warn(`Cluster update: ${directiveError.message}`); }
        return;
      }
      console.warn(`Master registration failed: ${error.message}`);
    }
  }

  async handleRunUpdated(run, finished) {
    this.adminService.observeScheduledFirstRun?.(run);
    if (finished) this.software?.finishJob(run);
    if (this.isMaster() && (run.baseDataPath || finished)) this.snapshots?.refresh();
    if (run.status === "running") this.telemetry.setActiveRun(run);
    else this.telemetry.updateRun(run);
    if (finished) {
      await this.runTelemetryTask(run.id, () => this.telemetry.finishRun(run));
      this.adminService.persistRunState?.();
      if (this.isSlave() && !this.adminService.historyDeletion(run.id) && this.telemetry.has(run.id)) this.pendingTelemetryUploads.set(run.id, run);
      await this.enforceHistoryLimit();
      void this.adminService._tickSchedule?.();
    }
    return this.reportRun(run, finished);
  }

  reportRun(run, finished) {
    if (!this.isSlave()) return;
    const existing = this.reportTimers.get(run.id);
    if (existing) clearTimeout(existing);
    const send = () => {
      this.reportTimers.delete(run.id);
      this.sendRunToMaster(run, finished).catch((error) => console.warn(`Could not send execution update to master: ${error.message}`));
    };
    if (finished) send();
    else this.reportTimers.set(run.id, setTimeout(send, 750));
  }

  async sendRunToMaster(run, finished, historySync = false) {
    if (!this.masterToken) await this.registerWithMaster();
    if (!this.masterToken) throw new Error("Slave is not registered with the master.");
    await requestJson(`${this.profile.masterUrl}/api/cluster/runs/${encodeURIComponent(run.id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.masterToken}` },
      body: JSON.stringify({ run: { ...run, ...this.nodeMetadata(this.profile) }, timing: this.localRunTiming(run), historySync }),
    });
    if (finished && this.pendingTelemetryUploads.has(run.id)) {
      try {
        await this.uploadTelemetry(run);
        this.pendingTelemetryUploads.delete(run.id);
      } catch (error) { console.warn(`Could not upload execution telemetry: ${error.message}`); }
    }
    if (finished && run.status === "complete" && run.runDir) await this.uploadForecast(run);
  }

  async uploadTelemetry(run) {
    if (this.adminService.historyDeletion(run.id)) return;
    const response = await fetch(`${this.profile.masterUrl}/api/cluster/telemetry/${encodeURIComponent(run.id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/gzip", Authorization: `Bearer ${this.masterToken}` },
      body: await this.telemetry.readCompressed(run.id),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Telemetry upload failed (${response.status}).`);
  }

  async flushPendingTelemetry() {
    if (!this.isSlave() || !this.masterToken || this.flushingTelemetry || !this.pendingTelemetryUploads.size) return;
    this.flushingTelemetry = true;
    try {
      for (const [runId, run] of this.pendingTelemetryUploads) {
        try {
          await this.uploadTelemetry(run);
          this.pendingTelemetryUploads.delete(runId);
        } catch (error) {
          console.warn(`Telemetry retry failed for ${runId}: ${error.message}`);
        }
      }
    } finally {
      this.flushingTelemetry = false;
    }
  }

  async uploadForecast(run) {
    const manifestPath = path.join(run.runDir, "manifest.json");
    const manifest = readJson(manifestPath, null);
    if (!manifest) throw new Error("Completed run has no readable forecast manifest.");
    const files = ["manifest.json", ...(manifest.uiSurface?.files || []).map((file) => file.path)].filter(Boolean);
    for (const relative of files) {
      const safe = safeRelativeFile(relative);
      if (!safe) throw new Error("Forecast manifest contains an unsafe artifact path.");
      const content = await fs.promises.readFile(path.join(run.runDir, safe));
      const response = await fetch(`${this.profile.masterUrl}/api/cluster/results/${encodeURIComponent(run.id)}/file?path=${encodeURIComponent(safe)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/octet-stream", Authorization: `Bearer ${this.masterToken}` },
        body: content,
        signal: AbortSignal.timeout(30_000),
      });
      if (!response.ok) throw new Error(`Artifact upload failed (${response.status}).`);
    }
    await requestJson(`${this.profile.masterUrl}/api/cluster/results/${encodeURIComponent(run.id)}/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.masterToken}` },
      body: JSON.stringify({ publishedRunId: run.publishedRunId || manifest.runId, completedAt: run.endedAt }),
    });
  }

  completeUploadedForecast(nodeId, executionId, publishedRunId, completedAt = new Date().toISOString()) {
    const staging = path.join(this.forecastRoot, nodeId, ".incoming", executionId);
    const manifest = readJson(path.join(staging, "manifest.json"), null);
    const runId = safeRelativeFile(publishedRunId || manifest?.runId);
    if (!manifest || !runId || runId.includes("/") || runId !== manifest.runId || !Number.isFinite(Date.parse(completedAt))) {
      throw new Error("Uploaded forecast manifest is invalid.");
    }
    const files = manifest.uiSurface?.files;
    if (!Array.isArray(files) || !files.length) throw new Error("Uploaded forecast has no surface frames.");
    for (const file of files) {
      const relative = safeRelativeFile(file.path);
      const stat = relative && fs.lstatSync(path.join(staging, relative), { throwIfNoEntry: false });
      if (!stat?.isFile() || !stat.size || (file.byteLength != null && file.byteLength !== stat.size)) {
        throw new Error("Uploaded forecast is missing a complete surface frame.");
      }
    }
    const nodeRoot = path.join(this.forecastRoot, nodeId);
    const runRoot = path.join(nodeRoot, "models", "google-graphcast-small", "runs", runId);
    const latestPath = path.join(nodeRoot, "models", "google-graphcast-small", "latest", "manifest.json");
    const latest = readJson(latestPath, null);
    if (latest?.runId === runId || Date.parse(latest?.completedAt) > Date.parse(completedAt)) {
      fs.rmSync(staging, { recursive: true, force: true });
      return;
    }
    fs.mkdirSync(path.dirname(runRoot), { recursive: true });
    if (fs.existsSync(runRoot)) fs.rmSync(runRoot, { recursive: true, force: true });
    fs.renameSync(staging, runRoot);
    writeJson(path.join(nodeRoot, "catalog.json"), {
      schemaVersion: "2.0",
      models: [{ id: "google-graphcast-small", provider: "Google DeepMind", displayName: "Google GraphCast Small", latestManifestPath: "models/google-graphcast-small/latest/manifest.json" }],
    });
    writeJson(latestPath, {
      schemaVersion: manifest.schemaVersion,
      runId,
      completedAt,
      manifestPath: `../runs/${runId}/manifest.json`,
    });
  }

  resolveForecastPath(pathname) {
    const match = /^\/node-forecasts\/([^/]+)(\/.*)?$/.exec(pathname);
    if (!match || !this.isMaster()) return null;
    const nodeId = decodeURIComponent(match[1]);
    if (!this.registry.has(nodeId)) return null;
    const root = path.resolve(this.forecastRoot, nodeId);
    const target = path.resolve(root, `.${match[2] || "/"}`);
    return target === root || target.startsWith(`${root}${path.sep}`) ? target : null;
  }

  async handleSnapshotSync(request, response, suffix) {
    try {
      const { searchParams } = new URL(request.url, "http://localhost");
      const nodeId = searchParams.get("nodeId");
      if (this.isMaster() && ["/reserve", "/delete", "/favorite"].includes(suffix) && request.method === "POST") {
        if (!(nodeId === this.profile.id && this.authorized(request, this.snapshots.localToken)) && !this.registryEntryForRequest(request, nodeId)) {
          sendJson(response, 401, { error: "Unauthorized snapshot coordination request." });
          return true;
        }
        const body = await collectJson(request);
        if (suffix === "/favorite") sendJson(response, 200, this.snapshots.setFavorite(body.id, body.favorite));
        else sendJson(response, 200, suffix === "/delete" ? await this.snapshots.remove(body.id) : this.snapshots.reserve(nodeId, body));
        return true;
      }
      if (!this.isSlave() || !this.authorized(request, this.masterToken)) {
        sendJson(response, 401, { error: "Unauthorized snapshot sync request." });
        return true;
      }
      if (suffix === "/inventory" && request.method === "GET") {
        sendJson(response, 200, { inventory: await this.snapshots.refreshWorkerLocal(), running: this.snapshots.localRunningExecutions() });
        return true;
      }
      if (suffix === "/state" && request.method === "PUT") {
        const state = await collectJson(request, 32 * 1024 * 1024);
        sendJson(response, 200, await this.snapshots.acceptState(state));
        return true;
      }
      const pendingFile = /^\/download\/([^/]+)\/file\/([^/]+)\/([^/]+)$/.exec(suffix);
      if (pendingFile && request.method === "PUT") {
        await this.snapshots.downloads.receive(pendingFile[1], pendingFile[2], decodeURIComponent(pendingFile[3]), request);
        sendJson(response, 200, { received: true });
        return true;
      }
      const file = /^\/file\/([^/]+)\/([^/]+)$/.exec(suffix);
      if (file && request.method === "GET") {
        await this.snapshots.serveFile(response, file[1], decodeURIComponent(file[2]));
        return true;
      }
      if (file && request.method === "PUT") {
        const id = file[1];
        const name = decodeURIComponent(file[2]);
        const expected = this.snapshots.workerState.state.snapshots[id]?.[name];
        if (!expected || expected.sha256 !== request.headers["x-snapshot-sha256"] || expected.bytes !== Number(request.headers["content-length"])) {
          throw new Error("The transfer does not match the snapshot catalog.");
        }
        await this.snapshots.files.receive(id, name, expected, request,
          () => this.snapshots.workerState.state.snapshots[id]?.[name]?.sha256 === expected.sha256);
        await this.snapshots.refreshWorkerLocal();
        sendJson(response, 200, { received: true });
        return true;
      }
      sendJson(response, 404, { error: "Unknown snapshot sync request." });
    } catch (error) {
      request.resume();
      if (!response.headersSent && !response.destroyed) {
        const status = error.code === "SNAPSHOT_NOT_FOUND" ? 404 : error.code === "SNAPSHOT_IN_USE" || error.code === "SNAPSHOT_CONFLICT" ? 409 : 400;
        sendJson(response, status, { error: error.message, code: error.code });
      }
    }
    return true;
  }

  async handleRequest(request, response, pathname) {
    if (this.snapshots && pathname.startsWith(`${SNAPSHOT_SYNC_ROUTE}/`)) {
      return this.handleSnapshotSync(request, response, pathname.slice(SNAPSHOT_SYNC_ROUTE.length));
    }
    if (pathname === "/api/node/config" && request.method === "GET") {
      sendJson(response, 200, { configured: this.isConfigured(), profile: this.profile, savedProfile: this.savedProfile, models: NODE_MODELS, configs: NODE_CONFIGS.map((id) => ({ id, label: CONFIG_LABELS[id] })) });
      return true;
    }
    if (pathname === "/api/node/config" && request.method === "PUT") {
      try {
        sameOrigin(request);
        const profile = await collectJson(request);
        if (this.isConfigured() && this.software?.maintenance()) throw new Error("Wait for the software update to finish before changing the node profile.");
        sendJson(response, 200, { profile: this.configure(profile) });
      }
      catch (error) { sendJson(response, 400, { error: error.message }); }
      return true;
    }
    if (this.software && (pathname === "/api/admin/software" || /^\/api\/admin\/software\/(check|start|retry)$/.test(pathname))) {
      try {
        if (!this.isMaster()) throw new Error("Manage software updates from the master admin page.");
        if (request.method === "GET" && pathname === "/api/admin/software") sendJson(response, 200, this.software.status());
        else if (request.method === "POST" && pathname !== "/api/admin/software") {
          sameOrigin(request);
          const { branch, checkedAt, nodeId } = await collectJson(request);
          if (pathname.endsWith("/check")) sendJson(response, 200, await this.software.check(branch));
          else if (pathname.endsWith("/start")) sendJson(response, 202, this.software.begin(branch, checkedAt));
          else sendJson(response, 202, this.software.retryNode(nodeId));
        } else sendJson(response, 405, { error: "Method not allowed." });
      } catch (error) { sendJson(response, 409, { error: error.message }); }
      return true;
    }
    if (this.software && pathname === "/api/cluster/job-lease" && request.method === "POST") {
      try {
        const { nodeId, lease, released } = await collectJson(request);
        const entry = this.registryEntryForRequest(request, nodeId);
        if (!this.isMaster() || !entry || !this.nodeConnected(entry)) {
          sendJson(response, 403, { error: "This node must register with the master before starting a job." });
          return true;
        }
        this.software.reserveJob(nodeId, lease, released);
        sendJson(response, 200, { reserved: true });
      } catch (error) { sendJson(response, 409, { error: error.message }); }
      return true;
    }
    if (pathname === "/api/admin/status" && request.method === "GET") {
      sendJson(response, 200, await this.status());
      return true;
    }
    if (pathname === "/api/admin/service-status/refresh" && request.method === "POST") {
      if (!this.isMaster() || !this.serviceStatus) {
        sendJson(response, 403, { error: "Check service status from Main’s admin page." });
        return true;
      }
      try { sameOrigin(request); }
      catch (error) {
        sendJson(response, 400, { error: error.message });
        return true;
      }
      await this.serviceStatus.refresh();
      sendJson(response, 200, this.serviceStatus.status());
      return true;
    }
    const uploadPath = /^\/api\/admin\/snapshot-uploads(?:\/([^/]+))?(?:\/(pressure|single|process|interrupt))?$/.exec(pathname);
    if (uploadPath) {
      try {
        if (!this.isMaster() || !this.snapshots) throw new Error("Manage snapshot uploads from Main’s admin page.");
        const downloads = this.snapshots.downloads;
        const [, key, action] = uploadPath;
        if (request.method === "PUT" && key && (action === "pressure" || action === "single")) {
          if (request.headers["content-type"] !== "application/octet-stream" || (request.headers.origin && new URL(request.headers.origin).host !== request.headers.host)) throw new Error("Invalid upload request.");
          sendJson(response, 200, { upload: await downloads.receiveUpload(key, action, request) });
        } else if (request.method === "POST" && !key) {
          sameOrigin(request); const { date, favorite } = await collectJson(request);
          sendJson(response, 201, { upload: downloads.beginUpload(date, favorite) });
        } else if (request.method === "GET" && !key) {
          sendJson(response, 200, { uploads: downloads.listUploads() });
        } else if (request.method === "POST" && key && action === "interrupt") {
          sameOrigin(request); sendJson(response, 200, { upload: downloads.interruptUpload(key) });
        } else if (request.method === "POST" && key && action === "process") {
          sameOrigin(request); sendJson(response, 202, { upload: downloads.processUpload(key) });
        } else if (request.method === "GET" && key && !action) {
          const upload = downloads.uploadStatus(key); if (!upload) throw new Error("Upload not found.");
          sendJson(response, 200, { upload });
        } else if (request.method === "DELETE" && key && !action) {
          sameOrigin(request);
          const result = downloads.uploadResults()[key];
          if (result?.stage === "complete") sendJson(response, 200, { finished: true, upload: result });
          else { if (result) downloads.dismissUpload(key); else await downloads.stop(key); sendJson(response, 200, { stopped: true }); }
        } else throw new Error("Unsupported upload action.");
      } catch (error) { if (!response.headersSent && !response.destroyed) sendJson(response, error.code === "SNAPSHOT_IN_USE" ? 409 : 400, { error: error.message }); }
      return true;
    }
    const downloadPath = /^\/api\/admin\/snapshot-downloads(?:\/([^/]+))?$/.exec(pathname);
    if (downloadPath && request.method === (downloadPath[1] ? "DELETE" : "POST")) {
      try {
        sameOrigin(request);
        if (!this.isMaster() || !this.snapshots) throw new Error("Manage snapshot downloads from Main’s admin page.");
        const downloads = this.snapshots.downloads;
        if (downloadPath[1]) {
          sendJson(response, 200, { download: await downloads.stopDownload(downloadPath[1]) });
        } else {
          const { date, favorite } = await collectJson(request);
          sendJson(response, 202, { download: downloads.start(date, await this.calendarCoverage(), favorite) });
        }
      } catch (error) {
        const status = error.code === "SNAPSHOT_NOT_FOUND" ? 404 : error.code === "SNAPSHOT_IN_USE" ? 409 : 400;
        sendJson(response, status, { error: error.message, code: error.code });
      }
      return true;
    }
    const snapshotFavorite = /^\/api\/admin\/nodes\/([^/]+)\/snapshots\/([^/]+)\/favorite$/.exec(pathname);
    if (snapshotFavorite && ["PUT", "DELETE"].includes(request.method)) {
      try {
        sameOrigin(request);
        const [, nodeId, id] = snapshotFavorite;
        const favorite = request.method === "DELETE" ? null : (await collectJson(request)).favorite;
        if (request.method === "PUT" && !favorite) throw new Error("Enter a storm name and choose a storm type.");
        sendJson(response, 200, await this.setSnapshotFavorite(decodeURIComponent(nodeId), decodeURIComponent(id), favorite));
      } catch (error) {
        const status = error.code === "SNAPSHOT_NOT_FOUND" ? 404 : 400;
        sendJson(response, status, { error: error.message, code: error.code });
      }
      return true;
    }
    const adminSnapshots = /^\/api\/admin\/nodes\/([^/]+)\/snapshots(?:\/([^/]+))?$/.exec(pathname);
    if (adminSnapshots && request.method === (adminSnapshots[2] ? "DELETE" : "GET")) {
      try {
        const nodeId = decodeURIComponent(adminSnapshots[1]);
        if (adminSnapshots[2]) {
          sameOrigin(request);
          sendJson(response, 200, await this.nodeSnapshots(nodeId, decodeURIComponent(adminSnapshots[2]), false));
        } else {
          const query = new URL(request.url, "http://localhost").searchParams;
          const [inventory, coverage] = await Promise.all([
            this.nodeSnapshots(nodeId, null, query.get("detail") === "1"),
            query.get("calendar") === "1" ? this.calendarCoverage() : null,
          ]);
          sendJson(response, 200, { ...inventory, coverage });
        }
      } catch (error) {
        const status = error.code === "SNAPSHOT_NOT_FOUND" ? 404 : error.code === "SNAPSHOT_IN_USE" ? 409 : 400;
        sendJson(response, status, { error: error.message, code: error.code });
      }
      return true;
    }
    if (pathname === "/api/cluster/source-coverage" && request.method === "GET") {
      const { searchParams } = new URL(request.url, "http://localhost");
      if (!this.isMaster() || !this.registryEntryForRequest(request, searchParams.get("nodeId"))) {
        sendJson(response, 401, { error: "Unauthorized source availability request." });
      } else {
        sendJson(response, 200, { coverage: await getCdsCoverage() });
      }
      return true;
    }
    const clusterSnapshots = /^\/api\/cluster\/snapshots(?:\/([^/]+))?$/.exec(pathname);
    if (clusterSnapshots && request.method === (clusterSnapshots[1] ? "DELETE" : "GET")) {
      if (!this.isSlave() || !this.authorized(request, this.masterToken)) {
        sendJson(response, 401, { error: "Unauthorized snapshot request." });
        return true;
      }
      try {
        const query = new URL(request.url, "http://localhost").searchParams;
        sendJson(response, 200, await this.nodeSnapshots(this.profile.id,
          clusterSnapshots[1] ? decodeURIComponent(clusterSnapshots[1]) : null, query.get("detail") === "1"));
      } catch (error) {
        const status = error.code === "SNAPSHOT_NOT_FOUND" ? 404 : error.code === "SNAPSHOT_IN_USE" ? 409 : 400;
        sendJson(response, status, { error: error.message, code: error.code });
      }
      return true;
    }
    const telemetryRead = /^\/api\/admin\/runs\/([^/]+)\/telemetry$/.exec(pathname);
    if (telemetryRead && request.method === "GET") {
      try {
        const runId = decodeURIComponent(telemetryRead[1]);
        if (this.adminService.historyDeletion(runId) || !this.telemetry.has(runId)) {
          sendJson(response, 404, { error: "Telemetry is not available for this execution." });
          return true;
        }
        sendJson(response, 200, await this.telemetry.read(runId));
      } catch (error) { sendJson(response, 400, { error: error.message }); }
      return true;
    }
    if (pathname === "/api/nodes" && request.method === "GET") {
      const status = await this.adminService.status();
      const nodes = this.nodes(status).map((node) => ({
        ...node,
        ...(node.forecastAvailable && publishedForecast(node.self ? this.publishRoot : path.join(this.forecastRoot, node.id))),
      }));
      sendJson(response, 200, { configured: this.isConfigured(), nodes });
      return true;
    }
    const historyEntry = /^\/api\/admin\/runs\/([^/]+)$/.exec(pathname);
    if (historyEntry && ["DELETE", "PATCH"].includes(request.method)) {
      try {
        sameOrigin(request);
        const id = decodeURIComponent(historyEntry[1]);
        if (request.method === "PATCH") {
          const { name } = await collectJson(request);
          sendJson(response, 200, await this.renameHistoryRun(id, name));
        } else {
          const result = await this.deleteHistoryEntry(id);
          sendJson(response, result.pending ? 202 : 200, result);
        }
      } catch (error) {
        const status = error.code === "RUN_NOT_FOUND" ? 404 : ["RUN_NOT_FINISHED", "RUN_DELETION_PENDING"].includes(error.code) ? 409 : 400;
        sendJson(response, status, { error: error.message });
      }
      return true;
    }
    const historyPin = /^\/api\/admin\/runs\/([^/]+)\/pin$/.exec(pathname);
    if (historyPin && request.method === "PUT") {
      try {
        sameOrigin(request);
        const { pinned, confirmedDeletion } = await collectJson(request);
        sendJson(response, 200, await this.setHistoryPin(decodeURIComponent(historyPin[1]), pinned, confirmedDeletion));
      } catch (error) {
        sendJson(response, error.code === "RUN_NOT_FOUND" ? 404 : 400, { error: error.message });
      }
      return true;
    }
    if (pathname === "/api/admin/runs" && request.method === "POST") {
      try {
        sameOrigin(request);
        const body = await collectJson(request);
        const run = await (body.queueOnly ? this.queueRun("manual", body) : this.startRun("manual", body));
        sendJson(response, 202, this.adminRunResponse(run));
      }
      catch (error) { sendJson(response, error.code === "RUN_ACTIVE" || /active|running|base data/i.test(error.message) ? 409 : 400, { error: error.message }); }
      return true;
    }
    const adminStart = /^\/api\/admin\/runs\/([^/]+)\/start$/.exec(pathname);
    if (adminStart && request.method === "POST") {
      try {
        sameOrigin(request);
        const run = await this.startQueuedRun(decodeURIComponent(adminStart[1]));
        sendJson(response, 202, this.adminRunResponse(run));
      } catch (error) {
        sendJson(response, error.code === "RUN_NOT_FOUND" ? 404 : 409, { error: error.message });
      }
      return true;
    }
    const adminCancel = /^\/api\/admin\/runs\/([^/]+)\/cancel$/.exec(pathname);
    if (adminCancel && request.method === "POST") {
      try {
        sameOrigin(request);
        sendJson(response, 202, { run: await this.cancelRun(decodeURIComponent(adminCancel[1])) });
      } catch (error) {
        sendJson(response, error.code === "RUN_NOT_FOUND" ? 404 : 409, { error: error.message });
      }
      return true;
    }
    if (pathname === "/api/cluster/register" && request.method === "POST") {
      try {
        if (!this.isMaster()) throw new Error("This server is not configured as a master.");
        const body = await collectJson(request, 2 * 1024 * 1024);
        const profile = validateProfile({ ...body.profile, role: "slave", masterUrl: this.publicUrl() }, body.profile?.id);
        let entry = this.registry.get(profile.id);
        if (this.snapshots && entry?.pipeline?.snapshotSync && !this.authorized(request, entry.token)) {
          sendJson(response, 401, { error: "Unauthorized worker registration." });
          return true;
        }
        const trusted = entry && this.authorized(request, entry.token);
        if (!this.versionMatches(body.software?.commit)) {
          const softwareDirective = trusted ? this.software?.recordWorker(entry, body) : null;
          if (trusted) {
            entry.lastSeen = null;
            this.snapshots?.inventories.delete(profile.id);
            this.saveRegistry();
          }
          sendJson(response, 409, {
            code: "VERSION_MISMATCH", expected: this.software.release.commit, softwareDirective,
            softwareUpdating: Boolean(trusted && this.software.expectedDuringRollout(profile.id, body.software?.commit)),
            error: "This node is running a different software version from the master. Registration and execution are blocked.",
          });
          return true;
        }
        if (!entry || !this.nodeConnected(entry)) this.snapshots?.inventories.delete(profile.id);
        // Heartbeats from older nodes omit the slot. Keep their saved placement, if present.
        if (profile.slot === null && entry?.profile.slot != null && profile.serverModel === entry.profile.serverModel) {
          profile.slot = entry.profile.slot;
        }
        this.validateChassisPlacement(profile);
        if (!entry && this.registry.size >= MAX_SLAVES) throw new Error("This chassis already has the maximum of four slave nodes.");
        const offeredToken = /^Bearer ([\w-]{43})$/.exec(request.headers.authorization || "")?.[1];
        const enrolling = this.snapshots && body.pipeline?.snapshotSync === true && !entry?.pipeline?.snapshotSync;
        const token = (enrolling && offeredToken) || entry?.token || crypto.randomBytes(32).toString("base64url");
        const finishedHistory = Array.isArray(body.finishedHistory) ? body.finishedHistory : [];
        const historySync = this.adminService.missingFinishedHistory(finishedHistory);
        if (this.history && body.historyReports && historySync.length < 10) {
          for (const id of finishedHistory) {
            if (typeof id !== "string" || historySync.includes(id) || this.adminService.historyDeletion(id)) continue;
            const run = this.adminService.historyRun(id);
            if (run?.nodeId === profile.id && isFinishedRun(run) && Object.hasOwn(body.historyReports, id)
              && workerRunChecksum(run) !== body.historyReports[id]) {
              historySync.push(id);
              if (historySync.length === 10) break;
            }
          }
        }
        const historyDeletions = [...new Set([
          ...this.adminService.pendingHistoryDeletions(profile.id),
          ...finishedHistory.filter((id) => typeof id === "string" && this.adminService.historyDeletion(id) === true),
        ])];
        const history = body.historyInventory !== undefined ? this.history?.manifest() : undefined;
        const historyTelemetryNeeded = history && Array.isArray(body.historyTelemetry) ? body.historyTelemetry.filter((id) => {
          if (typeof id !== "string" || !finishedHistory.includes(id) || this.adminService.historyDeletion(id)) return false;
          const run = this.adminService.historyRun(id);
          return (run?.nodeId === profile.id || historySync.includes(id)) && !this.telemetry.has(id);
        }).slice(0, 10) : undefined;
        entry = { ...entry, profile, baseUrl: normalizeMasterUrl(body.baseUrl), pipeline: body.pipeline || {}, telemetry: body.telemetry || null,
          historyInventory: history ? body.historyInventory : null, lastSeen: new Date().toISOString(), token };
        this.registry.set(profile.id, entry);
        const softwareDirective = this.software?.recordWorker(entry, body);
        this.saveRegistry();
        this.recordRunTiming(profile.id, body.timing);
        sendJson(response, 200, {
          token: entry.token, master: publicNode(this.profile),
          softwareDirective,
          historyDeletions, historySync, historyTelemetryNeeded, history,
          historyPins: this.adminService.historyPinSnapshot(),
        });
        if (entry.pipeline.snapshotSync) this.snapshots?.refresh();
      } catch (error) { sendJson(response, 400, { error: error.message, code: error.code }); }
      return true;
    }
    const historyRead = /^\/api\/cluster\/history\/([A-Za-z0-9._-]{1,128})(\/telemetry)?$/.exec(pathname);
    if (historyRead && request.method === "GET") {
      const nodeId = new URL(request.url, this.publicUrl()).searchParams.get("nodeId");
      if (!this.isMaster() || !this.history || !this.registryEntryForRequest(request, nodeId)) {
        sendJson(response, 401, { error: "Unauthorized history download." });
        return true;
      }
      const [, id, telemetryPath] = historyRead;
      const run = this.adminService.historyRun(id);
      if (!isFinishedRun(run)) {
        sendJson(response, 404, { error: "Finished execution not found." });
      } else if (!telemetryPath) {
        sendJson(response, 200, { run: this.history.publishedRun(run).run });
      } else {
        try {
          if (this.adminService.historyDeletion(id)) throw new Error("Execution deletion is pending.");
          const content = await this.telemetry.readCompressed(id);
          response.writeHead(200, { "Content-Type": "application/gzip", "Content-Length": content.length, "Cache-Control": "no-store" });
          response.end(content);
        } catch {
          sendJson(response, 404, { error: "Telemetry is not available for this execution." });
        }
      }
      return true;
    }
    const runUpdate = /^\/api\/cluster\/runs\/([^/]+)$/.exec(pathname);
    if (runUpdate && request.method === "PUT") {
      try {
        const body = await collectJson(request, 2 * 1024 * 1024);
        const nodeId = body.run?.nodeId;
        const entry = this.registryEntryForRequest(request, nodeId);
        const id = decodeURIComponent(runUpdate[1]);
        const known = this.adminService.historyRun?.(id);
        if (!entry || body.run?.id !== id || (known && (known.nodeId || this.profile.id) !== nodeId)) {
          throw new Error("Unauthorized slave update.");
        }
        entry.lastSeen = new Date().toISOString();
        if (!this.adminService.historyDeletion(body.run.id)) {
          const run = { ...body.run, ...this.nodeMetadata(entry.profile), logs: Array.isArray(body.run.logs) ? body.run.logs.slice(-500) : [] };
          const saved = this.recordRemoteRun(nodeId, { run, timing: body.timing });
          if (!body.historySync && !saved.removedFromHistory) entry.pipeline = { ...entry.pipeline, active: ["queued", "running"].includes(saved.status) };
          if (isFinishedRun(saved)) {
            await this.enforceHistoryLimit();
            void this.adminService._tickSchedule?.();
          }
        }
        sendJson(response, 200, { accepted: true });
      } catch (error) { sendJson(response, 401, { error: error.message }); }
      return true;
    }
    const workerHistory = /^\/api\/cluster\/runs\/([^/]+)\/history$/.exec(pathname);
    if (workerHistory && ["PUT", "DELETE", "PATCH"].includes(request.method)) {
      try {
        const { nodeId, pinned, confirmedDeletion, name, run } = await collectJson(request, 2 * 1024 * 1024);
        const entry = this.registryEntryForRequest(request, nodeId);
        if (!this.isMaster() || !entry) {
          sendJson(response, 401, { error: "Unauthorized execution history change." });
          return true;
        }
        const id = decodeURIComponent(workerHistory[1]);
        const known = this.adminService.historyRun(id);
        if (!known && !this.adminService.historyDeletion(id) && (run?.id !== id || (run.nodeId && run.nodeId !== nodeId))) {
          sendJson(response, 404, { error: "Execution not found.", code: "RUN_NOT_FOUND" });
          return true;
        }
        if (!known && !this.adminService.historyDeletion(id)) {
          this.recordRemoteRun(nodeId, { run: {
            ...run, ...this.nodeMetadata(entry.profile), logs: Array.isArray(run.logs) ? run.logs.slice(-500) : [],
          } });
        }
        if (request.method === "DELETE") {
          const result = await this.deleteHistoryEntry(id);
          sendJson(response, result.pending ? 202 : 200, result);
        } else if (request.method === "PATCH") {
          sendJson(response, 200, await this.renameHistoryRun(id, name));
        } else {
          const result = await this.setHistoryPin(id, pinned, confirmedDeletion);
          sendJson(response, 200, result.unpinConfirmation
            ? result
            : { ...result, masterId: this.profile.id, historyPins: this.adminService.historyPinSnapshot() });
        }
      } catch (error) {
        const status = error.code === "RUN_NOT_FOUND" ? 404 : ["RUN_NOT_FINISHED", "RUN_DELETION_PENDING"].includes(error.code) ? 409 : 400;
        sendJson(response, status, { error: error.message, code: error.code });
      }
      return true;
    }
    const deletionConfirmation = /^\/api\/cluster\/runs\/([^/]+)\/deletion-confirmation$/.exec(pathname);
    if (deletionConfirmation && request.method === "POST") {
      try {
        const { nodeId } = await collectJson(request);
        if (!this.isMaster() || !this.registryEntryForRequest(request, nodeId)) {
          sendJson(response, 401, { error: "Unauthorized deletion confirmation." });
          return true;
        }
        const id = decodeURIComponent(deletionConfirmation[1]);
        const deletion = this.adminService.historyDeletion(id);
        if (deletion === true) sendJson(response, 200, { deleted: id });
        else if (deletion?.workerId !== nodeId) sendJson(response, 409, { error: "No matching deletion is pending." });
        else sendJson(response, 200, await this.finishHistoryDeletion(id));
      } catch (error) { sendJson(response, 400, { error: error.message }); }
      return true;
    }
    const remoteCancel = /^\/api\/cluster\/runs\/([^/]+)\/cancel$/.exec(pathname);
    if (remoteCancel && request.method === "POST") {
      try {
        if (!this.isSlave() || !this.authorized(request, this.masterToken)) throw new Error("Unauthorized master cancellation.");
        const run = this.adminService.cancelRun(decodeURIComponent(remoteCancel[1]));
        sendJson(response, 202, { run, timing: this.localRunTiming(run) });
      } catch (error) {
        sendJson(response, /Unauthorized/.test(error.message) ? 401 : error.code === "RUN_NOT_FOUND" ? 404 : 409, { error: error.message });
      }
      return true;
    }
    const remoteStart = /^\/api\/cluster\/runs\/([^/]+)\/start$/.exec(pathname);
    if (remoteStart && request.method === "POST") {
      try {
        if (!this.isSlave() || !this.authorized(request, this.masterToken)) throw new Error("Unauthorized master start.");
        const id = decodeURIComponent(remoteStart[1]);
        const queued = this.adminService.state?.runs.find((run) => run.id === id);
        this.requireSnapshotReady(this.profile.id, queued?.requestedDate, queued?.requestedSnapshotId);
        const run = await this.startLocalJob(() => this.adminService.startQueuedRun(id));
        sendJson(response, 202, { run, timing: this.localRunTiming(run) });
      } catch (error) {
        sendJson(response, /Unauthorized/.test(error.message) ? 401 : error.code === "RUN_NOT_FOUND" ? 404 : 409, { error: error.message });
      }
      return true;
    }
    if (pathname === "/api/cluster/trigger" && request.method === "POST") {
      try {
        if (!this.isSlave() || !this.authorized(request, this.masterToken)) throw new Error("Unauthorized master trigger.");
        const body = await collectJson(request);
        const run = await (body.queueOnly
          ? this.queueRun("master", { ...body.options, nodeId: this.profile.id })
          : this.startRun("master", { ...body.options, nodeId: this.profile.id }));
        sendJson(response, 202, { run, timing: this.localRunTiming(run) });
      } catch (error) { sendJson(response, error.code === "RUN_ACTIVE" ? 409 : 400, { error: error.message }); }
      return true;
    }
    const telemetryUpload = /^\/api\/cluster\/telemetry\/([^/]+)$/.exec(pathname);
    if (telemetryUpload && request.method === "PUT") {
      const runId = decodeURIComponent(telemetryUpload[1]);
      try {
        if (!this.isMaster()) throw new Error("Not a master node.");
        const nodeId = [...this.registry.keys()].find((id) => this.registryEntryForRequest(request, id));
        if (!nodeId) throw new Error("Unauthorized telemetry upload.");
        const content = await collectBody(request, 4 * 1024 * 1024);
        await this.runTelemetryTask(runId, async () => {
          if (this.adminService.historyDeletion(runId)) return;
          const run = this.adminService.historyRun?.(runId);
          if (run && run.nodeId !== nodeId) throw new Error("Unauthorized telemetry upload for this execution.");
          await this.telemetry.writeCompressed(runId, content, (document) => {
            if (document.runId !== runId || (document.nodeId && document.nodeId !== nodeId)) throw new Error("Telemetry does not match this execution or node.");
          });
        });
        sendJson(response, 200, { accepted: true });
      } catch (error) {
        sendJson(response, /Unauthorized/.test(error.message) ? 401 : 400, { error: error.message });
      }
      return true;
    }
    const upload = /^\/api\/cluster\/results\/([^/]+)\/file$/.exec(pathname);
    if (upload && request.method === "PUT") {
      try {
        if (!this.isMaster()) throw new Error("Not a master node.");
        const nodeId = [...this.registry.keys()].find((id) => this.registryEntryForRequest(request, id));
        if (!nodeId) throw new Error("Unauthorized artifact upload.");
        const relative = safeRelativeFile(new URL(request.url, "http://local").searchParams.get("path"));
        if (!relative) throw new Error("Invalid artifact path.");
        const target = path.join(this.forecastRoot, nodeId, ".incoming", upload[1], relative);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, await collectBody(request, 16 * 1024 * 1024));
        sendJson(response, 200, { accepted: true });
      } catch (error) { sendJson(response, 400, { error: error.message }); }
      return true;
    }
    const complete = /^\/api\/cluster\/results\/([^/]+)\/complete$/.exec(pathname);
    if (complete && request.method === "POST") {
      try {
        const nodeId = [...this.registry.keys()].find((id) => this.registryEntryForRequest(request, id));
        if (!this.isMaster() || !nodeId) throw new Error("Unauthorized artifact upload.");
        const body = await collectJson(request);
        this.completeUploadedForecast(nodeId, complete[1], body.publishedRunId, body.completedAt);
        sendJson(response, 200, { accepted: true });
      } catch (error) { sendJson(response, 400, { error: error.message }); }
      return true;
    }
    return false;
  }
}

module.exports = { ClusterService, CONFIG_LABELS, NODE_CONFIGS, NODE_MODELS, computeDeviceFor, normalizeMasterUrl, validateProfile };
