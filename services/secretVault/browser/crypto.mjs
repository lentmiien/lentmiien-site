import {
  createMlKem768Encapsulator, createMlKem768Decapsulator, deriveMlKem768KeyPair,
} from './mlkem/src/mlKem768.js';

const encoder = new TextEncoder();
const maxBytes = 256 * 1024;

export function encode(bytes) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(text);
}

function decode(text) {
  return Uint8Array.from(atob(text), char => char.charCodeAt(0));
}

export function generateKey() {
  const seed = crypto.getRandomValues(new Uint8Array(64));
  try {
    return encode(seed);
  } finally {
    seed.fill(0);
  }
}

export async function openKey(text) {
  const seed = decode(text);
  try {
    if (seed.length !== 64 || encode(seed) !== text) throw new Error('Invalid key');
    const [publicKey, privateKey] = await deriveMlKem768KeyPair(seed);
    try {
      return {
        reader: await createMlKem768Decapsulator(privateKey),
        writer: await createMlKem768Encapsulator(publicKey),
      };
    } finally {
      privateKey.fill(0);
    }
  } finally {
    seed.fill(0);
  }
}

async function aesKey(secret, usage) {
  try {
    return await crypto.subtle.importKey('raw', secret, 'AES-GCM', false, [usage]);
  } finally {
    secret.fill(0);
  }
}

function parameters(iv, owner, revision) {
  return { name: 'AES-GCM', iv, tagLength: 128, additionalData: encoder.encode(`secret-vault/v1/${owner}/${revision}`) };
}

export async function seal(keys, notes, owner, revision) {
  const bytes = encoder.encode(JSON.stringify(notes));
  try {
    if (bytes.length > maxBytes) throw new RangeError('Notebook exceeds 256 KiB.');
    const [capsule, secret] = await keys.writer.encap();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await aesKey(secret, 'encrypt');
    const encrypted = await crypto.subtle.encrypt(parameters(iv, owner, revision), key, bytes);
    return { version: 1, revision, capsule: encode(capsule), iv: encode(iv), ciphertext: encode(new Uint8Array(encrypted)) };
  } finally {
    bytes.fill(0);
  }
}

export async function openJson(keys, envelope, owner) {
  if (envelope.version !== 1) throw new Error('Unknown vault version');
  const key = await aesKey(await keys.reader.decap(decode(envelope.capsule)), 'decrypt');
  const bytes = new Uint8Array(await crypto.subtle.decrypt(
    parameters(decode(envelope.iv), owner, envelope.revision), key, decode(envelope.ciphertext)
  ));
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } finally {
    bytes.fill(0);
  }
}

export async function unseal(keys, envelope, owner) {
  const notes = await openJson(keys, envelope, owner);
  if (!Array.isArray(notes) || notes.length > 100 || !notes.every(note =>
    typeof note?.title === 'string' && typeof note.body === 'string')) throw new Error('Invalid notebook');
  const seen = new Set();
  for (const note of notes) {
    if (note.attachments === undefined) continue;
    if (!Array.isArray(note.attachments) || note.attachments.length + seen.size > 8) throw new Error('Invalid attachments');
    for (const entry of note.attachments) {
      if (!entry || typeof entry.name !== 'string' || !entry.name || typeof entry.id !== 'string'
        || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(entry.id)
        || seen.has(entry.id) || typeof entry.key !== 'string' || decode(entry.key).length !== 32
        || typeof entry.iv !== 'string' || decode(entry.iv).length !== 12) throw new Error('Invalid attachment');
      seen.add(entry.id);
    }
  }
  return notes;
}

function fileParameters(owner, id, iv) {
  return { name: 'AES-GCM', iv, tagLength: 128, additionalData: encoder.encode(`secret-vault/file/v1/${owner}/${id}`) };
}

export async function encryptFile(file, owner) {
  const id = crypto.randomUUID();
  const raw = crypto.getRandomValues(new Uint8Array(32));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const entry = { id, name: file.name, key: encode(raw), iv: encode(iv) };
  const key = await aesKey(raw, 'encrypt');
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    const ciphertext = await crypto.subtle.encrypt(fileParameters(owner, id, iv), key, bytes);
    return { entry, blob: new Blob([ciphertext]) };
  } finally {
    bytes.fill(0);
  }
}

export async function decryptFile(entry, owner, blob) {
  const key = await aesKey(decode(entry.key), 'decrypt');
  return crypto.subtle.decrypt(fileParameters(owner, entry.id, decode(entry.iv)), key, await blob.arrayBuffer());
}
