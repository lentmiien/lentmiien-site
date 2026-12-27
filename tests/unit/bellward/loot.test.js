const { randomUUID } = require('node:crypto');
const { World } = require('../../../services/bellward/world');
const { LootBox } = require('../../../services/bellward/loot');

const idle = { x: 0, z: 0, action: '' };
const start = 10000;
const expire = start + 60000;
const player = (id) => ({ id, bag: {}, results: [] });

test('solo drops are immediate, multiple nearby friends share a single copy', () => {
  const box = new LootBox();
  const a = player(1),
    b = player(2);
  box.add('hide', 'Hare', [a], start);
  expect(a.bag).toEqual({ hide: 1 });
  expect(box.snapshot(a, start)).toEqual({ open: [], results: [] });
  box.add('silk', 'Moth', [a, b], start);
  expect(a.bag.silk).toBeUndefined();
  expect(b.bag.silk).toBeUndefined();
  const { id } = box.snapshot(a, start).open[0];
  expect(box.choose(a, id, 'pass', start)).toBe(true);
  box.settle(expire - 1);
  expect(box.snapshot(a, expire - 1).open[0].seconds).toBe(1);
  expect(b.bag.silk).toBeUndefined();
  box.settle(expire);
  expect(b.bag.silk).toBe(1);
  expect(a.bag.silk).toBeUndefined();
  expect(box.snapshot(a, expire)).toMatchObject({ open: [], results: [{ id, score: null, winner: b.id }] });
  box.settle(expire + 20000);
  expect(b.bag.silk).toBe(1);
  expect(b.results).toHaveLength(1);
});

test.each([
  ['highest wins', [88, 96, 61, null, 0], 0, 2, 96, 1],
  ['only tied leaders enter the draw', [86, 90, null, 90, 0], 1, 4, 90, 2],
  ['even a one beats an undecided player', [0, null, 1, null, 0], 0, 3, 1, 1],
  ['no rolls excludes only passes', [0, null, 0, null, null], 1, 4, null, 3],
  ['all silent stay eligible', [null, null, null, null, null], 4, 5, null, 5],
  ['everyone passes', [0, 0, 0, 0, 0], 0, null, null, 0]
])('%s', (title, choices, pick, winner, score, range) => {
  const players = choices.map((_, i) => player(i + 1));
  const rolls = choices.filter(Boolean);
  const draw = jest.fn((min, max) => {
    if (min === 1) {
      expect(max).toBe(101);
      return rolls.shift();
    }
    expect(min).toBe(0);
    expect(max).toBe(range);
    return pick;
  });
  const box = new LootBox(draw);
  box.add('ore', 'Copperback', players, start);
  const { id } = box.snapshot(players[0], start).open[0];
  for (const [i, n] of choices.entries()) {
    if (n === null) continue;
    expect(box.choose(players[i], id, n ? 'roll' : 'pass', start + 23)).toBe(true);
    expect(box.choose(players[i], id, 'roll', start + 999)).toBe(true);
    expect(box.choose(players[i], id, 'pass', start + 1000)).toBe(true);
  }
  const status = box.snapshot(players[0], expire - 1).open;
  expect(status[0].choices).toEqual(choices.map((roll, i) => ({ id: i + 1, roll })));
  expect(players.every((p) => !p.bag.ore)).toBe(true);
  expect(box.choose(players[0], id, 'roll', expire)).toBe(false);
  box.settle(expire);
  expect(players.filter((p) => p.bag.ore).map((p) => p.id)).toEqual(winner ? [winner] : []);
  for (const p of players)
    expect(p.results).toEqual([{ id, lot: 1, item: 'ore', source: 'Copperback', winner, score }]);
  expect(draw).toHaveBeenCalledTimes(choices.filter(Boolean).length + (winner ? 1 : 0));
});

function kill(world, enemy, now) {
  const p = world.characters.get('a');
  enemy.x = p.x;
  enemy.z = p.z;
  world.hit(p, enemy, 999, now, 'attack');
}

test('two kills have independent deadlines, memberships and outcomes, even across a field change or disconnect', () => {
  const world = new World({ roll: () => 25, draw: (min, max) => max - 1 });
  for (const name of ['a', 'b', 'c', 'd']) world.play(name, idle, start);
  const [a, b, c, d] = world.characters.values();
  for (const p of [a, b, c]) Object.assign(p, { zone: 'downs', x: 0, z: 60, stage: 1 });
  c.x = 12.01;
  kill(world, world.foes.downs[0], start);
  c.x = 11.99;
  b.x = -20;
  kill(world, world.foes.downs[1], start + 14000);
  const rows = world.snapshot(a, start + 15000).loot.open;
  expect(rows.map((r) => r.seconds)).toEqual([45, 59]);
  expect(rows.map((r) => r.lot)).toEqual([1, 2]);
  expect(world.snapshot(c, start + 15000).loot.open[0].lot).toBe(2);
  const [one, two] = rows.map((r) => r.id);
  expect(one).not.toBe(two);
  expect(world.snapshot(b, start + 15000).loot.open.map((r) => r.id)).toEqual([one]);
  expect(world.snapshot(c, start + 15000).loot.open.map((r) => r.id)).toEqual([two]);
  expect(world.snapshot(d, start + 15000).loot).toEqual({ open: [], results: [] });
  const vote = (name, drop, action, now) => world.play(name, { ...idle, drop, action }, now);
  c.x = 0;
  expect(vote('c', one, 'roll', start + 15000).status).toBe(404);
  expect(vote('b', two, 'pass', start + 15000).status).toBe(404);
  expect(vote('d', two, 'roll', start + 15000).status).toBe(404);
  expect(vote('d', randomUUID(), 'roll', start + 15500).status).toBe(404);
  b.zone = 'city';
  expect(vote('b', one, 'roll', start + 16000).status).toBe(200);
  expect(vote('c', two, 'pass', start + 16000).status).toBe(200);
  expect(a.hares).toBe(2);
  expect(a.stage).toBe(2);
  expect(a.xp.Bulwark).toBe(120);
  expect(a.bag.hide).toBeUndefined();
  expect(vote('a', one, 'roll', expire).status).toBe(404);
  expect(b.bag.hide).toBe(1);
  const remaining = world.play('a', idle, expire + 500).state.loot;
  expect(remaining.results).toMatchObject([{ id: one, winner: b.id, score: 100 }]);
  expect(remaining.open).toMatchObject([{ id: two, seconds: 14 }]);
  expect(vote('a', two, 'roll', expire + 13999).status).toBe(200);
  const resumed = world.play('b', idle, expire + 300000).state;
  expect(resumed.me.bag.hide).toBe(1);
  expect(resumed.loot.results).toHaveLength(1);
  expect(a.bag.hide).toBe(1);
  expect(c.bag.hide).toBeUndefined();
  expect(a.results.map((r) => r.winner)).toEqual([a.id, b.id]);
  expect(a.results.map((r) => r.lot)).toEqual([2, 1]);
  expect(d.results).toEqual([]);
});

test('different items from one kill remain separate and every ledger has a bounded history', () => {
  const a = player(1),
    b = player(2);
  const box = new LootBox();
  for (let i = 0; i < 12; i++) box.add(i % 2 ? 'ore' : 'hide', 'Test', [a, b], start);
  const entries = box.snapshot(a, start).open;
  expect(new Set(entries.map((item) => item.id)).size).toBe(12);
  for (const row of entries) box.choose(row.item === 'ore' ? a : b, row.id, 'pass', start);
  box.settle(expire);
  expect(a.bag).toEqual({ hide: 6 });
  expect(b.bag).toEqual({ ore: 6 });
  expect(box.snapshot(a, expire).results).toHaveLength(8);
  expect(box.snapshot(b, expire).results).toHaveLength(8);
});

test('one Flashfire has a separate circle of eligible people for each of two identical drops', () => {
  const world = new World({ roll: () => 25 });
  const castAt = start + 125;
  for (const name of ['caster', 'west', 'east']) world.play(name, idle, start);
  const [caster, west, east] = world.characters.values();
  Object.assign(caster, { zone: 'downs', job: 'Cinder', x: 0, z: 58, stage: 1 });
  Object.assign(west, { zone: 'downs', x: -11, z: 58, stage: 1 });
  Object.assign(east, { zone: 'downs', x: 16, z: 58, stage: 1 });
  const [primary, secondary] = world.foes.downs;
  Object.assign(primary, { x: 1, z: 58, hp: 14 });
  Object.assign(secondary, { x: 4, z: 58, hp: 14 });
  const cast = world.play('caster', { ...idle, action: 'skill', target: primary.key }, castAt).state;
  const visible = (p) => world.snapshot(p, castAt).loot.open;
  expect(cast.loot.open).toHaveLength(2);
  const [left] = visible(west),
    [right] = visible(east);
  expect(left.id).not.toBe(right.id);
  for (const [item, friend] of [
    [left, west],
    [right, east]
  ]) {
    expect(visible(friend)).toHaveLength(1);
    expect(item).toMatchObject({ item: 'hide', seconds: 60, choices: [{ id: caster.id }, { id: friend.id }] });
    expect(friend.hares).toBe(1);
  }
  expect(caster.hares).toBe(2);
  const claim = (name, drop, time) => world.play(name, { ...idle, action: 'roll', drop }, time).status;
  expect(claim('west', right.id, castAt)).toBe(404);
  expect(claim('east', left.id, castAt)).toBe(404);
  expect(claim('west', left.id, castAt + 115)).toBe(200);
  expect(claim('east', right.id, castAt + 115)).toBe(200);
  const result = world.play('caster', idle, castAt + 60000).state.loot;
  expect(result.open).toEqual([]);
  expect(result.results).toHaveLength(2);
  expect(west.bag.hide).toBe(1);
  expect(east.bag.hide).toBe(1);
  expect(caster.bag.hide).toBeUndefined();
});

test('a full company can split between a solo hunt and a seven-person hunt', () => {
  const world = new World({ roll: () => 25, draw: (min, max) => max - 1 });
  for (const owner of 'abcdefgh') world.play(owner, idle, start);
  const [solo, ...friends] = world.characters.values();
  Object.assign(solo, { zone: 'downs', x: 1, z: 60 });
  for (const friend of friends) Object.assign(friend, { zone: 'wood', x: -11, z: 21 });
  kill(world, world.foes.downs[0], start);
  const moth = world.foes.wood[0];
  world.hit(friends[0], moth, 999, start, 'attack');
  const alone = world.snapshot(solo, start);
  expect(alone.me.bag.hide).toBe(1);
  expect(alone.loot.open).toHaveLength(0);
  const item = world.snapshot(friends[6], start).loot.open[0];
  expect(item.choices).toHaveLength(7);
  expect(world.play('a', { ...idle, action: 'roll', drop: item.id }, start + 110).status).toBe(404);
  world.play('a', idle, expire);
  expect(solo.results).toHaveLength(0);
  expect(friends.filter((f) => f.bag.silk)).toEqual([friends[6]]);
});

test.each([
  { action: 'roll' },
  { action: 'pass', drop: 42 },
  { action: 'pass', drop: 'x'.repeat(500) },
  { action: 'attack', drop: randomUUID() },
  { action: 'roll', drop: randomUUID(), target: 'downs-0-1' },
  { action: 'roll', drop: randomUUID(), score: 100 },
  { action: 'roll', drop: randomUUID(), rewardRadius: 100 },
  { action: 'roll', drop: randomUUID(), player: 1 },
  { action: 'pass', drop: randomUUID(), members: [1, 2] }
])('rejects forged choices %j', (body) => {
  const world = new World();
  expect(world.play('x', { ...idle, ...body }, start).status).toBe(400);
  expect(world.characters.size).toBe(0);
});

test('a killing hit processes each item once, even when two attacks complete in one tick', () => {
  const { creatures } = require('../../../services/bellward/catalog');
  const hare = creatures['Tuft hare'];
  const original = hare.loot;
  const world = new World();
  try {
    hare.loot = ['hide', 'reed', 'hide'].map((item) => ({ item, chance: 100 }));
    for (const name of ['a', 'b']) world.play(name, idle, start);
    for (const p of world.characters.values()) Object.assign(p, { zone: 'downs', x: 0, z: 60, stage: 1 });
    const enemy = world.foes.downs[0];
    kill(world, enemy, start);
    kill(world, enemy, start);
    const state = world.snapshot(world.characters.get('a'), start);
    expect(state.loot.open.map((e) => e.item)).toEqual(hare.loot.map((d) => d.item));
    expect(new Set(state.loot.open.map((e) => e.id)).size).toBe(3);
    expect(state.me.hares).toBe(1);
    expect(state.me.xp.Bulwark).toBe(60);
    expect(state.events).toHaveLength(1);
  } finally {
    hare.loot = original;
  }
});

test('an invalid loot choice cannot move a player, keep them online or create a character', () => {
  const world = new World();
  world.play('a', idle, start);
  const p = world.characters.get('a');
  const forged = { ...idle, x: 1, action: 'roll', drop: randomUUID() };
  expect(world.play('a', forged, start + 500)).toEqual({ status: 404 });
  expect(p).toMatchObject({ x: 0, last: start });
  expect(world.play('a', forged, start + 510)).toEqual({ status: 429 });
  expect(world.play('b', forged, start + 5000)).toEqual({ status: 404 });
  expect(world.characters.size).toBe(1);
  expect(world.play('a', forged, start + 9000)).toEqual({ status: 404 });
  expect(world.play('c', idle, start + 9250).state.party).toHaveLength(1);
});
