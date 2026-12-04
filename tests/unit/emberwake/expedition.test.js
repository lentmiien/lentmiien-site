const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const State = require('../../../services/emberwake/state');
const { Simulation } = require('../../../services/emberwake/simulation');
const { validAction } = require('../../../services/emberwake/protocol');

const alice = 'a'.repeat(24);
const bob = 'b'.repeat(24);
const seed = 74621;
const fresh = () => new Simulation(State.initial(seed));
const gatePoint = gate => [gate.x, gate.y, gate.z];

// Skip the walk between locations. Use the same voxel ray and action paths as a connected client.
function aim(g, point, prev) {
  const [x, y, z] = point;
  for (const dy of [0.01, 1.01, -0.99, 2.01]) {
    for (const [dx, dz] of [
      [0, 2],
      [2, 0],
      [0, -2],
      [-2, 0],
      [1, 1],
      [-1, -1],
      [1.5, 0],
      [0, 1]
    ]) {
      const p = g.state.player;
      Object.assign(p, { x: x + 0.5 + dx, y: y + dy, z: z + 0.5 + dz, boat: null });
      if (g.collides(p.x, p.y, p.z)) continue;
      const v = y + 0.5 - g.eye().y;
      p.yaw = Math.atan2(dx, dz);
      p.pitch = Math.atan2(v, Math.hypot(dx, dz));
      const hit = g.target();
      if (hit && x === hit.x && y === hit.y && z === hit.z && (!prev || hit.prev.join() === prev.join()))
        return true;
    }
  }
  return false;
}
function use(g, point) {
  expect(aim(g, point)).toBe(true);
  return g.sea.action(g, { op: 'use' });
}
function craft(g, item) {
  return g.sea.action(g, { op: 'craft', item, count: 1 }).ok;
}
function equip(g, item) {
  expect(g.sea.action(g, { op: 'assign', slot: 0, item }).ok).toBe(true);
  g.sea.action(g, { op: 'select', slot: 0 });
}
function build(g, item, x, y, z, facing = 0) {
  equip(g, item);
  expect(aim(g, [x, y - 1, z], [x, y, z])).toBe(true);
  return g.sea.action(g, { op: 'place', facing }).ok;
}
function findHomestead(g) {
  const reserved = [...g.sea.treasures, ...g.world.gates, g.world.spawn()];
  for (const island of D.islands) {
    for (let dx = -island.rx; dx < island.rx; dx += 9) {
      for (let dz = -island.rz; dz < island.rz; dz += 9) {
        const x = Math.floor(island.x + dx),
          z = Math.floor(island.z + dz);
        if (reserved.some(p => Math.hypot(p.x - x, p.z - z) <= 85)) continue;
        const y = g.world.top(x, z);
        if (y < D.C.sea + 2 || y > 70 || g.world.top(x + 2, z) !== y || g.world.top(x + 1, z) !== y) continue;
        if (aim(g, [x, y - 1, z], [x, y, z])) return [x, y, z];
      }
    }
  }
  throw Error('No build site');
}
function unlock(g) {
  const w = g.world;
  const [x, y, z] = findHomestead(g);
  expect(build(g, 'baseMarker', x, y, z)).toBe(true);
  const log = w.starterProps().find(p => p[3] === D.ids.log && aim(g, p));
  expect(log).toBeDefined();
  for (let i = 0; i < 20 && !g.state.inventory.log; i++) g.mine(0.05);
  expect(craft(g, 'plank')).toBe(true);
  expect(craft(g, 'bench')).toBe(true);
  expect(build(g, 'bench', x + 2, y, z)).toBe(true);
  expect(use(g, w.soundings.find(c => c.loot.copper).chest).ok).toBe(true);
  for (const cache of w.wayCaches) {
    expect(use(g, cache.chest).ok).toBe(true);
    expect(use(g, cache.chest).ok).toBe(false);
  }
  expect(aim(g, [x + 2, y, z])).toBe(true);
  expect(craft(g, 'reachKey')).toBe(true);
  expect(use(g, gatePoint(w.gates[0])).ok).toBe(true);
  expect(g.state.realm).toBe('reach');
  return [x, y, z];
}

test('the personal restoration opens a second chart; travel, receipts, peers and deltas respect realm membership', () => {
  const sea = fresh(),
    a = sea.connect(alice),
    b = sea.connect(bob);
  const homeGate = gatePoint(sea.world.gates[0]);
  expect(use(a, homeGate).ok).toBe(false);
  const [x, y, z] = unlock(a);
  expect(a.state.inventory.reachKey).toBeUndefined();
  expect(a.state.quest.restored).toBe(true);
  expect(a.state.inventory.baseMarker).toBeUndefined();
  expect(a.state.placed[a.state.base]).toBeUndefined();
  for (const cache of a.world.wayCaches) {
    expect(use(a, cache.chest).ok).toBe(true);
    expect(use(a, cache.chest).ok).toBe(false);
  }
  expect(a.state.inventory.starChart).toBe(1);
  for (const gate of a.world.gates.filter(g => g.future)) expect(use(a, gatePoint(gate)).ok).toBe(false);
  const cache = sea.world.wayCaches[0];
  expect(use(b, cache.chest).ok).toBe(true);
  expect(b.state.quest.restored).toBe(false);
  expect(sea.action(b, { op: 'transfer', item: cache.id, count: 1, deposit: true }).ok).toBe(false);
  const cell = [0, 68, 0];
  a.world.set(...cell, D.ids.redwood);
  sea.world.set(...cell, D.ids.plank);
  const delta = sea.takeDelta();
  const fa = sea.frame(a, delta, 0),
    fb = sea.frame(b, delta, 0);
  expect(fa.arrival.state.realm).toBe('reach');
  expect(fa.bases).toEqual([]);
  expect(fa.peers).toEqual([]);
  expect(fb.peers).toEqual([]);
  expect(fa.delta.blocks).toContainEqual([...cell, D.ids.redwood, 0]);
  expect(fb.delta.blocks).toContainEqual([...cell, D.ids.plank, 0]);
  expect(fb.delta.blocks).not.toContainEqual([...cell, D.ids.redwood, 0]);
  const p = { ...a.state.player };
  const saved = new Simulation(State.decode(sea.checkpoint())),
    next = saved.connect(alice);
  expect(next.state.realm).toBe('reach');
  expect(next.state.player).toEqual(p);
  expect(next.state.quest.finds).toHaveLength(8);
  expect(next.world.get(...cell)).toBe(D.ids.redwood);
  expect(saved.world.get(...cell)).toBe(D.ids.plank);
  const exit = gatePoint(next.world.gates[0]);
  expect(use(next, exit).ok).toBe(true);
  expect(next.state.realm).toBe('home');
  expect(next.world.get(x, y, z)).toBe(D.ids.baseMarker);
  expect(use(next, homeGate).ok).toBe(true);
  expect(next.state.realm).toBe('reach');
  next.state.player.health = 53;
  expect(saved.action(next, { op: 'home' }).ok).toBe(true);
  expect(next.state.realm).toBe('home');
  expect(next.state.player.health).toBe(53);
  expect(next.state.inventory.starChart).toBe(1);
  expect(next.state.player.x).toBeCloseTo(x + 0.5);
  expect(next.state.player.z).toBeCloseTo(z + 0.5);
  expect(saved.frame(next, saved.takeDelta(), 0).arrival.state.realm).toBe('home');
});

test('restoration cannot be borrowed; active, future and return gates protect the entire cylinder', () => {
  const sea = fresh(),
    a = sea.connect(alice);
  const [x, y, z] = findHomestead(a);
  expect(build(a, 'baseMarker', x, y, z)).toBe(true);
  a.state.inventory.reachKey = 1;
  expect(use(a, gatePoint(a.world.gates[0])).ok).toBe(false);
  expect(a.state.inventory.reachKey).toBe(1);
  a.state.quest.finds = a.world.wayCaches.map(c => c.id);
  for (const realm of ['home', 'reach']) {
    if (realm === 'reach') expect(use(a, gatePoint(a.world.gates[0])).ok).toBe(true);
    for (const gate of a.world.gates) {
      expect(a.canBuild(gate.x + 5, gate.z)).toBe(false);
      expect(a.canBuild(gate.x + 10, gate.z)).toBe(true);
      expect(aim(a, gatePoint(gate))).toBe(true);
      for (let i = 0; i < 25; i++) a.mine(0.05);
      expect(a.world.get(...gatePoint(gate))).toBe(gate.future ? D.ids.dormantGate : D.ids.reachGate);
      a.state.inventory.plank = 1;
      equip(a, 'plank');
      expect(sea.action(a, { op: 'place' }).ok).toBe(false);
    }
  }
  a.state.inventory.baseMarker = 1;
  equip(a, 'baseMarker');
  expect(sea.action(a, { op: 'place' }).ok).toBe(false);
  expect(a.message).toMatch(/archipelago/);
  for (const a of [
    { op: 'travel', realm: 'reach', exit: '1,2,3' },
    { op: 'restore' },
    { op: 'rotate', x: 0 },
    { op: 'place', facing: 4 },
    { op: 'place', facing: 1.5 }
  ])
    expect(validAction(a)).toBe(false);
});

test('local portal types are exclusive, and the Reach storm survives disconnect and sends the voyager to their flag', () => {
  const sea = fresh(),
    a = sea.connect(alice);
  const [x, y, z] = unlock(a);
  for (const realm of ['reach', 'home']) {
    const w = a.world,
      local = realm === 'reach' ? 'echoPortal' : 'portal',
      foreign = local === 'portal' ? 'echoPortal' : 'portal';
    for (let dx = -3; dx < 8; dx++) for (let dz = -3; dz <= 3; dz++) w.set(40 + dx, 69, 40 + dz, D.ids.plank);
    a.state.inventory[foreign] = 1;
    expect(build(a, foreign, 40, 70, 40)).toBe(false);
    a.state.inventory[local] = 2;
    expect(build(a, local, 40, 70, 40)).toBe(true);
    expect(build(a, local, 44, 70, 40)).toBe(true);
    Object.assign(a.state.player, { x: 40.5, y: 70.18, z: 40.5 });
    expect(sea.action(a, { op: 'travel', exit: '44,70,40' }).ok).toBe(true);
    expect(a.state.player.x).toBe(44.5);
    expect(use(a, gatePoint(w.gates[0])).ok).toBe(true);
  }
  expect(a.state.realm).toBe('reach');
  a.crossBoundary(a.world.limits.border + 0.01, 0);
  expect(a.state.status).toBe('disaster');
  expect(sea.action(a, { op: 'use' }).ok).toBe(false);
  const reloaded = new Simulation(State.decode(sea.checkpoint())).connect(alice);
  expect(reloaded.state.realm).toBe('home');
  expect(reloaded.state.player.x).toBeCloseTo(x + 0.5);
  for (let i = 0; i < 122; i++) sea.tick(0.05, 50 * i);
  expect(a.state.realm).toBe('home');
  expect(a.state.base).toBe([x, y, z].join(','));
  expect(a.state.player.x).toBeCloseTo(x + 0.5);
  expect(a.state.player.health).toBe(100);
});

test('quarter turns use authorized targeted placed blocks, replicate, survive reload and clear when mined', () => {
  const sea = fresh(),
    a = sea.connect(alice),
    b = sea.connect(bob);
  const [x, y, z] = findHomestead(a);
  expect(build(a, 'baseMarker', x, y, z)).toBe(true);
  a.state.inventory.firesideRocker = 1;
  expect(build(a, 'firesideRocker', x + 2, y, z, 1)).toBe(true);
  const point = [x + 2, y, z],
    k = point.join(',');
  expect(sea.takeDelta().facings).toContainEqual([k, 1]);
  expect(aim(b, point)).toBe(true);
  expect(sea.action(b, { op: 'rotate' }).ok).toBe(false);
  expect(aim(a, point)).toBe(true);
  expect(sea.action(a, { op: 'rotate' }).ok).toBe(true);
  expect(a.world.turnsAt(...point)).toBe(2);
  expect(sea.takeDelta().facings).toEqual([[k, 2]]);
  const saved = new Simulation(State.decode(sea.checkpoint())),
    player = saved.connect(alice);
  expect(player.world.turnsAt(...point)).toBe(2);
  expect(aim(player, point)).toBe(true);
  for (let i = 0; i < 16 && player.state.placed[k]; i++) player.mine(0.05);
  expect(player.state.placed[k]).toBeUndefined();
  expect(saved.takeDelta().facings).toEqual([[k, 0]]);
});

test('legacy checkpoints preserve old cell ids and inventory and pin new structures clear of existing construction', () => {
  const sea = fresh(),
    a = sea.connect(alice);
  const [gx, , gz] = gatePoint(sea.world.gates[0]);
  const k = [gx, 60, gz].join(',');
  const old = JSON.parse(sea.checkpoint());
  old.edits[sea.world.chunkKey(gx, gz)] = [[sea.world.index(gx, 60, gz), D.ids.chest]];
  old.placed[k] = D.ids.chest;
  old.harvests['chest:' + k] = { plank: 79 };
  old.version = 1;
  delete old.reach;
  delete old.homeLayout;
  delete old.facings;
  delete old.crew[0].data.realm;
  delete old.crew[0].data.quest;
  const migrated = State.decode(JSON.stringify(old)),
    next = new Simulation(migrated),
    player = next.connect(alice);
  expect(player.state.inventory).toEqual(a.state.inventory);
  expect(player.state.quest).toEqual({ restored: false, finds: [] });
  expect(next.world.get(gx, 60, gz)).toBe(D.ids.chest);
  expect(next.shared.harvests['chest:' + k]).toEqual({ plank: 79 });
  expect(next.world.gates[0].x === gx && next.world.gates[0].z === gz).toBe(false);
  expect(State.decode(next.checkpoint()).homeLayout).toEqual(migrated.homeLayout);
  for (const change of [
    d => {
      d.crew[0].data.realm = 'reach';
    },
    d => {
      d.crew[0].data.quest = { restored: true, finds: [] };
    },
    d => {
      d.crew[0].data.quest.finds = ['constructor'];
    },
    d => {
      d.homeLayout[0] = [1e9, 0];
    },
    d => {
      d.facings[k] = 4;
    },
    d => {
      d.reach.edits = { '70,0': [[300, D.ids.log]] };
    },
    d => {
      d.reach.edits = { '0,0': [[300, D.ids.portal]] };
    }
  ]) {
    const changed = structuredClone(migrated);
    change(changed);
    expect(() => State.encode(changed)).toThrow();
  }
});

test('a telegraphed predator attack and an exposed fumarole can each end an expedition', () => {
  const sea = fresh(),
    a = sea.connect(alice);
  const [x, , z] = unlock(a);
  const region = W.realms.regions.find(r => r.id === 'reachCrown');
  Object.assign(a.state.player, {
    x: region.x,
    y: a.world.surfaceHeight(region.x, region.z) + 1,
    z: region.z
  });
  sea.tick(0.05, 50);
  const enemy = a.encounters.actors.find(v => v.alive);
  expect(enemy.species.damage).toBeGreaterThan(2);
  Object.assign(a.state.player, { x: enemy.x, y: enemy.y + 0.01, z: enemy.z, health: 2 });
  sea.tick(0.05, 100);
  expect(a.state.player.health).toBeGreaterThan(0);
  expect(enemy.winding).toBe(true);
  for (let n = 0; n < 35 && a.state.realm === 'reach'; n++) sea.tick(0.05, 150 + 50 * n);
  expect(a.state.realm).toBe('home');
  expect(a.state.player.x).toBeCloseTo(x + 0.5);
  expect(use(a, gatePoint(a.world.gates[0])).ok).toBe(true);
  const vent = a.world.survey.vents[0];
  Object.assign(a.state.player, { x: vent.x + 0.5, y: vent.y + 1.01, z: vent.z + 0.5, health: 0.5 });
  expect(a.world.hazardAt(a.state.player.x, a.state.player.y, a.state.player.z).damage).toBe(18);
  sea.tick(0.05, 3000);
  expect(a.state.realm).toBe('home');
  expect(a.state.player.z).toBeCloseTo(z + 0.5);
});
