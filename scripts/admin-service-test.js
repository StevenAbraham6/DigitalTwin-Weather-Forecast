const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { Readable } = require("node:stream");
const { once } = require("node:events");
const { dateAction } = require("../admin/snapshot-dates.js");
const {
  defaultRunName,
  AdminService,
  directoryStats,
  findReusableBaseData,
  nextScheduledTime,
  scheduledRunName,
  validateComputeDevice,
  validateForecastSteps,
  validateRunMode,
  validateRunName,
  validateSchedule,
  validateScheduleNamePrefix,
} = require("../server/admin-service.js");

async function adminRequest(service, method, pathname, body) {
  const request = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]);
  request.method = method;
  request.headers = { "content-type": "application/json", host: "localhost" };
  let status;
  let responseBody;
  const ended = new Promise((resolve) => {
    const response = {
      writeHead(value) { status = value; },
      end(value) { responseBody = JSON.parse(value); resolve(); },
    };
    service.handleRequest(request, response, pathname);
  });
  await ended;
  return { status, body: responseBody };
}

async function main() {
  assert.deepEqual(validateSchedule({ totalRuns: 5, frequency: 2, period: "hour" }), { totalRuns: 5, frequency: 2, period: "hour" });
  assert.throws(() => validateSchedule({ totalRuns: 0, frequency: 1, period: "day" }), /Number of runs/);
  assert.throws(() => validateSchedule({ totalRuns: 5, frequency: 0, period: "day" }), /Frequency/);
  assert.throws(() => validateSchedule({ totalRuns: 5, frequency: 1, period: "year" }), /valid time period/);
  assert.equal(nextScheduledTime({ enabled: true, frequency: 2, period: "hour" }, Date.parse("2026-08-19T00:00:00Z")), "2026-08-19T02:00:00.000Z");
  assert.equal(nextScheduledTime({ enabled: true, frequency: 3, period: "minute" }, Date.parse("2026-08-19T00:00:00Z")), "2026-08-19T00:03:00.000Z");
  assert.equal(nextScheduledTime({ enabled: false, frequency: 1, period: "day" }), null);
  assert.equal(validateRunMode(undefined), "full");
  assert.equal(validateRunMode("inference"), "inference");
  assert.throws(() => validateRunMode("download"), /full or inference/);
  assert.equal(validateComputeDevice(undefined), "cpu");
  assert.equal(validateComputeDevice("gpu_l4"), "gpu_l4");
  assert.equal(validateComputeDevice("gpu_amd"), "gpu_amd");
  assert.equal(validateComputeDevice("gpu_rtx_pro_4500"), "gpu_rtx_pro_4500");
  assert.equal(validateComputeDevice("gpu"), "gpu_l4");
  assert.throws(() => validateComputeDevice("tpu"), /cpu, gpu_l4, gpu_amd, or gpu_rtx_pro_4500/);
  assert.equal(validateForecastSteps(12), 12);
  assert.throws(() => validateForecastSteps(0), /1 to 40/);
  assert.equal(validateScheduleNamePrefix("  Nightly forecast  "), "Nightly forecast");
  assert.throws(() => validateScheduleNamePrefix(" "), /cannot be blank/);
  assert.equal(
    scheduledRunName("Nightly forecast", "2026-08-20T03:15:00.000Z"),
    "Nightly forecast — 2026-08-20 03:15 UTC",
  );
  assert.equal(validateRunName("  Hurricane rerun  "), "Hurricane rerun");
  assert.equal(validateRunName("", "Fallback"), "Fallback");
  assert.throws(() => validateRunName(" "), /cannot be blank/);
  assert.equal(
    defaultRunName("inference", "manual", "2026-08-20T03:15:00.000Z"),
    "Inference run — 2026-08-20 03:15 UTC",
  );

  const root = fs.mkdtempSync(path.join(os.tmpdir(), "digital-twin-admin-test-"));
  try {
    const snapshots = path.join(root, "models", "google-graphcast-small", "runs", "run-1", "data", "ui-surface");
    fs.mkdirSync(snapshots, { recursive: true });
    fs.writeFileSync(path.join(snapshots, "t+0.bin"), Buffer.alloc(16));
    fs.writeFileSync(path.join(snapshots, "t+6.bin"), Buffer.alloc(20));
    fs.writeFileSync(path.join(snapshots, "legacy.json"), Buffer.alloc(4));
    fs.writeFileSync(path.join(root, "catalog.json"), "{}\n");
    const stats = await directoryStats(root);
    assert.deepEqual(stats, { totalBytes: 43, snapshotBytes: 40, snapshotCount: 3, runCount: 1 });

    const workDir = path.join(root, "work");
    const baseDir = path.join(workDir, "20260814T0000Z");
    const basePath = path.join(baseDir, "prepared-graphcast-small-1deg.nc");
    fs.mkdirSync(baseDir, { recursive: true });
    fs.writeFileSync(basePath, "prepared");
    assert.deepEqual(findReusableBaseData(workDir, []), {
      path: basePath,
      initializationTime: "2026-08-14T00:00:00Z",
      sourceRunId: null,
    });
    assert.deepEqual(findReusableBaseData(workDir, [{
      id: "run-1",
      mode: "full",
      initializationTime: "2026-08-14T00:00:00Z",
      baseDataPath: basePath,
    }]), {
      path: basePath,
      initializationTime: "2026-08-14T00:00:00Z",
      sourceRunId: "run-1",
    });

    const inferenceOnly = findReusableBaseData(workDir, [{
      id: "inference-1",
      mode: "inference",
      initializationTime: "2026-08-14T00:00:00Z",
      baseDataPath: basePath,
    }]);
    assert.equal(inferenceOnly.sourceRunId, null);

    const emptyProject = path.join(root, "empty-project");
    const fakePython = path.join(emptyProject, "pipeline", ".venv", "bin", "python");
    fs.mkdirSync(path.dirname(fakePython), { recursive: true });
    fs.writeFileSync(fakePython, "");
    const service = new AdminService({ projectRoot: emptyProject, publishRoot: path.join(emptyProject, "forecasts") });
    try {
      assert.equal(service._pythonCommand("cpu"), fakePython);
      assert.equal(
        service._pythonCommand("gpu_amd"),
        path.join(emptyProject, "pipeline", ".venv-amd", "bin", "python"),
      );
      assert.throws(
        () => service.startRun("manual", { mode: "full", computeDevice: "gpu_amd", steps: 8 }),
        /npm run pipeline:setup:amd/,
      );
      assert.equal(service._pythonCommand("gpu_rtx_pro_4500"), path.join(emptyProject, "pipeline", ".venv-rtx-pro-4500", "bin", "python"));
      assert.throws(() => service.startRun("manual", { mode: "full", computeDevice: "gpu_rtx_pro_4500", steps: 8 }), /pipeline:setup:rtx-pro-4500/);
      const timingRun = { inferenceTimings: [] };
      service._applyEvent(timingRun, {
        type: "inference_timing",
        name: "jaxCompilation",
        label: "JAX lower and compile",
        durationMs: 1234,
      });
      assert.deepEqual(timingRun.inferenceTimings, [{
        name: "jaxCompilation",
        label: "JAX lower and compile",
        durationMs: 1234,
      }]);
      service._applyEvent(timingRun, {
        type: "inference_timing",
        name: "jaxCompilation",
        label: "JAX lower and compile",
        durationMs: 1500,
      });
      assert.equal(timingRun.inferenceTimings.length, 1);
      assert.equal(timingRun.inferenceTimings[0].durationMs, 1500);

      assert.throws(
        () => service.startRun("manual", { mode: "inference", steps: 8 }),
        /requires base data from a previous full pipeline run/,
      );
      assert.equal(service.state.runs.length, 0);
      const scheduled = { totalRuns: 3, frequency: 2, period: "minute" };
      const first = { id: "scheduled-first", status: "queued", startedAt: null, nodeId: "local", requestedDate: "2026-08-14", name: "Test", steps: 8, computeDevice: "cpu" };
      service.beginSchedule(scheduled, first);
      assert.equal(service.state.schedule.nextRunAt, null, "queue time does not start the clock");
      await service._tickSchedule();
      assert.equal(service.state.schedule.startedRuns, 0);
      first.startedAt = "2026-08-19T00:00:00.000Z";
      first.status = "running";
      service.observeScheduledFirstRun(first);
      assert.equal(service.state.schedule.nextRunAt, "2026-08-19T00:02:00.000Z");
      let attempts = 0;
      service.onScheduleRun = async (trigger, options) => {
        assert.equal(trigger, "scheduled");
        assert.equal(options.requestedDate, "2026-08-14");
        attempts++;
        if (attempts === 1) throw new Error("node busy");
        return { startedAt: "2026-08-19T00:05:00.000Z" };
      };
      await service._tickSchedule();
      assert.equal(service.state.schedule.startedRuns, 1, "a busy node does not consume a run");
      assert.equal(service.state.schedule.lastError, "node busy");
      await service._tickSchedule();
      assert.equal(service.state.schedule.startedRuns, 2);
      assert.equal(service.state.schedule.nextRunAt, "2026-08-19T00:07:00.000Z", "frequency follows the actual start");
      await service._tickSchedule();
      assert.equal(service.state.schedule.startedRuns, 3);
      assert.equal(service.state.schedule.enabled, false, "the schedule ends after its final run starts");
      service.beginSchedule({ totalRuns: 1, frequency: 1, period: "hour" }, first);
      assert.equal(service.state.schedule.enabled, false, "a one-run schedule finishes when the first run starts");
      service.beginSchedule(scheduled, { ...first, id: "cancelled-first", startedAt: null, status: "queued" });
      service.observeScheduledFirstRun({ id: "cancelled-first", status: "canceled", startedAt: null });
      assert.equal(service.state.schedule.enabled, false, "canceling the queued first run stops the schedule");
      service.beginSchedule(scheduled, first);
      assert.throws(() => service.validateNewSchedule(scheduled), /Stop the existing schedule/);
      assert.equal((await adminRequest(service, "PUT", "/api/admin/schedule", { enabled: false })).body.schedule.enabled, false);
      service.onScheduleRun = null;
      const rejectedSchedule = await adminRequest(service, "PUT", "/api/admin/schedule", { enabled: true });
      assert.equal(rejectedSchedule.status, 400);
      service.state.runs.push({
        id: "rename-me",
        name: "Original name",
        mode: "full",
        trigger: "manual",
        status: "complete",
        logs: [],
      });
      const renamed = await adminRequest(service, "PATCH", "/api/admin/runs/rename-me", { name: "  Custom audit name  " });
      assert.equal(renamed.status, 200, JSON.stringify(renamed.body));
      assert.equal(renamed.body.run.name, "Custom audit name");
      const blankName = await adminRequest(service, "PATCH", "/api/admin/runs/rename-me", { name: " " });
      assert.equal(blankName.status, 400);
      assert.equal(service.state.runs[0].name, "Custom audit name");
      const historyEndpoint = "/api/admin/runs/rename-me";
      service.requestHistoryDeletion("rename-me");
      assert.equal((await service.status()).runs[0].historyDeletionPending, true);
      assert.equal((await adminRequest(service, "PATCH", historyEndpoint, { name: "New name" })).status, 409);
      service.finishHistoryDeletion("rename-me");
      assert.equal((await adminRequest(service, "PATCH", historyEndpoint, { name: "New name" })).status, 404);
      service.upsertExternalRun({ ...renamed.body.run, status: "running" });
      assert.deepEqual((await service.status()).runs, [], "late worker reports must not restore deleted entries");
      assert.equal(service.state.runs.length, 0, "deleted history must not retain the full execution record");
      const restarted = new AdminService({ projectRoot: service.projectRoot, publishRoot: service.publishRoot });
      try {
        assert.deepEqual((await restarted.status()).runs, [], "history deletion must survive restart");
      } finally {
        restarted.close();
      }
      service.upsertExternalRun({
        id: "remote-queue",
        nodeId: "remote-node",
        name: "Remote waiting forecast",
        mode: "full",
        computeDevice: "cpu",
        trigger: "manual",
        status: "queued",
        queuedAt: new Date().toISOString(),
        logs: [],
      });
      const queued = service.queueRun("manual", { nodeId: "local-node", mode: "full", computeDevice: "cpu", steps: 8, name: "Waiting forecast" });
      assert.equal(queued.status, "queued");
      assert.equal(queued.startedAt, null);
      assert.throws(() => service.requestHistoryDeletion(queued.id), { code: "RUN_NOT_FINISHED" });
      assert.throws(
        () => service.queueRun("manual", { nodeId: "local-node", mode: "full", computeDevice: "cpu", steps: 8 }),
        /already running/,
      );
      service._recoverInterruptedRuns();
      assert.equal(queued.status, "queued", "intentional queued runs must survive app recovery");
      const canceledQueue = await adminRequest(service, "POST", `/api/admin/runs/${queued.id}/cancel`, {});
      assert.equal(canceledQueue.status, 202);
      assert.equal(canceledQueue.body.run.status, "canceled");
      assert.equal(service.activeProcess, null);
      service.state.runs.find((run) => run.id === "remote-queue").status = "canceled";
      const activeStartedAt = new Date(Date.now() + 60_000).toISOString();
      service.state.runs.unshift(
        { id: "active-1", name: "Active one", mode: "full", computeDevice: "cpu", trigger: "manual", status: "running", startedAt: activeStartedAt, inferenceDurationMs: 18_898, logs: [] },
        { id: "active-2", name: "Active two", mode: "full", computeDevice: "cpu", trigger: "manual", status: "queued", startedAt: activeStartedAt, logs: [] },
      );
      const multiRunStatus = await service.status();
      assert.deepEqual(multiRunStatus.activeRuns.map((run) => run.id), ["active-1", "active-2"]);
      assert.equal(multiRunStatus.currentRun.id, "active-1");
      assert.throws(() => service.requestHistoryDeletion("active-1"), { code: "RUN_NOT_FINISHED" });
      const signals = [];
      service.activeRunId = "active-1";
      service.activeRunStartedAt = performance.now() - 21_231;
      service.activeProcess = { kill(signal) { signals.push(signal); return true; } };
      assert.ok(service.runningElapsedMs("active-1") >= 21_231, "elapsed time follows the stopwatch even if wall-clock timestamps disagree");
      assert.equal(service.runningElapsedMs("active-2"), null);
      const canceled = await adminRequest(service, "POST", "/api/admin/runs/active-1/cancel", {});
      assert.equal(canceled.status, 202);
      assert.ok(canceled.body.run.cancelRequestedAt);
      assert.deepEqual(signals, ["SIGTERM"]);
      const stopped = service.state.runs.find((run) => run.id === "active-1");
      service._finishRun(stopped, null, null);
      assert.equal(stopped.status, "canceled");
      assert.ok(stopped.durationMs >= 21_231);
      assert.equal(stopped.inferenceDurationMs, 18_898);
      assert.equal(service.runningElapsedMs("active-1"), null);
      const repeatedCancel = await adminRequest(service, "POST", "/api/admin/runs/active-1/cancel", {});
      assert.equal(repeatedCancel.status, 409);
      service.state.runs.find((run) => run.id === "active-2").status = "canceled";

      fs.writeFileSync(fakePython, '#!/bin/sh\nprintf "%s\\n" "$@"\n');
      fs.chmodSync(fakePython, 0o700);
      const saveSnapshot = (stamp) => {
        const directory = path.join(service.workDir, stamp);
        fs.mkdirSync(directory, { recursive: true });
        fs.writeFileSync(path.join(directory, "prepared-graphcast-small-1deg.nc"), "prepared");
        fs.writeFileSync(path.join(directory, "pressure.nc"), "raw");
        fs.writeFileSync(path.join(directory, "forecast-8-intervals.nc"), "prior output");
        return directory;
      };
      const november10 = saveSnapshot("20261110T0000Z");
      saveSnapshot("20261122T0000Z");
      const coverage = { start: "1940-01-01T00:00:00Z", end: "2026-11-22T00:00:00Z" };
      const action = (date) => dateAction(service.savedSnapshots(), date, coverage);
      assert.equal(action("2026-11-20").age, 10);
      const legacyInputs = [
        { initializationTime: "2026-11-10T18:00:00Z" },
        { initializationTime: "2026-11-10T00:00:00Z" },
      ];
      assert.equal(dateAction(legacyInputs, "2026-11-11", coverage).snapshot, legacyInputs[1]);
      assert.equal(action("2026-11-21").kind, "download");
      assert.equal(action("2026-12-02").kind, "reuse", "the last day of the fade stays selectable even before CDS release");
      assert.equal(action("2026-12-03").kind, "pending");
      const unreleased = dateAction([], "2026-11-23", coverage);
      assert.equal(unreleased.kind, "pending");
      assert.equal(action("2026-11-23").kind, "reuse", "the same date can reuse a snapshot on a different node");
      const updatedCoverage = { ...coverage, end: "2026-11-23T00:00:00Z" };
      const released = dateAction([], "2026-11-23", updatedCoverage);
      assert.equal(released.kind, "download");
      const outside = action("1940-01-01");
      assert.equal(outside.kind, "outside");
      assert.equal(service.savedSnapshots(true)[1].bytes, 11, "size includes inputs only");
      assert.throws(() => service.queueRun("manual", { requestedDate: "2026-11-31" }), /valid UTC date/);

      assert.throws(() => service.queueRun("manual", { requestedDate: "2026-11-21" }), /No saved snapshot/);
      saveSnapshot("20261121T0000Z");
      const queuedDate = service.queueRun("manual", { requestedDate: "2026-11-21" });
      assert.equal(queuedDate.initializationTime, null);
      service.removeSnapshot("20261121T0000Z");
      assert.throws(() => service.startQueuedRun(queuedDate.id), /No saved snapshot/);
      saveSnapshot("20261121T0000Z");
      assert.equal(action("2026-11-23").snapshot.id, "20261122T0000Z");
      const reusedDate = service.startQueuedRun(queuedDate.id);
      assert.equal(reusedDate.inputAction, "reuse");
      assert.equal(reusedDate.initializationTime, "2026-11-21T00:00:00Z");
      assert.throws(() => service.removeSnapshot("20261121T0000Z"), { code: "SNAPSHOT_IN_USE" });
      await once(service.activeProcess, "close");
      assert.ok(reusedDate.logs.some(({ message }) => message.endsWith("20261121T0000Z/prepared-graphcast-small-1deg.nc")));

      const exactId = "20261121T1200Z";
      saveSnapshot(exactId);
      assert.equal(action("2026-11-21").snapshot.id, "20261121T0000Z", "ordinary date selection still prefers midnight");
      assert.throws(() => service.queueRun("manual", { requestedDate: "2026-11-22", requestedSnapshotId: exactId }), /No saved snapshot/);
      const exact = service.queueRun("manual", { requestedDate: "2026-11-21", requestedSnapshotId: exactId });
      assert.equal(exact.status, "queued");
      service.removeSnapshot(exactId);
      assert.throws(() => service.startQueuedRun(exact.id), /No saved snapshot/, "an exact selection must not fall back to midnight");
      saveSnapshot(exactId);
      assert.equal(service.startQueuedRun(exact.id).initializationTime, "2026-11-21T12:00:00Z");
      await once(service.activeProcess, "close");
      assert.ok(exact.logs.some(({ message }) => message.endsWith(`${exactId}/prepared-graphcast-small-1deg.nc`)));
      service.removeSnapshot(exactId);

      service.removeSnapshot("20261121T0000Z");
      assert.equal(action("2026-11-21").kind, "download");
      assert.throws(() => service.startRun("manual", { requestedDate: "2026-11-21" }), /No saved snapshot/);

      assert.throws(() => service.removeSnapshot("../published"), { code: "BAD_SNAPSHOT" });
      service.removeSnapshot("20261110T0000Z");
      assert.equal(action("2026-11-20").kind, "download");
      assert.deepEqual(fs.readdirSync(november10), ["forecast-8-intervals.nc"]);
    } finally {
      service.close();
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
  console.log("Admin run controls, cancellation lifecycle, schedule validation, and storage accounting passed.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
