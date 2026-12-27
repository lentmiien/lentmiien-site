'use strict';
const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const catalog = require('../../../multiplayer/emberwake/js/circuit-catalog');
const State = require('../../../services/emberwake/state');
const { understory, use, face } = require('./lateVoyage');

function walkable(w, x, y, z) {
  return w.solid(x, y - 1, z) && !w.solid(x, y, z) && !w.solid(x, y + 1, z);
}

test.each(['arena', 'hub'])('%s has connected, unobstructed gates, well and central approach', realm => {
  const w = new W.World(7, {}, undefined, realm);
  const arrival = w.gateArrival();
  const path = [[Math.floor(arrival.x), Math.floor(arrival.z)]], seen = new Set();
  for (const [x, z] of path) {
    const k = x + ',' + z;
    if (seen.has(k) || Math.hypot(x, z) > 57 || !walkable(w, x, 21, z)) continue;
    seen.add(k);
    path.push([x + 1, z], [x - 1, z], [x, z - 1], [x, z + 1]);
  }
  expect(w.gates.length).toBe(realm === 'hub' ? 12 : 3);
  for (const gate of w.gates) {
    const { x, y, z } = w.gateArrival(gate.id);
    expect(walkable(w, x, Math.floor(y), z)).toBe(true);
    expect(seen.has(Math.floor(x) + ',' + Math.floor(z))).toBe(true);
    expect(w.get(gate.x, gate.y, gate.z)).toBe(gate.future ? D.ids.dormantGate : D.ids.reachGate);
    if (gate.route) expect(Math.hypot(gate.x, gate.z)).toBeCloseTo(44, 0);
  }
  const [x, y, z] = w.dewWell;
  expect(w.get(x, y, z)).toBe(D.ids.dewWell);
  expect(seen.has((x - 2) + ',' + z)).toBe(true);
  expect(seen.has('0,2')).toBe(true);
  if (realm === 'arena') expect(seen.has('0,38')).toBe(true);
});

test.each([1, 741092, 2147483647])('the Delta score clues work on both sides of chunk seams with seed %i', seed => {
  const w = new W.World(seed, {}, undefined, 'delta');
  const { x, y, z } = w.gateArrival();
  expect(walkable(w, x, Math.floor(y), z)).toBe(true);
  expect(w.waterAt(-84, 9, 81)).toBe(true);
  for (let x = 86; x < 106; x++) expect(walkable(w, x, 22 + x - 86, 35)).toBe(true);
  for (let x = -92; x < -74; x++) expect(walkable(w, x, 21, -65)).toBe(true);
  for (let x = 115; x < 123; x++) expect(walkable(w, x, 21, -98)).toBe(true);
  for (let z = -42; z <= 42; z++) expect(walkable(w, 1, 21, z)).toBe(true);
  for (let z = -144; z <= -98; z++) expect(walkable(w, 0, 21, z)).toBe(true);
  expect(w.set(0, 20, -144, 0)).toBe(false);
  expect(w.set(16, 70, 0, D.ids.lyreLamp)).toBe(true);
  const next = new W.World(seed, w.serialize(), undefined, 'delta');
  expect(next.mapColumn(16, 0).h).toBe(70);
  expect(next.get(16, 70, 0)).toBe(D.ids.lyreLamp);
});

test('gather the three dews, mine a natural geode, craft all eight designs and play both instruments', () => {
  const g = understory(), { sea, state: s } = g;
  expect(use(g, g.world.gates[1])).toBe(true);
  s.quest.circuit.wins.push('delta');
  for (const realm of ['arena', 'hub', 'delta']) {
    if (realm !== 'arena') expect(use(g, g.world.gates.find(gate => gate.id === (realm === 'hub' ? 'stars' : 'delta')))).toBe(true);
    expect(g.world.realm).toBe(realm);
    expect(use(g, g.world.dewWell)).toBe(true);
    expect(use(g, g.world.dewWell)).toBe(false);
    expect(s.inventory[realm + 'Dew']).toBe(1);
  }
  const w = g.world;
  let ore;
  for (let z = 32; z <= 76 && !ore; z++) for (let x = 10; x <= 60; x++) {
    const y = w.top(x, z) - 1;
    if (w.get(x, y, z) === D.ids.chordOre) { ore = [x, y, z]; break; }
  }
  expect(ore).toBeDefined();
  const [x, y, z] = ore;
  Object.assign(s.player, { x: x + .5, y: y + 1.01, z: z + .5, yaw: 0, pitch: -1.48 });
  g.give({ ironPick: 1, solsticePick: 1 });
  s.hotbar[0] = 'ironPick';
  expect(g.mine(10)).toBe(false);
  s.hotbar[0] = 'solsticePick';
  expect(g.mine(10)).toBe(true);
  expect(s.inventory.chord).toBe(1);
  expect(w.get(x, y, z)).toBe(0);

  // Earlier materials, the catches, Vesper's drop and benches are staged.
  g.give({ organStone: 10, reedGold: 21, chord: 12, luteWood: 8, glass: 1, ariaHeart: 1,
    glowLoach: 1, glazeCarp: 1, lyreBass: 1 });
  expect(catalog.recipes).toHaveLength(8);
  for (const [id, count, , station] of catalog.recipes) {
    expect(g.craft(id)).toBe(false);
    w.set(42, 70, 42, D.ids[station]);
    s.placed['42,70,42'] = D.ids[station];
    Object.assign(s.player, { x: 42.5, y: 71, z: 42.5 });
    g.nearbyStations = null;
    expect(g.craft(id)).toBe(true);
    expect(s.inventory[id]).toBe(count);
    Object.assign(s.player, { x: 60.5 });
  }
  expect(s.inventory.scoreTile).toBe(8);
  g.returnCamp();
  for (const [i, key] of ['pocketOrgan', 'concertHarp'].entries()) {
    const spot = [110 + i * 4, 61, 0];
    expect(D.items[key].rotatable).toBe(true);
    g.world.set(...spot, D.ids[key]);
    s.placed[spot.join(',')] = D.ids[key];
    face(g, spot);
    const { melody } = sea.action(g, { op: 'use' });
    expect(melody).toBeDefined();
    expect(sea.action(g, { op: 'playMelody', notes: melody }).ok).toBe(true);
  }
  expect(State.decode(sea.checkpoint()).crew[0].data.crafted).toEqual(expect.arrayContaining(catalog.recipes.map(r => r[0])));
});

test('the keyboard follows the actual mined surface and distinguishes sharps from adjacent white keys', () => {
  const w = new W.World(123, {}, undefined, 'delta');
  const play = (x, z, y = 21) => w.survey.bridgeKey({ x, y, z });
  const white = play(2.5, 1.5), black = play(-2.5, 1.5);
  expect(play(2.5, .5)).toBe(white);
  expect(black.frequency / white.frequency).toBeCloseTo(2 ** (1 / 12), 8);
  expect(play(-2.5, 1.5, 22)).toBeUndefined();
  expect(play(4.5, 1.5)).toBeUndefined();
  expect(w.set(-3, 20, 1, 0)).toBe(true);
  expect(play(-2.5, 1.5)).toBeUndefined();
  expect(play(-1.5, 1.5)).toBe(black);
});
