const {
  jobs,
  techniques,
  recipes,
  portraits,
  equipment,
  slots,
  shortcuts,
  actionSets,
  capacity,
  merchants,
  medicines,
  salePrices
} = require('./catalog');
const { characterName } = require('./inventory').rules;

const isVote = (action) => action === 'roll' || action === 'pass';
const uuid = (id) =>
  typeof id === 'string' && id.length === 36 && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);
const axis = (n) => Number.isFinite(n) && Math.abs(n) <= 1;
const index = (limit) => (i) => Number.isInteger(i) && i >= 0 && i < limit;
const set = index(actionSets);
const arts = new Set([
  ...techniques.map((art) => art.id),
  ...Object.values(jobs).flatMap((job) => [job.signature.id, ...job.branches.map((branch) => branch.ability.id)])
]);
const standard = new Set([
  '',
  'use',
  ...Object.keys(medicines),
  'leave',
  ...Object.keys(jobs),
  ...Object.keys(recipes),
  ...Object.keys(portraits)
]);
const materials = new Set(Object.values(recipes).flatMap((cost) => Object.keys(cost)));
const storable = {
  item: (id) => materials.has(id) || (typeof id === 'string' && Object.hasOwn(recipes, id)),
  amount: (n) => Number.isInteger(n) && n >= 1 && n <= capacity.room
};
const vote = { drop: uuid };
const trade = {
  merchant: (key) => typeof key === 'string' && Object.hasOwn(merchants, key),
  item: (key) => typeof key === 'string' && Object.hasOwn(salePrices, key),
  amount: (n) => Number.isInteger(n) && n >= 1 && n <= capacity.pack + 2 * capacity.upgrade,
  ticket: uuid
};
const combat = {
  target: (key) =>
    key === undefined ||
    (typeof key === 'string' && key.length <= 32 && /^[a-z]{1,12}-\d{1,3}-\d{1,10}$/.test(key))
};
const schema = new Map([
  ['attack', combat],
  ...Array.from(arts, (action) => [action, combat]),
  ['roll', vote],
  ['pass', vote],
  ['buy', trade],
  ['sell', trade],
  [
    'equip',
    {
      slot: (slot) => typeof slot === 'string' && Object.hasOwn(slots, slot),
      item: (id) => typeof id === 'string' && (id === '' || Object.hasOwn(equipment, id))
    }
  ],
  ['branch', { first: index(2) }],
  ['rename', { name: characterName }],
  ['selectSet', { set }],
  ['resetSet', { set }],
  [
    'bind',
    {
      set,
      slot: index(10),
      key: (key) => typeof key === 'string' && (key === '' || arts.has(key) || Object.hasOwn(shortcuts, key))
    }
  ],
  ['store', storable],
  ['withdraw', storable],
  ['recoverPack', storable],
  ['recoverRoom', storable],
  ['discard', { item: (id) => materials.has(id) || Object.values(medicines).some((m) => m.item === id) }]
]);
const common = new Set(['x', 'z', 'action', 'walk']);

function validInput(body) {
  if (!body || Object.getPrototypeOf(body) !== Object.prototype || !axis(body.x) || !axis(body.z)) return false;
  if (Object.hasOwn(body, 'walk') && typeof body.walk !== 'boolean') return false;
  const rules = standard.has(body.action) ? {} : schema.get(body.action);
  return (
    !!rules &&
    Object.keys(body).every((key) => common.has(key) || Object.hasOwn(rules, key)) &&
    Object.entries(rules).every(([key, accepts]) => accepts(body[key]))
  );
}

module.exports = { isVote, arts, validInput, uuid };
