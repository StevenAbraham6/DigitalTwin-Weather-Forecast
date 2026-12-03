const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { isFinishedRun } = require("./admin-service.js");

const HISTORY_ROUTE = "/api/cluster/history";
const HISTORY_BATCH_SIZE = 12;
const HISTORY_CONCURRENCY = 4;

function checksum(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function runChecksum(run) {
  return checksum(JSON.stringify(run));
}

function sortedEntries(record) {
  return Object.entries(record).sort(([left], [right]) => left < right ? -1 : Number(left !== right));
}

function workerRunChecksum(run) {
  const { name, nodeId, nodeName, serverModel, nodeConfig, historyPin, historyDeletionPending, telemetry, logs, ...execution } = run;
  return runChecksum([sortedEntries(execution), Array.isArray(logs) ? logs.slice(-500) : []]);
}

function pinChecksum(revision, pins) {
  return runChecksum([revision, sortedEntries(pins)]);
}

function sameEntry(a, b) {
  return Array.isArray(a) && a[0] === b[0] && a[1] === b[1];
}

class ClusterHistory {
  constructor(cluster, requestJson) {
    this.cluster = cluster;
    this.requestJson = requestJson;
    this.file = path.join(cluster.dataRoot, "cluster-history.json");
    this.replica = { runs: {} };
    try {
      const saved = JSON.parse(fs.readFileSync(this.file, "utf8"));
      if (saved.masterId && saved.masterUrl && saved.runs) this.replica = saved;
    } catch (error) {
      if (error.code !== "ENOENT") console.warn(`Could not load cluster history: ${error.message}`);
    }
    this.telemetryHashes = new Map();
    this.reset();
  }

  reset() {
    this.expected = null;
    this.activeRuns = [];
    this.error = null;
  }

  replicaMatches(profile, masterId = this.expected?.masterId) {
    return this.replica.masterUrl === profile.masterUrl && (!masterId || this.replica.masterId === masterId);
  }

  telemetryChecksum(id) {
    try {
      const file = this.cluster.telemetry.filePath(id);
      const stat = fs.statSync(file);
      const signature = `${stat.ino}:${stat.size}:${stat.mtimeMs}:${stat.ctimeMs}`;
      const cached = this.telemetryHashes.get(id);
      if (cached?.signature === signature) return cached.checksum;
      const hash = checksum(fs.readFileSync(file));
      this.telemetryHashes.set(id, { signature, checksum: hash });
      return hash;
    } catch (error) {
      this.telemetryHashes.delete(id);
      if (error.code !== "ENOENT") throw error;
      return null;
    }
  }

  publishedRun(run) {
    const { runDir, baseDataPath, snapshotProcessId, historyPin, historyDeletionPending, ...record } = run;
    const { profile, adminService } = this.cluster;
    const pending = Boolean(adminService.historyDeletion(run.id));
    const telemetryHash = isFinishedRun(run) && !pending ? this.telemetryChecksum(run.id) : null;
    return {
      run: {
        ...record,
        nodeId: run.nodeId || profile.id,
        nodeName: run.nodeName || (run.nodeId && this.cluster.registry.get(run.nodeId)?.profile.name) || profile.name,
        snapshotUsed: Boolean(baseDataPath && run.initializationTime),
        historyDeletionPending: pending,
        telemetry: telemetryHash ? { ...run.telemetry, available: true } : null,
      },
      telemetryHash,
    };
  }

  manifest() {
    const { adminService, profile } = this.cluster;
    const entries = Object.create(null);
    const activeRuns = [];
    for (const run of adminService.state?.runs || []) {
      if (run.removedFromHistory) continue;
      const published = this.publishedRun(run);
      if (isFinishedRun(run)) {
        entries[run.id] = [runChecksum(published.run), published.telemetryHash];
      } else {
        activeRuns.push(published.run);
      }
    }
    return { masterId: profile.id, entries, activeRuns, pins: adminService.historyPinSnapshot() };
  }

  inventory(profile) {
    if (!this.replicaMatches(profile)) return null;
    const entries = Object.fromEntries(Object.entries(this.replica.runs).map(([id, record]) =>
      [id, [record.checksum, this.telemetryChecksum(id)]]));
    const { historyPinMaster, historyPinRevision, historyPins } = this.cluster.adminService.state;
    return {
      masterId: this.replica.masterId,
      entries,
      pinChecksum: historyPinMaster === this.replica.masterId ? pinChecksum(historyPinRevision, historyPins) : null,
      pending: this.replica.pending,
    };
  }

  summary(expected, inventory) {
    if (!expected) return { checked: false };
    const checked = inventory?.masterId === expected.masterId;
    const entries = Object.entries(expected.entries);
    const applied = checked ? entries.filter(([id, entry]) => sameEntry(inventory.entries?.[id], entry)).length : 0;
    return {
      checked,
      applied,
      total: entries.length,
      synced: checked && applied === entries.length && Object.keys(inventory.entries || {}).length === entries.length
        && inventory.pinChecksum === pinChecksum(expected.pins.revision, expected.pins.pins) && !inventory.pending,
    };
  }

  workerSummary(profile, connected) {
    return { ...this.summary(this.expected, this.inventory(profile)), offline: !connected, error: this.error };
  }

  visibleRuns(profile, localRuns) {
    const { adminService } = this.cluster;
    if (this.cluster.isMaster()) {
      return localRuns.map((run) => {
        const published = this.publishedRun(run).run;
        return { ...run, nodeId: published.nodeId, nodeName: published.nodeName, telemetry: published.telemetry };
      });
    }
    const cached = this.replicaMatches(profile) ? Object.values(this.replica.runs).map((record) => record.run) : [];
    const runs = new Map(localRuns.map((run) => [run.id, run]));
    for (const run of [...cached, ...this.activeRuns]) {
      if (adminService.historyDeletion(run.id)) continue;
      const local = runs.get(run.id);
      if (local && (!isFinishedRun(local) || !isFinishedRun(run))) {
        runs.set(run.id, { ...local, name: run.name });
      } else {
        runs.set(run.id, {
          ...run,
          historyPin: adminService.state.historyPins[run.id] || null,
          telemetry: !run.historyDeletionPending && this.cluster.telemetry.has(run.id) ? { ...run.telemetry, available: true } : null,
        });
      }
    }
    return [...runs.values()];
  }

  findRun(profile, id) {
    return (this.replicaMatches(profile) && this.replica.runs[id]?.run)
      || this.activeRuns.find((run) => run.id === id);
  }

  async fetchRecord(profile, token, id, [hash, telemetryHash], previous) {
    const headers = { Authorization: `Bearer ${token}` };
    const url = `${profile.masterUrl}${HISTORY_ROUTE}/${encodeURIComponent(id)}`;
    const query = new URLSearchParams({ nodeId: profile.id });
    let record = previous;
    if (record?.checksum !== hash) {
      const { run } = await this.requestJson(`${url}?${query}`, { headers });
      if (run?.id !== id || runChecksum(run) !== hash) throw new Error("Run history changed during sync.");
      record = { checksum: hash, run };
    }
    if (telemetryHash && this.telemetryChecksum(id) !== telemetryHash) {
      const response = await fetch(`${url}/telemetry?${query}`, { headers, signal: AbortSignal.timeout(10_000) });
      if (!response.ok) throw new Error(`Telemetry download failed (${response.status}).`);
      const content = Buffer.from(await response.arrayBuffer());
      if (checksum(content) !== telemetryHash) throw new Error("Run telemetry changed during sync.");
      await this.cluster.runTelemetryTask(id, async () => {
        if (profile === this.cluster.profile && !this.cluster.adminService.historyDeletion(id)) {
          await this.cluster.telemetry.writeCompressed(id, content);
        }
      });
    }
    return record;
  }

  async receive(profile, token, expected, pending) {
    const { adminService, telemetry } = this.cluster;
    this.expected = expected;
    this.activeRuns = expected.activeRuns;
    this.error = null;
    const previous = this.replicaMatches(profile, expected.masterId) ? this.replica.runs : {};
    const runs = Object.assign(Object.create(null), previous);
    const obsolete = Object.keys(this.replica.runs).filter((id) => !Object.hasOwn(expected.entries, id));
    // The origin's copy is cleaned by the existing deletion handshake.
    for (const id of obsolete) {
      if (profile !== this.cluster.profile) return;
      const record = this.replica.runs[id];
      if (record.run.nodeId !== profile.id) await this.cluster.runTelemetryTask(id, () => {
        if (profile === this.cluster.profile) return telemetry.remove(id);
      });
      delete runs[id];
    }
    const batch = Object.entries(expected.entries).filter(([id, [hash, telemetryHash]]) =>
      (runs[id]?.checksum !== hash || (telemetryHash && this.telemetryChecksum(id) !== telemetryHash))
        && !adminService.historyDeletion(id)).slice(0, HISTORY_BATCH_SIZE);
    for (let start = 0; start < batch.length && profile === this.cluster.profile; start += HISTORY_CONCURRENCY) {
      await Promise.all(batch.slice(start, start + HISTORY_CONCURRENCY).map(async ([id, entry]) => {
        try { runs[id] = await this.fetchRecord(profile, token, id, entry, runs[id]); }
        catch (error) { this.error = error.message; }
      }));
    }
    if (profile !== this.cluster.profile) return;
    if (!batch.length && !obsolete.length && this.replicaMatches(profile, expected.masterId)
      && this.replica.pending === pending) return;
    const next = { masterId: expected.masterId, masterUrl: profile.masterUrl, runs, pending };
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const temporary = `${this.file}.${process.pid}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(next));
    fs.renameSync(temporary, this.file);
    this.replica = next;
  }
}

module.exports = { ClusterHistory, HISTORY_ROUTE, workerRunChecksum };
