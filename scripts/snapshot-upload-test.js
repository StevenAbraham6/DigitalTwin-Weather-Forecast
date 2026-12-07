const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { Readable } = require('node:stream');
const { transferDateAction, executionDateAction, executionMonths, snapshotWindowDates } = require('../admin/snapshot-dates.js');
const { ClusterUpdates } = require('../server/cluster-updates.js');
const { SnapshotDownloads } = require('../server/snapshot-downloads.js');
const { SnapshotFiles, validateFavorite } = require('../server/snapshot-sync.js');

async function main() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'snapshot-upload-test-'));
  try {
    const catalog = { state: { snapshots: {}, downloads: {}, reservations: {}, deleted: {}, favorites: {} }, save(state) { this.state = state; } };
    const sync = { catalog, workerState: {}, files: new SnapshotFiles(root), cluster: { isMaster: () => true }, refresh() {} };
    const downloads = new SnapshotDownloads(sync);
    assert.throws(() => downloads.beginUpload('2027-01-01'), /January 1/);
    const favorite = { name: 'Beryl', type: 'hurricane' };
    assert.throws(() => downloads.beginUpload('2026-10-30', { ...favorite, type: 'other' }), /Choose Hurricane, Typhoon, or Cyclone/);
    assert.throws(() => downloads.beginUpload('2026-10-30', { ...favorite, highlightDate: '2026-10-29' }), /within the snapshot window/);
    assert.throws(() => validateFavorite({ ...favorite, event: 'landfall' }, '2026-10-30'), /highlight date for the storm event/);
    assert.throws(() => validateFavorite({ ...favorite, highlightDate: '2026-11-01', event: 'other', eventLabel: ' ' }, '2026-10-30'), /custom event/);
    assert.deepEqual(validateFavorite({ ...favorite, location: '  Windward Islands  ' }, '2026-10-30'), { ...favorite, location: 'Windward Islands' });
    assert.deepEqual(validateFavorite({ ...favorite, highlightDate: '2026-11-01' }, '2026-10-30'), { ...favorite, highlightDate: '2026-11-01' });
    const windowDates = snapshotWindowDates('2026-10-30');
    assert.equal(windowDates.length, 11);
    assert.equal(windowDates[0], '2026-10-30');
    assert.equal(windowDates.at(-1), '2026-11-09');
    const job = downloads.beginUpload('2026-10-30', favorite);
    assert.throws(() => downloads.beginUpload('2026-10-30'), /already saved or in use/);
    downloads.recover();
    assert.equal(downloads.uploadStatus(job.key).stage, 'uploading');
    const incoming = Readable.from(Buffer.from('test data')); incoming.headers = {'content-length': '9'};
    await downloads.receiveUpload(job.key, 'pressure', incoming);
    assert.equal(downloads.uploadStatus(job.key).received.pressure, true);
    assert.throws(() => downloads.processUpload(job.key), /both files/);
    await downloads.stop(job.key);
    assert.equal(downloads.uploadStatus(job.key), null);
    assert.equal(catalog.state.favorites[job.id], undefined);
    assert.equal(fs.existsSync(path.join(root, '.snapshot-downloads', job.key)), false);
    const interrupted = downloads.beginUpload('2026-10-26');
    const short = Readable.from(Buffer.from('abc')); short.headers = { 'content-length': '9' };
    await assert.rejects(downloads.receiveUpload(interrupted.key, 'pressure', short), /interrupted/);
    assert.equal(downloads.uploadStatus(interrupted.key).stage, 'error');
    assert.match(downloads.uploadStatus(interrupted.key).error, /Select both files again/);
    assert.equal(fs.existsSync(path.join(root, '.snapshot-downloads', interrupted.key, 'pressure.upload.part')), false);
    await downloads.stop(interrupted.key);
    const first = downloads.beginUpload('2026-10-27');
    const uploadFavorite = { ...favorite, location: 'Windward Islands', highlightDate: '2026-11-02', event: 'other', eventLabel: 'Crossing the islands' };
    const second = downloads.beginUpload('2026-10-28', uploadFavorite);
    assert.equal(downloads.listUploads().filter(item => item.stage === 'uploading').length, 2);
    const checker = { cluster: { profile: { name: 'Main' }, snapshots: { catalog }, registry: new Map(), adminService: {} }, jobReport() { return null; } };
    assert.match(ClusterUpdates.prototype.runningJob.call(checker), /snapshot upload/);
    sync.cluster.software = { maintenance: () => true };
    assert.throws(() => downloads.beginUpload('2026-10-29'), /software update/);
    sync.cluster.software = null;
    downloads.save(first.id, { ...downloads.jobs()[first.id], updatedAt: new Date(Date.now() - 6000).toISOString() });
    assert.equal(downloads.interruptUpload(first.key).stage, 'error');
    assert.match(downloads.uploadStatus(first.key).error, /interrupted/);
    await downloads.stop(first.key);
    const restarted = new SnapshotDownloads(sync);
    restarted.recover();
    assert.equal(restarted.uploadStatus(second.key).stage, 'error');
    assert.deepEqual(restarted.uploadStatus(second.key).favorite, uploadFavorite);
    assert.match(restarted.uploadStatus(second.key).error, /restarted/);
    assert.equal(fs.existsSync(path.join(root, '.snapshot-downloads', second.key)), false);
    restarted.dismissUpload(second.key);
    assert.equal(restarted.uploadStatus(second.key), null);

    const automatic = downloads.beginUpload('2026-10-29');
    const originalProcess = downloads.processUpload;
    let started = false;
    downloads.processUpload = key => { assert.equal(key, automatic.key); started = true; };
    for (const kind of ['pressure', 'single']) {
      const stream = Readable.from(Buffer.from('abc')); stream.headers = { 'content-length': '3' };
      await downloads.receiveUpload(automatic.key, kind, stream);
    }
    assert.equal(started, true, 'preparation begins as soon as the second file arrives');
    downloads.processUpload = originalProcess;
    await downloads.stop(automatic.key);

    const staged = downloads.beginUpload('2026-10-31', { ...uploadFavorite, name: '  Beryl  ' });
    const staging = downloads.masterStaging.files(staged.key);
    fs.mkdirSync(staging.directory(staged.id), { recursive: true });
    for (const name of ['pressure.nc', 'surface.nc', 'precipitation-hourly.nc', 'prepared-graphcast-small-1deg.nc']) fs.writeFileSync(staging.filePath(staged.id, name), name);
    const manifest = await staging.inspectSnapshot(staged.id);
    const profile = { id: 'master' };
    sync.cluster = { profile, registry: new Map(), isMaster: () => true, nodeConnected() { return true; } };
    sync.inventories = new Map([['master', {}]]);
    downloads.save(staged.id, { ...downloads.jobs()[staged.id], stage: 'syncing', files: manifest });
    assert.equal(catalog.state.favorites[staged.id], undefined);
    assert.equal(await downloads.reconcile(profile, []), true);
    assert.equal(downloads.uploadStatus(staged.key).stage, 'complete');
    assert.equal(downloads.listUploads().find(item => item.key === staged.key).stage, 'complete');
    assert.ok(Number.isFinite(downloads.uploadStatus(staged.key).completedAt));
    assert.deepEqual(catalog.state.snapshots[staged.id], manifest);
    assert.deepEqual(catalog.state.favorites[staged.id], uploadFavorite);
    assert.equal(fs.existsSync(sync.files.filePath(staged.id, 'prepared-graphcast-small-1deg.nc')), true);
    catalog.state.snapshots['20261030T0000Z'] = {};
    assert.throws(() => downloads.beginUpload('2026-10-30'), /already saved or in use/);

    assert.equal(transferDateAction(null, '2026-09-15').kind, 'unknown');
    assert.equal(transferDateAction(null, '2027-01-01').kind, 'outside');
    const inventory = { snapshots: [{ initializationTime: '2026-09-15T00:00:00Z' }], pendingDates: new Set(['2026-09-16']), coverage: { start: '1940-01-01T00:00:00Z', end: '2026-09-17T00:00:00Z' } };
    assert.equal(transferDateAction(inventory, '2026-09-15').kind, 'saved');
    assert.equal(transferDateAction(inventory, '2026-09-16').kind, 'downloading');
    assert.equal(transferDateAction(inventory, '2026-09-17').kind, 'download');
    assert.equal(transferDateAction(inventory, '2026-09-18').kind, 'pending', 'an inference window does not make unreleased upload data available');
    assert.equal(transferDateAction(inventory, '2026-09-26').kind, 'pending', 'unreleased dates are marked unavailable');
    assert.equal(transferDateAction({ ...inventory, coverage: { ...inventory.coverage, end: '2026-09-26T00:00:00Z' } }, '2026-09-26').kind, 'download', 'the mark clears when coverage advances');
    assert.equal(transferDateAction({ ...inventory, coverage: null }, '2026-09-26').kind, 'unknown');
    for (const requireArchiveCoverage of [false, true]) {
      const current = { ...inventory, coverage: { ...inventory.coverage, end: '2026-11-02T00:00:00Z' },
        snapshots: [{ initializationTime: '2026-10-30T18:00:00Z' }] };
      assert.equal(transferDateAction(current, '2026-01-01', requireArchiveCoverage).kind, 'outside');
      assert.equal(transferDateAction(current, '2026-10-30', requireArchiveCoverage).kind, 'saved');
      assert.equal(transferDateAction(current, '2026-10-31', requireArchiveCoverage).kind, 'download');
      assert.equal(transferDateAction(current, '2026-11-01', requireArchiveCoverage).kind, 'download');
    }
    assert.equal(executionDateAction(inventory.snapshots, '2026-09-15').kind, 'saved');
    assert.equal(executionDateAction(inventory.snapshots, '2026-09-25').kind, 'reuse');
    assert.equal(executionDateAction(inventory.snapshots, '2026-09-26').kind, 'unavailable');
    const savedSnapshots = [{ initializationTime: '2026-11-25T00:00:00Z' }, { initializationTime: '2027-03-01T00:00:00Z' }];
    assert.deepEqual(executionMonths(savedSnapshots), ['2026-11', '2026-12', '2027-03']);
    assert.deepEqual(executionMonths(savedSnapshots, { includeReuse: false }), ['2026-11', '2027-03']);

    const nodes = new Map();
    const node = selector => { if (!nodes.has(selector)) nodes.set(selector, { addEventListener() {}, files: [], value: '', textContent: '', hidden: false }); return nodes.get(selector); };
    const context = { document: { querySelector: node, querySelectorAll: () => [] }, window: {}, Date, console, setTimeout() {}, clearTimeout() {}, XMLHttpRequest: function() {} };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../admin/snapshot-upload.js'), 'utf8'), context);
    const check = context.window.snapshotUpload.checkRequest;
    const request = `dataset = "reanalysis-era5-pressure-levels"\nrequest = {"product_type":["reanalysis"],"variable":["geopotential","specific_humidity","temperature","u_component_of_wind","v_component_of_wind","vertical_velocity"],"year":["2026"],"month":["10"],"day":["29","30"],"time":["00:00","18:00"],"pressure_level":["50","100","150","200","250","300","400","500","600","700","850","925","1000"],"data_format":"netcdf"}`;
    assert.equal(check('pressure', request, '2026-10-30').length, 0);
    assert.match(check('pressure', request.replace(',"vertical_velocity"', ''), '2026-10-30').join(' '), /vertical_velocity/);
    assert.match(check('pressure', request.replace('"18:00"', '"12:00"'), '2026-10-30').join(' '), /18:00/);
    assert.match(check('pressure', request.replace('"netcdf"', '"grib"'), '2026-10-30').join(' '), /NetCDF4/);
    console.log('Snapshot upload conflicts, streaming, cleanup, and local request checks passed.');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
