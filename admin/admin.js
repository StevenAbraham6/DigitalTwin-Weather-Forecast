const elements = {
  setup: document.querySelector("#node-setup"),
  dashboard: document.querySelector("#admin-dashboard"),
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
  newExecution: document.querySelector("#new-execution"),
  closeExecutionDialog: document.querySelector("#close-execution-dialog"),
  executionNode: document.querySelector("#execution-node"),
  loadError: document.querySelector("#admin-load-error"),
  runNow: document.querySelector("#run-now"),
  queueRun: document.querySelector("#queue-run"),
  runName: document.querySelector("#run-name"),
  runMode: document.querySelector("#run-mode"),
  computeDevice: document.querySelector("#compute-device"),
  forecastSteps: document.querySelector("#forecast-steps"),
  reusableData: document.querySelector("#reusable-data"),
  runMessage: document.querySelector("#run-message"),
  executionStatus: document.querySelector("#execution-status"),
  scheduleEnabled: document.querySelector("#schedule-enabled"),
  runsPerPeriod: document.querySelector("#runs-per-period"),
  schedulePeriod: document.querySelector("#schedule-period"),
  saveSchedule: document.querySelector("#save-schedule"),
  scheduleMessage: document.querySelector("#schedule-message"),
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
  history: document.querySelector("#run-history"),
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
let scheduleHydrated = false;
let submittingExecution = false;
const historyPageSize = 10;
let historyPage = 0;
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
  gpu_rtx_pro_4500: "GPU NVIDIA RTX PRO 4500 Blackwell Server Edition",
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
    elements.dashboard.hidden = false;
    syncRunClocks(state);
    render(latestState);
    scheduleNextPoll(latestState.pipeline.active ? 2500 : 10000);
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
  const signature = available.map((node) => `${node.id}:${node.name}:${node.connected}:${node.active}:${node.config.join(",")}`).join("|");
  if (signature === nodeOptionsSignature) return;
  const previous = elements.executionNode.value || schedule.nodeId;
  elements.executionNode.replaceChildren(...available.map((node) => {
    const option = document.createElement("option");
    option.value = node.id;
    option.textContent = `${node.name}${node.self ? " (this node)" : ""}${node.active ? " · busy" : " · available"}`;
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
  elements.runMode.querySelector('option[value="inference"]').disabled = !selectedNode?.reusableBaseData;
  if (selectedNode?.reusableBaseData) {
    elements.reusableData.textContent = `Reusable base data on ${selectedNode.name}: ERA5T ${formatDate(selectedNode.reusableBaseData.initializationTime)}`;
    elements.reusableData.classList.add("available");
  } else {
    elements.reusableData.textContent = "No reusable base data yet. Run the full pipeline first.";
    elements.reusableData.classList.remove("available");
  }
  elements.runName.disabled = selectedActive;
  elements.runMode.disabled = selectedActive;
  elements.computeDevice.disabled = selectedActive;
  elements.forecastSteps.disabled = selectedActive;
  if (!scheduleHydrated) {
    elements.scheduleEnabled.checked = schedule.enabled;
    elements.runName.value = schedule.namePrefix;
    elements.runMode.value = schedule.mode;
    elements.forecastSteps.value = String(schedule.steps);
    elements.runsPerPeriod.value = schedule.runsPerPeriod;
    elements.schedulePeriod.value = schedule.period;
    if (schedule.nodeId && [...elements.executionNode.options].some((option) => option.value === schedule.nodeId)) elements.executionNode.value = schedule.nodeId;
    updateComputeOptions();
    if (schedule.computeConfig && [...elements.computeDevice.options].some((option) => option.value === schedule.computeConfig)) elements.computeDevice.value = schedule.computeConfig;
    updateScheduleLimit();
    scheduleHydrated = true;
  }
  updateRunAvailability();
  chassis.render(state.nodes, activeRuns, elements.executionNode.value);
  renderActive(activeRuns.filter((run) => run.status === "running"));
  if (!elements.history.contains(document.activeElement)) renderHistory(runs);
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
  const pageCount = Math.max(1, Math.ceil(runs.length / historyPageSize));
  historyPage = Math.min(historyPage, pageCount - 1);
  const start = historyPage * historyPageSize;
  const pageRuns = runs.slice(start, start + historyPageSize);
  elements.history.replaceChildren(...pageRuns.map((run) => {
    const row = document.createElement("tr");
    const nameCell = document.createElement("td");
    const nameInput = document.createElement("input");
    nameInput.className = "history-name";
    nameInput.type = "text";
    nameInput.maxLength = 100;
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
    nameCell.append(nameInput);
    row.append(nameCell);
    const computeCell = document.createElement("td");
    computeCell.textContent = computeLabel(run.computeConfig || run.computeDevice);
    row.append(computeCell);
    const nodeCell = document.createElement("td");
    nodeCell.textContent = run.nodeName || "Local node";
    row.append(nodeCell);
    const actions = document.createElement("td");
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
    button.addEventListener("click", () => showRun(run));
    actions.append(button);
    row.append(actions);
    const values = [
      { text: run.status, className: `run-status ${run.status}` },
      { text: formatRunElapsed(run.durationMs) },
      { text: run.mode === "inference" ? "Reused" : formatDuration(run.downloadDurationMs) },
      { text: formatDuration(run.inferenceDurationMs) },
      { text: run.snapshotCount == null ? "—" : run.snapshotCount.toLocaleString() },
      { text: `${capitalize(run.trigger)} · ${run.mode === "inference" ? "Inference only" : "Full pipeline"}` },
      { text: formatDate(run.startedAt || run.queuedAt) },
    ];
    for (const value of values) {
      const cell = document.createElement("td");
      const content = document.createElement(value.className ? "span" : "span");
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
    ["Download & preparation", run.mode === "inference" ? "Reused" : "Not reused"],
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

const chartColors = ["#66f0b6", "#55c8ed", "#f7c66b", "#d790ff", "#ff7e7e"];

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
    { label: "CPU", color: chartColors[0], values: samples.map((sample) => sample.cpu?.utilizationPercent) },
    ...gpuIds.map((id, index) => ({ label: gpuName(id), color: chartColors[index + 1] || chartColors.at(-1), values: samples.map((sample) => sample.gpus?.find((gpu) => gpu.id === id)?.utilizationPercent) })),
  ];
  if (kind === "memory") return [
    {
      label: "System RAM",
      color: chartColors[0],
      values: samples.map((sample) => sample.memory?.utilizationPercent),
      memoryValues: samples.map((sample) => ({ usedBytes: sample.memory?.usedBytes, totalBytes: sample.memory?.totalBytes })),
    },
    ...gpuIds.map((id, index) => ({
      label: `${gpuName(id)} VRAM`,
      color: chartColors[index + 1] || chartColors.at(-1),
      values: samples.map((sample) => sample.gpus?.find((gpu) => gpu.id === id)?.memoryPercent),
      memoryValues: samples.map((sample) => {
        const gpu = sample.gpus?.find((candidate) => candidate.id === id);
        return { usedBytes: gpu?.memoryUsedBytes, totalBytes: gpu?.memoryTotalBytes };
      }),
    })),
  ];
  return [
    { label: "CPU", color: chartColors[0], values: samples.map((sample) => sample.cpu?.temperatureC) },
    ...gpuIds.map((id, index) => ({ label: gpuName(id), color: chartColors[index + 1] || chartColors.at(-1), values: samples.map((sample) => sample.gpus?.find((gpu) => gpu.id === id)?.temperatureC) })),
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

function drawTelemetryChart(canvas, samples, series, { percentScale = false, hoverIndex = null } = {}) {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.max(560, Math.floor(canvas.clientWidth || 900));
  const height = 180;
  canvas.width = Math.floor(width * ratio);
  canvas.height = Math.floor(height * ratio);
  const context = canvas.getContext("2d");
  context.scale(ratio, ratio);
  context.clearRect(0, 0, width, height);
  const bounds = { left: 42, right: 12, top: 9, bottom: 24 };
  const chartWidth = width - bounds.left - bounds.right;
  const chartHeight = height - bounds.top - bounds.bottom;
  const maxTime = Math.max(1, ...samples.map((sample) => sample.elapsedMs));
  const validValues = series.flatMap((item) => item.values).filter(Number.isFinite);
  const minimum = percentScale ? 0 : Math.max(0, Math.floor((Math.min(...validValues, 20) - 10) / 10) * 10);
  const maximum = percentScale ? 100 : Math.max(minimum + 20, Math.ceil((Math.max(...validValues, 80) + 10) / 10) * 10);
  const x = (elapsedMs) => bounds.left + elapsedMs / maxTime * chartWidth;
  const y = (value) => bounds.top + (maximum - value) / (maximum - minimum) * chartHeight;

  const stageColors = { download: "rgba(85,200,237,.035)", preparation: "rgba(247,198,107,.035)", inference: "rgba(102,240,182,.055)", publish: "rgba(215,144,255,.035)" };
  samples.forEach((sample, index) => {
    const next = samples[index + 1];
    context.fillStyle = stageColors[sample.stage] || "transparent";
    context.fillRect(x(sample.elapsedMs), bounds.top, x(next?.elapsedMs ?? maxTime) - x(sample.elapsedMs), chartHeight);
  });
  context.font = "9px system-ui";
  context.textAlign = "left";
  context.fillStyle = "rgba(185,208,200,.58)";
  samples.forEach((sample, index) => {
    if (index && samples[index - 1].stage === sample.stage) return;
    const nextStageIndex = samples.findIndex((candidate, candidateIndex) => candidateIndex > index && candidate.stage !== sample.stage);
    const end = nextStageIndex === -1 ? maxTime : samples[nextStageIndex].elapsedMs;
    if (x(end) - x(sample.elapsedMs) > 48) context.fillText(stageLabels[sample.stage] || capitalize(sample.stage), x(sample.elapsedMs) + 4, bounds.top + 10);
  });
  context.strokeStyle = "rgba(161,211,196,.12)";
  context.fillStyle = "#69817a";
  context.font = "10px system-ui";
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
  for (let index = 0; index <= 4; index += 1) {
    const elapsed = maxTime * index / 4;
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
    context.strokeStyle = "rgba(238,248,244,.5)";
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
      context.font = "10px system-ui";
      const tooltipWidth = Math.max(130, ...[title, ...lines].map((line) => context.measureText(line).width + 28));
      const tooltipHeight = 25 + lines.length * 17;
      const tooltipX = hoverX + tooltipWidth + 12 < width - bounds.right
        ? hoverX + 8
        : hoverX - tooltipWidth - 8;
      const tooltipY = bounds.top + 15;
      context.fillStyle = "rgba(5,13,12,.94)";
      context.strokeStyle = "rgba(161,211,196,.28)";
      context.lineWidth = 1;
      context.fillRect(tooltipX, tooltipY, tooltipWidth, tooltipHeight);
      context.strokeRect(tooltipX, tooltipY, tooltipWidth, tooltipHeight);
      context.fillStyle = "#eef8f4";
      context.textAlign = "left";
      context.font = "600 10px system-ui";
      context.fillText(title, tooltipX + 10, tooltipY + 15);
      context.font = "10px system-ui";
      tooltipValues.forEach((item, index) => {
        const lineY = tooltipY + 32 + index * 17;
        context.fillStyle = item.color;
        context.beginPath();
        context.arc(tooltipX + 11, lineY - 3, 3, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = "#b9d0c8";
        context.fillText(lines[index], tooltipX + 20, lineY);
      });
    }
  }
}

function redrawTelemetryCharts(hoverIndex = null) {
  if (!telemetryChartState) return;
  const { telemetryDocument, utilization, memory, temperature } = telemetryChartState;
  drawTelemetryChart(elements.utilizationChart, telemetryDocument.samples, utilization, { percentScale: true, hoverIndex });
  drawTelemetryChart(elements.memoryChart, telemetryDocument.samples, memory, { percentScale: true, hoverIndex });
  drawTelemetryChart(elements.temperatureChart, telemetryDocument.samples, temperature, { hoverIndex });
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
    const fraction = Math.max(0, Math.min(1, (event.clientX - rectangle.left - 42) / Math.max(1, rectangle.width - 54)));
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
  if (value === "gpu_rtx_pro_4500") return "GPU · NVIDIA RTX PRO 4500 Blackwell Server Edition";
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

async function startRun() {
  const mode = elements.runMode.value;
  const launchedNodeId = elements.executionNode.value;
  if (submittingExecution) return;
  submittingExecution = true;
  updateRunAvailability();
  const label = mode === "inference" ? "inference" : "full pipeline";
  setMessage(elements.runMessage, `Starting ${label} on ${computeLabel(elements.computeDevice.value)}…`);
  try {
    const result = await api("/api/admin/runs", {
      method: "POST",
      body: JSON.stringify({
        nodeId: elements.executionNode.value,
        steps: Number(elements.forecastSteps.value),
        mode,
        computeConfig: elements.computeDevice.value,
        name: elements.runName.value,
      }),
    });
    elements.executionDialog.close();
    setMessage(elements.executionStatus, `${mode === "inference" ? "Inference" : "Full pipeline"} started.`);
    showStartedRun(result);
    await refresh();
    selectNextAvailableNode(launchedNodeId);
  } catch (error) {
    setMessage(elements.runMessage, error.message, true);
    if (latestState) render(latestState);
  } finally {
    submittingExecution = false;
    updateRunAvailability();
  }
}

async function queueRun() {
  const mode = elements.runMode.value;
  const queuedNodeId = elements.executionNode.value;
  if (submittingExecution) return;
  submittingExecution = true;
  updateRunAvailability();
  setMessage(elements.runMessage, "Adding execution to the queue…");
  try {
    await api("/api/admin/runs", {
      method: "POST",
      body: JSON.stringify({
        queueOnly: true,
        nodeId: elements.executionNode.value,
        steps: Number(elements.forecastSteps.value),
        mode,
        computeConfig: elements.computeDevice.value,
        name: elements.runName.value,
      }),
    });
    elements.executionDialog.close();
    setMessage(elements.executionStatus, "Execution queued. Start it from the chassis or History.");
    await refresh();
    selectNextAvailableNode(queuedNodeId);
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

elements.runNow.addEventListener("click", startRun);
elements.queueRun.addEventListener("click", queueRun);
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
      mode: elements.runMode.value,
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
  elements.runsPerPeriod.max = elements.schedulePeriod.value === "day" ? "24" : "168";
}

function updateRunAvailability() {
  if (!latestState) return;
  const node = getSelectedNode();
  const inferenceUnavailable = elements.runMode.value === "inference" && !node?.reusableBaseData;
  const connectedNodes = latestState.nodes.filter((candidate) => candidate.self || candidate.connected);
  const freeNodes = connectedNodes.filter((candidate) => !candidate.active && candidate.pipelineReady);
  elements.runNow.disabled = submittingExecution || !node || node.active || !node.pipelineReady || inferenceUnavailable;
  elements.queueRun.disabled = elements.runNow.disabled;
  elements.runNow.title = inferenceUnavailable
    ? "Run the full pipeline first to download base data."
    : node?.active && freeNodes.length
      ? "Choose an available node to start another execution."
      : freeNodes.length === 0
        ? `All ${connectedNodes.length} connected nodes are running pipelines.`
        : "Start one execution using the shared settings.";
  elements.queueRun.title = elements.runNow.disabled
    ? elements.runNow.title
    : "Reserve this node and add the execution to history without starting it.";
}

function selectDashboardTab(tab, focus = false) {
  const isLive = tab === elements.liveTab;
  for (const [button, selected] of [[elements.liveTab, isLive], [elements.historyTab, !isLive]]) {
    button.setAttribute("aria-selected", String(selected));
    button.tabIndex = selected ? 0 : -1;
  }
  elements.liveView.hidden = !isLive;
  elements.historyView.hidden = isLive;
  if (focus) tab.focus();
}
for (const tab of [elements.liveTab, elements.historyTab]) {
  tab.addEventListener("click", () => selectDashboardTab(tab));
  tab.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? elements.liveTab : event.key === "End" ? elements.historyTab : tab === elements.liveTab ? elements.historyTab : elements.liveTab;
    selectDashboardTab(next, true);
  });
}
elements.historyPrevious.addEventListener("click", () => {
  if (historyPage > 0 && latestState) { historyPage--; renderHistory(latestState.runs); }
});
elements.historyNext.addEventListener("click", () => {
  if (latestState && (historyPage + 1) * historyPageSize < latestState.runs.length) { historyPage++; renderHistory(latestState.runs); }
});

elements.newExecution.addEventListener("click", () => {
  setMessage(elements.runMessage, "");
  elements.executionDialog.showModal();
});
elements.closeExecutionDialog.addEventListener("click", () => elements.executionDialog.close());
elements.executionDialog.addEventListener("click", (event) => {
  const bounds = elements.executionDialog.getBoundingClientRect();
  if (event.target === elements.executionDialog && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) {
    elements.executionDialog.close();
  }
});
elements.runMode.addEventListener("change", updateRunAvailability);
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

refresh();
