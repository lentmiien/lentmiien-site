import { generateKey, openKey, seal, unseal, encryptFile, decryptFile } from './crypto.mjs';

const el = id => document.getElementById(id);
const { owner, token, writable } = el('vault').dataset;
const dataUrl = '/secret-vault/data';
const filesUrl = '/secret-vault/files';
const pendingFiles = new Map();
let savedFiles = false;
const fileEntries = () => notes.flatMap(note => note.attachments || []);
let envelope;
let keys;
let notes = [];
let index = 0;
let pendingKey = '';
let dirty = false;
let timer;
let expires = 0;

function status(message) { el('status').textContent = message; }
function clearSecrets() {
  dirty = false;
  keys?.reader.destroy();
  keys = null;
  notes = [];
  pendingFiles.clear();
  el('attachments').replaceChildren();
  if (el('file')) el('file').value = '';
  pendingKey = '';
  for (const id of ['title', 'body', 'key', 'generated']) el(id).value = '';
  el('notes').replaceChildren();
  el('editor').hidden = true;
  el('gate').hidden = true;
  clearTimeout(timer);
}
function lock() {
  clearSecrets();
  location.reload();
}
function checkExpiry() {
  if (expires && Date.now() >= expires) lock();
}
function touch() {
  if (expires && Date.now() >= expires) return lock();
  expires = Date.now() + 600000;
  clearTimeout(timer);
  timer = setTimeout(checkExpiry, 600000);
}
for (const event of ['keydown', 'pointerdown', 'input']) document.addEventListener(event, touch);
document.addEventListener('visibilitychange', checkExpiry);
window.addEventListener('beforeunload', event => {
  if (!dirty) return;
  event.preventDefault();
  event.returnValue = true;
});
window.addEventListener('pagehide', clearSecrets);
window.addEventListener('pageshow', event => { if (event.persisted) lock(); });

async function busy(action) {
  el('controls').disabled = true;
  try {
    await action();
  } catch (error) {
    status(error instanceof VaultMessage ? error.message : 'Could not open or save the notebook. Check your key, connection and sign-in.');
  } finally {
    el('controls').disabled = false;
  }
}
class VaultMessage extends Error {}

function draw() {
  el('notes').replaceChildren(...notes.map((note, i) => new Option(note.title || 'Untitled note', String(i))));
  index = Math.max(0, Math.min(index, notes.length - 1));
  el('notes').selectedIndex = index;
  el('fields').hidden = !notes.length;
  el('title').value = notes[index]?.title || '';
  el('body').value = notes[index]?.body || '';
  drawFiles();
  if (el('remove')) el('remove').disabled = !notes.length;
}
function drawFiles() {
  const list = el('attachments');
  list.replaceChildren();
  for (const entry of notes[index]?.attachments || []) {
    const row = document.createElement('li');
    const download = document.createElement('button');
    download.textContent = entry.name;
    download.onclick = () => busy(async () => {
      let blob = pendingFiles.get(entry.id);
      if (!blob) {
        const response = await fetch(filesUrl + '/' + encodeURIComponent(entry.id), { cache: 'no-store', redirect: 'error' });
        if (!response.ok) throw new VaultMessage('File unavailable. Reopen the latest notebook and retry.');
        blob = await response.blob();
      }
      let bytes;
      try {
        bytes = await decryptFile(entry, owner, blob);
      } catch { throw new VaultMessage('File failed its integrity check.'); }
      if (!keys) return;
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
      new Uint8Array(bytes).fill(0);
      const link = document.createElement('a');
      link.href = url;
      link.download = entry.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    row.append(download);
    if (writable === 'yes') {
      const remove = document.createElement('button');
      remove.textContent = 'Remove';
      remove.onclick = () => {
        notes[index].attachments = notes[index].attachments.filter(item => item.id !== entry.id);
        pendingFiles.delete(entry.id);
        drawFiles();
        changed();
      };
      row.append(' ', remove);
    }
    list.append(row);
  }
}
function changed() {
  dirty = true;
  status('Unsaved changes.');
}
function showEditor() {
  pendingKey = '';
  el('generated').value = '';
  el('key').value = '';
  el('gate').hidden = true;
  el('editor').hidden = false;
  draw();
  touch();
}
function promptKey(create) {
  pendingKey = create ? generateKey() : '';
  el('gateTitle').textContent = create ? (keys ? 'Replace vault key' : 'Create your vault') : 'Unlock notebook';
  el('backup').hidden = !create;
  el('generated').value = pendingKey;
  el('keyLabel').textContent = create ? 'Paste your saved copy to confirm' : 'Vault key';
  el('unlock').textContent = create ? 'Confirm key and save' : 'Unlock';
  el('cancel').hidden = !keys;
  el('editor').hidden = true;
  el('gate').hidden = false;
  touch();
}
async function save(usingKeys) {
  const revision = (envelope?.revision || 0) + 1;
  let next;
  try {
    next = await seal(usingKeys, notes, owner, revision);
  } catch (error) {
    if (error instanceof RangeError) throw new VaultMessage('Notebook exceeds 256 KiB. Shorten a note and save again.');
    throw error;
  }
  const entries = fileEntries();
  const withFiles = savedFiles || entries.length > 0;
  const headers = { 'X-CSRF-Token': token, 'X-Vault-Owner': owner };
  let body;
  if (withFiles) {
    headers['X-Vault-Revision'] = String(envelope.revision);
    body = new FormData();
    body.append('envelope', JSON.stringify(next));
    body.append('ids', JSON.stringify(entries.map(entry => entry.id)));
    for (const { id } of entries) {
      if (pendingFiles.has(id)) body.append('file', pendingFiles.get(id), id);
    }
  } else {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(next);
  }
  const response = await fetch(withFiles ? filesUrl : dataUrl, {
    method: 'PUT', cache: 'no-store', credentials: 'same-origin', redirect: 'error',
    headers, body,
  });
  if (response.status === 409) throw new VaultMessage('Save conflict. Keep a copy of your edits and reopen the latest notebook before retrying.');
  if (response.status !== 204) throw new VaultMessage('Save was not confirmed. Keep this tab open and check your connection and sign-in.');
  pendingFiles.clear();
  savedFiles = entries.length > 0;
  envelope = next;
  dirty = false;
  status('Notebook saved.');
}

el('unlock').onclick = () => busy(async () => {
  const text = el('key').value.trim();
  el('key').value = '';
  if (pendingKey && text !== pendingKey) throw new VaultMessage('The keys differ. Paste the complete saved key.');
  const candidate = await openKey(text);
  try {
    if (pendingKey) await save(candidate);
    else {
      try {
        notes = await unseal(candidate, envelope, owner);
        savedFiles = fileEntries().length > 0;
      } catch {
        throw new VaultMessage('Unable to unlock. The key does not match or the saved notebook failed its integrity check.');
      }
      status('Notebook unlocked.');
    }
  } catch (error) {
    candidate.reader.destroy();
    throw error;
  }
  keys?.reader.destroy();
  keys = candidate;
  showEditor();
});
el('key').onkeydown = event => { if (event.key === 'Enter') el('unlock').click(); };
el('cancel').onclick = showEditor;
el('lock').onclick = () => { if (!dirty || confirm('Discard unsaved edits and lock?')) lock(); };
el('notes').onchange = () => { index = el('notes').selectedIndex; draw(); };
if (writable === 'yes') {
  el('file').onchange = () => busy(async () => {
    const files = Array.from(el('file').files);
    el('file').value = '';
    if (files.length + fileEntries().length > 8 || files.some(file => file.size > 16 * 1024 * 1024)) {
      throw new VaultMessage('Choose files up to 16 MiB each. The notebook holds eight attachments.');
    }
    const note = notes[index];
    for (const file of files) {
      const { entry, blob } = await encryptFile(file, owner);
      if (!keys) return;
      (note.attachments ||= []).push(entry);
      pendingFiles.set(entry.id, blob);
      drawFiles();
      changed();
    }
  });
  for (const field of ['title', 'body']) {
    el(field).oninput = () => {
      notes[index][field] = el(field).value;
      if (field === 'title') el('notes').options[index].text = el(field).value || 'Untitled note';
      changed();
    };
  }
  el('add').onclick = () => {
    if (notes.length >= 100) return status('The notebook holds up to 100 notes.');
    index = notes.push({ title: '', body: '' }) - 1;
    draw();
    changed();
    el('title').focus();
  };
  el('remove').onclick = () => {
    if (!confirm('Remove this note? Save changes to finish deleting it.')) return;
    for (const entry of notes[index].attachments || []) pendingFiles.delete(entry.id);
    notes.splice(index, 1);
    draw();
    changed();
  };
  el('rotate').onclick = () => promptKey(true);
  el('save').onclick = () => busy(() => save(keys));
}

await busy(async () => {
  if (!window.isSecureContext || !crypto.subtle) throw new VaultMessage('Open the vault over HTTPS to use browser encryption.');
  const response = await fetch(dataUrl, { cache: 'no-store', redirect: 'error' });
  if (!response.ok) throw new Error('Read failed');
  const data = await response.json();
  if (data.owner !== owner) throw new VaultMessage('Your sign-in changed. Reload the vault.');
  envelope = data.envelope;
  if (!envelope && writable !== 'yes') return status('This account needs write access to create a notebook.');
  status(envelope ? 'Vault locked.' : 'Back up your key to create your notebook.');
  promptKey(!envelope);
});
