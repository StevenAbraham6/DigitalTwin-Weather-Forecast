const elements = {
  setup: document.querySelector("#node-setup"),
  dashboard: document.querySelector("#admin-dashboard"),
  slaveLanding: document.querySelector("#slave-landing"),
  slaveLandingVersion: document.querySelector("#slave-landing-version"),
  slaveVersion: document.querySelector("#slave-version"),
  masterAdminLink: document.querySelector("#master-admin-link"),
  proceedSlaveAdmin: document.querySelector("#proceed-slave-admin"),
  displayLink: document.querySelector("#display-link"),
  nodeName: document.querySelector("#node-name"),
  serverModel: document.querySelector("#server-model"),
  nodeSlot: document.querySelector("#node-slot"),
  masterUrlField: document.querySelector("#master-url-field"),
  masterUrl: document.querySelector("#master-url"),
  saveNode: document.querySelector("#save-node"),
  setupMessage: document.querySelector("#setup-message"),
  chassis: document.querySelector("#chassis"),
  chassisMessage: document.querySelector("#chassis-message"),
  chassisRegistration: document.querySelector("#chassis-registration"),
  chassisRegistrationMessage: document.querySelector("#chassis-registration-message"),
  editChassisSlot: document.querySelector("#edit-chassis-slot"),
  executionDialog: document.querySelector("#execution-dialog"),
  executionDialogTitle: document.querySelector("#execution-dialog-title"),
  newExecution: document.querySelector("#new-execution"),
  closeExecutionDialog: document.querySelector("#close-execution-dialog"),
  executionNode: document.querySelector("#execution-node"),
  loadError: document.querySelector("#admin-load-error"),
  runNow: document.querySelector("#run-now"),
  queueRun: document.querySelector("#queue-run"),
  runName: document.querySelector("#run-name"),
  computeDevice: document.querySelector("#compute-device"),
  forecastSteps: document.querySelector("#forecast-steps"),
  datePrevious: document.querySelector("#date-previous"),
  dateNext: document.querySelector("#date-next"),
  dateMonth: document.querySelector("#date-month"),
  dateDays: document.querySelector("#date-days"),
  dateSource: document.querySelector("#date-source"),
  datePreview: document.querySelector("#date-preview"),
  confirmDownload: document.querySelector("#confirm-snapshot-download"),
  runMessage: document.querySelector("#run-message"),
  executionStatus: document.querySelector("#execution-status"),
  scheduleEnabled: document.querySelector("#schedule-enabled"),
  runsPerPeriod: document.querySelector("#runs-per-period"),
  schedulePeriod: document.querySelector("#schedule-period"),
  saveSchedule: document.querySelector("#save-schedule"),
  scheduleMessage: document.querySelector("#schedule-message"),
  scheduleHint: document.querySelector("#schedule-hint"),
  scheduleUseLatest: document.querySelector("#schedule-use-latest"),
  activeRun: document.querySelector("#active-run"),
  activeRunTabs: document.querySelector("#active-run-tabs"),
  activeTitle: document.querySelector("#active-title"),
  activeElapsed: document.querySelector("#active-elapsed"),
  activeElapsedStale: document.querySelector("#active-elapsed-stale"),
  stopRun: document.querySelector("#stop-run"),
  stopMessage: document.querySelector("#stop-message"),
  progressBar: document.querySelector("#progress-bar"),
  stageList: document.querySelector("#stage-list"),
  liveInferenceSteps: document.querySelector("#live-inference-steps"),
  liveInferenceStepList: document.querySelector("#live-inference-step-list"),
  liveLog: document.querySelector("#live-log"),
  liveTab: document.querySelector("#live-tab"),
  historyTab: document.querySelector("#history-tab"),
  liveView: document.querySelector("#live-view"),
  historyView: document.querySelector("#history-view"),
  dataTab: document.querySelector("#data-tab"),
  dataView: document.querySelector("#data-view"),
  settingsTab: document.querySelector("#settings-tab"),
  settingsView: document.querySelector("#settings-view"),
  dataNode: document.querySelector("#data-node"),
  dataMessage: document.querySelector("#data-message"),
  snapshotDownloadControls: document.querySelector("#snapshot-download-controls"),
  startDownload: document.querySelector("#download-snapshot"),
  startUpload: document.querySelector("#upload-snapshot"),
  downloadError: document.querySelector("#snapshot-download-error"),
  dataRefresh: document.querySelector("#refresh-data"),
  dataRows: document.querySelector("#saved-snapshots"),
  snapshotSyncNodes: document.querySelector("#snapshot-sync-nodes"),
  emptySnapshots: document.querySelector("#empty-snapshots"),
  history: document.querySelector("#run-history"),
  historyMessage: document.querySelector("#history-message"),
  historyOptions: document.querySelector("#history-options"),
  historyPinAction: document.querySelector("#set-history-pin"),
  historyPinIcon: document.querySelector("#history-pin-icon"),
  deleteHistoryEntry: document.querySelector("#delete-history-entry"),
  historyPagination: document.querySelector("#history-pagination"),
  historyPageSummary: document.querySelector("#history-page-summary"),
  historyPageNumber: document.querySelector("#history-page-number"),
  historyPrevious: document.querySelector("#history-previous"),
  historyNext: document.querySelector("#history-next"),
  emptyHistory: document.querySelector("#empty-history"),
  refresh: document.querySelector("#refresh"),
  logDialog: document.querySelector("#log-dialog"),
  dialogTitle: document.querySelector("#dialog-title"),
  dialogCompute: document.querySelector("#dialog-compute"),
  dialogSnapshotCount: document.querySelector("#dialog-snapshot-count"),
  dialogInferenceDuration: document.querySelector("#dialog-inference-duration"),
  dialogStarted: document.querySelector("#dialog-started"),
  dialogSnapshotUsed: document.querySelector("#dialog-snapshot-used"),
  dialogRunError: document.querySelector("#dialog-run-error"),
  dialogInferenceStepList: document.querySelector("#dialog-inference-step-list"),
  dialogLogs: document.querySelector("#dialog-logs"),
  dialogLog: document.querySelector("#dialog-log"),
  retryTelemetry: document.querySelector("#retry-telemetry"),
  telemetryMessage: document.querySelector("#telemetry-message"),
  telemetryContent: document.querySelector("#telemetry-content"),
  telemetryTooltip: document.querySelector("#telemetry-tooltip"),
  closeDialog: document.querySelector("#close-dialog"),
};

const stages = ["download", "preparation", "inference", "publish"];
const { DAY_MS, REUSE_DAYS, dateAction, snapshotForDate, executionDateAction, executionMonths, uploadDateAction } = window.snapshotDates || {};
const MONTH_FORMAT = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
const UTC_DAY_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });
const UTC_TIME_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", hourCycle: "h23", timeZone: "UTC" });
const calendarStorms = new CalendarStorms({
  grid: elements.dateDays, dialog: elements.executionDialog, panel: document.querySelector("#storm-details"),
  status: document.querySelector("#storm-status"), dateFormat: UTC_DAY_FORMAT, api,
});
const stageLabels = { download: "Download data", preparation: "Prepare inputs", inference: "Run inference", publish: "Validate & publish" };
const inferenceSteps = [
  { name: "processSetup", label: "Process and device setup" },
  { name: "inputLoad", label: "Load prepared input" },
  { name: "targetPreparation", label: "Prepare forecast tensors" },
  { name: "checkpointLoad", label: "Load checkpoint and statistics" },
  { name: "inputExtraction", label: "Extract model inputs and forcings" },
  { name: "jaxCompilation", label: "JAX lower and compile" },
  { name: "modelRollout", label: (run) => `GraphCast rollout (${run.steps || "—"} steps)` },
  { name: "deviceToHost", label: "Transfer forecast to host" },
  { name: "netcdfWrite", label: "Write native NetCDF" },
  { name: "runnerTotal", label: "Inference runner total", total: true },
];
let latestState = null;
let pollTimer = null;
let refreshSequence = 0;
let editingChassisSlot = false;
let slaveAdminAllowed = false;
let scheduleHydrated = false;
let submittingExecution = false;
let submittingDownload = false;
let downloadCalendarError = "";
let selectedDate = null;
let calendarMonth = null;
let calendarInventory = null;
let calendarRequest = 0;
let calendarRefreshAt = 0;
let calendarNodeId = null;
let calendarError = "";
let dataRequest = 0;
let dataNodeSignature = "";
let dataRowsSignature = "";
let loadingData = false;
const stoppingDownloads = new Set();
let downloadTimer = null;
let downloadClockOffset = null;
const historyPageSize = 10;
let historyPage = 0;
let openHistoryOptions = null;
let nodeOptionsSignature = "";
let selectedActiveRunId = null;
let runClockInterval = null;
const runClocks = new Map();
let selectedDialogRun = null;
let telemetryRequest = null;
let telemetryChartState = null;
const pendingRunActions = new Set();
const messageTimers = new WeakMap();
const messageDurationMs = 5000;
const chassis = new ChassisView(elements.chassis, {
  selectNode: (id) => {
    if (!latestState.nodes.some((node) => node.id === id && node.connected)) return;
    elements.executionNode.value = id;
    updateComputeOptions();
    render(latestState);
  },
  startRun: (run, button) => startQueuedRun(run, button, elements.chassisMessage),
  stopRun: (run, button) => stopRun(run, button, elements.chassisMessage),
  pending: (id) => pendingRunActions.has(id),
});

const configLabels = {
  cpu_12c: "CPU 12c",
  cpu_20c: "CPU 20c",
  cpu_32c: "CPU 32c",
  gpu_amd: "GPU AMD Radeon AI PRO R9700",
  gpu_l4: "GPU Nvidia L4",
  gpu_rtx_pro_4500: "GPU Nvidia RTX PRO 4500",
};

function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return "—";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) { value /= 1024; index += 1; }
  return `${value.toFixed(index === 0 ? 0 : value >= 10 ? 1 : 2)} ${units[index]}`;
}

function formatDuration(milliseconds) {
  if (!Number.isFinite(milliseconds)) return "—";
  const totalSeconds = Math.round(milliseconds / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours) return `${hours}h ${minutes}m`;
  return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
}

function formatRunElapsed(milliseconds) {
  if (!Number.isFinite(milliseconds)) return "—";
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = String(Math.floor(seconds / 60) % 60).padStart(2, "0");
  const remainder = String(seconds % 60).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  return `${hours ? `${hours}:` : ""}${minutes}:${remainder}`;
}

function activeRunsFor(state) {
  return state.activeRuns || (state.currentRun ? [state.currentRun] : []);
}

function elapsedAt(clock, now) {
  return clock.elapsedMs + (clock.stale ? 0 : now - clock.sampledAt);
}

function sampleRunClock(run, node, serverTime) {
  const now = performance.now();
  const previous = runClocks.get(run.id);
  const measured = Number.isFinite(run.elapsedMs);
  const stale = run.elapsedStale || node?.connected === false;
  const received = measured ? run.elapsedMs : Date.parse(serverTime) - Date.parse(run.startedAt);
  // Keep an execution-node sample if a later response only supplies timestamps.
  if (!measured && (previous?.measured || stale || !Number.isFinite(received))) {
    if (previous && stale) {
      runClocks.set(run.id, { ...previous, elapsedMs: elapsedAt(previous, now), sampledAt: now, stale: true });
    }
    return;
  }
  const prior = previous && previous.measured === measured ? elapsedAt(previous, now) : 0;
  runClocks.set(run.id, { elapsedMs: Math.max(0, received, prior), sampledAt: now, stale, measured });
}

function syncRunClocks(state) {
  const running = new Set();
  for (const run of activeRunsFor(state)) {
    if (run.status !== "running") continue;
    running.add(run.id);
    const node = state.nodes.find((node) => run.nodeId ? node.id === run.nodeId : node.self);
    sampleRunClock(run, node, state.serverTime);
  }
  for (const id of runClocks.keys()) {
    if (!running.has(id)) runClocks.delete(id);
  }
}

function renderRunClocks() {
  const now = performance.now();
  const reading = (id) => {
    const clock = runClocks.get(id);
    return { text: clock ? formatRunElapsed(elapsedAt(clock, now)) : "—", stale: clock?.stale === true };
  };
  chassis.updateElapsedTimers(reading);
  const active = reading(selectedActiveRunId);
  if (elements.activeElapsed.textContent !== active.text) elements.activeElapsed.textContent = active.text;
  elements.activeElapsedStale.hidden = !active.stale;

  const ticking = [...runClocks.values()].some((clock) => !clock.stale);
  if (ticking && runClockInterval === null) {
    runClockInterval = setInterval(renderRunClocks, 1000);
  } else if (!ticking && runClockInterval !== null) {
    clearInterval(runClockInterval);
    runClockInterval = null;
  }
}

function formatInferenceDuration(milliseconds, { compact = false } = {}) {
  if (!Number.isFinite(milliseconds)) return "—";
  const roundedMilliseconds = Math.max(0, Math.round(milliseconds));
  const hours = Math.floor(roundedMilliseconds / 3600000);
  const minutes = Math.floor((roundedMilliseconds % 3600000) / 60000);
  const seconds = ((roundedMilliseconds % 60000) / 1000).toFixed(compact ? 1 : 3);
  const display = compact ? seconds.replace(/\.?0+$/, "") : seconds;
  if (hours) return `${hours}h ${minutes}m ${display}s`;
  if (minutes) return `${minutes}m ${display}s`;
  return `${display}s`;
}

function formatDate(value, options = {}) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", ...options }).format(new Date(value));
}

function formatUtc(value) {
  return value ? `${UTC_TIME_FORMAT.format(new Date(value))} UTC` : "—";
}

function setMessage(element, message, error = false) {
  clearTimeout(messageTimers.get(element));
  element.textContent = message;
  element.classList.toggle("error", error);
  messageTimers.set(element, setTimeout(() => {
    element.textContent = "";
    element.classList.remove("error");
    messageTimers.delete(element);
  }, messageDurationMs));
}

function renderInferenceSteps(container, list, run, { live = false } = {}) {
  const timings = Array.isArray(run.inferenceTimings) ? run.inferenceTimings : [];
  const timingsByName = new Map(timings.map((timing) => [timing.name, timing]));
  const firstIncomplete = inferenceSteps.find((step) => !timingsByName.has(step.name))?.name;
  const inferenceStarted = run.stage === "inference" || stages.indexOf(run.stage) > stages.indexOf("inference") || timings.length > 0;

  list.replaceChildren(...inferenceSteps.map((step) => {
    const timing = timingsByName.get(step.name);
    const active = live && inferenceStarted && run.stage === "inference" && !timing && step.name === firstIncomplete;
    const item = document.createElement("li");
    item.className = `inference-step ${timing ? "complete" : active ? "active" : "pending"}${step.total ? " total" : ""}`;

    const marker = document.createElement("span");
    marker.className = "inference-step-marker";
    marker.setAttribute("aria-hidden", "true");
    marker.textContent = timing ? "✓" : active ? "●" : "○";

    const label = document.createElement("span");
    label.className = "inference-step-label";
    label.textContent = timing?.label || (typeof step.label === "function" ? step.label(run) : step.label);

    const duration = document.createElement("strong");
    duration.className = "inference-step-duration";
    duration.textContent = timing
      ? formatInferenceDuration(timing.durationMs)
      : active
        ? "Running…"
        : live
          ? "Waiting"
          : "Not recorded";

    item.append(marker, label, duration);
    return item;
  }));
  container.hidden = false;
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    cache: "no-store",
    ...options,
    headers: options.body ? { "Content-Type": "application/json", ...options.headers } : options.headers,
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status})`);
  return body;
}

const softwarePanel = new window.SoftwarePanel(api);
let requestedSettings = new URLSearchParams(location.search).get("view") === "settings";

async function refresh() {
  const sequence = ++refreshSequence;
  try {
    const state = await api("/api/admin/status");
    if (sequence !== refreshSequence) return;
    latestState = state;
    elements.loadError.hidden = true;
    if (!state.configured || editingChassisSlot) {
      renderSetup(latestState.savedProfile);
      scheduleNextPoll(10000);
      return;
    }
    elements.setup.hidden = true;
    elements.settingsTab.hidden = state.node.role !== "master";
    if (requestedSettings && state.node.role === "master") {
      requestedSettings = false;
      selectDashboardTab(elements.settingsTab);
    } else if (state.node.role === "slave" && !elements.settingsView.hidden) selectDashboardTab(elements.liveTab);
    window.renderSoftwareMismatch(elements.slaveLandingVersion, state.softwareMismatch);
    window.renderSoftwareMismatch(elements.slaveVersion, state.softwareMismatch);
    if (state.node.role === "slave" && !slaveAdminAllowed) {
      elements.masterAdminLink.href = new URL("/admin/", state.savedProfile.masterUrl).href;
      elements.slaveLanding.hidden = false;
      elements.dashboard.hidden = true;
      elements.displayLink.hidden = true;
      scheduleNextPoll(10000);
      return;
    }
    elements.slaveLanding.hidden = true;
    elements.dashboard.hidden = false;
    syncRunClocks(state);
    render(latestState);
    scheduleNextPoll(latestState.pipeline.active ? 2500 : elements.dataView.hidden ? 10000 : 5000);
  } catch (error) {
    if (sequence !== refreshSequence) return;
    const now = performance.now();
    for (const clock of runClocks.values()) {
      clock.elapsedMs = elapsedAt(clock, now);
      clock.stale = true;
    }
    renderRunClocks();
    elements.loadError.textContent = `Could not load the admin panel. ${error.message}`;
    elements.loadError.hidden = !elements.settingsView.hidden && Boolean(softwarePanel.state?.maintenance);
    scheduleNextPoll(15000);
  }
}

function scheduleNextPoll(delay) {
  clearTimeout(pollTimer);
  pollTimer = setTimeout(refresh, delay);
}

function renderSetup(profile = {}, reset = false) {
  softwarePanel.setVisible(false);
  runClocks.clear();
  renderRunClocks();
  elements.setup.hidden = false;
  elements.slaveLanding.hidden = true;
  elements.dashboard.hidden = true;
  elements.displayLink.hidden = true;
  if (reset || !elements.nodeSlot.options.length) {
    const role = profile.role === "slave" ? "slave" : "master";
    document.querySelector(`input[name="node-role"][value="${role}"]`).checked = true;
    elements.nodeName.value = profile.name || (role === "master" ? "Master" : "Slave");
    elements.serverModel.value = profile.serverModel || "XE130c M8";
    updateSlotOptions(profile.slot);
    elements.masterUrl.value = profile.masterUrl || "";
    const selected = new Set(profile.config || ["cpu_12c"]);
    document.querySelectorAll('input[name="node-config"]').forEach((input) => { input.checked = selected.has(input.value); });
  }
  updateRoleFields();
}

function updateSlotOptions(selected = Number(elements.nodeSlot.value)) {
  const { options, value } = slotOptions(elements.serverModel.value, selected);
  elements.nodeSlot.replaceChildren(...options);
  elements.nodeSlot.value = value;
}

function updateRoleFields() {
  const role = document.querySelector('input[name="node-role"]:checked')?.value || "master";
  elements.masterUrlField.hidden = role !== "slave";
}

function getSelectedNode() {
  return latestState?.nodes?.find((node) => node.id === elements.executionNode.value) || latestState?.nodes?.[0] || null;
}

function updateNodeOptions(nodes = [], schedule = {}) {
  const available = nodes.filter((node) => node.self || node.connected);
  const signature = JSON.stringify(available.map((node) => [node.id, node.name, node.active, node.snapshotReady, node.config]));
  if (signature === nodeOptionsSignature) return;
  const previous = elements.executionNode.value || schedule.nodeId;
  elements.executionNode.replaceChildren(...available.map((node) => {
    const option = document.createElement("option");
    option.value = node.id;
    const status = node.active ? "busy" : node.snapshotReady === false ? "syncing" : "available";
    option.textContent = `${node.name}${node.self ? " (this node)" : ""} · ${status}`;
    return option;
  }));
  if (available.some((node) => node.id === previous)) elements.executionNode.value = previous;
  nodeOptionsSignature = signature;
  updateComputeOptions();
}

function updateComputeOptions() {
  const node = getSelectedNode();
  const previous = elements.computeDevice.value;
  elements.computeDevice.replaceChildren(...(node?.config || []).map((config) => {
    const option = document.createElement("option");
    option.value = config;
    option.textContent = configLabels[config] || config;
    return option;
  }));
  if (node?.config.includes(previous)) elements.computeDevice.value = previous;
  updateRunAvailability();
}

function formatPercent(value) { return Number.isFinite(value) ? `${Math.round(value)}%` : "—"; }
function formatTemperature(value) { return Number.isFinite(value) ? `${Math.round(value)}°C` : "—"; }

function render(state) {
  const { schedule, runs } = state;
  const activeRuns = activeRunsFor(state);
  updateNodeOptions(state.nodes, schedule);
  const selectedNode = getSelectedNode();
  const selectedActive = Boolean(selectedNode?.active);
  elements.displayLink.hidden = state.node.role !== "master";
  elements.chassisRegistration.hidden = !state.chassisRegistrationError;
  elements.chassisRegistrationMessage.textContent = state.chassisRegistrationError || "";
  elements.runName.disabled = selectedActive;
  elements.computeDevice.disabled = selectedActive;
  elements.forecastSteps.disabled = selectedActive;
  if (!scheduleHydrated) {
    elements.scheduleEnabled.checked = schedule.enabled;
    elements.runName.value = schedule.namePrefix;
    elements.runsPerPeriod.value = schedule.runsPerPeriod;
    elements.schedulePeriod.value = schedule.period;
    if (schedule.nodeId && [...elements.executionNode.options].some((option) => option.value === schedule.nodeId)) elements.executionNode.value = schedule.nodeId;
    updateComputeOptions();
    if (schedule.computeConfig && [...elements.computeDevice.options].some((option) => option.value === schedule.computeConfig)) elements.computeDevice.value = schedule.computeConfig;
    updateScheduleLimit();
    scheduleHydrated = true;
  }
  renderSchedulePolicy();
  if (elements.executionDialog.open) refreshCalendar();
  elements.startUpload.disabled = !state.canDownloadSnapshots || !state.pipeline.ready;
  elements.startDownload.disabled = !state.canDownloadSnapshots || !state.pipeline.ready || submittingDownload;
  elements.startDownload.title = !state.canDownloadSnapshots ? "Download snapshots from Main’s admin page."
    : !state.pipeline.ready ? "Install the ERA5T pipeline on Main to download snapshots." : "";
  const dataNodeChanged = renderDataNodeOptions(state.nodes);
  if (!elements.dataView.hidden) loadData({ background: !dataNodeChanged });
  updateRunAvailability();
  chassis.render(state.nodes, activeRuns, elements.executionNode.value);
  renderActive(activeRuns.filter((run) => run.status === "running"));
  if (!openHistoryOptions && !elements.history.contains(document.activeElement)) renderHistory(runs);
}

function renderSchedulePolicy() {
  elements.scheduleUseLatest.hidden = true;
  elements.scheduleHint.textContent = "Scheduled runs use a saved snapshot and add a timestamp to the execution name.";
}

function snapshotEndpoint(nodeId) {
  return `/api/admin/nodes/${encodeURIComponent(nodeId)}/snapshots`;
}

function isDownloadCalendar() { return ["download", "upload"].includes(elements.executionDialog.dataset.mode); }
function isUploadCalendar() { return elements.executionDialog.dataset.mode === "upload"; }

async function refreshCalendar(force = false) {
  if (!dateAction) {
    elements.datePrevious.disabled = true;
    elements.dateNext.disabled = true;
    renderDatePreview();
    return;
  }
  const download = isDownloadCalendar();
  const node = download ? latestState?.nodes.find((item) => item.self) : getSelectedNode();
  const nodeId = node?.id || null;
  const changed = nodeId !== calendarNodeId;
  calendarStorms.refresh();
  if (!force && !changed && Date.now() < calendarRefreshAt) return;
  const request = ++calendarRequest;
  calendarRefreshAt = Date.now() + 30_000;
  calendarNodeId = nodeId;
  if (changed || force) {
    calendarInventory = null;
    calendarError = "";
    renderCalendar();
  }
  try {
    if (!node) throw new Error("Choose an execution node.");
    if (!node.snapshotDates) throw new Error(`${node.name} needs the date picker update.`);
    const inventory = await api(`${snapshotEndpoint(nodeId)}?calendar=1`);
    if (request !== calendarRequest) return;
    calendarInventory = download ? {
      ...inventory,
      midnightSnapshots: inventory.snapshots.filter(({ initializationTime }) => initializationTime.endsWith("T00:00:00Z")),
      pendingDates: new Set((inventory.downloads || []).map(({ initializationTime }) => initializationTime.slice(0, 10))),
    } : inventory;
    calendarError = "";
  } catch (error) {
    if (request !== calendarRequest) return;
    calendarInventory = null;
    calendarError = error.message;
  }
  if (elements.executionDialog.open) renderCalendar();
}

function selectedDateAction() {
  return !isDownloadCalendar() && selectedDate && calendarInventory && calendarNodeId === getSelectedNode()?.id
    ? executionDateAction(calendarInventory.snapshots, selectedDate) : null;
}

function downloadDateAction(date) {
  const { midnightSnapshots = [], pendingDates, coverage = null } = calendarInventory || {};
  if (isUploadCalendar()) return uploadDateAction(calendarInventory, date);
  return pendingDates?.has(date) ? { kind: "downloading" } : dateAction(midnightSnapshots, date, coverage, 0);
}

function renderDatePreview() {
  const action = selectedDateAction();
  const download = isDownloadCalendar();
  const downloadAction = dateAction && download && selectedDate && calendarInventory ? downloadDateAction(selectedDate) : null;
  elements.confirmDownload.disabled = submittingDownload || downloadAction?.kind !== "download";
  const parts = [];
  if (!dateAction) parts.push("Could not load the calendar. Reload this page to try again.");
  else if (!calendarInventory) parts.push(calendarError || "Checking saved snapshots…");
  else if (download) {
    if (downloadCalendarError) parts.push(downloadCalendarError);
    else if (submittingDownload) parts.push("Starting download…");
    else if (!calendarInventory.coverage) parts.push("Could not check ERA5T availability. Try opening the calendar again.");
    else if (!selectedDate) parts.push("Choose a date to preview its 10-day inference window.");
    else if (downloadAction?.kind === "download") {
      const start = new Date(`${selectedDate}T00:00:00Z`);
      const end = new Date(+start + REUSE_DAYS * DAY_MS);
      parts.push(`Snapshot ${formatUtc(start)}`, `Reuse through ${UTC_DAY_FORMAT.format(end)}`);
    } else parts.push("That date is no longer available to download. Choose another date.");
  } else if (!calendarInventory.snapshots.length) parts.push("No saved snapshots. Add one from the Data page to start an execution.");
  else if (!action) parts.push("Choose a saved snapshot or a date in its inference window.");
  else if (action.kind === "unavailable") parts.push("No saved snapshot is available for this date.");
  else {
    const stamp = action.snapshot.initializationTime;
    parts.push(`${action.snapshot.ready === false ? "Syncing" : "Reuses"} ${formatUtc(stamp)}`);
    const end = new Date(Date.parse(stamp) + Number(elements.forecastSteps.value) * 21_600_000);
    parts.push(`Forecast ends ${formatUtc(end)}`);
  }
  elements.datePreview.textContent = parts.join(" · ");
  if (isUploadCalendar()) window.snapshotUpload.updateDate(selectedDate, downloadAction?.kind === "download");
  updateRunAvailability();
}

function renderCalendar() {
  if (!calendarMonth) return;
  const { snapshots = [], coverage = null } = calendarInventory || {};
  const download = isDownloadCalendar();
  const months = download ? [] : executionMonths(snapshots);
  let monthKey = calendarMonth.toISOString().slice(0, 7);
  if (!download && months.length && !months.includes(monthKey)) {
    monthKey = months.filter((month) => month <= monthKey).at(-1) || months[0];
    calendarMonth = new Date(`${monthKey}-01T00:00:00Z`);
  }
  elements.datePrevious.disabled = !calendarInventory || (!download && !months.some((month) => month < monthKey));
  elements.dateNext.disabled = !calendarInventory || (!download && !months.some((month) => month > monthKey));
  const previewStart = download && selectedDate ? Date.parse(selectedDate) : NaN;
  elements.dateMonth.textContent = MONTH_FORMAT.format(calendarMonth);
  elements.dateSource.textContent = "";
  const offset = calendarMonth.getUTCDay();
  const monthLength = new Date(Date.UTC(calendarMonth.getUTCFullYear(), calendarMonth.getUTCMonth() + 1, 0)).getUTCDate();
  const count = Math.ceil((offset + monthLength) / 7) * 7;
  const focused = elements.dateDays.contains(document.activeElement) ? document.activeElement.dataset : {};
  const cells = Array.from({ length: count }, (_, index) => {
    const day = new Date(+calendarMonth + (index - offset) * DAY_MS);
    const date = day.toISOString().slice(0, 10);
    const action = download ? downloadDateAction(date) : executionDateAction(snapshots, date);
    const reuse = download ? snapshotForDate(snapshots, date) : action;
    let description = {
      saved: `saved snapshot, ${formatUtc(action.snapshot?.initializationTime)}`,
      reuse: `reuses ${formatUtc(action.snapshot?.initializationTime)}`,
      pending: "ERA5T not released",
      outside: "outside the source archive",
      downloading: "download in progress",
      download: download ? "available to download" : "downloads on run",
      unknown: "source availability unconfirmed",
      unavailable: "no saved snapshot available",
    }[action.kind];
    if (isUploadCalendar() && date.slice(5) === "01-01") description = "January 1 uploads unavailable";
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "calendar-day";
    cell.dataset.date = date;
    cell.dataset.kind = action.kind;
    cell.textContent = day.getUTCDate();
    cell.disabled = !calendarInventory || (download
      ? action.kind !== "download"
      : !["saved", "reuse"].includes(action.kind));
    cell.setAttribute("aria-pressed", String(date === selectedDate));
    if (reuse?.age > 0) {
      cell.dataset.reuse = "";
      cell.style.setProperty("--fade", `${100 - (reuse.age - 1) * 75 / (REUSE_DAYS - 1)}%`);
      if (download) description += `, New Execution can reuse ${formatUtc(reuse.snapshot.initializationTime)}`;
    }
    const previewDay = (+day - previewStart) / DAY_MS;
    if (previewDay >= 0 && previewDay <= REUSE_DAYS) {
      cell.dataset.downloadPreview = previewDay === 0 ? "start" : "range";
      cell.style.setProperty("--preview-fade", `${100 - previewDay * 7.5}%`);
      description += previewDay === 0 ? ", selected download date" : ", in the selected snapshot’s inference window";
    }
    cell.setAttribute("aria-label", `${UTC_DAY_FORMAT.format(day)}, ${description}`);
    cell.addEventListener("click", () => {
      if (download && submittingDownload) return;
      selectedDate = date;
      if (download) {
        downloadCalendarError = "";
        renderCalendar();
        return;
      }
      elements.dateDays.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
      cell.setAttribute("aria-pressed", "true");
      renderDatePreview();
    });
    const wrapper = document.createElement("div");
    wrapper.className = "calendar-cell";
    wrapper.dataset.kind = action.kind;
    wrapper.append(cell);
    return wrapper;
  });
  elements.dateDays.replaceChildren(...cells);
  calendarStorms.setRange(cells[0].firstElementChild.dataset.date, cells.at(-1).firstElementChild.dataset.date);
  const focusTarget = focused.stormDate ? calendarStorms.marker(focused.stormDate)
    : focused.date && elements.dateDays.querySelector(`[data-date="${focused.date}"]`);
  if (focusTarget && !focusTarget.disabled) focusTarget.focus();
  renderDatePreview();
}

function changeCalendarMonth(direction) {
  if (isDownloadCalendar()) calendarMonth = new Date(Date.UTC(calendarMonth.getUTCFullYear(), calendarMonth.getUTCMonth() + direction, 1));
  else {
    const key = calendarMonth.toISOString().slice(0, 7);
    const months = executionMonths(calendarInventory?.snapshots || []);
    const next = direction < 0 ? months.filter((month) => month < key).at(-1) : months.find((month) => month > key);
    if (!next) return;
    calendarMonth = new Date(`${next}-01T00:00:00Z`);
  }
  renderCalendar();
}

function setSnapshotStatus(cell, label, tone) {
  cell.className = "snapshot-status";
  cell.dataset.tone = tone;
  cell.textContent = label;
}

function fillSnapshotCount(cell, count, total) {
  if (total == null) {
    cell.textContent = "—";
    return;
  }
  const available = document.createElement("span");
  available.className = "snapshot-count";
  available.textContent = count;
  const expected = document.createElement("span");
  expected.className = "snapshot-count-total";
  expected.textContent = ` / ${total}`;
  cell.append(available, expected);
}

function markSelectedSnapshotNode() {
  for (const button of elements.snapshotSyncNodes.querySelectorAll(".snapshot-node")) {
    button.setAttribute("aria-current", String(button.dataset.nodeId === elements.dataNode.value));
  }
}

function renderDataNodeOptions(nodes) {
  const signature = JSON.stringify(nodes.map(({ id, name, connected, active, historySync, snapshotSync }) =>
    [id, name, connected, active, historySync, snapshotSync]));
  if (signature === dataNodeSignature) return false;
  const previous = elements.dataNode.value || elements.executionNode.value;
  dataNodeSignature = signature;
  elements.dataNode.replaceChildren(...nodes.map((node) => {
    const option = document.createElement("option");
    option.value = node.id;
    option.textContent = `${node.name}${node.connected ? "" : " · Offline"}`;
    return option;
  }));
  if (nodes.some((node) => node.id === previous)) elements.dataNode.value = previous;
  elements.snapshotSyncNodes.replaceChildren(...nodes.map((node) => {
    const row = document.createElement("tr");
    const select = document.createElement("button");
    select.type = "button";
    select.className = "snapshot-node";
    select.dataset.nodeId = node.id;
    select.setAttribute("aria-controls", "snapshot-list");
    select.textContent = node.name;
    select.addEventListener("click", () => { elements.dataNode.value = node.id; loadData(); });
    row.insertCell().append(select);
    const history = node.historySync;
    const historyCell = row.insertCell();
    fillSnapshotCount(historyCell, history?.applied, history?.total);
    historyCell.title = history?.error || (!node.connected || history?.offline ? "Last reported history count."
      : history?.synced ? "Run details, telemetry, and pins are current." : "Waiting for current history.");
    const sync = node.snapshotSync;
    const total = sync?.checked ? sync.total : null;
    fillSnapshotCount(row.insertCell(), sync?.prepared, total);
    fillSnapshotCount(row.insertCell(), sync?.complete, total);
    const status = row.insertCell();
    if (!node.connected) setSnapshotStatus(status, "Offline", "muted");
    else if (history?.offline) setSnapshotStatus(status, "History source offline", "muted");
    else if (sync?.conflicts) setSnapshotStatus(status, "Needs review", "danger");
    else if (sync?.error) setSnapshotStatus(status, "Sync retry pending", "warning");
    else if (history?.error) setSnapshotStatus(status, "History retry pending", "warning");
    else if (!sync?.checked || sync.prepared < sync.total) setSnapshotStatus(status, "Syncing lite snapshots", "syncing");
    else if (sync.rawPending) setSnapshotStatus(status, "Syncing full snapshots", "syncing");
    else if (sync.unavailable) setSnapshotStatus(status, "Raw files unavailable", "warning");
    else if (history && !history.synced) setSnapshotStatus(status, "Syncing history", "syncing");
    else setSnapshotStatus(status, "Fully synced", "success");
    if (sync?.error || history?.error) status.title = sync?.error || history?.error;
    return row;
  }));
  markSelectedSnapshotNode();
  return true;
}

async function loadData({ background = false } = {}) {
  if (background && loadingData) return;
  markSelectedSnapshotNode();
  const node = latestState?.nodes?.find((candidate) => candidate.id === elements.dataNode.value);
  const request = ++dataRequest;
  loadingData = true;
  if (!background) {
    dataRowsSignature = "";
    clearTimeout(messageTimers.get(elements.dataMessage));
    elements.dataRows.replaceChildren();
    elements.emptySnapshots.hidden = true;
    elements.dataRefresh.disabled = true;
    elements.dataMessage.textContent = "Loading saved snapshots…";
    elements.dataMessage.classList.remove("error");
  }
  try {
    if (!node) throw new Error("Choose a node to see its snapshots.");
    const { snapshots, downloads = [], downloadError, serverTime } = await api(`${snapshotEndpoint(node.id)}?detail=1`);
    if (request !== dataRequest) return;
    if (!background) elements.dataMessage.textContent = "";
    if (elements.downloadError.textContent !== (downloadError || "")) elements.downloadError.textContent = downloadError || "";
    elements.downloadError.hidden = !downloadError;
    const timestamp = Date.parse(serverTime);
    if (!downloads.length) downloadClockOffset = null;
    else if (Number.isFinite(timestamp)) {
      downloadClockOffset = Math.max(downloadClockOffset ?? -Infinity, timestamp - performance.now());
    }
    const signature = JSON.stringify([node.id, snapshots, downloads]);
    if (signature !== dataRowsSignature) {
      dataRowsSignature = signature;
      const rows = [...snapshots, ...downloads.filter(item => item.kind !== "upload")].sort((left, right) => right.id.localeCompare(left.id));
      const focused = elements.dataRows.contains(document.activeElement) && document.activeElement.dataset.snapshotAction;
      elements.emptySnapshots.hidden = rows.length > 0;
      elements.dataRows.replaceChildren(...rows.map((snapshot) => snapshotRow(node, snapshot)));
      if (focused) [...elements.dataRows.querySelectorAll("[data-snapshot-action]")]
        .find((button) => button.dataset.snapshotAction === focused)?.focus();
    }
    updateDownloadTimers();
  } catch (error) {
    if (request !== dataRequest || background) return;
    setMessage(elements.dataMessage, error.message, true);
  } finally {
    if (request === dataRequest) {
      loadingData = false;
      elements.dataRefresh.disabled = false;
    }
  }
}

function snapshotRow(node, snapshot) {
  const row = document.createElement("tr");
  const label = formatUtc(snapshot.initializationTime);
  const date = row.insertCell();
  date.textContent = label;
  const button = document.createElement("button");
  button.className = "quiet-button snapshot-delete";
  button.type = "button";
  button.dataset.snapshotAction = snapshot.key || snapshot.id;
  row.insertCell().textContent = formatBytes(snapshot.bytes);
  const action = row.insertCell();
  if (snapshot.key) {
    const icon = document.createElement("span");
    icon.className = "snapshot-download-icon";
    icon.textContent = "⤓";
    icon.title = "Download in progress";
    icon.setAttribute("role", "img");
    icon.setAttribute("aria-label", icon.title);
    date.append(icon);
    button.disabled = snapshot.stopping || stoppingDownloads.has(snapshot.key);
    button.textContent = "Stop Download";
    button.addEventListener("click", () => stopSnapshotDownload(snapshot, button));
    const timer = document.createElement("span");
    timer.className = "snapshot-download-timer";
    timer.dataset.downloadStartedAt = Date.parse(snapshot.startedAt);
    timer.setAttribute("role", "timer");
    timer.setAttribute("aria-label", "Elapsed download time");
    const controls = document.createElement("div");
    controls.className = "snapshot-download-actions";
    controls.append(button, timer);
    action.append(controls);
  } else {
    button.disabled = snapshot.inUse;
    button.textContent = snapshot.inUse ? "In use" : "Delete";
    button.addEventListener("click", () => deleteSavedSnapshot(node, snapshot, button));
    action.append(button);
  }
  button.setAttribute("aria-label", `${button.textContent} for ${label}`);
  return row;
}

function updateDownloadTimers() {
  const timers = elements.dataView.hidden ? [] : elements.dataRows.querySelectorAll("[data-download-started-at]");
  const now = downloadClockOffset === null ? Date.now() : performance.now() + downloadClockOffset;
  for (const timer of timers) {
    const text = formatRunElapsed(now - Number(timer.dataset.downloadStartedAt));
    if (timer.textContent !== text) timer.textContent = text;
  }
  if (timers.length && downloadTimer === null) downloadTimer = setInterval(updateDownloadTimers, 1000);
  else if (!timers.length && downloadTimer !== null) {
    clearInterval(downloadTimer);
    downloadTimer = null;
  }
}

async function startSnapshotDownload(date) {
  if (!date || submittingDownload || !isDownloadCalendar() || downloadDateAction(date).kind !== "download") return;
  submittingDownload = true;
  downloadCalendarError = "";
  elements.startDownload.disabled = true;
  renderDatePreview();
  try {
    await api("/api/admin/snapshot-downloads", { method: "POST", body: JSON.stringify({ date }) });
    if (isDownloadCalendar() && elements.executionDialog.open) elements.executionDialog.close();
    if (!elements.dataView.hidden) await loadData();
  } catch (error) {
    if (isDownloadCalendar() && elements.executionDialog.open) downloadCalendarError = error.message;
    else setMessage(elements.dataMessage, error.message, true);
  } finally {
    submittingDownload = false;
    elements.startDownload.disabled = !latestState?.canDownloadSnapshots || !latestState.pipeline.ready;
    if (isDownloadCalendar() && elements.executionDialog.open) {
      renderDatePreview();
      if (!downloadCalendarError) refreshCalendar(true);
    }
  }
}

async function stopSnapshotDownload(snapshot, button) {
  if (stoppingDownloads.has(snapshot.key)) return;
  const label = formatUtc(snapshot.initializationTime);
  if (!window.confirm(`Stop downloading the ${label} snapshot and remove the files from this download?`)) return;
  stoppingDownloads.add(snapshot.key);
  button.disabled = true;
  let message;
  try {
    await api(`/api/admin/snapshot-downloads/${encodeURIComponent(snapshot.key)}`, { method: "DELETE", body: "{}" });
  } catch (error) {
    message = error.message;
  } finally {
    stoppingDownloads.delete(snapshot.key);
    await loadData();
  }
  if (message) setMessage(elements.dataMessage, message, true);
}

async function deleteSavedSnapshot(node, snapshot, button) {
  const label = formatUtc(snapshot.initializationTime);
  if (!window.confirm(`Delete the ${label} snapshot and its raw files from every node in the cluster?`)) return;
  button.disabled = true;
  try {
    await api(`${snapshotEndpoint(node.id)}/${encodeURIComponent(snapshot.id)}`, { method: "DELETE", body: "{}" });
    if (calendarNodeId === node.id) {
      calendarInventory = null;
      calendarRefreshAt = 0;
      if (elements.executionDialog.open) refreshCalendar(true);
    }
    if (elements.dataNode.value === node.id) {
      await loadData();
      if (elements.dataNode.value === node.id && !elements.dataMessage.classList.contains("error")) {
        setMessage(elements.dataMessage, `Removed the ${label} snapshot from the cluster.`);
      }
    }
  } catch (error) {
    if (elements.dataNode.value === node.id) setMessage(elements.dataMessage, error.message, true);
    button.disabled = false;
  }
}

function renderActive(runs) {
  elements.activeRun.hidden = runs.length === 0;
  if (!runs.length) {
    selectedActiveRunId = null;
    renderRunClocks();
    return;
  }
  if (!runs.some((run) => run.id === selectedActiveRunId)) selectedActiveRunId = runs[0].id;
  elements.activeRunTabs.hidden = runs.length < 2;
  elements.activeRunTabs.replaceChildren(...runs.map((run) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "active-run-tab";
    button.setAttribute("aria-pressed", String(run.id === selectedActiveRunId));
    button.textContent = `${run.nodeName || "Local node"} · ${run.name || "Pipeline run"}`;
    button.addEventListener("click", () => {
      selectedActiveRunId = run.id;
      renderActive(runs);
    });
    return button;
  }));
  const run = runs.find((candidate) => candidate.id === selectedActiveRunId) || runs[0];
  elements.stopRun.disabled = Boolean(run.cancelRequestedAt) || pendingRunActions.has(run.id);
  elements.stopRun.textContent = run.cancelRequestedAt ? "Stopping…" : "Stop run";
  elements.stopRun.title = `Stop ${run.name || "this pipeline execution"} on ${run.nodeName || "the local node"}`;
  const stageIndex = Math.max(0, stages.indexOf(run.stage));
  const liveStage = run.cancelRequestedAt ? "Stopping pipeline" : stageLabels[run.stage] || "Starting pipeline";
  elements.activeTitle.textContent = `${run.name || "Pipeline run"} · ${run.nodeName || "Local node"} · ${computeLabel(run.computeConfig || run.computeDevice)} · ${liveStage}…`;
  renderRunClocks();
  elements.progressBar.style.width = `${Math.max(4, (stageIndex / stages.length) * 100 + 8)}%`;
  elements.stageList.replaceChildren(...stages.map((stage, index) => {
    const node = document.createElement("div");
    const skipped = run.skippedStages?.includes(stage);
    node.className = `stage ${skipped ? "skipped" : index < stageIndex ? "done" : index === stageIndex ? "active" : ""}`;
    node.textContent = `${skipped ? "↷ " : index < stageIndex ? "✓ " : index === stageIndex ? "● " : "○ "}${stageLabels[stage]}${skipped ? " (reused)" : ""}`;
    return node;
  }));
  renderInferenceSteps(elements.liveInferenceSteps, elements.liveInferenceStepList, run, { live: true });
  elements.liveLog.textContent = logText(run.logs.slice(-80));
  elements.liveLog.scrollTop = elements.liveLog.scrollHeight;
}

function renderHistory(runs) {
  closeHistoryOptions();
  const pageCount = Math.max(1, Math.ceil(runs.length / historyPageSize));
  historyPage = Math.min(historyPage, pageCount - 1);
  const start = historyPage * historyPageSize;
  const historyTime = (run) => Date.parse(run.startedAt || run.queuedAt || run.endedAt) || 0;
  const pageRuns = [...runs].sort((left, right) =>
    (right.historyPin || 0) - (left.historyPin || 0) || historyTime(right) - historyTime(left) || left.id.localeCompare(right.id))
    .slice(start, start + historyPageSize);
  elements.history.replaceChildren(...pageRuns.map((run) => {
    const row = document.createElement("tr");
    const nameCell = document.createElement("td");
    const nameInput = document.createElement("input");
    nameInput.className = "history-name";
    nameInput.type = "text";
    nameInput.maxLength = 100;
    nameInput.disabled = Boolean(run.historyDeletionPending);
    nameInput.value = run.name || `Execution ${run.id.slice(0, 8)}`;
    nameInput.title = "Click to edit this execution name";
    nameInput.setAttribute("aria-label", `Name for execution ${run.id.slice(0, 8)}`);
    nameInput.addEventListener("change", () => saveRunName(run, nameInput));
    nameInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") nameInput.blur();
      if (event.key === "Escape") {
        nameInput.value = run.name || `Execution ${run.id.slice(0, 8)}`;
        nameInput.blur();
      }
    });
    const nameControl = document.createElement("div");
    nameControl.className = "history-name-control";
    if (run.historyPin) nameControl.append(elements.historyPinIcon.content.cloneNode(true));
    nameControl.append(nameInput);
    nameCell.append(nameControl);
    row.append(nameCell);
    const computeCell = document.createElement("td");
    computeCell.textContent = computeLabel(run.computeConfig || run.computeDevice);
    row.append(computeCell);
    const nodeCell = document.createElement("td");
    nodeCell.textContent = run.nodeName || "Local node";
    row.append(nodeCell);

    const values = [
      { text: formatDuration(run.inferenceDurationMs), className: "history-inference" },
      { text: run.snapshotCount == null ? "—" : run.snapshotCount.toLocaleString() },
      run.historyDeletionPending
        ? { text: "Deletion pending", className: "run-status deletion-pending" }
        : { text: run.status, className: `run-status ${run.status}` },
      { text: formatDate(run.startedAt || run.queuedAt), className: "history-date" },
    ];
    for (const value of values) {
      const cell = row.insertCell();
      const content = document.createElement("span");
      content.textContent = value.text;
      if (value.className) content.className = value.className;
      cell.append(content);
    }

    const actionCell = row.insertCell();
    const actions = document.createElement("div");
    actions.className = "history-actions";
    actionCell.append(actions);
    const node = latestState.node;
    if (run.status === "queued" && (node.role === "master" || !run.nodeId || run.nodeId === node.id)) {
      const startButton = document.createElement("button");
      startButton.className = "quiet-button";
      startButton.type = "button";
      startButton.textContent = "Start";
      startButton.addEventListener("click", () => startQueuedRun(run, startButton));
      actions.append(startButton);
      const cancelButton = document.createElement("button");
      cancelButton.className = "quiet-button";
      cancelButton.type = "button";
      cancelButton.textContent = "Cancel";
      cancelButton.addEventListener("click", () => cancelQueuedRun(run, cancelButton));
      actions.append(cancelButton);
    }
    const button = document.createElement("button");
    button.className = "quiet-button";
    button.type = "button";
    button.textContent = "Details";
    button.disabled = Boolean(run.historyDeletionPending);
    button.addEventListener("click", () => showRun(run));
    actions.append(button);

    const options = document.createElement("button");
    options.className = "quiet-button history-options-button";
    options.type = "button";
    options.textContent = "⋯";
    options.disabled = run.historyDeletionPending || pendingRunActions.has(run.id);
    options.title = run.historyDeletionPending ? "Deletion is pending." : "Execution options";
    options.setAttribute("aria-label", `Options for ${nameInput.value}`);
    options.setAttribute("aria-controls", elements.historyOptions.id);
    options.setAttribute("aria-expanded", "false");
    options.addEventListener("click", () => toggleHistoryOptions(run, options));
    actions.append(options);
    return row;
  }));
  elements.emptyHistory.hidden = runs.length > 0;
  elements.historyPagination.hidden = runs.length === 0;
  elements.historyPageSummary.textContent = `${start + 1}–${start + pageRuns.length} of ${runs.length} executions`;
  elements.historyPageNumber.textContent = `Page ${historyPage + 1} of ${pageCount}`;
  elements.historyPrevious.disabled = historyPage === 0;
  elements.historyNext.disabled = historyPage >= pageCount - 1;
}

function closeHistoryOptions(restoreFocus = false) {
  if (!openHistoryOptions) return;
  const { button } = openHistoryOptions;
  openHistoryOptions = null;
  elements.historyOptions.hidden = true;
  button.setAttribute("aria-expanded", "false");
  if (restoreFocus) button.focus({ preventScroll: true });
}

function toggleHistoryOptions(run, button) {
  if (openHistoryOptions?.button === button) {
    closeHistoryOptions(true);
    return;
  }
  closeHistoryOptions();
  const panel = elements.historyOptions;
  const bounds = button.getBoundingClientRect();
  elements.historyPinAction.textContent = run.historyPin ? "Unpin" : "Pin";
  elements.deleteHistoryEntry.hidden = !["complete", "failed", "canceled"].includes(run.status);
  panel.hidden = false;
  const left = Math.max(8, Math.min(bounds.right - panel.offsetWidth, window.innerWidth - panel.offsetWidth - 8));
  const below = bounds.bottom + 6;
  const top = below + panel.offsetHeight <= window.innerHeight - 8 ? below : Math.max(8, bounds.top - panel.offsetHeight - 6);
  panel.style.left = `${left}px`;
  panel.style.top = `${top}px`;
  openHistoryOptions = { run, button };
  button.setAttribute("aria-expanded", "true");
  elements.historyPinAction.focus({ preventScroll: true });
}

async function changeHistoryPin() {
  if (!openHistoryOptions) return;
  const { run, button } = openHistoryOptions;
  closeHistoryOptions(true);
  if (pendingRunActions.has(run.id)) return;
  const pinned = !run.historyPin;
  pendingRunActions.add(run.id);
  button.disabled = true;
  try {
    const save = (confirmedDeletion) => api(`/api/admin/runs/${encodeURIComponent(run.id)}/pin`, {
      method: "PUT", body: JSON.stringify({ pinned, confirmedDeletion }),
    });
    let result = await save();
    while (result.unpinConfirmation) {
      const { deletionId } = result.unpinConfirmation;
      const deletionName = latestState.runs.find((candidate) => candidate.id === deletionId)?.name;
      const execution = deletionName ? `“${deletionName}”` : deletionId === run.id ? "this execution" : "another older execution";
      if (!window.confirm(`Unpinning will delete ${execution}, its logs, and its telemetry. Published forecasts and saved snapshots are kept. Are you sure you want to unpin?`)) {
        button.disabled = false;
        button.focus({ preventScroll: true });
        return;
      }
      result = await save(deletionId);
    }
    if (document.activeElement === document.body || document.activeElement === button) {
      elements.refresh.focus({ preventScroll: true });
    }
    latestState.runs = latestState.runs.map((candidate) =>
      candidate.id === run.id ? { ...candidate, historyPin: result.historyPin } : candidate);
    if (pinned) historyPage = 0;
    if (!elements.history.contains(document.activeElement)) renderHistory(latestState.runs);
    setMessage(elements.historyMessage, pinned ? "Execution pinned." : "Execution unpinned.");
  } catch (error) {
    setMessage(elements.historyMessage, error.message, true);
  } finally {
    pendingRunActions.delete(run.id);
    button.disabled = false;
  }
  await refresh();
}

async function deleteHistoryEntry() {
  if (!openHistoryOptions) return;
  const { run, button } = openHistoryOptions;
  closeHistoryOptions(true);
  if (pendingRunActions.has(run.id)) return;
  const name = run.name || `Execution ${run.id.slice(0, 8)}`;
  if (!window.confirm(`Delete “${name}”, its logs, and its telemetry from the cluster? Published forecasts and saved snapshots are kept.`)) return;
  pendingRunActions.add(run.id);
  button.disabled = true;
  try {
    const result = await api(`/api/admin/runs/${encodeURIComponent(run.id)}`, { method: "DELETE", body: "{}" });
    if (document.activeElement === document.body || document.activeElement === button) {
      elements.refresh.focus({ preventScroll: true });
    }
    latestState.runs = result.pending
      ? latestState.runs.map((candidate) => candidate.id === run.id ? { ...candidate, historyDeletionPending: true } : candidate)
      : latestState.runs.filter((candidate) => candidate.id !== run.id);
    if (!elements.history.contains(document.activeElement)) renderHistory(latestState.runs);
    setMessage(elements.historyMessage, result.pending ? `Deletion pending for “${name}”.` : `Deleted “${name}” from History.`);
  } catch (error) {
    setMessage(elements.historyMessage, error.message, true);
  } finally {
    pendingRunActions.delete(run.id);
    button.disabled = false;
  }
  await refresh();
}

async function saveRunName(run, input) {
  const name = input.value.trim();
  if (!name || name === run.name) {
    input.value = run.name || `Execution ${run.id.slice(0, 8)}`;
    return;
  }
  input.disabled = true;
  try {
    const result = await api(`/api/admin/runs/${encodeURIComponent(run.id)}`, {
      method: "PATCH",
      body: JSON.stringify({ name }),
    });
    run.name = result.run.name;
    input.value = result.run.name;
    setMessage(elements.runMessage, `Renamed execution to “${result.run.name}”.`);
  } catch (error) {
    input.value = run.name || `Execution ${run.id.slice(0, 8)}`;
    setMessage(elements.runMessage, error.message, true);
  } finally {
    input.disabled = false;
  }
}

const runInferenceGroups = [
  { label: "Set up and load inputs", steps: [
    ["processSetup", "Set up process and hardware"],
    ["inputLoad", "Load prepared weather data"],
    ["targetPreparation", "Set forecast time steps"],
    ["checkpointLoad", "Load model weights and statistics"],
    ["inputExtraction", "Extract model inputs and forcings"],
  ] },
  { label: "Compile for this hardware", steps: [["jaxCompilation"]] },
  { label: "Run the forecast model", steps: [["modelRollout"]] },
  { label: "Save forecast output", steps: [
    ["deviceToHost", "Transfer forecast to host"],
    ["netcdfWrite", "Write NetCDF forecast"],
  ] },
];

function renderRunInference(run) {
  const timings = new Map();
  const entries = Array.isArray(run.inferenceTimings) ? run.inferenceTimings : [];
  for (const timing of entries) {
    if (Number.isFinite(timing?.durationMs) && timing.durationMs >= 0) {
      // Add up the displayed tenths so the group and its substeps agree.
      timings.set(timing.name, Math.floor(timing.durationMs / 100) * 100);
    }
  }
  const waiting = ["queued", "running"].includes(run.status) ? "Pending" : "Not recorded";
  const durationText = (milliseconds) => milliseconds == null
    ? waiting : formatInferenceDuration(milliseconds, { compact: true });

  elements.dialogInferenceStepList.replaceChildren(...runInferenceGroups.map(({ label, steps }) => {
    const recorded = steps.map(([name]) => timings.get(name)).filter(Number.isFinite);
    const total = recorded.length ? recorded.reduce((sum, milliseconds) => sum + milliseconds, 0) : null;
    const item = document.createElement("li");
    const grouped = steps.length > 1;
    const row = document.createElement(grouped ? "summary" : "div");
    row.className = "run-step-row";
    const name = document.createElement("span");
    name.textContent = label;
    const duration = document.createElement("span");
    duration.className = "run-step-duration";
    duration.textContent = durationText(total);
    if (recorded.length < steps.length) {
      duration.classList.add("run-step-incomplete");
      if (recorded.length) duration.textContent += " recorded";
    }
    row.append(name, duration);
    if (!grouped) {
      item.append(row);
      return item;
    }

    const disclosure = document.createElement("details");
    const substeps = document.createElement("dl");
    substeps.className = "run-substeps";
    for (const [stepId, stepLabel] of steps) {
      const entry = document.createElement("div");
      const term = document.createElement("dt");
      term.textContent = stepLabel;
      const reading = document.createElement("dd");
      reading.textContent = durationText(timings.get(stepId));
      entry.append(term, reading);
      substeps.append(entry);
    }
    disclosure.append(row, substeps);
    item.append(disclosure);
    return item;
  }));
}

function showRun(run) {
  telemetryRequest?.abort();
  telemetryRequest = null;
  telemetryChartState?.activeChart?.canvas.removeAttribute("aria-describedby");
  telemetryChartState = null;
  selectedDialogRun = run;
  elements.telemetryTooltip.hidden = true;
  elements.telemetryContent.hidden = true;
  elements.dialogTitle.textContent = run.name || run.publishedRunId || `Execution ${run.id.slice(0, 8)}`;
  elements.dialogCompute.textContent = computeLabel(run.computeConfig || run.computeDevice)
    .replace(/^CPU (\d+)c$/, "$1-core CPU").replace("Nvidia", "NVIDIA");
  elements.dialogSnapshotCount.textContent = Number.isFinite(run.snapshotCount)
    ? `${run.snapshotCount.toLocaleString()} ${run.snapshotCount === 1 ? "snapshot" : "snapshots"}` : "— snapshots";
  elements.dialogInferenceDuration.textContent = formatDuration(run.inferenceDurationMs);
  elements.dialogStarted.hidden = !run.startedAt;
  elements.dialogStarted.textContent = run.startedAt ? `Started ${formatDate(run.startedAt)}` : "";
  const hasInputSnapshot = run.snapshotUsed || Boolean(run.baseDataPath && run.initializationTime);
  elements.dialogSnapshotUsed.hidden = !hasInputSnapshot;
  elements.dialogSnapshotUsed.textContent = hasInputSnapshot ? `Input snapshot ${formatUtc(run.initializationTime)}` : "";
  const error = shortenGpuNames(run.error || "");
  elements.dialogRunError.hidden = !error;
  elements.dialogRunError.textContent = error;
  renderRunInference(run);
  elements.dialogLogs.open = false;
  const logs = `${error ? `ERROR: ${error}\n\n` : ""}${logText(run.logs)}`;
  elements.dialogLog.textContent = logs || "No logs were recorded.";
  if (!elements.logDialog.open) elements.logDialog.showModal();
  elements.logDialog.scrollTop = 0;

  if (run.telemetry?.available) {
    loadRunTelemetry();
  } else {
    setTelemetryMessage(["running", "queued"].includes(run.status)
      ? "Charts will be available after the run finishes."
      : "No hardware readings were recorded for this run.");
  }
}

const telemetryCharts = [...elements.telemetryContent.querySelectorAll("[data-telemetry-chart]")].map((figure) => ({
  figure,
  kind: figure.dataset.telemetryChart,
  title: figure.querySelector("figcaption"),
  canvas: figure.querySelector("canvas"),
  plot: figure.querySelector(".telemetry-plot"),
  legend: figure.querySelector(".chart-legend"),
}));
const telemetryChartBounds = { left: 44, right: 28, top: 12, bottom: 24 };

function elapsedLabel(milliseconds) {
  const totalSeconds = Math.max(0, Math.round(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  return `${minutes}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

function chartSeries(samples, includeGpu) {
  const gpuNames = new Map();
  const gpuSamples = samples.map((sample) => {
    const readings = new Map();
    for (const gpu of includeGpu ? sample.gpus || [] : []) {
      readings.set(gpu.id, gpu);
      gpuNames.set(gpu.id, gpu.name ? shortenGpuNames(gpu.name) : gpuNames.get(gpu.id) || "GPU");
    }
    return readings;
  });
  const names = [...gpuNames.values()];
  const gpuSeries = (field, options = {}) => [...gpuNames].map(([id, name], index) => {
    const uniqueName = names.indexOf(name) === names.lastIndexOf(name) ? name : `${name} ${index + 1}`;
    const memory = field === "memoryPercent";
    return {
      label: memory ? `${uniqueName} VRAM` : uniqueName,
      color: "--chart-gpu",
      dash: !memory && index ? (index % 2 ? [2, 3] : [6, 4]) : [],
      values: gpuSamples.map((readings) => readings.get(id)?.[field]),
      memoryValues: memory ? gpuSamples.map((readings) => {
        const gpu = readings.get(id);
        return { usedBytes: gpu?.memoryUsedBytes, totalBytes: gpu?.memoryTotalBytes };
      }) : null,
      ...options,
    };
  });
  return {
    cpuLoad: [{ label: "CPU", color: "--chart-cpu", fill: true, values: samples.map((sample) => sample.cpu?.utilizationPercent) }],
    gpuLoad: gpuSeries("utilizationPercent", { fill: gpuNames.size === 1 }),
    memory: [{
      label: "System RAM",
      color: "--chart-memory",
      fill: true,
      values: samples.map((sample) => sample.memory?.utilizationPercent),
      memoryValues: samples.map((sample) => ({ usedBytes: sample.memory?.usedBytes, totalBytes: sample.memory?.totalBytes })),
    }, ...gpuSeries("memoryPercent")],
    temperature: [
      { label: "CPU", color: "--chart-cpu", values: samples.map((sample) => sample.cpu?.temperatureC) },
      ...gpuSeries("temperatureC"),
    ],
  };
}

function measuredSeries(series) {
  return series.flatMap((item) => {
    const values = item.values.filter(Number.isFinite);
    if (!values.length) return [];
    let minimum = Infinity;
    let peak = -Infinity;
    let total = 0;
    for (const value of values) {
      minimum = Math.min(minimum, value);
      peak = Math.max(peak, value);
      total += value;
    }
    return [{ ...item, minimum, peak, average: total / values.length }];
  });
}

function formatTelemetryValue(value, percentScale) {
  return `${Math.round(value * 10) / 10}${percentScale ? "%" : " °C"}`;
}

function renderLegend(chart) {
  chart.legend.replaceChildren(...chart.series.map((item) => {
    const entry = document.createElement("span");
    entry.className = "chart-legend-entry";
    entry.classList.toggle("dashed", Boolean(item.dash?.length));
    entry.style.setProperty("--series-color", `var(${item.color})`);
    const name = document.createElement("strong");
    name.textContent = item.label;
    const average = formatTelemetryValue(item.average, chart.percentScale);
    const peak = formatTelemetryValue(item.peak, chart.percentScale);
    entry.append(name, ` ${average} avg · ${peak} peak`);
    return entry;
  }));
}

function drawTelemetrySeries(context, item, samples, x, y, baseline, color) {
  const segments = [];
  let segment = null;
  item.values.forEach((value, index) => {
    if (!Number.isFinite(value)) {
      segment = null;
      return;
    }
    if (!segment) {
      segment = [];
      segments.push(segment);
    }
    segment.push([x(samples[index].elapsedMs), y(value)]);
  });
  context.setLineDash(item.dash || []);
  context.strokeStyle = color;
  context.lineWidth = 1.8;
  for (const points of segments) {
    const [firstX, firstY] = points[0];
    if (points.length === 1) {
      context.fillStyle = color;
      context.beginPath();
      context.arc(firstX, firstY, 2.5, 0, Math.PI * 2);
      context.fill();
      continue;
    }
    const line = new Path2D();
    line.moveTo(firstX, firstY);
    for (const [pointX, pointY] of points.slice(1)) line.lineTo(pointX, pointY);
    if (item.fill) {
      const fill = new Path2D(line);
      fill.lineTo(points.at(-1)[0], baseline);
      fill.lineTo(firstX, baseline);
      fill.closePath();
      const gradient = context.createLinearGradient(0, telemetryChartBounds.top, 0, baseline);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, "transparent");
      context.fillStyle = gradient;
      context.globalAlpha = 0.23;
      context.fill(fill);
      context.globalAlpha = 1;
    }
    context.stroke(line);
  }
}

function drawTelemetryChart(chart, { samples, maxTime, hoverIndex }, theme) {
  const { canvas, series, percentScale } = chart;
  const { clientWidth: width, clientHeight: height } = canvas;
  const { left, right, top, bottom } = telemetryChartBounds;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  if (chartWidth <= 0 || chartHeight <= 0) return;
  const ratio = window.devicePixelRatio || 1;
  const pixelWidth = Math.round(width * ratio);
  const pixelHeight = Math.round(height * ratio);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
  context.clearRect(0, 0, width, height);

  const low = Math.min(...series.map((item) => item.minimum));
  const high = Math.max(...series.map((item) => item.peak));
  const tickStep = percentScale ? 25 : Math.max(5, Math.ceil((high - low) / 30) * 5);
  const minimum = percentScale ? 0 : Math.floor((low - 2) / tickStep) * tickStep;
  const maximum = percentScale ? 100 : Math.ceil((high + 2) / tickStep) * tickStep;
  const baseline = height - bottom;
  const x = (elapsedMs) => left + elapsedMs / maxTime * chartWidth;
  const y = (value) => top + (maximum - value) / (maximum - minimum) * chartHeight;

  context.font = `12px ${theme.fontFamily}`;
  context.textAlign = "right";
  context.fillStyle = theme.getPropertyValue("--muted");
  context.strokeStyle = theme.getPropertyValue("--hairline");
  context.lineWidth = 1;
  context.setLineDash([2, 3]);
  context.beginPath();
  for (let value = minimum; value <= maximum; value += tickStep) {
    const position = y(value);
    context.moveTo(left, position);
    context.lineTo(width - right, position);
    context.fillText(`${value}${percentScale ? "%" : "°C"}`, left - 6, position + 4);
  }
  context.textAlign = "center";
  const tickCount = Math.min(chartWidth < 240 ? 2 : 4, Math.floor(maxTime / 1000));
  for (let index = 0; index <= tickCount; index += 1) {
    const elapsed = maxTime * index / tickCount;
    const position = x(elapsed);
    context.moveTo(position, top);
    context.lineTo(position, baseline);
    context.fillText(elapsedLabel(elapsed), position, height - 6);
  }
  context.stroke();

  for (const item of series) {
    drawTelemetrySeries(context, item, samples, x, y, baseline, theme.getPropertyValue(item.color).trim());
  }
  if (hoverIndex === null) return;

  const hoverX = x(samples[hoverIndex].elapsedMs);
  context.setLineDash([4, 3]);
  context.strokeStyle = theme.getPropertyValue("--muted");
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(hoverX, top);
  context.lineTo(hoverX, baseline);
  context.stroke();
  for (const item of series) {
    const value = item.values[hoverIndex];
    if (!Number.isFinite(value)) continue;
    context.fillStyle = theme.getPropertyValue(item.color).trim();
    context.beginPath();
    context.arc(hoverX, y(value), 3, 0, Math.PI * 2);
    context.fill();
  }
}

function redrawTelemetryCharts() {
  if (!telemetryChartState) return;
  const theme = getComputedStyle(elements.telemetryContent);
  for (const chart of telemetryChartState.charts) drawTelemetryChart(chart, telemetryChartState, theme);
}

function renderTelemetryTooltip(chart, index, elapsedMs) {
  const title = document.createElement("strong");
  title.textContent = elapsedLabel(elapsedMs);
  const lines = chart.series.flatMap((item) => {
    const reading = item.values[index];
    if (!Number.isFinite(reading)) return [];
    const line = document.createElement("div");
    line.className = "telemetry-tooltip-reading";
    line.style.setProperty("--series-color", `var(${item.color})`);
    const value = formatTelemetryValue(reading, chart.percentScale);
    const memory = item.memoryValues?.[index];
    const capacity = Number.isFinite(memory?.usedBytes) && Number.isFinite(memory.totalBytes)
      ? ` · ${formatBytes(memory.usedBytes)} / ${formatBytes(memory.totalBytes)}` : "";
    line.textContent = `${item.label} ${value}${capacity}`;
    return line;
  });
  elements.telemetryTooltip.replaceChildren(title, ...(lines.length ? lines : ["No reading at this time."]));
}

function inspectTelemetry(chart, index, pointer = null) {
  const state = telemetryChartState;
  const { canvas, plot } = chart;
  const sample = state.samples[index];
  const tooltip = elements.telemetryTooltip;
  if (chart !== state.activeChart) {
    state.activeChart?.canvas.removeAttribute("aria-describedby");
    plot.append(tooltip);
    canvas.setAttribute("aria-describedby", tooltip.id);
  }
  if (chart !== state.activeChart || index !== state.hoverIndex) {
    renderTelemetryTooltip(chart, index, sample.elapsedMs);
  }
  state.activeChart = chart;
  tooltip.hidden = false;

  const bounds = plot.getBoundingClientRect();
  const { left, right, top } = telemetryChartBounds;
  const plotWidth = bounds.width - left - right;
  const x = pointer ? pointer.clientX - bounds.left : left + sample.elapsedMs / state.maxTime * plotWidth;
  const y = pointer ? pointer.clientY - bounds.top : top;
  const gap = 10;
  const beside = x + gap + tooltip.offsetWidth <= bounds.width ? x + gap : x - gap - tooltip.offsetWidth;
  const vertical = y >= tooltip.offsetHeight + gap ? y - gap - tooltip.offsetHeight : y + gap;
  tooltip.style.left = `${Math.max(0, Math.min(beside, bounds.width - tooltip.offsetWidth))}px`;
  tooltip.style.top = `${Math.max(0, Math.min(vertical, bounds.height - tooltip.offsetHeight))}px`;
  if (index !== state.hoverIndex) {
    state.hoverIndex = index;
    redrawTelemetryCharts();
  }
}

function clearTelemetryInspection(chart) {
  const state = telemetryChartState;
  if (!state || state.activeChart !== chart) return;
  chart.canvas.removeAttribute("aria-describedby");
  elements.telemetryTooltip.hidden = true;
  state.activeChart = null;
  state.hoverIndex = null;
  redrawTelemetryCharts();
}

function bindTelemetryInspection(chart) {
  const { canvas } = chart;
  const inspectPointer = (event) => {
    const state = telemetryChartState;
    if (!state) return;
    const bounds = canvas.getBoundingClientRect();
    const { left, right } = telemetryChartBounds;
    const fraction = (event.clientX - bounds.left - left) / Math.max(1, bounds.width - left - right);
    const target = Math.max(0, Math.min(1, fraction)) * state.maxTime;
    let closest = 0;
    for (let index = 1; index < state.samples.length; index += 1) {
      if (Math.abs(state.samples[index].elapsedMs - target) < Math.abs(state.samples[closest].elapsedMs - target)) {
        closest = index;
      }
    }
    inspectTelemetry(chart, closest, event);
  };
  canvas.addEventListener("pointermove", (event) => { if (event.pointerType !== "touch") inspectPointer(event); });
  canvas.addEventListener("pointerdown", inspectPointer);
  canvas.addEventListener("pointerleave", (event) => { if (event.pointerType !== "touch") clearTelemetryInspection(chart); });
  canvas.addEventListener("blur", () => clearTelemetryInspection(chart));
  canvas.addEventListener("keydown", (event) => {
    const state = telemetryChartState;
    if (!state) return;
    const last = state.samples.length - 1;
    const current = state.hoverIndex;
    const indices = { ArrowLeft: (current ?? last + 1) - 1, ArrowRight: (current ?? -1) + 1, Home: 0, End: last };
    if (!Object.hasOwn(indices, event.key)) return;
    event.preventDefault();
    inspectTelemetry(chart, Math.max(0, Math.min(last, indices[event.key])));
  });
}

function setTelemetryMessage(message = "", error = false) {
  elements.telemetryMessage.textContent = message;
  elements.telemetryMessage.hidden = !message;
  elements.telemetryMessage.classList.toggle("error", error);
  elements.retryTelemetry.hidden = !error;
}

function renderTelemetry(data, run) {
  const samples = (Array.isArray(data?.samples) ? data.samples : [])
    .filter((sample) => Number.isFinite(sample?.elapsedMs) && sample.elapsedMs >= 0)
    .sort((a, b) => a.elapsedMs - b.elapsedMs);
  // A CPU run on a GPU-capable node can also record idle GPU readings.
  const includeGpu = !/^cpu(?:_|$)/.test(run.computeConfig || run.computeDevice || "");
  const series = chartSeries(samples, includeGpu);
  const charts = telemetryCharts.filter((chart) => {
    chart.series = measuredSeries(series[chart.kind]);
    chart.figure.hidden = !chart.series.length;
    chart.percentScale = chart.kind !== "temperature";
    if (chart.kind === "temperature" && chart.series.length) {
      chart.title.textContent = chart.series.length === 1 && chart.series[0].label === "CPU" ? "CPU temperature" : "Temperature";
    }
    if (!chart.figure.hidden) renderLegend(chart);
    return !chart.figure.hidden;
  });
  if (!charts.length) {
    setTelemetryMessage("No hardware readings were recorded for this run.");
    return;
  }
  const maxTime = Math.max(1000, samples.at(-1).elapsedMs, Number.isFinite(run.durationMs) ? run.durationMs : 0);
  telemetryChartState = { samples, charts, maxTime, hoverIndex: null, activeChart: null };
  elements.telemetryContent.hidden = false;
  setTelemetryMessage();
  redrawTelemetryCharts();
}

async function loadRunTelemetry() {
  const run = selectedDialogRun;
  if (!run || telemetryRequest || !elements.logDialog.open) return;
  const request = new AbortController();
  telemetryRequest = request;
  setTelemetryMessage("Loading hardware charts…");
  try {
    const data = await api(`/api/admin/runs/${encodeURIComponent(run.id)}/telemetry`, { signal: request.signal });
    if (telemetryRequest === request && elements.logDialog.open) renderTelemetry(data, run);
  } catch (error) {
    if (telemetryRequest === request && elements.logDialog.open) setTelemetryMessage(error.message, true);
  } finally {
    if (telemetryRequest === request) telemetryRequest = null;
  }
}

function shortenGpuNames(text) {
  return text.replace(/\b(RTX\s+PRO\s+4500)\s+Blackwell(?:\s+Server\s+Edition)?\b/gi, "$1");
}

function logText(logs = []) {
  const text = logs.map((entry) => `${new Date(entry.at).toLocaleTimeString()}  ${entry.source === "stderr" ? "ERR" : "OUT"}  ${entry.message}`).join("\n");
  return shortenGpuNames(text);
}

function capitalize(value = "") { return value.charAt(0).toUpperCase() + value.slice(1); }
function computeLabel(value) {
  if (configLabels[value]) return configLabels[value];
  if (value === "gpu" || value === "gpu_l4") return "GPU · NVIDIA L4";
  if (value === "gpu_amd") return "GPU · AMD Radeon AI PRO R9700";
  if (value === "gpu_rtx_pro_4500") return "GPU · NVIDIA RTX PRO 4500";
  return "CPU only";
}

function showStartedRun({ run, serverTime }) {
  if (run?.status !== "running" || !latestState?.configured || editingChassisSlot) return;
  const previous = latestState.runs.find((candidate) => candidate.id === run.id);
  if (previous && !["queued", "running"].includes(previous.status)) return;
  const node = latestState.nodes.find((node) => run.nodeId ? node.id === run.nodeId : node.self);
  sampleRunClock(run, node, serverTime);
  const running = previous?.status === "running" ? previous : run;
  latestState.activeRuns = [running, ...activeRunsFor(latestState).filter((item) => item.id !== run.id)];
  latestState.runs = [running, ...latestState.runs.filter((item) => item.id !== run.id)];
  if (node) {
    node.active = true;
    node.activeRunId = run.id;
  }
  render(latestState);
}

async function submitExecution(queueOnly = false) {
  if (submittingExecution || elements.runNow.disabled) return;
  const nodeId = elements.executionNode.value;
  submittingExecution = true;
  updateRunAvailability();
  setMessage(elements.runMessage, queueOnly ? "Adding execution to the queue…" : "Starting execution…");
  try {
    const result = await api("/api/admin/runs", {
      method: "POST",
      body: JSON.stringify({
        queueOnly,
        nodeId,
        requestedDate: selectedDate,
        steps: Number(elements.forecastSteps.value),
        computeConfig: elements.computeDevice.value,
        name: elements.runName.value,
      }),
    });
    elements.executionDialog.close();
    setMessage(elements.executionStatus, queueOnly
      ? "Execution queued. Start it from the chassis or History."
      : "Execution started.");
    if (!queueOnly) showStartedRun(result);
    await refresh();
    selectNextAvailableNode(nodeId);
  } catch (error) {
    setMessage(elements.runMessage, error.message, true);
    if (latestState) render(latestState);
  } finally {
    submittingExecution = false;
    updateRunAvailability();
  }
}

function selectNextAvailableNode(previousNodeId) {
  const nextNode = latestState?.nodes?.find((node) => (
    (node.self || node.connected)
    && !node.active
    && node.pipelineReady
    && node.snapshotReady !== false
    && node.id !== previousNodeId
  ));
  if (!nextNode) return;
  elements.executionNode.value = nextNode.id;
  updateComputeOptions();
  render(latestState);
}

async function startQueuedRun(run, button, message = elements.runMessage) {
  await submitRunAction(run, button, message, "start", `Starting “${run.name}”…`, `“${run.name}” started.`);
}

async function cancelQueuedRun(run, button) {
  if (!window.confirm(`Cancel queued execution “${run.name}”?`)) return;
  button.disabled = true;
  try {
    await api(`/api/admin/runs/${encodeURIComponent(run.id)}/cancel`, { method: "POST", body: "{}" });
    setMessage(elements.runMessage, `“${run.name}” canceled.`);
    await refresh();
  } catch (error) {
    setMessage(elements.runMessage, error.message, true);
    button.disabled = false;
  }
}

async function stopRun(run, button, message) {
  if (!run || run.cancelRequestedAt || pendingRunActions.has(run.id)) return;
  if (!window.confirm(`Stop “${run.name || "Pipeline run"}” on ${run.nodeName || "this node"}?`)) return;
  if (button === elements.stopRun) button.textContent = "Stopping…";
  const success = button === elements.stopRun
    ? "Stop requested. The node will be available after the process exits."
    : `Stop request sent for “${run.name || "Pipeline run"}”.`;
  await submitRunAction(run, button, message, "cancel", "Sending stop request…",
    success);
}

async function submitRunAction(run, button, message, action, progress, success) {
  if (pendingRunActions.has(run.id)) return;
  pendingRunActions.add(run.id);
  button.disabled = true;
  setMessage(message, progress);
  let result;
  try {
    result = await api(`/api/admin/runs/${encodeURIComponent(run.id)}/${action}`, { method: "POST", body: "{}" });
    setMessage(message, success);
  } catch (error) {
    setMessage(message, error.message, true);
    button.disabled = false;
  } finally {
    pendingRunActions.delete(run.id);
  }
  if (action === "start" && result) showStartedRun(result);
  await refresh();
}

elements.runNow.addEventListener("click", () => submitExecution());
elements.queueRun.addEventListener("click", () => submitExecution(true));
elements.stopRun.addEventListener("click", () => {
  const run = latestState?.activeRuns?.find((candidate) => candidate.id === selectedActiveRunId);
  stopRun(run, elements.stopRun, elements.stopMessage);
});

elements.saveSchedule.addEventListener("click", async () => {
  elements.saveSchedule.disabled = true;
  setMessage(elements.scheduleMessage, "Saving schedule…");
  try {
    const body = {
      enabled: elements.scheduleEnabled.checked,
      nodeId: elements.executionNode.value,
      namePrefix: elements.runName.value,
      mode: "inference",
      computeConfig: elements.computeDevice.value,
      steps: Number(elements.forecastSteps.value),
      runsPerPeriod: Number(elements.runsPerPeriod.value),
      period: elements.schedulePeriod.value,
    };
    const result = await api("/api/admin/schedule", { method: "PUT", body: JSON.stringify(body) });
    latestState.schedule = result.schedule;
    render(latestState);
    setMessage(elements.scheduleMessage, body.enabled ? "Schedule saved and active." : "Schedule disabled.");
  } catch (error) {
    setMessage(elements.scheduleMessage, error.message, true);
  } finally {
    elements.saveSchedule.disabled = false;
  }
});

function updateScheduleLimit() {
  elements.runsPerPeriod.max = String({ minute: 1, hour: 60, day: 24, week: 168 }[elements.schedulePeriod.value]);
}

function updateRunAvailability() {
  if (!latestState) return;
  const node = getSelectedNode();
  const action = selectedDateAction();
  const dateReady = action && ["saved", "reuse"].includes(action.kind);
  const snapshotReady = action?.snapshot?.ready ?? node?.snapshotReady;
  const softwareBlocked = latestState.softwareMismatch || latestState.softwareMaintenance;
  elements.newExecution.disabled = Boolean(softwareBlocked);
  elements.newExecution.title = latestState.softwareMismatch ? "This node is running a different software version."
    : latestState.softwareMaintenance ? "Wait for the software update to finish." : "";
  elements.runNow.disabled = Boolean(softwareBlocked || submittingExecution || !node?.connected || node.active || !node.pipelineReady || snapshotReady === false || !node.snapshotDates || !dateReady);
  elements.queueRun.disabled = elements.runNow.disabled;
  elements.runNow.title = softwareBlocked ? elements.newExecution.title : node?.active ? "This node already has an execution."
    : snapshotReady === false ? "This node is still syncing prepared snapshots."
    : !dateReady ? "Choose an available date." : "Start an execution for the selected date.";
  elements.queueRun.title = elements.runNow.disabled
    ? elements.runNow.title
    : "Reserve this node and add the execution to history without starting it.";
}

const dashboardTabs = [
  [elements.liveTab, elements.liveView],
  [elements.historyTab, elements.historyView],
  [elements.dataTab, elements.dataView],
  [elements.settingsTab, elements.settingsView],
];

function selectDashboardTab(tab, focus = false) {
  for (const [button, view] of dashboardTabs) {
    const selected = button === tab;
    button.setAttribute("aria-selected", String(selected));
    button.tabIndex = selected ? 0 : -1;
    view.hidden = !selected;
  }
  const showData = tab === elements.dataTab;
  const showSettings = tab === elements.settingsTab;
  elements.snapshotDownloadControls.hidden = !showData;
  softwarePanel.setVisible(showSettings);
  const url = new URL(location.href);
  if (showSettings) url.searchParams.set("view", "settings");
  else if (url.searchParams.get("view") === "settings") url.searchParams.delete("view");
  if (url.href !== location.href) history.replaceState(history.state, "", url);
  if (showData) loadData();
  updateDownloadTimers();
  if (focus) tab.focus();
}
for (const [tab] of dashboardTabs) {
  tab.addEventListener("click", () => selectDashboardTab(tab));
  tab.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const visible = dashboardTabs.filter(([button]) => !button.hidden);
    const index = visible.findIndex(([button]) => button === tab);
    const last = visible.length - 1;
    const next = event.key === "Home" ? 0 : event.key === "End" ? last
      : (index + (event.key === "ArrowRight" ? 1 : last)) % dashboardTabs.length;
    selectDashboardTab(visible[next][0], true);
  });
}
elements.dataNode.addEventListener("change", loadData);
elements.dataRefresh.addEventListener("click", loadData);
elements.deleteHistoryEntry.addEventListener("click", deleteHistoryEntry);
elements.historyPinAction.addEventListener("click", changeHistoryPin);
function dismissHistoryOptionsOutside(event) {
  if (openHistoryOptions && event.target !== openHistoryOptions.button && !elements.historyOptions.contains(event.target)) {
    closeHistoryOptions();
  }
}
document.addEventListener("pointerdown", dismissHistoryOptionsOutside);
document.addEventListener("focusin", dismissHistoryOptionsOutside);
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !openHistoryOptions) return;
  event.preventDefault();
  closeHistoryOptions(true);
});
document.addEventListener("scroll", () => closeHistoryOptions(), { capture: true, passive: true });
window.addEventListener("resize", () => closeHistoryOptions());
elements.historyPrevious.addEventListener("click", () => {
  if (historyPage > 0 && latestState) { historyPage--; renderHistory(latestState.runs); }
});
elements.historyNext.addEventListener("click", () => {
  if (latestState && (historyPage + 1) * historyPageSize < latestState.runs.length) { historyPage++; renderHistory(latestState.runs); }
});

function openDatePicker(mode, uploadDate = null) {
  setMessage(elements.runMessage, "");
  if (mode === "execution") elements.forecastSteps.value = "40";
  elements.executionDialog.dataset.mode = mode;
  elements.executionDialogTitle.textContent = mode === "download" ? "Download Snapshot" : mode === "upload" ? "Upload Snapshot" : "New Execution";
  document.querySelector("#upload-form").hidden = mode !== "upload";
  if (mode === "upload") window.snapshotUpload.reset();
  downloadCalendarError = "";
  const now = new Date(latestState?.serverTime || Date.now());
  selectedDate = mode === "upload" ? uploadDate : null;
  const calendarStart = selectedDate ? new Date(`${selectedDate}T00:00:00Z`) : now;
  calendarMonth = new Date(Date.UTC(calendarStart.getUTCFullYear(), calendarStart.getUTCMonth(), 1));
  elements.executionDialog.showModal();
  refreshCalendar(true);
}
elements.newExecution.addEventListener("click", () => openDatePicker("execution"));
elements.startDownload.addEventListener("click", () => openDatePicker("download"));
elements.startUpload.addEventListener("click", () => openDatePicker("upload"));
window.snapshotUpload.setRetryHandler(date => openDatePicker("upload", date));
elements.confirmDownload.addEventListener("click", () => startSnapshotDownload(selectedDate));
elements.datePrevious.addEventListener("click", () => changeCalendarMonth(-1));
elements.dateNext.addEventListener("click", () => changeCalendarMonth(1));
elements.forecastSteps.addEventListener("change", renderDatePreview);
elements.closeExecutionDialog.addEventListener("click", () => elements.executionDialog.close());
elements.executionDialog.addEventListener("close", () => {
  renderSchedulePolicy();
});
elements.executionDialog.addEventListener("click", (event) => {
  const bounds = elements.executionDialog.getBoundingClientRect();
  if (event.target === elements.executionDialog && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) {
    elements.executionDialog.close();
  }
});
elements.executionNode.addEventListener("change", () => {
  updateComputeOptions();
  if (latestState) render(latestState);
});
document.querySelectorAll('input[name="node-role"]').forEach((input) => input.addEventListener("change", updateRoleFields));
elements.serverModel.addEventListener("change", () => updateSlotOptions());
elements.editChassisSlot.addEventListener("click", () => {
  editingChassisSlot = true;
  setMessage(elements.setupMessage, latestState.chassisRegistrationError, true);
  renderSetup(latestState.savedProfile, true);
  elements.nodeSlot.focus();
});
elements.proceedSlaveAdmin.addEventListener("click", () => {
  slaveAdminAllowed = true;
  refresh();
});
elements.saveNode.addEventListener("click", async () => {
  if (!elements.nodeSlot.reportValidity()) return;
  elements.saveNode.disabled = true;
  setMessage(elements.setupMessage, "Starting node services…");
  try {
    await api("/api/node/config", {
      method: "PUT",
      body: JSON.stringify({
        role: document.querySelector('input[name="node-role"]:checked')?.value,
        name: elements.nodeName.value,
        serverModel: elements.serverModel.value,
        slot: Number(elements.nodeSlot.value),
        config: [...document.querySelectorAll('input[name="node-config"]:checked')].map((input) => input.value),
        masterUrl: elements.masterUrl.value,
      }),
    });
    editingChassisSlot = false;
    slaveAdminAllowed = false;
    setMessage(elements.setupMessage, "Node configured.");
    await refresh();
  } catch (error) {
    setMessage(elements.setupMessage, error.message, true);
  } finally {
    elements.saveNode.disabled = false;
  }
});
elements.schedulePeriod.addEventListener("change", updateScheduleLimit);
elements.refresh.addEventListener("click", refresh);
elements.retryTelemetry.addEventListener("click", loadRunTelemetry);
telemetryCharts.forEach(bindTelemetryInspection);
elements.closeDialog.addEventListener("click", () => elements.logDialog.close());
elements.logDialog.addEventListener("click", (event) => { if (event.target === elements.logDialog) elements.logDialog.close(); });
elements.logDialog.addEventListener("close", () => {
  if (elements.logDialog.open) return;
  telemetryRequest?.abort();
  telemetryRequest = null;
  telemetryChartState?.activeChart?.canvas.removeAttribute("aria-describedby");
  telemetryChartState = null;
  selectedDialogRun = null;
  elements.telemetryTooltip.hidden = true;
});
window.addEventListener("resize", () => {
  if (!elements.logDialog.open) return;
  const chart = telemetryChartState?.activeChart;
  if (chart) clearTelemetryInspection(chart);
  else redrawTelemetryCharts();
});

refresh();
