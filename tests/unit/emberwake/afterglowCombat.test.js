'use strict';

const { castShapes, insideCast, tacticalHint } = require('../../../multiplayer/emberwake/js/actors');
const State = require('../../../services/emberwake/state');
const { Simulation } = require('../../../services/emberwake/simulation');

const now = Date.UTC(2026, 11, 23);
const day = 86400000;
const charts = ['spire', 'ink'];

function court(realm, distance = 10) {
  const sea = new Simulation(State.initial(74021), () => now);
  const g = sea.connect('a'.repeat(24));
  sea.enterRealm(g, realm);
  const s = g.state, p = s.player;
  const site = g.world.regions.find(h => h.species.guardian);
  // Stage max-level gear, personal access and comfort. Combat itself uses
  // the shared habitat, real simulation clock, weapon ray and armor formulas.
  g.luxury = () => ({ points: 600 });
  Object.assign(s.quest, { highwaterOpen: ['bloom', 'deep'], tuning: { bloom: 3, deep: 3 },
    frontierOpen: ['glass', 'loom', 'ash', 'frost', 'spire', 'ink'], wards: [realm] });
  Object.assign(s.inventory, { sunMantle: 1, godTide: 1, eclipseRing: 1, pearlGuard: 1, thornBand: 1 });
  g.equipArmor('sunMantle');
  g.equipAccessory(0, 'eclipseRing');
  g.equipAccessory(1, 'pearlGuard');
  s.hotbar[0] = 'godTide';
  Object.assign(p, { x: site.x + .5, y: g.world.surfaceHeight(site.x, site.z) + 1.01,
    z: site.z + .5 + distance, yaw: 0, pitch: 0, health: g.campStats().maxHealth });
  const advance = t => {
    sea.time = t;
    for (const v of sea.online.values()) v.state.time = t;
    sea.wildlife(.05);
  };
  advance(0);
  const boss = g.encounters.actors.find(a => a.species.guardian);
  return { sea, g, p, boss, record: s.expedition.creatures[boss.id], advance };
}

test.each(charts)('%s cannot be rushed even with the best defense, Godtide and a level 28 camp', realm => {
  const { g, p, boss, record, advance } = court(realm, 3);
  expect(g.campStats().level).toBe(28);
  expect(p.health).toBe(181);
  for (let n = 0; n < 5; n++) {
    expect(g.encounters.target()).toBe(boss);
    expect(g.mine(.05)).toBe(true);
    expect(insideCast(boss, p)).toBe(true);
    advance(boss.cast.impactAt);
    expect(boss.exposedUntil).toBeLessThanOrEqual(g.state.time);
    expect(g.mine(.05)).toBe(true);
    expect(record).toEqual({ health: boss.species.health, recoveryAt: 0 });
    advance(boss.nextCast + .01);
  }
  expect(p.health).toBe(0);
});

test.each(charts)('%s can be won solo from full health by moving, aiming and firing between casts', realm => {
  const { sea, p, g, boss, record } = court(realm, 24);
  g.equipAccessory(1, 'thornBand');
  const casts = new Set();
  const sprint = 1 | 32, attack = 128;
  let firstWound, fierce = false;
  for (let i = 1; i <= 1500 && boss.alive; i++) {
    let target = boss, keys = 0;
    if (boss.mark) {
      casts.add(boss.cast);
      const [zone] = castShapes(boss.cast);
      if (boss.cast.fierce) {
        fierce = true;
        expect(boss.cast.impactAt - boss.cast.start).toBeCloseTo(2);
        expect(zone.radius - (zone.inner || 0)).toBeLessThanOrEqual(2);
      }
      const z = zone.inner ? zone.z + (zone.inner + zone.radius) / 2 : zone.z;
      if (Math.hypot(p.x - zone.x, p.z - z) > .3) {
        target = { x: zone.x, z };
        keys = sprint;
      } else if (realm === 'ink' && !boss.cast.primed) keys = attack;
    } else if (g.state.time < boss.exposedUntil) keys = attack;
    const yaw = Math.atan2(p.x - target.x, p.z - target.z);
    sea.input(g, { keys, seq: i, yaw, pitch: 0 }, 50 * i);
    sea.tick(.05, 50 * i);
    if (record.recoveryAt && firstWound === undefined) firstWound = boss.species.health - record.health;
  }
  expect(fierce).toBe(true);
  expect(casts.size).toBeGreaterThanOrEqual(5);
  // 128 × 2 exposed × 1.81 camp × 1.25 Eclipse × 1.1 Thorns.
  expect([637, 638]).toContain(firstWound);
  expect(p.health).toBe(181);
  expect(record).toEqual({ health: 0, recoveryAt: now + day });
  expect(g.state.expedition.guardianDefeated).toBe(true);
  expect(g.state.inventory[realm + 'Heart']).toBe(1);
});

test('the beacon is fixed, relative to the camera on the HUD and only grounded on the court floor', () => {
  const { sea, g, p, boss, advance } = court('spire');
  const other = sea.connect('b'.repeat(24));
  sea.enterRealm(other, 'spire');
  const aim = [...boss.mark];
  expect(tacticalHint(boss, p)).toContain('→');
  p.yaw = Math.PI;
  expect(tacticalHint(boss, p)).toContain('←');
  const [x, y, z] = aim;
  Object.assign(other.state.player, { x, y, z });
  Object.assign(p, { x, y: y + 1, z });
  advance(1);
  expect(boss.mark).toEqual(aim);
  expect(tacticalHint(boss, p)).toMatch(/floor/);
  advance(boss.cast.impactAt);
  expect(p.health).toBeLessThan(181);
  expect(other.state.player.health).toBe(100);
  expect(boss.exposedUntil).toBe(g.state.time);
  other.state.quest.wards.push('spire');
  advance(boss.nextCast);
  const [bx, by, bz] = boss.mark;
  Object.assign(other.state.player, { x: bx, y: by, z: bz });
  advance(boss.cast.impactAt);
  expect(boss.exposedUntil).toBeGreaterThan(g.state.time);
  expect(other.encounters.actors).toContain(boss);
});

test('the Kraken requires both an accurate shot from the ring and someone holding it at impact', () => {
  const { sea, g, p, boss, record, advance } = court('ink');
  expect(tacticalHint(boss, p)).toMatch(/shoot/i);
  advance(boss.cast.impactAt);
  expect(boss.exposedUntil).toBe(g.state.time);
  expect(p.health).toBe(181);
  advance(boss.nextCast);
  expect(tacticalHint(boss, p)).toMatch(/move out/i);
  g.mine(.05);
  expect(boss.cast.primed).toBe(false);
  p.z = boss.z + 17;
  advance(g.state.time + 1);
  g.mine(.05);
  expect(boss.cast.primed).toBe(true);
  expect(tacticalHint(boss, p)).toMatch(/hold/i);
  p.z = boss.z + 10;
  advance(boss.cast.impactAt);
  expect(boss.exposedUntil).toBe(g.state.time);
  advance(boss.nextCast);
  expect(boss.cast.primed).toBe(false);
  g.mine(.05);
  const mate = sea.connect('b'.repeat(24));
  sea.enterRealm(mate, 'ink');
  mate.state.quest.wards.push('ink');
  Object.assign(mate.state.player, { x: boss.x + 1, y: p.y, z: p.z });
  p.z = boss.z + 17;
  advance(boss.cast.impactAt);
  expect(boss.exposedUntil).toBeGreaterThan(g.state.time);
  expect(record.recoveryAt).toBe(0);
  expect(g.mine(.05)).toBe(true);
  expect(record.recoveryAt).toBe(now + day);
});

test.each(['light', 'dark', 'glass', 'loom', 'bloom', 'deep', 'ash', 'frost'])(
  '%s guardian stops short of the camera and still attacks at that distance', realm => {
    const { boss, p, advance } = court(realm, 5);
    const distance = () => Math.hypot(boss.x - p.x, boss.z - p.z);
    advance(boss.cast.impactAt);
    for (let i = 1; i <= 18; i++) {
      advance(boss.exposedUntil + .05 * i);
      expect(distance()).toBeGreaterThanOrEqual(4.24);
    }
    expect(distance()).toBeLessThan(5);
    advance(boss.nextCast + .01);
    expect(boss.mark).toBeTruthy();
  }
);

test.each(charts)('%s skimmer alternates four dives and grants just one weekly mobile', realm => {
  const sea = new Simulation(State.initial(74021), () => now);
  const g = sea.connect('a'.repeat(24)), peer = sea.connect('b'.repeat(24));
  for (const v of [g, peer]) sea.enterRealm(v, realm);
  const tick = () => {
    sea.time += .05;
    g.state.time = peer.state.time = sea.time;
    sea.wildlife(.05);
  };
  tick();
  const bug = g.encounters.actors.find(a => a.species.roamer);
  expect(peer.encounters.actors).toContain(bug);
  const record = g.state.expedition.creatures[bug.id];
  const approach = (v, side = 1) => {
    Object.assign(v.state.player, { x: bug.x, z: bug.z + side * 4, y: bug.y + .01, yaw: side > 0 ? 0 : Math.PI, pitch: -.15 });
    v.state.inventory.reedBow = 1;
    v.state.hotbar[0] = 'reedBow';
  };
  approach(g);
  for (let n = 0; n < 4; n++) {
    for (let i = 0; i < 35 && !bug.winding; i++) tick();
    expect(bug.lunge?.low).toBe(n % 2 === 1);
    const p = g.state.player;
    if (n % 2) p.y++;
    else p.z += 5;
    for (let i = 0; i < 26 && bug.winding; i++) tick();
    expect(bug.winding).toBe(false);
    expect(p.health).toBe(100);
    approach(g, n % 2 ? 1 : -1);
  }
  expect(bug.fleeUntil).toBeGreaterThan(sea.time);
  expect(g.mine(.05)).toBe(true);
  expect(record.recoveryAt).toBe(now + 7 * day);
  record.health = 1;
  approach(peer);
  expect(peer.mine(.05)).toBe(true);
  expect(bug.alive).toBe(false);
  expect(peer.state.inventory.skimmerMobile).toBe(1);
  expect(g.state.inventory.skimmerMobile).toBeUndefined();
});

test.each(['cap', 'bone'])('%s can be countered solo from full health using movement, jumps and Godtide', realm => {
  const { sea, p, g, boss, record } = court(realm, 22);
  let fierce = false;
  const phases = new Set();
  for (let i = 1; i <= 2000 && boss.alive; i++) {
    let target = boss, keys = 0;
    if (boss.mark) {
      const cast = boss.cast, shapes = castShapes(cast);
      fierce ||= cast.fierce;
      phases.add(cast.double);
      const zone = shapes.at(-1);
      if (realm === 'cap') {
        expect(shapes).toHaveLength(2);
        expect(insideCast(boss, shapes[0])).toBe(false);
        expect(insideCast(boss, shapes[1])).toBe(false);
        expect(insideCast(boss, boss)).toBe(true);
      }
      const z = zone.inner ? zone.z + 12 : zone.z;
      if (Math.hypot(p.x - zone.x, p.z - z) > .3) {
        target = { x: zone.x, z };
        keys = 1 | 32;
      } else if (zone.leap && cast.impactAt - g.state.time < .4) {
        expect(tacticalHint(boss, p, g.state.time)).toMatch(/JUMP/);
        keys = 16;
      }
    } else if (g.state.time < boss.exposedUntil) keys = 128;
    sea.input(g, { keys, seq: i, yaw: Math.atan2(p.x - target.x, p.z - target.z), pitch: 0 }, 50 * i);
    sea.tick(.05, 50 * i);
  }
  expect(phases.size).toBe(2);
  expect(fierce).toBe(true);
  expect(p.health).toBe(181);
  expect(record).toEqual({ health: 0, recoveryAt: now + day });
  expect(g.state.expedition.guardianDefeated).toBe(true);
  expect(g.state.inventory[realm + 'Heart']).toBe(1);
});

test('the Kiln Whale alternates grounded and airborne counters on the same ring', () => {
  const { g, p, boss, advance } = court('bone', 12);
  expect(insideCast(boss, p)).toBe(false);
  expect(insideCast(boss, { ...p, y: p.y + 1.2 })).toBe(true);
  advance(boss.cast.impactAt);
  advance(boss.nextCast);
  expect(insideCast(boss, p)).toBe(true);
  expect(insideCast(boss, { ...p, y: p.y + 1.2 })).toBe(false);
  expect(insideCast(boss, { ...p, y: p.y + 1.2, z: p.z + 5 })).toBe(true);
  expect(tacticalHint(boss, { ...p, z: p.z + 5 }, g.state.time)).toContain('gold ring');
  advance(boss.cast.impactAt);
  expect(p.health).toBeLessThan(181);
  expect(boss.exposedUntil).toBe(g.state.time);
});

test('Last Horizon pierces the new shell and the Crown multiplies the exposed hit', () => {
  const { g, p, boss, record, advance } = court('bone', 12);
  g.give({ lastHorizon: 1, starCrown: 1, nightwatch: 1 });
  g.state.hotbar[0] = 'lastHorizon';
  expect(g.equipAccessory(0, 'starCrown')).toBe(true);
  expect(g.equipArmor('nightwatch')).toBe(true);
  expect(g.creatureDamage(100)).toBe(6); // 86% armor, 54% camp and 10% Pearl Guard
  advance(boss.cast.impactAt);
  expect(boss.exposedUntil).toBeGreaterThan(g.state.time);
  expect(g.encounters.target()).toBe(boss);
  expect(g.mine(.05)).toBe(true);
  const power = 166 * 2 * 1.81 * 1.35;
  expect([Math.floor(power), Math.ceil(power)]).toContain(boss.species.health - record.health);
  expect(p.health).toBe(175);
});
