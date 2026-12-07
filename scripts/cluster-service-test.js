const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { PassThrough, Readable } = require("node:stream");
const zlib = require("node:zlib");
const {
  ClusterService,
  computeDeviceFor,
  normalizeMasterUrl,
  validateProfile,
} = require("../server/cluster-service.js");
const { AdminService } = require("../server/admin-service.js");
const { occupiedSlots } = require("../admin/chassis-layout.js");

class FakeAdminService {
  constructor() {
    this.runs = [];
    this.callbacks = {};
    this.snapshots = [{ id: "20261110T0000Z", initializationTime: "2026-11-10T00:00:00Z", bytes: 12, inUse: false }];
  }
  setCallbacks(callbacks) { this.callbacks = callbacks; }
  historyDeletion() { return null; }
  historyOverflow() { return []; }
  pendingHistoryDeletions() { return []; }
  historyPinSnapshot() { return { revision: 0, pins: {} }; }
  missingFinishedHistory() { return []; }
  syncHistoryPins() {}
  runningElapsedMs(runId) {
    return this.runs.some((run) => run.id === runId && run.status === "running") ? 700 : null;
  }
  async status() {
    const localActive = this.runs.some((run) => run.id === "local" && ["queued", "running"].includes(run.status));
    return {
      pipeline: { ready: true, active: localActive, reusableBaseData: null, snapshotDates: true },
      schedule: { enabled: false },
      storage: { totalBytes: 0, snapshotBytes: 0, snapshotCount: 0, runCount: 0 },
      runs: this.runs,
    };
  }
  savedSnapshots() { return this.snapshots; }
  removeSnapshot(id) {
    this.snapshots = this.snapshots.filter((snapshot) => snapshot.id !== id);
    return { deleted: id };
  }
  startRun(trigger, options) {
    const run = { id: "local", trigger, status: "running", stage: "inference", startedAt: new Date().toISOString(), logs: [], ...options };
    this.upsertExternalRun(run);
    return run;
  }
  queueRun(trigger, options) {
    const run = { id: "local-queued", trigger, status: "queued", queuedAt: new Date().toISOString(), startedAt: null, logs: [], ...options };
    this.upsertExternalRun(run);
    return run;
  }
  startQueuedRun(runId) {
    const run = this.runs.find((candidate) => candidate.id === runId);
    if (!run) {
      const error = new Error("Execution not found.");
      error.code = "RUN_NOT_FOUND";
      throw error;
    }
    run.status = "running";
    run.startedAt = new Date().toISOString();
    return run;
  }
  cancelRun(runId) {
    const run = this.runs.find((candidate) => candidate.id === runId);
    if (!run) {
      const error = new Error("Execution not found.");
      error.code = "RUN_NOT_FOUND";
      throw error;
    }
    run.cancelRequestedAt = new Date().toISOString();
    run.status = "canceled";
    run.stage = "canceled";
    return run;
  }
  upsertExternalRun(run) { this.runs = [run, ...this.runs.filter((candidate) => candidate.id !== run.id)]; return run; }
}

async function call(service, method, pathname, body, headers = {}) {
  const payload = body === undefined ? Buffer.alloc(0) : Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body));
  const request = Readable.from(payload.length ? [payload] : []);
  request.method = method;
  request.url = pathname;
  request.headers = { host: "localhost:8080", ...(body === undefined || Buffer.isBuffer(body) ? {} : { "content-type": "application/json" }), ...headers };
  let status;
  let responseBody;
  const response = {
    writeHead(value) { status = value; },
    end(value) { responseBody = Buffer.isBuffer(value) ? value : value ? JSON.parse(value) : null; },
  };
  assert.equal(await service.handleRequest(request, response, new URL(pathname, "http://local").pathname), true);
  return { status, body: responseBody };
}

async function clusterFetch(nodes, url, options = {}) {
  const destination = new URL(url);
  const service = nodes.get(destination.origin);
  if (!service) throw new Error(`Node is offline: ${destination.origin}`);
  const headers = Object.fromEntries(new Headers(options.headers));
  const body = typeof options.body === "string" ? JSON.parse(options.body) : options.body;
  const result = await call(service, options.method || "GET", destination.pathname + destination.search, body, headers);
  return Buffer.isBuffer(result.body)
    ? new Response(result.body, { status: result.status })
    : Response.json(result.body, { status: result.status });
}

async function testHistoryDeletion() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "digital-twin-history-test-"));
  const originalFetch = global.fetch;
  const masterUrl = "http://127.0.0.1:8080";
  const masterProfile = { id: "master-node", name: "Main", role: "master", serverModel: "XE130c M8", slot: 1, config: ["cpu_12c"] };
  const slaveProfile = { id: "slave-node", name: "Worker", role: "slave", serverModel: "XE130c M8", slot: 2, config: ["cpu_12c"], masterUrl };
  function openNode(profile, url) {
    const projectRoot = path.join(root, profile.id);
    const publishRoot = path.join(projectRoot, "published");
    const admin = new AdminService({ projectRoot, publishRoot });
    const cluster = new ClusterService({ projectRoot, publishRoot, adminService: admin, publicUrl: () => url });
    cluster.profile = profile;
    return { admin, cluster, close() { cluster.close(); admin.close(); } };
  }

  let master;
  let slave;
  try {
    master = openNode(masterProfile, masterUrl);
    slave = openNode(slaveProfile, "http://127.0.0.1:8081");
    const remoteRun = {
      id: "worker-run", nodeId: slaveProfile.id, name: "Worker forecast", status: "complete",
      logs: [{ message: "Test telemetry and forecast were published." }],
    };
    const localRun = { id: "local-run", name: "Master forecast", status: "complete", logs: [] };
    master.admin.upsertExternalRun(localRun);
    master.admin.upsertExternalRun(remoteRun);
    slave.admin.upsertExternalRun(remoteRun);
    master.admin.upsertExternalRun({ ...localRun, id: "active-run", status: "queued" });
    const remoteTelemetry = zlib.gzipSync(JSON.stringify({ runId: remoteRun.id, nodeId: slaveProfile.id, samples: [] }));
    await Promise.all([
      master.cluster.telemetry.writeCompressed(localRun.id, zlib.gzipSync(JSON.stringify({ runId: localRun.id }))),
      master.cluster.telemetry.writeCompressed(remoteRun.id, remoteTelemetry),
      slave.cluster.telemetry.writeCompressed(remoteRun.id, remoteTelemetry),
    ]);
    const forecastRoots = [master.admin.publishRoot, slave.admin.publishRoot, path.join(master.cluster.forecastRoot, slaveProfile.id)];
    const retainedPaths = forecastRoots.flatMap((publishRoot) => [
      path.join(publishRoot, "models", "google-graphcast-small", "runs", "forecast", "manifest.json"),
      path.join(publishRoot, "models", "google-graphcast-small", "latest", "manifest.json"),
    ]);
    retainedPaths.push(path.join(slave.admin.workDir, "20261110T0000Z", "prepared-graphcast-small-1deg.nc"));
    for (const file of retainedPaths) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, "retained");
    }

    const localPath = "/api/admin/runs/local-run";
    const remotePath = "/api/admin/runs/worker-run";
    assert.equal((await call(master.cluster, "DELETE", localPath, {}, { origin: "https://other.example" })).status, 400);
    assert.equal((await call(master.cluster, "DELETE", "/api/admin/runs/active-run", {})).status, 409);
    assert.equal((await call(master.cluster, "DELETE", "/api/admin/runs/missing", {})).status, 404);
    let finishWrite;
    const outstandingWrite = new Promise((resolve) => { finishWrite = resolve; });
    const saveTelemetry = master.cluster.runTelemetryTask(localRun.id, async () => {
      await outstandingWrite;
      await master.cluster.telemetry.writeCompressed(localRun.id, zlib.gzipSync(JSON.stringify({ runId: localRun.id })));
    });
    const deleteLocal = call(master.cluster, "DELETE", localPath, {});
    assert.deepEqual(master.admin.historyDeletion(localRun.id), { workerId: null });
    finishWrite();
    await saveTelemetry;
    assert.deepEqual(await deleteLocal, { status: 200, body: { deleted: localRun.id } });
    assert.equal(master.cluster.telemetry.has(localRun.id), false);
    assert.ok(!master.admin.state.runs.some(({ id }) => id === localRun.id));

    assert.equal((await call(master.cluster, "DELETE", remotePath, {})).status, 202);
    assert.equal((await master.cluster.status()).runs.find(({ id }) => id === remoteRun.id).historyDeletionPending, true);
    assert.equal(slave.cluster.telemetry.has(remoteRun.id), true);
    master.close();
    master = openNode(masterProfile, masterUrl);
    assert.deepEqual(master.admin.pendingHistoryDeletions(slaveProfile.id), [remoteRun.id]);
    const confirmation = "/api/cluster/runs/worker-run/deletion-confirmation";
    assert.equal((await call(master.cluster, "POST", confirmation, { nodeId: slaveProfile.id })).status, 401);

    global.fetch = (url, options) => clusterFetch(new Map([[masterUrl, master.cluster]]), url, options);
    await slave.cluster.registerWithMaster();
    for (const node of [master, slave]) {
      assert.ok(!node.admin.state.runs.some(({ id }) => id === remoteRun.id));
      assert.equal(node.admin.historyDeletion(remoteRun.id), true);
      assert.equal(node.cluster.telemetry.has(remoteRun.id), false);
      assert.ok(!JSON.parse(fs.readFileSync(node.admin.statePath, "utf8")).runs.some(({ id }) => id === remoteRun.id));
    }
    assert.equal((await call(master.cluster, "DELETE", remotePath, {})).status, 200);
    const authorization = { authorization: `Bearer ${slave.cluster.masterToken}` };
    assert.equal((await call(master.cluster, "POST", confirmation, { nodeId: slaveProfile.id }, authorization)).status, 200);
    assert.equal((await call(master.cluster, "PUT", "/api/cluster/runs/worker-run", { run: remoteRun }, authorization)).status, 200);
    assert.equal((await call(master.cluster, "PUT", "/api/cluster/telemetry/worker-run", remoteTelemetry, {
      ...authorization, "content-type": "application/gzip",
    })).status, 200);
    assert.equal(master.cluster.telemetry.has(remoteRun.id), false);
    assert.ok(!(await master.cluster.status()).runs.some(({ id }) => id === remoteRun.id));
    for (const file of retainedPaths) assert.equal(fs.readFileSync(file, "utf8"), "retained");

    const oldWorkerRun = { ...remoteRun, id: "older-worker-run", startedAt: "2026-01-01T00:00:00Z" };
    const pinnedWorkerRun = { ...remoteRun, id: "pinned-worker-run", startedAt: "2025-12-01T00:00:00Z" };
    slave.admin.upsertExternalRun(oldWorkerRun);
    slave.admin.upsertExternalRun(pinnedWorkerRun);
    await Promise.all([master, slave].map((node) =>
      node.cluster.telemetry.writeCompressed(oldWorkerRun.id, zlib.gzipSync(JSON.stringify({ runId: oldWorkerRun.id })))));
    for (let index = 0; index < 100; index += 1) {
      master.admin.upsertExternalRun({
        ...localRun, id: `retained-${index}`, startedAt: new Date(Date.UTC(2026, 1, index + 1)).toISOString(),
      });
    }

    await slave.cluster.registerWithMaster();
    assert.ok(master.admin.historyRun(oldWorkerRun.id), "existing worker-only runs are reconciled");
    assert.equal(master.admin.state.historyRetentionActive, false, "existing history never starts cleanup at rollout");
    assert.equal((await master.cluster.status()).runs.length, 103);
    const pinPath = "/api/admin/runs/pinned-worker-run/pin";
    const pin = await call(slave.cluster, "PUT", pinPath, { pinned: true });
    assert.equal(pin.status, 200);
    assert.ok(Number.isSafeInteger(pin.body.historyPin));
    assert.equal((await master.cluster.status()).runs.find(({ id }) => id === pinnedWorkerRun.id).historyPin, pin.body.historyPin);
    assert.equal((await slave.cluster.status()).runs.find(({ id }) => id === pinnedWorkerRun.id).historyPin, pin.body.historyPin);
    await call(master.cluster, "PUT", pinPath, { pinned: false });
    await slave.cluster.registerWithMaster();
    assert.equal((await slave.cluster.status()).runs.find(({ id }) => id === pinnedWorkerRun.id).historyPin, null);
    await call(master.cluster, "PUT", pinPath, { pinned: true });
    await slave.cluster.registerWithMaster();
    assert.ok((await slave.cluster.status()).runs.find(({ id }) => id === pinnedWorkerRun.id).historyPin);

    const nextRun = master.admin.upsertExternalRun({
      ...localRun, id: "first-new-finish", status: "running", startedAt: "2026-11-30T00:00:00Z",
    });
    master.admin._finishRun(nextRun, 0, null);
    await master.cluster.status();
    assert.equal(master.admin.state.historyRetentionActive, true);
    assert.equal(master.admin.historyDeletion(oldWorkerRun.id).workerId, slaveProfile.id);
    assert.equal(master.admin.historyDeletion("retained-0"), true);
    assert.ok(master.admin.historyRun(pinnedWorkerRun.id), "pins survive over the limit");
    assert.ok(master.admin.historyRun("active-run"), "queued jobs are outside the retention limit");
    assert.ok(slave.admin.historyRun(oldWorkerRun.id), "offline worker entries remain until cleanup is delivered");
    await slave.cluster.registerWithMaster();
    assert.equal(master.admin.historyDeletion(oldWorkerRun.id), true);
    assert.equal(slave.admin.historyDeletion(oldWorkerRun.id), true);
    assert.equal(master.cluster.telemetry.has(oldWorkerRun.id), false);
    assert.equal(slave.cluster.telemetry.has(oldWorkerRun.id), false);
    assert.equal((await master.cluster.status()).runs.filter((run) => run.status === "complete" && !run.historyPin).length, 100);

    const warning = { status: 200, body: { unpinConfirmation: { deletionId: pinnedWorkerRun.id } } };
    assert.deepEqual(await call(slave.cluster, "PUT", pinPath, { pinned: false }), warning);
    assert.deepEqual(await call(slave.cluster, "PUT", pinPath, { pinned: false, confirmedDeletion: "different-run" }), warning);
    assert.ok((await master.cluster.status()).runs.find(({ id }) => id === pinnedWorkerRun.id).historyPin);
    assert.ok((await slave.cluster.status()).runs.find(({ id }) => id === pinnedWorkerRun.id).historyPin);
    assert.equal(master.admin.historyDeletion(pinnedWorkerRun.id), null);
    const unpin = await call(slave.cluster, "PUT", pinPath, { pinned: false, confirmedDeletion: pinnedWorkerRun.id });
    assert.deepEqual(unpin, { status: 200, body: { historyPin: null } });
    assert.equal(master.admin.historyDeletion(pinnedWorkerRun.id).workerId, slaveProfile.id);
    await slave.cluster.registerWithMaster();
    assert.equal(master.admin.historyDeletion(pinnedWorkerRun.id), true);
    assert.equal(slave.admin.historyDeletion(pinnedWorkerRun.id), true);
    const recentPin = "/api/admin/runs/first-new-finish/pin";
    assert.equal((await call(master.cluster, "PUT", recentPin, { pinned: true })).status, 200);
    master.admin.upsertExternalRun({ ...localRun, id: "another-finish", startedAt: "2026-12-01T00:00:00Z" });
    const displaced = await call(master.cluster, "PUT", recentPin, { pinned: false });
    assert.deepEqual(displaced.body, { unpinConfirmation: { deletionId: "retained-1" } });
    assert.equal(master.admin.historyDeletion("retained-1"), null);
    assert.deepEqual((await call(master.cluster, "PUT", recentPin, { pinned: false, confirmedDeletion: "retained-1" })).body, { historyPin: null });
    assert.equal(master.admin.historyDeletion("retained-1"), true);
    assert.ok(master.admin.historyRun(nextRun.id));
    for (const file of retainedPaths) assert.equal(fs.readFileSync(file, "utf8"), "retained");
  } finally {
    global.fetch = originalFetch;
    slave?.close();
    master?.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
}

async function testClusterHistoryReplication() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "digital-twin-history-replica-"));
  const originalFetch = global.fetch;
  const masterUrl = "http://127.0.0.1:9080";
  const services = new Map();
  const common = { serverModel: "XE130c M8", config: ["cpu_12c"] };
  function openNode(id, slot) {
    const url = `http://127.0.0.1:${9079 + slot}`;
    const role = slot === 1 ? "master" : "slave";
    const projectRoot = path.join(root, id);
    const publishRoot = path.join(projectRoot, "published");
    const admin = new AdminService({ projectRoot, publishRoot });
    const cluster = new ClusterService({ projectRoot, publishRoot, adminService: admin, publicUrl: () => url });
    cluster.profile = { ...common, id, name: id, role, slot, masterUrl: role === "slave" ? masterUrl : null };
    if (fs.existsSync(cluster.masterCredentialsPath)) {
      cluster.masterToken = JSON.parse(fs.readFileSync(cluster.masterCredentialsPath, "utf8")).token;
    }
    services.set(url, cluster);
    return { admin, cluster, url, close() { cluster.close(); admin.close(); services.delete(url); } };
  }

  let master;
  let first;
  let second;
  try {
    master = openNode("main", 1);
    first = openNode("first", 2);
    second = openNode("second", 3);
    global.fetch = (url, options) => clusterFetch(services, url, options);
    const mainRun = { id: "main-run", name: "Main forecast", status: "complete", logs: [{ message: "From Main." }] };
    const firstRun = { id: "first-run", name: "First forecast", nodeId: "first", status: "failed", logs: [{ message: "From First." }] };
    const secondRun = { id: "second-run", name: "Second forecast", nodeId: "second", status: "canceled", logs: [{ message: "From Second." }] };
    master.admin.upsertExternalRun(mainRun);
    master.admin.upsertExternalRun({ id: "queued-run", name: "Queued on Main", status: "queued" });
    master.admin.upsertExternalRun({ ...secondRun, status: "failed", error: "Master stopped receiving updates." });
    first.admin.upsertExternalRun(firstRun);
    second.admin.upsertExternalRun(secondRun);
    const telemetry = { runId: firstRun.id, nodeId: "first", samples: [{ stage: "inference" }] };
    await first.cluster.telemetry.writeCompressed(firstRun.id, zlib.gzipSync(JSON.stringify(telemetry)));
    const ownTelemetry = { runId: mainRun.id, nodeId: "main", samples: [{ stage: "download" }] };
    await master.cluster.telemetry.writeCompressed(mainRun.id, zlib.gzipSync(JSON.stringify(ownTelemetry)));
    assert.equal((await call(master.cluster, "GET", "/api/cluster/history/main-run?nodeId=first")).status, 401);

    for (let pass = 0; pass < 3; pass += 1) {
      await first.cluster.registerWithMaster();
      await second.cluster.registerWithMaster();
    }
    const expectedIds = ["first-run", "main-run", "queued-run", "second-run"];
    for (const node of [master, first, second]) {
      const status = await node.cluster.status();
      assert.deepEqual(status.runs.map((run) => run.id).sort(), expectedIds);
      assert.deepEqual((await call(node.cluster, "GET", "/api/admin/runs/first-run/telemetry")).body, telemetry);
      assert.deepEqual((await call(node.cluster, "GET", "/api/admin/runs/main-run/telemetry")).body, ownTelemetry);
      const recovered = status.runs.find((run) => run.id === "second-run");
      assert.equal(recovered.logs[0].message, "From Second.");
      assert.equal(recovered.status, "canceled");
      assert.equal(status.runs.find((run) => run.id === "main-run").telemetry.available, true);
    }
    assert.equal((await first.cluster.status()).activeRuns.length, 0);
    assert.deepEqual(first.admin.state.runs.map((run) => run.id), ["first-run"], "replicas stay out of local execution state");
    assert.ok((await master.cluster.status()).nodes.every((node) => node.historySync.synced));

    const firstRename = await call(second.cluster, "PATCH", "/api/admin/runs/first-run", { name: "Renamed from Second" });
    assert.equal(firstRename.body.run.name, "Renamed from Second");
    await first.cluster.sendRunToMaster(first.admin.historyRun(firstRun.id), false, true);
    assert.equal(master.admin.historyRun(firstRun.id).name, "Renamed from Second");
    const pinMain = await call(first.cluster, "PUT", "/api/admin/runs/main-run/pin", { pinned: true });
    const pinFirst = await call(second.cluster, "PUT", "/api/admin/runs/first-run/pin", { pinned: true });
    assert.ok(pinFirst.body.historyPin > pinMain.body.historyPin);
    assert.equal((await master.cluster.status()).nodes.find((node) => node.id === "second").historySync.synced, false);
    await first.cluster.registerWithMaster();
    await second.cluster.registerWithMaster();
    for (const node of [master, first, second]) {
      const { runs } = await node.cluster.status();
      assert.equal(runs.find((run) => run.id === "first-run").name, "Renamed from Second");
      assert.deepEqual(runs.filter((run) => run.historyPin).sort((a, b) => b.historyPin - a.historyPin).map((run) => run.id),
        ["first-run", "main-run"]);
    }
    await first.cluster.registerWithMaster();
    await second.cluster.registerWithMaster();
    assert.ok((await master.cluster.status()).nodes.every((node) => node.historySync.synced));

    second.close();
    second = openNode("second", 3);
    const offline = await second.cluster.status();
    assert.equal(offline.nodes[0].historySync.offline, true);
    assert.equal(offline.runs.find((run) => run.id === "first-run").name, "Renamed from Second");
    assert.deepEqual((await call(second.cluster, "GET", "/api/admin/runs/first-run/telemetry")).body, telemetry);

    assert.equal((await call(first.cluster, "DELETE", "/api/admin/runs/main-run", {})).status, 200);
    assert.equal((await call(first.cluster, "PUT", "/api/admin/runs/first-run/pin", { pinned: false })).status, 200);
    await first.cluster.registerWithMaster();
    await second.cluster.registerWithMaster();
    for (const node of [master, first, second]) {
      const { runs } = await node.cluster.status();
      assert.equal(runs.some((run) => run.id === "main-run"), false);
      assert.equal(runs.find((run) => run.id === "first-run").historyPin, null);
      assert.equal(node.cluster.telemetry.has(mainRun.id), false);
    }
  } finally {
    global.fetch = originalFetch;
    master?.close();
    first?.close();
    second?.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
}

async function testSnapshotSync() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "digital-twin-snapshot-sync-"));
  const nodes = [];
  const prepared = "prepared-graphcast-small-1deg.nc";
  const first = "20261101T0000Z";
  const second = "20261112T0000Z";
  const fresh = "20261123T0000Z";

  async function openNode(id, slot, masterUrl = null) {
    const projectRoot = path.join(root, id);
    const publishRoot = path.join(projectRoot, "published");
    const admin = new AdminService({ projectRoot, publishRoot });
    const server = http.createServer((request, response) => {
      const pathname = new URL(request.url, "http://local").pathname;
      cluster.handleRequest(request, response, pathname).then((handled) => {
        if (!handled) response.writeHead(404).end();
      }).catch((error) => response.writeHead(500).end(error.message));
    });
    const url = () => `http://127.0.0.1:${server.address().port}`;
    const cluster = new ClusterService({ projectRoot, publishRoot, adminService: admin, publicUrl: url });
    cluster.profile = { id, slot, name: id, role: masterUrl ? "slave" : "master", serverModel: "XE130c M8", config: ["cpu_12c"], masterUrl };
    await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
    const node = { id, url, cluster, admin, server };
    nodes.push(node);
    return node;
  }

  function writeSnapshot(node, id) {
    const directory = path.join(node.admin.workDir, id);
    fs.mkdirSync(directory, { recursive: true });
    for (const file of [prepared, "pressure.nc", "surface.nc", "precipitation-hourly.nc"]) {
      fs.writeFileSync(path.join(directory, file), `${id} ${file}\n`);
    }
  }

  async function syncUntil(master, condition) {
    for (let pass = 0; pass < 24; pass++) {
      await master.cluster.snapshots.refresh();
      await Promise.all([...master.cluster.snapshots.rawTransfers.values()]);
      await Promise.all([...master.cluster.snapshots.downloads.transfers.values()].map(({ task }) => task));
      if (condition()) return;
    }
    assert.fail("Snapshot sync did not converge.");
  }

  try {
    const master = await openNode("master", 1);
    const a = await openNode("worker-a", 2, master.url());
    const b = await openNode("worker-b", 3, master.url());
    const c = await openNode("worker-c", 4, master.url());
    writeSnapshot(a, first);
    writeSnapshot(b, second);
    assert.equal(c.cluster.snapshotReady(c.id), false);
    for (const worker of [a, b, c]) await worker.cluster.registerWithMaster();
    await syncUntil(master, () => c.cluster.snapshotReady(c.id));
    assert.equal(c.cluster.snapshotReady(c.id), true);
    assert.equal(c.cluster.snapshots.summary(c.id).prepared, 2);
    assert.ok(c.cluster.snapshots.summary(c.id).complete < 2);
    await syncUntil(master, () => nodes.every((node) => master.cluster.snapshots.summary(node.id).complete === 2));
    const fixtures = [first, second];
    for (const node of nodes) {
      for (const id of fixtures) {
        assert.equal(fs.readFileSync(path.join(node.admin.workDir, id, prepared), "utf8"), `${id} ${prepared}\n`);
      }
    }

    const favorite = { name: "Beryl", type: "hurricane" };
    const favoritePath = (node, id) => `/api/admin/nodes/${node.id}/snapshots/${id}/favorite`;
    const nodeFavorite = (node, id) => node.cluster.snapshots.rows(node.id, true).find((row) => row.id === id)?.favorite;
    assert.equal((await call(a.cluster, "PUT", favoritePath(a, first), { favorite: { name: "  ", type: "hurricane" } })).status, 400);
    assert.equal((await call(a.cluster, "PUT", favoritePath(a, fresh), { favorite })).status, 404);
    assert.deepEqual((await call(a.cluster, "PUT", favoritePath(a, first), { favorite })).body, { favorite });
    await syncUntil(master, () => nodes.every((node) => nodeFavorite(node, first)?.name === favorite.name));
    const stormContext = { ...favorite, location: "Windward Islands", highlightDate: "2026-11-11", event: "peak-winds" };
    const outsideWindow = { ...stormContext, highlightDate: "2026-11-12" };
    assert.match((await call(a.cluster, "PUT", favoritePath(a, first), { favorite: outsideWindow })).body.error, /within the snapshot window/);
    master.cluster.registry.get(c.id).lastSeen = null;
    assert.deepEqual((await call(b.cluster, "PUT", favoritePath(b, first), { favorite: stormContext })).body, { favorite: stormContext });
    await syncUntil(master, () => [master, a, b].every((node) => nodeFavorite(node, first)?.highlightDate === stormContext.highlightDate));
    for (const node of [master, a, b]) assert.deepEqual(nodeFavorite(node, first), stormContext);
    assert.deepEqual(nodeFavorite(c, first), favorite);
    await c.cluster.registerWithMaster();
    await syncUntil(master, () => nodeFavorite(c, first)?.highlightDate === stormContext.highlightDate);
    assert.deepEqual(nodeFavorite(c, first), stormContext);

    master.cluster.registry.get(c.id).lastSeen = null;
    assert.equal((await call(b.cluster, "DELETE", favoritePath(b, first), {})).status, 200);
    await syncUntil(master, () => [master, a, b].every((node) => !nodeFavorite(node, first)));
    assert.deepEqual(nodeFavorite(c, first), stormContext);
    await c.cluster.registerWithMaster();
    await syncUntil(master, () => !nodeFavorite(c, first));
    assert.ok(fs.existsSync(path.join(c.admin.workDir, first, prepared)), "removing a favorite keeps its snapshot");
    assert.equal((await call(master.cluster, "PUT", favoritePath(master, first), { favorite })).status, 200);

    async function reserve(worker, runId, id, inference = false) {
      const env = worker.cluster.snapshotEnvironment();
      const response = await fetch(env.FORECAST_SNAPSHOT_COORDINATOR, {
        method: "POST", headers: { Authorization: `Bearer ${env.FORECAST_SNAPSHOT_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ runId, id, inference }),
      });
      assert.equal(response.status, 200);
      return (await response.json()).action;
    }
    const permissions = await Promise.all([reserve(a, "a-download", fresh), reserve(b, "b-download", fresh)]);
    assert.deepEqual(permissions.toSorted(), ["download", "wait"]);
    const origin = permissions[0] === "download" ? a : b;
    const peer = origin === a ? b : a;
    writeSnapshot(origin, fresh);
    await syncUntil(master, () => nodes.every((node) => master.cluster.snapshots.summary(node.id).complete === 3));
    assert.equal(await reserve(peer, peer === a ? "a-download" : "b-download", fresh), "reuse");
    assert.equal(await reserve(c, "c-inference", first, true), "reuse");
    await assert.rejects(master.cluster.snapshots.remove(first), { code: "SNAPSHOT_IN_USE" });
    master.admin.state.runs.push({ id: "c-inference", status: "complete" });
    await master.cluster.snapshots.refresh();

    const cEntry = master.cluster.registry.get(c.id);
    cEntry.lastSeen = null;
    await master.cluster.nodeSnapshots(b.id, first, true);
    assert.equal(master.cluster.snapshots.catalog.state.favorites[first], undefined);
    assert.ok(fs.existsSync(path.join(c.admin.workDir, first, prepared)));
    assert.equal(fs.existsSync(path.join(master.admin.workDir, first, prepared)), false);
    await syncUntil(master, () => [a, b].every((node) => !fs.existsSync(path.join(node.admin.workDir, first, prepared))));
    await c.cluster.registerWithMaster();
    await syncUntil(master, () => !fs.existsSync(path.join(c.admin.workDir, first, prepared)));
    assert.deepEqual(master.cluster.snapshots.rows(c.id, true).map((row) => row.id), [fresh, second]);

    let downloads = master.cluster.snapshots.downloads;
    const downloadPath = "/api/admin/snapshot-downloads";
    master.cluster.calendarCoverage = async () => ({ start: "2026-01-01T00:00:00Z", end: "2026-11-26T00:00:00Z" });
    const children = new Map();
    master.admin.spawnSnapshotDownload = (initializationTime, workDir) => {
      const key = path.basename(workDir);
      const child = new EventEmitter();
      child.stdout = new PassThrough();
      child.stderr = new PassThrough();
      child.kill = (signal) => child.emit("close", null, signal);
      children.set(key, { child, initializationTime, workDir });
      return child;
    };
    const start = (date, tag) => call(master.cluster, "POST", downloadPath, { date, favorite: tag });
    const stop = (key) => call(master.cluster, "DELETE", `${downloadPath}/${key}`, {});
    const snapshots = () => call(master.cluster, "GET", `/api/admin/nodes/${master.id}/snapshots?detail=1`);

    assert.equal((await call(a.cluster, "POST", downloadPath, { date: "2026-11-24" })).status, 400);
    assert.equal((await call(master.cluster, "POST", downloadPath, { date: "2026-11-24" }, { origin: "https://other.example" })).status, 400);
    assert.equal((await start("2026-11-27")).status, 400);
    assert.match((await start("2026-01-01")).body.error, /January 1/);
    const downloadFavorite = { ...favorite, location: "Windward Islands", highlightDate: "2026-11-27", event: "landfall" };
    const firstDownload = await start("2026-11-24", downloadFavorite);
    const secondDownload = await start("2026-11-25", { name: "Yagi", type: "typhoon" });
    assert.equal(firstDownload.status, 202);
    assert.equal(secondDownload.status, 202);
    const complete = firstDownload.body.download;
    const canceled = secondDownload.body.download;
    assert.notEqual(complete.key, canceled.key);
    assert.ok(Number.isFinite(Date.parse(complete.startedAt)));
    assert.deepEqual((await start("2026-11-24")).body.download, complete);
    assert.deepEqual((await start("2026-11-24", downloadFavorite)).body.download, complete);
    assert.equal((await start("2026-11-24", { ...downloadFavorite, event: "heavy-rainfall" })).status, 409);
    assert.equal(children.size, 1, "only one date starts a CDS worker");
    assert.equal(children.get(complete.key).initializationTime, "2026-11-24T00:00:00Z");
    const pending = (await snapshots()).body;
    assert.equal(pending.downloads.length, 2);
    assert.equal(pending.downloads.find(({ key }) => key === complete.key).startedAt, complete.startedAt);
    assert.ok(Date.parse(pending.serverTime) >= Date.parse(complete.startedAt));
    assert.equal(pending.snapshots.some(({ id }) => id === complete.id), false);
    assert.equal(master.cluster.snapshots.catalog.state.favorites[complete.id], undefined);
    assert.equal(master.admin.activeProcess, null);
    assert.equal(master.cluster.snapshotReady(a.id, "2026-11-23"), true);
    assert.equal(await reserve(a, "wait-download", complete.id), "wait");
    const uploadPath = "/api/admin/snapshot-uploads";
    assert.equal((await call(master.cluster, "POST", uploadPath, { date: "2026-11-24" })).status, 409);
    const parallelUpload = await call(master.cluster, "POST", uploadPath, { date: "2026-11-26" });
    assert.equal(parallelUpload.status, 201);
    assert.equal((await start("2026-11-26")).status, 409);
    assert.equal((await stop(parallelUpload.body.upload.key)).status, 404);
    assert.equal((await call(master.cluster, "DELETE", `${uploadPath}/${parallelUpload.body.upload.key}`, {})).status, 200);

    const early = (await start("2026-11-26")).body.download;
    assert.equal(children.has(early.key), false);
    assert.equal((await stop(early.key)).status, 200);
    assert.equal((await stop(early.key)).status, 404);

    const firstWorker = children.get(complete.key);
    firstWorker.child.stdout.write("pressure-waiting\n");
    fs.mkdirSync(firstWorker.workDir, { recursive: true });
    const checkpoint = path.join(firstWorker.workDir, "pressure.json");
    fs.writeFileSync(checkpoint, '{"job_id":"cds-pressure-1"}');
    const stopped = downloads.processes.get(complete.key).done;
    downloads.close();
    await stopped;
    downloads = new downloads.constructor(master.cluster.snapshots);
    master.cluster.snapshots.downloads = downloads;
    downloads.recover();
    assert.notEqual(children.get(complete.key).child, firstWorker.child);
    assert.equal(children.get(complete.key).workDir, firstWorker.workDir);
    assert.equal(JSON.parse(fs.readFileSync(checkpoint, "utf8")).job_id, "cds-pressure-1");
    assert.equal(downloads.downloadCards().find(({ key }) => key === complete.key).stage, "pressure-waiting");
    assert.equal(children.has(canceled.key), false, "queued dates wait while the active one resumes");

    const preexisting = path.join(a.admin.workDir, canceled.id, "surface.nc");
    fs.mkdirSync(path.dirname(preexisting), { recursive: true });
    fs.writeFileSync(preexisting, "pre-existing raw file");
    master.cluster.registry.get(c.id).lastSeen = null;
    for (const download of [complete, canceled]) {
      const { child, workDir } = children.get(download.key);
      writeSnapshot({ admin: { workDir } }, download.id);
      const processing = downloads.processes.get(download.key).done;
      child.emit("close", 0);
      await processing;
    }
    const canceledStage = path.join(a.admin.workDir, ".snapshot-transfers", canceled.key);
    await syncUntil(master, () => [master, a, b].every(({ admin }) => fs.existsSync(path.join(admin.workDir, complete.id, prepared)))
      && fs.existsSync(path.join(canceledStage, canceled.id, prepared)));
    assert.equal(fs.existsSync(path.join(c.admin.workDir, complete.id, prepared)), false);
    assert.equal((await snapshots()).body.downloads.some(({ id }) => id === complete.id), false);
    await syncUntil(master, () => [master, a, b].every((node) => nodeFavorite(node, complete.id)?.name === favorite.name));
    for (const node of [master, a, b]) assert.deepEqual(nodeFavorite(node, complete.id), downloadFavorite);
    assert.equal((await call(master.cluster, "GET", "/api/admin/status")).body.snapshotDownloads
      .find(({ key }) => key === complete.key).stage, "complete");
    master.cluster.snapshots.catalog.state.downloadResults[complete.key].completedAt = Date.now() - 20_000;
    assert.equal(downloads.downloadCards().some(({ key }) => key === complete.key), false);
    assert.equal(await reserve(a, "wait-download", complete.id), "reuse");
    assert.equal((await stop(complete.key)).status, 404);
    assert.equal((await start("2026-11-24")).status, 409);
    assert.equal((await stop(canceled.key)).status, 200);
    await syncUntil(master, () => !fs.existsSync(canceledStage));
    assert.equal(master.cluster.snapshots.catalog.state.favorites[canceled.id], undefined);
    assert.equal(fs.readFileSync(preexisting, "utf8"), "pre-existing raw file");
    assert.equal(fs.existsSync(children.get(canceled.key).workDir), false);
    assert.equal(fs.existsSync(path.join(a.admin.workDir, canceled.id, prepared)), false);
    assert.equal((await snapshots()).body.downloads.length, 0);
    await c.cluster.registerWithMaster();
    await syncUntil(master, () => fs.existsSync(path.join(c.admin.workDir, complete.id, "precipitation-hourly.nc")));
    assert.deepEqual(nodeFavorite(c, complete.id), downloadFavorite);
    assert.equal(downloads.list().length, 0);
  } finally {
    for (const { admin, cluster, server } of nodes) {
      cluster.close();
      admin.close();
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    }
    fs.rmSync(root, { recursive: true, force: true });
  }
}

async function main() {
  assert.equal(normalizeMasterUrl("192.168.1.10:8090"), "http://192.168.1.10:8090");
  assert.equal(computeDeviceFor("cpu_32c"), "cpu");
  assert.equal(computeDeviceFor("gpu_l4"), "gpu_l4");
  assert.equal(computeDeviceFor("gpu_rtx_pro_4500"), "gpu_rtx_pro_4500");
  assert.throws(() => validateProfile({ role: "slave", name: "Edge", serverModel: "XE130c M8", config: ["cpu_12c"] }), /Master server/);
  assert.deepEqual([1, 2, 3, 4, 5].map((slot) => occupiedSlots("XE150c M8", slot).map(({ number }) => number)),
    [[1, 2], [2, 3], [], [4, 5], []]);

  const root = fs.mkdtempSync(path.join(os.tmpdir(), "digital-twin-cluster-test-"));
  try {
    const publishRoot = path.join(root, "published");
    fs.mkdirSync(publishRoot, { recursive: true });
    const admin = new FakeAdminService();
    const master = new ClusterService({ projectRoot: root, publishRoot, adminService: admin, publicUrl: () => "http://127.0.0.1:8080" });
    try {
      assert.equal(master.isConfigured(), false, "saved profiles must still require confirmation for each process start");
      const masterSetup = { role: "master", name: "Primary", serverModel: "XE150c M8", config: ["cpu_20c", "gpu_l4"] };
      assert.equal((await call(master, "PUT", "/api/node/config", masterSetup)).status, 400, "new node setup requires a slot");
      assert.equal((await call(master, "PUT", "/api/node/config", { ...masterSetup, slot: 5 })).status, 400);
      const configured = await call(master, "PUT", "/api/node/config", { ...masterSetup, slot: 4 });
      assert.equal(configured.status, 200);
      assert.equal(configured.body.profile.slot, 4);
      assert.equal(JSON.parse(fs.readFileSync(master.profilePath, "utf8")).slot, 4);
      const slaveProfile = { id: "slave-1", role: "slave", name: "Edge 1", serverModel: "XE130c M8", slot: 1, config: ["cpu_12c", "gpu_amd"], masterUrl: "http://127.0.0.1:8080" };
      const heartbeatTelemetry = {
        sampledAt: new Date().toISOString(),
        cpu: { model: "AMD EPYC", logicalCores: 24, utilizationPercent: 42, temperatureC: 58 },
        memory: { usedBytes: 64, totalBytes: 128, utilizationPercent: 50 },
        gpus: [{ id: "gpu-1", vendor: "amd", name: "R9700", utilizationPercent: 75, memoryPercent: 60, temperatureC: 70 }],
      };
      const registered = await call(master, "POST", "/api/cluster/register", { profile: slaveProfile, baseUrl: "http://127.0.0.1:8081", pipeline: { ready: true }, telemetry: heartbeatTelemetry });
      assert.equal(registered.status, 200);
      assert.ok(registered.body.token);
      const collision = await call(master, "POST", "/api/cluster/register", {
        profile: { ...slaveProfile, slot: 5 },
        baseUrl: "http://127.0.0.1:8081",
      });
      assert.equal(collision.status, 400);
      assert.equal(collision.body.code, "SLOT_OCCUPIED");
      assert.match(collision.body.error, /slot 5 is assigned to Primary/);
      assert.equal((await call(master, "PUT", "/api/node/config", { ...masterSetup, slot: 1 })).status, 400);
      const nodes = await master.status();
      assert.deepEqual(nodes.nodes.map((node) => node.name), ["Primary", "Edge 1"]);
      assert.deepEqual(nodes.nodes.map((node) => node.slot), [4, 1]);
      assert.equal(nodes.nodes[1].telemetry.cpu.utilizationPercent, 42);
      assert.deepEqual(master.validateCompute(nodes.nodes[1], "gpu_amd"), { computeConfig: "gpu_amd", computeDevice: "gpu_amd" });
      const moved = await call(master, "POST", "/api/cluster/register", {
        profile: { ...slaveProfile, slot: 2 },
        baseUrl: "http://127.0.0.1:8081",
      });
      assert.equal(moved.body.token, registered.body.token);
      const legacyHeartbeat = await call(master, "POST", "/api/cluster/register", {
        profile: { ...slaveProfile, slot: undefined },
        baseUrl: "http://127.0.0.1:8081",
      });
      assert.equal(legacyHeartbeat.status, 200);
      assert.equal((await master.status()).nodes[1].slot, 2, "a legacy heartbeat preserves an existing assignment");
      await assert.rejects(master.startRun("manual", { nodeId: "slave-1", requestedDate: "2026-11-21" }), /needs the date picker update/);
      await call(master, "POST", "/api/cluster/register", {
        profile: { ...slaveProfile, slot: 2 }, baseUrl: "http://127.0.0.1:8081", pipeline: { ready: true, snapshotDates: true },
      });

      const originalFetch = global.fetch;
      let dispatched;
      try {
        global.fetch = async (url, options) => {
          dispatched = { url: String(url), options };
          if (String(url).includes("cds.climate.copernicus.eu")) {
            const latestDate = String(url).endsWith("pressure-levels") ? "2026-11-23" : "2026-11-22";
            return Response.json({ extent: { temporal: { interval: [["1940-01-01T00:00:00Z", `${latestDate}T00:00:00Z`]] } } });
          }
          if (String(url).includes("/api/cluster/snapshots")) {
            assert.equal(options.headers.Authorization, `Bearer ${registered.body.token}`);
            return Response.json(options.method === "DELETE" ? { deleted: "20261110T0000Z" } : { snapshots: admin.snapshots });
          }
          if (String(url).endsWith("/api/cluster/runs/remote-trigger/cancel")) {
            return new Response(JSON.stringify({ run: {
              id: "remote-trigger",
              nodeId: "slave-1",
              nodeName: "Edge 1",
              status: "running",
              cancelRequestedAt: new Date().toISOString(),
              logs: [],
            } }), { status: 202, headers: { "Content-Type": "application/json" } });
          }
          return new Response(JSON.stringify({ run: { id: "remote-trigger", nodeId: "slave-1", nodeName: "Edge 1", status: "queued", logs: [] } }), {
            status: 202,
            headers: { "Content-Type": "application/json" },
          });
        };
        const data = await call(master, "GET", "/api/admin/nodes/slave-1/snapshots?calendar=1");
        assert.equal(data.status, 200);
        assert.equal(data.body.coverage.end, "2026-11-22T00:00:00.000Z");
        assert.equal(data.body.snapshots[0].id, "20261110T0000Z");
        const removed = await call(master, "DELETE", "/api/admin/nodes/slave-1/snapshots/20261110T0000Z", {});
        assert.equal(removed.body.deleted, "20261110T0000Z");
        assert.equal(dispatched.url, "http://127.0.0.1:8081/api/cluster/snapshots/20261110T0000Z");
        let scheduledRun;
        const schedule = { totalRuns: 3, frequency: 2, period: "hour" };
        admin.validateNewSchedule = config => assert.deepEqual(config, schedule);
        admin.beginSchedule = (config, run) => { scheduledRun = { config, run }; };
        const remoteRun = await master.startRun("manual", { nodeId: "slave-1", computeConfig: "gpu_amd", requestedDate: "2026-11-21", steps: 8, name: "Dispatched", schedule });
        assert.equal(remoteRun.id, "remote-trigger");
        assert.equal(scheduledRun.run.id, remoteRun.id, "the master attaches the schedule to the dispatched run");
        assert.equal(JSON.parse(dispatched.options.body).options.schedule, undefined, "the worker does not create a second schedule");
        assert.equal(dispatched.url, "http://127.0.0.1:8081/api/cluster/trigger");
        assert.equal(JSON.parse(dispatched.options.body).options.computeDevice, "gpu_amd");
        assert.equal(JSON.parse(dispatched.options.body).options.requestedDate, "2026-11-21");
        assert.equal(dispatched.options.headers.Authorization, `Bearer ${registered.body.token}`);
        await assert.rejects(
          master.startRun("manual", { nodeId: "slave-1", computeConfig: "gpu_amd", mode: "full", steps: 8 }),
          /already running/,
        );
        const localRun = await master.startRun("manual", { nodeId: master.profile.id, computeConfig: "gpu_l4", mode: "full", steps: 8, name: "Local concurrent run" });
        assert.equal(localRun.id, "local");
        const concurrentStatus = await master.status();
        assert.equal(concurrentStatus.activeRuns.length, 2);
        assert.deepEqual(concurrentStatus.nodes.map((node) => node.active), [true, true]);
        assert.equal(concurrentStatus.activeRuns.find((run) => run.id === "local").elapsedMs, 700);

        const localStop = await call(master, "POST", "/api/admin/runs/local/cancel", {});
        assert.equal(localStop.status, 202);
        assert.equal(localStop.body.run.status, "canceled");
        const remoteStop = await call(master, "POST", "/api/admin/runs/remote-trigger/cancel", {});
        assert.equal(remoteStop.status, 202);
        assert.ok(remoteStop.body.run.cancelRequestedAt);
        assert.equal(dispatched.url, "http://127.0.0.1:8081/api/cluster/runs/remote-trigger/cancel");
        assert.equal(dispatched.options.headers.Authorization, `Bearer ${registered.body.token}`);
      } finally {
        global.fetch = originalFetch;
      }

      for (const run of admin.runs) run.status = "complete";

      const queuedLocal = await call(master, "POST", "/api/admin/runs", {
        queueOnly: true,
        nodeId: master.profile.id,
        computeConfig: "gpu_l4",
        mode: "full",
        steps: 8,
        name: "Queued locally",
      });
      assert.equal(queuedLocal.status, 202);
      assert.equal(queuedLocal.body.run.status, "queued");
      assert.equal((await master.status()).nodes[0].active, true, "a queue reservation must mark its node busy");
      const blockedByQueue = await call(master, "POST", "/api/admin/runs", {
        queueOnly: true,
        nodeId: master.profile.id,
        computeConfig: "gpu_l4",
        mode: "full",
        steps: 8,
      });
      assert.equal(blockedByQueue.status, 409);
      const startedQueue = await call(master, "POST", `/api/admin/runs/${queuedLocal.body.run.id}/start`, {});
      assert.equal(startedQueue.status, 202);
      assert.equal(startedQueue.body.run.status, "running");
      assert.equal(startedQueue.body.run.elapsedMs, 700);
      assert.equal(admin.runs.find((run) => run.id === startedQueue.body.run.id).elapsedMs, undefined);
      startedQueue.body.run.status = "complete";
      admin.runs.find((run) => run.id === startedQueue.body.run.id).status = "complete";

      const updated = await call(master, "PUT", "/api/cluster/runs/run-1", {
        run: { id: "run-1", nodeId: "slave-1", name: "Remote forecast", status: "running", startedAt: new Date(Date.now() + 60_000).toISOString(), logs: [{ at: new Date().toISOString(), source: "stdout", message: "Inference" }] },
        timing: { runId: "run-1", elapsedMs: 21_231 },
      }, { authorization: `Bearer ${registered.body.token}` });
      assert.equal(updated.status, 200);
      assert.equal(admin.runs[0].nodeName, "Edge 1");
      const remoteClock = async () => (await master.status()).activeRuns.find((run) => run.id === "run-1");
      assert.ok((await remoteClock()).elapsedMs >= 21_231);
      const heartbeat = await call(master, "POST", "/api/cluster/register", {
        profile: { ...slaveProfile, slot: 2 },
        baseUrl: "http://127.0.0.1:8081",
        pipeline: { ready: true, active: true },
        timing: { runId: "run-1", elapsedMs: 25_000 },
      });
      assert.equal(heartbeat.status, 200);
      master.recordRunTiming("slave-1", { runId: "run-1", elapsedMs: 22_000 });
      assert.ok((await remoteClock()).elapsedMs >= 25_000, "an older sample must not move the clock backwards");
      master.remoteRunTimings.get("slave-1").receivedAt -= 60_000;
      assert.equal((await remoteClock()).elapsedStale, true);
      assert.equal((await remoteClock()).elapsedMs, 45_000, "stale clock samples stop ticking");

      const telemetryDocument = {
        schemaVersion: 1,
        runId: "run-1",
        nodeId: "slave-1",
        sampleIntervalMs: 2000,
        samples: [{ elapsedMs: 0, stage: "inference", cpu: { utilizationPercent: 50 }, memory: { utilizationPercent: 40 }, gpus: [] }],
        summary: {},
      };
      const telemetryUpload = await call(master, "PUT", "/api/cluster/telemetry/run-1", zlib.gzipSync(JSON.stringify(telemetryDocument)), {
        authorization: `Bearer ${registered.body.token}`,
        "content-type": "application/gzip",
      });
      assert.equal(telemetryUpload.status, 200);
      const telemetryRead = await call(master, "GET", "/api/admin/runs/run-1/telemetry");
      assert.equal(telemetryRead.status, 200);
      assert.equal(telemetryRead.body.samples[0].stage, "inference");

      const slaveAdmin = new FakeAdminService();
      slaveAdmin.runs.push({ id: "slave-local", nodeId: "slave-1", status: "running", logs: [] });
      const slave = new ClusterService({
        projectRoot: root,
        publishRoot,
        adminService: slaveAdmin,
        publicUrl: () => "http://127.0.0.1:8081",
        dataRoot: path.join(root, "slave-admin-data"),
      });
      try {
        slave.profile = slaveProfile;
        slave.masterToken = registered.body.token;
        const headers = { authorization: `Bearer ${registered.body.token}` };
        const coverageRoute = "/api/cluster/source-coverage?nodeId=slave-1";
        assert.equal((await call(master, "GET", coverageRoute)).status, 401);
        const sharedCoverage = await call(master, "GET", coverageRoute, undefined, headers);
        assert.equal(sharedCoverage.body.coverage.end, "2026-11-22T00:00:00.000Z");
        try {
          global.fetch = async (url, options) => {
            assert.equal(String(url), `${slaveProfile.masterUrl}${coverageRoute}`);
            const result = await call(master, "GET", coverageRoute, undefined, { authorization: options.headers.Authorization });
            return Response.json(result.body, { status: result.status });
          };
          const slaveCalendar = await call(slave, "GET", "/api/admin/nodes/slave-1/snapshots?calendar=1");
          assert.deepEqual(slaveCalendar.body.coverage, sharedCoverage.body.coverage);
          assert.equal(slaveCalendar.body.snapshots.length, 1);
          global.fetch = async () => { throw new Error("Master is unreachable"); };
          const offlineCalendar = await call(slave, "GET", "/api/admin/nodes/slave-1/snapshots?calendar=1");
          assert.equal(offlineCalendar.body.coverage, null);
          assert.equal(offlineCalendar.body.snapshots.length, 1);
        } finally {
          global.fetch = originalFetch;
        }
        assert.equal((await call(slave, "GET", "/api/cluster/snapshots")).status, 401);
        assert.equal((await call(slave, "GET", "/api/cluster/snapshots?detail=1", undefined, headers)).body.snapshots.length, 1);
        assert.equal((await call(slave, "DELETE", "/api/cluster/snapshots/20261110T0000Z", undefined, headers)).status, 200);
        assert.equal((await call(slave, "GET", "/api/cluster/snapshots", undefined, headers)).body.snapshots.length, 0);
        const unauthorizedStop = await call(slave, "POST", "/api/cluster/runs/slave-local/cancel", {}, { authorization: "Bearer wrong-token" });
        assert.equal(unauthorizedStop.status, 401);
        const authorizedStop = await call(slave, "POST", "/api/cluster/runs/slave-local/cancel", {}, { authorization: `Bearer ${registered.body.token}` });
        assert.equal(authorizedStop.status, 202);
        assert.equal(authorizedStop.body.run.status, "canceled");
      } finally {
        slave.close();
      }

      const incoming = path.join(master.forecastRoot, "slave-1", ".incoming", "run-1");
      fs.mkdirSync(path.join(incoming, "data", "ui-surface"), { recursive: true });
      fs.writeFileSync(path.join(incoming, "manifest.json"), JSON.stringify({ schemaVersion: "2.0", runId: "forecast-1", uiSurface: { files: [{ path: "data/ui-surface/t+0.bin" }] } }));
      fs.writeFileSync(path.join(incoming, "data", "ui-surface", "t+0.bin"), Buffer.alloc(16));
      const forecastNode = async () => (await call(master, "GET", "/api/nodes")).body.nodes.find((node) => node.id === "slave-1");
      assert.equal((await forecastNode()).forecastRunId, undefined, "staging is invisible to the globe");
      master.completeUploadedForecast("slave-1", "run-1", "forecast-1", "2026-11-28T20:00:00Z");
      const published = await forecastNode();
      assert.equal(published.forecastRunId, "forecast-1");
      assert.equal(published.forecastManifestPath, "models/google-graphcast-small/runs/forecast-1/manifest.json");
      assert.ok(fs.existsSync(path.join(master.forecastRoot, "slave-1", "catalog.json")));
      assert.match(master.resolveForecastPath("/node-forecasts/slave-1/catalog.json"), /catalog\.json$/);
      const delayed = path.join(master.forecastRoot, "slave-1", ".incoming", "run-2");
      fs.mkdirSync(path.join(delayed, "data", "ui-surface"), { recursive: true });
      fs.writeFileSync(path.join(delayed, "manifest.json"), JSON.stringify({ schemaVersion: "2.0", runId: "forecast-2", uiSurface: { files: [{ path: "data/ui-surface/t+0.bin", byteLength: 16 }] } }));
      assert.throws(() => master.completeUploadedForecast("slave-1", "run-2", "forecast-2"), /missing a complete surface frame/);
      fs.writeFileSync(path.join(delayed, "data", "ui-surface", "t+0.bin"), Buffer.alloc(16));
      master.completeUploadedForecast("slave-1", "run-2", "forecast-2", "2026-11-28T19:00:00Z");
      const latest = master.resolveForecastPath("/node-forecasts/slave-1/models/google-graphcast-small/latest/manifest.json");
      assert.equal(JSON.parse(fs.readFileSync(latest, "utf8")).runId, "forecast-1");
      assert.equal((await forecastNode()).forecastRunId, "forecast-1", "an older worker upload cannot replace the published run");
    } finally {
      master.close();
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
  await testHistoryDeletion();
  await testClusterHistoryReplication();
  await testSnapshotSync();
  console.log("Cluster profiles, execution controls, history, telemetry, forecast transfer, and snapshot replication passed.");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
