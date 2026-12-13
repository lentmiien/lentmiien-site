const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const G = require('../../../multiplayer/emberwake/js/game');
const Actors = require('../../../multiplayer/emberwake/js/actors');
const State = require('../../../services/emberwake/state');
const { Simulation } = require('../../../services/emberwake/simulation');

const seed = 74621, alice = 'a'.repeat(24), bob = 'b'.repeat(24);
function aim(g, x, y, z) {
  Object.assign(g.state.player, { x: x + .5, y: y + .01, z: z + 2.5, yaw: 0, pitch: 0, boat: null });
  g.state.player.pitch = Math.atan2(y + .5 - g.eye().y, 2);
}
function furnish(g, x, y, z, item) {
  expect(g.world.set(x, y, z, D.ids[item])).toBe(true);
  g.state.placed[W.key(x, y, z)] = D.ids[item];
}

test('camp level follows the owner offshore, saves boosted health, and drops when the owner rebuilds', () => {
  const sea = new Simulation(State.initial(seed));
  const a = sea.connect(alice), b = sea.connect(bob);
  const anchor = [100, 61, 0], k = W.key(...anchor);
  furnish(a, ...anchor, 'baseMarker');
  delete a.state.inventory.baseMarker;
  a.state.base = k;
  a.state.camp = { x: 100.5, y: 62, z: .5 };
  for (const [index, furnishing] of ['beacon', 'sculpture', 'jadeBath', 'gramophone', 'silkBed'].entries())
    furnish(a, 102 + index, 61, 3, furnishing);
  const comfort = a.luxury(), stats = a.campStats();
  expect(comfort.points).toBeGreaterThanOrEqual(40);
  expect(stats.level).toBe(1 + Math.floor(comfort.points / G.comfortStep));
  expect(a.creatureDamage(100)).toBe(100 - stats.resistance);
  expect(b.campStats().level).toBe(1);
  a.state.quest.restored = true;
  a.state.quest.finds = W.realms.caches.home.map(c => c.id);
  sea.enterRealm(a, 'reach');
  expect(a.luxury()).toEqual(comfort);
  expect(sea.joined(a).state.homeComfort).toEqual(comfort);
  expect(sea.frame(a, sea.takeDelta(), 0).self.homeComfort).toEqual(comfort);
  a.state.player.health = 100;
  a.state.inventory.berry = 1;
  expect(a.eat('berry')).toBe(true);
  expect(a.state.player.health).toBe(stats.maxHealth);
  const restored = new Simulation(State.decode(sea.checkpoint())).connect(alice);
  expect(restored.state.player.health).toBe(stats.maxHealth);
  expect(restored.campStats()).toEqual(stats);

  a.returnCamp();
  for (const x of [102, 103, 104]) {
    aim(a, x, 61, 3);
    expect(a.mine(5)).toBe(true);
  }
  expect(a.state.base).toBe(k);
  expect(a.campStats().level).toBeLessThan(stats.level);
  expect(a.state.player.health).toBe(a.campStats().maxHealth);
  aim(a, ...anchor);
  expect(a.target().id).toBe(D.ids.baseMarker);
  expect(a.mine(5)).toBe(true);
  expect(a.state.base).toBe(null);
  expect(a.state.player.health).toBe(100);
  expect(a.campStats()).toEqual({ level: 1, strength: 0, resistance: 0, maxHealth: 100 });
  const save = State.decode(sea.checkpoint());
  save.crew[0].data.player.health = stats.maxHealth;
  expect(() => State.encode(save)).toThrow();
});

test('20,000-item caravan vault enforces total and per-stack capacity and cannot move while stocked', () => {
  const sea = new Simulation(State.initial(seed)), a = sea.connect(alice);
  const xyz = [100, 61, 0], k = W.key(...xyz), storage = 'chest:' + k;
  furnish(a, ...xyz, 'vaultChest');
  aim(a, ...xyz);
  expect(sea.action(a, { op: 'use' }).chest).toBe(k);
  a.state.inventory = { baseMarker: 1, log: 12000, stone: 11999 };
  const move = (item, deposit) => sea.action(a, { op: 'transfer', item, count: 'all', deposit }).ok;
  expect(move('log', true)).toBe(true);
  expect(move('stone', true)).toBe(true);
  expect(move('stone', true)).toBe(false);
  expect(a.state.harvests[storage]).toEqual({ log: 12000, stone: 8000 });
  expect(a.mine(10)).toBe(false);
  const save = State.decode(sea.checkpoint());
  expect(save.harvests[storage]).toEqual({ log: 12000, stone: 8000 });
  save.harvests[storage].stone++;
  expect(() => State.encode(save)).toThrow();
  expect(move('log', false)).toBe(true);
  expect(move('stone', false)).toBe(true);
  a.state.inventory = { baseMarker: 1 };
  expect(a.mine(10)).toBe(true);
  expect(a.state.inventory.vaultChest).toBe(1);
  expect(a.state.harvests[storage]).toBeUndefined();
});

test.each(['glass', 'loom'])('%s resonance requires a timed second strike on the same voxel and recharges for the crew', realm => {
  const sea = new Simulation(State.initial(seed)), a = sea.connect(alice), b = sea.connect(bob);
  const site = G.resonanceSites[realm];
  for (const g of [a, b]) sea.enterRealm(g, realm);
  const cache = a.world.wayCaches.find(site => !site.mine);
  const floor = Math.max(D.C.sea + 2, a.world.surfaceHeight(cache.x, cache.z));
  const [x, y, z] = [cache.x + 4, floor + 1, cache.z + 3], k = W.key(x, y, z);
  const use = g => sea.action(g, { op: 'use' }).ok;
  for (const g of [a, b]) {
    aim(g, x, y, z);
    expect(g.target().id).toBe(D.ids[site.node]);
    expect(use(g)).toBe(false);
    g.state.inventory.soundingMallet = 1;
    g.state.hotbar[0] = 'soundingMallet';
    expect(use(g)).toBe(true);
  }
  expect(use(a)).toBe(false); // Early strike.
  expect(a.resonance).toBeNull();
  expect(use(a)).toBe(true);
  a.state.time = b.state.time = a.resonance.open + .1;
  a.state.inventory = { soundingMallet: 1, baseMarker: 1, log: 12000, stone: 11998 };
  expect(use(a)).toBe(false);
  expect(a.state.harvests[k]).toBeUndefined();
  delete a.state.inventory.stone;
  expect(use(a)).toBe(true);
  expect(a.state.inventory[site.reward]).toBe(3);
  expect(use(b)).toBe(false);
  expect(b.state.inventory[site.reward]).toBeUndefined();
  b.state.time += 91;
  expect(use(b)).toBe(true);
  b.state.time = b.resonance.open;
  expect(use(b)).toBe(true);
  expect(b.state.inventory[site.reward]).toBe(3);
  sea.time = b.state.time;
  a.returnCamp();
  b.returnCamp();
  expect(State.decode(sea.checkpoint())[realm].harvests[k]).toBeCloseTo(sea.time + 90);
});

test.each([['glass', 'saltglassGlaive'], ['loom', 'stormNeedle']])('%s guardian armor, incoming and outgoing attacks respect the personal arena ward', (realm, weapon) => {
  const sea = new Simulation(State.initial(seed)), a = sea.connect(alice), b = sea.connect(bob);
  const guardian = W.realms.regionsFor(realm).find(r => r.species.guardian);
  for (const g of [a, b]) {
    sea.enterRealm(g, realm);
    Object.assign(g.state.player, { x: guardian.x + .5, y: g.world.surfaceHeight(guardian.x, guardian.z) + 1, z: guardian.z + 3 });
  }
  sea.wildlife(.05);
  const actor = a.encounters.actors.find(c => c.species.guardian);
  expect(actor.alive).toBe(true);
  expect(actor.mark).toBeFalsy();
  a.state.quest.wards.push(realm);
  sea.wildlife(.05);
  expect(actor.mark).toBeTruthy();
  expect(Actors.castShapes(actor.cast)).toHaveLength(4);
  a.state.time = b.state.time = sea.time = actor.cast.impactAt;
  sea.wildlife(.05);
  expect(a.state.player.health).toBe(100 - guardian.species.damage);
  expect(b.state.player.health).toBe(100);

  for (const g of [a, b]) {
    g.state.player.pitch = Math.atan2(actor.y + 1.2 - g.eye().y, g.state.player.z - actor.z);
    g.state.hotbar[0] = 'sunspike';
    g.state.inventory.sunspike = 1;
    expect(g.encounters.target()).toBe(actor);
  }
  const record = a.state.expedition.creatures[actor.id], fullHealth = record.health;
  expect(b.encounters.hit()).toBe(true);
  expect(record.health).toBe(fullHealth);
  expect(a.encounters.hit()).toBe(true);
  const oldHit = fullHealth - record.health;
  expect(oldHit).toBeLessThanOrEqual(Math.ceil(D.items.sunspike.weapon * 2 / 3));
  a.encounters.nextSwing = 0;
  a.state.inventory[weapon] = 1;
  a.state.hotbar[0] = weapon;
  expect(a.encounters.hit()).toBe(true);
  const exposedHit = fullHealth - oldHit - record.health;
  expect(exposedHit).toBe(D.items[weapon].weapon * 2);
  expect(Math.ceil(fullHealth / oldHit)).toBeGreaterThan(Math.ceil(fullHealth / exposedHit) * 5);
  // Hold the encounter stationary after its first cast and finish with real swings
  // at normal cooldown, without granting any further double-damage openings.
  a.state.time = actor.exposedUntil + 2;
  const strikes = Math.ceil(record.health / D.items[weapon].weapon);
  for (let i = 0; i < strikes; i++) {
    expect(a.encounters.hit()).toBe(true);
    a.state.time += D.items[weapon].swing + .01;
  }
  expect(record.health).toBe(0);
  expect(a.state.expedition.guardianDefeated).toBe(true);
  expect(a.state.inventory[realm === 'glass' ? 'glassHeart' : 'stormHeart']).toBe(1);
});
