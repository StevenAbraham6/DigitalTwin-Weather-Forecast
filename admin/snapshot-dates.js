(function (root) {
  const DAY_MS = 86_400_000;
  const REUSE_DAYS = 10;

  function isDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00Z`);
    return parsed.getUTCFullYear() > 0 && parsed.toISOString().slice(0, 10) === value;
  }

  function snapshotForDate(snapshots, date) {
    let match = null;
    let age = Infinity;
    const midnight = Date.parse(date);
    for (const snapshot of snapshots) {
      const stamp = snapshot.initializationTime;
      const days = (midnight - Date.parse(stamp.slice(0, 10))) / DAY_MS;
      if (!Number.isInteger(days) || days < 0 || days > REUSE_DAYS || days > age) continue;
      if (days === age && match) {
        if (match.initializationTime.endsWith("T00:00:00Z")) continue;
        if (!stamp.endsWith("T00:00:00Z") && stamp <= match.initializationTime) continue;
      }
      match = snapshot;
      age = days;
    }
    return match ? { snapshot: match, age } : null;
  }

  function dateAction(snapshots, date, coverage) {
    const midnight = Date.parse(date);
    const sourcePending = Boolean(coverage && midnight > Date.parse(coverage.end));
    const match = snapshotForDate(snapshots, date);
    if (match) return { ...match, kind: match.age === 0 ? "saved" : "reuse", sourcePending };
    if (!coverage) return { kind: "unknown" };
    if (sourcePending) return { kind: "pending", sourcePending };
    if (midnight - 12 * 3_600_000 < Date.parse(coverage.start)) return { kind: "outside" };
    return { kind: "download" };
  }

  const dates = { DAY_MS, REUSE_DAYS, isDate, snapshotForDate, dateAction };
  if (typeof module !== "undefined") module.exports = dates;
  else root.snapshotDates = dates;
})(globalThis);
