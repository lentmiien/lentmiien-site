const own = (o, k) => Object.hasOwn(o, k);
const object = o => o !== null && typeof o === 'object' && !Array.isArray(o);
const exact = (o, keys) => object(o) && Object.keys(o).length === keys.length && keys.every(k => own(o, k));
function check(ok, status = 400) {
  if (!ok) throw Object.assign(new Error('Invalid vault operation'), { vaultStatus: status });
}
const fieldName = s => typeof s === 'string' && /^[A-Za-z][A-Za-z0-9_]{0,47}$/.test(s)
  && !own(Object.prototype, s) && s !== 'prototype';
const uuid = s => typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s);
const names = list => Array.isArray(list) && list.length > 0 && list.length <= 32 &&
  list.every(fieldName) && new Set(list).size === list.length;
function jsonValue(v, depth = 0) {
  if (depth > 16) return false;
  if (Array.isArray(v)) return v.every(item => jsonValue(item, depth + 1));
  if (object(v)) return Object.entries(v).every(([k, val]) =>
    k.length > 0 && k.length <= 128 && !/[.$\x00]/.test(k) && !own(Object.prototype, k) &&
    k !== 'prototype' && jsonValue(val, depth + 1));
  return typeof v !== 'number' || Number.isFinite(v);
}
function binary(s, min, max = min) {
  if (typeof s !== 'string' || s.length > 4 * Math.ceil(max / 3)) return false;
  const b = Buffer.from(s, 'base64');
  return b.length >= min && b.length <= max && b.toString('base64') === s;
}
function validateRecord(body, defs, uploads) {
  check(exact(body, ['id', 'fields', 'visible', 'sealed']) && uuid(body.id) && names(body.fields));
  check(defs.length === body.fields.length && defs.every(d => body.fields.includes(d._id)) && object(body.visible));
  const visible = defs.filter(d => !d.encrypted);
  check(exact(body.visible, visible.map(d => d._id)) && jsonValue(body.visible));
  const files = defs.filter(d => d.kind === 'file');
  check(uploads.length === files.length && files.every(d =>
    uploads.some(f => f.fieldname === d._id && f.size <= 8 * 1024 * 1024 + (d.encrypted ? 16 : 0) && (!d.encrypted || f.size >= 16))));
  for (const d of files.filter(f => !f.encrypted)) {
    const value = body.visible[d._id];
    check(exact(value, ['name']) && typeof value.name === 'string' && value.name.length > 0 && value.name.length <= 255);
  }
  const e = body.sealed;
  if (visible.length === defs.length) check(e === null);
  else check(exact(e, ['version','revision','capsule','iv','ciphertext']) && e.version === 1 && e.revision === 1 &&
    binary(e.capsule, 1088) && binary(e.iv, 12) && binary(e.ciphertext, 18, 256 * 1024 + 16));
}
module.exports = { exact, check, fieldName, names, uuid, validateRecord };
