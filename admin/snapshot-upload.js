(() => {
  const q = selector => document.querySelector(selector);
  const pressureVars = ['geopotential','specific_humidity','temperature','u_component_of_wind','v_component_of_wind','vertical_velocity'];
  const singleVars = ['10m_u_component_of_wind','10m_v_component_of_wind','2m_temperature','mean_sea_level_pressure','total_precipitation','geopotential','land_sea_mask'];
  const levels = ['50','100','150','200','250','300','400','500','600','700','850','925','1000'];
  let selected = null, allowed = false, retryHandler = () => {};
  const tasks = new Map();
  const cards = new Map();
  const cancelling = new Set();
  let serverUploads = [];
  let connectionLost = false;
  const files = { pressure: q('#upload-pressure'), single: q('#upload-single') };
  const fmt = d => d.toISOString().slice(0, 10);
  function updateDate(date, valid) {
    if (date !== selected) { q("#pressure-result").textContent = ""; q("#single-result").textContent = ""; }
    selected = date; allowed = valid;
    const times = q('#upload-times');
    if (!date || !valid) { times.textContent = date?.endsWith('-01-01') ? 'January 1 cannot be uploaded.' : ''; updateSubmit(); return; }
    const t = new Date(date + 'T00:00:00Z');
    const previous = new Date(t.getTime() - 6 * 3600000);
    const rain = new Date(t.getTime() - 12 * 3600000);
    times.replaceChildren(document.createTextNode(`Forecast start: ${date} at 00:00 UTC`), document.createElement('br'), document.createTextNode(`Previous state: ${fmt(previous)} at 18:00 UTC`));
    q('#pressure-instructions').textContent = `Choose Reanalysis, global coverage, and NetCDF4. Include ${fmt(previous)} 18:00 and ${date} 00:00 UTC. Variables: temperature, geopotential, specific humidity, u-component of wind, v-component of wind, vertical velocity. Pressure levels (hPa): ${levels.join(', ')}. Upload the resulting NetCDF or ZIP.`;
    q('#single-instructions').textContent = `Choose Reanalysis, global coverage, and NetCDF4. Include hourly data from ${fmt(rain)} 12:00 through ${date} 00:00 UTC. Select all 24 hours on both dates for a simple combined request. Variables: 2m temperature, mean sea level pressure, 10m u-component of wind, 10m v-component of wind, geopotential, land-sea mask, total precipitation. CDS may package NetCDF files in a ZIP; upload it as downloaded. Extra hours after the forecast start may not yet be available.`;
    updateSubmit();
  }
  function updateSubmit() { q('#upload-submit').disabled = !allowed || !selected || !files.pressure.files.length || !files.single.files.length; }
  function requestValues(code, name) {
    const matches = [...code.matchAll(new RegExp(`["']${name}["']\\s*:\\s*(\\[[^\\]]*\\]|["'][^"']*["'])`, 'g'))];
    if (matches.length !== 1) return null;
    const raw = matches[0][1];
    if (!/^(?:\[\s*(?:["'][^"']*["']\s*,?\s*)*\]|["'][^"']*["'])$/.test(raw)) return null;
    return [...raw.matchAll(/["']([^"']*)["']/g)].map(m => m[1]);
  }
  function checkRequest(kind, code, date) {
    if (!date) return ['Choose an eligible date first.'];
    if (code.length > 100000) return ['Request is too long.'];
    const errors = [];
    const objects = [...code.matchAll(/\brequest\s*=\s*\{([\s\S]*?)\}/g)];
    if (objects.length !== 1) return ['Could not read the request dictionary; paste the CDS-generated code.'];
    const requestBody = objects[0][1];
    const dataset = [...code.matchAll(/\bdataset\s*=\s*["']([^"']+)["']/g)];
    if (dataset.length !== 1 || dataset[0][1] !== `reanalysis-era5-${kind === 'pressure' ? 'pressure' : 'single'}-levels`) errors.push('Dataset must be the matching ERA5 hourly dataset.');
    const expected = kind === 'pressure' ? pressureVars : singleVars;
    const get = name => { const v = requestValues(requestBody, name); if (!v) errors.push(`Could not read ${name}; use the CDS-generated request.`); return v || []; };
    const variables = get('variable'); const missing = expected.filter(x => !variables.includes(x));
    if (missing.length) errors.push(`Missing variables: ${missing.join(', ')}.`);
    if (!get('product_type').includes('reanalysis')) errors.push('Select Reanalysis.');
    if (!get('data_format').includes('netcdf')) errors.push('Select NetCDF4.');
    const target = new Date(date + 'T00:00:00Z'); const previous = new Date(target.getTime() - 12*3600000);
    const years = get('year'), months = get('month'), days = get('day'), times = get('time');
    for (const d of [previous, target]) if (!years.includes(String(d.getUTCFullYear())) || !months.includes(String(d.getUTCMonth()+1).padStart(2,'0')) || !days.includes(String(d.getUTCDate()).padStart(2,'0'))) errors.push(`Missing date ${fmt(d)}.`);
    const required = kind === 'pressure' ? ['18:00','00:00'] : Array.from({length:13}, (_,i) => `${String((12+i)%24).padStart(2,'0')}:00`);
    const missingTimes = required.filter(x => !times.includes(x)); if (missingTimes.length) errors.push(`Missing times: ${missingTimes.join(', ')} UTC.`);
    if (kind === 'pressure') { const selectedLevels = get('pressure_level'); const absent = levels.filter(x => !selectedLevels.includes(x)); if (absent.length) errors.push(`Missing pressure levels: ${absent.join(', ')} hPa.`); }
    if (/["']area["']\s*:/.test(requestBody)) errors.push('Remove the area restriction and select global coverage.');
    if (/["']grid["']\s*:/.test(requestBody)) errors.push('Remove the custom grid selection; use the default global grid.');
    return errors;
  }
  for (const button of document.querySelectorAll('[data-check-request]')) button.addEventListener('click', () => {
    const kind = button.dataset.checkRequest;
    const result = checkRequest(kind, q(`#${kind}-request`).value, selected);
    q(`#${kind}-result`).textContent = result.length ? result.join(' ') : 'Request settings look correct. The downloaded file still needs validation.';
  });
  for (const input of Object.values(files)) input.addEventListener('change', updateSubmit);
  for (const kind of ["pressure", "single"]) q(`#${kind}-request`).addEventListener("input", () => { q(`#${kind}-result`).textContent = ""; });
  async function json(path, options = {}) {
    const response = await fetch(path, { ...options, headers: { 'Content-Type': 'application/json', ...options.headers } });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'Request failed.');
    return body;
  }
  const storageKey = 'snapshot-upload-active';
  function remembered() { try { return JSON.parse(sessionStorage.getItem(storageKey) || '[]'); } catch { return []; } }
  function remember(key) { try { sessionStorage.setItem(storageKey, JSON.stringify([...new Set([...remembered(), key])])); } catch {} }
  function forget(key) { try { sessionStorage.setItem(storageKey, JSON.stringify(remembered().filter(value => value !== key))); } catch {} }
  function dateFromId(id) { return `${id.slice(0,4)}-${id.slice(4,6)}-${id.slice(6,8)}`; }
  function uploadFile(task, kind, file) { return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest(); task.xhr = request;
    request.open('PUT', `/api/admin/snapshot-uploads/${task.key}/${kind}`);
    request.setRequestHeader('Content-Type', 'application/octet-stream');
    request.upload.onprogress = event => { if (event.lengthComputable) { task.percent = Math.round(event.loaded / event.total * 100); task.fileKind = kind; render(); } };
    request.onload = () => { task.xhr = null; if (request.status >= 200 && request.status < 300) resolve(); else { let message = 'Upload failed.'; try { message = JSON.parse(request.responseText).error || message; } catch {} reject(new Error(message)); } };
    request.onerror = () => { task.xhr = null; reject(new Error('File transfer interrupted. Select both files again to retry.')); };
    request.onabort = () => { task.xhr = null; reject(new Error('Upload cancelled.')); };
    request.send(file);
  }); }
  function createCard(id) {
    const shell = document.createElement('div'); shell.className = 'upload-card-shell';
    const inner = document.createElement('div'); inner.className = 'upload-card-inner';
    const card = document.createElement('section'); card.className = 'panel upload-card';
    const header = document.createElement('div'); header.className = 'upload-card-heading';
    const title = document.createElement('h2'); title.textContent = 'Snapshot Upload';
    const date = document.createElement('span'); header.append(title, date);
    const bar = document.createElement('progress'); bar.className = 'upload-card-progress'; bar.max = 100; bar.setAttribute('aria-label', 'File upload progress');
    const indeterminate = document.createElement('div'); indeterminate.className = 'upload-card-indeterminate'; indeterminate.setAttribute('role', 'progressbar'); indeterminate.setAttribute('aria-label', 'Processing snapshot');
    const message = document.createElement('p'); message.className = 'upload-card-message'; message.setAttribute('role', 'status');
    const actions = document.createElement('div'); actions.className = 'upload-card-actions';
    card.append(header, message, bar, indeterminate, actions); inner.append(card); shell.append(inner);
    q('#snapshot-upload-cards').append(shell); requestAnimationFrame(() => shell.classList.add('expanded'));
    const value = { shell, date, bar, indeterminate, message, actions }; cards.set(id, value); return value;
  }
  function removeCard(id) {
    const card = cards.get(id); if (!card) return;
    cards.delete(id); card.shell.classList.remove('expanded');
    setTimeout(() => { card.shell.remove(); if (!cards.size && !q('#snapshot-upload-cards').children.length) q('#snapshot-upload-cards').hidden = true; }, 330);
  }
  function button(label, handler, disabled = false) {
    const el = document.createElement('button'); el.type = 'button'; el.className = 'quiet-button'; el.textContent = label; el.disabled = disabled; el.addEventListener('click', handler); return el;
  }
  async function cancel(item, retry = false) {
    const task = tasks.get(item.key || item.localId); if (task) { task.cancelled = true; if (task.xhr) task.xhr.abort(); }
    const cardKey = item.key || item.localId; cancelling.add(cardKey); if (task) task.cancelling = true; render();
    if (item.key) {
      try { const result = await json(`/api/admin/snapshot-uploads/${item.key}`, { method: 'DELETE' }); if (result.finished) { cancelling.delete(cardKey); tasks.delete(item.key); forget(item.key); serverUploads = [...serverUploads.filter(entry => entry.key !== item.key), result.upload]; render(); return; } }
      catch (error) { cancelling.delete(cardKey); if (task) task.cancelling = false; item.error = error.message; item.stage = 'error'; render(); return; }
      forget(item.key); serverUploads = serverUploads.filter(entry => entry.key !== item.key);
    }
    if (task && !task.key && task.pendingCreate) return; // The create response will finish cancellation.
    cancelling.delete(cardKey); tasks.delete(item.key || item.localId); render();
    if (retry) retryHandler(dateFromId(item.id));
  }
  function render() {
    const all = new Map(serverUploads.map(item => [item.key, item]));
    for (const [key, task] of tasks) {
      const remote = task.key && all.get(task.key);
      if (remote) all.set(task.key, { ...task, ...remote, ...(task.stage === 'error' && remote.stage === 'uploading' ? { stage: 'error', error: task.error } : {}), percent: task.percent, fileKind: task.fileKind, cancelling: task.cancelling });
      else all.set(key, task);
    }
    const root = q('#snapshot-upload-cards');
    if (all.size) root.hidden = false;
    for (const [key, item] of all) {
      const card = cards.get(key) || createCard(key);
      card.date.textContent = `${dateFromId(item.id)} · 00:00 UTC`;
      const stage = cancelling.has(key) || item.cancelling || item.stopping ? 'cancelling' : item.stage;
      let message = { uploading: 'Keep this tab open until both files are uploaded. Uploading files…', checking: 'Checking dates, variables, levels, grid and hourly precipitation…', preparing: 'Preparing snapshot for the pipeline…', syncing: 'Syncing and verifying snapshot with online nodes…', complete: 'Snapshot added.', cancelling: 'Cancelling and cleaning up…' }[stage] || item.error || 'Starting upload…';
      if (stage === 'uploading' && item.fileKind) message = `Keep this tab open · Uploading ${item.fileKind === 'pressure' ? 'pressure-level' : 'single-level'} file: `;
      if (stage === 'error') message = item.error || 'Upload failed. Select the files again to retry.';
      else if (connectionLost && stage !== 'complete') message = 'Connection interrupted. Reconnecting…';
      if (stage === 'uploading' && item.fileKind && !connectionLost) {
        const percent = document.createElement('strong');
        percent.className = 'upload-card-percentage';
        percent.textContent = `${item.percent ?? 0}%`;
        card.message.replaceChildren(document.createTextNode(message), percent);
      } else card.message.textContent = message;
      card.message.classList.toggle('error', stage === 'error');
      const known = stage === 'uploading' && Number.isFinite(item.percent);
      card.bar.hidden = !known && stage !== 'complete'; card.indeterminate.hidden = known || ['error','complete'].includes(stage);
      if (known) { card.bar.value = item.percent; card.bar.removeAttribute('data-complete'); }
      if (stage === 'complete') { card.bar.value = 100; card.bar.setAttribute('data-complete', ''); }
      if (card.actionStage !== stage) {
        card.actionStage = stage;
        card.actions.replaceChildren();
        if (stage === 'error') card.actions.append(button('Retry', () => cancel(item, true)), button('Dismiss', () => cancel(item)));
        else if (stage !== 'complete') card.actions.append(button(stage === 'cancelling' ? 'Cancelling…' : 'Cancel', () => cancel(item), stage === 'cancelling'));
      }
    }
    for (const key of cards.keys()) if (!all.has(key)) removeCard(key);
  }
  async function pollUploads() {
    try {
      const { uploads } = await json('/api/admin/snapshot-uploads'); serverUploads = uploads; connectionLost = false;
      for (const item of uploads) {
        if (['complete','error'].includes(item.stage)) { forget(item.key); tasks.delete(item.key); } else if (tasks.has(item.key)) tasks.get(item.key).seen = true;
        if (item.stage === 'uploading' && remembered().includes(item.key) && !tasks.has(item.key)) {
          json(`/api/admin/snapshot-uploads/${item.key}/interrupt`, { method: 'POST', body: '{}' }).catch(() => {});
        }
      }
      for (const [key, task] of tasks) if (task.key && !uploads.some(item => item.key === task.key) && (task.seen || (task.stage === 'checking' && Date.now() - task.createdAt > 25000))) { tasks.delete(key); forget(task.key); }
      render();
    } catch { connectionLost = true; if (cards.size) render(); }
    setTimeout(pollUploads, 2000);
  }
  q('#upload-submit').addEventListener('click', async () => {
    if (!allowed || !selected || !files.pressure.files[0] || !files.single.files[0]) return;
    const date = selected;
    const pressure = files.pressure.files[0], single = files.single.files[0];
    const localId = `local-${Date.now()}-${Math.random()}`;
    const task = { localId, id: `${date.replaceAll('-', '')}T0000Z`, stage: 'uploading', percent: null, cancelled: false, pendingCreate: true, createdAt: Date.now() };
    tasks.set(localId, task); render(); q('#execution-dialog').close();
    try {
      const { upload } = await json('/api/admin/snapshot-uploads', { method: 'POST', body: JSON.stringify({ date }) });
      task.pendingCreate = false; task.key = upload.key; tasks.delete(localId); tasks.set(task.key, task);
      if (cards.has(localId) && !cards.has(task.key)) { cards.set(task.key, cards.get(localId)); cards.delete(localId); }
      if (cancelling.delete(localId)) cancelling.add(task.key);
      remember(task.key); render();
      if (task.cancelled) { await cancel(task); return; }
      await uploadFile(task, 'pressure', pressure);
      if (task.cancelled) return;
      task.percent = null;
      await uploadFile(task, 'single', single);
      if (!task.cancelled) { task.stage = 'checking'; task.percent = null; task.fileKind = null; render(); }
    } catch (error) {
      task.pendingCreate = false;
      if (task.cancelled) { cancelling.delete(task.key || localId); tasks.delete(task.key || localId); render(); return; }
      task.stage = 'error'; task.error = error.message;
      if (task.key) json(`/api/admin/snapshot-uploads/${task.key}/interrupt`, { method: 'POST', body: '{}' }).catch(() => {});
      render();
    }
  });
  window.snapshotUpload = { updateDate, checkRequest, setRetryHandler(fn) { retryHandler = fn; }, reset() { selected = null; allowed = false; files.pressure.value = ''; files.single.value = ''; q('#upload-times').textContent = ''; q('#pressure-result').textContent = ''; q('#single-result').textContent = ''; updateSubmit(); } };
  pollUploads();
})();
