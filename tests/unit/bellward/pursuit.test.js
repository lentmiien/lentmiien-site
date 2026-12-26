const { World } = require('../../../services/bellward/world');
const { encode, decode } = require('../../../services/bellward/checkpoint');
const { pursue } = require('../../../services/bellward/actors');
const { creatures } = require('../../../services/bellward/catalog');

let world, leader, near, far, foe;
const idle = { x: 0, z: 0, action: '' };
beforeEach(() => {
  world = new World();
  for (const key of ['leader', 'far', 'near']) world.play(key, idle, 0);
  [leader, far, near] = world.party;
  foe = world.foes.downs[0];
  Object.assign(foe, { x: 0, z: 60, wait: 100000 });
  for (const p of world.party) Object.assign(p, { zone: 'downs', x: 0, z: 62, regen: 200000 });
  near.z = 65;
  far.z = 68;
});

test('a readied swing waits for range and stays ready when the target moves', () => {
  leader.z = 69;
  const attack = { action: 'attack', target: foe.key };
  const reply = world.play('leader', { ...idle, ...attack }, 250).state;
  expect(reply.me).toMatchObject({ fighting: true, target: 0 });
  world.tick(500);
  expect(foe).toMatchObject({ hp: 30, focus: null });
  expect(leader.swing).toBe(0);
  leader.z = 63;
  world.tick(750);
  expect(foe).toMatchObject({ hp: 23, focus: leader.id });
  expect(leader.swing).toBe(2250);
  leader.z = 68;
  world.tick(1000);
  expect(leader.target).toBe(0);
  world.engage(leader, attack, 1100);
  expect(leader.target).toBeNull();
  expect(foe.focus).toBe(leader.id);
  expect(world.inCombat(leader)).toBe(true);
});

test('readiness cannot extend an ability, see through solid cover or select a stale life', () => {
  leader.z = 68;
  world.engage(leader, { action: 'skill', target: foe.key }, 1000);
  expect(leader).toMatchObject({ target: null, mp: 30 });
  for (const target of ['downs-0-2', 'wood-0-1']) {
    world.engage(leader, { action: 'attack', target }, 1000);
    expect(leader.target).toBeNull();
  }
  leader.z = 30;
  world.engage(leader, { action: 'attack', target: foe.key }, 1000);
  expect(leader.target).toBeNull();
  const rock = require('../../../services/bellward/catalog').zones.downs.solids.find((o) => o.kind === 'oak');
  Object.assign(foe, { x: rock.x, z: rock.z + 1.2 });
  Object.assign(leader, { x: rock.x, z: rock.z - 1.2 });
  world.engage(leader, { action: 'attack', target: foe.key }, 1000);
  expect(leader.target).toBeNull();
  leader.target = 0;
  world.tick(1250);
  expect(foe.hp).toBe(30);
});

test('pursuit ignores distance from spawn and only breaks beyond the courier gap or across fields', () => {
  pursue(foe, leader.id);
  foe.z = 40;
  leader.z = 18;
  world.tick(3000);
  expect(foe).toMatchObject({ focus: leader.id, phase: 'pursue' });
  expect(foe.z).toBeLessThan(40);
  leader.zone = 'wood';
  world.tick(3250);
  expect(foe).toMatchObject({ focus: null, phase: 'return' });
});

test('defeat hands off to the nearest live local courier, preserving strike cadence and wounds', () => {
  pursue(foe, leader.id);
  leader.hp = 1;
  foe.hp = 17;
  world.tick(3000);
  expect(leader.zone).toBe('room');
  expect(foe).toMatchObject({ focus: near.id, hp: 17, swing: 5000, healAt: 0 });
  near.z = 62;
  world.tick(3250);
  expect(near.hp).toBe(78);
  world.tick(5000);
  expect(near.hp).toBe(74);
  expect(far.hp).toBe(78);
});

test('a lethal ring retargets after casualties and cannot hit a courier in another field', () => {
  const boss = world.foes.nest.at(-1);
  for (const [p, d] of [
    [leader, 2],
    [near, 4],
    [far, 9]
  ])
    Object.assign(p, { zone: 'nest', hp: 1, x: boss.x + d, z: boss.z });
  Object.assign(boss, { phase: 'toll', tollEnd: 3000, focus: leader.id, hp: 100 });
  world.tick(3000);
  expect(near.zone).toBe('room');
  expect(leader.zone).toBe('room');
  expect(boss).toMatchObject({ phase: 'pursue', focus: far.id, hp: 100 });
  Object.assign(boss, { phase: 'toll', tollEnd: 4000 });
  far.x = boss.x + 2;
  world.tick(4000);
  expect(far.zone).toBe('room');
  expect(boss).toMatchObject({ phase: 'return', focus: null, hp: 100, healAt: 34000 });
});

test.each(['defeat', 'escape'])(
  '%s starts 30 second recovery that survives a restart and stops on re-engagement',
  (cause) => {
    foe.hp = 5;
    near.zone = 'wood';
    far.z = 47;
    pursue(foe, leader.id);
    if (cause === 'defeat') leader.hp = 1;
    else leader.z = 30;
    world.tick(3000);
    expect(foe).toMatchObject({ phase: 'return', hp: 5, healAt: 33000 });
    world.party = [];
    world.tick(4000);
    world.tick(32999);
    expect(foe.hp).toBe(5);
    world.tick(33000);
    expect(foe.hp).toBe(11);
    const raw = encode(world);
    expect(decode(raw, 93000).foes.downs[0].hp).toBe(23);
    expect(decode(raw, 180000).foes.downs[0]).toMatchObject({ hp: 30, healAt: 0 });
    const restored = decode(raw, 62999);
    const alive = restored.foes.downs[0];
    const p = restored.characters.get('leader');
    Object.assign(p, { zone: 'downs', x: alive.x, z: alive.z + 2 });
    restored.engage(p, { action: 'attack', target: alive.key }, 62999);
    expect(alive).toMatchObject({ hp: 11, healAt: 0, focus: p.id });
  }
);

test('restart ends active combat but keeps wounds, the next full healing interval and a fresh target key', () => {
  const boss = world.foes.nest.at(-1);
  Object.assign(leader, { zone: 'nest', x: boss.x + 2, z: boss.z, target: boss.id });
  pursue(boss, leader.id);
  world.hit(leader, boss, 1000, 250, 'attack');
  expect(boss).toMatchObject({ phase: 'toll', hp: 480, healAt: 0 });
  const saved = decode(encode(world), 50000);
  const returned = saved.foes.nest.at(-1);
  expect(returned).toMatchObject({ phase: 'roam', focus: null, hp: 480, healAt: 80000 });
  expect(returned.key).not.toBe(boss.key);
  expect(saved.characters.get('leader').target).toBeNull();
  saved.tick(79999);
  expect(returned.hp).toBe(480);
  saved.tick(80000);
  expect(returned.hp).toBe(618);
  saved.tick(110000);
  expect(returned).toMatchObject({ hp: 689, healAt: 0 });
});

test('the last departure starts recovery immediately, before a long gap between requests', () => {
  near.zone = far.zone = 'wood';
  Object.assign(leader, { zone: 'downs', x: 0, z: 73.9 });
  Object.assign(foe, { x: 0, z: 73, hp: 1 });
  pursue(foe, leader.id);
  const reply = world.play('leader', { ...idle, z: 1 }, 125);
  expect(reply.state.me.zone).toBe('city');
  expect(foe).toMatchObject({ phase: 'return', hp: 1, healAt: 30125 });
  world.play('leader', idle, 91000);
  expect(foe.hp).toBe(19);
});

test('the last tab closing starts healing at seat expiry even if no one ticks the company', () => {
  foe.hp = 5;
  pursue(foe, leader.id);
  world.play('leader', idle, 70000);
  expect(foe).toMatchObject({ phase: 'roam', focus: null, hp: 17, healAt: 98000 });
  expect(world.party).toEqual([leader]);
});

test('a player leaving can pass pursuit to an engaged ally but not a bystander', () => {
  Object.assign(leader, { zone: 'downs', x: 0, z: 73.9 });
  Object.assign(foe, { x: 0, z: 73, hp: 21 });
  near.z = 71;
  far.target = foe.id;
  pursue(foe, leader.id);
  const reply = world.play('leader', { ...idle, z: 1 }, 125);
  expect(reply.state.me.zone).toBe('city');
  expect(foe).toMatchObject({ focus: far.id, hp: 21, healAt: 0 });
});

test('every ordinary spawn has about a minute of downtime and a reachable strike', () => {
  for (const spec of Object.values(creatures)) {
    expect(spec.space).toBeLessThan(2.25);
    if (spec.boss) expect(spec.respawnSeconds).toBeGreaterThan(60);
    else expect([60, 65]).toContain(spec.respawnSeconds);
  }
});

test('invalid story facts and impossible wound records fail closed', () => {
  for (const mutate of [
    (data) => (data.characters[0][1].hunt = 'paid'),
    (data) => data.spawns[0].push(0, 1000),
    (data) => data.spawns[0].push(5, -1),
    (data) => data.spawns[0].push(5),
    (data) => data.spawns[0].push(1000, 0)
  ]) {
    const data = JSON.parse(encode(world));
    mutate(data);
    expect(() => decode(JSON.stringify(data), 3000)).toThrow('Invalid Bellward checkpoint');
  }
});
