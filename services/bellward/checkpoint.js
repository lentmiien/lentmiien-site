// Only durable facts belong here. Never save sessions, active seats, targets,
// live attack state, merchant offers, edit tokens or transient messages.
const { randomUUID } = require('node:crypto');
const { World, character, inn, enterRoom, DEFAULT_HOME, MAX_CHARACTERS } = require('./world');
const { createEnemy, respawnEnemy, recover, RECOVERY_MS } = require('./actors');
const { rules, stats } = require('./inventory');
const { uuid } = require('./commands');
const { free } = require('../../multiplayer/bellward/js/field');
const {
  zones,
  jobs,
  portraits,
  levels,
  equipment,
  creatures,
  medicines,
  salePrices,
  actionSets,
  capacity,
  story
} = require('./catalog');

const { statusLimits, POISON_INTERVAL_MS } = require('./status');
const maxStatuses = Object.values(statusLimits).reduce((n, { min, max }) => n + max - min + 1, 0);
const VERSION = 1;
const MAX_BYTES = 12 * 1024 * 1024;
const keys = [
  'id',
  'alias',
  'look',
  'job',
  'xp',
  'training',
  'zone',
  'home',
  'x',
  'z',
  'hp',
  'mp',
  'bag',
  'storage',
  'marks',
  'extra',
  'expired',
  'results',
  'stage',
  'hares',
  'thread',
  'pin',
  'survey',
  'errands',
  'mere',
  'stair',
  'net',
  'signal',
  'flock',
  'swifts',
  'founder',
  'hunt',
  'statuses',
  'poisonAt',
  'cooldowns',
  'recast',
  'harvest',
  'regen',
  'restyle'
];

function encode(world) {
  const owners = new Map();
  const characters = Array.from(world.characters, ([owner, p]) => {
    owners.set(p, owner);
    return [owner, Object.fromEntries(keys.map((key) => [key, p[key]]))];
  });
  const open = Array.from(world.loot.open.values(), ({ members, ...entry }) => ({
    ...entry,
    members: Array.from(members, ([p, roll]) => [owners.get(p), roll])
  }));
  const spawns = Object.entries(world.foes).flatMap(([field, enemies]) =>
    enemies.map((e) => {
      const row = [field, e.id, e.name, e.life, e.hp > 0 ? 0 : e.respawn];
      if (e.hp > 0 && e.hp < creatures[e.name].hp) row.push(e.hp, e.healAt || 0);
      if (e.rareAt || e.nextRare) row.push({ rareAt: e.rareAt, nextRare: !!e.nextRare });
      return row;
    })
  );
  const raw = JSON.stringify({ characters, open, serial: world.loot.serial, spawns });
  check(Buffer.byteLength(raw) <= MAX_BYTES);
  return raw;
}

function check(condition) {
  if (!condition) throw new Error('Invalid Bellward checkpoint');
}

const integer = (n, max = Number.MAX_SAFE_INTEGER, min = 0) =>
  Number.isSafeInteger(n) && n >= min && n <= max;
const known = (table, key) => typeof key === 'string' && Object.hasOwn(table, key);
const record = (value) => value && Object.getPrototypeOf(value) === Object.prototype;
const list = (value, limit) => Array.isArray(value) && value.length <= limit;

function fields(value, allowed) {
  check(record(value) && Object.keys(value).every((key) => allowed.includes(key)));
}

const questSteps = {
  thread: ['active', 'done'],
  stair: ['started', 'secured', 'done'],
  net: ['hunting', 'found', 'raised', 'done'],
  signal: ['waiting', 'rung', 'done'],
  flock: ['hunting', 'return', 'done'],
  swifts: ['asked', 'return', 'done'],
  founder: ['asked', 'return', 'done'],
  hunt: ['sentries', 'rime', 'iron', 'report', 'invited', 'bough', 'return', 'done']
};
const vanes = Object.values(zones).flatMap((zone) =>
  zone.sites.filter((s) => s.kind === 'vane').map((s) => s.id)
);
const nodes = Object.entries(zones).flatMap(([field, zone]) =>
  zone.sites.filter((s) => s.kind === 'node').map((s) => field + '/' + s.id)
);
const recasts = [
  'tonic',
  ...Object.keys(jobs).flatMap((job) => rules.abilities(job, 0).map((art) => job + '/' + art.id))
];

function validateStory(p) {
  check(integer(p.stage, story.length - 1) && integer(p.hares, 2));
  check(p.pin === undefined || p.pin === true);
  check(p.stage < 5 || p.pin);
  for (const [key, values] of Object.entries(questSteps))
    check(p[key] === undefined || values.includes(p[key]));
  if (p.survey !== undefined) {
    fields(p.survey, ['heard', 'returned']);
    const { heard, returned } = p.survey;
    check(
      list(heard, vanes.length) &&
        new Set(heard).size === heard.length &&
        heard.every((id) => vanes.includes(id))
    );
    check(typeof returned === 'boolean' && (!returned || heard.length === vanes.length));
  }
  if (p.mere !== undefined) {
    const flags = ['oil', 'north', 'east', 'done'];
    fields(p.mere, flags);
    check(flags.every((key) => typeof p.mere[key] === 'boolean'));
    check((!p.mere.done || (p.mere.east && p.mere.north)) && (p.mere.oil || (!p.mere.east && !p.mere.north)));
  }
  if (p.errands !== undefined) {
    fields(p.errands, ['reeds', 'moth']);
    check(p.errands.reeds === undefined || integer(p.errands.reeds, 2));
    check([undefined, 'hunting', 'return'].includes(p.errands.moth));
  }
}

function validateInventory(p) {
  for (const [bag, limit] of [
    [p.bag, rules.packLimit(p)],
    [p.storage, capacity.room]
  ]) {
    fields(bag, Object.keys(salePrices));
    check(Object.values(bag).every((n) => integer(n, limit)) && rules.count(bag) <= limit);
  }
  for (const item of Object.keys(equipment)) check((p.bag[item] || 0) + (p.storage[item] || 0) <= 1);
  if (p.extra !== undefined) {
    fields(p.extra, Object.keys(salePrices));
    for (const [item, stack] of Object.entries(p.extra)) {
      fields(stack, ['head', 'times']);
      const { head, times } = stack;
      check(!equipment[item] && list(times, 500000) && integer(head, times.length - 1));
      check(times.every((time, i) => integer(time) && (!i || times[i - 1] <= time)));
    }
  }
  check(p.expired === undefined || integer(p.expired));
  check(integer(p.marks));
}

function validateTraining(p) {
  fields(p.xp, Object.keys(jobs));
  fields(p.training, Object.keys(jobs));
  for (const job of Object.keys(jobs)) {
    check(integer(p.xp[job], levels.at(-1)));
    const kit = p.training[job];
    if (kit === undefined) continue;
    fields(kit, ['outfit', 'first', 'index', 'sets']);
    check(integer(kit.first, 1) && integer(kit.index, actionSets - 1));
    check(list(kit.sets, actionSets) && kit.sets.length === actionSets);
    const level = rules.progress(p.xp[job]).level;
    for (const set of kit.sets) {
      check(list(set, 10) && set.length === 10);
      check(set.every((key) => typeof key === 'string' && rules.bindingAllowed(job, kit, level, key)));
    }
    check(record(kit.outfit) && known(equipment, kit.outfit.weapon));
    for (const [slot, item] of Object.entries(kit.outfit)) {
      check(known(equipment, item) && equipment[item].slot === slot);
      check(rules.owns(p, item) && !rules.restriction(job, kit.outfit, item));
    }
  }
  const limits = stats(p);
  check(integer(p.hp, limits.hp, 1) && integer(p.mp, limits.mp));
  fields(p.cooldowns, recasts);
  fields(p.harvest, nodes);
  check(
    [...Object.values(p.cooldowns), ...Object.values(p.harvest), p.recast, p.restyle].every((n) => integer(n))
  );
  check(p.regen === undefined || integer(p.regen));
}

function checkDrop(entry, serial) {
  check(uuid(entry.id) && integer(entry.lot, serial, 1));
  check(known(creatures, entry.source));
  check(creatures[entry.source].loot.some(({ item }) => item === entry.item));
}

function validateStatuses({ statuses = [], poisonAt }, strict, now) {
  check(list(statuses, maxStatuses));
  const seen = new Set();
  for (const effect of statuses) {
    fields(effect, ['id', 'magnitude', 'until']);
    const { id, magnitude, until } = effect;
    check(known(statusLimits, id));
    const { min, max, seconds } = statusLimits[id];
    check(integer(magnitude, max, min) && integer(until));
    // An uploaded archive cannot turn a timed benefit into a permanent one.
    if (strict) check(until <= now + seconds * 1000);
    const key = id + '/' + magnitude;
    check(!seen.has(key));
    seen.add(key);
  }
  if (statuses.some((s) => s.id === 'poison')) {
    check(integer(poisonAt) && (!strict || poisonAt <= now + POISON_INTERVAL_MS));
  } else check(poisonAt === undefined);
}

function restoreCharacter(data, serial, strict, now) {
  fields(data, keys);
  check(integer(data.id, MAX_CHARACTERS, 1) && known(jobs, data.job) && known(portraits, data.look));
  check(data.alias === undefined || (data.alias && rules.characterName(data.alias) === data.alias));
  validateStory(data);
  validateInventory(data);
  validateTraining(data);
  if (strict && data.cooldowns.tonic) check(data.cooldowns.tonic <= now + medicines.tonic.recast * 1000);
  validateStatuses(data, strict, now);
  check(list(data.results, 8));
  for (const result of data.results) {
    fields(result, ['id', 'lot', 'source', 'item', 'winner', 'score', 'delivery']);
    checkDrop(result, serial);
    check(result.winner === null || integer(result.winner, MAX_CHARACTERS, 1));
    check(result.score === null || integer(result.score, 100, 1));
    check(
      result.delivery === undefined ||
        (result.winner === data.id && ['room', 'extra'].includes(result.delivery))
    );
  }
  if (strict) check(typeof data.home === 'string');
  const p = Object.assign(character(data.id), data, { visit: randomUUID(), message: 'Welcome back.' });
  check(typeof p.home === 'string' && typeof p.zone === 'string');
  if (!inn(p.home)) {
    check(!strict);
    p.home = DEFAULT_HOME;
  }
  if (
    !known(zones, p.zone) ||
    !Number.isFinite(p.x) ||
    !Number.isFinite(p.z) ||
    !free(zones[p.zone], p.x, p.z)
  ) {
    check(!strict);
    enterRoom(p);
    p.message = 'The road has changed. You’re back in your room in ' + zones[p.home].name + '.';
  }
  return p;
}

// Disk upgrades can add spawns or move a courier to safety. An uploaded
// replacement must already be a complete, valid save of this world.
function decode(raw, now, { strict = false } = {}) {
  check(typeof raw === 'string' && Buffer.byteLength(raw) <= MAX_BYTES);
  const data = JSON.parse(raw);
  if (strict) check(JSON.stringify(data) === raw);
  fields(data, ['characters', 'serial', 'open', 'spawns']);
  const { characters, serial, open, spawns } = data;
  check(list(characters, MAX_CHARACTERS) && integer(serial) && list(open, 256) && list(spawns, 10000));
  const world = new World();
  for (const pair of characters) {
    check(list(pair, 2) && pair.length === 2);
    const [owner, saved] = pair;
    check(
      typeof owner === 'string' && owner.length > 0 && owner.length <= 128 && !world.characters.has(owner)
    );
    const p = restoreCharacter(saved, serial, strict, now);
    check(p.id === world.characters.size + 1);
    world.characters.set(owner, p);
  }
  // Leave room for newly opened lots after a replacement. A poisoned
  // counter must not make the next ordinary save fail validation.
  if (strict) check(serial < Number.MAX_SAFE_INTEGER - 256);
  world.loot.serial = serial;
  for (const entry of open) {
    fields(entry, ['id', 'lot', 'item', 'source', 'expires', 'members']);
    checkDrop(entry, serial);
    check(
      !world.loot.open.has(entry.id) &&
        integer(entry.expires) &&
        list(entry.members, 8) &&
        entry.members.length
    );
    const members = new Map();
    for (const pair of entry.members) {
      check(list(pair, 2) && pair.length === 2);
      const [owner, roll] = pair;
      const player = world.characters.get(owner);
      check(player && !members.has(player) && (roll === null || integer(roll, 100)));
      members.set(player, roll);
    }
    world.loot.open.set(entry.id, { ...entry, members });
  }
  const seen = new Set();
  for (const row of spawns) {
    check(list(row, 8));
    const rareState = row.length === 6 || row.length === 8 ? row.pop() : undefined;
    check(row.length === 5 || row.length === 7);
    const [field, index, name, life, respawn, hp, healAt] = row;
    check(known(zones, field) && integer(index, zones[field].spawns.length - 1));
    const spawn = zones[field].spawns[index];
    const variant = !!spawn.rare && spawn.rare.name === name;
    check((spawn.name === name || variant) && integer(life, 9999999999, 1) && integer(respawn));
    if (rareState !== undefined) {
      fields(rareState, ['rareAt', 'nextRare']);
      check(spawn.rare && integer(rareState.rareAt) && typeof rareState.nextRare === 'boolean');
      if (strict) check(rareState.rareAt <= now + spawn.rare.interval * 1000);
      check(!rareState.nextRare || (!variant && respawn > 0 && respawn >= rareState.rareAt));
    }
    check(!variant || rareState?.rareAt > 0);
    if (strict) check(life < 9999999999);
    const key = field + '/' + index;
    check(!seen.has(key));
    seen.add(key);
    // Living encounters reset. Preserve absent lives until their original deadline.
    let enemy = createEnemy(field, index, respawn ? life : life + 1, now, variant, rareState?.rareAt);
    if (respawn) {
      Object.assign(enemy, { hp: 0, respawn, nextRare: rareState?.nextRare });
      if (respawn <= now) enemy = respawnEnemy(field, enemy, now);
    }
    if (row.length === 7) {
      check(!respawn && integer(hp, creatures[name].hp - 1, 1) && integer(healAt));
      Object.assign(enemy, { hp, healAt: healAt || now + RECOVERY_MS });
      recover(enemy, now);
    }
    world.foes[field][index] = enemy;
  }
  if (strict) {
    check(seen.size === Object.values(world.foes).reduce((n, foes) => n + foes.length, 0));
  }
  return world;
}

module.exports = { VERSION, MAX_BYTES, encode, decode };
