// The desk can edit existing couriers but never admits one or exposes account keys.
const { randomUUID } = require('node:crypto');
const { jobs, levels, zones, salePrices, equipment, capacity } = require('./catalog');
const { uuid } = require('./commands');
const { level, stats, gainExperience, rules, award } = require('./inventory');

const items = [...Object.keys(salePrices), 'BellPin']
  .map((item) => ({
    item,
    name: equipment[item]?.name || item,
    max: equipment[item] ? 1 : capacity.room
  }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en'));
const maxMarks = 1000000;

function roster(world, now = Date.now(), owner) {
  const online = new Set(world.active(now));
  const players = Array.from(world.characters.values(), (p) => {
    const current = level(p);
    const { hp, mp, power, defense, range, potency, healing } = stats(p);
    return {
      visit: p.visit,
      id: p.id,
      alias: p.alias,
      self: p === world.characters.get(owner),
      online: online.has(p),
      area: zones[p.zone].name,
      job: p.job,
      level: current,
      xp: p.xp[p.job],
      next: levels[current],
      hp: p.hp,
      maxHp: hp,
      mp: p.mp,
      maxMp: mp,
      marks: p.marks,
      power,
      defense,
      range,
      potency,
      healing,
      fighting: online.has(p) && world.inCombat(p)
    };
  });
  return { cap: levels.length, players, items, maxMarks };
}

const positive = (n, limit) => Number.isInteger(n) && n > 0 && n <= limit;

function validEdit(action, input) {
  if (!input || Object.getPrototypeOf(input) !== Object.prototype) return false;
  const { visit, job, from, to, item, amount, confirm } = input;
  if (!uuid(visit) || typeof job !== 'string' || !Object.hasOwn(jobs, job) || !positive(from, levels.length))
    return false;
  if (Object.keys(input).length !== (action === 'item' ? 5 : 4)) return false;
  switch (action) {
    case 'level':
      return positive(to, levels.length) && to > from;
    case 'item':
      return positive(amount, items.find((choice) => choice.item === item)?.max);
    case 'marks':
      return positive(amount, maxMarks);
    case 'reset':
      return confirm === true;
    default:
      return false;
  }
}

function edit(world, action, input, now = Date.now()) {
  if (!validEdit(action, input)) return 400;
  const { visit, job, from, to, item, amount } = input;
  const p = [...world.characters.values()].find((player) => player.visit === visit);
  if (!p) return 404;
  if (p.job !== job || level(p) !== from) return 409;

  if (action === 'reset') {
    world.restart(p, now);
    return 200;
  }
  if (action === 'level') {
    gainExperience(p, levels[to - 1] - p.xp[job]);
    p.message = 'Playtest · ' + job + ' raised to Lv. ' + to + ' · Check Skills';
  } else if (action === 'marks') {
    if (!Number.isSafeInteger(p.marks + amount)) return 409;
    p.marks += amount;
    p.message = 'Playtest · +' + amount + ' marks';
  } else {
    if (equipment[item] && (rules.owns(p, item) || p.storage[item])) return 409;
    if (item === 'BellPin') p.pin = true;
    else {
      // Reject the entire gift if it would create expiring extra space.
      const space = rules.packLimit(p) - rules.count(p.bag) + capacity.room - rules.count(p.storage);
      if (amount > space) return 409;
      for (let i = 0; i < amount; i++) award(p, item, now);
    }
    p.message = 'Playtest · +' + amount + ' × ' + (equipment[item]?.name || item);
  }
  // Do not repeat a grant on double submit or after a missing acknowledgement.
  p.visit = randomUUID();
  return 200;
}

module.exports = { roster, validEdit, edit };
