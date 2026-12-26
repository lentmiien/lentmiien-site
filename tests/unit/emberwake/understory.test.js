'use strict';
const D = require('../../../multiplayer/emberwake/js/data');
const G = require('../../../multiplayer/emberwake/js/game');
const W = require('../../../multiplayer/emberwake/js/world');
const State = require('../../../services/emberwake/state');
const { archive, readArchive } = require('../../../services/emberwake/backup');
const { Simulation } = require('../../../services/emberwake/simulation');
const { beforeUnderstory } = require('./legacy');
const { alice, highwater, use, face, craft } = require('./lateVoyage');

function defeat(g, realm) {
  const { world, shared } = g.sea.realms[realm];
  shared.expedition.guardianDefeated = true;
  shared.expedition.creatures[world.regions.at(-1).id + ':0'] = { health: 0, recoveryAt: g.sea.now() + 86400000 };
}

function afterglow() {
  const g = highwater(), q = g.state.quest;
  for (const route of [W.realms.solstice, W.realms.afterglow]) {
    for (const [realm, { origin, keyFinds, wardFinds }] of Object.entries(route)) {
      q.frontierOpen.push(realm);
      q.wards.push(realm);
      q.finds.push(...keyFinds, ...wardFinds);
      q.finds.push(...W.realms.caches[origin].filter(c => !c.gate && !q.finds.includes(c.id)).map(c => c.id));
      defeat(g, realm);
    }
  }
  q.finds.push('spireNest', 'spireLoft', 'inkMirror', 'inkWhale');
  for (const id of ['starBreaker', 'sunMantle', 'godTide', 'eclipseRing']) {
    g.give({ [id]: 1 });
    q[id] = true;
  }
  return g;
}

test('v11 keeps existing Eclipse, difficulty and camp credits without requiring the four new parts', () => {
  const g = afterglow();
  g.state.homestead.credit.fisher = 87;
  g.state.difficulty = 'easy';
  const raw = g.sea.checkpoint(), old = beforeUnderstory(JSON.parse(raw));
  expect(State.decode(JSON.stringify(old))).toEqual(JSON.parse(raw));
  expect(readArchive(archive(raw), Date.now())).toBe(raw);
  expect(() => readArchive(archive(JSON.stringify(old)), Date.now())).toThrow();
  old.crew[0].data.quest.nightwatch = true;
  expect(() => State.validate(old)).toThrow();
});

test('both key routes, personal wards, optional finds, victories and seven independent mirrored claims', () => {
  let g = afterglow();
  for (const [realm, route] of Object.entries(W.realms.understory)) {
    g.sea.enterRealm(g, route.origin);
    expect(use(g, g.world.gates[1])).toBe(false);
    const [bow, bit] = route.keyFinds.map(id => g.world.wayCaches.find(c => c.id === id));
    expect(use(g, bit.chest, bit.dx)).toBe(false);
    expect(use(g, bow.chest, bow.dx)).toBe(true);
    g.state.quest.wards = g.state.quest.wards.filter(id => id !== route.origin);
    expect(use(g, bit.chest, bit.dx)).toBe(false);
    g.state.quest.wards.push(route.origin);
    g.state.expedition.guardianDefeated = false;
    expect(use(g, bit.chest, bit.dx)).toBe(false);
    defeat(g, route.origin);
    expect(use(g, bit.chest, bit.dx)).toBe(true);
    expect(use(g, bit.chest, bit.dx)).toBe(false);
    craft(g, route.key);
    g.inputMask = 128;
    expect(use(g, g.world.gates[1])).toBe(true);
    expect(g.inputMask).toBe(0);
    expect(g.state.realm).toBe(realm);
    expect(g.state.inventory[route.key]).toBeUndefined();
    expect(G.campBonuses(660, g.state.quest).level).toBe(realm === 'cap' ? 28 : 34);
    expect(use(g, g.world.dewWell)).toBe(true);
    expect(use(g, g.world.wardLock)).toBe(false);
    for (const c of g.world.wayCaches) {
      expect(use(g, c.chest)).toBe(true);
      expect(use(g, c.chest)).toBe(false);
    }
    expect(g.state.inventory[realm + 'Dew']).toBe(7);
    craft(g, route.writ);
    expect(use(g, g.world.wardLock)).toBe(true);
    expect(use(g, g.world.gates[1])).toBe(false);
    g = new Simulation(State.decode(g.sea.checkpoint())).connect(alice);
    expect(g.state.realm).toBe(realm);
    expect(use(g, g.world.gates[0])).toBe(true);
    expect(g.state.realm).toBe(route.origin);
    face(g, g.world.exhibits[0]);
    expect(g.claimLegend()).toBe(false);
    defeat(g, realm);
  }
  expect(G.campBonuses(660, g.state.quest)).toEqual({ level: 34, maxHealth: 199, strength: 99, resistance: 66 });
  const q = g.state.quest, missing = q.finds.pop();
  for (const id of D.afterglowLegends) expect(G.legendTasks(q, ['cap', 'bone'], id).every(t => t[0])).toBe(false);
  q.finds.push(missing);
  for (const [i, item] of D.afterglowLegends.entries()) {
    const before = g.state.inventory.capDew;
    delete g.state.inventory.capDew;
    face(g, g.world.exhibits[i]);
    expect(g.claimLegend()).toBe(false);
    expect(g.state.inventory.boneDew).toBe(before);
    g.give({ capDew: before });
    expect(g.claimLegend()).toBe(true);
    expect(g.state.inventory[item]).toBe(1);
    g.sea.enterRealm(g, g.state.realm === 'ink' ? 'spire' : 'ink');
    face(g, g.world.exhibits[i]);
    expect(g.claimLegend()).toBe(false);
    expect(State.boundRelics.has(item)).toBe(true);
  }
  expect(g.equipArmor('nightwatch')).toBe(true);
  expect(g.equipAccessory(0, 'tideKnot')).toBe(true);
  expect(g.equipAccessory(1, 'moonMoth')).toBe(true);
  const saved = State.decode(g.sea.checkpoint());
  const p = saved.crew[0].data;
  expect(p.accessories).toEqual(['tideKnot', 'moonMoth']);
  expect(p.inventory.capDew).toBeUndefined();
  p.homestead.credit.prospector = .25;
  expect(() => State.validate(saved)).not.toThrow();
  for (const tamper of [
    p => { p.homestead.credit.prospector = .3; },
    p => { p.homestead.credit.gatherer = .25; },
    p => p.inventory.lastHorizon++,
    p => { p.quest.starCrown = false; },
    p => { p.quest.finds = p.quest.finds.filter(k => k !== 'boneEye'); },
    p => { p.quest.wards = p.quest.wards.filter(k => k !== 'cap'); }
  ]) {
    const copy = structuredClone(saved);
    tamper(copy.crew[0].data);
    expect(() => State.validate(copy)).toThrow();
  }
});

test('accessory effects require owned equipment and respect simulation steps', () => {
  const g = new G.Game(), s = g.state, p = s.player;
  g.paused = false;
  Object.assign(s.inventory, Object.fromEntries(D.afterglowLegends.map(k => [k, 1])));
  expect(g.equipAccessory(0, 'deepCompass')).toBe(true);
  expect(g.miningSpeed(D.items.stone, D.items.solsticePick)).toBeCloseTo(4.8);
  expect(g.equipAccessory(1, 'moonMoth')).toBe(true);
  p.health = 50;
  p.food = 70;
  g.step({}, .05);
  expect(p.health).toBeCloseTo(50.03, 6);
  expect(70 - p.food).toBeCloseTo(.013 * .025, 6);
  g.equipAccessory(1, 'tideKnot');
  expect(g.creatureDamage(10)).toBe(8);
  function jump() {
    Object.assign(p, { x: 50, y: 60, z: 50 });
    g.grounded = true;
    let top = 60;
    for (let i = 0; i < 18; i++) {
      g.step({ jump: i === 0 }, .05);
      top = Math.max(top, p.y);
    }
    return top;
  }
  const ordinary = jump();
  g.equipAccessory(0, 'windGreaves');
  expect(jump() - ordinary).toBeCloseTo(2, 2);
});

test('the Knot boosts swimming and the Spurs stack with the anklet and reduce fall damage', () => {
  const g = new G.Game(), p = g.state.player;
  g.paused = false;
  expect(g.give({ tideKnot: 1, windGreaves: 1, larkAnklet: 1 })).toBe(true);
  Object.assign(p, { x: 0, y: D.C.sea - .5, z: 1300, yaw: 0 });
  expect(g.world.waterAt(p.x, p.y, p.z)).toBe(true);
  g.step({ forward: true }, .05);
  const before = p.z;
  expect(g.equipAccessory(0, 'tideKnot')).toBe(true);
  g.step({ forward: true }, .05);
  expect(before - p.z).toBeCloseTo((1300 - before) * 1.5);
  expect(g.equipAccessory(0, 'windGreaves')).toBe(true);
  expect(g.equipAccessory(1, 'larkAnklet')).toBe(true);
  Object.assign(p, { x: 100.5, y: 61.01, z: .5 });
  g.world.set(100, 60, 0, D.ids.stone);
  g.velocity = -19;
  g.step({}, .05);
  expect(p.health).toBeCloseTo(98.81);
  expect(g.grounded).toBe(true);
  let peak = p.y;
  for (let t = 0; t < 25; t++) {
    g.step({ jump: !t }, .05);
    peak = Math.max(peak, p.y);
  }
  expect(peak - 61.01).toBeCloseTo(4.725);
});

test('offline prospecting begins exactly at the new cap even on immediate save and logout', () => {
  const H = require('../../../multiplayer/emberwake/js/homestead');
  const g = afterglow(), sea = g.sea;
  let now = Date.now();
  sea.now = () => now;
  for (let x = 95; x <= 105; x++) for (let z = -5; z <= 5; z++) sea.world.set(x, 60, z, D.ids.sand);
  const decorations = D.blocks.filter(b => b.quality && D.recipes.some(r => r.out === b.key));
  for (let i = 0; g.luxury().points < 660; i++) {
    const pos = [108 + i % 10, 61, Math.floor(i / 10)];
    const id = decorations[i].id;
    expect(sea.world.set(...pos, id)).toBe(true);
    sea.shared.placed[W.key(...pos)] = id;
  }
  for (const { origin, keyFinds, key } of Object.values(W.realms.understory)) {
    sea.enterRealm(g, origin);
    for (const id of keyFinds) {
      const c = g.world.wayCaches.find(c => c.id === id);
      expect(use(g, c.chest, c.dx)).toBe(true);
    }
    craft(g, key);
    now += 8 * H.hour;
    expect(use(g, g.world.gates[1])).toBe(true);
  }
  sea.disconnect(alice);
  const restored = new Simulation(State.decode(sea.checkpoint()), () => now);
  now += 4 * H.hour - 1;
  const sailor = restored.connect(alice);
  const status = () => restored.camps.status(sailor);
  expect(status().stock.prospector.count).toBe(0);
  const person = status().people.find(p => p.role === 'prospector');
  restored.camps.settle(sailor);
  now++;
  expect(status().stock.prospector.count).toBe(1);
  restored.enterRealm(sailor, 'home');
  Object.assign(sailor.state.player, { x: person.x + .5, y: person.y + .01, z: person.z + 1.8, yaw: 0, pitch: -.14 });
  expect(restored.action(sailor, { op: 'use' }).ok).toBe(true);
  expect(status().stock.prospector.count).toBe(0);
  expect(State.decode(restored.checkpoint()).crew[0].data.homestead.credit.prospector).toBe(0);
});

test.each(['cap', 'bone'])('%s requires a personal first crossing and keeps crafted portals local on rejoin', realm => {
  const g = afterglow(), sea = g.sea, other = sea.connect('b'.repeat(24));
  const { origin, keyFinds, key } = W.realms.understory[realm];
  g.give({ wayfinder: 1 });
  face(g, g.world.gates[0]);
  expect(sea.action(g, { op: 'installCompass' }).ok).toBe(true);
  const shortcut = () => sea.action(g, { op: 'shortcut', realm }).ok;
  expect(shortcut()).toBe(false);
  sea.enterRealm(g, origin);
  for (const id of keyFinds) {
    const c = g.world.wayCaches.find(c => c.id === id);
    expect(use(g, c.chest, c.dx)).toBe(true);
  }
  craft(g, key);
  expect(use(g, g.world.gates[1])).toBe(true);
  sea.enterRealm(g, 'home');
  face(g, g.world.gates[0]);
  expect(shortcut()).toBe(true);
  const local = W.realms.portalKeys[realm], foreign = W.realms.portalKeys[origin];
  g.give({ [local]: 2, [foreign]: 1 });
  function place(item, x) {
    g.state.hotbar[0] = item;
    Object.assign(g.state.player, { x: x + .5, y: 70.01, z: 41.8, yaw: 0, pitch: Math.atan2(-1.63, 1.3) });
    expect(g.target().prev).toEqual([x, 70, 40]);
    return sea.action(g, { op: 'place' }).ok;
  }
  for (let x = 38; x <= 47; x++) for (let z = 38; z <= 43; z++) g.world.set(x, 69, z, D.ids.plank);
  expect(place(foreign, 40)).toBe(false);
  expect(place(local, 40)).toBe(true);
  expect(place(local, 44)).toBe(true);
  Object.assign(g.state.player, { x: 40.5, y: 70.18, z: 40.5 });
  expect(sea.action(g, { op: 'travel', exit: '44,70,40' }).ok).toBe(true);
  const delta = sea.takeDelta(), edit = [44, 70, 40, D.ids[local], D.ids[local]];
  expect(sea.frame(g, delta, 0).delta.blocks).toContainEqual(edit);
  expect(sea.frame(other, delta, 0).delta.blocks).not.toContainEqual(edit);
  const again = new Simulation(State.decode(sea.checkpoint())).connect(alice);
  expect(again.state.realm).toBe(realm);
  expect(again.standingPortal()).toBe('44,70,40');
  expect(G.destinations(again.state.quest)).toContain(realm);
  expect(G.destinations(other.state.quest)).not.toContain(realm);
});
