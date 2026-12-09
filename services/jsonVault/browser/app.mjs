import { openKey, generateKey, seal, openJson, encryptFile, decryptFile } from './crypto.mjs';

import { saveSession, restoreSession, sessionTicket, expireTicket } from './session.mjs';

const el = id => document.getElementById(id);
const { owner, token } = el('app').dataset;
const writable = el('app').dataset.write === 'yes';
const base = '/secret-json-vault/api';
const selected = new Map();
let fields = [], presets = [], keys, epoch = 0, cursor, query, detailId;
const status = msg => { el('status').textContent = msg; };
function requireValue(ok, msg) { if (!ok) throw new Error(msg); }
async function run(action) {
  try { await action(); } catch (err) { status(err.message || 'Operation failed.'); }
}
function button(label, action) {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = () => run(action);
  return b;
}
async function request(url, method = 'GET', body) {
  const headers = { 'X-CSRF-Token': token };
  if (body !== undefined && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const res = await fetch(base + url, { method, headers, body, cache: 'no-store', redirect: 'error' });
  requireValue(res.ok, ({ 409: 'Definition or ID conflict. Refresh the catalog and try again.', 403: 'Access denied. Reload and check your session.',
    413: 'The upload exceeds the vault limit.', 429: 'Too many requests. Try again shortly.' })[res.status] || 'Request failed (' + res.status + ').');
  return res;
}
function resetDetail() { detailId = null; el('detail').replaceChildren(); }
async function session(key, refresh = true) {
  const showing = detailId;
  const generation = ++epoch;
  keys?.reader.destroy();
  keys = undefined;
  resetDetail();
  for (const { def, input } of selected.values()) {
    if (def.encrypted) { input.value = ''; input.disabled = true; }
  }
  el('key').value = '';
  el('key').type = 'password';
  el('backup').hidden = true;
  el('session').textContent = 'Locked';
  if (key) {
    const candidate = await openKey(key);
    if (generation !== epoch) { candidate.reader.destroy(); return; }
    keys = candidate;
    for (const { def, input } of selected.values()) if (def.encrypted) input.disabled = false;
    el('session').textContent = 'Unlocked for this browser session';
  }
  if (refresh && showing && generation === epoch && !detailId) await detail(showing);
}
const login = owner + '/' + token;
const channel = new BroadcastChannel('json-vault-session');
let ticket;
async function syncSession() {
  const sequence = epoch;
  const restored = await restoreSession(login);
  if (epoch !== sequence) return;
  ticket = sessionTicket();
  await session(restored);
}
async function setSession(key) {
  if (!key) {
    // Clear display and cookie immediately, including when storage cleanup fails.
    expireTicket();
    channel.postMessage('changed');
    await session('');
  }
  await navigator.locks.request('json-vault-session', () => saveSession(key, login));
  channel.postMessage('changed');
  await syncSession();
}
channel.onmessage = () => run(syncSession);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && ticket !== sessionTicket()) run(syncSession);
});
el('unlock').onclick = () => run(async () => {
  const key = el('key').value.trim();
  requireValue(/^[A-Za-z0-9+/]{86}==$/.test(key), 'Enter the complete saved vault key.');
  const candidate = await openKey(key);
  candidate.reader.destroy();
  await setSession(key);
});
el('generate').onclick = () => {
  el('key').type = 'text';
  el('key').value = generateKey();
  el('backup').hidden = false;
  el('key').select();
};
el('lock').onclick = () => run(() => setSession(''));
window.addEventListener('pagehide', () => { session('', false); channel.close(); });
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });

function fieldLabel(d) { return d._id + ' · ' + (d.encrypted ? 'Encrypted' : 'Visible') + (d.kind === 'file' ? ' file' : ' JSON'); }
async function catalog() {
  const data = await (await request('/catalog')).json();
  fields = data.fields;
  presets = data.presets;
  if (writable) {
    el('fields').replaceChildren(...fields.map(d => new Option(fieldLabel(d), d._id)));
    el('presets').replaceChildren(...presets.map(p => new Option(p._id, p._id)));
  }
  el('filter').replaceChildren(new Option('All records', ''), ...fields.filter(d => !d.encrypted && d.kind === 'json').map(d => new Option(d._id)));
}
function add(name) {
  if (selected.has(name)) return;
  const def = fields.find(f => f._id === name);
  requireValue(def && selected.size < 32, 'Select a registered field. Each record holds up to 32 fields.');
  const row = document.createElement('div');
  const label = document.createElement('label');
  label.textContent = fieldLabel(def);
  const input = document.createElement(def.kind === 'file' ? 'input' : 'textarea');
  if (def.kind === 'file') input.type = 'file';
  else { input.placeholder = 'Text or JSON'; input.spellcheck = false; input.autocomplete = 'off'; }
  input.disabled = def.encrypted && !keys;
  label.append(input);
  row.append(label, button('Remove field', () => { selected.delete(name); row.remove(); }));
  selected.set(name, { def, input });
  el('inputs').append(row);
}
function value(text) {
  try { return JSON.parse(text); } catch {
    requireValue(!/^\s*[\[{"]/.test(text), 'Check the JSON syntax.');
    return text;
  }
}
function resetForm() { selected.clear(); el('inputs').replaceChildren(); }
if (writable) {
  el('refresh').onclick = () => run(async () => { await catalog(); status('Catalog updated.'); });
  el('add').onclick = () => run(() => add(el('fields').value));
  el('apply').onclick = () => run(() => {
    const preset = presets.find(p => p._id === el('presets').value);
    requireValue(preset, 'Select a preset.');
    const extra = [...selected.keys()].filter(name => !preset.fields.includes(name));
    if (extra.length && !confirm('Discard fields outside this preset?')) return;
    for (const name of extra) {
      selected.get(name).input.closest('label').parentElement.remove();
      selected.delete(name);
    }
    for (const name of preset.fields) add(name);
  });
  el('define').onclick = () => run(async () => {
    const name = el('name').value.trim(), flag = el('protection').value;
    requireValue(/^[A-Za-z][A-Za-z0-9_]{0,47}$/.test(name), 'Use a letter followed by up to 47 letters, digits or underscores.');
    requireValue(flag, 'Choose whether to encrypt the new field.');
    await request('/fields', 'POST', { name, kind: el('kind').value, encrypted: flag === 'encrypted' });
    await catalog(); add(name); el('name').value = ''; el('protection').value = ''; status('Field registered.');
  });
  el('savePreset').onclick = () => run(async () => {
    const name = el('presetName').value.trim();
    requireValue(name && selected.size, 'Choose fields and enter a preset name.');
    await request('/presets', 'POST', { name, fields: [...selected.keys()] });
    await catalog(); el('presets').value = name; status('Preset saved.');
  });
  el('save').onclick = () => run(async () => {
    el('compose').disabled = true;
    try { await save(); } finally { el('compose').disabled = false; }
  });
}
async function save() {
  requireValue(selected.size, 'Add at least one field.');
  const id = crypto.randomUUID(), context = 'json-record/' + id, generation = epoch;
  const visible = Object.create(null), secret = Object.create(null);
  const form = new FormData();
  let count = 0;
  for (const [name, { def, input }] of selected) {
    if (def.encrypted) requireValue(keys, 'Unlock an encryption session first.');
    const target = def.encrypted ? secret : visible;
    if (def.kind === 'json') target[name] = value(input.value);
    else {
      const file = input.files[0];
      requireValue(file && file.size <= 8 * 1024 * 1024 && ++count <= 2, 'Choose up to two files, each 8 MiB or smaller.');
      if (def.encrypted) {
        const { entry, blob } = await encryptFile(file, context + '/' + name);
        target[name] = entry;
        form.append(name, blob, 'blob');
      } else {
        target[name] = { name: file.name };
        form.append(name, file, 'blob');
      }
    }
  }
  const sealed = Object.keys(secret).length ? await seal(keys, secret, context, 1) : null;
  requireValue(epoch === generation, 'The encryption session changed. Review the form and save again.');
  form.append('record', JSON.stringify({ id, fields: [...selected.keys()], visible, sealed }));
  await request('/records', 'POST', form);
  resetForm(); status('Record saved.'); await search(true);
}
async function search(fresh) {
  if (fresh) {
    const field = el('filter').value || null;
    query = { field, value: field ? value(el('term').value) : null };
    requireValue(query.value === null || typeof query.value !== 'object', 'Filter by a string, number, boolean or null.');
    cursor = null; el('results').replaceChildren(); resetDetail();
  }
  const results = await (await request('/search', 'POST', { ...query, after: cursor })).json();
  for (const row of results.rows) {
    const li = document.createElement('li');
    li.append(button(new Date(row.createdAt).toLocaleString() + ' · ' + row.fields.join(', '), () => detail(row._id)));
    el('results').append(li);
  }
  cursor = results.after; el('more').hidden = !cursor;
  if (!el('results').children.length) el('results').textContent = 'No matching records.';
}
el('search').onclick = () => run(() => search(true));
el('more').onclick = () => run(() => search(false));

async function detail(id) {
  resetDetail(); detailId = id;
  const generation = epoch, record = await (await request('/records/' + id)).json();
  if (record.fields.some(name => !fields.some(f => f._id === name))) await catalog();
  const context = 'json-record/' + id;
  let secret;
  if (keys && record.sealed) {
    try { secret = await openJson(keys, record.sealed, context); } catch { /* another key or damaged envelope */ }
  }
  if (generation !== epoch || detailId !== id) return;
  const panel = el('detail');
  const heading = document.createElement('h3'); heading.textContent = 'Record'; panel.append(heading);
  for (const name of record.fields) {
    const def = fields.find(d => d._id === name);
    const data = def.encrypted ? secret : record.visible;
    const label = document.createElement('strong'); label.textContent = fieldLabel(def);
    const line = document.createElement('p'); line.append(label, document.createElement('br'));
    if (!data) line.append('Locked or unavailable with this key');
    else if (def.kind === 'json') {
      const pre = document.createElement('pre'); pre.textContent = JSON.stringify(data[name], null, 2); line.append(pre);
    } else {
      const entry = data[name];
      line.append(button('Download ' + entry.name, async () => {
        const blob = await (await request('/records/' + id + '/files/' + name)).blob();
        const bytes = def.encrypted ? await decryptFile(entry, context + '/' + name, blob) : blob;
        if (generation !== epoch || detailId !== id) return;
        const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
        const a = document.createElement('a'); a.href = url; a.download = entry.name; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }));
    }
    panel.append(line);
  }
  if (writable && record.author === owner) panel.append(button('Delete record', async () => {
    if (!confirm('Delete this shared record and its files?')) return;
    await request('/records/' + id, 'DELETE'); await search(true); status('Record deleted.');
  }));
}
await run(async () => { await catalog(); await search(true); await syncSession(); status(''); });
