const { World } = require('../../../services/bellward/world');
const { zones, levels, creatures, elements, jobs, techniques } = require('../../../services/bellward/catalog');
const { build, rules, stats } = require('../../../services/bellward/inventory');
const { senses, updateEnemy } = require('../../../services/bellward/actors');

const start = 10000;
const idle = { x: 0, z: 0, action: '' };
let world, a, b;
beforeEach(() => {
  world = new World();
  for (const key of ['a', 'b']) world.play(key, idle, start);
  [a, b] = world.party;
});

test('every element has a counter, with gentle field-specific modifiers and neutral options', () => {
  expect(elements.Fire).toBe('Ice');
  expect(elements.Water).toBe('Fire');
  expect(Object.values(elements).sort()).toEqual(Object.keys(elements).sort());
  const arts = Object.keys(jobs).flatMap((job) => rules.abilities(job, 0));
  for (const element of Object.keys(elements)) {
    expect(arts.some((art) => art.element === element && art.damage)).toBe(true);
  }
  for (const foe of Object.values(creatures)) {
    expect(foe.affinity).toBeGreaterThan(0);
    expect(foe.affinity).toBeLessThanOrEqual(15);
    const { weak, resists } = rules.matchup(foe);
    expect(elements[weak]).toBe(foe.element);
    expect(elements[foe.element]).toBe(resists);
    expect(rules.damage(100, weak, foe)).toBe(100 + foe.affinity);
    expect(rules.damage(100, resists, foe)).toBe(100 - foe.affinity);
    expect(rules.damage(100, undefined, foe)).toBe(100);
    expect(rules.damage(100, foe.element, foe)).toBe(100);
  }
});

test('Flashfire scales each hit separately after potency. Resonance stays a flat bonus', () => {
  const [eel, moth] = world.foes.mere;
  Object.assign(a, { job: 'Cinder', zone: 'mere', x: eel.x, z: eel.z + 2 });
  a.xp.Cinder = levels[1];
  eel.chain = { id: b.id, until: start + 100 };
  // A mixed pull at the edge of the wood, with different elements in one cast.
  Object.assign(moth, { name: 'Hush moth', x: eel.x + 1, z: eel.z, hp: 70 });
  world.engage(a, { action: 'skill', target: eel.key }, start);
  expect(stats(a).potency).toBe(3);
  expect(eel.hp).toBe(212 - 18 - 12); // (18 + 3) x 0.85 then Resonance
  expect(moth.hp).toBe(70 - 18); // (14 + 3) x 1.08
  expect(world.events).toEqual([
    expect.objectContaining({ action: 'splash', element: 'Fire', amount: 18 }),
    expect.objectContaining({ action: 'cast', element: 'Fire', amount: 30 })
  ]);
  expect(a.mp).toBe(22);
  expect(a.message).toContain('Resonance +12');
  expect(moth.focus).toBe(a.id);
  world.tick(start + 250);
  expect(eel.hp).toBe(212 - 18 - 12 - 10); // plain swing
});

test('a water creature takes extra lightning damage and a neutral swing always works at zero MP', () => {
  const eel = world.foes.mere[0];
  Object.assign(a, { zone: 'mere', x: eel.x, z: eel.z + 2, mp: 7 });
  a.xp.Bulwark = levels[4];
  world.engage(a, { action: 'bellRush', target: eel.key }, start);
  expect(a.mp).toBe(0);
  expect(eel.hp).toBe(212 - 26);
  world.tick(start + 250);
  expect(eel.hp).toBe(212 - 26 - 11);
  expect(a.mp).toBe(0);
});

test('insufficient MP and invalid, locked or braced targets cost nothing and do not start recasts', () => {
  const hart = world.foes.wood[3];
  Object.assign(a, { zone: 'wood', x: hart.x, z: hart.z + 2, mp: 5 });
  const request = { action: 'skill', target: hart.key };
  world.engage(a, request, start);
  expect(a.message).toMatch(/needs 6 MP/);
  expect(a).toMatchObject({ target: null, cooldowns: {}, recast: 0, mp: 5 });
  expect(hart.focus).toBeNull();
  a.mp = 6;
  world.engage(a, { ...request, action: 'shelter' }, start);
  world.engage(a, { ...request, target: 'wood-3-0' }, start);
  hart.phase = 'toll';
  world.engage(a, request, start);
  expect(a).toMatchObject({ cooldowns: {}, recast: 0, mp: 6 });
  hart.phase = 'roam';
  world.engage(a, request, start);
  expect(a.mp).toBe(0);
  expect(a.cooldowns['Bulwark/skill']).toBe(start + 9000);
});

test('party support charges the caster once, even with several beneficiaries', () => {
  a.xp.Bulwark = levels.at(-1);
  a.hp = b.hp = 10;
  for (const art of techniques) expect(art.mp).toBeGreaterThan(0);
  const cost = techniques.find((art) => art.id === 'lampguard').mp;
  a.mp = cost - 1;
  world.engage(a, { action: 'lampguard' }, start);
  expect(b.hp).toBe(10);
  expect(a.recast).toBe(0);
  a.mp = cost;
  world.engage(a, { action: 'lampguard' }, start);
  expect([a.hp, b.hp, a.mp, b.mp]).toEqual([24, 24, 0, 30]);
});

test('recovery is slower afield and stops under attack. Job changes never refill MP', () => {
  a.mp = 0;
  world.tick(start + 250);
  expect(a.mp).toBe(8);
  const boar = world.foes.downs[3];
  Object.assign(a, { zone: 'downs', x: boar.x, z: boar.z + 2 });
  world.tick(start + 2250);
  expect(a.mp).toBe(10);
  Object.assign(boar, { phase: 'strike', focus: a.id });
  world.tick(start + 4250);
  expect(a.mp).toBe(10);
  Object.assign(a, { zone: 'city', x: -6, z: 2, mp: 4 });
  world.use(a, { action: 'Cantor' }, start + 4250);
  expect(a.mp).toBe(4);
  a.mp = stats(a).mp;
  world.use(a, { action: 'Bulwark' }, start + 4250);
  expect(a.mp).toBe(30);
  Object.assign(a, { zone: 'downs', hp: 1, mp: 0 });
  world.strike(a.zone, boar, a, start + 4500);
  expect(a).toMatchObject({ zone: 'room', mp: 30, hp: 78 });
});

test('a potion stacks from trade and crafting, restores only missing MP and has no healing multiplier', () => {
  a.regen = Infinity;
  const act = (action, ms, data) => world.play('a', { ...idle, action, ...data }, start + ms).state.me;
  Object.assign(a, { x: -2.4, z: -3, marks: 16 });
  const { trade } = act('', 250);
  expect(act('buy', 500, { merchant: 'Nim', ticket: trade.ticket, amount: 2, item: 'Ether' })).toMatchObject({
    bag: { Ether: 2 },
    marks: 0
  });
  Object.assign(a, { x: 6, z: 2 });
  Object.assign(a.bag, { reed: 2, ore: 2 });
  act('Ether', 750);
  expect(act('Ether', 1000).bag).toMatchObject({ reed: 0, ore: 0, Ether: 4 });
  expect(act('ether', 1250).bag.Ether).toBe(4);
  a.mp = 0;
  build(a).outfit.offhand = 'Primer';
  expect(act('ether', 1500)).toMatchObject({ mp: 24, hp: 78, bag: { Ether: 3 } });
  expect(act('ether', 1750)).toMatchObject({ mp: 30, message: 'Ether · restored 6 MP', bag: { Ether: 2 } });
  expect(world.events.at(-1)).toMatchObject({ action: 'drink', skill: 'ether', amount: 6 });
  a.mp = a.bag.Ether = 0;
  expect(act('ether', 2000).mp).toBe(0);
});

test.each([
  ['downs', 3],
  ['wood', 0]
])('%s wildlife ignores overlevelled visitors, including during notice, and retaliates on attack', (zone, id) => {
  const e = world.foes[zone][id];
  e.angle = 0;
  e.wait = Infinity;
  const subject = creatures[e.name].level;
  for (const p of [a, b]) Object.assign(p, { zone, x: e.x, z: e.z + 2, loudUntil: Infinity, safeUntil: 0 });
  a.xp.Bulwark = levels[subject + 2];
  const strike = jest.fn();
  expect(senses(zones[zone], e, a, start)).toBe(true);
  updateEnemy(zones[zone], e, [a], start, strike);
  expect(e.watch).toBe(a.id);
  a.xp.Bulwark = levels[subject + 3];
  updateEnemy(zones[zone], e, [a], start + 1000, strike);
  expect(e.phase).toBe('roam');
  expect(e.watch).toBeNull();
  updateEnemy(zones[zone], e, [a, b], start + 1250, strike);
  expect(e.watch).toBe(b.id);
  expect(strike).not.toHaveBeenCalled();
  world.engage(a, { action: 'attack', target: e.key }, start + 1500);
  updateEnemy(zones[zone], e, [a, b], start + 1750, strike);
  expect(strike).toHaveBeenCalledWith(a);
});
