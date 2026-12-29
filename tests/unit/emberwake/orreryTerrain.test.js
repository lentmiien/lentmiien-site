'use strict';
const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const State = require('../../../services/emberwake/state');
const { understory, use } = require('./lateVoyage');

const routes = Object.keys(D.orrery.routes);
function open(g, id) {
  g.state.quest.circuit.wins.push(id);
  g.sea.enterRealm(g, 'hub');
  expect(use(g, g.world.gates.find(site => site.id === id))).toBe(true);
}

// Walk each of the nine special routes using the real 20 Hz collider.
// Coordinates are relative to the landmark. No equipment, edits or warps
// after stepping into the clearing. The end of every route needs a Use ray.
const traversals = {
  sundial: [[0, 15], [0, -4], [8, -4], [8, 0]],
  bearDen: [[0, 15], [0, -3]],
  bounce: [[-9, 12], [-9, 0], [-3, 0, 'jump'], [3, 0, 'jump'], [9, 0, 'jump']],
  aquifer: [[0, 15], [0, 3, 'dive'], [0, 0, 'dive']],
  loom: [[-8, 12], [-8, 5], [8, 5], [8, 0], [-8, 0], [-8, -5], [6, -5]],
  glide: [[-15, 0], [-2, 0], [8, 0, 'glide']],
  furnace: [[0, 15], [0, 6], [-6, 6], [-6, 2], [6, 2], [6, -4], [0, -4], [0, -6]],
  reflection: [[0, 15], [0, 4], [-8, 4], [-8, -4]],
  thicket: [[15, 0], [8, 0], [6, 6], [0, 8], [-6, 6], [-8, 0], [-2, 0]]
};
function traverse(g, site, route) {
  const p = g.state.player, [start, ...legs] = route;
  g.resetMotion();
  Object.assign(p, { x: site.x + start[0] + .5, y: 21.01, z: site.z + start[1] + .5,
    health: g.campStats().maxHealth, food: 100, pitch: 0 });
  g.grounded = true;
  for (const [u, v, action] of legs) {
    const x = site.x + u + .5, z = site.z + v + .5;
    const distance = () => Math.hypot(p.x - x, p.z - z);
    for (let i = 0; i < 160; i++) {
      const forward = distance() > .17;
      if (!forward && g.grounded) break;
      if (forward) p.yaw = Math.atan2(p.x - x, p.z - z);
      g.step({ forward, jump: action === 'glide' || action === 'jump' && !i, down: action === 'dive' }, .05);
      if (p.health < g.campStats().maxHealth) throw new Error(site.name + ' unsafe at ' + [p.x, p.y, p.z]);
    }
    if (distance() > .17 || !g.grounded)
      throw new Error(site.name + ' blocked at ' + [p.x, p.y, p.z] + ' heading to ' + [x, z]);
  }
  const [x, y, z] = site.chest;
  p.yaw = Math.atan2(p.x - x - .5, p.z - z - .5);
  p.pitch = Math.atan2(y + .5 - (p.y + 1.62), Math.hypot(p.x - x - .5, p.z - z - .5));
  expect(g.target()).toMatchObject({ x, y, z });
}

// Explore from the edge of each clearing. Allow only single-block steps,
// headroom for a standing character, and a real ray at the final coffer.
function approach(g, site) {
  if (traversals[site.structure]) return traverse(g, site, traversals[site.structure]);
  const w = g.world, p = g.state.player;
  const [x, y, z] = site.chest;
  const queue = [[site.x, 21, site.z + 15]];
  const visited = new Set();
  for (const [u, h, v] of queue) {
    const key = W.key(u, h, v);
    if (visited.has(key) || Math.hypot(u - site.x, v - site.z) > 17) continue;
    visited.add(key);
    if (!w.solid(u, h - 1, v) || w.solid(u, h, v) || w.solid(u, h + 1, v)) continue;
    const d = Math.hypot(x - u, z - v);
    if (d > 0 && d < 4 && Math.abs(h - y) < 3) {
      Object.assign(p, { x: u + .5, y: h + .01, z: v + .5, yaw: Math.atan2(u - x, v - z),
        pitch: Math.atan2(y + .5 - (h + 1.63), d) });
      const hit = g.target();
      if (hit?.x === x && hit.y === y && hit.z === z) return;
    }
    for (const dh of [0, 1, -1]) {
      if (dh > 0 && w.solid(u, h + 2, v)) continue;
      queue.push([u + 1, h + dh, v], [u - 1, h + dh, v], [u, h + dh, v + 1], [u, h + dh, v - 1]);
    }
  }
  throw new Error('No approach to ' + site.name);
}

test.each(routes)('%s has reachable optional finds, a rod catch, well and return', id => {
  const g = understory(), { sea, state: s } = g;
  use(g, g.world.gates[1]);
  open(g, id);
  const world = g.world;
  expect(world.wayCaches).toHaveLength(4);
  expect(world.wayCaches.filter(c => traversals[c.structure])).toHaveLength(1);
  expect(g.portalBlock).toBe(D.ids[id + 'Portal']);
  expect(use(g, world.dewWell)).toBe(true);
  expect(use(g, world.dewWell)).toBe(false);
  expect(world.get(-20, 24, 142)).toBe(D.ids[id + 'Ore']);
  Object.assign(s.player, { x: -19.5, y: 25.01, z: 142.5, yaw: 0, pitch: -1.49 });
  g.give({ ironPick: 1, solsticePick: 1 });
  s.hotbar[0] = 'ironPick';
  expect(g.mine(5)).toBe(false);
  s.hotbar[0] = 'solsticePick';
  expect(g.mine(5)).toBe(true);
  expect(s.inventory[id + 'Gem']).toBe(id === 'cairn' ? 2 : 1);
  const claim = () => sea.action(g, { op: 'use' }).ok;
  approach(g, world.wayCaches.at(-1));
  expect(claim()).toBe(false);
  for (const site of world.wayCaches) {
    expect(world.get(...site.chest)).toBe(D.ids.wayCoffer);
    if (['dive', 'aquifer'].includes(site.structure)) expect(world.waterAt(site.x, 10, site.z)).toBe(true);
    expect(world.isSacred(site.x, site.z)).toBe(false);
    expect(g.canBuild(site.x, site.z)).toBe(false);
    expect(world.set(...site.chest, 0)).toBe(false);
    approach(g, site);
    if (site === world.wayCaches[0]) {
      const pack = s.inventory;
      s.inventory = { stone: 12000, log: 12000 };
      expect(claim()).toBe(false);
      expect(s.quest.finds).not.toContain(site.id);
      s.inventory = pack;
    }
    expect(claim()).toBe(true);
    expect(claim()).toBe(false);
    expect(s.quest.finds).toContain(site.id);
  }
  expect(s.inventory[id + 'Bow']).toBe(1);
  expect(s.quest.circuit.clears).toEqual([]);
  Object.assign(s.player, { x: 26.5, y: 15.01, z: 150.5, yaw: 0, pitch: 0 });
  g.give({ rod: 1 });
  s.hotbar[0] = 'rod';
  expect(claim()).toBe(true);
  expect(g.fishing).toBeGreaterThan(0);
  const [fish, , , max] = D.orrery.routes[id].fish;
  const random = jest.spyOn(Math, 'random').mockReturnValue(.999999);
  try {
    g.fishing = .05;
    g.step({}, .05);
  } finally { random.mockRestore(); }
  expect(s.homestead.catches[fish]).toBe(max);
  expect(s.inventory[fish]).toBe(1);
  expect(use(g, world.gates[0])).toBe(true);
  const save = State.decode(sea.checkpoint());
  expect(save.derby.today[fish].mm).toBe(max);
  save.crew[0].data.homestead.catches[fish]++;
  expect(() => State.validate(save)).toThrow();
});

test.each([1, 2147483647])('arrival, court, local materials and seams at seed %i', seed => {
  for (const id of routes) {
    const w = new W.World(seed, {}, undefined, id);
    const arrival = w.gateArrival();
    expect(w.isSacred(arrival.x, arrival.z)).toBe(true);
    expect(w.isSacred(0, -144)).toBe(false);
    expect(w.set(0, 20, -144, 0)).toBe(false);
    for (let z = -144; z <= 162; z++) {
      // Either lane next to the central chest remains open.
      expect(w.get(1, 20, z)).toBeTruthy();
      expect(w.get(1, 21, z) || w.get(1, 22, z)).toBe(0);
    }
    const found = new Set();
    for (const cx of [-6, -4, -3, 3, 4, 6]) for (const cz of [-4, 3, 6]) {
      const cells = w.survey.baseChunk(cx, cz);
      if (cz === 6) expect(Buffer.copyBytesFrom(cells).equals(Buffer.copyBytesFrom(w.survey.baseChunk(cx, cz)))).toBe(true);
      for (const block of new Set(cells)) found.add(block);
    }
    for (const suffix of ['Ground', 'Rock', 'Ore', 'Stem', 'Leaf'])
      expect(found).toContain(D.ids[id + suffix]);
  }
}, 30000);

test('all local crafts consume obtainable ingredients at the proper station', () => {
  const g = understory(), s = g.state;
  use(g, g.world.gates[1]);
  expect(D.orrery.recipes).toHaveLength(63);
  for (const id of routes) {
    open(g, id);
    for (const [out, count, cost, station] of D.orrery.recipes.filter(([key]) => key.startsWith(id))) {
      expect(Object.keys(cost).every(key => D.items[key])).toBe(true);
      g.give(cost);
      const before = s.inventory[out] || 0;
      expect(g.craft(out)).toBe(false);
      g.world.set(42, 70, 42, D.ids[station]);
      s.placed['42,70,42'] = D.ids[station];
      Object.assign(s.player, { x: 42.5, y: 71, z: 42.5 });
      g.nearbyStations = null;
      expect(g.craft(out)).toBe(true);
      expect(s.inventory[out]).toBe(before + count);
      s.player.x = 60.5;
    }
    expect(g.eat(id + 'Meal')).toBe(true);
    expect(s.buff).toBe(320);
    expect(D.items[id + 'Trophy'].rotatable).toBe(true);
    expect(D.items[id + 'Bow'].breach).toBe(id);
  }
  expect(State.decode(g.sea.checkpoint()).crew[0].data.crafted).toEqual(
    expect.arrayContaining(D.orrery.recipes.map(([id]) => id)));
});

test('local movement, cushioning, mining, recovery and clinker exposure depend on actual voxels', () => {
  const g = understory(), { state: s } = g, p = s.player;
  use(g, g.world.gates[1]);
  function platform(id, material) {
    open(g, id);
    for (let z = 38; z <= 42; z++) g.world.set(40, 55, z, D.ids[material]);
    Object.assign(p, { x: 40.5, y: 56.01, z: 40.5, yaw: 0, pitch: 0, health: 70 });
    g.grounded = true;
    g.velocity = 0;
  }
  platform('rime', 'rimeGround');
  g.step({ forward: true, sprint: true }, .05);
  expect(p.z).toBeCloseTo(39.8);
  platform('wisp', 'wispLeaf');
  g.step({ jump: true }, .05);
  expect(g.velocity).toBeCloseTo(17);
  platform('silk', 'silkLeaf');
  g.velocity = -24;
  g.step({}, .05);
  expect(p.health).toBeGreaterThanOrEqual(70);
  g.world.set(40, 55, 40, D.ids.silkRock);
  g.velocity = -24;
  g.step({}, .05);
  expect(p.health).toBeLessThan(70);
  platform('gale', 'galeGround');
  p.y = 61;
  g.grounded = false;
  g.velocity = -20;
  g.step({ jump: true }, .05);
  expect(g.velocity).toBe(-3);
  platform('rust', 'rustOre');
  g.step({}, .05);
  expect(p.health).toBeLessThan(70);
  g.world.set(40, 55, 40, D.ids.rustRock);
  expect(g.world.hazardAt(p.x, p.y, p.z)).toBeNull();
  platform('thorn', 'thornLeaf');
  g.step({}, .05);
  expect(p.health).toBeCloseTo(70.25);
  platform('cairn', 'cairnOre');
  p.pitch = -1.48;
  g.give({ solsticePick: 1 });
  s.hotbar[0] = 'solsticePick';
  expect(g.mine(.5)).toBe(true);
  expect(s.inventory.cairnGem).toBe(2);
});

test('charm effects require a worn item, respect equipment slots and persist on return', () => {
  const g = understory(), s = g.state, p = s.player;
  use(g, g.world.gates[1]);
  open(g, 'rime');
  expect(g.equipAccessory(0, 'rimeCharm')).toBe(false);
  g.give({ rimeCharm: 1, wispCharm: 1, silkCharm: 1, cairnCharm: 1, solsticePick: 1, berry: 2 });
  expect(g.equipAccessory(0, 'rimeCharm')).toBe(true);
  expect(g.equipAccessory(1, 'rimeCharm')).toBe(false);
  Object.assign(p, { x: .5, y: 21.01, z: 140.5, yaw: 0, pitch: 0, health: 30 });
  expect(g.eat('berry')).toBe(true);
  expect(p.health).toBe(45);
  expect(g.equipAccessory(1, 'wispCharm')).toBe(true);
  expect(g.eat('berry')).toBe(true);
  expect(p.health).toBe(75);
  g.step({ forward: true, sprint: true }, .05);
  expect(p.z).toBeCloseTo(140.05);
  expect(g.equipAccessory(0, 'silkCharm')).toBe(true);
  expect(g.equipAccessory(1, 'cairnCharm')).toBe(true);
  Object.assign(p, { x: -19.5, y: 26, z: 142.5, pitch: -1.49 });
  g.grounded = false;
  g.velocity = -17;
  g.step({ jump: true }, .05);
  expect(g.velocity).toBe(-3);
  g.velocity = -23;
  g.step({}, .05);
  expect(p.health).toBeGreaterThanOrEqual(75);
  expect(g.grounded).toBe(true);
  s.hotbar[0] = 'solsticePick';
  expect(g.mine(5)).toBe(true);
  expect(s.inventory.rimeGem).toBe(2);
  expect(use(g, g.world.gates[0])).toBe(true);
  const saved = State.decode(g.sea.checkpoint()).crew[0].data;
  expect(saved.accessories).toEqual(['silkCharm', 'cairnCharm']);
});

test('tiller and hook affect travel and catches without changing the personal fishing record rules', () => {
  const g = understory(), s = g.state, p = s.player;
  use(g, g.world.gates[1]);
  open(g, 'gale');
  g.give({ rod: 1, raft: 1, galeCharm: 1, veilCharm: 1 });
  g.equipAccessory(0, 'galeCharm');
  g.equipAccessory(1, 'veilCharm');
  Object.assign(p, { x: 26.5, y: 15.01, z: 150.5, yaw: 0, pitch: 0 });
  s.hotbar[0] = 'rod';
  expect(g.sea.action(g, { op: 'use' }).ok).toBe(true);
  const random = jest.spyOn(Math, 'random').mockReturnValue(0);
  try {
    g.fishing = .05;
    g.step({}, .05);
  } finally { random.mockRestore(); }
  expect(s.homestead.catches.kiteMarlin).toBe(900);
  expect(s.inventory.kiteMarlin).toBe(1);
  Object.assign(p, { x: 26.5, y: D.C.sea, z: 142.5 });
  expect(g.launchBoat('raft')).toBe(true);
  g.step({ forward: true }, .05);
  expect(p.z).toBeCloseTo(142.5 - 14 * 1.25 * .05);
  g.equipAccessory(0, null);
  g.step({ forward: true }, .05);
  expect(p.z).toBeCloseTo(142.5 - 14 * 2.25 * .05);
  expect(State.decode(g.sea.checkpoint()).derby.today.kiteMarlin.mm).toBe(900);
});

test('each of the 27 local species can spawn near its landmark and supplies materials or a matching crop', () => {
  const g = understory(), s = g.state;
  use(g, g.world.gates[1]);
  const forms = new Set();
  for (const id of routes) {
    open(g, id);
    const route = D.orrery.routes[id];
    for (const [i, region] of g.world.regions.slice(0, 3).entries()) {
      Object.assign(s.player, { x: region.x + .5, y: 21.01, z: region.z + 14.5, health: 100 });
      g.sea.wildlife(.05);
      const creature = g.encounters.actors.find(a => a.alive && a.island === region.id);
      const { name, form, loot } = creature.species;
      expect([name, form, region.name]).toEqual(route.fauna[i]);
      expect(region.landmark).toBe(route.sites[i][0]);
      expect(Object.keys(loot).every(key => D.items[key])).toBe(true);
      expect(loot[id + 'Gem']).toBe(i + 1);
      if (i === 2) expect(loot[route.fish[4]]).toBe(1);
      forms.add(form);
    }
  }
  expect(forms.size).toBe(24);
  State.decode(g.sea.checkpoint());
});

test('the crew can hunt on a treasure route but cannot dismantle, obstruct or overwrite it in a save', () => {
  const g = understory(), { state: s, sea } = g;
  use(g, g.world.gates[1]);
  open(g, 'wisp');
  const site = g.world.wayCaches.find(c => c.structure === 'bounce');
  const { x, z } = site;
  g.give({ stone: 2, boneLance: 1 });
  Object.assign(s.player, { x: x + .5, y: 21.01, z: z + 14.5, yaw: 0, pitch: -1.4 });
  expect(g.target().y).toBe(20);
  expect(g.mine(5)).toBe(false);
  expect(g.message).toMatch(/Treasure route/);
  s.hotbar[0] = 'stone';
  expect(g.place()).toBe(false);
  expect(s.inventory.stone).toBe(2);
  expect(g.canBuild(x, z + 16)).toBe(false);
  expect(g.canBuild(x, z + 17)).toBe(true);
  sea.wildlife(.05);
  const animal = g.encounters.actors.find(a => a.alive && a.island === 'wispWild2');
  Object.assign(animal, { x: x + .5, z: z + 12.5, y: 21 });
  const record = s.expedition.creatures[animal.id];
  s.hotbar[0] = 'boneLance';
  s.player.pitch = -.48;
  expect(g.encounters.target()).toBe(animal);
  expect(g.mine(.05)).toBe(true);
  expect(record.health).toBeLessThan(animal.species.health);
  const save = State.decode(sea.checkpoint());
  const [u, h, v] = site.chest;
  save.wisp.edits[g.world.chunkKey(u, v)] = [[g.world.index(u, h, v), 0]];
  expect(() => State.validate(save)).toThrow();
});
