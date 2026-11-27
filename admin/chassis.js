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

function chassisMetrics(telemetry, compact) {
  const list = chassisElement("dl", "chassis-metrics");
  const { cpu, memory, gpus = [] } = telemetry;
  const ram = compact
    ? formatPercent(memory?.utilizationPercent)
    : `${formatBytes(memory?.usedBytes)} / ${formatBytes(memory?.totalBytes)}`;
  const metrics = [["CPU", formatPercent(cpu?.utilizationPercent)], ["RAM", ram]];
  if ((!compact || !gpus.length) && Number.isFinite(cpu?.temperatureC)) {
    metrics.push(["CPU temp", formatTemperature(cpu.temperatureC)]);
  }
  for (const [index, gpu] of (compact ? gpus.slice(0, 1) : gpus).entries()) {
    const gpuLabel = !compact && gpus.length > 1 ? `GPU ${index + 1}` : "GPU";
    metrics.push([gpuLabel, formatPercent(gpu.utilizationPercent)]);
    metrics.push([gpus.length > 1 && !compact ? `VRAM ${index + 1}` : "VRAM", compact
      ? formatPercent(gpu.memoryPercent)
      : `${formatBytes(gpu.memoryUsedBytes)} / ${formatBytes(gpu.memoryTotalBytes)}`]);
    if (!compact && Number.isFinite(gpu.temperatureC)) metrics.push([`${gpuLabel} temp`, formatTemperature(gpu.temperatureC)]);
    if (!compact && Number.isFinite(gpu.powerWatts)) metrics.push([`${gpuLabel} power`, `${Math.round(gpu.powerWatts)} W`]);
  }
  for (const [label, value] of metrics) {
    const reading = chassisElement("div");
    reading.append(chassisElement("dt", "", label), chassisElement("dd", "", value));
    list.append(reading);
  }
  return list;
}

function telemetryUnavailable(node) {
  if (node.connected) return "Waiting for hardware telemetry.";
  return node.lastSeen ? `Last heartbeat ${formatDate(node.lastSeen)}` : "No recent heartbeat.";
}

class ChassisView {
  constructor(root, { selectNode, startRun, stopRun, pending }) {
    this.slots = root.querySelector(".chassis-slots");
    this.callouts = {
      left: root.querySelector(".chassis-callouts.left"),
      right: root.querySelector(".chassis-callouts.right"),
    };
    this.unassigned = root.querySelector("#chassis-unassigned");
    this.selectNode = selectNode;
    this.startRun = startRun;
    this.stopRun = stopRun;
    this.pending = pending;
    this.bays = new Map();
  }

  render(nodes, activeRuns, selectedNodeId) {
    const placements = new Map();
    const unassigned = [];
    for (const node of nodes) {
      const slots = chassisLayout.occupiedSlots(node.serverModel, node.slot);
      if (!slots.length || slots.some(({ number }) => placements.has(number))) {
        unassigned.push(node.name);
        continue;
      }
      for (const { number } of slots) placements.set(number, { node, slots });
    }
    this.unassigned.hidden = !unassigned.length;
    this.unassigned.textContent = unassigned.length
      ? `Assign a chassis slot during node setup for ${unassigned.join(", ")}.`
      : "";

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
        this.updateBay(bay, node, run, node.id === selectedNodeId);
      }
    }
    for (const [key, bay] of this.bays) {
      if (retained.has(key)) continue;
      bay.face.remove();
      bay.callout?.remove();
      this.bays.delete(key);
    }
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
    caption.append(inlineNumber, name, stateLabel);
    select.append(caption);

    const action = chassisElement("button", "chassis-action");
    action.type = "button";
    const details = chassisElement("div", "chassis-details");
    details.id = `chassis-details-${lower.number}`;
    details.setAttribute("role", "tooltip");
    select.setAttribute("aria-describedby", details.id);
    face.append(select, action, details);

    const callout = chassisElement("div", "chassis-callout");
    callout.style.setProperty("--slot-row", row);
    callout.style.setProperty("--slot-height", slots.length);
    return { face, callout, select, name, stateLabel, details, action, label };
  }

  updateBay(bay, node, run, selected) {
    const { face, callout, select, name, stateLabel, details, action, label } = bay;
    const state = run?.status || (node.active ? "running" : node.connected ? "idle" : "offline");
    const stopping = Boolean(run?.cancelRequestedAt);
    const pending = Boolean(run && this.pending(run.id));
    const status = stopping ? "Stopping" : capitalize(state);
    const connection = node.connected || state === "offline" ? "" : " · Offline";
    face.dataset.state = state;
    name.textContent = node.name;
    stateLabel.textContent = status + connection;
    select.setAttribute("aria-pressed", String(selected));
    select.setAttribute("aria-label", `${node.name}, slot ${label}, ${status}${connection}${node.connected ? ". Select for execution." : ""}`);
    select.setAttribute("aria-disabled", String(!node.connected));

    action.hidden = !run;
    if (run) {
      const queued = state === "queued";
      const text = `${queued ? "Start" : "Stop"} ${run.name || "pipeline run"} on ${node.name}`;
      action.dataset.action = queued ? "start" : "stop";
      action.textContent = queued ? "▶" : "■";
      action.setAttribute("aria-label", text);
      action.title = node.connected ? text : `${node.name} is offline`;
      action.disabled = !node.connected || pending || stopping;
      action.onclick = () => (queued ? this.startRun : this.stopRun)(run, action);
    }

    const telemetry = node.connected ? node.telemetry : null;
    const model = [node.serverModel, telemetry?.cpu?.model, ...(node.configLabels || [])].filter(Boolean).join(" · ");
    details.replaceChildren(chassisElement("strong", "", `${node.name} · ${status}${connection}`), chassisElement("p", "", model));
    if (run?.name) details.append(chassisElement("p", "", run.name));
    details.append(telemetry ? chassisMetrics(telemetry, false) : chassisElement("p", "", telemetryUnavailable(node)));
    if (telemetry?.sampledAt) {
      details.append(chassisElement("p", "", `Sampled ${new Date(telemetry.sampledAt).toLocaleTimeString()}`));
    }

    callout.hidden = state !== "running";
    if (!callout.hidden) {
      const title = chassisElement("div", "chassis-callout-title");
      title.append(chassisElement("strong", "", node.name), chassisElement("small", "", `Slot ${label}`));
      callout.replaceChildren(title, telemetry ? chassisMetrics(telemetry, true) : chassisElement("p", "", telemetryUnavailable(node)));
    }
  }
}
