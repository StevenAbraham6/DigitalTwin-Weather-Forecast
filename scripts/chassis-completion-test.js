const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

class Element {
  children = [];
  attributes = new Map();
  dataset = {};
  classList = { toggle() {} };
  style = { setProperty() {} };

  addEventListener() {}
  setAttribute(name, value) { this.attributes.set(name, value); }
  removeAttribute(name) { this.attributes.delete(name); }
  toggleAttribute(name, force) { if (force) this.setAttribute(name, ""); else this.removeAttribute(name); }
  append(...children) {
    for (const child of children) child.parent = this;
    this.children.push(...children);
  }
  prepend(child) { this.append(child); }
  replaceChildren(...children) { this.children = []; this.append(...children); }
  remove() { this.parent.children = this.parent.children.filter((child) => child !== this); }
}

let now = Date.parse("2026-01-01T00:05:00Z");
let nextTimerId = 0;
const timers = new Map();
const context = vm.createContext({
  document: { createElement: () => new Element(), createDocumentFragment: () => new Element() },
  capitalize: (value) => value,
  setTimeout(callback, delay) {
    const id = ++nextTimerId;
    timers.set(id, { callback, deadline: now + delay });
    return id;
  },
  clearTimeout(id) { timers.delete(id); },
});
for (const filename of ["chassis-layout.js", "chassis.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../admin", filename), "utf8"), context, { filename });
}
const admin = fs.readFileSync(path.join(__dirname, "../admin/admin.js"), "utf8");
vm.runInContext(admin.slice(admin.indexOf("function formatRunElapsed("), admin.indexOf("function activeRunsFor(")), context);
const ChassisView = vm.runInContext("ChassisView", context);
const elements = new Map();
const root = { querySelector(selector) {
  if (!elements.has(selector)) elements.set(selector, new Element());
  return elements.get(selector);
} };
const view = new ChassisView(root, { pending: () => false });
const main = { id: "main", self: true, connected: true, name: "Main", serverModel: "XE130c M8", slot: 1 };
const worker = { id: "worker", connected: true, name: "Worker", serverModel: "XE150c M8", slot: 4 };
const iso = (time) => new Date(time).toISOString();
const render = (runs, active = [], nodes = [main, worker]) => view.render(nodes, active, main.id, runs, iso(now));
const bay = (node) => [...view.bays.values()].find((item) => item.name?.textContent === node.name);
const check = (node) => bay(node).elapsed.children.find((child) => child.className === "chassis-completion-check");
const advance = (ms) => {
  now += ms;
  for (const [id, timer] of timers) {
    if (timer.deadline > now) continue;
    timers.delete(id);
    timer.callback();
  }
};

const mainRun = { id: "1", status: "running", startedAt: iso(now - 72_000) };
const workerRun = { id: "2", nodeId: worker.id, status: "running", startedAt: iso(now - 89_000) };
render([mainRun, workerRun], [mainRun, workerRun]);
view.updateElapsedTimers((id) => ({ text: id === mainRun.id ? "01:12" : "01:29", stale: true }));
assert.equal(bay(main).elapsedValue.textContent, "01:12");
assert.equal(bay(worker).elapsed.attributes.get("role"), "timer");

const done = { ...mainRun, status: "complete", endedAt: iso(now - 2_000), durationMs: 70_900 };
const workerDone = { ...workerRun, status: "complete", endedAt: iso(now), durationMs: 89_400 };
render([done, workerDone]);
assert.equal(bay(main).elapsedValue.textContent, "01:10", "freeze at the recorded duration");
assert.equal(bay(worker).elapsedValue.textContent, "01:29");
assert.equal(bay(main).elapsedDescription.textContent, "Completed in ");
assert.equal(bay(main).elapsed.attributes.has("role"), false);
assert.equal(bay(main).elapsed.attributes.has("data-stale"), false);
assert.equal(bay(main).action.hidden, true);
const workerCheck = check(worker);
assert.equal(workerCheck.textContent, "✓");
assert.equal(workerCheck.attributes.get("aria-hidden"), "true");

advance(5_000);
const queued = { id: "3", nodeId: main.id, status: "queued", startedAt: null };
render([done, workerDone, queued], [queued]);
assert.ok(check(main), "queueing keeps the preceding result visible");
assert.equal(bay(main).action.dataset.action, "start");
assert.equal(check(worker), workerCheck, "status polling keeps the same animated element");

const next = { ...queued, status: "running", startedAt: iso(now) };
render([done, workerDone, next], [next]);
view.updateElapsedTimers(() => ({ text: "0s", stale: false }));
assert.equal(check(main), undefined, "starting a new job clears the badge immediately");
assert.equal(bay(main).elapsedValue.textContent, "0s");
assert.equal(check(worker), workerCheck, "another node keeps its result");

advance(1_000);
for (const status of ["failed", "canceled"]) {
  render([{ ...next, status, endedAt: iso(now), durationMs: 1000 }, done, workerDone]);
  assert.equal(bay(main).elapsed.hidden, true, `${status} runs do not show a check or restore the previous result`);
}

advance(53_999);
assert.equal(bay(worker).elapsed.hidden, false);
advance(1);
assert.equal(bay(worker).elapsed.hidden, true, "expiry clears the node without a status poll");
assert.equal(bay(worker).elapsedValue.textContent, "");
render([workerDone]);
assert.equal(check(worker), undefined, "expired results stay cleared when polling resumes");

const soon = { ...workerDone, id: "4", startedAt: iso(now - 8_000), endedAt: iso(now - 4_000), durationMs: 4000 };
render([soon]);
assert.equal([...timers.values()][0].deadline, now + 56_000, "a late poll shows only the remaining time");
render([soon], [], [main]);
assert.equal(timers.size, 0, "removing a node clears its timer");

console.log("Live chassis timers freeze at completion, clear on restart, and expire independently on each node.");
