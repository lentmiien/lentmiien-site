const { batchInput } = require('../../services/taric/batches');

const item = { jan: '00123456', descriptive_name: 'Toy', input_hs_code: '9503.00' };
test('batch validation preserves repeated JAN positions and normalizes HS', () => {
  const normalized = { ...item, input_hs_code: '950300', test: true };
  expect(batchInput({ test: true, items: [item, item] })).toEqual([normalized, normalized]);
  expect(batchInput({ items: [item] })[0].test).toBe(false);
});
test.each([null, [], {}, { items: [] }, { items: Array(101).fill(item) }, { items: [item, null] },
  { items: [{ ...item, jan: 12345678 }] }, { items: [item], test: null }, { items: [item], owner: 'other' },
  { items: [{ ...item, test: true }] }, { items: [{ ...item, item_code: 'OTHER-1' }] }])(
  'rejects invalid batch %#', value => expect(() => batchInput(value)).toThrow('INVALID_REQUEST'));
