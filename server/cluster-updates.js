const crypto = require("node:crypto");
const path = require("node:path");
const {
  CLUSTER_UPDATER_PROTOCOL, commitPattern, currentRelease, listBranches, prepareRelease,
  validateTarget, updateRoot, readState, writeState,
} = require("../scripts/cluster-updater.cjs");

const ONLINE_MS = 25_000;
const OPERATION_MS = 240_000;
const ACTIVE_PHASES = new Set(["preparing", "workers", "master", "verifying", "recovering"]);
const WORKER_PHASES = new Set(["preparing", "prepared", "restarting", "updated", "failed"]);
const LEASE_PATTERN = /^[a-f0-9-]{36}$/;
const LEASE_HISTORY_LIMIT = 32;

function processAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; }
  catch (error) { return error.code !== "ESRCH"; }
}

class ClusterUpdates {
  constructor(cluster) {
    this.cluster = cluster;
    this.root = cluster.projectRoot;
    this.file = path.join(cluster.dataRoot, "cluster-software.json");
    this.attemptFile = path.join(updateRoot(this.root), "attempt.json");
    this.release = currentRelease(this.root);
    this.managed = Boolean(process.send && process.env.CLUSTER_UPDATER_PROTOCOL === String(CLUSTER_UPDATER_PROTOCOL));
    this.state = readState(this.file, { leases: {}, rollout: null, job: null, local: null });
    this.branches = this.state.branches || {};
    this.checks = new Map((this.state.checks || []).map((check) => [check.branch, check]));
    this.contacts = new Map();
    this.localTask = null;
    this.launchingJob = false;
    this.mismatch = null;
    this.timer = setInterval(() => {
      try { this.advance(); } catch (error) { console.error(`Cluster update: ${error.message}`); }
    }, 1000);
    this.timer.unref();
  }

  close() { clearInterval(this.timer); }
  save() { writeState(this.file, this.state); }
  get rollout() { return this.state.rollout; }
  version() { return { ...this.release, managed: this.managed }; }
  phase(value) { this.rollout.phase = value; this.rollout.phaseAt = Date.now(); this.save(); }
  nodePhase(node, value, error = null) {
    if (node.phase === value && node.error === error) return;
    node.phase = value;
    node.error = error;
    node.phaseAt = Date.now();
    if (value === "pending" && ["preparing", "workers", "verifying"].includes(this.rollout.phase)) node.counted = false;
    this.save();
  }

  maintenance() {
    return ACTIVE_PHASES.has(this.rollout?.phase) || this.rollout?.nodes.some((node) => node.phase === "catching-up");
  }

  jobReport() {
    const job = this.state.job;
    if (job && !job.done && !this.launchingJob && !this.cluster.adminService.activeProcess && !processAlive(job.pid)) {
      this.releaseLocalJob(job);
    }
    return job && { id: job.id, done: job.done, released: this.state.releasedJobs || [] };
  }

  releaseLocalJob(job) {
    job.done = true;
    if (this.cluster.isSlave()) {
      this.state.releasedJobs = [...new Set([...(this.state.releasedJobs || []), job.id])].slice(-LEASE_HISTORY_LIMIT);
    }
    this.save();
  }

  runningJob() {
    if (Object.values(this.cluster.snapshots?.catalog.state.downloads || {}).some(job => job.kind === "upload" && (job.stage !== "error" || job.stopping))) return `${this.cluster.profile.name} (snapshot upload)`;
    if (this.launchingJob || this.cluster.adminService.activeProcess || this.jobReport()?.done === false) return this.cluster.profile.name;
    for (const [id, entry] of this.cluster.registry) {
      if (Object.hasOwn(this.state.leases, id) && this.state.leases[id].active) return entry.profile.name;
      if (entry.software?.active) return entry.profile.name;
    }
    return null;
  }

  assertJobAllowed() {
    if (this.maintenance() || this.localTask || this.workerReport()?.phase === "restarting") {
      throw Object.assign(new Error("Wait for the software update to finish before starting a job."), { code: "UPDATE_RUNNING" });
    }
    if (this.mismatch) throw Object.assign(new Error(this.mismatch.message), { code: "VERSION_MISMATCH" });
  }

  async startJob(start) {
    this.assertJobAllowed();
    if (this.launchingJob || this.cluster.adminService.activeProcess || this.jobReport()?.done === false) {
      throw Object.assign(new Error("This node is already running an execution."), { code: "RUN_ACTIVE" });
    }
    const job = { id: crypto.randomUUID(), done: false, pid: null };
    this.launchingJob = true;
    this.state.job = job;
    try {
      this.save();
      if (this.cluster.isSlave()) await this.cluster.reserveSoftwareJob(job.id, this.state.releasedJobs || []);
      this.assertJobAllowed();
      const run = start();
      job.pid = this.cluster.adminService.activeProcess?.pid || null;
      job.runId = run.id;
      this.save();
      return run;
    } catch (error) {
      if (!this.cluster.adminService.activeProcess) this.releaseLocalJob(job);
      throw error;
    } finally { this.launchingJob = false; }
  }

  finishJob(run) {
    if (this.state.job?.runId !== run.id) return;
    this.releaseLocalJob(this.state.job);
    if (this.cluster.isSlave()) this.cluster.registerWithMaster();
  }

  releaseRemoteJobs(id, reports) {
    const released = this.state.releasedLeases || {};
    const prior = Object.hasOwn(released, id) ? released[id] : [];
    const incoming = Array.isArray(reports) ? reports.slice(-LEASE_HISTORY_LIMIT).filter((lease) => LEASE_PATTERN.test(lease)) : [];
    const recent = [...new Set([...prior, ...incoming])].slice(-LEASE_HISTORY_LIMIT);
    const active = Object.hasOwn(this.state.leases, id) && this.state.leases[id];
    const closed = active?.active && recent.includes(active.id);
    if (closed) this.state.leases[id] = { ...active, active: false };
    if (closed || recent.some((lease) => !prior.includes(lease))) {
      this.state.releasedLeases = { ...released, [id]: recent };
      this.save();
    }
    return recent;
  }

  reserveJob(id, lease, released) {
    if (!LEASE_PATTERN.test(lease || "")) throw new Error("Invalid job reservation.");
    const recent = this.releaseRemoteJobs(id, released);
    this.assertJobAllowed();
    const prior = Object.hasOwn(this.state.leases, id) && this.state.leases[id];
    if (recent.includes(lease) || (prior?.active && prior.id !== lease)) {
      throw new Error("This node is finishing its previous job reservation. Try again shortly.");
    }
    this.state.leases = { ...this.state.leases, [id]: { id: lease, active: true } };
    this.save();
  }

  async check(branch) {
    if (this.rollout?.phase === "complete" && !this.rollout.progressDismissed) {
      this.rollout.progressDismissed = true;
      this.save();
    }
    this.branches = await listBranches(this.root);
    const selected = branch || this.release.branch || (Object.hasOwn(this.branches, "main") ? "main" : Object.keys(this.branches).sort()[0]);
    for (const [name, prior] of this.checks) if (this.branches[name] !== prior.commit) this.checks.delete(name);
    if (selected && Object.hasOwn(this.branches, selected)) {
      this.checks.set(selected, { branch: selected, commit: this.branches[selected], at: new Date().toISOString() });
    }
    this.state.branches = this.branches;
    this.state.checks = [...this.checks.values()];
    this.save();
    return this.status();
  }

  begin(branch, checkedAt, retry = false) {
    if (!this.managed) throw new Error("Start this node with npm run start:managed to install updates.");
    if (!this.release.branch || !this.release.commit) throw new Error("Start managed mode from a named Git branch before the first update.");
    if (this.maintenance()) throw new Error("A software rollout is already in progress.");
    const job = this.runningJob();
    if (job) throw new Error(`A job is running on ${job}. Wait for it to finish before updating.`);
    const checked = retry ? this.rollout?.phase === "failed" && this.rollout.requested : this.checks.get(branch);
    if (!checked || (!retry && checked.at !== checkedAt)) throw new Error("Check for updates on this branch again before starting the rollout.");
    if (checked.commit === this.release.commit) throw new Error("The master is already up to date on this release.");
    const target = { id: crypto.randomUUID(), branch: checked.branch, commit: checked.commit };
    const now = Date.now();
    const nodes = [{ id: this.cluster.profile.id, name: this.cluster.profile.name, counted: true, phase: "waiting", phaseAt: now }];
    for (const [id, entry] of this.cluster.registry) {
      const counted = this.reachable(id);
      nodes.push({ id, name: entry.profile.name, counted, phase: counted ? "waiting" : "pending", phaseAt: now });
    }
    this.state.rollout = { requested: target, target, previous: this.release, phase: "preparing", phaseAt: now, nodes };
    this.save();
    this.advance();
    return this.status();
  }

  reachable(id) { return Date.now() - (this.contacts.get(id) || 0) < ONLINE_MS; }

  expectedDuringRollout(id, commit) {
    return Boolean(this.rollout && ACTIVE_PHASES.has(this.rollout.phase) && this.rollout.target.commit === commit
      && this.rollout.nodes.some((node) => node.id === id));
  }

  recordWorker(entry, body) {
    const id = entry.profile.id;
    const reported = body.software;
    this.contacts.set(id, Date.now());
    entry.software = {
      commit: commitPattern.test(reported?.commit || "") ? reported.commit : null,
      managed: reported?.managed === true,
      active: body.pipeline?.active === true,
    };
    const job = body.softwareJob;
    const released = Array.isArray(job?.released) ? job.released.slice(-LEASE_HISTORY_LIMIT) : [];
    if (job?.done === true) released.push(job.id);
    if (released.length) this.releaseRemoteJobs(id, released);
    const deployment = this.rollout;
    const node = deployment?.nodes.find((item) => item.id === id);
    if (!node) return null;
    const target = node.catchup || deployment.target;
    const report = body.softwareUpdate;
    if (deployment.phase === "recovering" || deployment.phase === "complete" || deployment.rolledBack && deployment.phase === "failed") {
      if (entry.software.commit === target.commit && ["pending", "catching-up", "catchup-failed"].includes(node.phase)) {
        this.nodePhase(node, "complete");
        return null;
      }
      if (node.phase === "pending" && (deployment.phase === "recovering" || (!this.maintenance() && !this.runningJob()))) {
        if (!entry.software.managed) this.nodePhase(node, "catchup-failed", "Start this node in managed mode to update it.");
        else this.nodePhase(node, "catching-up");
      }
      if (node.phase !== "catching-up") return null;
      if (report?.id === target.id && report.phase === "failed") {
        this.nodePhase(node, "catchup-failed", String(report.error || "Update failed.").slice(0, 300));
        return null;
      }
      return { target, action: "catchup" };
    }
    if (!ACTIVE_PHASES.has(deployment.phase) || node.phase === "pending") return null;
    if (entry.software.commit === target.commit) {
      this.nodePhase(node, this.release.commit === target.commit ? "complete" : "updated");
      return null;
    }
    if (report?.id === target.id && WORKER_PHASES.has(report.phase) && report.phase !== "updated") {
      // An apply instruction owns the restarting state until the new process reports back.
      if (node.phase !== "restarting" || report.phase === "failed") {
        this.nodePhase(node, report.phase, report.phase === "failed" ? String(report.error || "Update failed.").slice(0, 300) : null);
      }
    }
    if (!entry.software.managed) {
      this.nodePhase(node, "failed", "Start this node in managed mode to update it.");
      return null;
    }
    if (deployment.phase === "preparing" && ["waiting", "preparing"].includes(node.phase)) return { target, action: "prepare" };
    if (deployment.phase === "workers" && node.phase === "restarting") return { target, action: "apply" };
    return null;
  }

  local(target, phase, error = null) {
    this.state.local = { id: target.id, phase, error };
    this.save();
  }

  workerReport() {
    const local = this.state.local;
    if (!local) return null;
    const attempt = readState(this.attemptFile);
    if (attempt?.target.id === local.id) {
      if (attempt.status === "failed") return { ...local, phase: "failed", error: attempt.message };
      if (attempt.status === "applied") return { ...local, phase: "updated" };
    }
    return local;
  }

  prepare(target) {
    this.local(target, "preparing");
    this.localTask = prepareRelease(this.root, target, this.release).then(
      () => this.local(target, "prepared"),
      (error) => this.local(target, "failed", error.message),
    ).finally(() => { this.localTask = null; });
  }

  apply(target) {
    this.local(target, "restarting");
    process.send({ type: "cluster-deploy", target });
  }

  receive(directive) {
    if (!directive || !this.managed || this.localTask || this.launchingJob || this.cluster.adminService.activeProcess || this.jobReport()?.done === false) return;
    const { target, action } = directive;
    validateTarget(target);
    if (this.release.commit === target.commit) return;
    const report = this.workerReport();
    if (report?.id === target.id) {
      if (report.phase === "prepared" && ["apply", "catchup"].includes(action)) this.apply(target);
      else if (report.phase === "preparing") this.prepare(target);
      return;
    }
    if (["prepare", "catchup"].includes(action) || action === "apply") this.prepare(target);
  }

  fail(message) {
    this.rollout.error = message;
    this.phase("failed");
  }

  advance() {
    if (!this.cluster.isMaster() || !this.rollout) return;
    const deployment = this.rollout;
    const { phase, target, nodes } = deployment;
    const [master, ...workers] = nodes;
    const now = Date.now();
    if (["complete", "recovering"].includes(phase) || deployment.rolledBack && phase === "failed") {
      for (const node of workers.filter((item) => item.phase === "catching-up")) {
        if (!this.reachable(node.id) && now - node.phaseAt > ONLINE_MS) this.nodePhase(node, "pending");
        else if (now - node.phaseAt > OPERATION_MS) this.nodePhase(node, "catchup-failed", "This node did not finish updating in time.");
      }
      const waitingForRecovery = workers.some((node) => node.phase === "catching-up" || node.phase === "pending"
        && (this.reachable(node.id) || node.counted && now - deployment.phaseAt < ONLINE_MS));
      if (phase === "recovering" && !waitingForRecovery) {
        this.phase("failed");
      }
      return;
    }
    if (!ACTIVE_PHASES.has(phase)) return;
    if (phase === "master") {
      const report = this.workerReport();
      if (this.release.commit === target.commit && report?.phase === "updated") {
        this.nodePhase(master, "verifying");
        this.phase("verifying");
      } else if (report?.id === target.id && report.phase === "failed") {
        this.nodePhase(master, "failed", report.error);
        deployment.error = report.error || "The master could not start the new release.";
        deployment.target = { id: crypto.randomUUID(), ...deployment.previous };
        deployment.rolledBack = true;
        for (const node of workers) if (node.phase !== "pending") this.nodePhase(node, "pending");
        this.phase("recovering");
      } else if (now - deployment.phaseAt > OPERATION_MS) {
        const error = "The master did not report that it restarted. Check the updater log.";
        this.nodePhase(master, "failed", error);
        this.fail(error);
      }
      return;
    }
    if (phase === "verifying") {
      for (const node of workers) {
        if (node.phase !== "complete" && now - deployment.phaseAt > ONLINE_MS && !this.reachable(node.id)) this.nodePhase(node, "pending");
      }
      if (workers.every((node) => ["complete", "pending"].includes(node.phase))) {
        this.nodePhase(master, "complete");
        this.phase("complete");
      } else if (now - deployment.phaseAt > OPERATION_MS) {
        for (const node of workers.filter((node) => !["complete", "pending"].includes(node.phase))) {
          this.nodePhase(node, "catchup-failed", "The node has not registered with the master on the deployed release.");
        }
        this.nodePhase(master, "complete");
        this.phase("complete");
      }
      return;
    }
    for (const node of workers) {
      if (node.phase !== "pending" && !this.reachable(node.id) && now - node.phaseAt > ONLINE_MS) this.nodePhase(node, "pending");
    }
    const failed = workers.find((node) => node.phase === "failed");
    if (failed) return this.fail(`${failed.name}: ${failed.error || "Update failed."}`);
    if (now - deployment.phaseAt > OPERATION_MS) {
      const delayed = nodes.find((node) => ["waiting", "preparing", "restarting"].includes(node.phase)) || master;
      this.nodePhase(delayed, "failed", "This node did not finish its update step in time.");
      return this.fail("The nodes did not finish this update step in time.");
    }
    if (phase === "preparing") {
      const report = this.workerReport();
      if (report?.id !== target.id || report.phase === "preparing" && !this.localTask) {
        if (!this.localTask) { this.nodePhase(master, "preparing"); this.prepare(target); }
      } else if (report.phase === "failed") {
        this.nodePhase(master, "failed", report.error);
        this.fail(`${master.name}: ${report.error}`);
      } else if (report.phase === "prepared") {
        this.nodePhase(master, "prepared");
        if (workers.every((node) => ["prepared", "updated", "pending"].includes(node.phase))) this.phase("workers");
      }
    } else if (!workers.some((node) => node.phase === "restarting")) {
      const next = workers.find((node) => node.phase === "prepared");
      if (next) this.nodePhase(next, "restarting");
      else {
        this.nodePhase(master, "restarting");
        this.phase("master");
        this.apply(target);
      }
    }
  }

  retryNode(id) {
    if (this.rollout?.phase !== "complete") return this.begin(null, null, true);
    const node = this.rollout.nodes.find((item) => item.id === id && item.phase === "catchup-failed");
    if (!node) throw new Error("This node does not have an update to retry.");
    if (this.maintenance() || this.runningJob()) throw new Error("Wait until the cluster is idle before retrying the update.");
    node.catchup = { ...this.rollout.target, id: crypto.randomUUID() };
    this.nodePhase(node, "pending");
    return this.status();
  }

  status() {
    const deployment = this.rollout;
    const roster = [...this.cluster.registry.values()].map((entry) => ({
      id: entry.profile.id, name: entry.profile.name, online: this.reachable(entry.profile.id), commit: entry.software?.commit || null,
    }));
    roster.unshift({ id: this.cluster.profile.id, name: this.cluster.profile.name, online: true, commit: this.release.commit });
    const nodes = roster.map(({ id, name, online, commit }) => {
      const tracked = deployment?.nodes.find((node) => node.id === id);
      return { id, name, online, commit, phase: tracked?.phase || null, error: tracked?.error || null };
    });
    const counted = deployment?.nodes.filter((node) => node.counted) || [];
    return {
      managed: this.managed, branch: this.release.branch, commit: this.release.commit,
      branches: [...new Set([...Object.keys(this.branches), this.release.branch].filter(Boolean))].sort(),
      checks: [...this.checks.values()].map(({ branch, commit, at }) => ({ branch, at, available: commit !== this.release.commit })),
      runningJob: this.runningJob(), maintenance: Boolean(this.maintenance()), nodes,
      rollout: deployment && {
        id: deployment.requested.id, phase: deployment.phase, branch: deployment.target.branch, targetCommit: deployment.target.commit,
        error: deployment.error || null, progressDismissed: Boolean(deployment.progressDismissed),
        total: counted.length, updated: counted.filter((node) => ["updated", "complete"].includes(node.phase)).length,
      },
    };
  }
}

module.exports = { ClusterUpdates };
