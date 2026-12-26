const D = require('../../../multiplayer/emberwake/js/data');
const G = require('../../../multiplayer/emberwake/js/game');
const W = require('../../../multiplayer/emberwake/js/world');
const { insideCast } = require('../../../multiplayer/emberwake/js/actors');
const State = require('../../../services/emberwake/state');
const { Simulation } = require('../../../services/emberwake/simulation');
const { face, use, craft, highwater, alice } = require('./lateVoyage');

test('personal treasure keys, arena wards, crew victories, returns and the second legend survive checkpoints', () => {
  let g = highwater();
  const offer = () => g.sea.action(g, { op: 'claimLegend' }).ok;
  for (const [realm, route] of Object.entries(W.realms.solstice)) {
    g.sea.enterRealm(g, route.origin);
    expect(use(g, g.world.gates[1])).toBe(false);
    const caches = g.world.wayCaches;
    for (const [i, id] of route.keyFinds.entries()) {
      const c = caches.find(c => c.id === id);
      expect(use(g, c.chest, c.dx)).toBe(false);
      expect(use(g, caches[i].chest)).toBe(true);
      expect(use(g, c.chest, c.dx)).toBe(true);
      expect(use(g, c.chest, c.dx)).toBe(false);
      expect(g.transfer(null, id, 1, true)).toBe(false);
    }
    craft(g, route.key);
    expect(use(g, g.world.gates[1])).toBe(true);
    expect(g.state.realm).toBe(realm);
    expect(g.state.inventory[route.key]).toBeUndefined();
    expect(g.state.quest.frontierOpen).toContain(realm);
    expect(G.levelCap(g.state.quest)).toBe(realm === 'ash' ? 19 : 22);
    g = new Simulation(State.decode(g.sea.checkpoint())).connect(alice);
    expect(use(g, g.world.gates[0])).toBe(true);
    expect(g.state.realm).toBe(route.origin);
    expect(use(g, g.world.gates[1])).toBe(true);
    expect(g.lockedGateAt(0, -145)).toBe(true);
    expect(use(g, g.world.wardLock)).toBe(false);
    for (const c of g.world.wayCaches.filter(c => !c.gate)) {
      expect(use(g, c.chest)).toBe(true);
      expect(use(g, c.chest)).toBe(false);
    }
    craft(g, route.writ);
    expect(use(g, g.world.wardLock)).toBe(true);
    expect(g.lockedGateAt(0, -145)).toBeFalsy();
    expect(g.lockedGateAt(0, -163)).toBeTruthy();
    Object.assign(g.state.player, { x: .5, y: 27.01, z: -135.5, yaw: 0, pitch: 0 });
    g.state.hotbar[0] = 'firstLight';
    g.sea.wildlife(.05);
    const boss = g.encounters.target();
    expect(boss.species.guardian).toBe(true);
    const player = g.state.player;
    expect(insideCast(boss, player)).toBe(true);
    expect(insideCast(boss, { ...player, y: player.y + 1 })).toBe(realm === 'frost');
    boss.cast.double = true;
    expect(insideCast(boss, player)).toBe(realm === 'ash');
    const record = g.state.expedition.creatures[boss.id];
    record.health = 1;
    expect(g.mine(.05)).toBe(true);
    expect(g.isSanctuary(0, -163)).toBe(true);
    expect(use(g, g.world.gates[1])).toBe(false);
    expect(use(g, g.world.gates[0])).toBe(true);
    face(g, g.world.exhibits[1]);
    expect(offer()).toBe(false);
  }
  g.give(G.offerings.starBreaker.cost);
  expect(offer()).toBe(true);
  expect(g.state.inventory.ashDew).toBeUndefined();
  expect(g.state.inventory.starBreaker).toBe(1);
  g.sea.enterRealm(g, 'bloom');
  face(g, g.world.exhibits[1]);
  expect(offer()).toBe(false);
  const saved = JSON.parse(g.sea.checkpoint());
  expect(new Simulation(State.validate(saved)).connect(alice).state.quest.starBreaker).toBe(true);
  for (const invalidate of [
    p => p.quest.wards.pop(),
    p => p.quest.frontierOpen.pop(),
    p => p.quest.finds.splice(p.quest.finds.indexOf('ashBit'), 1),
    p => { p.inventory.starBreaker = 2; },
    p => { p.inventory.frostKey = 1; }
  ]) {
    const bad = structuredClone(saved);
    invalidate(bad.crew[0].data);
    expect(() => State.validate(bad)).toThrow();
  }
});

test.each(['ash', 'frost'])('%s stairways, landing and ore survive chunk seams and seed changes', realm => {
  for (const seed of [1, 754321, 9001]) {
    const world = new W.World(seed, {}, undefined, realm);
    const arrival = world.gateArrival();
    expect(world.solid(arrival.x, arrival.y, arrival.z)).toBe(false);
    expect(world.solid(arrival.x, arrival.y + 1, arrival.z)).toBe(false);
    expect(world.wayCaches).toHaveLength(7);
    expect(world.get(...world.wardLock)).toBe(D.ids.wardLock);
    for (const { chest, x, z } of world.wayCaches.filter(c => !c.gate)) {
      expect(world.get(...chest)).toBe(D.ids.wayCoffer);
      const ground = world.surfaceHeight(x, z);
      expect(world.get(x + 4, ground, z + 4)).toBe(realm === 'ash' ? D.ids.magmaOre : D.ids.starOre);
      const height = chest[1] - 1 - ground;
      for (let w = 8; w > -3; w--) {
        const floor = ground + Math.sign(height) * Math.min(Math.abs(height), 8 - w);
        expect(world.solid(x, floor, z + w)).toBe(true);
        for (const step of [1, 2]) expect(world.solid(x, floor + step, z + w)).toBe(false);
      }
    }
    const chart = world.mapColumn(260, 210);
    world.set(260, 54, 210, D.ids.redPumice);
    expect(world.mapColumn(260, 210).h).toBe(54);
    world.set(260, 54, 210, 0);
    expect(world.mapColumn(260, 210).h).toBe(chart.h);
  }
});

test.each(['ash', 'frost'])('%s cache claims are atomic and a locked ward blocks another sailor’s portal', realm => {
  const sea = new Simulation(State.initial(234));
  const a = sea.connect(alice), b = sea.connect('b'.repeat(24));
  sea.enterRealm(a, realm);
  sea.enterRealm(b, realm);
  const cache = a.world.wayCaches[0];
  expect(a.give({ stone: 12000, log: 11999 })).toBe(true);
  expect(use(a, cache.chest)).toBe(false);
  expect(a.state.quest.finds).not.toContain(cache.id);
  expect(use(b, cache.chest)).toBe(true);
  expect(a.give({ log: -1 })).toBe(true);
  expect(use(a, cache.chest)).toBe(true);
  for (const g of [a, b]) expect(g.state.inventory[cache.id]).toBe(1);
  const start = '0,60,-94', end = '0,60,-140';
  for (const k of [start, end]) {
    expect(a.world.set(...W.decodeKey(k), a.portalBlock)).toBe(true);
    a.state.placed[k] = a.portalBlock;
  }
  b.state.quest.wards.push(realm);
  for (const g of [a, b]) {
    Object.assign(g.state.player, { x: .5, y: 60.18, z: -93.5 });
    expect(g.travelPortal(end)).toBe(g === b);
  }
  expect(a.state.player.z).toBe(-93.5);
  expect(b.state.player.z).toBe(-139.5);
});

test('Solstice recipes resolve, the second gallery stays bound and Winter cold responds to food', () => {
  const pack = require('../../../multiplayer/emberwake/js/solstice-catalog');
  for (const [id, count, cost, station] of pack.recipes) {
    const g = new G.Game();
    g.state.inventory = { ...cost };
    expect(g.craft(id)).toBe(false);
    for (const ingredient of Object.keys(cost)) expect(D.items[ingredient]).toBeDefined();
    const { x, y, z } = g.state.player;
    g.state.placed[W.key(Math.floor(x), Math.floor(y), Math.floor(z))] = D.ids[station];
    g.nearbyStations = null;
    expect(g.craft(id)).toBe(true);
    expect(g.state.inventory).toEqual({ [id]: count });
  }
  for (const id of D.afterglowLegends) expect(State.boundRelics.has(id)).toBe(true);
  const sea = new Simulation(State.initial(17)), g = sea.connect(alice);
  sea.enterRealm(g, 'frost');
  const p = g.state.player;
  p.warmth = 75;
  g.step({}, .05);
  expect(p.warmth).toBeLessThan(75);
  g.give({ smeltFritters: 1 });
  expect(g.eat('smeltFritters')).toBe(true);
  expect(g.state.buff).toBe(320);
  g.step({}, .05);
  expect(p.warmth).toBeGreaterThan(75);
});
