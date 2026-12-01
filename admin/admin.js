const elements = {
  setup: document.querySelector("#node-setup"),
  dashboard: document.querySelector("#admin-dashboard"),
  slaveLanding: document.querySelector("#slave-landing"),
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
  dataNode: document.querySelector("#data-node"),
  dataMessage: document.querySelector("#data-message"),
  snapshotDownloadControls: document.querySelector("#snapshot-download-controls"),
  startDownload: document.querySelector("#download-snapshot"),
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
  dialogSummary: document.querySelector("#dialog-summary"),
  dialogInferenceSteps: document.querySelector("#dialog-inference-steps"),
  dialogInferenceStepList: document.querySelector("#dialog-inference-step-list"),
  dialogLog: document.querySelector("#dialog-log"),
  dialogTelemetry: document.querySelector("#dialog-telemetry"),
  loadTelemetry: document.querySelector("#load-telemetry"),
  telemetryMessage: document.querySelector("#telemetry-message"),
  telemetryContent: document.querySelector("#telemetry-content"),
  telemetrySummary: document.querySelector("#telemetry-summary"),
  telemetryHover: document.querySelector("#telemetry-hover"),
  utilizationChart: document.querySelector("#utilization-chart"),
  utilizationLegend: document.querySelector("#utilization-legend"),
  memoryChart: document.querySelector("#memory-chart"),
  memoryLegend: document.querySelector("#memory-legend"),
  temperatureChart: document.querySelector("#temperature-chart"),
  temperatureLegend: document.querySelector("#temperature-legend"),
  closeDialog: document.querySelector("#close-dialog"),
};

const stages = ["download", "preparation", "inference", "publish"];
const { DAY_MS, REUSE_DAYS, dateAction, snapshotForDate } = window.snapshotDates || {};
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
let scheduleUseLatest = false;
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

function formatInferenceDuration(milliseconds) {
  if (!Number.isFinite(milliseconds)) return "—";
  const roundedMilliseconds = Math.max(0, Math.round(milliseconds));
  const hours = Math.floor(roundedMilliseconds / 3600000);
  const minutes = Math.floor((roundedMilliseconds % 3600000) / 60000);
  const seconds = (roundedMilliseconds % 60000) / 1000;
  if (hours) return `${hours}h ${minutes}m ${seconds.toFixed(3)}s`;
  if (minutes) return `${minutes}m ${seconds.toFixed(3)}s`;
  return `${seconds.toFixed(3)}s`;
}

function formatDate(value, options = {}) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", ...options }).format(new Date(value));
}

function formatUtc(value) {
  return value ? `${UTC_TIME_FORMAT.format(new Date(value))} UTC` : "—";
}

function formatEnergy(wattHours) {
  if (!Number.isFinite(wattHours)) return "—";
  if (wattHours >= 1000) return `${(wattHours / 1000).toFixed(wattHours >= 10000 ? 1 : 2)} kWh`;
  if (wattHours >= 1) return `${wattHours.toFixed(wattHours >= 100 ? 1 : 2)} Wh`;
  return `${(wattHours * 1000).toFixed(wattHours >= 0.1 ? 1 : 2)} mWh`;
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
    elements.loadError.hidden = false;
    scheduleNextPoll(15000);
  }
}

function scheduleNextPoll(delay) {
  clearTimeout(pollTimer);
  pollTimer = setTimeout(refresh, delay);
}

function renderSetup(profile = {}, reset = false) {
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
    elements.forecastSteps.value = String(schedule.steps);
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
  const reusesSaved = latestState.schedule.mode === "inference" && !scheduleUseLatest;
  elements.scheduleUseLatest.hidden = !reusesSaved;
  elements.scheduleHint.textContent = reusesSaved
    ? "This schedule uses a saved snapshot."
    : "Scheduled runs use the latest source date and add a timestamp to the execution name.";
}

function snapshotEndpoint(nodeId) {
  return `/api/admin/nodes/${encodeURIComponent(nodeId)}/snapshots`;
}

function isDownloadCalendar() { return elements.executionDialog.dataset.mode === "download"; }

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
    ? dateAction(calendarInventory.snapshots, selectedDate, calendarInventory.coverage) : null;
}

function downloadDateAction(date) {
  const { midnightSnapshots = [], pendingDates, coverage = null } = calendarInventory || {};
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
    else if (!selectedDate) parts.push("Choose a date to preview its 10-day reuse window.");
    else if (downloadAction?.kind === "download") {
      const start = new Date(`${selectedDate}T00:00:00Z`);
      const end = new Date(+start + REUSE_DAYS * DAY_MS);
      parts.push(`Snapshot ${formatUtc(start)}`, `Reuse through ${UTC_DAY_FORMAT.format(end)}`);
    } else parts.push("That date is no longer available to download. Choose another date.");
  } else if (!action) parts.push("Choose a date to see which inputs the run will use.");
  else if (action.kind === "pending") parts.push("Data not available yet.");
  else if (action.kind === "outside") parts.push("This date is outside the source archive.");
  else {
    const stamp = action.snapshot?.initializationTime || `${selectedDate}T00:00:00Z`;
    parts.push(`${action.snapshot?.ready === false ? "Syncing" : action.snapshot ? "Reuses" : "Downloads"} ${formatUtc(stamp)}`);
    const end = new Date(Date.parse(stamp) + Number(elements.forecastSteps.value) * 21_600_000);
    parts.push(`Forecast ends ${formatUtc(end)}`);
  }
  elements.datePreview.textContent = parts.join(" · ");
  updateRunAvailability();
}

function renderCalendar() {
  if (!calendarMonth) return;
  const { snapshots = [], coverage = null } = calendarInventory || {};
  const download = isDownloadCalendar();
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
    const action = download ? downloadDateAction(date) : dateAction(snapshots, date, coverage);
    const reuse = download ? snapshotForDate(snapshots, date) : action;
    let description = {
      saved: `saved snapshot, ${formatUtc(action.snapshot?.initializationTime)}`,
      reuse: `reuses ${formatUtc(action.snapshot?.initializationTime)}`,
      pending: "ERA5T not released",
      outside: "outside the source archive",
      downloading: "download in progress",
      download: download ? "available to download" : "downloads on run",
      unknown: "source availability unconfirmed",
    }[action.kind];
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "calendar-day";
    cell.dataset.date = date;
    cell.dataset.kind = action.kind;
    cell.textContent = day.getUTCDate();
    cell.disabled = !calendarInventory || (download
      ? action.kind !== "download"
      : ["pending", "outside"].includes(action.kind));
    cell.setAttribute("aria-pressed", String(date === selectedDate));
    if (reuse?.age > 0) {
      cell.dataset.reuse = "";
      cell.style.setProperty("--fade", `${45 + (REUSE_DAYS - reuse.age) * 4}%`);
      if (download) description += `, New Execution can reuse ${formatUtc(reuse.snapshot.initializationTime)}`;
    }
    const previewDay = (+day - previewStart) / DAY_MS;
    if (previewDay >= 0 && previewDay <= REUSE_DAYS) {
      cell.dataset.downloadPreview = previewDay === 0 ? "start" : "range";
      cell.style.setProperty("--preview-fade", `${100 - previewDay * 7}%`);
      description += previewDay === 0 ? ", selected download date" : ", in the selected snapshot’s reuse window";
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
  calendarMonth = new Date(Date.UTC(calendarMonth.getUTCFullYear(), calendarMonth.getUTCMonth() + direction, 1));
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
  const signature = JSON.stringify(nodes.map(({ id, name, connected, active, snapshotSync }) => [id, name, connected, active, snapshotSync]));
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
    const sync = node.snapshotSync;
    const total = sync?.checked ? sync.total : null;
    fillSnapshotCount(row.insertCell(), sync?.prepared, total);
    fillSnapshotCount(row.insertCell(), sync?.complete, total);
    const status = row.insertCell();
    if (!node.connected) setSnapshotStatus(status, "Offline", "muted");
    else if (sync?.conflicts) setSnapshotStatus(status, "Needs review", "danger");
    else if (sync?.error) setSnapshotStatus(status, "Sync retry pending", "warning");
    else if (!sync?.checked || sync.prepared < sync.total) setSnapshotStatus(status, "Syncing lite snapshots", "syncing");
    else if (sync.rawPending) setSnapshotStatus(status, "Syncing full snapshots", "syncing");
    else if (sync.unavailable) setSnapshotStatus(status, "Raw files unavailable", "warning");
    else setSnapshotStatus(status, "Fully synced", "success");
    if (sync?.error) status.title = sync.error;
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
      const rows = [...snapshots, ...downloads].sort((left, right) => right.id.localeCompare(left.id));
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
    (right.historyPin || 0) - (left.historyPin || 0) || historyTime(right) - historyTime(left))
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
    const actionCell = row.insertCell();
    const actions = document.createElement("div");
    actions.className = "history-actions";
    actionCell.append(actions);
    if (run.status === "queued") {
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

    const values = [
      run.historyDeletionPending
        ? { text: "Deletion pending", className: "run-status deletion-pending" }
        : { text: run.status, className: `run-status ${run.status}` },
      { text: formatRunElapsed(run.durationMs) },
      { text: runInputAction(run) === "Reused" ? "Reused" : formatDuration(run.downloadDurationMs) },
      { text: formatDuration(run.inferenceDurationMs) },
      { text: run.snapshotCount == null ? "—" : run.snapshotCount.toLocaleString() },
      { text: formatDate(run.startedAt || run.queuedAt) },
    ];
    for (const value of values) {
      const cell = document.createElement("td");
      const content = document.createElement("span");
      content.textContent = value.text;
      if (value.className) content.className = value.className;
      cell.append(content);
      row.append(cell);
    }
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
  const node = latestState.node;
  const remote = node.role === "slave" || (run.nodeId && run.nodeId !== node.id);
  const location = remote ? "the master and the node that ran it" : "this node";
  if (!window.confirm(`Delete “${name}”, its logs, and its telemetry from ${location}? Published forecasts and saved snapshots are kept.`)) return;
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

function runInputAction(run) {
  if (run.inputAction === "reuse" || run.mode === "inference") return "Reused";
  if (run.baseDataPath) return "Downloaded";
  return run.status === "queued" ? "Pending" : "Download";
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

function showRun(run) {
  selectedDialogRun = run;
  elements.dialogTitle.textContent = run.name || run.publishedRunId || `Execution ${run.id.slice(0, 8)}`;
  const energy = run.telemetry?.summary?.energy || {};
  const snapshotEnergyWh = Number.isFinite(energy.totalEnergyWh) && run.snapshotCount > 0
    ? energy.totalEnergyWh / run.snapshotCount
    : null;
  const details = [
    ["Model", run.modelName || "GraphCast Small"],
    ["Compute used", computeLabel(run.computeConfig || run.computeDevice)],
    ["Start date & time", formatDate(run.startedAt)],
    ["Total time", formatRunElapsed(run.durationMs)],
    ["Date selected", run.requestedDate ? UTC_DAY_FORMAT.format(new Date(`${run.requestedDate}T00:00:00Z`)) : "—"],
    ["Snapshot used", run.baseDataPath ? formatUtc(run.initializationTime) : "—"],
    ["Download & preparation", runInputAction(run)],
    ["Inference time", formatDuration(run.inferenceDurationMs)],
    ["Publish time", formatDuration(run.publishDurationMs)],
    ["Snapshot count", run.snapshotCount == null ? "—" : run.snapshotCount.toLocaleString()],
  ];
  const energyDetails = [
    ["Total energy", formatEnergy(energy.totalEnergyWh)],
    ["CPU energy", formatEnergy(energy.cpuEnergyWh)],
    ["GPU energy", formatEnergy(energy.gpuEnergyWh)],
    ["Energy / snapshot", formatEnergy(snapshotEnergyWh)],
  ];
  const row = ([label, value]) => {
    const item = document.createElement("div");
    item.className = "dialog-summary-row";
    const term = document.createElement("dt"); term.textContent = label;
    const description = document.createElement("dd"); description.textContent = value;
    item.append(term, description);
    return item;
  };
  const energyHeading = document.createElement("div");
  energyHeading.className = "dialog-summary-section";
  energyHeading.textContent = "Energy";
  elements.dialogSummary.replaceChildren(...details.map(row), energyHeading, ...energyDetails.map(row));
  renderInferenceSteps(elements.dialogInferenceSteps, elements.dialogInferenceStepList, run);
  elements.dialogLog.textContent = `${run.error ? `ERROR: ${run.error}\n\n` : ""}${logText(run.logs)}`;
  elements.telemetryContent.hidden = true;
  telemetryChartState = null;
  elements.telemetryHover.textContent = "Move across a graph to inspect a synchronized point in time.";
  elements.telemetrySummary.replaceChildren();
  elements.loadTelemetry.hidden = !run.telemetry?.available;
  elements.loadTelemetry.disabled = false;
  elements.loadTelemetry.textContent = "Load graphs";
  elements.telemetryMessage.classList.remove("error");
  elements.telemetryMessage.textContent = run.telemetry?.available
    ? `${run.telemetry.sampleCount.toLocaleString()} hardware samples are available. Graphs load on request.`
    : run.status === "running"
      ? "Telemetry will be available after this execution finishes."
      : "No hardware telemetry was recorded for this execution.";
  elements.logDialog.showModal();
}

const cpuChartColor = "#69b1fc";
const gpuChartColor = "#66d69a";
const telemetryChartBounds = { left: 38, right: 22, top: 12, bottom: 24 };

function elapsedLabel(milliseconds) {
  const totalSeconds = Math.max(0, Math.round(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  return `${minutes}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

function chartSeries(telemetryDocument, kind) {
  const samples = telemetryDocument.samples || [];
  const gpuIds = [...new Set(samples.flatMap((sample) => sample.gpus || []).map((gpu) => gpu.id))];
  const gpuName = (id) => samples.flatMap((sample) => sample.gpus || []).find((gpu) => gpu.id === id)?.name || "GPU";
  if (kind === "utilization") return [
    { label: "CPU", color: cpuChartColor, values: samples.map((sample) => sample.cpu?.utilizationPercent) },
    ...gpuIds.map((id) => ({ label: gpuName(id), color: gpuChartColor, values: samples.map((sample) => sample.gpus?.find((gpu) => gpu.id === id)?.utilizationPercent) })),
  ];
  if (kind === "memory") return [
    {
      label: "System RAM",
      color: cpuChartColor,
      values: samples.map((sample) => sample.memory?.utilizationPercent),
      memoryValues: samples.map((sample) => ({ usedBytes: sample.memory?.usedBytes, totalBytes: sample.memory?.totalBytes })),
    },
    ...gpuIds.map((id) => ({
      label: `${gpuName(id)} VRAM`,
      color: gpuChartColor,
      values: samples.map((sample) => sample.gpus?.find((gpu) => gpu.id === id)?.memoryPercent),
      memoryValues: samples.map((sample) => {
        const gpu = sample.gpus?.find((candidate) => candidate.id === id);
        return { usedBytes: gpu?.memoryUsedBytes, totalBytes: gpu?.memoryTotalBytes };
      }),
    })),
  ];
  return [
    { label: "CPU", color: cpuChartColor, values: samples.map((sample) => sample.cpu?.temperatureC) },
    ...gpuIds.map((id) => ({ label: gpuName(id), color: gpuChartColor, values: samples.map((sample) => sample.gpus?.find((gpu) => gpu.id === id)?.temperatureC) })),
  ];
}

function renderLegend(element, series) {
  element.replaceChildren(...series.filter((item) => item.values.some(Number.isFinite)).map((item) => {
    const label = document.createElement("span");
    label.style.setProperty("--legend-color", item.color);
    label.textContent = item.label;
    return label;
  }));
}

function drawTelemetryChart(canvas, samples, series, { theme, percentScale = false, hoverIndex = null }) {
  const ratio = window.devicePixelRatio || 1;
  const { clientWidth: width, clientHeight: height } = canvas;
  const bounds = telemetryChartBounds;
  const chartWidth = width - bounds.left - bounds.right;
  const chartHeight = height - bounds.top - bounds.bottom;
  if (chartWidth <= 0 || chartHeight <= 0) return;
  canvas.width = Math.floor(width * ratio);
  canvas.height = Math.floor(height * ratio);
  const context = canvas.getContext("2d");
  context.scale(ratio, ratio);
  context.clearRect(0, 0, width, height);
  const maxTime = Math.max(1, ...samples.map((sample) => sample.elapsedMs));
  const validValues = series.flatMap((item) => item.values).filter(Number.isFinite);
  const minimum = percentScale ? 0 : Math.max(0, Math.floor((Math.min(...validValues, 20) - 10) / 10) * 10);
  const maximum = percentScale ? 100 : Math.max(minimum + 20, Math.ceil((Math.max(...validValues, 80) + 10) / 10) * 10);
  const x = (elapsedMs) => bounds.left + elapsedMs / maxTime * chartWidth;
  const y = (value) => bounds.top + (maximum - value) / (maximum - minimum) * chartHeight;

  const stageColors = { download: "rgba(147,191,255,.045)", preparation: "rgba(245,198,117,.045)", inference: "rgba(169,180,194,.055)", publish: "rgba(194,164,255,.045)" };
  samples.forEach((sample, index) => {
    const next = samples[index + 1];
    context.fillStyle = stageColors[sample.stage] || "transparent";
    context.fillRect(x(sample.elapsedMs), bounds.top, x(next?.elapsedMs ?? maxTime) - x(sample.elapsedMs), chartHeight);
  });
  context.font = `10px ${theme.fontFamily}`;
  context.textAlign = "left";
  context.fillStyle = theme.getPropertyValue("--muted");
  samples.forEach((sample, index) => {
    if (index && samples[index - 1].stage === sample.stage) return;
    const nextStageIndex = samples.findIndex((candidate, candidateIndex) => candidateIndex > index && candidate.stage !== sample.stage);
    const end = nextStageIndex === -1 ? maxTime : samples[nextStageIndex].elapsedMs;
    const label = stageLabels[sample.stage] || capitalize(sample.stage);
    if (x(end) - x(sample.elapsedMs) >= context.measureText(label).width + 8) {
      context.fillText(label, x(sample.elapsedMs) + 4, bounds.top + 12);
    }
  });
  context.strokeStyle = theme.getPropertyValue("--hairline");
  context.font = `11px ${theme.fontFamily}`;
  context.textAlign = "right";
  for (let index = 0; index <= 4; index += 1) {
    const value = minimum + (maximum - minimum) * index / 4;
    const position = y(value);
    context.beginPath();
    context.moveTo(bounds.left, position);
    context.lineTo(width - bounds.right, position);
    context.stroke();
    context.fillText(`${Math.round(value)}${percentScale ? "%" : "°"}`, bounds.left - 7, position + 3);
  }
  context.textAlign = "center";
  const timeIntervals = chartWidth < 240 ? 2 : 4;
  for (let index = 0; index <= timeIntervals; index += 1) {
    const elapsed = maxTime * index / timeIntervals;
    context.fillText(elapsedLabel(elapsed), x(elapsed), height - 7);
  }
  for (const item of series) {
    context.strokeStyle = item.color;
    context.lineWidth = 2;
    context.beginPath();
    let drawing = false;
    item.values.forEach((value, index) => {
      if (!Number.isFinite(value)) { drawing = false; return; }
      const pointX = x(samples[index].elapsedMs);
      const pointY = y(value);
      if (!drawing) context.moveTo(pointX, pointY);
      else context.lineTo(pointX, pointY);
      drawing = true;
    });
    context.stroke();
  }
  if (Number.isInteger(hoverIndex) && samples[hoverIndex]) {
    const hoverX = x(samples[hoverIndex].elapsedMs);
    context.strokeStyle = theme.getPropertyValue("--control-border");
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(hoverX, bounds.top);
    context.lineTo(hoverX, bounds.top + chartHeight);
    context.stroke();
    for (const item of series) {
      const value = item.values[hoverIndex];
      if (!Number.isFinite(value)) continue;
      context.fillStyle = item.color;
      context.beginPath();
      context.arc(hoverX, y(value), 3, 0, Math.PI * 2);
      context.fill();
    }
    const tooltipValues = series
      .map((item) => ({ ...item, value: item.values[hoverIndex] }))
      .filter((item) => Number.isFinite(item.value));
    if (tooltipValues.length) {
      const title = `${elapsedLabel(samples[hoverIndex].elapsedMs)} · ${stageLabels[samples[hoverIndex].stage] || capitalize(samples[hoverIndex].stage)}`;
      const valueSuffix = percentScale ? "%" : "°C";
      const lines = tooltipValues.map((item) => {
        const percent = `${Math.round(item.value * 10) / 10}${valueSuffix}`;
        const memory = item.memoryValues?.[hoverIndex];
        if (!memory || !Number.isFinite(memory.usedBytes) || !Number.isFinite(memory.totalBytes)) return `${item.label}: ${percent}`;
        return `${item.label}: ${percent} · ${formatBytes(memory.usedBytes)} / ${formatBytes(memory.totalBytes)}`;
      });
      context.font = `11px ${theme.fontFamily}`;
      const tooltipWidth = Math.min(width - 8, Math.max(130, ...[title, ...lines].map((line) => context.measureText(line).width + 28)));
      const tooltipHeight = 25 + lines.length * 17;
      const besidePoint = hoverX + tooltipWidth + 12 <= width ? hoverX + 8 : hoverX - tooltipWidth - 8;
      const tooltipX = Math.max(4, Math.min(width - tooltipWidth - 4, besidePoint));
      const tooltipY = bounds.top + 15;
      context.fillStyle = theme.getPropertyValue("--surface-raised");
      context.strokeStyle = theme.getPropertyValue("--control-border");
      context.lineWidth = 1;
      context.fillRect(tooltipX, tooltipY, tooltipWidth, tooltipHeight);
      context.strokeRect(tooltipX, tooltipY, tooltipWidth, tooltipHeight);
      context.fillStyle = theme.getPropertyValue("--text");
      context.textAlign = "left";
      context.font = `700 11px ${theme.fontFamily}`;
      context.fillText(title, tooltipX + 10, tooltipY + 15, tooltipWidth - 20);
      context.font = `11px ${theme.fontFamily}`;
      tooltipValues.forEach((item, index) => {
        const lineY = tooltipY + 32 + index * 17;
        context.fillStyle = item.color;
        context.beginPath();
        context.arc(tooltipX + 11, lineY - 3, 3, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = theme.getPropertyValue("--subtext");
        context.fillText(lines[index], tooltipX + 20, lineY, tooltipWidth - 28);
      });
    }
  }
}

function redrawTelemetryCharts(hoverIndex = null) {
  if (!telemetryChartState) return;
  const { telemetryDocument, utilization, memory, temperature } = telemetryChartState;
  const theme = getComputedStyle(elements.telemetryContent);
  drawTelemetryChart(elements.utilizationChart, telemetryDocument.samples, utilization, { theme, percentScale: true, hoverIndex });
  drawTelemetryChart(elements.memoryChart, telemetryDocument.samples, memory, { theme, percentScale: true, hoverIndex });
  drawTelemetryChart(elements.temperatureChart, telemetryDocument.samples, temperature, { theme, hoverIndex });
  if (!Number.isInteger(hoverIndex)) {
    elements.telemetryHover.textContent = "Move across a graph to inspect a synchronized point in time.";
    return;
  }
  const sample = telemetryDocument.samples[hoverIndex];
  const gpu = sample.gpus?.[0];
  elements.telemetryHover.textContent = [
    elapsedLabel(sample.elapsedMs),
    stageLabels[sample.stage] || capitalize(sample.stage),
    `CPU ${formatPercent(sample.cpu?.utilizationPercent)}`,
    `RAM ${formatPercent(sample.memory?.utilizationPercent)}`,
    gpu ? `GPU ${formatPercent(gpu.utilizationPercent)}` : null,
    gpu ? `VRAM ${formatPercent(gpu.memoryPercent)}` : null,
    Number.isFinite(gpu?.temperatureC) ? `GPU ${formatTemperature(gpu.temperatureC)}` : null,
    Number.isFinite(sample.energy?.totalEnergyWh) ? `Energy ${formatEnergy(sample.energy.totalEnergyWh)}` : null,
  ].filter(Boolean).join(" · ");
}

function bindSynchronizedHover(canvas) {
  canvas.onmousemove = (event) => {
    if (!telemetryChartState?.telemetryDocument.samples.length) return;
    const rectangle = canvas.getBoundingClientRect();
    const { left, right } = telemetryChartBounds;
    const fraction = Math.max(0, Math.min(1, (event.clientX - rectangle.left - left) / Math.max(1, rectangle.width - left - right)));
    const samples = telemetryChartState.telemetryDocument.samples;
    const target = fraction * samples.at(-1).elapsedMs;
    let closest = 0;
    for (let index = 1; index < samples.length; index += 1) {
      if (Math.abs(samples[index].elapsedMs - target) < Math.abs(samples[closest].elapsedMs - target)) closest = index;
    }
    redrawTelemetryCharts(closest);
  };
  canvas.onmouseleave = () => redrawTelemetryCharts();
}

function renderTelemetry(telemetryDocument) {
  elements.telemetryContent.hidden = false;
  const summaryLabels = {
    cpuUtilizationPercent: ["CPU utilization", "%"],
    systemMemoryPercent: ["System RAM", "%"],
    gpuUtilizationPercent: ["GPU utilization", "%"],
    gpuMemoryPercent: ["GPU VRAM", "%"],
    cpuTemperatureC: ["CPU temperature", "°C"],
    gpuTemperatureC: ["GPU temperature", "°C"],
  };
  elements.telemetrySummary.replaceChildren(...Object.entries(summaryLabels).flatMap(([key, [label, unit]]) => {
    const value = telemetryDocument.summary?.[key];
    if (!value) return [];
    const item = window.document.createElement("div");
    item.className = "telemetry-summary-item";
    const name = window.document.createElement("span");
    name.textContent = label;
    const reading = window.document.createElement("strong");
    reading.textContent = `${value.average}${unit} avg · ${value.peak}${unit} peak`;
    item.append(name, reading);
    return [item];
  }));
  const utilization = chartSeries(telemetryDocument, "utilization");
  const memory = chartSeries(telemetryDocument, "memory");
  const temperature = chartSeries(telemetryDocument, "temperature");
  telemetryChartState = { telemetryDocument, utilization, memory, temperature };
  redrawTelemetryCharts();
  [elements.utilizationChart, elements.memoryChart, elements.temperatureChart].forEach(bindSynchronizedHover);
  renderLegend(elements.utilizationLegend, utilization);
  renderLegend(elements.memoryLegend, memory);
  renderLegend(elements.temperatureLegend, temperature);
}

async function loadRunTelemetry() {
  if (!selectedDialogRun) return;
  elements.loadTelemetry.disabled = true;
  elements.loadTelemetry.textContent = "Loading…";
  elements.telemetryMessage.classList.remove("error");
  elements.telemetryMessage.textContent = "Loading recorded hardware samples…";
  try {
    const document = await api(`/api/admin/runs/${encodeURIComponent(selectedDialogRun.id)}/telemetry`);
    renderTelemetry(document);
    elements.telemetryMessage.textContent = `${document.samples.length.toLocaleString()} samples · every ${document.sampleIntervalMs / 1000} seconds · shaded by pipeline stage`;
    elements.loadTelemetry.hidden = true;
  } catch (error) {
    elements.telemetryMessage.textContent = error.message;
    elements.telemetryMessage.classList.add("error");
    elements.loadTelemetry.disabled = false;
    elements.loadTelemetry.textContent = "Retry";
  }
}

function logText(logs = []) {
  return logs.map((entry) => `${new Date(entry.at).toLocaleTimeString()}  ${entry.source === "stderr" ? "ERR" : "OUT"}  ${entry.message}`).join("\n");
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

elements.scheduleUseLatest.addEventListener("click", () => {
  scheduleUseLatest = true;
  renderSchedulePolicy();
  elements.saveSchedule.focus();
  setMessage(elements.scheduleMessage, "Save schedule to switch to the latest source date.");
});

elements.saveSchedule.addEventListener("click", async () => {
  elements.saveSchedule.disabled = true;
  setMessage(elements.scheduleMessage, "Saving schedule…");
  try {
    const body = {
      enabled: elements.scheduleEnabled.checked,
      nodeId: elements.executionNode.value,
      namePrefix: elements.runName.value,
      mode: scheduleUseLatest ? "full" : latestState.schedule.mode,
      computeConfig: elements.computeDevice.value,
      steps: Number(elements.forecastSteps.value),
      runsPerPeriod: Number(elements.runsPerPeriod.value),
      period: elements.schedulePeriod.value,
    };
    const result = await api("/api/admin/schedule", { method: "PUT", body: JSON.stringify(body) });
    latestState.schedule = result.schedule;
    scheduleUseLatest = false;
    render(latestState);
    setMessage(elements.scheduleMessage, body.enabled ? "Schedule saved and active." : "Schedule disabled.");
  } catch (error) {
    setMessage(elements.scheduleMessage, error.message, true);
  } finally {
    elements.saveSchedule.disabled = false;
  }
});

function updateScheduleLimit() {
  elements.runsPerPeriod.max = elements.schedulePeriod.value === "day" ? "24" : "168";
}

function updateRunAvailability() {
  if (!latestState) return;
  const node = getSelectedNode();
  const action = selectedDateAction();
  const dateReady = action && !["pending", "outside"].includes(action.kind);
  const snapshotReady = action?.snapshot?.ready ?? node?.snapshotReady;
  elements.runNow.disabled = submittingExecution || !node?.connected || node.active || !node.pipelineReady || snapshotReady === false || !node.snapshotDates || !dateReady;
  elements.queueRun.disabled = elements.runNow.disabled;
  elements.runNow.title = node?.active ? "This node already has an execution."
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
];

function selectDashboardTab(tab, focus = false) {
  for (const [button, view] of dashboardTabs) {
    const selected = button === tab;
    button.setAttribute("aria-selected", String(selected));
    button.tabIndex = selected ? 0 : -1;
    view.hidden = !selected;
  }
  const showData = tab === elements.dataTab;
  elements.snapshotDownloadControls.hidden = !showData;
  if (showData) loadData();
  updateDownloadTimers();
  if (focus) tab.focus();
}
for (const [index, [tab]] of dashboardTabs.entries()) {
  tab.addEventListener("click", () => selectDashboardTab(tab));
  tab.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const last = dashboardTabs.length - 1;
    const next = event.key === "Home" ? 0 : event.key === "End" ? last
      : (index + (event.key === "ArrowRight" ? 1 : last)) % dashboardTabs.length;
    selectDashboardTab(dashboardTabs[next][0], true);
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

function openDatePicker(mode) {
  setMessage(elements.runMessage, "");
  elements.executionDialog.dataset.mode = mode;
  elements.executionDialogTitle.textContent = mode === "download" ? "Download Snapshot" : "New Execution";
  downloadCalendarError = "";
  const now = new Date(latestState?.serverTime || Date.now());
  selectedDate = null;
  calendarMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  elements.executionDialog.showModal();
  refreshCalendar(true);
}
elements.newExecution.addEventListener("click", () => openDatePicker("execution"));
elements.startDownload.addEventListener("click", () => openDatePicker("download"));
elements.confirmDownload.addEventListener("click", () => startSnapshotDownload(selectedDate));
elements.datePrevious.addEventListener("click", () => changeCalendarMonth(-1));
elements.dateNext.addEventListener("click", () => changeCalendarMonth(1));
elements.forecastSteps.addEventListener("change", renderDatePreview);
elements.closeExecutionDialog.addEventListener("click", () => elements.executionDialog.close());
elements.executionDialog.addEventListener("close", () => {
  scheduleUseLatest = false;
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
elements.loadTelemetry.addEventListener("click", loadRunTelemetry);
elements.closeDialog.addEventListener("click", () => elements.logDialog.close());
elements.logDialog.addEventListener("click", (event) => { if (event.target === elements.logDialog) elements.logDialog.close(); });
window.addEventListener("resize", () => { if (elements.logDialog.open) redrawTelemetryCharts(); });

refresh();
