const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

class Element {
  constructor() { this.children = []; this.listeners = {}; this.attributes = {}; this.dataset = {}; this.files = []; this.value = ''; this.hidden = false; this.className = ''; this.textContent = ''; this.classList = { add() {}, remove() {}, toggle() {} }; }
  addEventListener(name, handler) { this.listeners[name] = handler; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  setAttribute(name, value) { this.attributes[name] = value; }
  removeAttribute(name) { delete this.attributes[name]; }
  remove() {}
  close() { this.closed = true; }
}
async function flush() { for (let i = 0; i < 10; i++) await Promise.resolve(); }
async function main() {
  const nodes = new Map();
  const node = selector => { if (!nodes.has(selector)) nodes.set(selector, new Element()); return nodes.get(selector); };
  const uploads = [];
  class Request {
    constructor() { this.upload = {}; this.status = 200; uploads.push(this); }
    open(method, url) { this.method = method; this.url = url; }
    setRequestHeader() {}
    send(file) { this.file = file; }
    abort() { this.onabort(); }
    finish() { this.onload(); }
  }
  let sequence = 0;
  const fetch = async (url, options = {}) => ({ ok: true, json: async () => {
    if (url === '/api/admin/snapshot-uploads' && options.method === 'POST') return { upload: { key: `key-${++sequence}` } };
    if (url === '/api/admin/snapshot-uploads') return { uploads: [] };
    return { stopped: true };
  } });
  const storage = new Map();
  const context = { document: { querySelector: node, querySelectorAll: () => [], createElement: () => new Element(), createTextNode: text => ({ textContent: text }) }, window: {}, sessionStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) }, fetch, XMLHttpRequest: Request, Date, Math, console, setTimeout() {}, requestAnimationFrame: fn => fn() };
  for (const script of ['snapshot-transfer-cards.js', 'snapshot-upload.js']) {
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../admin', script), 'utf8'), context);
  }
  await flush();
  node('#upload-pressure').files = [{ name: 'pressure.nc' }];
  node('#upload-single').files = [{ name: 'single.zip' }];
  context.window.snapshotUpload.updateDate('2026-10-30', true);
  const submit = node('#upload-submit').listeners.click;
  const first = submit();
  assert.equal(node('#execution-dialog').closed, true, 'submission closes the dialog immediately');
  await flush();
  assert.equal(uploads.length, 1);
  assert.equal(uploads[0].file.name, 'pressure.nc');
  uploads[0].upload.onprogress({ lengthComputable: true, loaded: 6, total: 100 });
  const card = node('#snapshot-upload-cards').children[0].children[0].children[0];
  const message = card.children[1];
  assert.match(message.children[0].textContent, /^Keep this tab open/);
  assert.equal(message.children[1].className, 'upload-card-percentage');
  assert.equal(message.children[1].textContent, '6%');
  assert.equal(node('#snapshot-upload-cards').hidden, false);
  assert.equal(storage.get('snapshot-upload-active'), '["key-1"]');

  context.window.snapshotUpload.reset();
  node('#upload-pressure').files = [{ name: 'second-pressure.nc' }];
  node('#upload-single').files = [{ name: 'second-single.zip' }];
  context.window.snapshotUpload.updateDate('2026-10-31', true);
  const second = submit();
  await flush();
  assert.equal(uploads.length, 2, 'another snapshot can upload concurrently');
  uploads[0].finish(); await flush();
  assert.equal(uploads.length, 3);
  assert.equal(uploads[2].file.name, 'single.zip', 'closing or reopening the dialog preserves the original transfer');
  uploads[1].finish(); await flush();
  assert.equal(uploads.length, 4);
  uploads[2].finish(); uploads[3].finish();
  await Promise.all([first, second]);
  const stopped = [];
  const downloadRoot = node('#snapshot-download-cards');
  const renderDownload = context.window.snapshotTransferCards.downloadRenderer(downloadRoot, item => stopped.push(item.key));
  const job = { key: 'download-1', initializationTime: '2026-11-01T00:00:00Z', stage: 'pressure-queued' };
  renderDownload([job]);
  const downloadCard = downloadRoot.children[0].children[0].children[0];
  assert.match(downloadCard.children[1].textContent, /CDS account to clear/);
  downloadCard.children[4].children[0].listeners.click();
  assert.deepEqual(stopped, ['download-1']);
  renderDownload([{ ...job, stage: 'single-downloading' }]);
  assert.match(downloadCard.children[1].textContent, /Downloading the single-level file/);
  renderDownload([{ ...job, stage: 'complete' }]);
  assert.equal(downloadRoot.children.length, 1);
  assert.equal(downloadCard.children[1].textContent, 'Snapshot complete.');
  assert.equal(downloadCard.children[2].value, 100);
  assert.equal(downloadCard.children[4].children.length, 0);
  console.log('Snapshot submission closes the dialog and preserves concurrent background transfers.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
