const CHASSIS_COMPLETION_MS = 60_000;

function slotLabel(slots) {
  return slots.map((slot) => slot.number).join("–");
}

function slotOptions(model, selectedSlot) {
  const options = [new Option("Choose a slot", "")];
  const placements = chassisLayout.slots
    .map(({ number }) => chassisLayout.occupiedSlots(model, number))
    .filter((slots) => slots.length);
  for (const slots of placements) {
    const lower = slots[0];
    let description = lower.position;
    if (slots.length === 2) {
      description = lower.side === "left" ? "Left pair" : lower.row === 3 ? "Lower right pair" : "Upper right pair";
    }
    options.push(new Option(`${slots.length === 2 ? "Slots" : "Slot"} ${slotLabel(slots)} · ${description}`, lower.number));
  }
  options[0].disabled = true;
  return { options, value: placements.some(([slot]) => slot.number === selectedSlot) ? String(selectedSlot) : "" };
}

function chassisElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function chassisMetrics(metrics) {
  const list = chassisElement("dl", "chassis-metrics");
  for (const [label, value, percent] of metrics) {
    const reading = chassisElement("div");
    const result = chassisElement("dd", "", value);
    if (Number.isFinite(percent)) {
      const rounded = Math.round(percent);
      result.dataset.utilization = rounded >= 80 ? "high" : rounded >= 50 ? "medium" : "low";
    }
    reading.append(chassisElement("dt", "", label), result);
    list.append(reading);
  }
  return list;
}

function chassisSummary({ cpu, memory, gpus = [] }) {
  const readings = [
    ["CPU", formatPercent(cpu?.utilizationPercent), cpu?.utilizationPercent],
    ["RAM", formatPercent(memory?.utilizationPercent), memory?.utilizationPercent],
  ];
  const gpu = gpus[0];
  if (gpu) {
    readings.push(["GPU", formatPercent(gpu.utilizationPercent), gpu.utilizationPercent], ["VRAM", formatPercent(gpu.memoryPercent), gpu.memoryPercent]);
  } else if (Number.isFinite(cpu?.temperatureC)) {
    readings.push(["CPU temp", formatTemperature(cpu.temperatureC)]);
  }
  return chassisMetrics(readings);
}

function telemetryUnavailable(node) {
  if (node.connected) return "Waiting for hardware telemetry.";
  return node.lastSeen ? `Last heartbeat ${formatDate(node.lastSeen)}` : "No recent heartbeat.";
}

function chassisDetails(node, { run, telemetry, status, slot }) {
  const content = document.createDocumentFragment();
  const header = chassisElement("div", "chassis-details-header");
  header.append(chassisElement("strong", "", node.name), chassisElement("span", "chassis-details-status", status));
  const subtitle = chassisElement("div", "chassis-details-subtitle");
  subtitle.append(chassisElement("span", "", node.serverModel), chassisElement("span", "", `Slot ${slot}`));
  content.append(header, subtitle);

  const hardware = [telemetry?.cpu?.model?.replace(/\(r\)/gi, ""), ...(node.configLabels || [])].filter(Boolean);
  if (hardware.length) content.append(chassisElement("p", "chassis-details-hardware", shortenGpuNames(hardware.join(" · "))));

  if (run?.name) {
    const job = chassisElement("div", "chassis-details-job");
    job.append(chassisElement("span", "", "Run"), chassisElement("strong", "", run.name));
    content.append(job);
  }

  if (!telemetry) {
    content.append(chassisElement("p", "chassis-telemetry-unavailable", telemetryUnavailable(node)));
    return content;
  }

  const { cpu, memory, gpus = [] } = telemetry;
  const system = [
    ["CPU usage", formatPercent(cpu?.utilizationPercent), cpu?.utilizationPercent],
    ["System memory", `${formatBytes(memory?.usedBytes)} / ${formatBytes(memory?.totalBytes)}`],
  ];
  if (Number.isFinite(cpu?.temperatureC)) system.push(["CPU temperature", formatTemperature(cpu.temperatureC)]);
  content.append(chassisMetrics(system));

  for (const [index, gpu] of gpus.entries()) {
    const group = chassisElement("div", "chassis-details-gpu");
    const readings = [
      ["GPU usage", formatPercent(gpu.utilizationPercent), gpu.utilizationPercent],
      ["GPU VRAM", `${formatBytes(gpu.memoryUsedBytes)} / ${formatBytes(gpu.memoryTotalBytes)}`],
    ];
    if (Number.isFinite(gpu.temperatureC)) readings.push(["GPU temperature", formatTemperature(gpu.temperatureC)]);
    if (Number.isFinite(gpu.powerWatts)) readings.push(["GPU power", `${Math.round(gpu.powerWatts)} W`]);
    group.append(chassisElement("strong", "", shortenGpuNames(gpu.name || `GPU ${index + 1}`)), chassisMetrics(readings));
    content.append(group);
  }
  if (telemetry.sampledAt) {
    content.append(chassisElement("p", "chassis-details-sampled", `Sampled ${new Date(telemetry.sampledAt).toLocaleTimeString()}`));
  }
  return content;
}

class ChassisView {
  constructor(root, { selectNode, startRun, stopRun, pending }) {
    this.slots = root.querySelector(".chassis-slots");
    this.callouts = {
      left: root.querySelector(".chassis-callouts.left"),
      right: root.querySelector(".chassis-callouts.right"),
    };
    this.selectNode = selectNode;
    this.startRun = startRun;
    this.stopRun = stopRun;
    this.pending = pending;
    this.bays = new Map();
  }

  render(nodes, activeRuns, selectedNodeId, runs, serverTime) {
    const placements = new Map();
    for (const node of nodes) {
      const slots = chassisLayout.occupiedSlots(node.serverModel, node.slot);
      if (!slots.length || slots.some(({ number }) => placements.has(number))) continue;
      for (const { number } of slots) placements.set(number, { node, slots });
    }

    const localNodeId = nodes.find((node) => node.self)?.id;
    const latestByNode = new Map();
    for (const run of runs) {
      const nodeId = run.nodeId || localNodeId;
      const startedAt = Date.parse(run.startedAt);
      if (Number.isFinite(startedAt) && startedAt > (latestByNode.get(nodeId)?.startedAt ?? -Infinity)) {
        latestByNode.set(nodeId, { run, startedAt });
      }
    }
    const serverNow = Date.parse(serverTime);
    const retained = new Set();
    for (const slot of [...chassisLayout.slots].reverse()) {
      const placement = placements.get(slot.number);
      if (placement && placement.slots[0] !== slot) continue;
      const node = placement?.node;
      const slots = placement?.slots || [slot];
      const key = JSON.stringify([node?.id, ...slots.map(({ number }) => number)]);
      let bay = this.bays.get(key);
      if (!bay) {
        bay = this.createBay(node, slots);
        this.bays.set(key, bay);
        this.slots.append(bay.face);
        if (bay.callout) this.callouts[slot.side].append(bay.callout);
      }
      retained.add(key);
      if (node) {
        const run = activeRuns.find((run) => run.id === node.activeRunId)
          || activeRuns.find((run) => run.nodeId === node.id || (!run.nodeId && node.self));
        const latest = latestByNode.get(node.id)?.run;
        const completion = run?.status !== "running" && latest?.status === "complete" ? latest : null;
        this.updateBay(bay, node, run, node.id === selectedNodeId, completion, serverNow);
      }
    }
    for (const [key, bay] of this.bays) {
      if (retained.has(key)) continue;
      clearTimeout(bay.completion?.timer);
      bay.face.remove();
      bay.callout?.remove();
      this.bays.delete(key);
    }
  }

  updateElapsedTimers(reading) {
    for (const bay of this.bays.values()) {
      if (!bay.runningId) continue;
      const { text, stale } = reading(bay.runningId);
      if (bay.elapsedValue.textContent !== text) bay.elapsedValue.textContent = text;
      bay.elapsed.toggleAttribute("data-stale", stale);
      const description = stale ? "Stale elapsed run time " : "Elapsed run time ";
      if (bay.elapsedDescription.textContent !== description) bay.elapsedDescription.textContent = description;
    }
  }

  updateBayCompletion(bay, run, serverNow) {
    if (bay.completion?.id === run?.id) return;
    clearTimeout(bay.completion?.timer);
    bay.completion?.check?.remove();
    bay.completion = null;
    if (!run) return;

    const remaining = Date.parse(run.endedAt) - serverNow + CHASSIS_COMPLETION_MS;
    if (!(remaining > 0) || !Number.isFinite(run.durationMs) || run.durationMs < 0) return;
    const check = chassisElement("span", "chassis-completion-check", "✓");
    check.setAttribute("aria-hidden", "true");
    bay.elapsed.append(check);
    const timer = setTimeout(() => {
      check.remove();
      // Keep the run ID so a later render cannot restart the display.
      bay.completion = { id: run.id };
      this.updateBayElapsed(bay);
    }, Math.min(remaining, CHASSIS_COMPLETION_MS));
    bay.completion = { id: run.id, durationMs: run.durationMs, check, timer };
  }

  updateBayElapsed(bay) {
    const { select, details, elapsed, elapsedValue, elapsedDescription, completion, queued, runningId } = bay;
    const completed = Boolean(completion?.check);
    elapsed.hidden = !completed && !queued && !runningId;
    if (completed || elapsed.hidden) elapsed.removeAttribute("role");
    else elapsed.setAttribute("role", "timer");
    if (!runningId) {
      elapsedValue.textContent = completed ? formatRunElapsed(completion.durationMs) : queued ? "0s" : "";
      elapsedDescription.textContent = completed ? "Completed in " : "Elapsed run time ";
      elapsed.removeAttribute("data-stale");
    }
    select.setAttribute("aria-describedby", elapsed.hidden ? details.id : `${details.id} ${elapsed.id}`);
  }

  createBay(node, slots) {
    const lower = slots[0];
    const isDouble = slots.length === 2;
    const row = slots.at(-1).row;
    const column = lower.side === "left" ? 1 : 2;
    const label = slotLabel(slots);
    const face = chassisElement("div", `chassis-bay ${lower.side} ${node ? "occupied" : "blank"}`);
    face.classList.toggle("double-height", isDouble);
    face.style.setProperty("--slot-row", row);
    face.style.setProperty("--slot-column", column);
    face.style.setProperty("--slot-height", slots.length);
    face.dataset.bottom = String(row === 3);
    const number = chassisElement("span", "chassis-slot-number", label);
    number.setAttribute("aria-hidden", "true");
    face.append(number);
    if (!node) {
      face.setAttribute("role", "img");
      face.setAttribute("aria-label", `Slot ${label} is empty`);
      return { face };
    }

    const image = chassisElement("img");
    image.alt = "";
    image.src = `/admin/hardware/${isDouble ? "xe150c" : "xe130c"}.webp`;
    face.prepend(image);

    const select = chassisElement("button", "chassis-node-select");
    select.type = "button";
    select.addEventListener("click", () => this.selectNode(node.id));
    const caption = chassisElement("span", "chassis-node-label");
    const inlineNumber = chassisElement("span", "chassis-inline-number", label);
    inlineNumber.setAttribute("aria-hidden", "true");
    const name = chassisElement("strong");
    const stateLabel = chassisElement("span", "chassis-node-state");
    const elapsed = chassisElement("span", "chassis-node-elapsed");
    elapsed.id = `chassis-elapsed-${lower.number}`;
    const elapsedDescription = chassisElement("span", "sr-only", "Elapsed run time ");
    const elapsedValue = chassisElement("span");
    elapsed.append(elapsedDescription, elapsedValue);
    caption.append(inlineNumber, name, stateLabel);
    select.append(caption, elapsed);

    const action = chassisElement("button", "chassis-action");
    action.type = "button";
    const details = chassisElement("div", "chassis-details");
    details.id = `chassis-details-${lower.number}`;
    details.setAttribute("role", "tooltip");
    const sync = chassisElement("span", "chassis-sync");
    sync.hidden = true;
    const syncIcon = chassisElement("span", "chassis-sync-icon", "i");
    syncIcon.tabIndex = 0;
    syncIcon.setAttribute("role", "img");
    syncIcon.setAttribute("aria-label", "ERA5T file sync");
    const syncTip = chassisElement("span", "chassis-sync-tooltip");
    syncTip.id = `chassis-sync-${lower.number}`;
    syncTip.setAttribute("role", "tooltip");
    syncIcon.setAttribute("aria-describedby", syncTip.id);
    sync.append(syncIcon, syncTip);
    face.append(select, action, details, sync);

    const callout = chassisElement("div", "chassis-callout");
    callout.style.setProperty("--slot-row", row);
    callout.style.setProperty("--slot-height", slots.length);
    return { face, callout, select, name, stateLabel, elapsed, elapsedValue, elapsedDescription, details, action, label, sync, syncIcon, syncTip };
  }

  updateBay(bay, node, run, selected, completion, serverNow) {
    const { face, callout, select, name, stateLabel, details, action, label, sync, syncIcon, syncTip } = bay;
    const mismatch = node.versionMismatch;
    const connected = node.connected && !mismatch;
    const state = mismatch ? "mismatch" : run?.status || (node.active ? "running" : !connected ? "offline" : node.snapshotReady === false ? "syncing" : "idle");
    const queued = run?.status === "queued";
    const running = run?.status === "running";
    const stopping = Boolean(run?.cancelRequestedAt);
    const pending = Boolean(run && this.pending(run.id));
    const status = mismatch ? "Version mismatch" : stopping ? "Stopping" : capitalize(state);
    const connection = connected || state === "offline" || mismatch ? "" : " · Offline";
    face.dataset.state = state;
    name.textContent = node.name;
    stateLabel.textContent = status + connection;
    select.setAttribute("aria-pressed", String(selected));
    select.setAttribute("aria-label", `${node.name}, slot ${label}, ${status}${connection}${connected ? ". Select for execution." : ""}`);
    select.setAttribute("aria-disabled", String(!connected));
    sync.hidden = !mismatch && (!connected || !node.snapshotSync?.rawPending);
    syncIcon.setAttribute("aria-label", mismatch ? "Software version mismatch" : "ERA5T file sync");
    if (!sync.hidden) syncTip.textContent = mismatch ? window.softwareMismatchDetails(mismatch)
      : `Syncing raw ERA5T files. ${node.snapshotSync.complete} of ${node.snapshotSync.total} snapshots fully synced.`;

    bay.runningId = running ? run.id : null;
    bay.queued = queued;
    this.updateBayCompletion(bay, completion, serverNow);
    this.updateBayElapsed(bay);

    action.hidden = !run;
    if (run) {
      const text = `${queued ? "Start" : "Stop"} ${run.name || "pipeline run"} on ${node.name}`;
      action.dataset.action = queued ? "start" : "stop";
      action.textContent = queued ? "▶" : "■";
      action.setAttribute("aria-label", text);
      action.title = mismatch ? `${node.name} is running a different version` : connected ? text : `${node.name} is offline`;
      action.disabled = !connected || pending || stopping || (queued && (run.snapshotReady ?? node.snapshotReady) === false);
      action.onclick = () => (queued ? this.startRun : this.stopRun)(run, action);
    }

    const telemetry = node.connected ? node.telemetry : null;
    details.replaceChildren(chassisDetails(node, { run, telemetry, status: status + connection, slot: label }));

    callout.hidden = state !== "running";
    if (!callout.hidden) {
      const title = chassisElement("div", "chassis-callout-title");
      title.append(chassisElement("strong", "", node.name), chassisElement("small", "", `Slot ${label}`));
      callout.replaceChildren(title, telemetry ? chassisSummary(telemetry)
        : chassisElement("p", "chassis-telemetry-unavailable", telemetryUnavailable(node)));
    }
  }
}
