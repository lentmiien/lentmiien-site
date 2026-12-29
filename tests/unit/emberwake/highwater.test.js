const D = require('../../../multiplayer/emberwake/js/data');
const G = require('../../../multiplayer/emberwake/js/game');
const W = require('../../../multiplayer/emberwake/js/world');
const State = require('../../../services/emberwake/state');
const { validAction } = require('../../../services/emberwake/protocol');
const { Simulation } = require('../../../services/emberwake/simulation');
const { beforeHighwater } = require('./legacy');

const alice = 'a'.repeat(24), bob = 'b'.repeat(24);
const day = 86400000;
function use(g, site) {
  const [x, y, z] = Array.isArray(site) ? site : [site.x, site.y, site.z];
  Object.assign(g.state.player, { x: x + .5, y: y + .01, z: z + 2.5, yaw: 0, pitch: Math.atan2(-1.13, 2) });
  expect(g.target()).toMatchObject({ x, y, z });
  return g.sea.action(g, { op: 'use' });
}
function defeat(sea, realm) {
  const { world, shared } = sea.realms[realm];
  const boss = world.regions.find(r => r.species.guardian);
  shared.expedition.creatures[boss.id + ':0'] = { health: 0, recoveryAt: sea.now() + day };
  shared.expedition.guardianDefeated = true;
}
// Stage v5 progress, including each survey's prerequisite receipts.
function frontierVoyage() {
  const sea = new Simulation(State.initial(74621)), g = sea.connect(alice);
  g.world.set(100, 61, 0, D.ids.baseMarker);
  g.state.base = '100,61,0';
  g.state.placed[g.state.base] = D.ids.baseMarker;
  delete g.state.inventory.baseMarker;
  const finds = ['home', 'reach', 'light', 'dark', 'glass', 'loom'].flatMap(id => W.realms.caches[id].map(c => c.id));
  Object.assign(g.state.quest, { restored: true, expeditionOpen: true, finds,
    frontierOpen: ['glass', 'loom'], wards: ['glass', 'loom'] });
  for (const realm of ['light', 'dark']) defeat(sea, realm);
  const saved = JSON.parse(sea.checkpoint());
  const old = beforeHighwater(structuredClone(saved));
  const upgraded = State.decode(JSON.stringify(old));
  expect(upgraded).toEqual(saved);
  return new Simulation(upgraded).connect(alice);
}
function openRoute(g, realm) {
  const { origin, key } = W.realms.highwater[realm];
  const sea = g.sea;
  sea.enterRealm(g, origin);
  const landmark = g.world.wayCaches[0];
  const point = [landmark.x + 4, Math.max(D.C.sea + 2, g.world.surfaceHeight(landmark.x, landmark.z)) + 1, landmark.z + 3];
  const r = D.recipes.find(r => r.out === key);
  g.give({ ...r.cost, soundingMallet: 1 });
  g.state.hotbar[0] = 'soundingMallet';
  expect(g.recipeStatus(r).reason).toMatch(/sound a deposit/);
  expect(use(g, point).ok).toBe(true);
  sea.time = g.state.time = g.resonance.open;
  expect(use(g, point).ok).toBe(true);
  expect(g.state.quest.echoes).toContain(origin);
  g.world.set(40, 70, 40, D.ids[r.station]);
  g.state.placed['40,70,40'] = D.ids[r.station];
  Object.assign(g.state.player, { x: 40.5, y: 71, z: 40.5 });
  expect(g.craft(key, 2)).toBe(false);
  expect(g.craft(key)).toBe(true);
  const arch = g.world.gates[1];
  expect(use(g, arch).ok).toBe(false);
  expect(g.state.inventory[key]).toBe(1);
  defeat(sea, origin);
  expect(use(g, arch).ok).toBe(true);
  expect(g.state.inventory[key]).toBeUndefined();
  expect(g.state.realm).toBe(realm);
  expect(use(g, g.world.gates[0]).ok).toBe(true);
  expect(g.state.realm).toBe(origin);
  expect(use(g, arch).ok).toBe(true);
}

test('both personal crossings, the level cap, ordered trials and a single mirrored legendary offering persist', () => {
  const g = frontierVoyage(), sea = g.sea, q = g.state.quest;
  openRoute(g, 'bloom');
  expect(G.campBonuses(400, q).level).toBe(11);
  expect(use(g, g.world.trials[0]).ok).toBe(false);
  expect(use(g, g.world.trials[1]).ok).toBe(false);
  for (const bud of g.world.trials) {
    const pad = g.world.springs.find(p => Math.hypot(p.x - bud.x, p.z - bud.z) <= 30);
    Object.assign(g.state.player, { x: pad.x + .5, y: pad.y + 1.01, z: pad.z + .5 });
    g.grounded = true;
    g.step({ jump: true }, .05);
    expect(g.velocity).toBeGreaterThan(25);
    expect(use(g, bud).ok).toBe(true);
    expect(g.pollenUntil).toBe(0);
  }
  defeat(sea, 'bloom');
  openRoute(g, 'deep');
  expect(G.campBonuses(400, q)).toEqual({ level: 16, maxHealth: 145, strength: 45, resistance: 30 });
  const offer = () => sea.action(g, { op: 'claimLegend' }).ok;
  g.give(G.legendCost);
  expect(use(g, g.world.exhibits[0]).legend).toBe('firstLight');
  expect(offer()).toBe(false);
  for (const [i, bud] of g.world.trials.entries()) {
    g.state.time = 18 + 12 * i;
    expect(use(g, bud).ok).toBe(false);
    sea.time = g.state.time += i === 1 ? 7 : 4;
    expect(use(g, bud).ok).toBe(true);
  }
  expect(q.tuning).toEqual({ bloom: 3, deep: 3 });
  use(g, g.world.exhibits[0]);
  expect(offer()).toBe(false);
  defeat(sea, 'deep');
  for (const [i, site] of g.world.exhibits.entries()) {
    expect(use(g, site).legend).toBe(D.legends[i]);
    if (i) expect(offer()).toBe(false);
  }
  expect(g.state.inventory.bloomDew).toBe(2);
  use(g, g.world.exhibits[0]);
  expect(offer()).toBe(true);
  expect(g.state.inventory.bloomDew).toBeUndefined();
  expect(g.state.inventory.firstLight).toBe(1);
  sea.enterRealm(g, 'bloom');
  use(g, g.world.exhibits[0]);
  g.give(G.legendCost);
  expect(offer()).toBe(false);
  const checkpoint = sea.checkpoint();
  expect(new Simulation(State.decode(checkpoint)).connect(alice).state.quest).toEqual(q);
  for (const mutate of [
    p => { p.quest.echoes = ['glass']; },
    p => { p.quest.tuning.deep = 2; },
    p => { p.inventory.starBreaker = 1; },
    p => { p.inventory.firstLight = 2; },
    p => { p.quest.highwaterOpen = ['deep']; }
  ]) {
    const save = JSON.parse(checkpoint);
    mutate(save.crew[0].data);
    expect(() => State.validate(save)).toThrow();
  }
});

test('each dew well is personal, protected, atomic on overflow and refreshed by the host’s UTC day', () => {
  let now = day - 1;
  const sea = new Simulation(State.initial(386), () => now);
  const a = sea.connect(alice), b = sea.connect(bob);
  a.give({ stone: 12000, log: 11999 });
  expect(use(a, a.world.dewWell).ok).toBe(false);
  expect(a.state.quest.daily).toEqual({});
  a.give({ log: -100 });
  for (const realm of Object.keys(W.realms.names).filter(id => !['hollow', 'treasury', 'ruin'].includes(id))) {
    for (const g of [a, b]) {
      sea.enterRealm(g, realm);
      const well = g.world.dewWell;
      expect(g.world.set(...well, 0)).toBe(false);
      expect(use(g, well).ok).toBe(true);
      expect(use(g, well).ok).toBe(false);
      expect(g.state.inventory[realm + 'Dew']).toBe(1);
    }
    if (realm === 'home') {
      const restored = new Simulation(State.decode(sea.checkpoint()), () => now).connect(alice);
      expect(use(restored, restored.world.dewWell).ok).toBe(false);
    }
  }
  now++;
  sea.enterRealm(a, 'bone');
  expect(use(a, a.world.dewWell).ok).toBe(true);
  expect(a.state.inventory.boneDew).toBe(2);
  expect(b.state.inventory.boneDew).toBe(1);
});

test('Causeway installation and shortcuts check the real keystone, ownership and route access again', () => {
  const g = frontierVoyage(), sea = g.sea;
  const install = () => sea.action(g, { op: 'installCompass' }).ok;
  const travel = realm => sea.action(g, { op: 'shortcut', realm }).ok;
  g.give({ wayfinder: 1 });
  expect(install()).toBe(false);
  const gate = g.world.gates[0];
  expect(use(g, gate).compass).toBe(true);
  expect(travel('loom')).toBe(false);
  expect(install()).toBe(true);
  expect(install()).toBe(false);
  expect(travel('bloom')).toBe(false);
  g.state.player.yaw = Math.PI;
  expect(travel('loom')).toBe(false);
  use(g, gate);
  expect(travel('loom')).toBe(true);
  expect(g.state.realm).toBe('loom');
  expect(g.state.inventory.wayfinder).toBeUndefined();
  expect(sea.connect(bob).state.quest.wayfinder).toBe(false);
  expect(State.decode(sea.checkpoint()).crew[0].data.quest.wayfinder).toBe(true);
});

test('two owned, distinct accessories affect play and stay in the pack while worn', () => {
  const sea = new Simulation(State.initial(933));
  const a = sea.connect(alice);
  const wear = (slot, item) => sea.action(a, { op: 'accessory', slot, item }).ok;
  expect(wear(0, 'pearlGuard')).toBe(false);
  a.give({ pearlGuard: 2, poppyLocket: 1, larkAnklet: 1, emberBrooch: 1, downPin: 1 });
  expect(wear(0, 'pearlGuard')).toBe(true);
  expect(wear(1, 'pearlGuard')).toBe(false);
  expect(wear(1, 'poppyLocket')).toBe(true);
  expect(a.creatureDamage(30)).toBe(27);
  a.step({}, .05);
  expect(a.state.player.health).toBeCloseTo(73.015, 4);
  expect(G.transferLimit(a.state.inventory, {}, 'pearlGuard', true, null, 4000, a.state.accessories)).toBe(1);
  const save = State.decode(sea.checkpoint());
  expect(save.crew[0].data.accessories).toEqual(['pearlGuard', 'poppyLocket']);
  save.crew[0].data.accessories[1] = 'pearlGuard';
  expect(() => State.validate(save)).toThrow();
  expect(wear(1, null)).toBe(true);
  expect(wear(0, 'larkAnklet')).toBe(true);
  expect(wear(1, 'emberBrooch')).toBe(true);
  const frost = D.islands.find(i => i.id === 'frost');
  Object.assign(a.state.player, { x: frost.x, z: frost.z, y: a.world.top(frost.x, frost.z) + .01, warmth: 80 });
  a.grounded = true;
  a.step({ jump: true }, .05);
  expect(a.velocity).toBeGreaterThan(7.5);
  expect(a.state.player.warmth).toBeGreaterThan(80);
  expect(wear(1, 'downPin')).toBe(true);
  Object.assign(a.state.player, { x: 100, y: 71.01, z: 0, health: 100 });
  a.world.set(100, 70, 0, D.ids.stone);
  a.velocity = -19;
  a.step({}, .05);
  expect(a.state.player.health).toBeCloseTo(97.01);
});

test('Skylark adds 1.5 blocks of clearance and opens a two-block ledge at the server tick rate', () => {
  const sea = new Simulation(State.initial(933)), g = sea.connect(alice), p = g.state.player;
  for (let z = -5; z <= 5; z++) {
    g.world.set(100, 60, z, D.ids.stone);
    if (z < 0) {
      g.world.set(100, 61, z, D.ids.stone);
      g.world.set(100, 62, z, D.ids.stone);
    }
  }
  function jump() {
    Object.assign(p, { x: 100.5, y: 61.01, z: 2.5, yaw: 0 });
    g.grounded = true;
    let peak = p.y;
    for (let i = 0; i < 26; i++) {
      g.step({ jump: i === 0, forward: true }, .05);
      peak = Math.max(peak, p.y);
    }
    expect(g.grounded).toBe(true);
    return peak;
  }
  g.give({ larkAnklet: 1 });
  const ordinary = jump();
  expect(p.z).toBeGreaterThan(0);
  expect(sea.action(g, { op: 'accessory', slot: 0, item: 'larkAnklet' }).ok).toBe(true);
  expect(jump() - ordinary).toBeCloseTo(1.5, 2);
  expect(p.z).toBeLessThan(0);
  expect(p.y).toBeGreaterThanOrEqual(63);
});

test('new action shapes reject foreign slots, mismatched equipment, destinations and supplied rewards', () => {
  for (const action of [
    { op: 'shortcut', realm: 'constructor' }, { op: 'shortcut', realm: 'home' },
    { op: 'accessory', slot: 2, item: null }, { op: 'accessory', slot: 0, item: 'nightwatch' },
    { op: 'accessory', slot: 0, item: 'stone' }, { op: 'equip', item: 'starCrown' },
    { op: 'claimLegend', item: 'firstLight' }, { op: 'installCompass', user: bob }, { op: 'use', day: 10 }
  ]) expect(validAction(action)).toBe(false);
  expect(validAction({ op: 'accessory', slot: 1, item: 'thornBand' })).toBe(true);
  expect(validAction({ op: 'shortcut', realm: 'deep' })).toBe(true);
});

test.each(['bloom', 'deep'])('%s has repeatable protected trials and six independent coffer claims for two sailors', realm => {
  const sea = new Simulation(State.initial(741092));
  const a = sea.connect(alice), b = sea.connect(bob);
  for (const g of [a, b]) sea.enterRealm(g, realm);
  const w = a.world;
  const treasures = w.wayCaches.filter(c => !c.gate);
  expect(treasures).toHaveLength(3);
  for (const c of treasures) {
    for (const g of [a, b]) {
      expect(use(g, c.chest).ok).toBe(true);
      expect(use(g, c.chest).ok).toBe(false);
    }
  }
  const copy = new W.World(w.seed, {}, undefined, realm);
  for (const site of [...w.exhibits, ...w.trials]) {
    expect(w.set(site.x, site.y, site.z, 0)).toBe(false);
    const chunk = [Math.floor(site.x / 16), Math.floor(site.z / 16)];
    expect(Buffer.copyBytesFrom(w.generate(...chunk)).equals(Buffer.copyBytesFrom(copy.generate(...chunk)))).toBe(true);
  }
  const save = State.initial(741092);
  save[realm].edits['0,0'] = [[512, 0]];
  expect(() => State.validate(save)).toThrow();
});

test('a walking launch reaches a higher petal and the waterline pads lift swimmers back up', () => {
  const sea = new Simulation(State.initial(5241)), g = sea.connect(alice);
  sea.enterRealm(g, 'bloom');
  const p = g.state.player;
  for (const pad of g.world.springs) {
    const garden = [...g.world.survey.gardens.values()].find(site =>
      Math.hypot(pad.x - site.x, pad.z - site.z) === (pad.y === D.C.sea ? 36 : 27));
    const dir = pad.y === D.C.sea ? -1 : 1;
    const dx = Math.sign(pad.x - garden.x) * dir, dz = Math.sign(pad.z - garden.z) * dir;
    if (dir === 1 && !g.world.springs.some(other =>
      other.x === pad.x + dx * 10 && other.z === pad.z + dz * 10 && other.y !== D.C.sea)) continue;
    Object.assign(p, { x: pad.x + .5, y: pad.y + 1.01, z: pad.z + .5, yaw: Math.atan2(-dx, -dz) });
    g.grounded = true;
    g.velocity = 0;
    for (let n = 0; n < 100; n++) {
      g.step({ jump: !n, forward: true }, .05);
      if (g.grounded) break;
    }
    expect(g.grounded).toBe(true);
    expect(g.world.get(p.x, p.y - .2, p.z)).toBe(D.ids.springPetal);
    expect(p.health).toBe(100);
    expect(p.y).toBeGreaterThan(D.C.sea + 5);
  }
});

test('a reef shock hits once on the beat and spares a jumper, cap walker and vault visitor', () => {
  const sea = new Simulation(State.initial(303)), g = sea.connect(alice);
  sea.enterRealm(g, 'deep');
  const p = g.state.player;
  const beat = (x, y, z, jump = false) => {
    g.state.time = 11.98;
    g.grounded = true;
    g.velocity = 0;
    Object.assign(p, { x: x + .5, y: y + 1.01, z: z + .5, health: 100 });
    g.step({ jump }, .05);
    g.step({}, .05);
    return p.health;
  };
  g.world.set(100, 72, 0, D.ids.stone);
  expect(beat(100, 72, 0)).toBeCloseTo(84.01);
  expect(beat(100, 72, 0, true)).toBe(100);
  expect(beat(0, 26, 0)).toBe(100);
  const [index, h] = [...g.world.survey.caps].find(([index, h]) => {
    const z = Math.round(index / 1024), x = index - z * 1024;
    return !g.world.isSacred(x, z) && g.world.get(x, h, z) === D.ids.veilCap;
  });
  const z = Math.round(index / 1024);
  expect(beat(index - z * 1024, h, z)).toBe(100);
});
