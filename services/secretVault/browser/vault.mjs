import { generateKey, openKey, seal, unseal } from './crypto.mjs';

const el = id => document.getElementById(id);
const { owner, token, writable } = el('vault').dataset;
const dataUrl = '/secret-vault/data';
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
  if (el('remove')) el('remove').disabled = !notes.length;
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
  const response = await fetch(dataUrl, {
    method: 'PUT', cache: 'no-store', credentials: 'same-origin', redirect: 'error',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token, 'X-Vault-Owner': owner },
    body: JSON.stringify(next),
  });
  if (response.status === 409) throw new VaultMessage('Save conflict. Keep a copy of your edits and reopen the latest notebook before retrying.');
  if (response.status !== 204) throw new VaultMessage('Save was not confirmed. Keep this tab open and check your connection and sign-in.');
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
