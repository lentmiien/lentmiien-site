const { World } = require('../../../services/bellward/world');
const { encode, decode } = require('../../../services/bellward/checkpoint');
const { backup, readBackup } = require('../../../services/bellward/backup');
const { levels, creatures } = require('../../../services/bellward/catalog');
const { build, stats } = require('../../../services/bellward/inventory');
const { applyStatus, statusView, tickStatuses } = require('../../../services/bellward/status');

const idle = { action: '', x: 0, z: 0 };
const start = 100000;
let world, p, friend;
beforeEach(() => {
  world = new World();
  for (const owner of ['one', 'two']) world.play(owner, idle, start);
  [p, friend] = world.party;
});

function drink(time = start + 125) {
  return world.play('one', { ...idle, action: 'bitterleaf' }, time).state.me;
}

test('Bitterleaf costs one unit, can be bound, and covers new ailments only', () => {
  expect(drink().message).toContain('No Bitterleaf');
  const forge = world.sites.city.find((site) => site.forge);
  Object.assign(p, { x: forge.x, z: forge.z, bag: { reed: 4, ore: 2 } });
  const act = (action, dt, extra) => world.play('one', { ...idle, action, ...extra }, start + dt).state.me;
  expect(act('Bitterleaf', 250).bag.Bitterleaf).toBe(1);
  expect(act('Bitterleaf', 375).bag).toEqual({ Bitterleaf: 2, reed: 0, ore: 0 });
  expect(act('bind', 500, { set: 0, slot: 9, key: 'bitterleaf' }).kit.sets[0][9]).toBe('bitterleaf');
  applyStatus(p, creatures['Tor ram'].ailment, start + 500);
  const me = drink(start + 625);
  expect(me.statuses).toEqual([
    { id: 'attackDown', magnitude: 4, seconds: 8 },
    { id: 'ward', magnitude: 25, seconds: 120 }
  ]);
  expect(me.resistance).toBe(25);
  expect(me.bag.Bitterleaf).toBe(1);
  expect(drink(start + 750).message).toMatch(/still active/);
  expect(p.bag.Bitterleaf).toBe(1);
  const saved = decode(encode(world), start + 10000);
  expect(saved.play('one', idle, start + 10000).state.me.statuses).toEqual([
    { id: 'ward', magnitude: 25, seconds: 111 }
  ]);
  expect(drink(start + 120625).bag.Bitterleaf).toBe(0);
});

test.each([
  [false, false, false, 0, 4, 8000],
  [true, false, false, 10, 3, 7200],
  [false, true, false, 15, 3, 6800],
  [false, false, true, 25, 3, 6000],
  [true, true, true, 50, 2, 4000]
])(
  'resistance from trait %s, gear %s and drink %s reduces both strength and time',
  (trait, gear, tea, resist, magnitude, ms) => {
    if (trait) p.xp.Bulwark = levels[1];
    if (gear) {
      p.bag.Gaiters = 1;
      build(p).outfit.feet = 'Gaiters';
    }
    if (tea) {
      p.bag.Bitterleaf = 1;
      drink();
    }
    const ram = world.foes.scar.find((e) => e.name === 'Tor ram');
    const time = start + 500;
    world.strike('scar', ram, p, time);
    const me = world.snapshot(p, time).me;
    expect(me.resistance).toBe(resist);
    expect(me.attackPower).toBe(stats(p).power - magnitude);
    expect(p.statuses.find((s) => s.id === 'attackDown')).toEqual({
      id: 'attackDown',
      magnitude,
      until: time + ms
    });
    world.strike('scar', ram, p, time + 2000);
    expect(world.snapshot(p, time + ms).me.attackPower).toBe(stats(p).power);
  }
);

test('even maximum resistance leaves a shorter, weaker poison and the original tick rhythm', () => {
  p.xp.Bulwark = levels[1];
  Object.assign(build(p).outfit, { feet: 'Gaiters', charm: 'Clasp' });
  Object.assign(p.bag, { Gaiters: 1, Clasp: 1, Bitterleaf: 1 });
  drink();
  const t = start + 500;
  const moth = world.foes.nest.find((e) => e.name === 'Shroud moth');
  world.strike('nest', moth, p, t);
  const before = p.hp;
  expect(world.snapshot(p, t).me.resistance).toBe(60);
  expect(p.statuses).toContainEqual({ id: 'poison', magnitude: 1, until: t + 3200 });
  tickStatuses(p, t + 999);
  expect(p.hp).toBe(before);
  tickStatuses(p, t + 1000);
  expect(p.hp).toBe(before - 1);
  const saved = decode(encode(world), t + 1100).characters.get('one');
  tickStatuses(saved, t + 2999);
  expect(saved.hp).toBe(before - 1);
  tickStatuses(saved, t + 3000);
  expect(saved.hp).toBe(before - 2);
  tickStatuses(saved, t + 3200);
  expect(statusView(saved, t + 3200).map((s) => s.id)).toEqual(['ward']);
  tickStatuses(p, t + 60000);
  expect(p.hp).toBe(before - 1);
});

test('poison cannot kill a fleeing courier, defeat clears benefits and ailments together', () => {
  applyStatus(p, creatures['Shroud moth'].ailment, start);
  applyStatus(p, { id: 'guard', seconds: 5, magnitude: 6 }, start);
  p.hp = 2;
  p.regen = start + 5000;
  world.tick(start + 1000);
  expect(p.hp).toBe(1);
  const ticks = (who) => world.snapshot(who, start + 1000).events.filter((e) => e.action === 'poison');
  expect(ticks(p)).toEqual([expect.objectContaining({ amount: 1, target: p.id })]);
  expect(ticks(friend)).toEqual([]);
  world.strike('downs', world.foes.downs[0], p, start + 1200);
  expect(p.zone).toBe('room');
  expect(p.statuses).toEqual([]);
  expect(p.hp).toBe(stats(p).hp);
});

test('a real Ring Dance affects nearby swings and haste, keeps other rooms private and expires', () => {
  p.job = 'Dancer';
  p.xp.Dancer = levels[4];
  const hare = world.foes.downs[0];
  Object.assign(p, { zone: 'downs', x: hare.x, z: hare.z + 2 });
  Object.assign(friend, { zone: 'downs', x: hare.x, z: hare.z + 1, target: 0 });
  world.play('third', idle, start);
  world.play('fourth', idle, start);
  Object.assign(world.party[3], { zone: 'downs', x: p.x, z: p.z + 7.01 });
  world.engage(p, { action: 'ringDance' }, start);
  const state = world.snapshot(friend, start);
  expect(state.me.statuses).toEqual([
    { id: 'haste', magnitude: 2, seconds: 4 },
    { id: 'attackUp', magnitude: 2, seconds: 4 }
  ]);
  for (const member of [...state.party, ...state.looks]) expect(member).not.toHaveProperty('statuses');
  expect(world.party[2].statuses).toEqual([]);
  expect(world.party[3].statuses).toEqual([]);
  world.tick(start + 250);
  expect(hare.hp).toBe(30 - 9);
  expect(friend.swing).toBe(start + 1000);
  expect(world.snapshot(friend, start + 4000).me).toMatchObject({ statuses: [], attackPower: 7 });
});

test('the strongest guard yields to the remaining weaker one at the exact deadline', () => {
  applyStatus(p, { id: 'guard', magnitude: 4, seconds: 8 }, start);
  applyStatus(p, { id: 'guard', magnitude: 6, seconds: 5 }, start);
  applyStatus(p, { id: 'guard', magnitude: 6, seconds: 3 }, start);
  expect(statusView(p, start + 4999)).toEqual([{ id: 'guard', magnitude: 6, seconds: 1 }]);
  expect(statusView(p, start + 5000)).toEqual([{ id: 'guard', magnitude: 4, seconds: 3 }]);
  expect(statusView(p, start + 8000)).toEqual([]);
});

test.each(['statuses', 'magnitude', 'seconds', 'resistance', 'chance', 'nextRare', 'roll', 'rareAt'])(
  'the browser cannot supply %s',
  (key) => {
    p.bag.Bitterleaf = 1;
    expect(world.play('one', { ...idle, action: 'bitterleaf', [key]: 1 }, start + 125).status).toBe(400);
    expect(p.bag.Bitterleaf).toBe(1);
  }
);

test.each([
  { id: 'ward', magnitude: 100, until: start },
  { id: 'attackDown', magnitude: -1, until: start },
  { id: 'attackUp', magnitude: 2, until: -1 },
  { id: 'poison', magnitude: 3, until: start },
  { id: 'unknown', magnitude: 1, until: start }
])('reject a corrupt status %j', (effect) => {
  p.statuses.push(effect);
  expect(() => decode(encode(world), start)).toThrow('Invalid Bellward checkpoint');
});

test('ZIP restore preserves absolute timers, overlapping strengths and the next poison tick', () => {
  for (const effect of [
    { id: 'guard', magnitude: 4, seconds: 8 },
    { id: 'guard', magnitude: 6, seconds: 6 },
    { id: 'haste', magnitude: 2, seconds: 6 },
    { id: 'attackUp', magnitude: 2, seconds: 5 },
    { id: 'ward', magnitude: 25, seconds: 120 },
    creatures['Tor ram'].ailment,
    creatures['Shroud moth'].ailment
  ])
    applyStatus(p, effect, start);
  const zip = backup(encode(world));
  const restored = readBackup(zip, start).world.characters.get('one');
  expect(restored.statuses).toEqual(p.statuses);
  expect(statusView(restored, start)).toHaveLength(6);
  tickStatuses(restored, start + 1000);
  expect(restored.hp).toBe(p.hp - 4);
  expect(restored.poisonAt).toBe(start + 3000);
  const offline = readBackup(zip, start + 120000).world.characters.get('one');
  tickStatuses(offline, start + 120000);
  expect(offline.hp).toBe(p.hp);
  expect(offline.statuses).toEqual([]);
  expect(offline.poisonAt).toBeUndefined();
});

test.each([
  ['a duplicated strength', () => p.statuses.push({ ...p.statuses[0] })],
  ['a permanent ward', () => p.statuses[0].until++],
  ['an extended poison', () => p.statuses[1].until++],
  ['a delayed tick', () => (p.poisonAt = start + 2001)],
  ['an orphaned tick', () => p.statuses.pop()]
])('archive restore refuses %s', (_, corrupt) => {
  applyStatus(p, { id: 'ward', magnitude: 25, seconds: 120 }, start);
  applyStatus(p, creatures['Rime moth'].ailment, start);
  corrupt();
  expect(() => readBackup(backup(encode(world)), start)).toThrow('Invalid Bellward checkpoint');
});
