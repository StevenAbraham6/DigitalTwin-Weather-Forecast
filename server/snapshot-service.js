const fs = require("node:fs");
const path = require("node:path");
const { isDate } = require("../admin/snapshot-dates.js");

const PREPARED = "prepared-graphcast-small-1deg.nc";
const INPUT_FILE = /^(?:pressure|surface|precipitation-hourly)(?:-extracted-\d+)?\.nc$/;
const CATALOG = "https://cds.climate.copernicus.eu/api/catalogue/v1/collections/";
const COLLECTIONS = ["reanalysis-era5-pressure-levels", "reanalysis-era5-single-levels"];

function snapshotTime(id) {
  const match = /^(\d{4})(\d{2})(\d{2})T(00|06|12|18)00Z$/.exec(id);
  if (!match) return null;
  const date = `${match[1]}-${match[2]}-${match[3]}`;
  return isDate(date) ? `${date}T${match[4]}:00:00Z` : null;
}

function preparedPath(workDir, id) {
  return path.join(workDir, id, PREPARED);
}

function listSnapshots(workDir, detailed = false) {
  let entries;
  try { entries = fs.readdirSync(workDir, { withFileTypes: true }); }
  catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  const snapshots = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const initializationTime = snapshotTime(entry.name);
    if (!initializationTime) continue;
    const prepared = fs.lstatSync(preparedPath(workDir, entry.name), { throwIfNoEntry: false });
    if (!prepared?.isFile() || prepared.size === 0) continue;
    const snapshot = { id: entry.name, initializationTime };
    if (detailed) {
      const directory = path.join(workDir, entry.name);
      snapshot.bytes = prepared.size;
      for (const name of fs.readdirSync(directory).filter((file) => INPUT_FILE.test(file))) {
        const stat = fs.lstatSync(path.join(directory, name), { throwIfNoEntry: false });
        if (stat?.isFile()) snapshot.bytes += stat.size;
      }
    }
    snapshots.push(snapshot);
  }
  return snapshots.sort((left, right) => right.id.localeCompare(left.id));
}

function deleteSnapshotFiles(workDir, id) {
  const directory = path.join(workDir, id);
  for (const name of fs.readdirSync(directory).filter((file) => INPUT_FILE.test(file))) {
    fs.rmSync(path.join(directory, name), { force: true });
  }
  fs.unlinkSync(preparedPath(workDir, id));
  if (fs.readdirSync(directory).length === 0) fs.rmdirSync(directory);
}

let expiresAt = 0;
let coverage = null;
let pendingCoverage;

async function getCdsCoverage({ refresh = false, fetchCatalogue = fetch } = {}) {
  if (!refresh && Date.now() < expiresAt) return coverage;
  if (pendingCoverage) return pendingCoverage;
  pendingCoverage = Promise.all(COLLECTIONS.map(async (name) => {
    const response = await fetchCatalogue(`${CATALOG}${name}`, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`CDS catalogue returned ${response.status}.`);
    const payload = await response.json();
    const [start, end] = payload.extent.temporal.interval[0].map(Date.parse);
    if (!Number.isFinite(start) || !Number.isFinite(end)) throw new Error("CDS catalogue has no usable date range.");
    return { start, end };
  })).then((ranges) => {
    const start = Math.max(...ranges.map((range) => range.start));
    const end = Math.min(...ranges.map((range) => range.end));
    if (start > end) throw new Error("CDS catalogue date ranges do not overlap.");
    coverage = { start: new Date(start).toISOString(), end: new Date(end).toISOString() };
    expiresAt = Date.now() + 5 * 60_000;
    return coverage;
  }).catch(() => {
    coverage = null;
    expiresAt = Date.now() + 30_000;
    return null;
  }).finally(() => { pendingCoverage = null; });
  return pendingCoverage;
}

function isSnapshotFile(name) {
  return name === PREPARED || (typeof name === "string" && INPUT_FILE.test(name));
}

module.exports = { PREPARED, deleteSnapshotFiles, getCdsCoverage, isSnapshotFile, listSnapshots, preparedPath, snapshotTime };
