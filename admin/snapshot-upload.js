(() => {
  const q = selector => document.querySelector(selector);
  const pressureVars = ['geopotential','specific_humidity','temperature','u_component_of_wind','v_component_of_wind','vertical_velocity'];
  const singleVars = ['10m_u_component_of_wind','10m_v_component_of_wind','2m_temperature','mean_sea_level_pressure','total_precipitation','geopotential','land_sea_mask'];
  const levels = ['50','100','150','200','250','300','400','500','600','700','850','925','1000'];
  let selected = null, allowed = false, key = null, xhr = null, poll = null, running = false, generation = 0;
  const files = { pressure: q('#upload-pressure'), single: q('#upload-single') };
  const fmt = d => d.toISOString().slice(0, 10);
  function updateDate(date, valid) {
    if (running) return;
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
  function updateSubmit() { q('#upload-submit').disabled = !allowed || !selected || !files.pressure.files.length || !files.single.files.length || running; }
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
  function showStage(stage, message) {
    const steps = ['uploading','checking','preparing','syncing'];
    let idx = stage === 'complete' ? steps.length : steps.indexOf(stage);
    for (const [i, node] of [...q('#upload-progress').querySelectorAll('li')].entries()) {
      node.className = i < idx ? 'done' : i === idx ? 'active' : '';
      node.querySelector('p').textContent = i === idx ? message || ({uploading:'Uploading files…',checking:'Checking dates, variables, levels, grid, and hourly precipitation…',preparing:'Preparing snapshot for the pipeline…',syncing:'Syncing snapshot with the cluster…'}[stage]) : i < idx ? 'Complete' : '';
    }
    if (stage === 'complete') q('[data-step="syncing"] p').textContent = 'Snapshot added. See Cluster Sync Status for node details.';
  }
  async function json(path, options = {}) {
    const response = await fetch(path, { ...options, headers: { 'Content-Type': 'application/json', ...options.headers } });
    const body = await response.json(); if (!response.ok) throw new Error(body.error || 'Request failed.'); return body;
  }
  function putFile(kind, file) { return new Promise((resolve, reject) => {
    xhr = new XMLHttpRequest(); xhr.open('PUT', `/api/admin/snapshot-uploads/${key}/${kind}`); xhr.setRequestHeader('Content-Type','application/octet-stream');
    xhr.upload.onprogress = event => { if (event.lengthComputable) showStage('uploading', `Uploading ${kind === 'pressure' ? 'pressure-level' : 'single-level'} file: ${Math.round(event.loaded/event.total*100)}%`); };
    xhr.onload = () => { xhr = null; if (xhrStatus()) resolve(); else reject(new Error(responseError())); };
    function xhrStatus() { return request.status >= 200 && request.status < 300; }
    function responseError() { try { return JSON.parse(request.responseText).error || 'Upload failed.'; } catch { return 'Upload failed.'; } }
    const request = xhr; xhr.onerror = () => { xhr = null; reject(new Error('Upload interrupted. Check the connection and available storage.')); }; xhr.onabort = () => { xhr = null; reject(new Error('Upload cancelled.')); }; xhr.send(file);
  }); }
  async function stop() { generation++; if (xhr) xhr.abort(); clearTimeout(poll); const old = key; key = null; running = false; if (old) { try { await json(`/api/admin/snapshot-uploads/${old}`, {method:'DELETE'}); } catch {} } }
  async function checkStatus() {
    if (!key) return;
    try {
      const {upload} = await json(`/api/admin/snapshot-uploads/${key}`);
      if (upload.stage === 'error') { running = false; showStage(upload.failedAt || 'checking', 'Validation or preparation stopped.'); q('#upload-error').textContent = upload.error; q('#upload-retry').hidden = false; q('#upload-cancel').textContent = 'Cancel'; return; }
      showStage(upload.stage);
      if (upload.stage === 'complete') { key = null; running = false; q('#upload-cancel').textContent = 'Close'; return; }
      poll = setTimeout(checkStatus, 2000);
    } catch (error) { running = false; q('#upload-error').textContent = error.message; q('#upload-retry').hidden = false; }
  }
  q('#upload-submit').addEventListener('click', async () => {
    if (!allowed || !selected || running) return;
    const turn = ++generation; running = true; q('.execution-calendar').hidden = true; q('#upload-inputs').hidden = true; q('#upload-progress').hidden = false; q('#upload-error').textContent = ''; q('#upload-retry').hidden = true;
    try {
      const result = await json('/api/admin/snapshot-uploads', { method:'POST', body:JSON.stringify({date:selected}) });
      if (turn !== generation) { await json(`/api/admin/snapshot-uploads/${result.upload.key}`, {method:'DELETE'}).catch(() => {}); return; }
      key = result.upload.key;
      await putFile('pressure', files.pressure.files[0]); await putFile('single', files.single.files[0]);
      await json(`/api/admin/snapshot-uploads/${key}/process`, {method:'POST',body:'{}'}); showStage('checking'); checkStatus();
    } catch (error) { if (turn !== generation) return; running = false; q('#upload-error').textContent = error.message; q('#upload-retry').hidden = false; }
  });
  q('#upload-cancel').addEventListener('click', async () => { await stop(); q('#execution-dialog').close(); });
  q('#upload-retry').addEventListener('click', async () => { await stop(); q('#upload-progress').hidden = true; q('#upload-inputs').hidden = false; q('.execution-calendar').hidden = false; q('#upload-error').textContent = ''; updateSubmit(); });
  window.snapshotUpload = { updateDate, checkRequest, reset() { q('.execution-calendar').hidden = false; selected = null; allowed = false; key = null; running = false; q('#upload-progress').hidden = true; q('#upload-inputs').hidden = false; q('#upload-error').textContent = ''; q('#upload-cancel').textContent = 'Cancel'; files.pressure.value = ''; files.single.value = ''; updateSubmit(); }, onClose() { if (running || key) stop(); q('.execution-calendar').hidden = false; } };
})();
