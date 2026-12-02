const assert = require("node:assert/strict");
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync, spawn } = require("node:child_process");
const { once } = require("node:events");
const { setTimeout: sleep } = require("node:timers/promises");

const project = path.resolve(__dirname, "..");
const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "weather-rollout-"));
const origin = path.join(fixture, "origin");
const children = new Set();
const logs = new Map();

function git(cwd, ...args) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function call(node, endpoint, method = "GET", body, token) {
  const response = await fetch(`${node.url}${endpoint}`, {
    method, signal: AbortSignal.timeout(2500),
    headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { code: response.status, body: await response.json() };
}

async function until(label, probe, validate = Boolean, timeout = 45_000) {
  const deadline = Date.now() + timeout;
  let last;
  do {
    try { last = await probe(); if (validate(last)) return last; }
    catch (error) { last = error.message; }
    await sleep(200);
  } while (Date.now() < deadline);
  throw new Error(`${label}: ${JSON.stringify(last)}`);
}

async function stop(node) {
  if (!node.child || node.child.exitCode !== null || node.child.signalCode !== null) return;
  const stopped = once(node.child, "exit");
  node.child.kill("SIGTERM");
  await stopped;
}

function start(node) {
  const updater = path.join(node.root, "pipeline", "admin-data", "cluster-updater.cjs");
  node.child = spawn(process.execPath, [updater, node.root], {
    cwd: node.root, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, HOST: "127.0.0.1", PORT: String(node.port), CLUSTER_DATA_ROOT: "",
      NODE_OPTIONS: `--require=${fixture}/local-fetch.cjs`, ROLLOUT_TEST_NODE: node.name },
  });
  children.add(node);
  const capture = (chunk) => logs.set(node.name, `${logs.get(node.name) || ""}${chunk}`.slice(-6000));
  node.child.stdout.on("data", capture);
  node.child.stderr.on("data", capture);
  return until(`${node.name} starts`, () => call(node, "/api/node/config"), (result) => result.code === 200);
}

async function node(name, role, slot, master = null, branch = "staging") {
  const root = path.join(fixture, name);
  git(fixture, "clone", "-b", branch, origin, root);
  fs.symlinkSync(path.join(project, "node_modules"), path.join(root, "node_modules"), "junction");
  execFileSync(process.execPath, ["scripts/start.js", "--install-updater"], { cwd: root });
  const port = await freePort();
  return { name, root, port, url: `http://127.0.0.1:${port}`,
    config: { name, role, slot, masterUrl: master?.url, serverModel: "XE130c M8", config: ["cpu_12c"] } };
}

async function configure(node) {
  const response = await call(node, "/api/node/config", "PUT", node.config);
  assert.equal(response.code, 200, JSON.stringify(response.body));
  return response.body.profile;
}

async function test() {
  fs.mkdirSync(origin);
  for (const file of [".gitignore", "package.json", "package-lock.json", "admin", "server", "shared", "scripts"]) {
    fs.cpSync(path.join(project, file), path.join(origin, file), { recursive: true });
  }
  fs.writeFileSync(path.join(fixture, "local-fetch.cjs"), [
    'const localFetch = global.fetch;',
    'global.fetch = (url, options) => new URL(url).hostname === "127.0.0.1"',
    '  ? localFetch(url, options) : Promise.reject(new Error("External requests are disabled in this test."));',
  ].join("\n"));
  git(origin, "init", "-b", "staging");
  git(origin, "config", "user.name", "Rollout Test");
  git(origin, "config", "user.email", "rollout@example.test");
  git(origin, "add", ".");
  git(origin, "commit", "-m", "Initial release");
  const initialCommit = git(origin, "rev-parse", "HEAD");
  git(origin, "branch", "main");
  const master = await node("Master", "master", 1);
  const worker = await node("Slave 1", "slave", 2, master);
  const offline = await node("Slave 2", "slave", 3, master);
  assert.equal((await start(master)).body.configured, false);
  const profile = await configure(master);
  await start(worker);
  const workerProfile = await configure(worker);
  await start(offline);
  const offlineProfile = await configure(offline);
  const status = async () => (await call(master, "/api/admin/software")).body;
  await until("Both workers register", status, (state) => state.nodes?.length === 3 && state.nodes.every((item) => item.online));
  assert.equal((await fetch(`${master.url}/admin/`)).status, 200);

  fs.writeFileSync(path.join(origin, "release-marker.txt"), "Updated\n");
  git(origin, "add", "release-marker.txt");
  git(origin, "commit", "-m", "Updated release");
  const target = git(origin, "rev-parse", "HEAD");
  git(origin, "branch", "release/new");
  const checked = await call(master, "/api/admin/software/check", "POST", { branch: "staging" });
  assert.deepEqual(checked.body.branches, ["main", "release/new", "staging"]);
  const request = { branch: "staging", checkedAt: checked.body.checks[0].at };

  const { token } = JSON.parse(fs.readFileSync(path.join(worker.root, "pipeline/admin-data/snapshot-master-credentials.json"), "utf8"));
  const lease = crypto.randomUUID();
  assert.equal((await call(master, "/api/cluster/job-lease", "POST", { nodeId: workerProfile.id, lease }, token)).code, 200);
  const blocked = await call(master, "/api/admin/software/start", "POST", request);
  assert.equal(blocked.code, 409);
  assert.match(blocked.body.error, /job is running on Slave 1/);
  const nextLease = crypto.randomUUID();
  assert.equal((await call(master, "/api/cluster/job-lease", "POST", { nodeId: workerProfile.id, lease: nextLease, released: [lease] }, token)).code, 200);
  assert.equal((await call(master, "/api/cluster/job-lease", "POST", { nodeId: workerProfile.id, lease }, token)).code, 409);
  const registration = { profile: workerProfile, baseUrl: worker.url, pipeline: { snapshotSync: true, active: false },
    software: { commit: target, managed: true }, softwareJob: { id: nextLease, done: true } };
  const mismatch = await call(master, "/api/cluster/register", "POST", registration, token);
  assert.equal(mismatch.code, 409);
  assert.equal(mismatch.body.code, "VERSION_MISMATCH");
  assert.equal(mismatch.body.expected, initialCommit);
  assert.equal((await call(master, "/api/cluster/job-lease", "POST", { nodeId: workerProfile.id, lease: crypto.randomUUID() }, token)).code, 403);
  await until("Worker restores its matching registration", status, (state) => state.nodes?.[1]?.commit === initialCommit);

  await stop(offline);
  await stop(master);
  const manual = await start(master);
  assert.equal(manual.body.configured, false);
  assert.equal(manual.body.savedProfile.id, profile.id);
  await configure(master);
  await until("Only running worker is reachable", status, (state) =>
    state.nodes?.find((item) => item.id === workerProfile.id)?.online && !state.nodes.find((item) => item.id === offlineProfile.id)?.online);
  const started = await call(master, "/api/admin/software/start", "POST", request);
  assert.equal(started.code, 202, JSON.stringify(started.body));
  const during = await call(master, "/api/cluster/job-lease", "POST", { nodeId: workerProfile.id, lease: crypto.randomUUID() }, token);
  assert.equal(during.code, 409);
  const complete = await until("Rollout completes after master restart", status, (state) => state.rollout?.phase === "complete");
  assert.equal(complete.commit, target);
  assert.equal(complete.rollout.total, 2);
  assert.equal(complete.rollout.updated, 2);
  assert.equal(complete.rollout.progressDismissed, false);
  assert.equal(complete.nodes.find((item) => item.id === offlineProfile.id).phase, "pending");
  assert.equal((await call(master, "/api/node/config")).body.profile.id, profile.id);
  assert.equal((await call(worker, "/api/node/config")).body.profile.id, workerProfile.id);

  const recheck = await call(master, "/api/admin/software/check", "POST", { branch: "staging" });
  assert.equal(recheck.code, 200);
  assert.equal(recheck.body.rollout.phase, "complete");
  assert.equal(recheck.body.rollout.progressDismissed, true);
  assert.equal((await status()).rollout.progressDismissed, true);

  assert.equal((await start(offline)).body.configured, false);
  await configure(offline);
  await until("Offline worker catches up and re-registers", status, (state) => state.nodes?.find((item) => item.id === offlineProfile.id)?.phase === "complete");
  assert.equal((await call(offline, "/api/node/config")).body.profile.id, offlineProfile.id);
  assert.equal(git(offline.root, "rev-parse", "HEAD"), target);

  const server = path.join(origin, "server", "server.js");
  fs.writeFileSync(server, `if (process.env.ROLLOUT_TEST_NODE === "Master") process.exit(1);\n${fs.readFileSync(server, "utf8")}`);
  git(origin, "commit", "-am", "Simulate unhealthy release");
  const rollbackCheck = (await call(master, "/api/admin/software/check", "POST", { branch: "staging" })).body.checks[0];
  assert.equal((await call(master, "/api/admin/software/start", "POST", { branch: "staging", checkedAt: rollbackCheck.at })).code, 202);
  const restored = await until("Failed master startup restores the cluster", status, (state) => state.rollout?.phase === "failed"
    && state.nodes?.filter((item) => item.phase === "complete").length === 2, 90_000);
  assert.equal(restored.commit, target);
  assert.equal(restored.rollout.progressDismissed, false);
  assert.equal(git(worker.root, "rev-parse", "HEAD"), target);
  assert.equal(git(offline.root, "rev-parse", "HEAD"), target);
  assert.equal((await call(master, "/api/node/config")).body.profile.id, profile.id);
  console.log("Cluster rollout, version gate, job reservations, offline catch-up, profile restore, and failed-start rollback passed.");
}

test().catch((error) => {
  console.error(error);
  for (const [name, log] of logs) console.error(`${name}\n${log}`);
  process.exitCode = 1;
}).finally(async () => {
  await Promise.all([...children].map(stop));
  fs.rmSync(fixture, { recursive: true, force: true });
});
