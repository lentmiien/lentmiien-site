'use strict';
const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const State = require('../../../services/emberwake/state');

function walkable(w, x, y, z) {
  return w.solid(x, y - 1, z) && !w.solid(x, y, z) && !w.solid(x, y + 1, z);
}

// Flood the built trails, without jumping or excavating. Restrict each
// fossil search to its entrance and chamber so it cannot take a shortcut.
function walk(w, start, allowed) {
  const pending = [start], seen = new Set();
  while (pending.length) {
    const [x, y, z] = pending.pop();
    const key = W.key(x, y, z);
    if (seen.has(key) || !allowed(x, z, y) || !walkable(w, x, y, z)) continue;
    seen.add(key);
    for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      pending.push([x + dx, y, z + dz]);
      if (!w.solid(x, y + 2, z)) pending.push([x + dx, y + 1, z + dz]);
      if (!w.solid(x + dx, y + 1, z + dz)) pending.push([x + dx, y - 1, z + dz]);
    }
  }
  return seen;
}

test.each([1, 741092, 2147483647])('the canopy and protected court approach connect all caps at seed %i', seed => {
  const w = new W.World(seed, {}, undefined, 'cap');
  const path = walk(w, [0, 27, 173], (x, z) => Math.hypot(x, z - 170) <= 8 || w.survey.decks.has(x + z * 1024));
  for (const { chest: [x, y, z] } of w.wayCaches)
    expect(path.has(W.key(x, y, z + 2))).toBe(true);
  expect(path.has('0,27,-97')).toBe(true);
});

test.each([1, 741092, 2147483647])('the five fossil stairs descend to dry chambers at seed %i', seed => {
  const w = new W.World(seed, {}, undefined, 'bone');
  for (const { chest: [x, y, z] } of w.wayCaches) {
    const path = walk(w, [x - 10 * Math.sign(x), 27, z + 16],
      (u, v) => Math.abs(u - x) < 14 && v <= z + 17 && v >= z - 5);
    expect(path.has(W.key(x, y, z + 2))).toBe(true);
    expect(w.waterAt(x, y, z + 2)).toBe(false);
  }
});

test.each(['cap', 'bone'])('%s protects its fighting floor, approaches and exits across edits and reloads', realm => {
  const w = new W.World(7, {}, undefined, realm);
  for (const gate of w.gates) {
    const p = w.gateArrival(gate.id);
    expect(walkable(w, p.x, Math.floor(p.y), p.z)).toBe(true);
  }
  for (const c of w.wayCaches) expect(w.get(...c.chest)).toBe(D.ids.wayCoffer);
  expect(w.isSacred(0, -145)).toBe(false);
  expect(w.set(0, 26, -145, 0)).toBe(false);
  const save = State.initial(7);
  save[realm].edits[w.chunkKey(0, -145)] = [[w.index(0, 26, -145), 0]];
  expect(() => State.validate(save)).toThrow();
  const tile = D.ids[realm + 'Tile'];
  expect(w.set(15, 70, 16, tile)).toBe(true);
  const next = new W.World(7, w.serialize(), undefined, realm);
  expect(next.mapColumn(15, 16).h).toBe(70);
  expect(next.get(15, 70, 16)).toBe(tile);
});

function explorer(realm) {
  const { Simulation } = require('../../../services/emberwake/simulation');
  const sea = new Simulation(State.initial(741092));
  const g = sea.connect('a'.repeat(24));
  sea.enterRealm(g, realm);
  return g;
}

test('all five lifts catch a descent and let a stranded player rise and dismount without special gear', () => {
  const g = explorer('cap'), w = g.world;
  const p = g.state.player;
  expect(w.survey.lifts).toHaveLength(5);
  for (const { x, z, h, base } of w.survey.lifts) {
    Object.assign(p, { x, z, y: h + 1, yaw: 0 });
    g.velocity = -25;
    for (let t = 0; t < 150; t++) g.step({ down: true }, .05);
    expect(p.y).toBeCloseTo(base + 1, 0);
    expect(p.health).toBe(100);
    for (let t = 0; t < 130 && p.y < h + 1; t++) g.step({ jump: true }, .05);
    expect(p.y).toBeGreaterThanOrEqual(h + 1);
    for (let t = 0; t < 25; t++) g.step({ forward: t < 11 }, .05);
    expect(w.survey.liftAt(p)).toBeUndefined();
    expect(p.y).toBeCloseTo(h + 1, 0);
    expect(p.health).toBe(100);
  }
});

test('each group of fossils connects underground and gilded tiles accelerate sprints only below the flats', () => {
  const g = explorer('bone'), w = g.world;
  const access = i => {
    const [x, y, z] = w.wayCaches[i].chest;
    return [x, y, z + 2];
  };
  const west = walk(w, access(1), (x, z, y) => x < 0 && y === 16);
  const east = walk(w, access(0), (x, z, y) => x > 0 && y === 16);
  expect(west.has(W.key(...access(3)))).toBe(true);
  expect(east.has(W.key(...access(2)))).toBe(true);
  expect(east.has(W.key(...access(4)))).toBe(true);
  const p = g.state.player;
  function sprint(x, y, z) {
    Object.assign(p, { x: x + .5, y: y + .01, z: z + .5, yaw: 0 });
    expect(w.get(x, y - 1, z)).toBe(D.ids.boneTile);
    g.step({ forward: true, sprint: true }, .05);
    return z + .5 - p.z;
  }
  expect(sprint(...access(0))).toBeCloseTo(.6);
  expect(sprint(0, 27, -98)).toBeCloseTo(.35);
});

test.each(['cap', 'bone'])('%s trail markers and predators follow the traversable level across seeds', realm => {
  for (const seed of [120, 9972, 121241]) {
    const w = new W.World(seed, {}, undefined, realm);
    const posts = w.habitats.filter(s => s.posts);
    expect(posts).toHaveLength(realm === 'cap' ? 5 : 3);
    for (const { posts: [[x, y, z]] } of posts) {
      expect(walkable(w, x, y, z)).toBe(true);
      if (realm === 'bone') expect(w.get(x, y - 1, z)).toBe(D.ids.boneTile);
    }
    expect(w.survey.guides.map(point => point.id)).toEqual(w.wayCaches.map(c => c.id));
    if (realm === 'bone') {
      for (const { x, z } of w.survey.guides) expect(walkable(w, x, 27, z)).toBe(true);
      expect(w.mapColumn(-84, 58).h).toBe(39);
    }
  }
});
