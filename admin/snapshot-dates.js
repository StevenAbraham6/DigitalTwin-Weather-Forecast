(function (root) {
  const DAY_MS = 86_400_000;
  const REUSE_DAYS = 10;
  const FAVORITE_EVENTS = Object.freeze({
    landfall: "Landfall",
    "peak-winds": "Peak winds",
    "closest-approach": "Closest approach",
    "heavy-rainfall": "Heavy rainfall",
    other: "Other",
  });

  function isDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00Z`);
    return parsed.getUTCFullYear() > 0 && parsed.toISOString().slice(0, 10) === value;
  }

  function isSnapshotTransferDate(date) {
    return isDate(date) && date.slice(5) !== "01-01";
  }

  function snapshotWindowDates(date) {
    if (!isDate(date)) return [];
    const start = Date.parse(date);
    const count = Math.min(REUSE_DAYS, (Date.parse("9999-12-31") - start) / DAY_MS) + 1;
    return Array.from({ length: count }, (_, day) => new Date(start + day * DAY_MS).toISOString().slice(0, 10));
  }

  function snapshotForDate(snapshots, date, maxAge = REUSE_DAYS) {
    let match = null;
    let age = Infinity;
    const midnight = Date.parse(date);
    for (const snapshot of snapshots) {
      const stamp = snapshot.initializationTime;
      const days = (midnight - Date.parse(stamp.slice(0, 10))) / DAY_MS;
      if (!Number.isInteger(days) || days < 0 || days > maxAge || days > age) continue;
      if (days === age && match) {
        if (match.initializationTime.endsWith("T00:00:00Z")) continue;
        if (!stamp.endsWith("T00:00:00Z") && stamp <= match.initializationTime) continue;
      }
      match = snapshot;
      age = days;
    }
    return match ? { snapshot: match, age } : null;
  }

  function dateAction(snapshots, date, coverage, maxAge = REUSE_DAYS) {
    const match = snapshotForDate(snapshots, date, maxAge);
    if (match) return { ...match, kind: match.age === 0 ? "saved" : "reuse" };
    if (!coverage) return { kind: "unknown" };
    const midnight = Date.parse(date);
    if (midnight > Date.parse(coverage.end)) return { kind: "pending" };
    if (midnight - 12 * 3_600_000 < Date.parse(coverage.start)) return { kind: "outside" };
    return { kind: "download" };
  }

  function executionDateAction(snapshots, date, snapshotId) {
    if (snapshotId != null) {
      const snapshot = snapshots.find((item) => item.id === snapshotId && item.initializationTime.slice(0, 10) === date);
      return snapshot ? { snapshot, age: 0, kind: "saved" } : { kind: "unavailable" };
    }
    const match = snapshotForDate(snapshots, date);
    return match ? { ...match, kind: match.age === 0 ? "saved" : "reuse" } : { kind: "unavailable" };
  }

  function executionMonths(snapshots, { includeReuse = true } = {}) {
    const months = new Set();
    for (const snapshot of snapshots) {
      const start = snapshot.initializationTime.slice(0, 10);
      const dates = includeReuse ? snapshotWindowDates(start) : isDate(start) ? [start] : [];
      for (const date of dates) months.add(date.slice(0, 7));
    }
    return [...months].sort();
  }

  function transferDateAction(inventory, date, requireArchiveCoverage = false) {
    if (!isSnapshotTransferDate(date)) return { kind: "outside" };
    if (!inventory) return { kind: "unknown" };
    if (inventory.coverage && Date.parse(date) > Date.parse(inventory.coverage.end)) return { kind: "pending" };
    if (inventory.pendingDates?.has(date)) return { kind: "downloading" };
    const saved = (inventory.snapshots || []).find(item => item.initializationTime.slice(0, 10) === date);
    if (saved) return { kind: "saved", snapshot: saved };
    const availability = dateAction([], date, inventory.coverage, 0);
    if (availability.kind !== "outside" || requireArchiveCoverage) return availability;
    return { kind: "download" };
  }

  const dates = { DAY_MS, REUSE_DAYS, FAVORITE_EVENTS, isDate, isSnapshotTransferDate, snapshotWindowDates, snapshotForDate, dateAction, executionDateAction, executionMonths, transferDateAction };
  if (typeof module !== "undefined") module.exports = dates;
  else root.snapshotDates = dates;
})(globalThis);
