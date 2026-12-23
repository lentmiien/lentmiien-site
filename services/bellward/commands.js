const { jobs, recipes, portraits, equipment, slots, shortcuts, actionSets, capacity } = require('./catalog');

const isVote = (action) => action === 'roll' || action === 'pass';
const dropId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const axis = (n) => Number.isFinite(n) && Math.abs(n) <= 1;
const index = (limit) => (i) => Number.isInteger(i) && i >= 0 && i < limit;
const set = index(actionSets);
const arts = new Set(
  Object.values(jobs).flatMap((job) => [job.signature.id, ...job.branches.map((branch) => branch.ability.id)])
);
const standard = new Set([
  '',
  'use',
  'tonic',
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
const vote = { drop: (id) => typeof id === 'string' && id.length === 36 && dropId.test(id) };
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
  [
    'equip',
    {
      slot: (slot) => typeof slot === 'string' && Object.hasOwn(slots, slot),
      item: (id) => typeof id === 'string' && (id === '' || Object.hasOwn(equipment, id))
    }
  ],
  ['branch', { first: index(2) }],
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
  ['discard', { item: (id) => materials.has(id) || id === 'Tonic' }]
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

module.exports = { isVote, arts, validInput };
