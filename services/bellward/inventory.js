const overflow = require('./overflow');
const catalog = require('./catalog');
const { equipment, recipes, capacity } = catalog;
const rules = require('../../multiplayer/bellward/js/training')(catalog);

const build = (p) => (p.training[p.job] ??= rules.training(p.job));
const level = (p) => rules.progress(p.xp[p.job]).level;
const stats = (p) => rules.breakdown(p.job, level(p), build(p)).total;
const maxHp = (p) => stats(p).hp;
const full = (p) => rules.count(p.bag) >= rules.packLimit(p);
const name = (item) => equipment[item]?.name || item;

// Both combat and the playtest panel advance the current job. Only the
// increase in each maximum is restored, including newly unlocked traits.
function gainExperience(p, amount) {
  const before = stats(p);
  const gained = Math.min(amount, catalog.levels.at(-1) - p.xp[p.job]);
  p.xp[p.job] += gained;
  const after = stats(p);
  p.hp += after.hp - before.hp;
  p.mp += after.mp - before.mp;
  return gained;
}

function award(p, item, now) {
  const sendHome = full(p);
  const bag = sendHome ? p.storage : p.bag;
  if (sendHome && rules.count(bag) >= capacity.room) {
    overflow.hold(p, item, now);
    return 'extra';
  }
  bag[item] = (bag[item] || 0) + 1;
  return sendHome ? 'room' : 'pack';
}

function craft(p, action) {
  if (!rules.recipeHere(p.zone, action)) return 'Only Senn in Rookfast can make that.';
  if (equipment[action] && (p.bag[action] || p.storage[action]))
    return 'Already crafted. Check your pack and room.';
  const costs = Object.entries(recipes[action]);
  if (costs.some(([key, count]) => !(p.bag[key] >= count))) return 'Missing materials.';
  // All recipes consume at least one carried unit, leaving space for the result.
  for (const [key, count] of costs) p.bag[key] -= count;
  p.bag[action] = (p.bag[action] || 0) + 1;
  return 'Crafted ' + name(action) + (equipment[action] ? ' · Equip it in Gear.' : '');
}

function equip(p, { slot, item }) {
  const kit = build(p);
  if (item) {
    if (equipment[item].slot !== slot || !rules.owns(p, item)) return 'That item is unavailable for this slot.';
    const reason = rules.restriction(p.job, kit.outfit, item);
    if (reason) return reason;
  }
  const previous = kit.outfit;
  kit.outfit = rules.change(p.job, previous, slot, item);
  // Swapping maximum HP or MP gear never restores resources.
  const limits = stats(p);
  p.hp = Math.min(p.hp, limits.hp);
  p.mp = Math.min(p.mp, limits.mp);
  const stowed = slot === 'weapon' && previous.offhand && !kit.outfit.offhand;
  return (
    (kit.outfit[slot] ? 'Equipped ' + name(kit.outfit[slot]) : catalog.slots[slot] + ' cleared') +
    (stowed ? ' · Put away ' + name(previous.offhand) : '')
  );
}

function transfer(p, { action, item, amount }) {
  if (p.zone !== 'room') return 'Enter your room at an inn to use storage.';
  if (action === 'discard') {
    if (!p.bag[item]) return 'No ' + item + ' in your pack.';
    p.bag[item]--;
    return 'Discarded 1 ' + item;
  }
  if (action === 'recoverPack' || action === 'recoverRoom') {
    const pack = action === 'recoverPack';
    const bag = pack ? p.bag : p.storage;
    if (rules.count(bag) + amount > (pack ? rules.packLimit(p) : capacity.room))
      return pack ? 'Pack is full.' : 'Room storage is full.';
    if (!overflow.recover(p, item, amount, bag)) return 'That amount is no longer in extra space.';
    return 'Recovered ' + amount + ' × ' + name(item) + (pack ? ' to pack' : ' to storage');
  }
  const deposit = action === 'store';
  const [from, to] = deposit ? [p.bag, p.storage] : [p.storage, p.bag];
  if (!(from[item] >= amount)) return 'That amount is unavailable.';
  if (deposit && Object.values(build(p).outfit).includes(item)) return 'Unequip that item first.';
  if (rules.count(to) + amount > (deposit ? capacity.room : rules.packLimit(p)))
    return deposit ? 'Room storage is full.' : 'Pack is full.';
  from[item] -= amount;
  to[item] = (to[item] || 0) + amount;
  if (deposit && equipment[item]) {
    const { slot } = equipment[item];
    for (const [job, kit] of Object.entries(p.training)) {
      if (kit.outfit[slot] === item) kit.outfit = rules.change(job, kit.outfit, slot, '');
    }
  }
  return (deposit ? 'Stored ' : 'Withdrew ') + amount + ' × ' + name(item);
}

function selectPath(p, { first }) {
  const kit = build(p);
  kit.first = first;
  // Changing the early branch can make another action inaccessible until level five.
  for (const set of kit.sets) {
    for (const [i, key] of set.entries()) if (!rules.bindingAllowed(p.job, kit, level(p), key)) set[i] = '';
  }
  p.hp = Math.min(p.hp, maxHp(p));
  return 'Training first · ' + catalog.jobs[p.job].branches[first].name;
}

function customize(p, { action, set, slot, key }) {
  const kit = build(p);
  if (action === 'selectSet') kit.index = set;
  else if (action === 'resetSet') kit.sets[set] = rules.freshSet(p.job, set);
  else {
    if (!rules.bindingAllowed(p.job, kit, level(p), key)) return 'That ability is locked for this job.';
    kit.sets[set][slot] = key;
  }
  return p.job + ' · Set ' + (set + 1) + (action === 'bind' ? ' · Key ' + ((slot + 1) % 10) + ' updated' : '');
}

module.exports = {
  rules,
  build,
  level,
  stats,
  maxHp,
  gainExperience,
  full,
  award,
  craft,
  equip,
  transfer,
  selectPath,
  customize
};
