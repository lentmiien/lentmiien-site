const { rules } = require('../../../services/bellward/inventory');
const { World } = require('../../../services/bellward/world');
const { encode, decode } = require('../../../services/bellward/checkpoint');
const { backup, readBackup } = require('../../../services/bellward/backup');
const { creatures, zones, equipment, salePrices } = require('../../../services/bellward/catalog');

const start = 100000;
const idle = { action: '', x: 0, z: 0 };
function prepare(zone, index, count, roll) {
  const world = new World({ roll });
  const foe = world.foes[zone][index];
  for (let i = 0; i < count; i++) {
    world.play(String(i), idle, start);
    Object.assign(world.party[i], { zone, x: foe.x, z: foe.z, stage: 1 });
  }
  return world;
}

test('all chances are whole percentages, stackable, and suitable for a shared company', () => {
  for (const spec of Object.values(creatures)) {
    for (const { item, chance } of spec.loot) {
      expect(equipment[item]).toBeUndefined();
      expect(salePrices[item]).toBeGreaterThan(0);
      expect(Number.isInteger(chance)).toBe(true);
      expect(chance).toBeGreaterThanOrEqual(5);
      expect(chance).toBeLessThanOrEqual(100);
    }
  }
});

test.each([
  [95, 8, ['hide', 'Tonic']],
  [96, 8, ['Tonic']],
  [95, 9, ['hide']],
  [96, 9, []]
])('one independent draw per table row, shared by eight couriers (%i, %i)', (common, rare, items) => {
  const roll = jest.fn().mockReturnValueOnce(common).mockReturnValueOnce(rare);
  const w = prepare('downs', 0, 8, roll);
  const hare = w.foes.downs[0];
  for (const p of w.party) w.hit(p, hare, 999, start, 'attack');
  expect(roll).toHaveBeenCalledTimes(2);
  const lots = [...w.loot.open.keys()];
  for (const p of w.party) {
    const { loot, me } = w.snapshot(p, start);
    expect(loot.open.map((e) => e.item)).toEqual(items);
    expect(loot.open.map((e) => e.id)).toEqual(lots);
    expect(me.hares).toBe(1);
    expect(me.xp.Bulwark).toBe(30);
    expect(me.message).toContain(items.length ? items.join(', ') + ' in loot box' : 'No drops');
  }
});

test('a solo bonus uses the next destination once and a full pack cannot cost a quest item', () => {
  const w = prepare('downs', 0, 1, () => 1);
  const [p] = w.party;
  p.bag = { reed: 19 };
  w.hit(p, w.foes.downs[0], 999, start, 'attack');
  expect(p.bag).toEqual({ reed: 19, hide: 1 });
  expect(p.storage).toEqual({ Tonic: 1 });
  const team = prepare('mere', 0, 8, () => 100);
  for (const courier of team.party.slice(1)) {
    courier.bag = { reed: rules.packLimit(courier) };
    courier.storage = { ore: 240 };
    courier.mere = { oil: false, north: false, east: false, done: false };
  }
  const eel = creatures['Wax eel'];
  expect(rules.questDrop(team.party[0], eel)).toBeUndefined();
  expect(rules.questDrop(team.party[1], eel)).toMatchObject({ id: 'oil' });
  expect(rules.questDrop({ ...team.party[1], zone: 'rush' }, eel)).toBeUndefined();
  team.hit(team.party[0], team.foes.mere[0], 999, start, 'attack');
  expect(team.party[0].mere).toBeUndefined();
  expect(team.party.slice(1).every((a) => a.mere.oil)).toBe(true);
  expect(team.loot.open.size).toBe(0);
  expect(team.party[1].extra).toBeUndefined();
  expect(rules.questDrop(team.party[1], eel)).toBeUndefined();
  expect(team.party[1].message).toContain('Lamp oil secured');
  expect(team.party[0].message).not.toContain('Lamp oil');
});

test('a guaranteed boss material bypasses both failed bonus draws and quest credit follows each friend', () => {
  const index = zones.scar.spawns.findIndex((s) => s.name === 'Old Bellwether');
  const roll = jest.fn(() => 100);
  const w = prepare('scar', index, 2, roll);
  const boss = w.foes.scar[index];
  boss.hp = 1;
  for (const p of w.party) p.flock = 'hunting';
  w.hit(w.party[0], boss, 1, start, 'attack');
  expect(roll).toHaveBeenCalledTimes(2);
  expect([...w.loot.open.values()].map((e) => e.item)).toEqual(['curl']);
  expect(w.party.map((p) => p.flock)).toEqual(['return', 'return']);
});

const slots = Object.entries(zones).flatMap(([zone, field]) =>
  field.spawns.flatMap((spawn, index) => (spawn.rare ? [[zone, index, spawn]] : []))
);
test('only two slots offer optional variants', () => {
  expect(slots.map(([zone, index]) => [zone, index])).toEqual([
    ['downs', 11],
    ['mere', 7]
  ]);
});

test.each(slots)(
  '%s slot %i only rolls after a placeholder defeat and respects its own clock',
  (zone, index, spawn) => {
    const { rare, name } = spawn;
    const w = prepare(zone, index, 1, () => rare.chance + 1);
    const [p] = w.party;
    const current = () => w.foes[zone][index];
    const kill = (time) => w.hit(p, current(), 999, time, 'attack');
    const size = w.foes[zone].length;
    w.tick(start + 3000);
    expect(current().name).toBe(name);
    kill(start + 4000);
    const ready = current().respawn;
    w.tick(ready);
    expect(current().name).toBe(name);
    w.roll = () => rare.chance;
    kill(ready + 1);
    const at = current().respawn;
    const old = current().key;
    w.tick(at - 1);
    expect(current().hp).toBe(0);
    w.tick(at);
    const next = at + rare.interval * 1000;
    expect(current()).toMatchObject({ name: rare.name, hp: creatures[rare.name].hp, rareAt: next });
    expect(w.foes[zone]).toHaveLength(size);
    expect(w.foes[zone].filter((e) => e.name === rare.name)).toHaveLength(1);
    w.engage(p, { action: 'attack', target: old }, at);
    expect(p.target).toBeNull();
    Object.assign(current(), { phase: 'return', returnAt: at });
    w.tick(at + 1);
    expect(current()).toMatchObject({ name: rare.name, phase: 'roam' });
    kill(at + 2);
    w.tick(current().respawn);
    expect(current().name).toBe(name);
    kill(next - 120001);
    w.tick(next - 60001);
    expect(current()).toMatchObject({ name, rareAt: next });
    kill(next - 60000);
    w.tick(next);
    expect(current().name).toBe(rare.name);
  }
);

test('ZIP, overdue recovery, wounded rare, cooldown and pending bonus lots survive without rerolling', () => {
  let world = prepare('downs', 11, 2, () => 1);
  const foe = () => world.foes.downs[11];
  world.hit(world.party[0], foe(), 999, start, 'attack');
  const raw = encode(world);
  world = readBackup(backup(raw), start + 5000).world;
  expect(foe()).toMatchObject({ hp: 0, nextRare: true });
  world = decode(encode(world), start + 62000);
  expect(foe()).toMatchObject({ name: 'Mooncrest hare', life: 2 });
  const until = foe().rareAt;
  foe().hp = 12;
  world = decode(encode(world), start + 63000, { strict: true });
  expect(foe()).toMatchObject({ hp: 12, name: 'Mooncrest hare', rareAt: until });
  world.roll = () => 1;
  for (const owner of ['0', '1']) world.play(owner, idle, start + 63000);
  world.hit(world.party[0], foe(), 12, start + 63000, 'attack');
  expect(world.party.map((p) => p.stage)).toEqual([2, 2]);
  world = decode(encode(world), start + 64000);
  expect([...world.loot.open.values()].map((e) => e.item)).toEqual(['hide', 'Bitterleaf', 'silk']);
  world.tick(start + 123000);
  expect(foe()).toMatchObject({ name: 'Tuft hare', rareAt: until });
});

test('old checkpoints preserve earlier lots and ordinary lives without new fields', () => {
  const w = prepare('downs', 11, 2, () => 100);
  w.loot.add('hide', 'Tuft hare', w.party, start);
  const data = JSON.parse(encode(w));
  for (const [, p] of data.characters) delete p.statuses;
  const recovered = decode(JSON.stringify(data), start, { strict: true });
  expect(recovered.foes.downs[11]).toMatchObject({ name: 'Tuft hare', rareAt: 0 });
  expect(recovered.characters.get('0').statuses).toEqual([]);
  expect(recovered.loot.open.size).toBe(1);
});

test.each([
  [0, 'Mooncrest hare', 0, { rareAt: 1000, nextRare: false }],
  [11, 'Lantern moth', 0, { rareAt: 1000, nextRare: false }],
  [11, 'Mooncrest hare', 0, undefined],
  [11, 'Mooncrest hare', 2000, { rareAt: 1000, nextRare: true }],
  [11, 'Tuft hare', 0, { rareAt: 0, nextRare: true }],
  [11, 'Tuft hare', 2000, { rareAt: 3000, nextRare: true }],
  [11, 'Tuft hare', 2000, { rareAt: -1, nextRare: false }]
])('invalid replacement state at slot %i for %s is rejected', (index, name, time, rare) => {
  const data = JSON.parse(encode(new World()));
  const row = data.spawns.find(([field, slot]) => field === 'downs' && slot === index);
  row[2] = name;
  row[4] = time;
  if (rare) row.push(rare);
  expect(() => decode(JSON.stringify(data), start)).toThrow('Invalid Bellward checkpoint');
});

test.each(slots)('%s slot %i refuses a cooldown beyond its interval in a backup', (zone, index, spawn) => {
  const w = new World();
  const foe = w.foes[zone][index];
  foe.rareAt = start + spawn.rare.interval * 1000;
  expect(readBackup(backup(encode(w)), start).world.foes[zone][index].rareAt).toBe(foe.rareAt);
  foe.rareAt++;
  expect(() => readBackup(backup(encode(w)), start)).toThrow('Invalid Bellward checkpoint');
});

test('a full minute of maximum possible drops fits one checkpoint and settles exactly once', () => {
  const w = new World();
  for (let i = 0; i < 8; i++) w.play(String(i), idle, start);
  for (const { spawns } of Object.values(zones)) {
    for (const { rare, name } of spawns) {
      const source = rare?.name || name;
      for (const { item } of creatures[source].loot) w.loot.add(item, source, w.party, start);
    }
  }
  const [first] = w.party;
  for (const id of w.loot.open.keys()) w.loot.choose(first, id, 'roll', start);
  const restored = readBackup(backup(encode(w)), start + 59999).world;
  expect(restored.loot.open.size).toBe(176);
  restored.settle(start + 60000);
  expect(restored.loot.open.size).toBe(0);
  const after = decode(encode(restored), start + 61000);
  after.settle(start + 120000);
  const winner = after.characters.get('0');
  const count = (p) => rules.count(p.bag) + rules.count(p.storage);
  expect(count(winner) - count(first)).toBe(176);
  expect(count(after.characters.get('1'))).toBe(count(w.party[1]));
});
