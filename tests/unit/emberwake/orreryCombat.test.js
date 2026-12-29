'use strict';
const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const { castShapes, insideCast, tacticalHint } = require('../../../multiplayer/emberwake/js/actors');
const { understory, face, use } = require('./lateVoyage');

// Plan a sprint to the closest refuge once per beat, replanning after a
// relay shot. Sample the ring at 5 degree intervals and leave a step of
// clearance from any cutting faults. All movement still goes through tick.
function destination(cast, p) {
  const fields = castShapes(cast);
  const candidates = [];
  for (const zone of fields.filter(s => s.safe)) {
    if (!zone.inner) {
      candidates.push(zone);
      continue;
    }
    const r = (zone.inner + zone.radius) / 2;
    for (let i = 0; i < 72; i++) {
      const a = i * Math.PI / 36;
      const x = zone.x + r * Math.sin(a), z = zone.z + r * Math.cos(a);
      if (fields.some(f => !f.safe && Math.abs((x - f.x) * Math.cos(f.angle) -
        (z - f.z) * Math.sin(f.angle)) < f.width / 2 + .6)) continue;
      candidates.push({ x, z, leap: zone.leap });
    }
  }
  const distance = c => Math.hypot(c.x - p.x, c.z - p.z);
  return candidates.sort((a, b) => distance(a) - distance(b))[0];
}

const routes = Object.keys(D.orrery.routes);
test.each(routes.flatMap(id => [[id, 'arena'], [id, id]]))('%s full solo fight in %s with real weapon rays', (id, realm) => {
  const g = understory(), { sea, state } = g, p = state.player;
  expect(use(g, g.world.gates[1])).toBe(true);
  if (realm === 'arena') {
    face(g, [0, 21, 36]);
    expect(sea.action(g, { op: 'summon', boss: id, replace: null }).ok).toBe(true);
  } else {
    state.quest.circuit.wins.push(id);
    sea.enterRealm(g, id);
  }
  const weapon = realm === 'arena' ? 'lastHorizon' : id + 'Bow';
  g.give({ [weapon]: 1, starCrown: 1, nightwatch: 1 });
  g.equipArmor('nightwatch');
  g.equipAccessory(0, 'starCrown');
  state.hotbar[0] = weapon;
  const { z } = W.realms.courts[realm];
  Object.assign(p, { x: .5, y: 21.01, z: z + 15.5, yaw: 0, pitch: 0, health: g.campStats().maxHealth });
  sea.wildlife(.05);
  const boss = g.encounters.target();
  expect(boss.species.guardian).toBe(true);
  const phases = new Set();
  let goal, last, primed;
  for (let i = 1; i <= 5200 && boss.alive; i++) {
    const cast = boss.cast;
    let yaw = Math.atan2(p.x - boss.x, p.z - boss.z), keys = 0;
    if (boss.mark) {
      if (last !== cast || primed !== cast.primed) {
        last = cast;
        primed = cast.primed;
        goal = destination(cast, p);
        phases.add(cast.beat + ':' + cast.fierce);
        expect(tacticalHint(boss, p, state.time)).toContain(cast.name);
      }
      if (Math.hypot(p.x - goal.x, p.z - goal.z) > .28) {
        yaw = Math.atan2(p.x - goal.x, p.z - goal.z);
        keys = 33;
      } else if (cast.shot && !primed) keys = 128;
      else {
        if (goal.leap && cast.impactAt - state.time < .38) keys = 16;
        if (['away', 'blindShot', 'awayJump'].includes(cast.action)) yaw += Math.PI;
        if (['side', 'sideShot'].includes(cast.action)) yaw += Math.PI / 2;
      }
    } else if (state.time < boss.exposedUntil) keys = 128;
    sea.input(g, { keys, seq: i, yaw: Math.atan2(Math.sin(yaw), Math.cos(yaw)), pitch: 0 }, i * 50);
    sea.tick(.05, i * 50);
    if (p.health < g.campStats().maxHealth || state.realm !== realm)
      throw new Error([id, realm, cast?.name, state.time, g.message, p.x, p.z].join(' '));
  }
  expect(boss.alive).toBe(false);
  expect(phases.size).toBe(7);
  expect(state.quest.circuit[realm === 'arena' ? 'wins' : 'clears']).toEqual([id]);
  if (realm !== 'arena') expect(state.inventory[id + 'Heart']).toBe(1);
}, 30000);

test('red faults override rings and facing checks apply only to the required beats', () => {
  const combat = require('../../../multiplayer/emberwake/js/orrery-combat');
  const p = { x: 0, y: 21, z: 12, yaw: 0 };
  const challenge = (form, beat = 0) => {
    const a = { species: { form }, x: 0, y: 21, z: 0, beat };
    return { cast: combat.begin(a, p, 0, false), mark: true };
  };
  const rock = challenge('golem');
  expect(insideCast(rock, p)).toBe(true);
  expect(insideCast(rock, { ...p, x: 4 })).toBe(false);
  expect(insideCast(rock, { ...p, x: 2.5 })).toBe(true);
  rock.cast.easy = true;
  expect(insideCast(rock, { ...p, x: 2.5 })).toBe(false);
  const oracle = challenge('seer');
  expect(insideCast(oracle, p)).toBe(true);
  expect(insideCast(oracle, { ...p, yaw: Math.PI })).toBe(false);
  const web = challenge('spider');
  expect(insideCast(web, p)).toBe(true);
  web.cast.primed = true;
  expect(insideCast(web, p)).toBe(true);
  expect(insideCast(web, { ...p, x: 7 })).toBe(false);
});

test('ratchet shortens the actual cooldown and the signet heals only exposed hits', () => {
  const g = understory(), { sea, state } = g, p = state.player;
  use(g, g.world.gates[1]);
  face(g, [0, 21, 36]);
  expect(sea.action(g, { op: 'summon', boss: 'rust', replace: null }).ok).toBe(true);
  g.give({ godTide: 1, rustCharm: 1, thornCharm: 1 });
  g.equipAccessory(0, 'rustCharm');
  g.equipAccessory(1, 'thornCharm');
  state.hotbar[0] = 'godTide';
  Object.assign(p, { x: .5, y: 21.01, z: 8.5, yaw: 0, pitch: 0, health: 45 });
  sea.wildlife(.05);
  const boss = g.encounters.target();
  expect(g.encounters.hit()).toBe(true);
  expect(g.encounters.nextSwing - state.time).toBeCloseTo(.95 * .85);
  expect(p.health).toBe(45);
  state.time = sea.time = boss.cast.impactAt;
  p.y += .85;
  sea.wildlife(.05);
  expect(boss.exposedUntil).toBeGreaterThan(state.time);
  p.y = 21.01;
  g.encounters.hit();
  expect(p.health).toBe(47);
  g.encounters.hit();
  expect(p.health).toBe(47);
  state.time = sea.time += .81;
  g.encounters.hit();
  expect(p.health).toBe(49);
});

test('all 72 attacks keep both mirrored layouts within the court and a four-field rendering budget', () => {
  const combat = require('../../../multiplayer/emberwake/js/orrery-combat');
  const names = new Set();
  const actors = routes.flatMap(id => [W.realms.opponent(id), W.realms.habitatsFor(id).at(-1)]);
  for (const { species } of actors) {
    const actor = { x: 0, y: 21, z: 0, species };
    const p = { x: 6, y: 21, z: -12 };
    const beats = [];
    for (let i = 0; i < 14; i++) {
      const cast = combat.begin(actor, p, i * 10, i >= 6);
      names.add(cast.name);
      beats.push([cast.beat, cast.side]);
      if (cast.beat === 3) expect(combat.finale(species.form)).toContain(cast.name);
      for (const primed of [false, true]) {
        const fields = castShapes({ ...cast, primed, easy: true });
        expect(fields.length).toBeLessThanOrEqual(4);
        expect(fields[0].safe).toBe(true);
        for (const zone of fields) {
          expect(Object.values(zone).every(v => typeof v !== 'number' || Number.isFinite(v))).toBe(true);
          if (zone.safe) expect(Math.hypot(zone.x, zone.z) + zone.radius).toBeLessThan(31);
        }
      }
    }
    expect(beats).toEqual([[0, 1], [1, 1], [2, 1], [0, -1], [1, -1], [2, -1],
      [3, 1], [0, -1], [1, -1], [2, -1], [3, -1], [0, 1], [1, 1], [2, 1]]);
  }
  expect(names.size).toBe(72);
});
