// The cookie alone and the stored browser record alone are each insufficient.
// The raw vault key and wrapped vault key never go in a cookie or HTTP request.
const cookie = 'jsonVaultUnlock';
const scope = '; Path=/secret-json-vault; SameSite=Strict' + (location.protocol === 'https:' ? '; Secure' : '');
export function expireTicket() { document.cookie = cookie + '=; Max-Age=0' + scope; }
export function sessionTicket() {
  return document.cookie.split('; ').find(s => s.startsWith(cookie + '='))?.slice(cookie.length + 1) || '';
}
async function store(operation) {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('secret-json-vault-session', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('session');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('session', 'readwrite');
      const req = operation(tx.objectStore('session'));
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
async function wrappingKey(base, ticket, login) {
  const salt = Uint8Array.from(ticket.match(/../g), pair => parseInt(pair, 16));
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: new TextEncoder().encode('json-vault/session/v1/' + login) },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt','decrypt']);
}
export async function saveSession(text, login) {
  if (!text) {
    expireTicket();
    await store(s => s.delete('current'));
    return;
  }
  const ticket = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
  const raw = crypto.getRandomValues(new Uint8Array(32));
  const base = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey']);
  raw.fill(0);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await wrappingKey(base, ticket, login);
  const bytes = new TextEncoder().encode(text);
  let ciphertext;
  try { ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes); }
  finally { bytes.fill(0); }
  await store(s => s.put({ base, iv, ciphertext }, 'current'));
  document.cookie = cookie + '=' + ticket + scope;
  if (sessionTicket() !== ticket) throw new Error('Allow session cookies to keep the vault unlocked.');
}
export async function restoreSession(login) {
  const ticket = sessionTicket();
  if (!/^[0-9a-f]{64}$/.test(ticket)) return '';
  const record = await store(s => s.get('current'));
  if (!record) return '';
  const key = await wrappingKey(record.base, ticket, login);
  try {
    const bytes = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: record.iv }, key, record.ciphertext));
    try { return new TextDecoder().decode(bytes); } finally { bytes.fill(0); }
  } catch { return ''; }
}
