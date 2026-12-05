const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const THREE = require("../vendor/three/three.min.js");
const protocol = require("../shared/protocol.js");
const binary = require("../shared/forecast-binary.js");

const globeScript = new vm.Script(fs.readFileSync(path.join(__dirname, "../main.js"), "utf8"), { filename: "main.js" });
const noOp = () => {};
const grid = { width: 2, height: 2, longitudeRange: [-180, 180], latitudeRange: [90, -90] };
const leads = [0, 6, 12, 18, 24];

class Element {
  constructor() {
    this.options = [];
    this.listeners = new Map();
    this.value = "";
    this.textContent = "";
    this.dataset = {};
    this.style = { setProperty(name, value) { this[name] = value; } };
    this.classList = { add: noOp, remove: noOp, toggle: noOp };
  }
  addEventListener(event, listener) { this.listeners.set(event, listener); }
  replaceChildren(...children) { this.options = children; }
  append(...children) {
    children.filter((child) => typeof child === "object").forEach((child) => { child.parentElement = this; });
  }
  setAttribute() {}
  removeAttribute(attribute) { delete this[attribute]; }
  focus() {}
  getBoundingClientRect() { return { left: 20, width: 132 }; }
  setPointerCapture(id) { this.capturedPointer = id; }
  hasPointerCapture(id) { return this.capturedPointer === id; }
  releasePointerCapture() { this.capturedPointer = null; }
  getContext() {
    const gradient = () => ({ addColorStop: noOp });
    return {
      canvas: this, createLinearGradient: gradient, createRadialGradient: gradient,
      beginPath: noOp, moveTo: noOp, lineTo: noOp, closePath: noOp, stroke: noOp, fill: noOp,
      arc: noOp, fillRect: noOp, save: noOp, restore: noOp,
      putImageData: (image) => { this.pixels = image.data; },
    };
  }
}

function createGlobe(session = new Map()) {
  const elements = new Map();
  const knownNodes = new Map();
  const routes = new Map();
  const requests = [];
  const held = new Map();
  let currentTime = 1000;
  const element = (selector) => {
    if (!elements.has(selector)) elements.set(selector, new Element());
    return elements.get(selector);
  };
  const window = {
    location: new URL("http://weather.test/"), innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1,
    DigitalTwinProtocol: protocol, DigitalTwinForecastBinary: binary,
    addEventListener: noOp, setInterval: noOp, setTimeout: noOp, clearTimeout: noOp,
  };
  class Renderer {
    setPixelRatio() {}
    setSize() {}
    setAnimationLoop() {}
  }
  class TextureLoader { load() {} }
  class WebSocket {
    static OPEN = 1;
    addEventListener() {}
  }
  const storage = (data) => ({ getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value) });
  const document = { querySelector: element, createElement: () => new Element(), addEventListener: noOp, hidden: false };
  const context = vm.createContext({
    THREE: { ...THREE, WebGLRenderer: Renderer, TextureLoader },
    window, document,
    WebSocket, sessionStorage: storage(session), localStorage: storage(new Map()), URL, AbortController, AbortSignal,
    console: { warn: noOp }, performance: { now: () => currentTime },
    Option: function (label, value) { this.textContent = label; this.value = value; },
    ImageData: function (data) { this.data = data; },
    fetch: async (url, { signal }) => {
      requests.push(url.pathname);
      if (url.pathname === "/api/nodes") return Response.json({ nodes: [...knownNodes.values()] });
      if (held.has(url.pathname)) {
        await new Promise((resolve, reject) => {
          held.get(url.pathname).push(resolve);
          signal.addEventListener("abort", () => reject(signal.reason), { once: true });
        });
      }
      const value = routes.get(url.pathname);
      if (value instanceof ArrayBuffer) return new Response(value);
      return value ? Response.json(value) : new Response(null, { status: 404 });
    },
  });
  const run = (source) => vm.runInContext(source, context);
  function publish(id, runId, initialTemperature = 0, {
    initializationTime = "2026-11-20T00:00:00Z", runLeads = leads,
  } = {}) {
    const self = id === "main";
    const root = self ? "/forecasts/" : "/node-forecasts/" + id + "/";
    const dir = "models/google-graphcast-small/runs/" + runId + "/";
    knownNodes.set(id, {
      id, name: id, self, role: self ? "master" : "slave", connected: true, forecastAvailable: true,
      forecastRunId: runId, forecastManifestPath: dir + "manifest.json",
    });
    const files = runLeads.map((leadHours) => {
      const framePath = "data/ui-surface/t+" + leadHours + ".bin";
      routes.set(root + dir + framePath, new Float32Array(4).fill(initialTemperature + leadHours).buffer);
      return { leadHours, path: framePath, byteLength: 16, sha256: "a".repeat(64) };
    });
    routes.set(root + dir + "manifest.json", {
      runId, schemaVersion: "2.0", grid, initializationTime, leadTimesHours: runLeads,
      layers: [{ dataField: "temperature", dataTemplate: binary.PATH_TEMPLATE, encoding: "ui-grid-float32-le", units: "C" }],
      uiSurface: {
        id: "ui-surface", encoding: binary.ENCODING, layout: binary.LAYOUT, gridOrder: binary.GRID_ORDER,
        pathTemplate: binary.PATH_TEMPLATE, bytesPerValue: 4, noData: "IEEE-754 NaN",
        fields: ["temperature"], units: { temperature: "C" }, files,
      },
    });
    return files.map((file) => root + dir + file.path);
  }
  return {
    run, publish, requests, routes, element, knownNodes, document,
    start: () => globeScript.runInContext(context),
    hold: (frame) => held.set(frame, []),
    release(frame) {
      const waiting = held.get(frame);
      held.delete(frame);
      waiting.forEach((resolve) => resolve());
    },
    advanceTime: () => { currentTime += 1000; },
  };
}

async function until(predicate) {
  for (let attempt = 0; attempt < 50; attempt++) {
    if (predicate()) return;
    await new Promise(setImmediate);
  }
  assert.ok(predicate(), "the expected globe state was not reached");
}

async function startupAndReplacement() {
  const session = new Map();
  const globe = createGlobe(session);
  const mainFrames = globe.publish("main", "main-1");
  const workerFrames = globe.publish("xe150", "worker-1", 10);
  globe.hold(mainFrames.at(-1));
  globe.start();
  assert.equal(globe.element("#forecast-startup").hidden, false);
  assert.equal(globe.element(".stage").inert, true);
  await until(() => globe.element("#forecast-startup-progress").value === 4);
  assert.equal(globe.element("#forecast-startup-progress").max, 5);
  assert.equal(globe.requests.includes(workerFrames[0]), false, "Main has exclusive startup priority");
  globe.release(mainFrames.at(-1));
  await until(() => globe.run("readyForecasts.has('xe150')"));
  assert.equal(globe.element("#forecast-startup").hidden, true);
  assert.equal(globe.element(".stage").inert, false);
  assert.equal(globe.run("displayedForecast.node.id"), "main");
  assert.equal(globe.run("selectWeatherSource('xe150'); displayedForecast.manifest.runId"), "worker-1");
  assert.equal(globe.requests.filter((request) => workerFrames.includes(request)).length, leads.length);
  assert.equal(globe.run("samplePipelineForecast(0, 0, activeFrame).temperature"), 10);

  const replacement = globe.publish("xe150", "worker-2", 30);
  globe.hold(replacement.at(-1));
  globe.run("setPlaying(false); setWeatherVisibility(false)");
  globe.document.hidden = true;
  await globe.run("refreshForecastNodes()");
  await until(() => globe.requests.includes(replacement.at(-1)));
  assert.equal(globe.element("#texture-status").textContent, "Updating forecast…");
  assert.equal(globe.run("displayedForecast.manifest.runId"), "worker-1");
  globe.release(replacement.at(-1));
  await until(() => globe.element("#forecast-ready").hidden === false);
  globe.document.hidden = false;
  globe.element("#forecast-ready").listeners.get("click")();
  assert.equal(globe.run("displayedForecast.manifest.runId"), "worker-2");
  assert.equal(globe.element("#forecast-ready").hidden, true);
  assert.equal(globe.run("isPlaying"), false);
  assert.equal(globe.run("weatherVisible"), false);
  assert.equal(globe.run("activeFrame"), 0);

  globe.run("setPlaying(true)");
  globe.publish("xe150", "worker-3", -20);
  await globe.run("refreshForecastNodes()");
  await until(() => globe.run("readyForecasts.get('xe150').manifest.runId") === "worker-3");
  assert.equal(globe.element("#forecast-ready").hidden, false, "autoplay displays a ready replacement");
  globe.run("scrubForecastTo(1)");
  globe.advanceTime();
  globe.run("advanceForecast(0.36)");
  assert.equal(globe.run("activeFrame"), 2);
  assert.equal(globe.element("#forecast-ready").hidden, false, "the button stays visible after scrubbing ends");
  globe.run("advanceForecast(0.36); advanceForecast(0.36)");
  assert.equal(globe.run("activeFrame"), 4);
  assert.equal(globe.run("displayedForecast.manifest.runId"), "worker-2");
  globe.run("executeRemoteCommand({ type: controllerProtocol.COMMANDS.TIMELINE_SCRUB_SET, scrubbing: true }, 1); advanceForecast(0.36)");
  assert.equal(globe.run("activeFrame"), 4);
  assert.equal(globe.element("#forecast-ready").hidden, false);
  globe.run("executeRemoteCommand({ type: controllerProtocol.COMMANDS.TIMELINE_SCRUB_SET, scrubbing: false }, 2)");
  globe.advanceTime();
  globe.run("advanceForecast(0.36)");
  assert.equal(globe.run("displayedForecast.manifest.runId"), "worker-3");
  assert.equal(globe.run("activeFrame"), 0);
  assert.equal(globe.element("#forecast-ready").hidden, true, "the button clears when autoplay applies the replacement");

  const reloaded = createGlobe(session);
  const mainAfterReload = reloaded.publish("main", "main-1");
  const workerAfterReload = reloaded.publish("xe150", "worker-3");
  reloaded.start();
  await until(() => reloaded.run("readyForecasts.has('main')"));
  assert.notEqual(reloaded.element("#forecast-startup").hidden, false);
  assert.equal(reloaded.run("displayedForecast.node.id"), "xe150");
  assert.ok(reloaded.requests.indexOf(workerAfterReload[0]) < reloaded.requests.indexOf(mainAfterReload[0]));
}

async function fallbackAndLateFrames() {
  const globe = createGlobe();
  const missing = globe.publish("main", "missing");
  globe.routes.delete(missing[0]);
  globe.publish("xe150", "worker-1");
  globe.start();
  await until(() => globe.element("#forecast-startup").hidden === true);
  assert.equal(globe.run("displayedForecast.node.id"), "xe150");
  globe.publish("main", "main-2");
  await globe.run("refreshForecastNodes()");
  await until(() => globe.run("readyForecasts.has('main')"));
  assert.equal(globe.run("displayedForecast.node.id"), "xe150", "a recovered Main does not change the selected node");

  const cold = globe.publish("xe130", "cold", 10);
  globe.hold(cold[1]);
  globe.hold(cold.at(-1));
  await globe.run("refreshForecastNodes()");
  globe.run("selectWeatherSource('xe130')");
  await until(() => globe.run("displayedForecast?.node.id") === "xe130");
  globe.run("advanceForecast(2)");
  assert.equal(globe.element("#forecast-time").textContent, "20 Nov 2026 00:00");
  assert.equal(globe.element("#texture-status").textContent, "Buffering forecast…");
  globe.release(cold[1]);
  await until(() => globe.run("hasPlaybackBuffer()"));
  globe.run("for (let frame = 1; frame < 5; frame++) advanceForecast(0.36)");
  assert.equal(globe.element("#forecast-time").textContent, "20 Nov 2026 18:00");
  assert.equal(globe.element("#frame-slider").value, "3");
  assert.equal(globe.run("controllerState().timeline.activeFrame"), 3);
  assert.equal(globe.run("samplePipelineForecast(0, 0, activeFrame).temperature"), 28);
  globe.release(cold.at(-1));
  await until(() => globe.element("#forecast-time").textContent === "21 Nov 2026 00:00");
  assert.equal(globe.element("#frame-slider").value, "4");
}

async function dateScrubbingAndPlayback() {
  const globe = createGlobe();
  globe.publish("main", "afternoon-run", 0, {
    initializationTime: "2026-12-04T12:00:00Z",
    runLeads: Array.from({ length: 21 }, (_, index) => index * 6),
  });
  globe.start();
  await until(() => globe.run("displayedForecast?.complete"));

  const slider = globe.element("#frame-slider");
  const time = globe.element("#forecast-time");
  assert.equal(globe.element("#forecast-data-status").textContent, "Input data");
  assert.equal(globe.element("#forecast-sample-date").textContent, "04 Dec 2026, 12:00 UTC");
  const dayMarks = globe.element("#timeline-ticks").options
    .filter((mark) => mark.className.startsWith("timeline-day"));
  const dec5 = dayMarks.find((day) => day.textContent === "Dec 5");
  assert.equal(dec5.style["--tick-position"], `${200 / 12}%`);

  slider.listeners.get("pointerdown")({ pointerId: 1, button: 0, clientX: 26, preventDefault: noOp });
  slider.listeners.get("pointermove")({ pointerId: 1, clientX: 45.9 });
  assert.equal(time.textContent, "04 Dec 2026 18:00", "the readout stays on the prior frame before midnight");
  slider.listeners.get("pointermove")({ pointerId: 1, clientX: 46 });
  assert.equal(time.textContent, "05 Dec 2026 00:00");
  assert.equal(slider.style["--timeline-progress"], dec5.style["--tick-position"]);
  slider.listeners.get("lostpointercapture")({ pointerId: 1 });

  globe.advanceTime();
  globe.run("advanceForecast(0.2)");
  assert.ok(Number(slider.value) > 2 && Number(slider.value) < 3);
  assert.equal(time.textContent, "05 Dec 2026 00:00", "playback keeps the previous readout until the thumb reaches the next frame");
  globe.run("advanceForecast(0.16)");
  assert.equal(time.textContent, "05 Dec 2026 06:00");
  assert.equal(globe.element("#forecast-data-status").textContent, "Inferred data");
  slider.listeners.get("keydown")({ key: "End", preventDefault: noOp });
  assert.equal(time.textContent, "09 Dec 2026 12:00");
  assert.equal(slider.value, "12");
  slider.listeners.get("keydown")({ key: "Home", preventDefault: noOp });
  assert.equal(time.textContent, "04 Dec 2026 12:00");
  assert.equal(slider.value, "0");

  const dec4 = dayMarks.find((day) => day.textContent === "Dec 4");
  const dec8 = dayMarks.find((day) => day.textContent === "Dec 8");
  const opacity = (mark) => mark.hidden ? 0 : Number(mark.style["--mark-opacity"]);
  assert.equal(opacity(dec4), 1, "the endpoint label stays fully visible");
  assert.equal(opacity(dec8), 0);
  slider.listeners.get("pointerdown")({ pointerId: 1, button: 0, clientX: 26, preventDefault: noOp });
  slider.listeners.get("pointermove")({ pointerId: 1, clientX: 96 });
  assert.ok(opacity(dec4) > 0 && opacity(dec4) < 1, "the departing label fades while scrubbing");
  slider.listeners.get("pointermove")({ pointerId: 1, clientX: 106 });
  assert.equal(opacity(dec4), 0);
  assert.ok(opacity(dec8) > 0 && opacity(dec8) < 1, "the arriving label is partly visible");
  slider.listeners.get("pointermove")({ pointerId: 1, clientX: 96 });
  assert.equal(opacity(dec8), 0, "reversing the scrub fades the label back out");
  slider.listeners.get("lostpointercapture")({ pointerId: 1 });

  globe.advanceTime();
  globe.run("advanceForecast(0.2)");
  assert.ok(opacity(dec8) > 0 && opacity(dec8) < 1, "the date also fades between playback frames");
  globe.run("advanceForecast(0.16); advanceForecast(0.36); advanceForecast(0.36)");
  assert.equal(opacity(dec8), 1);

  const badge = globe.element("#forecast-data-status");
  assert.equal(badge.disabled, false);
  badge.listeners.get("click")({ detail: 1 });
  assert.equal(globe.run("activeFrame"), 10, "a single mouse click does not seek");
  badge.listeners.get("dblclick")();
  assert.equal(slider.value, "0");
  assert.equal(badge.textContent, "Input data");
  assert.equal(badge.disabled, true);

  slider.listeners.get("keydown")({ key: "End", preventDefault: noOp });
  badge.listeners.get("click")({ detail: 0 });
  assert.equal(globe.run("activeFrame"), 0, "keyboard activation also seeks to input data");
}

async function emptyStartup() {
  const globe = createGlobe();
  globe.knownNodes.set("main", { id: "main", self: true, name: "Main", forecastAvailable: false });
  globe.start();
  await until(() => globe.element("#forecast-startup").hidden === true);
  assert.equal(globe.element("#forecast-time").textContent, "No forecasts available yet");
  assert.equal(globe.element(".stage").inert, false);
  globe.publish("main", "main-1");
  await globe.run("refreshForecastNodes()");
  await until(() => globe.run("readyForecasts.has('main')"));
  assert.equal(globe.run("displayedForecast.node.id"), "main");

  const unavailable = createGlobe();
  unavailable.knownNodes.set("main", { id: "main", self: true, name: "Main", forecastAvailable: false });
  const worker = unavailable.publish("xe150", "missing");
  unavailable.routes.delete(worker[0]);
  unavailable.start();
  await until(() => unavailable.element("#forecast-startup").hidden === true);
  assert.equal(unavailable.element("#forecast-time").textContent, "Forecasts are unavailable right now");
  assert.equal(unavailable.element(".stage").inert, false);
}

async function selectedNodePreemptsStandby() {
  const globe = createGlobe();
  globe.publish("main", "main-1");
  const xe150 = globe.publish("xe150", "xe150-1");
  const xe130 = globe.publish("xe130", "xe130-1");
  const fourth = globe.publish("fourth", "fourth-1");
  globe.hold(xe150[0]);
  globe.hold(xe130[0]);
  globe.start();
  await until(() => globe.requests.includes(xe150[0]));
  assert.equal(globe.requests.includes(xe130[0]), false);
  assert.equal(globe.requests.includes(fourth[0]), false);
  globe.run("selectWeatherSource('xe150'); selectWeatherSource('xe130')");
  assert.equal(globe.run("displayedForecast"), null, "a cold selection does not keep the previous node's layers");
  await until(() => globe.requests.includes(xe130[0]));
  globe.run("selectWeatherSource('main')");
  assert.equal(globe.run("displayedForecast.node.id"), "main");
  globe.release(xe130[0]);
  globe.release(xe150[0]);
  await until(() => globe.run("readyForecasts.has('fourth')"));
  assert.equal(globe.run("displayedForecast.node.id"), "main", "a late response cannot replace the latest selection");
}

(async () => {
  await startupAndReplacement();
  await fallbackAndLateFrames();
  await dateScrubbingAndPlayback();
  await emptyStartup();
  await selectedNodePreemptsStandby();
  console.log("Forecast startup, fallback, standby loading, replacement, scrub, and frame synchronization passed.");
})().catch((error) => { console.error(error); process.exitCode = 1; });
