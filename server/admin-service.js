const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { execFile, spawn } = require("node:child_process");
const readline = require("node:readline");
const { executionDateAction, isDate } = require("../admin/snapshot-dates.js");
const { deleteSnapshotFiles, listSnapshots, preparedPath, snapshotTime } = require("./snapshot-service.js");

const EVENT_PREFIX = "@@PIPELINE_EVENT@@";
const HISTORY_LIMIT = 100;
const MAX_LOG_LINES = 500;
const PERIOD_MS = {
  minute: 60 * 1000,
  hour: 60 * 60 * 1000,
  day: 24 * 60 * 60 * 1000,
  week: 7 * 24 * 60 * 60 * 1000,
};

function defaultState() {
  return {
    version: 6,
    schedule: {
      enabled: false,
      runsPerPeriod: 1,
      period: "day",
      mode: "full",
      computeDevice: "cpu",
      steps: 8,
      namePrefix: "Forecast run",
      nodeId: null,
      nextRunAt: null,
      updatedAt: null,
    },
    runs: [],
    historyDeletions: {},
    historyPins: {},
    historyPinRevision: 0,
    historyPinMaster: null,
    historyRetentionActive: false,
  };
}

function isFinishedRun(run) {
  return ["complete", "failed", "canceled"].includes(run?.status);
}

function historyTime(run) {
  return Date.parse(run.startedAt || run.queuedAt || run.endedAt) || 0;
}

function defaultRunName(mode, trigger, timestamp = new Date().toISOString()) {
  const prefix = trigger === "scheduled"
    ? "Scheduled pipeline"
    : mode === "inference"
      ? "Inference run"
      : "Full pipeline";
  return `${prefix} — ${timestamp.slice(0, 16).replace("T", " ")} UTC`;
}

function validateRunName(value, fallback) {
  if (value == null || value === "") {
    if (fallback !== undefined) return fallback;
    throw new Error("Execution name cannot be blank.");
  }
  if (typeof value !== "string") throw new Error("Execution name must be text.");
  const name = value.trim();
  if (!name) throw new Error("Execution name cannot be blank.");
  if (name.length > 100) throw new Error("Execution name must be 100 characters or fewer.");
  return name;
}

function validateRunMode(value) {
  const mode = value ?? "full";
  if (mode !== "full" && mode !== "inference") {
    throw new Error("Run mode must be full or inference.");
  }
  return mode;
}

function validateComputeDevice(value) {
  const computeDevice = value === "gpu" ? "gpu_l4" : value ?? "cpu";
  if (!["cpu", "gpu_l4", "gpu_amd", "gpu_rtx_pro_4500"].includes(computeDevice)) {
    throw new Error("Compute device must be cpu, gpu_l4, gpu_amd, or gpu_rtx_pro_4500.");
  }
  return computeDevice;
}

function validateForecastSteps(value) {
  const steps = Number(value ?? 8);
  if (!Number.isInteger(steps) || steps < 1 || steps > 40) {
    throw new Error("Forecast steps must be a whole number from 1 to 40.");
  }
  return steps;
}

function validateScheduleNamePrefix(value) {
  if (typeof value !== "string") throw new Error("Scheduled execution name must be text.");
  const namePrefix = value.trim();
  if (!namePrefix) throw new Error("Scheduled execution name cannot be blank.");
  if (namePrefix.length > 70) throw new Error("Scheduled execution name must be 70 characters or fewer.");
  return namePrefix;
}

function scheduledRunName(namePrefix, timestamp = new Date().toISOString()) {
  return `${namePrefix} — ${timestamp.slice(0, 16).replace("T", " ")} UTC`;
}

function findReusableBaseData(workDir, runs = []) {
  const snapshots = listSnapshots(workDir);
  for (const run of runs) {
    const snapshot = snapshots.find((candidate) => candidate.initializationTime === run.initializationTime);
    if (snapshot && run.mode !== "inference" && run.baseDataPath && path.resolve(run.baseDataPath) === preparedPath(workDir, snapshot.id)) {
      return {
        path: preparedPath(workDir, snapshot.id),
        initializationTime: run.initializationTime,
        sourceRunId: run.id,
      };
    }
  }
  const latest = snapshots[0];
  if (!latest) return null;
  const sourceRun = runs.find((run) => run.initializationTime === latest.initializationTime && run.mode !== "inference");
  return { path: preparedPath(workDir, latest.id), initializationTime: latest.initializationTime, sourceRunId: sourceRun?.id || null };
}

function readJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") console.error(`Could not read ${filePath}: ${error.message}`);
    return fallback;
  }
}

function atomicWriteJson(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const temporary = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  fs.renameSync(temporary, filePath);
}

function durationMs(start, end = new Date().toISOString()) {
  return Math.max(0, new Date(end).getTime() - new Date(start).getTime());
}

function nextScheduledTime(schedule, from = Date.now()) {
  if (!schedule.enabled) return null;
  return new Date(from + PERIOD_MS[schedule.period] * schedule.frequency).toISOString();
}

function validateSchedule(input) {
  const totalRuns = Number(input?.totalRuns);
  const frequency = Number(input?.frequency);
  if (!Number.isSafeInteger(totalRuns) || totalRuns < 1 || totalRuns > 1000) throw new Error("Number of runs must be a whole number from 1 to 1000.");
  if (!Number.isSafeInteger(frequency) || frequency < 1 || frequency > 10000) throw new Error("Frequency must be a whole number from 1 to 10000.");
  if (!Object.hasOwn(PERIOD_MS, input?.period)) throw new Error("Choose a valid time period.");
  return { totalRuns, frequency, period: input.period };
}

function safeNumber(value) {
  return Number.isFinite(Number(value)) ? Number(value) : null;
}

async function directoryStats(root) {
  const result = { totalBytes: 0, snapshotBytes: 0, snapshotCount: 0, runCount: 0 };
  const runsRoot = path.join(root, "models", "google-graphcast-small", "runs");
  const visit = async (directory) => {
    let entries;
    try {
      entries = await fs.promises.readdir(directory, { withFileTypes: true });
    } catch (error) {
      if (error.code === "ENOENT") return;
      throw error;
    }
    await Promise.all(entries.map(async (entry) => {
      const filePath = path.join(directory, entry.name);
      if (entry.isDirectory()) return visit(filePath);
      if (!entry.isFile()) return undefined;
      const stat = await fs.promises.stat(filePath);
      result.totalBytes += stat.size;
      if (/\.(?:bin|json)$/.test(entry.name) && filePath.includes(`${path.sep}ui-surface${path.sep}`)) {
        result.snapshotBytes += stat.size;
        result.snapshotCount += 1;
      }
      return undefined;
    }));
  };
  try {
    result.runCount = (await fs.promises.readdir(runsRoot, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory()).length;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  await visit(root);
  return result;
}

function summarizeRunStorage(runDir) {
  const result = { artifactBytes: 0, snapshotBytes: 0, snapshotCount: 0 };
  if (!runDir || !fs.existsSync(runDir)) return result;
  const stack = [runDir];
  while (stack.length) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const filePath = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(filePath);
      else if (entry.isFile()) {
        const size = fs.statSync(filePath).size;
        result.artifactBytes += size;
        if (/\.(?:bin|json)$/.test(entry.name) && filePath.includes(`${path.sep}ui-surface${path.sep}`)) {
          result.snapshotBytes += size;
          result.snapshotCount += 1;
        }
      }
    }
  }
  return result;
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
    request.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        return resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        return reject(new Error("Request body must be valid JSON."));
      }
    });
    request.on("error", reject);
  });
}

class AdminService {
  constructor({ projectRoot, publishRoot, onRunUpdated = null, onScheduleRun = null, onValidateSchedule = null, canSchedule = null, runMetadata = null }) {
    this.projectRoot = projectRoot;
    this.pipelineRoot = path.join(projectRoot, "pipeline");
    this.publishRoot = publishRoot;
    this.workDir = path.join(this.pipelineRoot, "output", "era5t-graphcast-small");
    this.statePath = path.join(this.pipelineRoot, "admin-data", "state.json");
    const loadedState = readJson(this.statePath, defaultState());
    this.state = {
      ...defaultState(),
      ...loadedState,
      version: 6,
      schedule: { ...defaultState().schedule, ...loadedState.schedule },
      runs: Array.isArray(loadedState.runs) ? loadedState.runs : [],
      historyDeletions: { ...loadedState.historyDeletions },
      historyPins: { ...loadedState.historyPins },
    };
    this.state.schedule.computeDevice = validateComputeDevice(this.state.schedule.computeDevice);
    if (!Number.isInteger(this.state.schedule.totalRuns) && this.state.schedule.enabled) {
      this.state.schedule.enabled = false;
      this.state.schedule.migratedLegacy = true;
    }
    for (const run of this.state.runs) {
      run.mode ||= "full";
      run.computeDevice = validateComputeDevice(run.computeDevice);
      run.name ||= defaultRunName(run.mode, run.trigger, run.startedAt || run.queuedAt);
    }
    this.activeProcess = null;
    this.activeRunId = null;
    this.activeRunStartedAt = null;
    this.cancelTimer = null;
    this.scheduleStarting = false;
    this.onRunUpdated = onRunUpdated;
    this.onScheduleRun = onScheduleRun;
    this.onValidateSchedule = onValidateSchedule;
    this.canSchedule = canSchedule;
    this.runMetadata = runMetadata;
    this._recoverInterruptedRuns();
    this.scheduleTimer = setInterval(() => this._tickSchedule(), 15_000);
    this.scheduleTimer.unref();
  }

  close() {
    clearInterval(this.scheduleTimer);
    if (this.cancelTimer) clearTimeout(this.cancelTimer);
  }

  _recoverInterruptedRuns() {
    const endedAt = new Date().toISOString();
    let changed = false;
    for (const run of this.state.runs) {
      if (run.status === "running") {
        run.status = "failed";
        run.endedAt = endedAt;
        run.durationMs = durationMs(run.startedAt || run.queuedAt, endedAt);
        run.error = "The app server stopped before this execution completed.";
        changed = true;
      }
    }
    if (changed) this._save();
  }

  _save() {
    atomicWriteJson(this.statePath, this.state);
  }

  persistRunState() {
    this._save();
  }

  _notifyRunUpdated(run, finished = false) {
    if (!this.onRunUpdated) return;
    Promise.resolve(this.onRunUpdated(run, finished)).catch((error) => {
      console.error(`Could not report pipeline execution: ${error.message}`);
    });
  }

  setCallbacks({ onRunUpdated, onScheduleRun, onValidateSchedule, canSchedule, runMetadata, snapshotEnvironment, snapshotSelection } = {}) {
    if (onRunUpdated !== undefined) this.onRunUpdated = onRunUpdated;
    if (onScheduleRun !== undefined) this.onScheduleRun = onScheduleRun;
    if (onValidateSchedule !== undefined) this.onValidateSchedule = onValidateSchedule;
    if (canSchedule !== undefined) this.canSchedule = canSchedule;
    if (snapshotEnvironment !== undefined) this.snapshotEnvironment = snapshotEnvironment;
    if (snapshotSelection !== undefined) this.snapshotSelection = snapshotSelection;
    if (runMetadata !== undefined) this.runMetadata = runMetadata;
  }

  upsertExternalRun(run) {
    const existingIndex = this.state.runs.findIndex((candidate) => candidate.id === run.id);
    const existing = this.state.runs[existingIndex];
    if (this.historyDeletion(run.id) || existing?.removedFromHistory || (isFinishedRun(existing) && !isFinishedRun(run))) {
      return existing || run;
    }
    const copy = JSON.parse(JSON.stringify(run));
    delete copy.removedFromHistory;
    delete copy.historyPin;
    delete copy.historyDeletionPending;
    if (existingIndex === -1) this.state.runs.unshift(copy);
    else this.state.runs[existingIndex] = copy;
    this._save();
    return copy;
  }

  runningElapsedMs(runId) {
    if (runId !== this.activeRunId || this.activeRunStartedAt === null) return null;
    return Math.floor(performance.now() - this.activeRunStartedAt);
  }

  async status() {
    const storage = await directoryStats(this.publishRoot);
    const python = this._pythonCommand();
    const activeRuns = this.state.runs.filter((run) => run.status === "running" || run.status === "queued");
    const current = activeRuns[0] || null;
    const reusableBaseData = findReusableBaseData(this.workDir, this.state.runs);
    return {
      serverTime: new Date().toISOString(),
      pipeline: {
        snapshotDates: true,
        ready: fs.existsSync(python),
        python,
        publishRoot: path.relative(this.projectRoot, this.publishRoot),
        active: Boolean(this.activeProcess),
        reusableBaseData: reusableBaseData ? {
          initializationTime: reusableBaseData.initializationTime,
          sourceRunId: reusableBaseData.sourceRunId,
        } : null,
      },
      schedule: this.state.schedule,
      storage,
      currentRun: current,
      activeRuns,
      runs: this.state.runs
        .filter((run) => !run.removedFromHistory)
        .map((run) => ({
          ...run,
          historyPin: this.state.historyPins[run.id] || null,
          historyDeletionPending: Boolean(this.historyDeletion(run.id)),
        })),
    };
  }

  historyDeletion(id) {
    return Object.hasOwn(this.state.historyDeletions, id) ? this.state.historyDeletions[id] : null;
  }

  pendingHistoryDeletions(workerId = null) {
    return Object.entries(this.state.historyDeletions)
      .filter(([, request]) => request?.workerId === workerId)
      .map(([id]) => id);
  }

  historyRun(id) {
    return this.state.runs.find((run) => run.id === id && !run.removedFromHistory);
  }

  missingFinishedHistory(ids) {
    const known = new Set(this.state.runs.filter((run) => isFinishedRun(run) || run.removedFromHistory).map((run) => run.id));
    return ids.filter((id) => typeof id === "string" && !known.has(id) && !this.historyDeletion(id)).slice(0, 10);
  }

  historyPinSnapshot() {
    const pins = Object.fromEntries(this.state.runs.filter((run) => !run.removedFromHistory && Object.hasOwn(this.state.historyPins, run.id))
      .map((run) => [run.id, this.state.historyPins[run.id]]));
    return { revision: this.state.historyPinRevision, pins };
  }

  syncHistoryPins(masterId, snapshot) {
    if (!masterId || !Number.isSafeInteger(snapshot?.revision)) return;
    const sameMaster = this.state.historyPinMaster === masterId;
    if (sameMaster && this.state.historyPinRevision > snapshot.revision) return;
    const pins = Object.fromEntries(Object.entries(snapshot.pins || {}).filter(([id, rank]) =>
      /^[A-Za-z0-9._-]{1,128}$/.test(id) && Number.isSafeInteger(rank) && rank > 0));
    if (sameMaster && this.state.historyPinRevision === snapshot.revision
      && Object.keys(pins).length === Object.keys(this.state.historyPins).length
      && Object.entries(pins).every(([id, rank]) => this.state.historyPins[id] === rank)) return;
    const next = { ...this.state, historyPinMaster: masterId, historyPinRevision: snapshot.revision, historyPins: pins };
    atomicWriteJson(this.statePath, next);
    this.state = next;
  }

  renameHistoryRun(id, name) {
    const run = this.historyRun(id);
    if (!run) {
      const error = new Error("Execution not found.");
      error.code = "RUN_NOT_FOUND";
      throw error;
    }
    if (this.historyDeletion(id)) {
      const error = new Error("Execution deletion is pending.");
      error.code = "RUN_DELETION_PENDING";
      throw error;
    }
    run.name = validateRunName(name);
    this._save();
    return run;
  }

  setHistoryPin(id, pinned, confirmedDeletion) {
    if (typeof pinned !== "boolean") throw new Error("Choose whether to pin the execution.");
    const run = this.historyRun(id);
    if (!run) {
      const error = new Error("Execution not found.");
      error.code = "RUN_NOT_FOUND";
      throw error;
    }
    if (this.historyDeletion(id)) throw new Error("Execution deletion is pending.");
    const current = this.state.historyPins[id] || null;
    if (Boolean(current) === pinned) return { historyPin: current };
    const historyPinRevision = this.state.historyPinRevision + 1;
    const historyPins = { ...this.state.historyPins };
    if (pinned) historyPins[id] = historyPinRevision;
    else {
      delete historyPins[id];
      if (this.historyLimitIsDue()) {
        const alreadyDue = new Set(this.historyOverflowIds(this.state.historyPins));
        const deletionId = this.historyOverflowIds(historyPins).find((candidate) => !alreadyDue.has(candidate));
        if (deletionId && deletionId !== confirmedDeletion) return { unpinConfirmation: { deletionId } };
      }
    }
    const next = { ...this.state, historyPins, historyPinRevision };
    atomicWriteJson(this.statePath, next);
    this.state = next;
    return { historyPin: pinned ? historyPinRevision : null };
  }

  historyLimitIsDue() {
    return this.state.historyRetentionActive || this.state.runs.some((run) => run.historySettled && isFinishedRun(run));
  }

  historyOverflow() {
    if (!this.historyLimitIsDue()) return [];
    if (!this.state.historyRetentionActive) {
      const next = { ...this.state, historyRetentionActive: true };
      atomicWriteJson(this.statePath, next);
      this.state = next;
    }
    return this.historyOverflowIds(this.state.historyPins);
  }

  historyOverflowIds(pins) {
    return this.state.runs
      .filter((run) => isFinishedRun(run) && !run.removedFromHistory && !this.historyDeletion(run.id) && !pins[run.id])
      .sort((left, right) => historyTime(right) - historyTime(left))
      .slice(HISTORY_LIMIT)
      .map((run) => run.id);
  }

  requestHistoryDeletion(id, { masterId = null, allowMissing = false } = {}) {
    if (typeof id !== "string" || !/^[A-Za-z0-9._-]{1,128}$/.test(id)) throw new Error("Invalid execution ID.");
    const existing = this.historyDeletion(id);
    if (existing) return existing;
    const run = this.state.runs.find((candidate) => candidate.id === id);
    if (!run && !allowMissing) {
      const error = new Error("Execution not found.");
      error.code = "RUN_NOT_FOUND";
      throw error;
    }
    if (run && !isFinishedRun(run)) {
      const error = new Error("Finish or cancel the execution before deleting its history entry.");
      error.code = "RUN_NOT_FINISHED";
      throw error;
    }
    // Reserve the ID before cleanup so late worker reports cannot recreate the entry.
    const workerId = masterId && run?.nodeId !== masterId ? run?.nodeId || null : null;
    const deletion = { workerId };
    const historyDeletions = { ...this.state.historyDeletions, [id]: deletion };
    atomicWriteJson(this.statePath, { ...this.state, historyDeletions });
    this.state.historyDeletions = historyDeletions;
    return deletion;
  }

  finishHistoryDeletion(id, updatePinRevision = false) {
    const runs = this.state.runs.filter((run) => run.id !== id);
    const historyDeletions = { ...this.state.historyDeletions, [id]: true };
    const historyPins = { ...this.state.historyPins };
    delete historyPins[id];
    const historyPinRevision = this.state.historyPinRevision + Number(updatePinRevision && Boolean(this.state.historyPins[id]));
    const next = { ...this.state, runs, historyDeletions, historyPins, historyPinRevision };
    atomicWriteJson(this.statePath, next);
    this.state = next;
  }

  savedSnapshots(detailed = false) {
    const active = this.state.runs.find((run) => run.id === this.activeRunId);
    return listSnapshots(this.workDir, detailed).map((snapshot) => ({
      ...snapshot,
      inUse: Boolean(active && (!active.initializationTime || active.initializationTime === snapshot.initializationTime)),
    }));
  }

  removeSnapshot(id) {
    if (typeof id !== "string" || !snapshotTime(id)) {
      const error = new Error("Invalid snapshot identifier.");
      error.code = "BAD_SNAPSHOT";
      throw error;
    }
    const snapshot = this.savedSnapshots().find((candidate) => candidate.id === id);
    if (!snapshot) {
      const error = new Error("The saved snapshot was not found.");
      error.code = "SNAPSHOT_NOT_FOUND";
      throw error;
    }
    if (snapshot.inUse) {
      const error = new Error("The snapshot is in use by an active execution.");
      error.code = "SNAPSHOT_IN_USE";
      throw error;
    }
    deleteSnapshotFiles(this.workDir, id);
    return { deleted: id };
  }

  _pythonCommand(computeDevice = "cpu") {
    if (computeDevice === "gpu_rtx_pro_4500") {
      return process.env.PIPELINE_RTX_PRO_4500_PYTHON
        || path.join(this.pipelineRoot, ".venv-rtx-pro-4500", "bin", "python");
    }
    if (computeDevice === "gpu_amd") {
      return process.env.PIPELINE_AMD_PYTHON
        || path.join(this.pipelineRoot, ".venv-amd", "bin", "python");
    }
    return process.env.PIPELINE_PYTHON || path.join(this.pipelineRoot, ".venv", "bin", "python");
  }

  spawnSnapshotDownload(initializationTime, workDir) {
    const python = this._pythonCommand();
    if (!fs.existsSync(python)) throw new Error("Pipeline environment is not installed. Run npm run pipeline:setup first.");
    return spawn(python, [
      path.join(this.pipelineRoot, "scripts", "download_snapshot.py"),
      initializationTime.slice(0, 10), workDir, "--parent-pid", String(process.pid),
    ], {
      cwd: this.pipelineRoot,
      stdio: ["ignore", "pipe", "pipe"],
    });
  }

  checkCdsToken(signal) {
    const python = this._pythonCommand();
    if (!fs.existsSync(python)) {
      return { state: "unverified", detail: "Install the Python pipeline on Main to verify the token." };
    }
    return new Promise((resolve) => {
      execFile(python, [path.join(this.pipelineRoot, "scripts", "check_cds_token.py")], {
        cwd: this.pipelineRoot, signal, timeout: 8_000, maxBuffer: 4096,
      }, (error, stdout) => {
        const state = error ? "unverified" : stdout.trim();
        resolve({ state: ["valid", "missing", "rejected"].includes(state) ? state : "unverified" });
      });
    });
  }

  async handleRequest(request, response, pathname) {
    if (pathname === "/api/admin/status" && request.method === "GET") {
      this._sendJson(response, 200, await this.status());
      return true;
    }
    if (pathname === "/api/admin/runs" && request.method === "POST") {
      try {
        this._assertSameOrigin(request);
        const body = await collectBody(request);
        const options = {
          steps: body.steps,
          mode: body.mode,
          computeDevice: body.computeDevice,
          name: body.name,
          requestedDate: body.requestedDate,
          requestedSnapshotId: body.requestedSnapshotId,
        };
        const run = body.queueOnly ? this.queueRun("manual", options) : this.startRun("manual", options);
        this._sendJson(response, 202, { run });
      } catch (error) {
        this._sendJson(response, ["RUN_ACTIVE", "NO_BASE_DATA"].includes(error.code) ? 409 : 400, { error: error.message });
      }
      return true;
    }
    const startMatch = /^\/api\/admin\/runs\/([^/]+)\/start$/.exec(pathname);
    if (startMatch && request.method === "POST") {
      try {
        this._assertSameOrigin(request);
        const run = this.startQueuedRun(decodeURIComponent(startMatch[1]));
        this._sendJson(response, 202, { run });
      } catch (error) {
        this._sendJson(response, error.code === "RUN_NOT_FOUND" ? 404 : 409, { error: error.message });
      }
      return true;
    }
    const cancelMatch = /^\/api\/admin\/runs\/([^/]+)\/cancel$/.exec(pathname);
    if (cancelMatch && request.method === "POST") {
      try {
        this._assertSameOrigin(request);
        const run = this.cancelRun(decodeURIComponent(cancelMatch[1]));
        this._sendJson(response, 202, { run });
      } catch (error) {
        this._sendJson(response, error.code === "RUN_NOT_FOUND" ? 404 : 409, { error: error.message });
      }
      return true;
    }
    const runMatch = /^\/api\/admin\/runs\/([^/]+)$/.exec(pathname);
    if (runMatch && request.method === "PATCH") {
      try {
        this._assertSameOrigin(request);
        const body = await collectBody(request);
        const run = this.renameHistoryRun(decodeURIComponent(runMatch[1]), body.name);
        this._sendJson(response, 200, { run });
      } catch (error) {
        const status = error.code === "RUN_NOT_FOUND" ? 404 : error.code === "RUN_DELETION_PENDING" ? 409 : 400;
        this._sendJson(response, status, { error: error.message });
      }
      return true;
    }
    if (pathname === "/api/admin/schedule" && request.method === "PUT") {
      try {
        this._assertSameOrigin(request);
        const body = await collectBody(request);
        if (body.enabled !== false) throw new Error("Start or queue an execution to create a schedule.");
        this.state.schedule.enabled = false;
        this.state.schedule.nextRunAt = null;
        this._save();
        this._sendJson(response, 200, { schedule: this.state.schedule });
      } catch (error) {
        this._sendJson(response, 400, { error: error.message });
      }
      return true;
    }
    return false;
  }

  _assertSameOrigin(request) {
    if (request.headers["content-type"] !== "application/json") {
      throw new Error("Admin changes require an application/json request.");
    }
    const origin = request.headers.origin;
    if (origin && new URL(origin).host !== request.headers.host) {
      throw new Error("Cross-origin admin changes are not allowed.");
    }
  }

  _sendJson(response, status, value) {
    const body = JSON.stringify(value);
    response.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Length": Buffer.byteLength(body),
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(body);
  }

  validateNewSchedule(config) {
    validateSchedule(config);
    if (this.state.schedule.enabled) throw new Error("Stop the existing schedule before starting another.");
  }

  beginSchedule(config, run) {
    const input = validateSchedule(config);
    this.state.schedule = { ...input, id: crypto.randomUUID(), enabled: true, firstRunId: run.id,
      startedRuns: 0, nextRunAt: null, nodeId: run.nodeId || null, requestedDate: run.requestedDate,
      ...(run.requestedSnapshotId && { requestedSnapshotId: run.requestedSnapshotId }),
      computeDevice: run.computeDevice, computeConfig: run.computeConfig, steps: run.steps, namePrefix: run.name };
    this.observeScheduledFirstRun(run);
    this._save();
  }

  observeScheduledFirstRun(run) {
    const schedule = this.state.schedule;
    if (!schedule.enabled || schedule.firstRunId !== run.id || schedule.startedRuns) return;
    if (run.startedAt) {
      schedule.startedRuns = 1;
      schedule.enabled = schedule.startedRuns < schedule.totalRuns;
      schedule.nextRunAt = nextScheduledTime(schedule, Date.parse(run.startedAt));
      this._save();
    } else if (["canceled", "failed"].includes(run.status)) {
      schedule.enabled = false;
      this._save();
    }
  }

  async _tickSchedule() {
    const schedule = this.state.schedule;
    if (this.scheduleStarting || (this.canSchedule && !this.canSchedule())) return;
    if (!schedule.enabled || !schedule.nextRunAt || !schedule.startedRuns) return;
    if (Date.now() < new Date(schedule.nextRunAt).getTime()) return;
    this.scheduleStarting = true;
    try {
      const options = {
        mode: "inference", requestedDate: schedule.requestedDate, requestedSnapshotId: schedule.requestedSnapshotId,
        computeDevice: schedule.computeDevice,
        computeConfig: schedule.computeConfig,
        nodeId: schedule.nodeId,
        steps: schedule.steps,
        name: scheduledRunName(schedule.namePrefix),
      };
      const run = await (this.onScheduleRun ? this.onScheduleRun("scheduled", options) : this.startRun("scheduled", options));
      if (this.state.schedule.id !== schedule.id || !schedule.enabled) return;
      schedule.startedRuns++;
      schedule.enabled = schedule.startedRuns < schedule.totalRuns;
      schedule.nextRunAt = nextScheduledTime(schedule, Date.parse(run.startedAt));
      schedule.lastError = null;
      this._save();
    } catch (error) {
      if (this.state.schedule.id === schedule.id && schedule.lastError !== error.message) {
        schedule.lastError = error.message;
        this._save();
      }
    } finally {
      this.scheduleStarting = false;
    }
  }

  startRun(trigger, options = {}) {
    const run = this.queueRun(trigger, options);
    return this.startQueuedRun(run.id);
  }

  queueRun(trigger, options = {}) {
    const queuedOnThisNode = this.state.runs.some((run) => (
      run.status === "queued"
      && (!run.nodeId || !options.nodeId || run.nodeId === options.nodeId)
    ));
    if (this.activeProcess || queuedOnThisNode) {
      const error = new Error("A pipeline execution is already running.");
      error.code = "RUN_ACTIVE";
      throw error;
    }
    const computeDevice = validateComputeDevice(options.computeDevice);
    const python = this._pythonCommand(computeDevice);
    if (!fs.existsSync(python)) {
      const setupCommand = computeDevice === "gpu_amd" ? "npm run pipeline:setup:amd"
        : computeDevice === "gpu_rtx_pro_4500" ? "npm run pipeline:setup:rtx-pro-4500"
          : "npm run pipeline:setup";
      throw new Error(`Pipeline environment is not installed. Run ${setupCommand} first.`);
    }
    const steps = validateForecastSteps(options.steps);
    const now = new Date().toISOString();
    const requestedDate = options.requestedDate ?? null;
    const requestedSnapshotId = options.requestedSnapshotId ?? null;
    if (requestedDate !== null && !isDate(requestedDate)) throw new Error("Choose a valid UTC date.");
    if (requestedSnapshotId !== null && (!requestedDate || typeof requestedSnapshotId !== "string")) {
      throw new Error("Choose a saved snapshot for the selected UTC date.");
    }
    if (requestedDate && !executionDateAction(this.snapshotSelection?.() ?? this.savedSnapshots(), requestedDate, requestedSnapshotId).snapshot) {
      throw Object.assign(new Error("No saved snapshot is available for this date. Add one from the Data page."), { code: "NO_BASE_DATA" });
    }
    const mode = requestedDate ? "full" : validateRunMode(options.mode);
    const reusableBaseData = mode === "inference" ? findReusableBaseData(this.workDir, this.state.runs) : null;
    if (mode === "inference" && !reusableBaseData) {
      const error = new Error("Inference-only requires base data from a previous full pipeline run.");
      error.code = "NO_BASE_DATA";
      throw error;
    }
    const run = {
      id: crypto.randomUUID(),
      name: validateRunName(options.name, defaultRunName(mode, trigger, now)),
      trigger,
      mode,
      computeDevice,
      computeConfig: options.computeConfig || computeDevice,
      baseSourceRunId: reusableBaseData?.sourceRunId || null,
      status: "queued",
      stage: "starting",
      steps,
      requestedDate,
      ...(requestedSnapshotId !== null && { requestedSnapshotId }),
      inputAction: null,
      queuedAt: now,
      startedAt: null,
      endedAt: null,
      durationMs: null,
      downloadDurationMs: null,
      preparationDurationMs: null,
      inferenceDurationMs: null,
      inferenceTimings: [],
      inferenceBackend: null,
      inferenceDevice: null,
      publishDurationMs: null,
      snapshotBytes: null,
      snapshotCount: null,
      artifactBytes: null,
      initializationTime: null,
      publishedRunId: null,
      error: null,
      logs: [],
      skippedStages: [],
      ...(typeof this.runMetadata === "function" ? this.runMetadata() : this.runMetadata || {}),
    };
    const computeDescriptions = {
      cpu: "CPU (JAX platform: cpu)",
      gpu_l4: "GPU L4 (JAX platform: cuda)",
      gpu_rtx_pro_4500: "GPU NVIDIA RTX PRO 4500 Blackwell Server Edition (JAX platform: cuda)",
      gpu_amd: "GPU AMD Radeon AI PRO R9700 (JAX platform: rocm)",
    };
    run.logs.push({
      at: now,
      source: "stdout",
      message: `Queued by an administrator. Compute target: ${computeDescriptions[computeDevice]}`,
    });
    this.state.runs.unshift(run);
    this._save();
    this._notifyRunUpdated(run);

    return run;
  }

  startQueuedRun(runId) {
    const run = this.state.runs.find((candidate) => candidate.id === runId);
    if (!run) {
      const error = new Error("Execution not found.");
      error.code = "RUN_NOT_FOUND";
      throw error;
    }
    if (run.status !== "queued") {
      const error = new Error("This pipeline execution is not queued.");
      error.code = "RUN_NOT_QUEUED";
      throw error;
    }
    if (this.activeProcess) {
      const error = new Error("A pipeline execution is already running.");
      error.code = "RUN_ACTIVE";
      throw error;
    }
    const computeDevice = validateComputeDevice(run.computeDevice);
    const python = this._pythonCommand(computeDevice);
    if (!fs.existsSync(python)) {
      const setupCommand = computeDevice === "gpu_amd" ? "npm run pipeline:setup:amd"
        : computeDevice === "gpu_rtx_pro_4500" ? "npm run pipeline:setup:rtx-pro-4500"
          : "npm run pipeline:setup";
      throw new Error(`Pipeline environment is not installed. Run ${setupCommand} first.`);
    }
    const steps = validateForecastSteps(run.steps);
    const selected = run.requestedDate
      ? executionDateAction(this.snapshotSelection?.() ?? this.savedSnapshots(), run.requestedDate, run.requestedSnapshotId).snapshot
      : null;
    if (run.requestedDate && !selected) {
      throw Object.assign(new Error("No saved snapshot is available for this date. Add one from the Data page."), { code: "NO_BASE_DATA" });
    }
    const mode = run.requestedDate ? (selected ? "inference" : "full") : validateRunMode(run.mode);
    const reusableBaseData = selected ? {
      path: preparedPath(this.workDir, selected.id),
      initializationTime: selected.initializationTime,
    } : mode === "inference" ? findReusableBaseData(this.workDir, this.state.runs) : null;
    if (mode === "inference" && !reusableBaseData) {
      const error = new Error("Inference-only requires base data from a previous full pipeline run.");
      error.code = "NO_BASE_DATA";
      throw error;
    }
    const monotonicStart = performance.now();
    const startedAt = new Date().toISOString();
    run.startedAt = startedAt;
    run.mode = mode;
    run.initializationTime = reusableBaseData?.initializationTime || (run.requestedDate ? `${run.requestedDate}T00:00:00Z` : null);
    if (reusableBaseData) run.inputAction = "reuse";
    else if (run.requestedDate) run.inputAction = "download";
    run.logs.push({ at: startedAt, source: "stdout", message: "Queued execution started by an administrator." });

    const runner = path.join(this.pipelineRoot, "scripts", "run_admin_pipeline.py");
    const args = [
      runner,
      "--mode", mode,
      "--compute-device", computeDevice,
      "--execution-id", run.id,
      "--steps", String(steps),
      "--work-dir", this.workDir,
      "--publish-dir", this.publishRoot,
    ];
    if (reusableBaseData) {
      args.push(
        "--base-data", reusableBaseData.path,
        "--initialization-time", reusableBaseData.initializationTime,
      );
    } else if (run.requestedDate) {
      args.push("--initialization-time", run.initializationTime);
    }
    const child = spawn(python, args, {
      cwd: this.pipelineRoot,
      detached: process.platform !== "win32",
      env: {
        ...process.env,
        ...this.snapshotEnvironment?.(),
        PYTHONUNBUFFERED: "1",
        PYTHONPATH: [path.join(this.pipelineRoot, "src"), process.env.PYTHONPATH].filter(Boolean).join(path.delimiter),
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    this.activeProcess = child;
    this.activeRunId = run.id;
    run.snapshotProcessId = this.snapshotEnvironment ? child.pid : null;
    this.activeRunStartedAt = monotonicStart;
    run.status = "running";
    this._save();
    this._notifyRunUpdated(run);
    this._captureOutput(run, child.stdout, "stdout");
    this._captureOutput(run, child.stderr, "stderr");
    child.on("error", (error) => this._finishRun(run, 1, error));
    child.on("close", (code) => this._finishRun(run, code, null));
    return run;
  }

  cancelRun(runId) {
    const run = this.state.runs.find((candidate) => candidate.id === runId);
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
    if (run.status === "queued") {
      const canceledAt = new Date().toISOString();
      run.status = "canceled";
      run.stage = "canceled";
      run.endedAt = canceledAt;
      run.durationMs = 0;
      run.logs.push({ at: canceledAt, source: "stdout", message: "Queued execution canceled by an administrator." });
      this._save();
      this._notifyRunUpdated(run, true);
      return run;
    }
    if (!this.activeProcess || this.activeRunId !== run.id) {
      const error = new Error("This pipeline execution is not running on this node.");
      error.code = "RUN_NOT_LOCAL";
      throw error;
    }
    if (run.cancelRequestedAt) return run;

    run.cancelRequestedAt = new Date().toISOString();
    run.logs.push({ at: run.cancelRequestedAt, source: "stdout", message: "Stop requested by an administrator." });
    this._save();
    this._notifyRunUpdated(run);

    const child = this.activeProcess;
    try {
      this._signalProcess(child, "SIGTERM");
    } catch (error) {
      delete run.cancelRequestedAt;
      run.logs.push({ at: new Date().toISOString(), source: "stderr", message: `Could not stop pipeline: ${error.message}` });
      this._save();
      this._notifyRunUpdated(run);
      error.code = "CANCEL_FAILED";
      throw error;
    }
    this.cancelTimer = setTimeout(() => {
      if (this.activeProcess !== child) return;
      try {
        this._signalProcess(child, "SIGKILL");
      } catch (error) {
        delete run.cancelRequestedAt;
        run.logs.push({ at: new Date().toISOString(), source: "stderr", message: `Could not force-stop pipeline: ${error.message}` });
        this.cancelTimer = null;
        this._save();
        this._notifyRunUpdated(run);
      }
    }, 5_000);
    this.cancelTimer.unref();
    return run;
  }

  _signalProcess(child, signal) {
    if (process.platform !== "win32" && Number.isInteger(child.pid) && child.pid > 0) {
      try {
        process.kill(-child.pid, signal);
        return true;
      } catch (error) {
        if (error.code !== "ESRCH") throw error;
      }
    }
    return child.kill(signal);
  }

  _captureOutput(run, stream, source) {
    const lines = readline.createInterface({ input: stream });
    lines.on("line", (line) => {
      if (line.startsWith(EVENT_PREFIX)) {
        try {
          this._applyEvent(run, JSON.parse(line.slice(EVENT_PREFIX.length)));
          return;
        } catch (error) {
          this._appendLog(run, "stderr", `Could not parse pipeline event: ${error.message}`);
        }
      }
      this._appendLog(run, source, line);
    });
  }

  _appendLog(run, source, message) {
    run.logs.push({ at: new Date().toISOString(), source, message });
    if (run.logs.length > MAX_LOG_LINES) run.logs.splice(0, run.logs.length - MAX_LOG_LINES);
    this._save();
    this._notifyRunUpdated(run);
  }

  _applyEvent(run, event) {
    if (event.type === "stage") {
      run.stage = event.stage;
      if (event.status === "complete") run[`${event.stage}DurationMs`] = safeNumber(event.durationMs);
      if (event.status === "skipped" && !run.skippedStages.includes(event.stage)) run.skippedStages.push(event.stage);
    } else if (event.type === "metadata") {
      if (event.initializationTime) run.initializationTime = event.initializationTime;
      if (["reuse", "download"].includes(event.inputAction)) run.inputAction = event.inputAction;
      if (event.runId) run.publishedRunId = event.runId;
      if (event.runDir) run.runDir = event.runDir;
      if (event.baseDataPath) run.baseDataPath = event.baseDataPath;
      if (event.inferenceBackend) run.inferenceBackend = String(event.inferenceBackend).slice(0, 30);
      if (event.inferenceDevice) run.inferenceDevice = String(event.inferenceDevice).slice(0, 200);
    } else if (event.type === "inference_timing") {
      const name = typeof event.name === "string" && /^[A-Za-z][A-Za-z0-9]{0,49}$/.test(event.name)
        ? event.name
        : null;
      const duration = safeNumber(event.durationMs);
      if (name && duration !== null) {
        if (!Array.isArray(run.inferenceTimings)) run.inferenceTimings = [];
        const timing = {
          name,
          label: typeof event.label === "string" ? event.label.slice(0, 100) : name,
          durationMs: duration,
        };
        const existing = run.inferenceTimings.findIndex((entry) => entry.name === name);
        if (existing === -1) run.inferenceTimings.push(timing);
        else run.inferenceTimings[existing] = timing;
      }
    }
    this._save();
    this._notifyRunUpdated(run);
  }

  _finishRun(run, code, processError) {
    if (isFinishedRun(run)) return;
    if (this.cancelTimer) clearTimeout(this.cancelTimer);
    this.cancelTimer = null;
    const elapsedMs = this.runningElapsedMs(run.id);
    this.activeProcess = null;
    this.activeRunId = null;
    this.activeRunStartedAt = null;
    run.endedAt = new Date().toISOString();
    run.durationMs = elapsedMs ?? durationMs(run.startedAt, run.endedAt);
    run.snapshotProcessId = null;
    if (run.cancelRequestedAt) {
      run.stage = "canceled";
      run.status = "canceled";
      run.error = null;
    } else {
      run.stage = code === 0 ? "complete" : "failed";
      run.status = code === 0 ? "complete" : "failed";
    }
    if (!run.cancelRequestedAt && processError) run.error = processError.message;
    else if (!run.cancelRequestedAt && code !== 0) {
      run.error = [...run.logs].reverse().find((line) => line.source === "stderr")?.message
        || `Pipeline exited with status ${code}.`;
    }
    if (!run.cancelRequestedAt && code === 0 && run.runDir) Object.assign(run, summarizeRunStorage(run.runDir));
    run.historySettled = true;
    this._save();
    this._notifyRunUpdated(run, true);
  }
}

module.exports = {
  AdminService,
  defaultRunName,
  directoryStats,
  findReusableBaseData,
  isFinishedRun,
  nextScheduledTime,
  scheduledRunName,
  validateComputeDevice,
  validateForecastSteps,
  validateRunMode,
  validateRunName,
  validateScheduleNamePrefix,
  validateSchedule,
};
