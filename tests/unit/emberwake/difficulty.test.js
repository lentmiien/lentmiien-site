'use strict';
const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const { castShapes, insideCast } = require('../../../multiplayer/emberwake/js/actors');
const { validAction } = require('../../../services/emberwake/protocol');
const { Simulation } = require('../../../services/emberwake/simulation');
const State = require('../../../services/emberwake/state');
const { highwater, alice, face } = require('./lateVoyage');

const bob = 'b'.repeat(24);
const guardians = State.EXPEDITIONS.flatMap(realm => W.realms.habitatsFor(realm)
  .filter(h => h.species?.guardian).map(h => [realm, h]));
// A summoned opponent only belongs to the arena during an active fight.
for (const id of W.realms.areas) guardians.push(['arena', W.realms.opponent(id)]);
const shields = guardians.filter(([, h]) => h.species.timedShield);

function encounter(realm, site) {
  const sea = new Simulation(State.initial(74021));
  const normal = sea.connect(alice), easy = sea.connect(bob);
  easy.state.difficulty = 'easy';
  for (const g of [normal, easy]) {
    sea.enterRealm(g, realm);
    if (realm === 'arena') {
      g.state.quest.circuit.entry = 'cap';
      if (g === normal) {
        face(g, [0, 21, 36]);
        expect(sea.action(g, { op: 'summon', boss: site.id.slice(5), replace: null }).ok).toBe(true);
      }
    }
    if (realm === 'ruin') g.state.quest.circuit.clears = [...W.realms.areas];
    if (W.realms.areas.includes(realm)) g.state.quest.circuit.wins.push(realm);
    g.state.quest.wards.push(realm);
    g.state.quest.tuning[realm] = 3;
    g.state.inventory.godTide = 1;
    g.state.hotbar[0] = 'godTide';
    // A large test health pool lets us measure even the strongest strike.
    Object.assign(g.state.player, { x: site.x + .5, y: g.world.top(site.x, site.z) + .01,
      z: site.z + 3.5, yaw: 0, pitch: 0, health: 1500 });
  }
  function advance(t) {
    sea.time = normal.state.time = easy.state.time = t;
    sea.wildlife(.05);
  }
  advance(0);
  const boss = easy.encounters.actors.find(a => a.id === site.id + ':0');
  const record = easy.state.expedition.creatures[boss.id];
  const cast = g => sea.frame(g, sea.takeDelta(), 0).actors.find(a => a[0] === boss.id)[6];
  return { boss, record, normal, easy, advance, cast };
}

test.each(guardians)('%s resolves one missed cast separately for both difficulties', (realm, site) => {
  const { boss, normal, easy, advance, cast } = encounter(realm, site);
  const impact = boss.cast.impactAt, damage = site.species.damage;
  expect(cast(easy).impactAt).toBeCloseTo(impact + .5);
  expect(cast(normal).impactAt).toBe(impact);
  advance(impact);
  expect(normal.state.player.health).toBe(1500 - damage);
  expect(easy.state.player.health).toBe(1500);
  expect(cast(normal).landed).toBe(true);
  expect(cast(easy).landed).toBe(false);
  advance(impact + .5);
  advance(impact + .6);
  expect(normal.state.player.health).toBe(1500 - damage);
  expect(easy.state.player.health).toBe(1500 - damage / 2);
  expect(cast(easy).landed).toBe(true);
});

test.each(shields)('%s gives space and late entry, preserves ward checks and allows 15% of an exposed hit', (realm, site) => {
  const { boss, record, normal, easy, advance, cast } = encounter(realm, site);
  const hit = g => {
    g.encounters.nextSwing = 0;
    expect(g.encounters.target()).toBe(boss);
    const before = record.health;
    expect(g.encounters.hit()).toBe(true);
    return before - record.health;
  };
  const weapon = D.items.godTide.weapon;
  if (realm === 'arena') easy.state.quest.circuit.entry = '';
  if (W.realms.areas.includes(realm)) easy.state.quest.circuit.wins = [];
  easy.state.quest.wards = [];
  expect(hit(easy)).toBe(0);
  if (realm === 'arena') easy.state.quest.circuit.entry = 'cap';
  if (W.realms.areas.includes(realm)) easy.state.quest.circuit.wins.push(realm);
  easy.state.quest.wards.push(realm);
  expect(hit(normal)).toBe(0);
  const guarded = weapon * 2 * .15;
  const guardedHits = [Math.floor(guarded), Math.ceil(guarded)];
  expect(guardedHits).toContain(hit(easy));
  expect(hit(normal)).toBe(0);
  const impact = boss.cast.impactAt;
  const [zone] = castShapes(boss.cast);
  const [expanded] = castShapes(cast(easy));
  expect(expanded.radius).toBeCloseTo(zone.radius + .75);
  if (zone.inner) expect(expanded.inner).toBeCloseTo(zone.inner - .75);
  advance(impact);
  const p = easy.state.player;
  // Use the same outer margin for every counter. Step around any
  // fault on a ring and meet the personal orientation and jump checks.
  const diagonal = (zone.radius + .6) / Math.SQRT2;
  const action = boss.cast.action;
  function enter(field, avoidFaults = false) {
    Object.assign(p, { x: field.x + (avoidFaults ? diagonal : 0),
      z: field.z + (avoidFaults ? diagonal : field.radius + .6), y: field.y + (field.leap ? .5 : 0) });
    p.yaw = Math.atan2(p.x - boss.x, p.z - boss.z);
    if (action === 'side') p.yaw += Math.PI / 2;
    if (action === 'away') p.yaw += Math.PI;
  }
  enter(zone, castShapes(boss.cast).some(s => s.kind === 'fault'));
  expect(insideCast({ mark: boss.cast.aim, cast: boss.cast }, p)).toBe(true);
  if (action === 'relay') {
    expect(guardedHits).toContain(hit(easy));
    expect(boss.cast.primed).toBe(true);
    expect(insideCast({ mark: boss.cast.aim, cast: cast(easy) }, p)).toBe(true);
    enter(castShapes(boss.cast)[0]);
  }
  expect(insideCast({ mark: boss.cast.aim, cast: cast(easy) }, p)).toBe(false);
  advance(impact + .3);
  if (action === 'shoot' || ['kraken', 'lion'].includes(boss.cast.form)) {
    expect(guardedHits).toContain(hit(easy));
    expect(boss.cast.primed).toBe(true);
  }
  advance(impact + .5);
  expect(easy.state.player.health).toBe(1500);
  expect(boss.exposedUntil).toBeGreaterThan(easy.state.time);
  p.yaw = Math.atan2(p.x - boss.x, p.z - boss.z);
  expect(hit(normal)).toBe(weapon * 2);
  expect(hit(easy)).toBe(weapon * 2);
});

test('ordinary, roaming and guardian damage is halved after equipment and camp rounding', () => {
  const sea = new Simulation(State.initial(1));
  const normal = sea.connect(alice), easy = sea.connect(bob);
  easy.state.difficulty = 'easy';
  for (const g of [normal, easy]) {
    g.state.inventory.rivetedJack = 1;
    g.equipArmor('rivetedJack');
    g.luxury = () => ({ points: 75 });
  }
  for (const realm of ['home', ...State.EXPEDITIONS]) {
    for (const h of W.realms.habitatsFor(realm).filter(h => h.enemies)) {
      const amount = h.species?.damage || 2;
      expect(easy.creatureDamage(amount)).toBe(normal.creatureDamage(amount) / 2);
    }
  }
});

test.each(['food', 'warmth'])('low %s still updates the meters but cannot drain Easy Life', meter => {
  const sea = new Simulation(State.initial(123));
  for (const mode of ['normal', 'easy']) {
    const g = sea.connect(mode === 'normal' ? alice : bob);
    sea.enterRealm(g, 'frost');
    g.state.difficulty = mode;
    const p = g.state.player;
    p[meter] = 5;
    p.health = 80;
    g.step({}, .05);
    expect(p[meter]).toBeLessThan(5);
    if (mode === 'normal') expect(p.health).toBeLessThan(80);
    else expect(p.health).toBeCloseTo(80.01);
  }
});

function knockedOut() {
  const g = highwater(), sea = g.sea;
  const clock = { now: 100000 };
  sea.now = () => clock.now;
  sea.enterRealm(g, 'reach');
  g.state.difficulty = 'easy';
  g.give({ berry: 1 });
  g.creatureDamage(500);
  sea.tick(.05, clock.now);
  return { g, sea, clock };
}

test('the same five seconds survive a second hit, a save and reconnect. Only food rescues the player', () => {
  const { g, sea, clock } = knockedOut();
  expect(g.state.reviveUntil).toBe(105000);
  expect(sea.action(g, { op: 'home' }).ok).toBe(false);
  clock.now += 2000;
  g.creatureDamage(1000);
  sea.tick(.05, clock.now);
  expect(g.state.player.health).toBe(0);
  expect(sea.frame(g, sea.takeDelta(), 0).rescueMs).toBe(3000);
  sea.disconnect(alice);
  const loaded = new Simulation(State.decode(sea.checkpoint(), clock.now), sea.now);
  clock.now = 104999;
  const sailor = loaded.connect(alice);
  expect(sailor.state.realm).toBe('reach');
  expect(sailor.state.reviveUntil).toBe(105000);
  expect(loaded.action(sailor, { op: 'eat' }).ok).toBe(true);
  expect(sailor.state.inventory.berry).toBeUndefined();
  expect(sailor.state.player.health).toBe(15);
  expect(sailor.state.reviveUntil).toBe(0);
  clock.now++;
  loaded.tick(.05, clock.now);
  expect(sailor.state.realm).toBe('reach');
});

test('food at the deadline is too late, while normal deaths and boundary losses are immediate', () => {
  const { g, sea, clock } = knockedOut();
  clock.now += 5000;
  expect(sea.action(g, { op: 'eat' }).ok).toBe(false);
  sea.tick(.05, clock.now);
  expect(g.state.realm).toBe('home');
  expect(g.state.inventory.berry).toBe(1);
  expect(g.state.reviveUntil).toBe(0);
  sea.enterRealm(g, 'reach');
  g.state.status = 'disaster';
  g.state.disaster = 5.99;
  sea.tick(.05, clock.now);
  expect(g.state.realm).toBe('home');
  sea.enterRealm(g, 'reach');
  g.state.difficulty = 'normal';
  g.creatureDamage(500);
  sea.tick(.05, clock.now);
  expect(g.state.realm).toBe('home');
});

test('v10 defaults to Normal, invalid modes and timers fail, and no socket action or peer can set or read them', () => {
  const sea = new Simulation(State.initial(123));
  const g = sea.connect(alice);
  const old = JSON.parse(sea.checkpoint());
  require('./legacy').beforeUnderstory(old);
  old.version = 10;
  delete old.crew[0].data.difficulty;
  delete old.crew[0].data.reviveUntil;
  const migrated = State.decode(JSON.stringify(old));
  const data = migrated.crew[0].data;
  expect(data).toMatchObject({ difficulty: 'normal', reviveUntil: 0 });
  data.difficulty = 'hard';
  expect(() => State.encode(migrated)).toThrow();
  data.difficulty = 'easy';
  data.reviveUntil = 5000;
  expect(() => State.encode(migrated)).toThrow();
  expect(validAction({ op: 'difficulty', difficulty: 'easy' })).toBe(false);
  expect(validAction({ op: 'settings', sensitivity: 1, sound: false, view: 3, difficulty: 'easy' })).toBe(false);
  sea.connect(bob).state.difficulty = 'easy';
  const frame = sea.frame(g, sea.takeDelta(), 0);
  expect(frame.self.difficulty).toBe('normal');
  expect(frame.peers[0]).not.toHaveProperty('difficulty');
  expect(frame.peers[0]).not.toHaveProperty('rescueMs');
});

test('a new timed guardian inherits shield damage and party isolation without a form-specific hit rule', () => {
  const { boss, record, normal, easy } = encounter(...shields[0]);
  boss.species = { ...boss.species, form: 'future', timedShield: true };
  boss.mark = boss.cast = null;
  const initial = record.health;
  expect(normal.encounters.hit()).toBe(true);
  expect(record.health).toBe(initial);
  // Godtide's 256 exposed damage becomes 38.4, with the usual fractional roll.
  const roll = jest.spyOn(Math, 'random').mockReturnValueOnce(.41).mockReturnValueOnce(.39);
  try {
    expect(easy.encounters.hit()).toBe(true);
    expect(record.health).toBe(initial - 38);
    easy.encounters.nextSwing = 0;
    expect(easy.encounters.hit()).toBe(true);
    expect(record.health).toBe(initial - 38 - 39);
  } finally {
    roll.mockRestore();
  }
  expect(boss.exposedUntil).toBe(0);
  expect(record.recoveryAt).toBeGreaterThan(0);
});

test('a lethal environmental hazard allows rescue by right-clicking food. Non-food cannot be placed', () => {
  const { g, sea, clock } = knockedOut();
  expect(sea.action(g, { op: 'eat' }).ok).toBe(true);
  jest.spyOn(g.world, 'hazardAt').mockReturnValueOnce({ damage: 5000 });
  clock.now += 60;
  sea.tick(.05, clock.now);
  expect(g.state.player.health).toBe(0);
  expect(g.state.reviveUntil).toBe(clock.now + 5000);
  expect(sea.action(g, { op: 'place' }).ok).toBe(false);
  expect(sea.action(g, { op: 'eat' }).ok).toBe(false);
  g.give({ starcake: 1 });
  g.state.hotbar[0] = 'starcake';
  expect(sea.action(g, { op: 'place' }).ok).toBe(true);
  expect(g.state.player.health).toBe(60);
  expect(g.state.reviveUntil).toBe(0);
  expect(g.state.inventory.starcake).toBeUndefined();
});
