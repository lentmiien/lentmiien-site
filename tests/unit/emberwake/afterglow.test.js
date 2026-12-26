'use strict';

const D = require('../../../multiplayer/emberwake/js/data');
const G = require('../../../multiplayer/emberwake/js/game');
const W = require('../../../multiplayer/emberwake/js/world');
const State = require('../../../services/emberwake/state');
const { validAction } = require('../../../services/emberwake/protocol');
const { Simulation } = require('../../../services/emberwake/simulation');
const { face, use, craft, highwater, alice } = require('./lateVoyage');
const { beforeAfterglow } = require('./legacy');

function defeat(g, realm) {
  const { world, shared } = g.sea.realms[realm];
  const guardian = world.regions.find(r => r.species.guardian);
  shared.expedition.guardianDefeated = true;
  shared.expedition.creatures[guardian.id + ':0'] = { health: 0, recoveryAt: g.sea.now() + 86400000 };
}

function solstice() {
  const g = highwater(), q = g.state.quest;
  for (const [realm, route] of Object.entries(W.realms.solstice)) {
    q.frontierOpen.push(realm);
    q.wards.push(realm);
    q.finds.push(...W.realms.caches[route.origin].map(c => c.id), ...route.wardFinds);
    defeat(g, realm);
  }
  q.starBreaker = true;
  g.give({ starBreaker: 1 });
  return g;
}

test('a v9 sailor keeps Solstice progress and receives empty new charts and unclaimed offerings', () => {
  const g = solstice();
  g.sea.enterRealm(g, 'ash');
  const current = JSON.parse(g.sea.checkpoint());
  const old = beforeAfterglow(structuredClone(current));
  expect(State.decode(JSON.stringify(old))).toEqual(current);
  expect(() => State.validate({ ...old, spire: current.spire })).toThrow();
  old.crew[0].data.quest.godTide = true;
  expect(() => State.validate(old)).toThrow();
});

test('a crew victory alone cannot grant the Smoke key bit behind a personal ward', () => {
  const g = solstice();
  g.sea.enterRealm(g, 'ash');
  const { quest, inventory } = g.state;
  quest.starBreaker = false;
  delete inventory.starBreaker;
  const [bow, bit] = W.realms.afterglow.spire.keyFinds.map(id => g.world.wayCaches.find(c => c.id === id));
  expect(use(g, bow.chest, bow.dx)).toBe(true);
  quest.wards = quest.wards.filter(id => id !== 'ash');
  expect(use(g, bit.chest, bit.dx)).toBe(false);
  g.sea.enterRealm(g, 'home');
  const saved = JSON.parse(g.sea.checkpoint());
  saved.crew[0].data.quest.finds.push(bit.id);
  expect(() => State.validate(saved)).toThrow();
});

test('both doors, all ten finds, wards and mirrored offerings persist, but gallery gear stays sealed', () => {
  let g = solstice();
  const claim = () => g.sea.action(g, { op: 'claimLegend' }).ok;
  for (const [name, route] of Object.entries(W.realms.afterglow)) {
    g.sea.enterRealm(g, route.origin);
    expect(use(g, g.world.gates[1])).toBe(false);
    for (const id of route.keyFinds) {
      const c = g.world.wayCaches.find(c => c.id === id);
      expect(use(g, c.chest, c.dx)).toBe(true);
      expect(use(g, c.chest, c.dx)).toBe(false);
      expect(State.boundRelics.has(id)).toBe(true);
    }
    craft(g, route.key);
    g.inputMask = 128;
    expect(use(g, g.world.gates[1])).toBe(true);
    expect(g.state.realm).toBe(name);
    expect(g.inputMask).toBe(0);
    expect(g.state.inventory[route.key]).toBeUndefined();
    expect(G.campBonuses(540, g.state.quest).level).toBe(name === 'spire' ? 22 : 28);
    expect(use(g, g.world.dewWell)).toBe(true);
    expect(use(g, g.world.dewWell)).toBe(false);
    expect(use(g, g.world.wardLock)).toBe(false);
    for (const c of g.world.wayCaches.filter(c => !c.gate)) {
      expect(use(g, c.chest)).toBe(true);
      expect(use(g, c.chest)).toBe(false);
    }
    craft(g, route.writ);
    expect(use(g, g.world.wardLock)).toBe(true);
    expect(g.canBuild(0, -145)).toBe(false);
    for (const [i, item] of D.afterglowLegends.entries()) {
      face(g, g.world.exhibits[i]);
      expect(g.sea.action(g, { op: 'use' }).legend).toBe(item);
      expect(claim()).toBe(false);
      const assign = { op: 'assign', item, slot: 0 };
      expect(validAction(assign)).toBe(true);
      expect(g.sea.action(g, assign).ok).toBe(false);
    }
    g = new Simulation(State.decode(g.sea.checkpoint())).connect(alice);
    expect(g.state.realm).toBe(name);
    expect(g.wardOpen()).toBe(true);
    expect(use(g, g.world.gates[0])).toBe(true);
    expect(g.state.realm).toBe(route.origin);
    expect(use(g, g.world.gates[1])).toBe(true);
    expect(g.state.realm).toBe(name);
  }
  expect(G.campBonuses(539, g.state.quest).level).toBe(27);
  expect(G.campBonuses(600, g.state.quest)).toEqual({ level: 28, maxHealth: 181, strength: 81, resistance: 54 });
  g.sea.enterRealm(g, 'bloom');
  face(g, g.world.exhibits[2]);
  expect(claim()).toBe(false);
  face(g, g.world.exhibits[3]);
  expect(claim()).toBe(true);
  expect(g.state.inventory.inkDew).toBeUndefined();
  expect(g.equipArmor('sunMantle')).toBe(true);
  g.give({ spireDew: 2, inkDew: 2 });
  expect(claim()).toBe(false);
  face(g, g.world.exhibits[2]);
  expect(claim()).toBe(false);
  defeat(g, 'ink');
  expect(claim()).toBe(true);
  g.sea.enterRealm(g, 'deep');
  face(g, g.world.exhibits[4]);
  expect(claim()).toBe(false);
  defeat(g, 'spire');
  expect(claim()).toBe(true);
  expect(g.equipAccessory(0, 'eclipseRing')).toBe(true);
  g.state.player.health = 50;
  g.step({}, .05);
  expect(g.state.player.health).toBeCloseTo(50.02, 5);
  const saved = JSON.parse(g.sea.checkpoint());
  const restored = new Simulation(State.validate(saved)).connect(alice);
  expect(restored.state.inventory).toMatchObject({ sunMantle: 1, godTide: 1, eclipseRing: 1 });
  expect(restored.state.accessories[0]).toBe('eclipseRing');
  expect(restored.state.armor).toBe('sunMantle');
  for (const corrupt of [
    p => { p.inventory.godTide++; },
    p => { p.inventory.lastHorizon = 1; },
    p => { p.quest.finds = p.quest.finds.filter(id => id !== 'spireNest'); },
    p => { p.quest.frontierOpen.pop(); },
    p => { p.quest.wards.pop(); },
    p => { p.inventory.inkKey = 1; }
  ]) {
    const copy = structuredClone(saved);
    corrupt(copy.crew[0].data);
    expect(() => State.validate(copy)).toThrow();
  }
});
