const H = require('../../../multiplayer/emberwake/js/homestead');
const { beforeHighwater } = require('./legacy');
const { newPassage } = require('../../../multiplayer/emberwake/js/game');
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
  for (const gate of a.world.gates.filter(g => g.destination?.realm !== 'home')) expect(use(a, gatePoint(gate)).ok).toBe(false);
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
  expect(next.state.quest.finds).toHaveLength(W.realms.caches.home.length + W.realms.caches.reach.length);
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
    sea.tick(.05, 2900);
    a.state.player.x = 36;
    sea.tick(.05, 2950);
    a.state.player.x = 41.6;
    expect(sea.action(a, { op: 'travel', exit: '44,70,40' }).ok).toBe(false);
    Object.assign(a.state.player, { x: 40.5, y: 70.18 });
    sea.tick(.05, 3000);
    a.state.player.x = 41.6;
    expect(a.standingPortal()).toBeNull();
    expect(sea.action(a, { op: 'travel', exit: '40,70,40' }).ok).toBe(false);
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
  beforeHighwater(old);
  old.version = 1;
  delete old.glass;
  delete old.loom;
  delete old.light;
  delete old.dark;
  delete old.reach;
  delete old.crew[0].data.armor;
  delete old.homeLayout;
  delete old.facings;
  delete old.crew[0].data.realm;
  delete old.crew[0].data.quest;
  const migrated = State.decode(JSON.stringify(old)),
    next = new Simulation(migrated),
    player = next.connect(alice);
  expect(player.state.inventory).toEqual(a.state.inventory);
  expect(player.state.quest).toEqual({ restored: false, expeditionOpen: false, finds: [], frontierOpen: [], wards: [], ...newPassage() });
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

test('one personal expedition key opens the two routes, returns to their own arches and keeps pads, crew and saves local', () => {
  const sea = fresh(), a = sea.connect(alice), b = sea.connect(bob);
  unlock(a);
  const reach = a.world;
  const routes = reach.gates.filter(g => g.destination.realm !== 'home');
  expect(routes.map(g => g.destination.realm).sort()).toEqual(['dark', 'light']);
  a.state.inventory.expeditionKey = 1;
  expect(use(a, gatePoint(routes[0])).ok).toBe(false);
  delete a.state.inventory.expeditionKey;
  const questSites = reach.wayCaches.filter(c => W.realms.expeditionFinds.includes(c.id));
  expect(questSites).toHaveLength(3);
  const stock = a.state.inventory;
  a.state.inventory = { plank: D.C.stack, log: D.C.stack };
  expect(use(a, questSites[0].chest).ok).toBe(false);
  expect(a.state.quest.finds).not.toContain(questSites[0].id);
  a.state.inventory = stock;
  for (const cache of questSites) {
    expect(use(a, cache.chest).ok).toBe(true);
    expect(use(a, cache.chest).ok).toBe(false);
    expect(State.boundRelics.has(cache.id)).toBe(true);
  }
  expect(use(a, gatePoint(routes[0])).ok).toBe(false);
  const recipe = D.recipes.find(r => r.out === 'expeditionKey');
  for (const [id, n] of Object.entries(recipe.cost)) {
    if (!W.realms.expeditionFinds.includes(id)) a.give({ [id]: n });
  }
  const station = [40, 70, 40];
  reach.set(...station, D.ids.bench);
  a.state.placed[station.join(',')] = D.ids.bench;
  Object.assign(a.state.player, { x: 40.5, y: 71, z: 40.5 });
  expect(craft(a, 'expeditionKey')).toBe(true);
  for (const route of routes) {
    const realm = route.destination.realm;
    expect(use(a, gatePoint(route)).ok).toBe(true);
    expect(a.state.quest.expeditionOpen).toBe(true);
    expect(a.state.inventory.expeditionKey).toBeUndefined();
    expect(a.state.realm).toBe(realm);
    expect(a.world.gates.find(g => g.id === 'landing').destination.gate).toBe(route.id);
    const cache = a.world.wayCaches[0];
    expect(use(a, cache.chest).ok).toBe(true);
    const pad = W.realms.portalKeys[realm];
    for (let x = 38; x <= 47; x++) for (let z = 38; z <= 43; z++) a.world.set(x, 69, z, D.ids.plank);
    for (const id of Object.values(W.realms.portalKeys).filter(id => id !== pad)) {
      a.state.inventory[id] = 1;
      expect(build(a, id, 40, 70, 40)).toBe(false);
    }
    a.state.inventory[pad] = 2;
    expect(build(a, pad, 40, 70, 40)).toBe(true);
    expect(build(a, pad, 44, 70, 40)).toBe(true);
    Object.assign(a.state.player, { x: 40.5, y: 70.18, z: 40.5 });
    expect(sea.action(a, { op: 'travel', exit: '44,70,40' }).ok).toBe(true);
    const frame = sea.takeDelta();
    expect(sea.frame(a, frame, 0).delta.blocks).toContainEqual([44, 70, 40, D.ids[pad], D.ids[pad]]);
    expect(sea.frame(b, frame, 0).peers).toEqual([]);
    expect(sea.frame(b, frame, 0).delta.blocks).not.toContainEqual([44, 70, 40, D.ids[pad], D.ids[pad]]);
    const rejoined = new Simulation(State.decode(sea.checkpoint())).connect(alice);
    expect(rejoined.state.realm).toBe(realm);
    expect(rejoined.state.quest.finds).toContain(cache.id);
    expect(rejoined.standingPortal()).toBe('44,70,40');
    expect(use(a, gatePoint(a.world.gates[0])).ok).toBe(true);
    expect(a.state.realm).toBe('reach');
    expect(Math.hypot(route.x + .5 - a.state.player.x, route.z + .5 - a.state.player.z)).toBeLessThan(5);
  }
  expect(b.state.quest.expeditionOpen).toBe(false);
  expect(b.state.quest.finds).toEqual([]);
});

test('a Reach-era checkpoint keeps receipts, structures and position as both expedition maps open for development', () => {
  const sea = fresh(), a = sea.connect(alice);
  unlock(a);
  const oldCache = a.world.wayCaches.find(c => c.id === 'reachFenCache');
  expect(use(a, oldCache.chest).ok).toBe(true);
  const v2 = JSON.parse(sea.checkpoint());
  beforeHighwater(v2);
  v2.version = 2;
  delete v2.glass;
  delete v2.loom;
  delete v2.light;
  delete v2.dark;
  const old = v2.crew[0].data;
  delete old.armor;
  delete old.quest.expeditionOpen;
  delete old.quest.frontierOpen;
  delete old.quest.wards;
  const restored = State.decode(JSON.stringify(v2));
  expect(restored.crew[0].data).toEqual({ ...old, armor: null, difficulty: 'normal', reviveUntil: 0, eventProgress: null, homestead: H.fresh(), accessories: [null, null], quest: { ...old.quest, expeditionOpen: false, frontierOpen: [], wards: [], ...newPassage() } });
  expect(restored.reach).toEqual(v2.reach);
  expect(restored.homeLayout).toEqual(v2.homeLayout);
  expect(restored.light.expedition.guardianDefeated).toBe(false);
  expect(restored.dark.expedition.creatures).toEqual({});
  for (const mutate of [
    s => { s.crew[0].data.realm = 'light'; },
    s => { s.crew[0].data.quest.expeditionOpen = true; },
    s => { s.crew[0].data.armor = 'copperPick'; },
    s => { s.dark.expedition.guardianDefeated = true; },
    s => { s.light.edits = { '0,0': [[310, D.ids.darkPortal]] }; }
  ]) {
    const bad = structuredClone(restored);
    mutate(bad);
    expect(() => State.encode(bad)).toThrow();
  }
});

test.each(['light', 'dark'])('%s survey instruments require local readings and award the personal design once', realm => {
  const sea = fresh(), a = sea.connect(alice);
  sea.enterRealm(a, realm);
  const sites = W.realms.surveys[realm];
  const cache = id => a.world.wayCaches.find(c => c.id === id);
  const final = cache(sites.at(-1).record);
  const readings = sites.slice(0, 3).map(site => a.world.surveyReading(site));
  const submit = settings => sea.action(a, { op: 'interpretSurvey', settings }).ok;
  expect(validAction({ op: 'interpretSurvey', settings: readings })).toBe(true);
  for (const bad of [null, [0, -1, 1], [0, 1, 2, 3], ['0', 1, 2], new Array(3)]) {
    expect(validAction({ op: 'interpretSurvey', settings: bad })).toBe(false);
  }
  const design = D.recipes.find(r => r.out === (realm === 'light' ? 'strandAstrolabe' : 'gloamOrgan'));
  expect(a.recipeStatus(design).reason).toMatch(/four cave surveys/);
  expect(use(a, final.chest).ok).toBe(false);
  expect(submit(readings)).toBe(false);
  for (const [i, site] of sites.entries()) {
    const ledger = cache(site.id + 'Sketch'), record = cache(site.record);
    expect(aim(a, ledger.chest)).toBe(true);
    expect(submit(readings)).toBe(false);
    expect(a.state.quest.finds).not.toContain(ledger.id);
    expect(use(a, ledger.chest).ok).toBe(true);
    expect(use(a, ledger.chest).ok).toBe(false);
    if (i === 1) {
      expect(use(a, record.chest).message).toContain(D.items[record.tool].name);
      a.give({ [record.tool]: 1 });
    }
    if (site !== sites.at(-1)) expect(use(a, record.chest).ok).toBe(true);
  }
  expect(use(a, final.chest).message).toContain('combine');
  const stock = a.state.inventory;
  expect(submit([(readings[0] + 1) % 4, ...readings.slice(1)])).toBe(false);
  expect(a.state.inventory).toBe(stock);
  a.state.inventory = { [final.tool]: 1, plank: D.C.stack, log: D.C.stack - 1 };
  expect(submit(readings)).toBe(false);
  expect(a.state.quest.finds).not.toContain(final.id);
  a.state.inventory = stock;
  expect(submit(readings)).toBe(true);
  expect(submit(readings)).toBe(false);
  expect(a.recipeStatus(design).reason).toContain(D.items.artisans.name);
  expect(a.state.expedition.guardianDefeated).toBe(false);
  const b = sea.connect(bob);
  sea.enterRealm(b, realm);
  expect(b.state.quest.finds).toEqual([]);
  expect(b.recipeStatus(design).reason).toMatch(/four cave surveys/);

  // Validate the durable receipt and the reconstruction of the recorded bearings from the seed.
  sea.enterRealm(a, 'home');
  sea.enterRealm(b, 'home');
  Object.assign(a.state.quest, { restored: true, expeditionOpen: true });
  a.state.quest.finds.push(...W.realms.caches.home.map(c => c.id), ...W.realms.expeditionFinds);
  const checkpoint = sea.checkpoint();
  const rejoin = new Simulation(State.decode(checkpoint)).connect(alice);
  expect(rejoin.state.quest.finds).toContain(final.id);
  expect(sites.slice(0, 3).map(site => rejoin.sea.realms[realm].world.surveyReading(site))).toEqual(readings);
  const invalid = JSON.parse(checkpoint);
  invalid.crew[0].data.quest.finds = invalid.crew[0].data.quest.finds.filter(id => id !== sites[0].record);
  expect(() => State.validate(invalid)).toThrow();
});

test.each(['light', 'dark'])('%s field stations accept supplies at their coffer once and serve both sailors', realm => {
  const sea = fresh(), a = sea.connect(alice), b = sea.connect(bob);
  sea.enterRealm(a, realm);
  sea.enterRealm(b, realm);
  for (const site of a.world.wayCaches.filter(c => W.realms.fieldworks[c.id])) {
    const project = W.realms.fieldworks[site.id];
    const delivery = stage => ({ op: 'restoreSite', site: site.id, stage });
    expect(aim(a, site.chest)).toBe(true);
    expect(sea.action(a, delivery(0)).ok).toBe(false);
    expect(use(a, site.chest).ok).toBe(true);
    expect(use(b, site.chest).ok).toBe(true);
    for (const [i, required] of project.stages.entries()) {
      expect(validAction(delivery(i))).toBe(true);
      expect(b.stations().has(project.stations[i])).toBe(false);
      expect(sea.action(a, delivery(i)).ok).toBe(false);
      a.give(required);
      b.give(required);
      const saved = { ...b.state.inventory };
      expect(sea.action(a, { ...delivery(i), site: 'wrong' }).ok).toBe(false);
      expect(sea.action(a, delivery(i)).ok).toBe(true);
      expect(sea.action(b, delivery(i)).ok).toBe(false);
      expect(b.state.inventory).toEqual(saved);
      expect(b.stations().has(project.stations[i])).toBe(true);
      expect(b.state.expedition.fieldworks[site.id]).toBe(i + 1);
    }
    Object.assign(b.state.player, b.world.gateArrival());
    expect(b.stations().has(project.stations[1])).toBe(false);
    expect(validAction(delivery(2))).toBe(false);
  }
  for (const g of [a, b]) {
    sea.enterRealm(g, 'home');
    Object.assign(g.state.quest, { restored: true, expeditionOpen: true });
    g.state.quest.finds.push(...W.realms.caches.home.map(c => c.id), ...W.realms.expeditionFinds);
  }
  const save = JSON.parse(sea.checkpoint());
  expect(Object.values(State.validate(save)[realm].expedition.fieldworks)).toEqual([2, 2]);
  save[realm].expedition.fieldworks.invalid = 1;
  expect(() => State.validate(save)).toThrow();
});

test.each(['glass', 'loom'])('%s route consumes a personal key and writ, enforces the arena, and survives a return crossing', realm => {
  const sea = fresh(), a = sea.connect(alice), b = sea.connect(bob);
  const f = W.realms.frontiers[realm];
  unlock(a);
  a.state.quest.finds.push(...W.realms.expeditionFinds);
  a.state.quest.expeditionOpen = true;
  sea.enterRealm(a, f.origin);
  const horizon = a.world.gates.find(g => g.guarded);
  const previous = a.world;
  const read = id => use(a, a.world.wayCaches.find(c => c.id === id).chest).ok;
  const supplyStation = (item, supplied) => {
    const recipe = D.recipes.find(r => r.out === item);
    for (const [id, n] of Object.entries(recipe.cost)) if (!supplied.includes(id)) a.give({ [id]: n });
    expect(a.world.set(40, 70, 40, D.ids[recipe.station])).toBe(true);
    a.state.placed['40,70,40'] = D.ids[recipe.station];
    Object.assign(a.state.player, { x: 40.5, y: 71, z: 40.5 });
    expect(craft(a, item)).toBe(true);
  };
  expect(read(f.keyFinds[0])).toBe(false);
  for (const site of W.realms.surveys[f.origin].slice(0, 2)) {
    expect(read(site.id + 'Sketch')).toBe(true);
    const tool = previous.wayCaches.find(c => c.id === site.record).tool;
    if (tool) a.give({ [tool]: 1 });
    expect(read(site.record)).toBe(true);
  }
  expect(read(f.keyFinds[0])).toBe(true);
  expect(read(f.keyFinds[1])).toBe(false);
  expect(use(a, gatePoint(horizon)).ok).toBe(false);
  // Stage the prior crew victory; the combat suite exercises the killing blow.
  const boss = previous.regions.find(r => r.species.guardian);
  a.state.expedition.creatures[boss.id + ':0'] = { health: 0, recoveryAt: Date.now() + 10000 };
  a.state.expedition.guardianDefeated = true;
  expect(read(f.keyFinds[1])).toBe(true);
  expect(read(f.keyFinds[1])).toBe(false);
  expect(use(a, gatePoint(horizon)).ok).toBe(false);
  supplyStation(f.key, f.keyFinds);
  expect(use(a, gatePoint(horizon)).ok).toBe(true);
  expect(a.state.realm).toBe(realm);
  expect(a.state.inventory[f.key]).toBeUndefined();
  const w = a.world;
  const ledger = a.state.quest;
  expect(ledger.frontierOpen).toEqual([realm]);
  expect(ledger.wards).toEqual([]);
  expect(use(a, w.wardLock).ok).toBe(false);
  // A partially built network inside the arena cannot carry an uninitiated sailor in.
  const pad = D.ids[W.realms.portalKeys[realm]];
  const inside = [f.arena.x + 10, 68, f.arena.z];
  for (const pos of [[40, 68, 44], inside]) {
    expect(w.set(...pos, pad)).toBe(true);
    a.state.placed[pos.join(',')] = pad;
  }
  Object.assign(a.state.player, { x: 40.5, y: 68.18, z: 44.5 });
  expect(sea.action(a, { op: 'travel', exit: inside.join(',') }).ok).toBe(false);
  for (const c of w.wayCaches) {
    expect(read(c.id)).toBe(true);
    expect(read(c.id)).toBe(false);
  }
  expect(use(a, w.wardLock).ok).toBe(false);
  supplyStation(f.writ, f.wardFinds);
  expect(use(a, w.wardLock).ok).toBe(true);
  expect(use(a, w.wardLock).ok).toBe(false);
  expect(ledger.wards).toEqual([realm]);
  expect(a.state.inventory[f.writ]).toBeUndefined();
  Object.assign(a.state.player, { x: 40.5, y: 68.18, z: 44.5 });
  expect(sea.action(a, { op: 'travel', exit: inside.join(',') }).ok).toBe(true);
  expect(b.state.quest.wards).toEqual([]);
  expect(sea.frame(b, sea.takeDelta(), 0).peers).toHaveLength(0);
  const save = JSON.parse(sea.checkpoint());
  const altered = structuredClone(save);
  altered.crew[0].data.quest.wards = [];
  expect(() => State.validate(altered)).toThrow();
  const forged = structuredClone(save);
  forged.crew[0].data.inventory[f.key] = 1;
  expect(() => State.validate(forged)).toThrow();
  const rejoined = new Simulation(State.validate(save)).connect(alice);
  expect(rejoined.state.realm).toBe(realm);
  expect(rejoined.wardOpen()).toBe(true);
  expect(rejoined.standingPortal()).toBe(inside.join(','));
  const far = w.gates.find(g => g.guarded);
  expect(use(a, gatePoint(far)).ok).toBe(false);
  expect(use(a, gatePoint(w.gates[0])).ok).toBe(true);
  expect(a.world).toBe(previous);
  expect(Math.hypot(a.state.player.x - horizon.x, a.state.player.z - horizon.z)).toBeLessThan(5);
  expect(use(a, gatePoint(horizon)).ok).toBe(true);
  expect(a.world).toBe(w);
});

test('a version four crew gains two empty charts and personal locks without moving any old chart', () => {
  const sea = fresh();
  sea.connect(alice);
  const current = JSON.parse(sea.checkpoint());
  const old = structuredClone(current);
  beforeHighwater(old);
  old.version = 4;
  delete old.glass;
  delete old.loom;
  delete old.crew[0].data.quest.frontierOpen;
  delete old.crew[0].data.quest.wards;
  expect(State.decode(JSON.stringify(old))).toEqual(current);
});
