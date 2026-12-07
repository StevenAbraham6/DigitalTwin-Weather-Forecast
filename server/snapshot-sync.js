const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { Transform } = require("node:stream");
const { pipeline } = require("node:stream/promises");
const { FAVORITE_EVENTS, snapshotWindowDates } = require("../admin/snapshot-dates.js");
const { PREPARED, isSnapshotFile, snapshotTime } = require("./snapshot-service.js");

const RAW_FILES = ["pressure.nc", "surface.nc", "precipitation-hourly.nc"];
const STORM_TYPES = new Set(["hurricane", "typhoon", "cyclone"]);

function sameFile(a, b) {
  return Boolean(a && b && a.bytes === b.bytes && a.sha256 === b.sha256);
}

function snapshotError(message, code = "SNAPSHOT_SYNC") {
  return Object.assign(new Error(message), { code });
}

function validateFavorite(value, snapshotDate) {
  const name = typeof value?.name === "string" ? value.name.trim() : "";
  if (!name || name.length > 70) throw snapshotError("Enter a storm name of 1 to 70 characters.");
  if (!STORM_TYPES.has(value.type)) throw snapshotError("Choose Hurricane, Typhoon, or Cyclone.");
  const { highlightDate, event } = value;
  const location = typeof value.location === "string" ? value.location.trim() : "";
  if ((value.location != null && typeof value.location !== "string") || location.length > 100) {
    throw snapshotError("Enter a location of up to 100 characters.");
  }
  if (highlightDate != null && !snapshotWindowDates(snapshotDate).includes(highlightDate)) {
    throw snapshotError("Choose a highlight date within the snapshot window.");
  }
  if (event != null && (typeof event !== "string" || !Object.hasOwn(FAVORITE_EVENTS, event))) {
    throw snapshotError("Choose a storm event from the list.");
  }
  if (event && !highlightDate) throw snapshotError("Choose a highlight date for the storm event.");
  const eventLabel = event === "other" && typeof value.eventLabel === "string" ? value.eventLabel.trim() : "";
  if (event === "other" && (!eventLabel || eventLabel.length > 60)) {
    throw snapshotError("Enter a custom event of 1 to 60 characters.");
  }
  return {
    name,
    type: value.type,
    ...(location && { location }),
    ...(highlightDate && { highlightDate }),
    ...(event && { event }),
    ...(eventLabel && { eventLabel }),
  };
}

function validateFavorites(value, snapshots) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw snapshotError("Invalid snapshot favorites.");
  return Object.fromEntries(Object.entries(value).map(([id, favorite]) => {
    const time = snapshotTime(id);
    if (!time || !snapshots[id]?.[PREPARED]) throw snapshotError("A favorite must reference a saved snapshot.");
    return [id, validateFavorite(favorite, time.slice(0, 10))];
  }));
}

function validFile(file) {
  return Number.isSafeInteger(file?.bytes) && file.bytes > 0 && /^[a-f0-9]{64}$/.test(file.sha256);
}

function fileSignature(stat) {
  return `${stat.ino}:${stat.size}:${stat.mtimeMs}:${stat.ctimeMs}`;
}

function validateInventory(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw snapshotError("Invalid snapshot inventory.");
  const result = {};
  for (const [id, files] of Object.entries(value)) {
    if (!snapshotTime(id) || !files || typeof files !== "object" || Array.isArray(files)) throw snapshotError("Invalid snapshot entry.");
    result[id] = {};
    for (const [name, file] of Object.entries(files)) {
      if (!isSnapshotFile(name) || !validFile(file)) throw snapshotError("Invalid snapshot file metadata.");
      result[id][name] = { bytes: file.bytes, sha256: file.sha256 };
    }
  }
  return result;
}

class SnapshotFiles {
  constructor(workDir) {
    this.workDir = workDir;
    this.hashes = new Map();
    this.inventoryTask = null;
  }

  directory(id) {
    if (!snapshotTime(id)) throw snapshotError("Invalid snapshot identifier.");
    const directory = path.join(this.workDir, id);
    const stat = fs.lstatSync(directory, { throwIfNoEntry: false });
    if (stat && !stat.isDirectory()) throw snapshotError("Snapshot path is not a directory.");
    return directory;
  }

  filePath(id, name) {
    if (!isSnapshotFile(name)) throw snapshotError("Invalid snapshot file name.");
    return path.join(this.directory(id), name);
  }

  async inspect(filePath) {
    const stat = fs.lstatSync(filePath, { throwIfNoEntry: false });
    if (!stat?.isFile() || !stat.size) return null;
    const signature = fileSignature(stat);
    const cached = this.hashes.get(filePath);
    if (cached?.signature === signature) return cached.file;
    const hash = crypto.createHash("sha256");
    for await (const chunk of fs.createReadStream(filePath, { flags: fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW })) hash.update(chunk);
    const latest = fs.lstatSync(filePath, { throwIfNoEntry: false });
    if (!latest?.isFile() || fileSignature(latest) !== signature) return null;
    const file = { bytes: stat.size, sha256: hash.digest("hex") };
    this.hashes.set(filePath, { signature, file });
    return file;
  }

  inventory() {
    this.inventoryTask ??= this.scan().finally(() => { this.inventoryTask = null; });
    return this.inventoryTask;
  }

  async scan() {
    let entries;
    try { entries = fs.readdirSync(this.workDir, { withFileTypes: true }); }
    catch (error) { if (error.code === "ENOENT") return {}; throw error; }
    const inventory = {};
    for (const entry of entries) {
      if (!entry.isDirectory() || !snapshotTime(entry.name)) continue;
      const files = await this.inspectSnapshot(entry.name);
      if (Object.keys(files).length) inventory[entry.name] = files;
    }
    return inventory;
  }

  async inspectSnapshot(id) {
    const directory = this.directory(id);
    let names;
    try { names = fs.readdirSync(directory).filter(isSnapshotFile); }
    catch (error) { if (error.code === "ENOENT") return {}; throw error; }
    const files = {};
    for (const name of names) {
      try {
        const file = await this.inspect(path.join(directory, name));
        if (file) files[name] = file;
      } catch (error) { if (error.code !== "ENOENT") throw error; }
    }
    return files;
  }

  installStaged(id, staging, expected) {
    const directory = this.directory(id);
    const names = Object.keys(expected).sort((left, right) => Number(left === PREPARED) - Number(right === PREPARED));
    const missing = names.filter((name) => {
      const target = this.filePath(id, name);
      const stat = fs.lstatSync(target, { throwIfNoEntry: false });
      if (!stat) return true;
      const cached = this.hashes.get(target);
      if (stat.isFile() && cached?.signature === fileSignature(stat) && sameFile(cached.file, expected[name])) return false;
      throw snapshotError(`A different local file already exists for ${id}: ${name}.`, "SNAPSHOT_CONFLICT");
    });
    fs.mkdirSync(directory, { recursive: true });
    for (const name of missing) {
      const target = this.filePath(id, name);
      fs.linkSync(staging.filePath(id, name), target);
      this.hashes.set(target, { signature: fileSignature(fs.lstatSync(target)), file: expected[name] });
    }
  }

  removeStagedLinks(id, staging, names) {
    const directory = path.join(this.workDir, id);
    if (!fs.lstatSync(directory, { throwIfNoEntry: false })?.isDirectory()) return;
    // A hard link identifies the files installed by this download, even after a restart.
    for (const name of names) {
      const target = this.filePath(id, name);
      const original = fs.lstatSync(staging.filePath(id, name), { throwIfNoEntry: false });
      const installed = fs.lstatSync(target, { throwIfNoEntry: false });
      if (original && installed?.dev === original.dev && installed.ino === original.ino) {
        fs.unlinkSync(target);
        this.hashes.delete(target);
      }
    }
    if (fs.readdirSync(directory).length === 0) fs.rmdirSync(directory);
  }

  async receive(id, name, expected, source, canCommit = () => true) {
    if (!validFile(expected)) throw snapshotError("Invalid snapshot file metadata.");
    const target = this.filePath(id, name);
    const current = fs.lstatSync(target, { throwIfNoEntry: false });
    if (current && !sameFile(await this.inspect(target), expected)) throw snapshotError("A different local file already exists.", "SNAPSHOT_CONFLICT");
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const temporary = path.join(path.dirname(target), `.sync-${crypto.randomUUID()}.tmp`);
    const hash = crypto.createHash("sha256");
    let bytes = 0;
    try {
      await pipeline(source, new Transform({
        transform(chunk, encoding, done) {
          bytes += chunk.length;
          if (bytes > expected.bytes) return done(snapshotError("The snapshot transfer exceeded its declared size."));
          hash.update(chunk);
          done(null, chunk);
        },
      }), fs.createWriteStream(temporary, { flags: "wx" }));
      if (bytes !== expected.bytes || hash.digest("hex") !== expected.sha256) throw snapshotError("Snapshot transfer failed checksum verification.");
      if (!canCommit()) throw snapshotError("The snapshot changed while the file was transferring.");
      try { fs.linkSync(temporary, target); }
      catch (error) {
        if (error.code !== "EEXIST") throw error;
        if (!sameFile(await this.inspect(target), expected)) throw snapshotError("A different local file already exists.", "SNAPSHOT_CONFLICT");
      }
      this.hashes.set(target, { signature: fileSignature(fs.lstatSync(target)), file: expected });
      return expected;
    } finally {
      fs.rmSync(temporary, { force: true });
    }
  }

  remove(id) {
    const directory = this.directory(id);
    if (!fs.existsSync(directory)) return;
    for (const name of fs.readdirSync(directory).filter(isSnapshotFile)) {
      const target = path.join(directory, name);
      if (!fs.lstatSync(target, { throwIfNoEntry: false })?.isDirectory()) fs.rmSync(target, { force: true });
      this.hashes.delete(target);
    }
    if (fs.readdirSync(directory).length === 0) fs.rmdirSync(directory);
  }
}

class SnapshotCatalog {
  constructor(filePath) {
    this.filePath = filePath;
    try { this.state = JSON.parse(fs.readFileSync(filePath, "utf8")); }
    catch (error) {
      if (error.code !== "ENOENT") throw error;
      this.state = { snapshots: {}, deleted: {}, reservations: {} };
    }
    this.state.reservations ??= {};
    this.state.readers ??= {};
    this.state.downloads ??= {};
    this.state.favorites ??= {};
  }

  save(state) {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const temporary = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(state));
    fs.renameSync(temporary, this.filePath);
    this.state = state;
  }

  merge(inventory, canRestore = () => false) {
    let next;
    for (const [id, files] of Object.entries(inventory)) {
      const existing = this.state.snapshots[id];
      if (!files[PREPARED] || this.state.downloads[id] || (this.state.deleted[id] && !existing && !canRestore(id))) continue;
      if (existing && !sameFile(existing[PREPARED], files[PREPARED])) continue;
      if (existing && Object.entries(existing).some(([name, file]) => files[name] && !sameFile(file, files[name]))) continue;
      const added = Object.entries(files).filter(([name]) => !existing?.[name]);
      if (!added.length) continue;
      next ??= structuredClone(this.state);
      next.snapshots[id] = { ...existing, ...Object.fromEntries(added) };
    }
    if (next) this.save(next);
  }

  view(inventory = {}) {
    const snapshots = Object.entries(this.state.snapshots).sort(([left], [right]) => right.localeCompare(left));
    return snapshots.map(([id, files]) => {
      const local = inventory[id] || {};
      const ready = sameFile(local[PREPARED], files[PREPARED]);
      const conflict = Object.entries(files).some(([name, expected]) => local[name] && !sameFile(local[name], expected));
      const complete = ready && !conflict && RAW_FILES.every((name) => Boolean(files[name]))
        && Object.entries(files).every(([name, expected]) => sameFile(local[name], expected));
      const bytes = Object.entries(local).reduce((sum, [, file]) => sum + file.bytes, 0);
      return { id, initializationTime: snapshotTime(id), ready, complete, conflict, bytes,
        missingRaw: RAW_FILES.some((name) => !files[name]),
        ...(this.state.favorites[id] && { favorite: this.state.favorites[id] }) };
    });
  }

  delete(id) {
    const next = structuredClone(this.state);
    delete next.snapshots[id];
    delete next.reservations[id];
    delete next.favorites[id];
    next.deleted[id] = new Date().toISOString();
    this.save(next);
  }
}

module.exports = { RAW_FILES, SnapshotCatalog, SnapshotFiles, sameFile, snapshotError, validFile, validateFavorite, validateFavorites, validateInventory };
