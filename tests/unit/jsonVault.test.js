const { validateRecord, fieldName } = require('../../services/jsonVault/validation');
const { randomUUID } = require('node:crypto');

const defs = [{ _id: 'tag', encrypted: false, kind: 'json' }, { _id: 'secret', encrypted: true, kind: 'json' }];
const base64 = n => Buffer.alloc(n, 5).toString('base64');
const record = () => ({ id: randomUUID(), fields: ['tag','secret'], visible: { tag: ['travel'] },
  sealed: { version: 1, revision: 1, capsule: base64(1088), iv: base64(12), ciphertext: base64(32) } });

test('registry controls which fields can reach the database in plaintext', () => {
  expect(() => validateRecord(record(), defs, [])).not.toThrow();
  for (const changes of [{ visible: { tag: 'travel', secret: 'plaintext' } }, { visible: {} }, { sealed: null },
    { fields: ['tag','tag'] }, { author: 'forged' }, { visible: { tag: { $ne: 1 } } }]) {
    expect(() => validateRecord({ ...record(), ...changes }, defs, [])).toThrow();
  }
});

test('attachment definitions and multipart bytes must agree', () => {
  const body = record();
  const definitions = [defs[0], { ...defs[1], kind: 'file' }];
  expect(() => validateRecord(body, definitions, [{ fieldname: 'secret', size: 16 }])).not.toThrow();
  for (const files of [[], [{ fieldname: 'secret', size: 15 }], [{ fieldname: 'other', size: 16 }],
    [{ fieldname: 'secret', size: 8*1024*1024+17 }]]) expect(() => validateRecord(body, definitions, files)).toThrow();
});

test.each(['constructor','__proto__','x.y','$where','../f'])('rejects unsafe field name %s', name => {
  expect(fieldName(name)).toBe(false);
});
