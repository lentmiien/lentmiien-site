const { World } = require('../../../services/bellward/world');
const { zones, creatures, levels, recipes, salePrices } = require('../../../services/bellward/catalog');
const { stats } = require('../../../services/bellward/inventory');
const { vitals } = require('../../../services/bellward/bestiary');
const {
  origins,
  landmarks,
  arches,
  worldPoint,
  project,
  seesKeep,
  ground,
  pathX,
  free,
  restored,
  banks,
  dryLand,
  inside
} = require('../../../multiplayer/bellward/js/field');
const atlas = require('../../../multiplayer/bellward/scripts/atlas-data.cjs');

const idle = { action: '', x: 0, z: 0 };
const route = ['mere', 'rush', 'scar', 'mead'];
const enemy = (zone, name) => world.foes[zone].find((e) => e.name === name);
let world, now, p, friend;

beforeEach(() => {
  world = new World();
  now = 10000;
  for (const name of ['a', 'b']) world.play(name, idle, now);
  [p, friend] = world.party;
});
function play(action = '', rest = {}, key = 'a') {
  const result = world.play(key, { ...idle, action, ...rest }, (now += 125));
  expect(result.status).toBe(200);
  return result.state.me;
}
function use(zone, key, visitor = p) {
  const site = world.sites[zone].find((s) => s.id === key || s.name === key);
  Object.assign(visitor, { zone, x: site.x, z: site.z });
  return play('use', {}, visitor === p ? 'a' : 'b');
}

test('the chart has 500 distinct outdoor sites, including the actual fields but no private room or towns', () => {
  const fields = atlas.plan();
  const built = Object.keys(zones).filter((id) => !zones[id].private && id !== 'city');
  expect(fields).toHaveLength(500);
  expect(new Set(fields.map((f) => f.id)).size).toBe(500);
  expect(new Set(fields.map((f) => f.x + ',' + f.z)).size).toBe(500);
  expect(
    fields
      .filter((f) => zones[f.id])
      .map((f) => f.id)
      .sort()
  ).toEqual(built.sort());
  expect(Object.keys(origins).sort()).toEqual([...built, 'city'].sort());
  expect(atlas.cities.length).toBeGreaterThan(10);
  expect(atlas.villages.length).toBeGreaterThan(atlas.cities.length * 2);
  expect(atlas.cities).toContainEqual(['Rookfast', ...landmarks.keep]);
  expect(atlas.villages).toContainEqual(['Larkspire', ...origins.city]);
  expect([...atlas.cities, ...atlas.villages].every(([, x, z]) => atlas.dry(x, z))).toBe(true);
  expect(fields.every(({ x, z }) => atlas.dry(x, z))).toBe(true);
  expect(
    fields.filter((f) => !zones[f.id]).every(({ x, z }) => !atlas.traveled.some((a) => inside(a.outline, x, z)))
  ).toBe(true);
  expect(zones.rookfast).toBeUndefined();
  const planned = fields.filter((f) => !zones[f.id]);
  const settled = [...atlas.cities, ...atlas.villages];
  expect(new Set(settled.map(([name]) => name)).size).toBe(settled.length);
  expect(planned.every((f) => /^F\d{3}$/.test(f.id))).toBe(true);
  const anchors = [...fields.map((f) => [f.x, f.z]), ...settled.map(([, x, z]) => [x, z])];
  expect(
    planned.every(({ x, z }) => anchors.every(([u, v]) => (x === u && z === v) || Math.hypot(x - u, z - v) > 80))
  ).toBe(true);
  expect(new Set(anchors.map((point) => point.join(','))).size).toBe(anchors.length);
});

test('all open exits match the far bank on the same world bearing, including timber spans', () => {
  for (const [id, zone] of Object.entries(zones)) {
    for (const road of zone.sites.filter((s) => s.to)) {
      const back = zones[road.to].sites.find((s) => s.to === id);
      const [x, z] = worldPoint(id, road.x, road.z);
      expect(worldPoint(road.to, back.x, back.z)).toEqual([
        x + road.nx * (road.deckLength || 0),
        z + road.nz * (road.deckLength || 0)
      ]);
    }
  }
  const tower = zones.city.solids.find((o) => o.kind === 'tower');
  expect(worldPoint('city', tower.x, tower.z)).toEqual(landmarks.tower);
});

test('the skyline starts in Glassmere, approaches a single gate and crosses the Weir eastward', () => {
  expect(
    Object.entries(zones)
      .filter(([id, z]) => seesKeep(id, z.outline))
      .map(([id]) => id)
  ).toEqual(route);
  expect(route.map((id) => project(id, landmarks.gate))).toEqual([
    [0, -321],
    [0, -220],
    [0, -132],
    [0, -44]
  ]);
  for (const id of route) {
    const [x, z] = project(id, landmarks.keep);
    expect(z).toBeLessThan(Math.min(...zones[id].outline.map(([, v]) => v)));
    expect(worldPoint(id, x, z)).toEqual(landmarks.keep);
    const [west, east] = banks(arches.start[1]);
    expect(arches.start[0]).toBeLessThan(west);
    expect(arches.end[0]).toBeGreaterThan(east);
    expect(arches.count).toBe(7);
  }
});

test.each([
  ['mere', 'rush'],
  ['rush', 'scar'],
  ['scar', 'mead']
])('the %s to %s crossing matches in height, track and cover', (from, to) => {
  const a = zones[from].sites.find((s) => s.to === to);
  const b = zones[to].sites.find((s) => s.to === from);
  for (let t = -6; t <= 6; t += 1) {
    expect(pathX(from, a.z + t)).toBeCloseTo(pathX(to, b.z + t), 6);
    expect(dryLand(from, a.z + t)).toBeCloseTo(dryLand(to, b.z + t), 6);
    for (let i = -6; i <= 6; i++) expect(ground(from, i, a.z + t)).toBeCloseTo(ground(to, i, b.z + t), 6);
  }
});

test('the road is walkable both ways without gear or progression and the courtyard is sheltered', () => {
  for (const zone of route.slice(1)) {
    for (let z = -43.5; z < 44; z += 0.25) {
      const x = pathX(zone, z);
      expect(free(zones[zone], x, z)).toBe(true);
      expect(Math.abs(ground(zone, x, z + 0.25) - ground(zone, x, z))).toBeLessThan(0.15);
    }
  }
  const danger = zones.mead.spawns.filter((o) => creatures[o.name].sense !== 'passive');
  expect(danger.every((o) => o.z > 18)).toBe(true);
  const peak = (id) => Math.max(...zones[id].spawns.map((s) => creatures[s.name].level));
  expect(peak('mead')).toBeLessThan(peak('scar'));
  const averages = route.slice(1).map((id) => {
    const spawns = zones[id].spawns;
    return spawns.reduce((sum, s) => sum + creatures[s.name].level, 0) / spawns.length;
  });
  expect(averages[2]).toBeLessThan(averages[1]);
  expect(averages[1]).toBeLessThan(averages[0]);
  for (const eel of zones.rush.spawns.filter((e) => e.name === 'Wax eel')) {
    expect(ground('rush', eel.x, eel.z)).toBeLessThan(0);
    expect(ground('rush', eel.x, eel.z)).toBeGreaterThan(-0.17);
  }
});

test.each([-2.2, 0, 2.2])('holding north against the gate at x = %d or using it cannot enter the city', (x) => {
  const gate = zones.mead.sites.find((s) => s.name === 'Rookfast gate');
  expect(gate.to).toBeUndefined();
  Object.assign(p, { zone: 'mead', x, z: -36 });
  for (let i = 0; i < 34; i++) play('', { z: -1 });
  expect(p.zone).toBe('mead');
  expect(p.z).toBeLessThan(-42);
  expect(p.z).toBeGreaterThan(-44);
  expect(free(zones.mead, p.x, p.z)).toBe(true);
  expect(play('use').message).toMatch(/can’t let anyone into Rookfast/);
  expect(use('mead', 'Guard Aven').message).toMatch(/can’t let anyone into Rookfast/);
  expect(p.signal).toBeUndefined();
  expect(play('use').zone).toBe('mead');
});

test('Nessa sends a private message to Aven, pays once and never opens the gate', () => {
  expect(use('scar', 'rope').signal).toBeUndefined();
  expect(use('scar', 'Nessa').signal).toBe('waiting');
  expect(use('mead', 'Guard Aven').marks).toBe(0);
  Object.assign(p, { zone: 'scar', x: 27, z: 1 });
  expect(play('use').signal).toBe('waiting');
  expect(use('scar', 'rope').signal).toBe('rung');
  expect(restored(p, 'rope')).toBe(true);
  expect(restored(friend, 'rope')).toBe(false);
  expect(use('scar', 'Nessa').signal).toBe('rung');
  expect(use('mead', 'Guard Aven', friend).marks).toBe(0);
  expect(use('mead', 'Guard Aven')).toMatchObject({ signal: 'done', marks: 36, zone: 'mead' });
  expect(use('mead', 'Guard Aven').marks).toBe(36);
  expect(use('scar', 'Nessa').signal).toBe('done');
  expect(use('mead', 'Rookfast gate').zone).toBe('mead');
  expect(world.snapshot(friend, now).party.every((a) => !('signal' in a))).toBe(true);
});

test('pressing use up against the bars can reach Aven, but the gate cannot relay a message at a distance', () => {
  use('scar', 'Nessa');
  use('scar', 'rope');
  Object.assign(p, { zone: 'mead', x: -2.7, z: -43.5 });
  expect(play('use')).toMatchObject({ zone: 'mead', signal: 'rung', marks: 0 });
  p.x = 0;
  expect(play('use')).toMatchObject({ zone: 'mead', signal: 'done', marks: 36 });
  expect(play('use').message).toMatch(/can’t let anyone into Rookfast/);
});

test('Jori requires fresh local help, the net and a hand-in, independent of the battle drop', () => {
  const crabs = world.foes.rush.filter((e) => e.name === 'Sedge crab');
  const help = (crab, d) => {
    Object.assign(p, { zone: 'rush', x: crab.x - d, z: crab.z });
    Object.assign(friend, { zone: 'rush', x: crab.x, z: crab.z });
    world.hit(friend, crab, crab.hp, now, 'attack');
  };
  help(crabs[0], 14);
  expect(use('rush', 'net').net).toBeUndefined();
  expect(use('rush', 'Jori').net).toBe('hunting');
  help(crabs[1], 12.01);
  expect(use('rush', 'net').net).toBe('hunting');
  p.xp.Bulwark = levels.at(-1);
  help(crabs[2], 12);
  expect(friend.net).toBeUndefined();
  expect(p.bag.shell).toBeUndefined();
  expect(world.snapshot(p, now).loot.open).toMatchObject([{ item: 'shell' }]);
  expect(use('rush', 'Jori')).toMatchObject({ net: 'found', marks: 0 });
  expect(restored(use('rush', 'net'), 'net')).toBe(true);
  expect(restored(friend, 'net')).toBe(false);
  expect(use('rush', 'Jori')).toMatchObject({ net: 'done', marks: 42, bag: { Ether: 1 } });
  expect(use('rush', 'net').net).toBe('done');
  expect(use('rush', 'Jori')).toMatchObject({ marks: 42, bag: { Ether: 1 } });
});

test('the Bellwether hits only nearby couriers at the end of the wind-up, exactly once', () => {
  const boss = enemy('scar', 'Old Bellwether');
  const { pulse } = creatures[boss.name];
  Object.assign(boss, { phase: 'pursue', focus: p.id });
  Object.assign(p, { zone: 'scar', x: boss.x, z: boss.z + 2 });
  Object.assign(friend, { zone: 'scar', x: boss.x, z: boss.z + 5.01 });
  const hp = p.hp;
  world.hit(p, boss, 200, now, 'attack');
  expect(boss.tollEnd).toBe(now + pulse.duration);
  world.tick(boss.tollEnd - 1);
  expect(p.hp).toBe(hp);
  expect(boss.phase).toBe('toll');
  p.z = boss.z + 5.01;
  friend.z = boss.z + 5;
  world.tick(now + pulse.duration);
  expect(boss.phase).toBe('pursue');
  world.tick(now + pulse.duration + 250);
  expect(p.hp).toBe(hp);
  expect(friend.hp).toBe(hp - pulse.power);
  expect(world.events.filter((e) => e.action === 'wave')).toHaveLength(1);
});

test('the old leader signals both strikes, drops two separate lots and only pays accepted nearby hunts', () => {
  const b = enemy('scar', 'Old Bellwether');
  expect(use('mead', 'Hal').flock).toBe('hunting');
  for (const who of [p, friend]) Object.assign(who, { zone: 'scar', x: b.x, z: b.z + 2 });
  for (const hp of creatures[b.name].pulse.at) {
    world.hit(friend, b, 800, now, 'attack');
    expect(b).toMatchObject({ hp, phase: 'toll' });
    world.hit(p, b, 800, now, 'attack');
    expect(b.hp).toBe(hp);
    expect(world.snapshot(p, now).enemies.find((e) => e.name === b.name).pulse).toMatchObject({
      radius: 5,
      duration: 2800
    });
    expect(p.flock).toBe('hunting');
    b.phase = 'pursue';
  }
  world.hit(friend, b, 800, now, 'attack');
  expect(world.snapshot(p, now).loot.open.map((a) => a.item)).toEqual(['curl', 'fleece']);
  expect(friend.flock).toBeUndefined();
  expect(use('mead', 'Hal')).toMatchObject({ marks: 72, flock: 'done', bag: { fleece: 1 } });
  expect(use('mead', 'Hal').marks).toBe(72);
  expect(use('mead', 'Hal', friend)).toMatchObject({ marks: 0, flock: 'hunting' });
});

test.each(['net', 'flock', 'signal', 'boss', 'to', 'area', 'level'])('cannot send %s with a use intent', (key) => {
  expect(world.play('a', { ...idle, action: 'use', [key]: 'done' }, now + 125).status).toBe(400);
  expect(p).toMatchObject({ zone: 'city', marks: 0 });
});

test.each(['Brogues', 'Whorl', 'Clasp'])(
  '%s consumes real drops, trades and cannot restore stats on equip',
  (id) => {
    const drops = new Set(Object.values(creatures).flatMap((e) => e.loot));
    for (const [key, count] of Object.entries(recipes[id])) {
      expect(drops.has(key)).toBe(true);
      expect(salePrices[key]).toBeGreaterThan(0);
      p.bag[key] = count;
    }
    expect(salePrices[id]).toBeGreaterThan(0);
    expect(play(id).bag[id]).toBeUndefined();
    use('city', 'Vey');
    expect(play(id).bag[id]).toBe(1);
    expect(Object.keys(recipes[id]).every((k) => !p.bag[k])).toBe(true);
    const slot = id === 'Brogues' ? 'feet' : 'charm';
    const before = stats(p);
    const me = play('equip', { slot, item: id });
    expect(me.hp).toBe(before.hp);
    expect(me.mp).toBe(before.mp);
    expect(stats(p)).not.toEqual(before);
    p.hp = stats(p).hp;
    p.mp = stats(p).mp;
    expect(play('equip', { slot, item: '' })).toMatchObject({ mp: before.mp, hp: before.hp });
  }
);

test('bosses get both the HP and attack premium at their own level', () => {
  const bosses = Object.entries(creatures).filter(([, foe]) => foe.boss);
  expect(bosses.map(([name]) => name).sort()).toEqual(['Hollow Hart', 'Old Bellwether']);
  for (let level = 1; level <= 40; level++) {
    const ordinary = vitals(level),
      elite = vitals(level, { boss: true });
    expect(elite.hp).toBeGreaterThan(ordinary.hp);
    expect(elite.power).toBeGreaterThan(ordinary.power);
    if ([1, 5, 8, 20, 30, 40].includes(level)) {
      expect(elite.hp).toBe(Math.round(ordinary.hp * 1.25));
      expect(elite.power).toBe(Math.round(ordinary.power * 1.15));
    }
    if (level > 1) expect(ordinary.hp).toBeGreaterThan(vitals(level - 1).hp);
  }
  for (const [, boss] of bosses) expect(boss).toMatchObject(vitals(boss.level, { boss: true }));
  for (const n of [-1, 0, 1.7, 41, NaN]) expect(() => vitals(n)).toThrow(RangeError);
});
