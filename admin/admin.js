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
  dateHeading: document.querySelector("#date-heading"),
  dateDayView: document.querySelector("#date-day-view"),
  dateDays: document.querySelector("#date-days"),
  datePeriods: document.querySelector("#date-periods"),
  dateSource: document.querySelector("#date-source"),
  datePreview: document.querySelector("#date-preview"),
  executionFavorites: document.querySelector("#execution-favorites"),
  executionFavoritePills: document.querySelector("#execution-favorite-pills"),
  executionFavoriteContext: document.querySelector("#execution-favorite-context"),
  executionFavoriteLocation: document.querySelector("#execution-favorite-location"),
  executionFavoriteHighlight: document.querySelector("#execution-favorite-highlight"),
  executionFavoriteTiming: document.querySelector("#execution-favorite-timing"),
  confirmDownload: document.querySelector("#confirm-snapshot-download"),
  runMessage: document.querySelector("#run-message"),
  executionStatus: document.querySelector("#execution-status"),
  toggleSchedule: document.querySelector("#toggle-schedule"),
  executionSchedule: document.querySelector("#execution-schedule"),
  scheduleEnabled: document.querySelector("#schedule-enabled"),
  scheduleRuns: document.querySelector("#schedule-runs"),
  scheduleFrequency: document.querySelector("#schedule-frequency"),
  schedulePeriod: document.querySelector("#schedule-period"),
  stopSchedule: document.querySelector("#stop-schedule"),
  scheduleMessage: document.querySelector("#schedule-message"),
  scheduleHint: document.querySelector("#schedule-hint"),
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
  settingsHome: document.querySelector("#settings-home"),
  settingsSoftwareView: document.querySelector("#settings-software-view"),
  settingsSystemHealthView: document.querySelector("#settings-system-health-view"),
  refreshClusterSync: document.querySelector("#refresh-cluster-sync"),
  refreshServiceStatus: document.querySelector("#refresh-service-status"),
  serviceStatusSummary: document.querySelector("#service-status-summary"),
  serviceStatusError: document.querySelector("#service-status-error"),
  stormArchiveStatus: document.querySelector("#storm-archive-status"),
  cityTimezoneStatus: document.querySelector("#city-timezone-status"),
  cdsTokenStatus: document.querySelector("#cds-token-status"),
  dataNode: document.querySelector("#data-node"),
  dataMessage: document.querySelector("#data-message"),
  snapshotDownloadControls: document.querySelector("#snapshot-download-controls"),
  startDownload: document.querySelector("#download-snapshot"),
  startUpload: document.querySelector("#upload-snapshot"),
  dataRefresh: document.querySelector("#refresh-data"),
  dataRows: document.querySelector("#saved-snapshots"),
  snapshotOptions: document.querySelector("#snapshot-options"),
  snapshotFavoriteAction: document.querySelector("#snapshot-favorite-action"),
  removeSnapshotFavorite: document.querySelector("#remove-snapshot-favorite"),
  snapshotFavoriteDialog: document.querySelector("#snapshot-favorite-dialog"),
  snapshotFavoriteTitle: document.querySelector("#snapshot-favorite-title"),
  snapshotFavoriteForm: document.querySelector("#snapshot-favorite-form"),
  snapshotFavoriteTime: document.querySelector("#snapshot-favorite-time"),
  snapshotFavoriteMessage: document.querySelector("#snapshot-favorite-message"),
  cancelSnapshotFavorite: document.querySelector("#cancel-snapshot-favorite"),
  saveSnapshotFavorite: document.querySelector("#save-snapshot-favorite"),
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
const { DAY_MS, REUSE_DAYS, FAVORITE_EVENTS, snapshotWindowDates, snapshotForDate, executionDateAction, executionMonths, transferDateAction } = window.snapshotDates || {};
const MONTH_FORMAT = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric", timeZone: "UTC", calendar: "gregory" });
const SHORT_MONTH_FORMAT = new Intl.DateTimeFormat(undefined, { month: "short", timeZone: "UTC", calendar: "gregory" });
const SHORT_DAY_FORMAT = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: "UTC", calendar: "gregory" });
const UTC_DAY_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });
const UTC_TIME_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", hourCycle: "h23", timeZone: "UTC" });
const calendarStorms = new CalendarStorms({
  grid: elements.dateDays, dialog: elements.executionDialog, panel: document.querySelector("#storm-details"),
  status: document.querySelector("#storm-status"), dateFormat: UTC_DAY_FORMAT, api,
});
const favoriteFields = createFavoriteFields("snapshot-favorite-fields");
const downloadFavoriteFields = createFavoriteFields("download-favorite-fields", true);
const uploadFavoriteFields = createFavoriteFields("upload-favorite-fields", true);
const stageLabels = { download: "Download data", preparation: "Prepare inputs", inference: "Run inference", publish: "Validate & publish" };
const inferenceSteps = [
  { name: "processSetup", label: "Set up process and CPU/GPU" },
  { name: "inputLoad", label: "Load input weather snapshot" },
  { name: "targetPreparation", label: (run) => Number.isFinite(run.steps)
    ? `Set forecast duration (in ${run.steps} six hour steps)` : "Set forecast duration (in six hour steps)" },
  { name: "checkpointLoad", label: "Load model weights and statistics" },
  { name: "inputExtraction", label: "Prepare model inputs and forecast-time data" },
  { name: "jaxCompilation", label: "Compile model for selected CPU/GPU" },
  { name: "modelRollout", label: "Run the forecast model" },
  { name: "deviceToHost", label: "Transfer inferred forecast from GPU to Host" },
  { name: "netcdfWrite", label: "Save inferred forecast" },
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
let selectedSnapshotId = null;
let executionFavoritesSignature = "";
let calendarMonth = null;
let calendarView = "day";
let calendarAnimation = null;
let calendarInventory = null;
let calendarRequest = 0;
let calendarRefreshAt = 0;
let calendarNodeId = null;
let calendarError = "";
let dataRequest = 0;
let dataNodeSignature = "";
let dataRowsSignature = "";
let loadingData = false;
let openSnapshotOptions = null;
let favoriteTarget = null;
const stoppingDownloads = new Set();
let snapshotDownloads = [];
const renderDownloadCards = window.snapshotTransferCards.downloadRenderer(document.querySelector("#snapshot-download-cards"), stopSnapshotDownload);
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
    label.textContent = typeof step.label === "function" ? step.label(run) : step.label;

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
let activeSettingsPage = "home";
let requestedSettings = new URLSearchParams(location.search).get("view") === "settings";
let refreshingServices = false;
const serviceIndicators = [...document.querySelectorAll("[data-service-check]")];
const serviceStatusLabels = {
  reachable: "Reachable", unreachable: "Unreachable", degraded: "Degraded",
  valid: "Valid", missing: "Missing", rejected: "Rejected", unverified: "Unverified",
  checking: "Checking…", unchecked: "Not checked",
};

function selectSettingsPage(page) {
  const pages = {
    home: elements.settingsHome,
    software: elements.settingsSoftwareView,
    "system-health": elements.settingsSystemHealthView,
  };
  if (!pages[page]) return;
  activeSettingsPage = page;
  for (const [key, element] of Object.entries(pages)) element.hidden = key !== page;
  softwarePanel.setVisible(!elements.settingsView.hidden && page === "software");
}

function renderServiceStatus(status) {
  const checking = refreshingServices || Boolean(status?.checking);
  const summary = status?.checkedAt
    ? `Last checked ${formatDate(status.checkedAt)} · Every ${status.intervalMinutes} minutes`
    : checking ? "Checking services…" : "Waiting for the first check";
  if (elements.serviceStatusSummary.textContent !== summary) elements.serviceStatusSummary.textContent = summary;
  elements.refreshServiceStatus.disabled = checking;
  elements.refreshServiceStatus.textContent = checking ? "Checking…" : "Refresh";
  for (const indicator of serviceIndicators) {
    const state = status?.checks?.[indicator.dataset.serviceCheck]?.state ?? (checking ? "checking" : "unchecked");
    indicator.dataset.state = state;
    indicator.textContent = serviceStatusLabels[state];
  }
  const details = [
    [elements.stormArchiveStatus, status?.stormArchiveUpdatedAt && `Archive refreshed ${formatDate(status.stormArchiveUpdatedAt)}`],
    [elements.cityTimezoneStatus, status?.checks?.cityAndTimeZone?.detail],
    [elements.cdsTokenStatus, status?.checks?.cdsToken?.detail],
  ];
  for (const [element, detail] of details) {
    element.textContent = detail || "";
    element.hidden = !detail;
  }
}

async function refreshServiceStatus() {
  if (refreshingServices) return;
  refreshingServices = true;
  elements.serviceStatusError.hidden = true;
  renderServiceStatus(latestState?.serviceStatus);
  try {
    const status = await api("/api/admin/service-status/refresh", { method: "POST", body: "{}" });
    latestState.serviceStatus = status;
    void refresh();
  } catch (error) {
    elements.serviceStatusError.textContent = `Could not refresh service status. ${error.message}`;
    elements.serviceStatusError.hidden = false;
  } finally {
    refreshingServices = false;
    renderServiceStatus(latestState?.serviceStatus);
  }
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
    elements.scheduleEnabled.checked = false;
    elements.runName.value = schedule.namePrefix;
    elements.schedulePeriod.value = schedule.period || "day";
    if (schedule.nodeId && [...elements.executionNode.options].some((option) => option.value === schedule.nodeId)) elements.executionNode.value = schedule.nodeId;
    updateComputeOptions();
    if (schedule.computeConfig && [...elements.computeDevice.options].some((option) => option.value === schedule.computeConfig)) elements.computeDevice.value = schedule.computeConfig;
    scheduleHydrated = true;
  }
  renderSchedulePolicy();
  if (elements.executionDialog.open) refreshCalendar();
  elements.startUpload.disabled = !state.canDownloadSnapshots || !state.pipeline.ready;
  elements.startDownload.disabled = !state.canDownloadSnapshots || !state.pipeline.ready || submittingDownload;
  elements.startDownload.title = !state.canDownloadSnapshots ? "Download snapshots from Main’s admin page."
    : !state.pipeline.ready ? "Install the ERA5T pipeline on Main to download snapshots." : "";
  snapshotDownloads = state.snapshotDownloads || [];
  displayDownloadCards();
  if (state.node.role === "master") renderServiceStatus(state.serviceStatus);
  const dataNodeChanged = renderDataNodeOptions(state.nodes);
  if (!elements.dataView.hidden) loadData({ background: !dataNodeChanged });
  updateRunAvailability();
  chassis.render(state.nodes, activeRuns, elements.executionNode.value);
  renderActive(activeRuns.filter((run) => run.status === "running"));
  if (!openHistoryOptions && !elements.history.contains(document.activeElement)) renderHistory(runs);
}

function renderSchedulePolicy() {
  const schedule = latestState.schedule;
  const enabled = schedule.enabled || elements.scheduleEnabled.checked;
  elements.toggleSchedule.toggleAttribute("data-scheduled", enabled);
  elements.toggleSchedule.setAttribute("aria-label", enabled ? "Schedule settings, schedule enabled" : "Schedule settings");
  elements.stopSchedule.hidden = !schedule.enabled;
  elements.scheduleHint.textContent = schedule.enabled
    ? `Schedule: ${schedule.startedRuns} of ${schedule.totalRuns} runs started${schedule.nextRunAt ? ` · next due ${formatDate(schedule.nextRunAt)}` : " · waiting for queued run to start"}${schedule.lastError ? ` · waiting: ${schedule.lastError}` : ""}.`
    : schedule.migratedLegacy ? "The previous recurring schedule was stopped. Create a new schedule to continue."
      : "Enable a schedule, then choose Run now or Queue to begin it.";
}

function setScheduleExpanded(expanded) {
  elements.toggleSchedule.setAttribute("aria-expanded", String(expanded));
  elements.executionSchedule.inert = !expanded;
}

function snapshotEndpoint(nodeId) {
  return `/api/admin/nodes/${encodeURIComponent(nodeId)}/snapshots`;
}

function isDownloadCalendar() { return ["download", "upload"].includes(elements.executionDialog.dataset.mode); }
function isUploadCalendar() { return elements.executionDialog.dataset.mode === "upload"; }

async function refreshCalendar(force = false) {
  if (!transferDateAction) {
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
    ? executionDateAction(calendarInventory.snapshots, selectedDate, selectedSnapshotId) : null;
}

function downloadDateAction(date) {
  return transferDateAction(calendarInventory, date, !isUploadCalendar());
}

function renderDatePreview() {
  const action = selectedDateAction();
  const download = isDownloadCalendar();
  const downloadAction = transferDateAction && download && selectedDate && calendarInventory ? downloadDateAction(selectedDate) : null;
  elements.confirmDownload.disabled = submittingDownload || downloadAction?.kind !== "download";
  const parts = [];
  let end;
  if (!transferDateAction) parts.push("Could not load the calendar. Reload this page to try again.");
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
    const start = Date.parse(action.snapshot.initializationTime);
    end = start + Number(elements.forecastSteps.value) * 21_600_000;
    parts.push(`Selected ${UTC_DAY_FORMAT.format(start)} to ${UTC_DAY_FORMAT.format(end)}`);
    if (action.snapshot.ready === false) parts.push("Snapshot syncing");
  }
  elements.datePreview.textContent = parts.join(" · ");
  renderExecutionFavoriteContext(action?.snapshot?.favorite, end);
  if (isUploadCalendar()) {
    uploadFavoriteFields.setSnapshotDate(selectedDate);
    window.snapshotUpload.updateDate(selectedDate, downloadAction?.kind === "download");
  } else if (download) downloadFavoriteFields.setSnapshotDate(selectedDate);
  updateRunAvailability();
}

function favoriteEventLabel(favorite) {
  return (favorite.event === "other" ? favorite.eventLabel : FAVORITE_EVENTS?.[favorite.event]) || "Highlight";
}

function renderExecutionFavoriteContext(favorite, end) {
  const location = favorite?.location || "";
  const date = favorite?.highlightDate;
  const highlight = date ? `${favoriteEventLabel(favorite)} · ${SHORT_DAY_FORMAT.format(new Date(date))}` : "";
  const timing = date && Date.parse(date) > end ? "The highlight falls after this run ends." : "";
  elements.executionFavoriteContext.hidden = !location && !date;
  for (const [element, value] of [
    [elements.executionFavoriteLocation, location],
    [elements.executionFavoriteHighlight, highlight],
    [elements.executionFavoriteTiming, timing],
  ]) {
    element.hidden = !value;
    if (element.textContent !== value) element.textContent = value;
  }
}

function renderCalendar() {
  if (!calendarMonth) return;
  const { snapshots = [] } = calendarInventory || {};
  const download = isDownloadCalendar();
  const snapshotMonths = download ? null : executionMonths(snapshots, { includeReuse: false });
  if (snapshotMonths?.length === 0 && (calendarInventory || calendarError)) calendarView = "day";
  const showDays = calendarView === "day";
  const showYears = calendarView === "year";
  const months = download ? [] : showDays ? executionMonths(snapshots) : snapshotMonths;
  const monthKey = calendarMonth.toISOString().slice(0, 7);
  if (!download && showDays && months.length && !months.includes(monthKey)) {
    const nearest = months.filter((month) => month <= monthKey).at(-1) || months[0];
    calendarMonth = new Date(`${nearest}-01T00:00:00Z`);
  }
  const year = calendarMonth.getUTCFullYear();
  const month = calendarMonth.getUTCMonth();
  const decade = Math.floor(year / 10) * 10;
  const canZoomOut = !showYears && (download || !showDays || snapshotMonths.length > 0);
  const heading = showDays ? MONTH_FORMAT.format(calendarMonth) : showYears ? `${Math.max(1, decade)}–${decade + 9}` : String(year);
  const label = canZoomOut ? elements.dateHeading : elements.dateMonth;
  elements.dateHeading.hidden = !canZoomOut;
  elements.dateMonth.hidden = canZoomOut;
  if (label.textContent !== heading) label.textContent = heading;
  if (canZoomOut) label.setAttribute("aria-label", `${heading}, choose a ${showDays ? "month" : "year"}`);

  const step = showDays ? "month" : showYears ? "decade" : "year";
  elements.datePrevious.setAttribute("aria-label", `Previous ${step}`);
  elements.dateNext.setAttribute("aria-label", `Next ${step}`);
  elements.datePrevious.disabled = download
    ? (showYears ? decade === 0 : year === 1 && (!showDays || month === 0))
    : !adjacentExecutionMonth(months, -1);
  elements.dateNext.disabled = download
    ? (showYears ? decade === 9990 : year === 9999 && (!showDays || month === 11))
    : !adjacentExecutionMonth(months, 1);

  elements.dateDayView.inert = !showDays;
  elements.datePeriods.hidden = showDays;
  calendarStorms.status.hidden = !showDays;
  elements.dateSource.textContent = "";
  if (showDays) renderCalendarDays(snapshots, download);
  else renderCalendarPeriods(year, month, decade, snapshotMonths);
  renderExecutionFavorites(download ? [] : snapshots);
  renderDatePreview();
}

function renderCalendarPeriods(year, month, decade, snapshotMonths) {
  const grid = elements.datePeriods;
  const showYears = calendarView === "year";
  const current = showYears ? year : month;
  const key = JSON.stringify([calendarView, year, month, snapshotMonths]);
  if (grid.dataset.key === key) return;
  const focused = grid.contains(document.activeElement) ? document.activeElement.dataset.period : null;
  grid.dataset.view = calendarView;
  grid.dataset.key = key;
  grid.setAttribute("aria-label", showYears ? "Choose a year" : "Choose a month");
  const first = showYears ? Math.max(1, decade) : 0;
  const count = showYears ? decade + 10 - first : 12;
  const buttons = Array.from({ length: count }, (_, index) => {
    const value = first + index;
    const date = calendarMonthFor(showYears ? value : year, showYears ? month : value);
    const requested = date.toISOString().slice(0, 7);
    const available = snapshotMonths?.includes(requested) ? requested
      : showYears ? snapshotMonths?.find((key) => key.startsWith(requested.slice(0, 5))) : null;
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.period = value;
    button.disabled = snapshotMonths !== null && !available;
    if (showYears) button.textContent = value;
    else {
      button.textContent = SHORT_MONTH_FORMAT.format(date);
      button.setAttribute("aria-label", MONTH_FORMAT.format(date));
    }
    if (value === current && !button.disabled) button.setAttribute("aria-current", "true");
    button.addEventListener("click", () => {
      calendarMonth = new Date(`${available || requested}-01T00:00:00Z`);
      calendarView = showYears ? "month" : "day";
      renderCalendar();
      animateCalendar("scale(.965)");
      if (showYears) focusCalendarPeriod();
      else {
        const enabledDays = `[data-date^="${calendarMonth.toISOString().slice(0, 7)}-"]:not(:disabled)`;
        const target = elements.dateDays.querySelector(`${enabledDays}[aria-pressed="true"]`)
          || elements.dateDays.querySelector(enabledDays) || elements.dateHeading;
        target.focus({ preventScroll: true });
      }
    });
    return button;
  });
  grid.replaceChildren(...buttons);
  if (focused != null) focusCalendarPeriod(focused);
}

function focusCalendarPeriod(preferred) {
  const grid = elements.datePeriods;
  const target = (preferred != null && grid.querySelector(`[data-period="${preferred}"]:not(:disabled)`))
    || grid.querySelector('[aria-current="true"]') || grid.querySelector("button:not(:disabled)")
    || (elements.dateHeading.hidden ? elements.dateMonth : elements.dateHeading);
  target.focus({ preventScroll: true });
}

function calendarMonthFor(year, month) {
  const date = new Date(0);
  date.setUTCFullYear(year, month, 1);
  return date;
}

function animateCalendar(transform) {
  calendarAnimation?.cancel();
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const view = calendarView === "day" ? elements.dateDayView : elements.datePeriods;
  calendarAnimation = view.animate([{ opacity: .35, transform }, { opacity: 1, transform: "none" }], {
    duration: 210, easing: "cubic-bezier(.2, .7, .2, 1)",
  });
}

function expandCalendarView() {
  calendarView = calendarView === "day" ? "month" : "year";
  calendarStorms.hideDetails();
  renderCalendar();
  animateCalendar("scale(1.035)");
  if (calendarView === "year") focusCalendarPeriod();
}

function renderCalendarDays(snapshots, download) {
  const snapshot = download ? null : selectedDateAction()?.snapshot;
  const favorite = snapshot?.favorite;
  const previewStart = Date.parse(download ? selectedDate : snapshot?.initializationTime.slice(0, 10));
  const offset = calendarMonth.getUTCDay();
  const nextMonth = calendarMonthFor(calendarMonth.getUTCFullYear(), calendarMonth.getUTCMonth() + 1);
  const monthLength = (nextMonth - calendarMonth) / DAY_MS;
  const count = Math.ceil((offset + monthLength) / 7) * 7;
  const firstDay = +calendarMonth - offset * DAY_MS;
  const grid = elements.dateDays;
  const sameGrid = grid.childElementCount === count
    && grid.firstElementChild.firstElementChild.dataset.date === new Date(firstDay).toISOString().slice(0, 10);
  const focused = grid.contains(document.activeElement) ? document.activeElement.dataset : {};
  const cells = Array.from({ length: count }, (_, index) => {
    const day = new Date(firstDay + index * DAY_MS);
    const date = day.toISOString().split("T")[0];
    const action = download ? downloadDateAction(date)
      : executionDateAction(snapshots, date, date === selectedDate ? selectedSnapshotId : null);
    const reuse = download ? snapshotForDate(snapshots, date) : action;
    let description = {
      saved: `saved snapshot, ${formatUtc(action.snapshot?.initializationTime)}`,
      reuse: `reuses ${formatUtc(action.snapshot?.initializationTime)}`,
      pending: "ERA5T not released",
      outside: "outside the source archive",
      downloading: "snapshot transfer in progress",
      download: isUploadCalendar() ? "available to upload" : "available to download",
      unknown: "source availability unconfirmed",
      unavailable: "no saved snapshot available",
    }[action.kind];
    if (download && date.slice(5) === "01-01") description = "Snapshot transfers are unavailable on January 1";
    const wrapper = sameGrid ? grid.children[index] : document.createElement("div");
    const cell = sameGrid ? wrapper.firstElementChild : document.createElement("button");
    if (!sameGrid) {
      cell.type = "button";
      cell.className = "calendar-day";
      cell.dataset.date = date;
      cell.textContent = day.getUTCDate();
      cell.addEventListener("click", () => selectCalendarDate(date));
      wrapper.className = "calendar-cell";
      wrapper.append(cell);
    }
    wrapper.dataset.kind = action.kind;
    cell.dataset.kind = action.kind;
    cell.disabled = !calendarInventory || (download
      ? action.kind !== "download"
      : !["saved", "reuse"].includes(action.kind));
    cell.setAttribute("aria-pressed", String(date === selectedDate));
    cell.toggleAttribute("data-reuse", reuse?.age > 0);
    if (reuse?.age > 0) {
      cell.style.setProperty("--fade", `${100 - (reuse.age - 1) * 75 / (REUSE_DAYS - 1)}%`);
      if (download) description += `, New Execution can reuse ${formatUtc(reuse.snapshot.initializationTime)}`;
    }
    const previewDay = (+day - previewStart) / DAY_MS;
    if (previewDay >= 0 && previewDay <= REUSE_DAYS) {
      cell.dataset.windowPreview = previewDay === 0 ? "start" : "range";
      cell.style.setProperty("--preview-fade", `${100 - previewDay * 7.5}%`);
      description += previewDay === 0 ? ", selected snapshot date" : ", in the selected snapshot’s inference window";
    } else delete cell.dataset.windowPreview;
    const highlighted = date === favorite?.highlightDate;
    cell.toggleAttribute("data-favorite-highlight", highlighted);
    if (highlighted) {
      const event = favoriteEventLabel(favorite);
      description += `, ${event}`;
      cell.title = event;
    } else cell.removeAttribute("title");
    cell.setAttribute("aria-label", `${UTC_DAY_FORMAT.format(day)}, ${description}`);
    return wrapper;
  });
  if (!sameGrid) {
    grid.replaceChildren(...cells);
    const firstDate = new Date(Math.max(firstDay, Date.parse("0001-01-01")));
    const lastDate = new Date(Math.min(firstDay + (count - 1) * DAY_MS, Date.parse("9999-12-31")));
    calendarStorms.setRange(firstDate.toISOString().slice(0, 10), lastDate.toISOString().slice(0, 10));
    const focusTarget = focused.stormDate ? calendarStorms.marker(focused.stormDate)
      : focused.date && grid.querySelector(`[data-date="${focused.date}"]`);
    if (focusTarget && !focusTarget.disabled) focusTarget.focus();
  }
}

function selectCalendarDate(date) {
  const transfer = isDownloadCalendar();
  if (transfer && submittingDownload) return;
  if (date !== selectedDate) selectedSnapshotId = null;
  selectedDate = date;
  if (transfer) downloadCalendarError = "";
  renderCalendar();
}

function renderExecutionFavorites(snapshots) {
  const favorites = snapshots.filter((snapshot) => snapshot.favorite);
  const signature = JSON.stringify([selectedSnapshotId, favorites.map(({ id, favorite }) => [id, favorite])]);
  if (signature === executionFavoritesSignature) return;
  executionFavoritesSignature = signature;
  elements.executionFavorites.hidden = !favorites.length;
  elements.executionFavoritePills.replaceChildren(...favorites.map((snapshot) => {
    const pill = favoritePill(snapshot, true);
    pill.setAttribute("aria-pressed", String(snapshot.id === selectedSnapshotId));
    pill.addEventListener("click", () => {
      selectedSnapshotId = snapshot.id;
      selectedDate = snapshot.initializationTime.slice(0, 10);
      calendarMonth = new Date(`${selectedDate.slice(0, 7)}-01T00:00:00Z`);
      const zoomedOut = calendarView !== "day";
      calendarView = "day";
      renderCalendar();
      if (zoomedOut) animateCalendar("scale(.965)");
      elements.dateDays.querySelector(`[data-date="${selectedDate}"]`)?.focus();
    });
    return pill;
  }));
}

function adjacentExecutionMonth(months, direction) {
  // YYYY-MM, YYYY, or the first three year digits for a decade.
  const length = calendarView === "day" ? 7 : calendarView === "month" ? 4 : 3;
  const current = calendarMonth.toISOString().slice(0, length);
  return direction < 0 ? months.filter((month) => month.slice(0, length) < current).at(-1)
    : months.find((month) => month.slice(0, length) > current);
}

function changeCalendarPeriod(direction) {
  if (isDownloadCalendar()) {
    if (calendarView === "day") calendarMonth.setUTCMonth(calendarMonth.getUTCMonth() + direction);
    else calendarMonth.setUTCFullYear(calendarMonth.getUTCFullYear() + direction * (calendarView === "year" ? 10 : 1));
    if (calendarMonth.getUTCFullYear() < 1) calendarMonth.setUTCFullYear(1);
  } else {
    const months = executionMonths(calendarInventory?.snapshots || [], { includeReuse: calendarView === "day" });
    const next = adjacentExecutionMonth(months, direction);
    if (!next) return;
    calendarMonth = new Date(`${next}-01T00:00:00Z`);
  }
  renderCalendar();
  animateCalendar(`translateX(${direction * 14}px)`);
}

function setSnapshotStatus(cell, label, tone) {
  cell.className = "snapshot-status";
  cell.dataset.tone = tone;
  cell.textContent = label;
}

let syncIssueSequence = 0;
function syncIssueInfo(label, details) {
  const wrapper = document.createElement("span");
  wrapper.className = "software-info snapshot-sync-info";
  const id = `snapshot-sync-info-${++syncIssueSequence}`;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "chassis-sync-icon";
  button.textContent = "i";
  button.setAttribute("aria-label", `${label} sync details`);
  button.setAttribute("aria-describedby", id);
  button.title = details;
  const tooltip = document.createElement("span");
  tooltip.className = "chassis-sync-tooltip";
  tooltip.id = id;
  tooltip.setAttribute("role", "tooltip");
  tooltip.textContent = details;
  wrapper.append(button, tooltip);
  return wrapper;
}

function fillSnapshotCount(cell, count, total, tone, label, details) {
  const metric = document.createElement("span");
  metric.className = "snapshot-sync-metric";
  const circle = document.createElement("span");
  circle.className = "snapshot-sync-circle";
  circle.setAttribute("role", "img");
  circle.dataset.tone = tone;
  const complete = Number.isFinite(count) ? count : 0;
  if (!Number.isFinite(total)) {
    circle.textContent = "—";
    circle.setAttribute("aria-label", `${label}: status unavailable`);
  } else if (tone === "success") {
    circle.textContent = total.toLocaleString();
    circle.setAttribute("aria-label", `${label}: ${total} synced`);
  } else {
    const fraction = document.createElement("span");
    fraction.className = "snapshot-sync-fraction";
    const synced = document.createElement("span");
    synced.textContent = complete.toLocaleString();
    const expected = document.createElement("span");
    expected.textContent = total.toLocaleString();
    fraction.append(synced, expected);
    circle.append(fraction);
    circle.setAttribute("aria-label", `${label}: ${complete} of ${total}`);
  }
  metric.append(circle);
  if (tone === "danger" && details) metric.append(syncIssueInfo(label, details));
  cell.replaceChildren(metric);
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
    select.setAttribute("aria-label", `View ${node.name} snapshots in Data`);
    select.textContent = node.name;
    select.addEventListener("click", () => {
      elements.dataNode.value = node.id;
      selectDashboardTab(elements.dataTab);
    });
    row.insertCell().append(select);
    const history = node.historySync;
    const historyCell = row.insertCell();
    const historyTone = !node.connected || history?.offline ? "muted"
      : history?.error ? "danger" : history?.synced ? "success" : history ? "syncing" : "muted";
    const historyDetails = history?.error || (history?.offline ? "The history source is offline."
      : "Run details, telemetry, and pins have not finished syncing.");
    fillSnapshotCount(historyCell, history?.applied, history?.total, historyTone, `${node.name} history`, historyDetails);
    const sync = node.snapshotSync;
    const total = sync?.checked ? sync.total : null;
    const snapshotIssue = sync?.error || (sync?.conflicts ? "One or more snapshots have a sync conflict." : "");
    const liteTone = !node.connected ? "muted" : snapshotIssue ? "danger"
      : sync?.checked && sync.prepared >= sync.total ? "success" : sync?.checked ? "syncing" : "muted";
    const fullIssue = snapshotIssue || (sync?.unavailable ? "One or more full snapshot files are unavailable on this node." : "");
    const fullTone = !node.connected ? "muted" : fullIssue ? "danger"
      : sync?.rawPending ? "syncing" : sync?.checked && sync.complete >= sync.total ? "success" : sync?.checked ? "syncing" : "muted";
    fillSnapshotCount(row.insertCell(), sync?.prepared, total, liteTone, `${node.name} lite snapshots`, snapshotIssue);
    fillSnapshotCount(row.insertCell(), sync?.complete, total, fullTone, `${node.name} full snapshots`, fullIssue);
    const status = row.insertCell();
    if (!node.connected) setSnapshotStatus(status, "Offline", "muted");
    else if (history?.offline) setSnapshotStatus(status, "History source offline", "muted");
    else if (sync?.conflicts) setSnapshotStatus(status, "Needs review", "danger");
    else if (sync?.error) setSnapshotStatus(status, "Sync retry pending", "danger");
    else if (history?.error) setSnapshotStatus(status, "History retry pending", "danger");
    else if (!sync?.checked || sync.prepared < sync.total) setSnapshotStatus(status, "Syncing lite snapshots", "syncing");
    else if (sync.unavailable) setSnapshotStatus(status, "Raw files unavailable", "danger");
    else if (sync.rawPending) setSnapshotStatus(status, "Syncing full snapshots", "syncing");
    else if (history && !history.synced) setSnapshotStatus(status, "Syncing history", "syncing");
    else setSnapshotStatus(status, "Fully synced", "success");
    return row;
  }));
  markSelectedSnapshotNode();
  return true;
}

async function loadData({ background = false } = {}) {
  if (background && (loadingData || openSnapshotOptions)) return;
  markSelectedSnapshotNode();
  const node = latestState?.nodes?.find((candidate) => candidate.id === elements.dataNode.value);
  const request = ++dataRequest;
  loadingData = true;
  if (!background) {
    dataRowsSignature = "";
    closeSnapshotOptions();
    clearTimeout(messageTimers.get(elements.dataMessage));
    elements.dataRows.replaceChildren();
    elements.emptySnapshots.hidden = true;
    elements.dataRefresh.disabled = true;
    elements.dataMessage.textContent = "Loading saved snapshots…";
    elements.dataMessage.classList.remove("error");
  }
  try {
    if (!node) throw new Error("Choose a node to see its snapshots.");
    const { snapshots } = await api(`${snapshotEndpoint(node.id)}?detail=1`);
    if (request !== dataRequest || (background && openSnapshotOptions)) return;
    if (!background) elements.dataMessage.textContent = "";
    const signature = JSON.stringify([node.id, snapshots]);
    if (signature !== dataRowsSignature) {
      dataRowsSignature = signature;
      const focused = elements.dataRows.contains(document.activeElement) && document.activeElement.dataset.snapshotAction;
      elements.emptySnapshots.hidden = snapshots.length > 0;
      elements.dataRows.replaceChildren(...snapshots.map((snapshot) => snapshotRow(node, snapshot)));
      if (focused) elements.dataRows.querySelector(`[data-snapshot-action="${focused}"]`)?.focus();
    }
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
  const dateContent = document.createElement("div");
  dateContent.className = "snapshot-row-date";
  const stamp = document.createElement("time");
  stamp.dateTime = snapshot.initializationTime;
  stamp.textContent = label;
  dateContent.append(stamp);
  if (snapshot.favorite) dateContent.append(favoritePill(snapshot));
  date.append(dateContent);
  const button = document.createElement("button");
  button.className = "quiet-button snapshot-delete";
  button.type = "button";
  button.dataset.snapshotAction = snapshot.id;
  row.insertCell().textContent = formatBytes(snapshot.bytes);
  const action = row.insertCell();
  button.disabled = snapshot.inUse;
  button.textContent = snapshot.inUse ? "In use" : "Delete";
  button.addEventListener("click", () => deleteSavedSnapshot(node, snapshot, button));
  const options = document.createElement("button");
  options.type = "button";
  options.className = "quiet-button row-options-button";
  options.textContent = "⋯";
  options.dataset.snapshotAction = `options:${snapshot.id}`;
  options.setAttribute("aria-label", `Options for ${label}`);
  options.setAttribute("aria-controls", elements.snapshotOptions.id);
  options.setAttribute("aria-expanded", "false");
  options.addEventListener("click", () => toggleSnapshotOptions(node, snapshot, options));
  const actions = document.createElement("div");
  actions.className = "snapshot-row-actions";
  actions.append(button, options);
  action.append(actions);
  button.setAttribute("aria-label", `${button.textContent} for ${label}`);
  return row;
}

function favoritePill(snapshot, interactive = false) {
  const { name, type } = snapshot.favorite;
  const pill = document.createElement(interactive ? "button" : "span");
  const stormType = type[0].toUpperCase() + type.slice(1);
  pill.className = "snapshot-favorite-pill";
  pill.title = `${name} · ${stormType} · ${formatUtc(snapshot.initializationTime)}`;
  if (interactive) {
    pill.type = "button";
    pill.setAttribute("aria-label", pill.title);
  }
  const text = document.createElement("span");
  text.textContent = name;
  pill.append(calendarStorms.icon(type), text);
  if (!interactive) {
    const typeText = document.createElement("span");
    typeText.className = "sr-only";
    typeText.textContent = ` (${stormType})`;
    pill.append(typeText);
  }
  return pill;
}

function createFavoriteFields(id, optional = false) {
  const root = document.getElementById(id);
  root.append(document.querySelector("#snapshot-favorite-template").content.cloneNode(true));
  const toggle = root.querySelector('input[type="checkbox"]');
  const details = root.querySelector(".favorite-details");
  const name = root.querySelector(".favorite-name input");
  const types = [...root.querySelectorAll('input[type="radio"]')];
  const location = root.querySelector(".favorite-location");
  const highlight = root.querySelector(".favorite-highlight-date");
  const event = root.querySelector(".favorite-event");
  const eventLabel = root.querySelector(".favorite-event-label");
  event.append(...Object.entries(FAVORITE_EVENTS || {}).map(([value, label]) => new Option(label, value)));
  let snapshotDate = null;
  types.forEach((input) => { input.name = `${id}-type`; });
  toggle.parentElement.hidden = !optional;
  function update() { details.hidden = details.disabled = optional && !toggle.checked; }
  function updateEvent() {
    const custom = event.value === "other";
    eventLabel.parentElement.hidden = eventLabel.disabled = !custom;
    highlight.required = Boolean(event.value);
  }
  function setSnapshotDate(date) {
    if (date === snapshotDate) return;
    snapshotDate = date;
    const selected = highlight.value;
    const dates = snapshotWindowDates?.(date) || [];
    highlight.replaceChildren(new Option("Choose a day", ""),
      ...dates.map((day) => new Option(SHORT_DAY_FORMAT.format(new Date(day)), day)));
    highlight.disabled = !dates.length;
    if (dates.includes(selected)) highlight.value = selected;
  }
  toggle.addEventListener("change", update);
  event.addEventListener("change", updateEvent);
  name.addEventListener("input", () => name.setCustomValidity(""));
  eventLabel.addEventListener("input", () => eventLabel.setCustomValidity(""));
  update();
  return {
    setSnapshotDate,
    focus: () => name.focus(),
    read() {
      if (details.disabled) return null;
      const value = name.value.trim();
      const place = location.value.trim();
      const custom = eventLabel.disabled ? "" : eventLabel.value.trim();
      name.setCustomValidity(value ? "" : "Enter a storm name.");
      eventLabel.setCustomValidity(eventLabel.disabled || custom ? "" : "Enter a custom event.");
      if (!name.reportValidity() || !types[0].reportValidity() || !highlight.reportValidity() || !eventLabel.reportValidity()) return undefined;
      return {
        name: value,
        type: types.find((input) => input.checked).value,
        ...(place && { location: place }),
        ...(highlight.value && { highlightDate: highlight.value }),
        ...(event.value && { event: event.value }),
        ...(custom && { eventLabel: custom }),
      };
    },
    reset(favorite, date = null) {
      setSnapshotDate(date);
      toggle.checked = Boolean(favorite);
      name.value = favorite?.name || "";
      name.setCustomValidity("");
      types.forEach((input) => { input.checked = favorite?.type === input.value; });
      location.value = favorite?.location || "";
      highlight.value = favorite?.highlightDate || "";
      event.value = favorite?.event || "";
      eventLabel.value = favorite?.eventLabel || "";
      eventLabel.setCustomValidity("");
      updateEvent();
      update();
    },
  };
}

function closeSnapshotOptions(restoreFocus = false) {
  if (!openSnapshotOptions) return;
  const { button } = openSnapshotOptions;
  openSnapshotOptions = null;
  elements.snapshotOptions.hidden = true;
  button.setAttribute("aria-expanded", "false");
  if (restoreFocus) button.focus({ preventScroll: true });
}

function toggleSnapshotOptions(node, snapshot, button) {
  if (openSnapshotOptions?.button === button) {
    closeSnapshotOptions(true);
    return;
  }
  closeSnapshotOptions();
  openSnapshotOptions = { node, snapshot, button };
  elements.snapshotFavoriteAction.textContent = snapshot.favorite ? "Edit favorite" : "Mark as favorite";
  elements.removeSnapshotFavorite.hidden = !snapshot.favorite;
  positionRowOptions(elements.snapshotOptions, button);
  elements.snapshotFavoriteAction.focus({ preventScroll: true });
}

async function changeSnapshotFavorite({ node, snapshot }, favorite) {
  const endpoint = `${snapshotEndpoint(node.id)}/${encodeURIComponent(snapshot.id)}/favorite`;
  await api(endpoint, favorite ? { method: "PUT", body: JSON.stringify({ favorite }) } : { method: "DELETE", body: "{}" });
  calendarRefreshAt = 0;
  if (elements.dataNode.value === node.id) {
    setMessage(elements.dataMessage, favorite ? "Favorite saved." : "Favorite removed.");
    await loadData({ background: true });
  }
}

function displayDownloadCards() {
  renderDownloadCards(snapshotDownloads.map(item => stoppingDownloads.has(item.key) ? { ...item, stopping: true } : item));
}

async function startSnapshotDownload(date) {
  if (!date || submittingDownload || !isDownloadCalendar() || downloadDateAction(date).kind !== "download") return;
  const favorite = downloadFavoriteFields.read();
  if (favorite === undefined) return;
  submittingDownload = true;
  downloadCalendarError = "";
  elements.startDownload.disabled = true;
  renderDatePreview();
  try {
    const { download } = await api("/api/admin/snapshot-downloads", { method: "POST", body: JSON.stringify({ date, ...(favorite && { favorite }) }) });
    if (!snapshotDownloads.some(item => item.key === download.key)) snapshotDownloads.push(download);
    displayDownloadCards();
    if (isDownloadCalendar() && elements.executionDialog.open) elements.executionDialog.close();
    refresh();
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

async function stopSnapshotDownload(snapshot) {
  if (stoppingDownloads.has(snapshot.key)) return;
  const label = formatUtc(snapshot.initializationTime);
  if (snapshot.stage !== "error" && !window.confirm(`Stop tracking the ${label} snapshot download? Any request already submitted to CDS may continue.`)) return;
  stoppingDownloads.add(snapshot.key);
  displayDownloadCards();
  let message;
  try {
    await api(`/api/admin/snapshot-downloads/${encodeURIComponent(snapshot.key)}`, { method: "DELETE", body: "{}" });
    snapshotDownloads = snapshotDownloads.filter(item => item.key !== snapshot.key);
  } catch (error) {
    message = error.message;
  } finally {
    stoppingDownloads.delete(snapshot.key);
    displayDownloadCards();
    refresh();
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
    options.className = "quiet-button row-options-button";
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
  elements.historyPinAction.textContent = run.historyPin ? "Unpin" : "Pin";
  elements.deleteHistoryEntry.hidden = !["complete", "failed", "canceled"].includes(run.status);
  openHistoryOptions = { run, button };
  positionRowOptions(elements.historyOptions, button);
  elements.historyPinAction.focus({ preventScroll: true });
}

function positionRowOptions(panel, button) {
  const bounds = button.getBoundingClientRect();
  panel.hidden = false;
  const left = Math.max(8, Math.min(bounds.right - panel.offsetWidth, window.innerWidth - panel.offsetWidth - 8));
  const below = bounds.bottom + 6;
  const top = below + panel.offsetHeight <= window.innerHeight - 8 ? below : Math.max(8, bounds.top - panel.offsetHeight - 6);
  panel.style.left = `${left}px`;
  panel.style.top = `${top}px`;
  button.setAttribute("aria-expanded", "true");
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
    ["processSetup", "Set up process and CPU/GPU"],
    ["inputLoad", "Load input weather snapshot"],
    ["targetPreparation", (run) => Number.isFinite(run.steps)
      ? `Set forecast duration (in ${run.steps} six hour steps)` : "Set forecast duration (in six hour steps)"],
    ["checkpointLoad", "Load model weights and statistics"],
    ["inputExtraction", "Prepare model inputs and forecast-time data"],
  ] },
  { label: "Compile for this hardware", steps: [["jaxCompilation"]] },
  { label: "Run the forecast model", steps: [["modelRollout"]] },
  { label: "Save and end job", steps: [
    ["deviceToHost", "Transfer inferred forecast from GPU to Host"],
    ["netcdfWrite", "Save inferred forecast"],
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
      term.textContent = typeof stepLabel === "function" ? stepLabel(run) : stepLabel;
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
        ...(selectedSnapshotId && { requestedSnapshotId: selectedSnapshotId }),
        steps: Number(elements.forecastSteps.value),
        computeConfig: elements.computeDevice.value,
        name: elements.runName.value,
        ...(elements.scheduleEnabled.checked ? { schedule: {
          totalRuns: Number(elements.scheduleRuns.value), frequency: Number(elements.scheduleFrequency.value), period: elements.schedulePeriod.value,
        } } : {}),
      }),
    });
    elements.scheduleEnabled.checked = false;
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

elements.stopSchedule.addEventListener("click", async () => {
  elements.stopSchedule.disabled = true;
  setMessage(elements.scheduleMessage, "Stopping schedule…");
  try {
    const result = await api("/api/admin/schedule", { method: "PUT", body: JSON.stringify({ enabled: false }) });
    latestState.schedule = result.schedule;
    render(latestState);
    setMessage(elements.scheduleMessage, "Schedule stopped.");
  } catch (error) {
    setMessage(elements.scheduleMessage, error.message, true);
  } finally {
    elements.stopSchedule.disabled = false;
  }
});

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
const dashboardTabList = elements.liveTab.parentElement;

function updateDashboardTabIndicator() {
  const selected = dashboardTabList.querySelector('[aria-selected="true"]');
  const bounds = selected?.getBoundingClientRect();
  if (!bounds?.width) return;
  const left = bounds.left - dashboardTabList.getBoundingClientRect().left - dashboardTabList.clientLeft;
  dashboardTabList.style.setProperty("--tab-indicator-left", `${left}px`);
  dashboardTabList.style.setProperty("--tab-indicator-width", `${bounds.width}px`);
  dashboardTabList.toggleAttribute("data-tab-indicator", true);
}

function selectDashboardTab(tab, focus = false) {
  const wasSettings = !elements.settingsView.hidden;
  for (const [button, view] of dashboardTabs) {
    const selected = button === tab;
    button.setAttribute("aria-selected", String(selected));
    button.tabIndex = selected ? 0 : -1;
    view.hidden = !selected;
  }
  updateDashboardTabIndicator();
  const showData = tab === elements.dataTab;
  const showSettings = tab === elements.settingsTab;
  elements.snapshotDownloadControls.hidden = !showData;
  if (showSettings && !wasSettings) selectSettingsPage("home");
  softwarePanel.setVisible(showSettings && activeSettingsPage === "software");
  const url = new URL(location.href);
  if (showSettings) url.searchParams.set("view", "settings");
  else if (url.searchParams.get("view") === "settings") url.searchParams.delete("view");
  if (url.href !== location.href) history.replaceState(history.state, "", url);
  if (showData) loadData();
  if (focus) tab.focus();
}
const dashboardTabObserver = new ResizeObserver(updateDashboardTabIndicator);
dashboardTabObserver.observe(dashboardTabList, { box: "border-box" });
for (const [tab] of dashboardTabs) {
  dashboardTabObserver.observe(tab, { box: "border-box" });
  tab.addEventListener("click", () => selectDashboardTab(tab));
  tab.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const visible = dashboardTabs.filter(([button]) => !button.hidden);
    const index = visible.findIndex(([button]) => button === tab);
    const last = visible.length - 1;
    const next = event.key === "Home" ? 0 : event.key === "End" ? last
      : (index + (event.key === "ArrowRight" ? 1 : last)) % visible.length;
    selectDashboardTab(visible[next][0], true);
  });
}
document.querySelectorAll("[data-settings-page]").forEach((button) => {
  button.addEventListener("click", () => selectSettingsPage(button.dataset.settingsPage));
});
elements.refreshClusterSync.addEventListener("click", refresh);
elements.refreshServiceStatus.addEventListener("click", refreshServiceStatus);
elements.dataNode.addEventListener("change", loadData);
elements.dataRefresh.addEventListener("click", loadData);
elements.snapshotFavoriteAction.addEventListener("click", () => {
  if (!openSnapshotOptions) return;
  favoriteTarget = openSnapshotOptions;
  closeSnapshotOptions(true);
  const { snapshot } = favoriteTarget;
  favoriteFields.reset(snapshot.favorite, snapshot.initializationTime.slice(0, 10));
  elements.snapshotFavoriteTitle.textContent = snapshot.favorite ? "Edit favorite" : "Mark as favorite";
  elements.snapshotFavoriteTime.textContent = formatUtc(snapshot.initializationTime);
  elements.snapshotFavoriteMessage.textContent = "";
  elements.snapshotFavoriteDialog.showModal();
  favoriteFields.focus();
});
elements.removeSnapshotFavorite.addEventListener("click", async () => {
  if (!openSnapshotOptions) return;
  const target = openSnapshotOptions;
  closeSnapshotOptions(true);
  target.button.disabled = true;
  try {
    await changeSnapshotFavorite(target, null);
  } catch (error) {
    setMessage(elements.dataMessage, error.message, true);
  } finally {
    target.button.disabled = false;
  }
});
elements.snapshotFavoriteForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!favoriteTarget || elements.saveSnapshotFavorite.disabled) return;
  const favorite = favoriteFields.read();
  if (!favorite) return;
  elements.saveSnapshotFavorite.disabled = elements.cancelSnapshotFavorite.disabled = true;
  elements.snapshotFavoriteMessage.textContent = "";
  try {
    await changeSnapshotFavorite(favoriteTarget, favorite);
    elements.snapshotFavoriteDialog.close();
  } catch (error) {
    elements.snapshotFavoriteMessage.textContent = error.message;
  } finally {
    elements.saveSnapshotFavorite.disabled = elements.cancelSnapshotFavorite.disabled = false;
  }
});
elements.cancelSnapshotFavorite.addEventListener("click", () => elements.snapshotFavoriteDialog.close());
elements.snapshotFavoriteDialog.addEventListener("cancel", (event) => {
  if (elements.saveSnapshotFavorite.disabled) event.preventDefault();
});
elements.snapshotFavoriteDialog.addEventListener("close", () => {
  const action = favoriteTarget?.button.dataset.snapshotAction;
  favoriteTarget = null;
  if (action) elements.dataRows.querySelector(`[data-snapshot-action="${action}"]`)?.focus({ preventScroll: true });
});
elements.deleteHistoryEntry.addEventListener("click", deleteHistoryEntry);
elements.historyPinAction.addEventListener("click", changeHistoryPin);
function dismissRowOptionsOutside(event) {
  if (openHistoryOptions && event.target !== openHistoryOptions.button && !elements.historyOptions.contains(event.target)) {
    closeHistoryOptions();
  }
  if (openSnapshotOptions && event.target !== openSnapshotOptions.button && !elements.snapshotOptions.contains(event.target)) {
    closeSnapshotOptions();
  }
}
document.addEventListener("pointerdown", dismissRowOptionsOutside);
document.addEventListener("focusin", dismissRowOptionsOutside);
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || (!openHistoryOptions && !openSnapshotOptions)) return;
  event.preventDefault();
  closeHistoryOptions(true);
  closeSnapshotOptions(true);
});
function closeRowOptions() {
  closeHistoryOptions();
  closeSnapshotOptions();
}
document.addEventListener("scroll", closeRowOptions, { capture: true, passive: true });
window.addEventListener("resize", closeRowOptions);
elements.historyPrevious.addEventListener("click", () => {
  if (historyPage > 0 && latestState) { historyPage--; renderHistory(latestState.runs); }
});
elements.historyNext.addEventListener("click", () => {
  if (latestState && (historyPage + 1) * historyPageSize < latestState.runs.length) { historyPage++; renderHistory(latestState.runs); }
});

function openDatePicker(mode, uploadDate = null, favorite = null) {
  setMessage(elements.runMessage, "");
  if (mode === "execution") {
    elements.forecastSteps.value = "40";
    setScheduleExpanded(false);
  }
  elements.executionDialog.dataset.mode = mode;
  elements.executionDialogTitle.textContent = mode === "download" ? "Download Snapshot" : mode === "upload" ? "Upload Snapshot" : "New Execution";
  document.querySelector("#upload-form").hidden = mode !== "upload";
  if (mode === "upload") window.snapshotUpload.reset(favorite, uploadDate);
  if (mode === "download") downloadFavoriteFields.reset();
  downloadCalendarError = "";
  const now = new Date(latestState?.serverTime || Date.now());
  selectedDate = mode === "upload" ? uploadDate : null;
  selectedSnapshotId = null;
  const calendarStart = selectedDate ? new Date(`${selectedDate}T00:00:00Z`) : now;
  calendarMonth = calendarMonthFor(calendarStart.getUTCFullYear(), calendarStart.getUTCMonth());
  calendarView = "day";
  calendarAnimation?.cancel();
  elements.executionDialog.showModal();
  refreshCalendar(true);
}
elements.newExecution.addEventListener("click", () => openDatePicker("execution"));
elements.startDownload.addEventListener("click", () => openDatePicker("download"));
elements.startUpload.addEventListener("click", () => openDatePicker("upload"));
window.snapshotUpload.setFavoriteFields(uploadFavoriteFields);
window.snapshotUpload.setRetryHandler((date, favorite) => openDatePicker("upload", date, favorite));
elements.confirmDownload.addEventListener("click", () => startSnapshotDownload(selectedDate));
elements.dateHeading.addEventListener("click", expandCalendarView);
elements.datePrevious.addEventListener("click", () => changeCalendarPeriod(-1));
elements.dateNext.addEventListener("click", () => changeCalendarPeriod(1));
elements.forecastSteps.addEventListener("change", renderDatePreview);
elements.toggleSchedule.addEventListener("click", () => setScheduleExpanded(elements.executionSchedule.inert));
elements.scheduleEnabled.addEventListener("change", renderSchedulePolicy);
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
