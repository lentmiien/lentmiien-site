'use strict';
const fs = require('node:fs');
const path = require('node:path');
const D = require('../../../multiplayer/emberwake/js/data');
const G = require('../../../multiplayer/emberwake/js/game');
const W = require('../../../multiplayer/emberwake/js/world');
const { castShapes, tacticalHint } = require('../../../multiplayer/emberwake/js/actors');
const State = require('../../../services/emberwake/state');
const { Simulation } = require('../../../services/emberwake/simulation');
const { validAction } = require('../../../services/emberwake/protocol');
const { archive, readArchive } = require('../../../services/emberwake/backup');
const { beforeCircuit } = require('./legacy');
const { alice, face, use, understory, addSailor } = require('./lateVoyage');

const bob = 'b'.repeat(24), eve = 'e'.repeat(24);
const desk = [0, 21, 36];
const summon = (boss = 'delta', replace = null) => ({ op: 'summon', boss, replace });
function crew() {
  const data = State.decode(understory().sea.checkpoint());
  for (const user of [bob, eve]) addSailor(data, user);
  const clock = { now: Date.now() };
  const sea = new Simulation(State.validate(data), () => clock.now);
  const [a, b, e] = [alice, bob, eve].map(user => {
    const g = sea.connect(user);
    expect(use(g, g.world.gates[1])).toBe(true);
    expect(g.state.realm).toBe('arena');
    g.give({ boneLance: 1 });
    g.state.hotbar[0] = 'boneLance';
    return g;
  });
  return { a, b, e, sea, clock };
}
function start(g, boss, replace) {
  face(g, desk);
  return g.sea.action(g, summon(boss, replace)).ok;
}
function aim(g, distance = 10) {
  const z = W.realms.courts[g.state.realm].z;
  Object.assign(g.state.player, { x: .5, y: 21.01, z: z + .5 + distance, yaw: 0, pitch: 0 });
  g.sea.wildlife(.05);
  const actor = g.encounters.target();
  expect(actor?.species.guardian).toBe(true);
  return actor;
}
function strike(g, finish = false) {
  const actor = aim(g);
  const record = g.state.expedition.creatures[actor.id];
  actor.exposedUntil = g.state.time + 1;
  g.encounters.nextSwing = 0;
  if (finish) record.health = 1;
  const before = record.health;
  expect(g.mine(.05)).toBe(true);
  expect(record.health).toBeLessThan(before);
  return record;
}
function cross(g, id) {
  return use(g, g.world.gates.find(gate => gate.id === id));
}

test('the central gate requires clears from ten distinct worlds, independent of arena wins', () => {
  const routes = W.realms.challengers.map(({ id }) => id);
  const gate = W.realms.gates.hub.find(site => site.id === 'devourer');
  const locked = clears => W.realms.circuitSealed(gate, { wins: routes, clears });
  expect(locked([])).toBe(true);
  expect(locked([...routes.slice(1), routes[1]])).toBe(true);
  expect(locked(routes.slice().reverse())).toBe(false);
  expect(gate.destination).toEqual({ realm: 'ruin', gate: 'landing' });
});

test('v12 retains wards, restores both stairways and round trips the exact current archive', () => {
  const g = understory(), raw = g.sea.checkpoint();
  const old = beforeCircuit(JSON.parse(raw));
  expect(State.decode(JSON.stringify(old))).toEqual(JSON.parse(raw));
  expect(readArchive(archive(raw), Date.now())).toBe(raw);
  expect(() => readArchive(archive(JSON.stringify(old)), Date.now())).toThrow();
  old.crew[0].data.quest.circuit = {};
  expect(() => State.validate(old)).toThrow();
  expect(cross(g, 'horizon')).toBe(true);
  expect(cross(g, 'bone')).toBe(true);
  expect(cross(g, 'horizon')).toBe(true);
  expect(g.state.quest.circuit.entry).toBe('bone');
  g.state.quest.wards = g.state.quest.wards.filter(id => id !== 'cap');
  expect(cross(g, 'cap')).toBe(false);
  expect(g.state.realm).toBe('arena');
  expect(cross(g, 'bone')).toBe(true);
});

test('ten illustrated challenges and every legacy guardian, server allowlist and desk ray', () => {
  const { a, b, sea } = crew();
  expect(W.realms.challengers).toHaveLength(10);
  expect(W.realms.roster.filter(e => e.practice)).toHaveLength(12);
  const art = new Set();
  for (const { id, species, locked } of W.realms.roster) {
    expect(species.health).toBeGreaterThan(0);
    expect(species.damage).toBeGreaterThan(0);
    const svg = fs.readFileSync(path.join(__dirname, '../../../multiplayer/emberwake/assets/icons/boss-' + species.form + '.svg'), 'utf8');
    art.add(svg.slice(svg.indexOf('</title>')));
    expect(validAction(summon(id))).toBe(!locked);
    if (locked) expect(start(a, id)).toBe(false);
  }
  expect(art.size).toBe(22);
  for (const payload of [summon('__proto__'), summon('delta', 'ruin'), summon([]), { op: 'summon', boss: 'delta' },
    { ...summon(), user: bob }, { ...summon(), damage: 999 }]) expect(validAction(payload)).toBe(false);
  expect(sea.action(b, summon()).ok).toBe(false);
  face(a, desk);
  expect(sea.action(a, { op: 'use' }).register).toEqual({ id: null });
  // Looking straight at the herald also works, subject to the same reach.
  a.state.player.pitch = 0;
  expect(sea.action(a, { op: 'use' }).register).toEqual({ id: null });
  a.state.player.z = 42.6;
  expect(sea.action(a, summon()).ok).toBe(false);
  a.state.player.z = 39.5;
  a.state.player.yaw = Math.PI;
  expect(sea.action(a, summon()).ok).toBe(false);
  expect(start(a)).toBe(true);
  expect(start(b, 'light')).toBe(false);
  expect(start(b, 'light', 'delta')).toBe(false);
  expect(cross(a, 'stars')).toBe(true);
  expect(cross(a, 'delta')).toBe(false);
  for (const gate of a.world.gates.filter(g => g.future)) expect(cross(a, gate.id)).toBe(false);
  expect(sea.action(a, summon()).ok).toBe(false);
  expect(cross(a, 'landing')).toBe(true);
});

test.each(['easy', 'normal'])('%s cannot snipe from outside and faces Aurex at the gold rim', difficulty => {
  const { a, b, sea, clock } = crew();
  expect(start(a)).toBe(true);
  a.state.difficulty = difficulty;
  a.give({ lastHorizon: 1 });
  a.state.hotbar[0] = 'lastHorizon';
  const { radius } = W.realms.courts.arena;
  const boss = aim(a, radius + .01);
  const { bout, creatures } = a.state.expedition;
  const touched = bout.touched;
  clock.now += 5000;
  // The ray reaches the boss even outside the court. A teammate opening
  // the shield must not allow a shot, a receipt or a reset of the idle timer.
  expect(boss.cast).toBeNull();
  a.mine(.05);
  expect(a.message).toContain('gold rim');
  expect(aim(b)).toBe(boss);
  boss.exposedUntil = a.state.time + 1;
  a.mine(.05);
  expect(creatures[boss.id].health).toBe(boss.species.health);
  expect(a.state.quest.circuit.arenaHit).toBe(false);
  expect(bout.touched).toBe(touched);
  expect(a.encounters.nextSwing).toBe(0);

  // Let the first cast finish with everyone outside, then walk onto the rim.
  b.state.player.z = radius + 1;
  const advance = time => {
    sea.time = a.state.time = b.state.time = time;
    sea.wildlife(.05);
  };
  advance(boss.cast.impactAt);
  advance(boss.nextCast);
  expect(boss.cast).toBeNull();
  expect(tacticalHint(boss, a.state.player, a.state.time)).not.toContain('25 m');
  expect(aim(a, radius)).toBe(boss);
  expect(boss.castTarget?.crew.user).toBe(alice);
  expect(boss.cast.start).toBe(a.state.time);
  a.state.player.health = 1000;
  advance(boss.cast.impactAt);
  advance(boss.cast.impactAt + .5);
  expect(a.state.player.health).toBeLessThan(1000);
});

test('a roaming practice boss can target across the full diameter of the field', () => {
  const { a, sea } = crew();
  expect(start(a, 'light')).toBe(true);
  const boss = aim(a, 32);
  boss.z -= 25;
  a.state.player.z = 30.5;
  sea.wildlife(.05);
  expect(boss.castTarget?.crew.user).toBe(alice);
  expect(boss.cast.aim[2]).toBe(a.state.player.z);
});

test('quiet time is strict, includes shield contact and survives downtime without automatic replacement', () => {
  const { a, b, clock, sea } = crew();
  const halfHour = 1800000;
  expect(start(a)).toBe(true);
  const actor = aim(a);
  clock.now += halfHour + 1;
  expect(a.mine(.05)).toBe(true);
  expect(a.state.quest.circuit.arenaHit).toBe(false);
  expect(start(b, 'cap', 'delta')).toBe(false);
  const hp = strike(a).health;
  const raw = sea.checkpoint();
  expect(readArchive(archive(raw), clock.now)).toBe(raw);
  expect(() => readArchive(archive(raw), clock.now - 1)).toThrow();
  clock.now += halfHour;
  expect(sea.frame(b, sea.takeDelta(), 0).register).toEqual({ id: 'delta', health: hp, wait: 1 });
  expect(start(b, 'cap', 'delta')).toBe(false);
  clock.now += 86400000;
  const next = new Simulation(State.decode(sea.checkpoint()), sea.now);
  const sailor = next.connect(alice);
  expect(next.circuit.status()).toEqual({ id: 'delta', wait: 0, health: hp });
  expect(start(sailor, 'delta', 'delta')).toBe(false);
  expect(start(sailor, 'cap', 'delta')).toBe(true);
  expect(sailor.state.quest.circuit.arenaHit).toBe(false);
  expect(sailor.state.expedition.creatures[actor.id]).toBeUndefined();
  const before = structuredClone(sailor.state.inventory);
  strike(sailor, true);
  expect(sailor.state.inventory).toEqual(before);
  expect(sailor.state.quest.circuit.wins).toEqual([]);
  expect(start(sailor)).toBe(true);
  strike(next.connect(bob), true);
  expect(sailor.state.quest.circuit.wins).toEqual([]);
  expect(next.checkpoint()).toBeTruthy();
});

test('a single real wound earns personal credit offline, across reloads and separately in the Delta', () => {
  const { a, b, e, sea, clock } = crew();
  expect(start(a)).toBe(true);
  strike(a);
  expect(sea.frame(b, sea.takeDelta(), 0).peers.some(peer => 'quest' in peer)).toBe(false);
  aim(e).exposedUntil = 0;
  e.mine(.05);
  sea.disconnect(alice);
  const restored = new Simulation(State.decode(sea.checkpoint()), sea.now);
  const finisher = restored.connect(bob), bystander = restored.connect(eve);
  strike(finisher, true);
  expect(restored.frame(bystander, restored.takeDelta(), 0).register).toEqual({ id: null });
  const first = restored.connect(alice);
  expect(bystander.state.quest.circuit.wins).toEqual([]);
  expect(cross(bystander, 'stars')).toBe(true);
  expect(restored.frame(bystander, restored.takeDelta(), 0).register).toBeUndefined();
  expect(cross(bystander, 'delta')).toBe(false);
  for (const g of [first, finisher]) {
    expect(g.state.quest.circuit.wins).toEqual(['delta']);
    expect(G.shortcuts(g.state.quest)).not.toContain('delta');
    expect(cross(g, 'stars')).toBe(true);
    expect(cross(g, 'delta')).toBe(true);
    expect(g.world.gates).toHaveLength(1);
  }
  strike(first);
  restored.disconnect(alice);
  const next = new Simulation(State.decode(restored.checkpoint()), restored.now);
  const last = next.connect(bob);
  strike(last, true);
  const returned = next.connect(alice);
  expect(returned.state.quest.circuit.clears).toEqual(['delta']);
  expect(G.shortcuts(returned.state.quest)).toContain('delta');
  expect(cross(returned, 'landing')).toBe(true);
  expect(cross(returned, 'devourer')).toBe(false);
  expect(next.connect(eve).state.quest.circuit.clears).toEqual([]);
  clock.now += 300000;
  const actor = aim(last);
  expect(last.state.expedition.creatures[actor.id].health).toBe(actor.species.health);
  expect(next.checkpoint()).toBeTruthy();
});

test('Wayfinder cannot skip a personal win or clear, and a full pack does not cost a seal', () => {
  const g = understory(), sea = g.sea;
  const causeway = () => {
    sea.enterRealm(g, 'home');
    face(g, g.world.gates[0]);
  };
  const shortcut = realm => sea.action(g, { op: 'shortcut', realm }).ok;
  causeway();
  g.give({ wayfinder: 1, boneLance: 1 });
  g.state.hotbar[0] = 'boneLance';
  expect(sea.action(g, { op: 'installCompass' }).ok).toBe(true);
  for (const id of W.realms.circuit) expect(shortcut(id)).toBe(false);
  sea.enterRealm(g, 'bone');
  expect(cross(g, 'horizon')).toBe(true);
  causeway();
  expect(shortcut('delta')).toBe(false);
  expect(shortcut('arena')).toBe(true);
  expect(g.state.player).toMatchObject(g.world.gateArrival('bone'));
  expect(start(g)).toBe(true);
  strike(g, true);
  causeway();
  expect(shortcut('delta')).toBe(false);
  expect(shortcut('hub')).toBe(true);
  expect(cross(g, 'delta')).toBe(true);
  expect(g.give({ chord: D.C.stack })).toBe(true);
  strike(g, true);
  expect(g.state.inventory.ariaHeart).toBeUndefined();
  expect(g.state.quest.circuit.clears).toEqual(['delta']);
  causeway();
  expect(shortcut('delta')).toBe(true);
  expect(g.state.player).toMatchObject(g.world.gateArrival('landing'));
  expect(State.decode(sea.checkpoint()).crew[0].data.realm).toBe('delta');
});

test('winning an immediate rematch only credits that instance, even when players switch roles', () => {
  const { a, b, e, sea } = crew();
  expect(start(e)).toBe(true);
  strike(a, true);
  expect(start(b)).toBe(true);
  strike(b, true);
  expect(start(a)).toBe(true);
  strike(a, true);
  for (const sailor of [a, b]) expect(sailor.state.quest.circuit.wins).toEqual(['delta']);
  expect(e.state.quest.circuit.wins).toEqual([]);
  expect(sea.circuit.status()).toEqual({ id: null });
  expect(sea.checkpoint()).toBeTruthy();
});

test('recovery after a day ends participation in that instance of the Delta guardian', () => {
  const { a, b, sea, clock } = crew();
  expect(start(a)).toBe(true);
  strike(a);
  strike(b, true);
  for (const g of [a, b]) {
    expect(cross(g, 'stars')).toBe(true);
    expect(cross(g, 'delta')).toBe(true);
  }
  const record = strike(a);
  sea.disconnect(alice);
  clock.now += 86400000;
  sea.wildlife(.05);
  expect(record.health).toBe(W.realms.regionsFor('delta').at(-1).species.health);
  strike(b, true);
  expect(b.state.quest.circuit.clears).toEqual(['delta']);
  expect(sea.connect(alice).state.quest.circuit).toMatchObject({ clears: [], hunts: [] });
  expect(sea.checkpoint()).toBeTruthy();
});

test('the two stages reject edits, vessels, mining, placement and forged saves', () => {
  const { a, sea } = crew();
  a.give({ stone: 2, raft: 1 });
  for (const realm of ['arena', 'hub']) {
    sea.enterRealm(a, realm);
    const p = a.state.player;
    Object.assign(p, { x: 15, z: 12, y: 21.01, pitch: -1.4 });
    expect(a.world.set(15, 20, 12, 0)).toBe(false);
    expect(a.mine(5)).toBe(false);
    for (const item of ['stone', 'raft']) {
      a.state.hotbar[0] = item;
      expect(a.place()).toBe(false);
    }
    const data = State.decode(sea.checkpoint());
    data[realm].edits['0,0'] = [[256, 0]];
    expect(() => State.validate(data)).toThrow();
  }
  sea.enterRealm(a, 'arena');
  a.state.hotbar[0] = 'boneLance';
  start(a);
  strike(a);
  const raw = sea.checkpoint();
  for (const forge of [
    s => { s.arena.expedition.bout.id = 'gale'; },
    s => { s.arena.expedition.bout.touched = -1; },
    s => { s.arena.expedition.creatures['bout-delta:0'].health = 0; },
    s => { s.crew[0].data.quest.circuit.wins = ['ruin']; },
    s => { s.crew[0].data.quest.circuit.clears = ['delta']; },
    s => { s.crew[0].data.quest.circuit.entry = ''; },
    s => { s.crew[0].data.realm = 'delta'; }
  ]) {
    const save = JSON.parse(raw);
    forge(save);
    expect(() => State.validate(save)).toThrow();
  }
});

test.each(['arena', 'delta'])('%s full-health solo counter fight using movement, jumps and weapon rays', realm => {
  const a = understory(), { sea, state } = a, p = state.player;
  cross(a, 'horizon');
  if (realm === 'arena') expect(start(a)).toBe(true);
  else {
    state.quest.circuit.wins.push('delta');
    cross(a, 'stars');
    cross(a, 'delta');
  }
  a.luxury = () => ({ points: 900 });
  a.give({ lastHorizon: 1, nightwatch: 1, starCrown: 1 });
  a.equipArmor('nightwatch');
  a.equipAccessory(0, 'starCrown');
  state.hotbar[0] = 'lastHorizon';
  p.health = a.campStats().maxHealth;
  const boss = aim(a, 15);
  const phases = new Set();
  let shots = 0;
  for (let i = 1; i <= 2400 && boss.alive; i++) {
    let target = boss, keys = 0;
    if (boss.mark) {
      const cast = boss.cast, [zone] = castShapes(cast);
      phases.add([cast.double, cast.fierce].join());
      const distance = Math.hypot(p.x - zone.x, p.z - zone.z);
      if (zone.inner) {
        const r = (zone.radius + zone.inner) / 2;
        target = { x: zone.x + (p.x - zone.x) * r / distance, z: zone.z + (p.z - zone.z) * r / distance };
      } else target = zone;
      if (Math.hypot(p.x - target.x, p.z - target.z) > .35) keys = 33;
      else if (zone.leap && cast.impactAt - state.time < .4) {
        expect(tacticalHint(boss, p, state.time)).toContain('JUMP');
        keys = 16;
      } else if (realm === 'arena' && !cast.double && !cast.primed) {
        target = boss;
        keys = 128;
        shots++;
      }
    } else if (state.time < boss.exposedUntil) keys = 128;
    sea.input(a, { keys, seq: i, yaw: Math.atan2(p.x - target.x, p.z - target.z), pitch: 0 }, i * 50);
    sea.tick(.05, i * 50);
  }
  expect(boss.alive).toBe(false);
  expect(phases.size).toBe(4);
  expect(p.health).toBe(a.campStats().maxHealth);
  if (realm === 'arena') expect(shots).toBeGreaterThan(1);
  else expect(state.inventory.ariaHeart).toBe(1);
  expect(state.quest.circuit[realm === 'arena' ? 'wins' : 'clears']).toEqual(['delta']);
});

test('every practice entry uses its original fight without affecting rewards or the home encounter', () => {
  const g = understory();
  cross(g, 'horizon');
  g.give({ boneLance: 1 });
  g.state.hotbar[0] = 'boneLance';
  const pack = { ...g.state.inventory };
  for (const entry of W.realms.roster.filter(e => e.practice)) {
    const origin = g.sea.realms[entry.id].shared.expedition;
    const before = JSON.stringify(origin);
    expect(start(g, entry.id)).toBe(true);
    const boss = aim(g, W.realms.courts.arena.radius);
    expect(boss.species.form).toBe(entry.species.form);
    expect(boss.castTarget?.crew.user).toBe(alice);
    strike(g, true);
    expect(g.state.expedition.bout).toBeNull();
    expect(g.state.inventory).toEqual(pack);
    expect(JSON.stringify(origin)).toBe(before);
    expect(g.state.quest.circuit.wins).toEqual([]);
  }
  expect(g.sea.checkpoint()).toBeTruthy();
});

test('Delta treasures, local fishing holes, lengths and craft chain survive a save', () => {
  const g = understory(), { sea } = g;
  g.give({ rod: 1 });
  g.state.hotbar[0] = 'rod';
  for (const [realm, id] of [['bone', 'glazeCarp'], ['cap', 'glowLoach'], ['delta', 'lyreBass']]) {
    if (realm === 'delta') {
      cross(g, 'horizon');
      g.state.quest.circuit.wins.push('delta');
      cross(g, 'stars');
      cross(g, 'delta');
    } else sea.enterRealm(g, realm);
    const p = g.state.player;
    // Find a low bank, looking south into open water.
    let bank;
    for (let z = 175; z < 270 && !bank; z++) {
      const y = g.world.top(0, z);
      if (y > 12 && y <= 17 && g.world.waterAt(0, 11.5, z + 4) && !g.world.solid(0, 12, z + 4)) bank = { z, y };
    }
    expect(bank).toBeDefined();
    Object.assign(p, { x: .5, y: bank.y + .01, z: bank.z + .5, yaw: Math.PI, pitch: 0 });
    expect(g.interact()).toBe(true);
    expect(g.fishing).toBeGreaterThan(0);
    g.fishing = .05;
    const rng = jest.spyOn(Math, 'random').mockReturnValue(.89);
    try { g.step({}, .05); } finally { rng.mockRestore(); }
    expect(g.state.inventory[id]).toBe(1);
    expect(g.state.homestead.catches[id]).toBe(D.provisions.measure(id, .89));
  }
  expect(use(g, g.world.wayCaches.at(-1).chest)).toBe(false);
  expect(g.state.inventory.pocketOrgan).toBeUndefined();
  for (const site of g.world.wayCaches) {
    const [x, y, z] = site.chest;
    expect(g.world.get(x, y, z)).toBe(D.ids.wayCoffer);
    if (site.id === 'highNote') {
      Object.assign(g.state.player, { x: x + .5, y: y + 2.01, z: z + 1.5, yaw: 0, pitch: -1.26 });
      expect(sea.action(g, { op: 'use' }).ok).toBe(true);
    } else expect(use(g, site.chest, site.id === 'rest' ? 1 : 0)).toBe(true);
    expect(g.readCache(g.target())).toBe(false);
  }
  expect(g.state.quest.finds).toEqual(expect.arrayContaining(W.realms.caches.delta.map(c => c.id)));
  g.world.set(20, 70, 60, D.ids.rangeStove);
  g.state.placed['20,70,60'] = D.ids.rangeStove;
  Object.assign(g.state.player, { x: 20.5, y: 71, z: 60.5 });
  expect(g.craft('chorusStew')).toBe(true);
  expect(g.state.inventory.chorusStew).toBe(14);
  expect(g.state.inventory.pocketOrgan).toBe(1);
  expect(State.decode(sea.checkpoint()).crew[0].data.homestead.catches).toEqual(g.state.homestead.catches);
});

test('v13 keeps the active bout and Vesper contributors without granting new routes', () => {
  const { a, b, sea, clock } = crew();
  a.state.quest.circuit.wins.push('delta');
  cross(a, 'stars');
  cross(a, 'delta');
  strike(a);
  start(b);
  strike(b);
  const raw = sea.checkpoint(), old = JSON.parse(raw);
  require('./legacy').beforeDescent(old);
  old.version = 13;
  for (const id of Object.keys(D.orrery.routes)) delete old[id];
  for (const { data } of old.crew) {
    const c = data.quest.circuit;
    c.deltaHit = c.hunts.includes('delta');
    delete c.hunts;
  }
  const upgraded = State.decode(JSON.stringify(old));
  expect(upgraded).toEqual(JSON.parse(raw));
  expect(readArchive(archive(raw), clock.now)).toBe(raw);
  expect(() => readArchive(archive(JSON.stringify(old)), clock.now)).toThrow();
  for (const patch of [{ wins: ['rime'] }, { deltaHit: 1 }, { hunts: ['delta'] }]) {
    const bad = structuredClone(old);
    Object.assign(bad.crew[0].data.quest.circuit, patch);
    expect(() => State.validate(bad)).toThrow();
  }
});

test('parallel hunts survive restart, expire separately and award an absent contributor out of order', () => {
  const { a, b, e, sea, clock } = crew();
  for (const id of ['thorn', 'silk']) {
    expect(start(a, id)).toBe(true);
    strike(a);
    strike(b, true);
  }
  expect(cross(e, 'stars')).toBe(true);
  expect(cross(e, 'thorn')).toBe(false);
  expect(cross(e, 'silk')).toBe(false);
  for (const g of [a, b]) {
    expect(cross(g, 'stars')).toBe(true);
    expect(cross(g, 'thorn')).toBe(true);
  }
  strike(a);
  clock.now += 3600000;
  expect(cross(a, 'landing')).toBe(true);
  expect(cross(a, 'silk')).toBe(true);
  strike(a);
  expect(a.state.quest.circuit.hunts).toEqual(['thorn', 'silk']);
  expect(b.state.quest.circuit.hunts).toEqual([]);
  sea.disconnect(alice);
  const raw = sea.checkpoint();
  expect(readArchive(archive(raw), clock.now)).toBe(raw);
  for (const patch of [{ hunts: ['silk', 'silk'] }, { hunts: ['silk'] }, { hunts: ['rime', 'silk'] },
    { clears: ['thorn'] }, { wins: ['thorn', 'silk', 'silk'] }, { wins: ['thorn', 'silk', 'ruin'] }]) {
    const bad = JSON.parse(raw);
    Object.assign(bad.crew[0].data.quest.circuit, patch);
    expect(() => State.validate(bad)).toThrow();
  }
  clock.now += 23 * 3600000;
  const restart = new Simulation(State.decode(raw), () => clock.now);
  const finisher = restart.connect(bob);
  restart.wildlife(.05);
  strike(finisher, true);
  cross(finisher, 'landing');
  cross(finisher, 'silk');
  strike(finisher, true);
  expect(finisher.state.quest.circuit.clears).toEqual(['thorn', 'silk']);
  const absent = restart.connect(alice);
  expect(absent.state.quest.circuit).toMatchObject({ hunts: [], clears: ['silk'] });
  expect(G.shortcuts(absent.state.quest)).toContain('silk');
  expect(G.shortcuts(absent.state.quest)).not.toContain('thorn');
  expect(restart.connect(eve).state.quest.circuit.wins).toEqual([]);
  State.decode(restart.checkpoint());
});

test('all ten passages, local edits, returns and ten lights work in reverse order', () => {
  const { a, sea } = crew();
  for (const [i, id] of [...W.realms.areas].reverse().entries()) {
    expect(start(a, id)).toBe(true);
    strike(a, true);
    expect(cross(a, 'stars')).toBe(true);
    expect(cross(a, id)).toBe(true);
    expect(a.world.realm).toBe(id);
    expect(a.state.quest.circuit.wins).toContain(id);
    expect(G.shortcuts(a.state.quest)).not.toContain(id);
    expect(a.world.get(42, 72, 42)).toBe(0);
    expect(a.world.set(42, 72, 42, a.portalBlock)).toBe(true);
    a.state.placed['42,72,42'] = a.portalBlock;
    strike(a, true);
    expect(G.shortcuts(a.state.quest)).toContain(id);
    expect(cross(a, 'landing')).toBe(true);
    expect(a.state.player.x).toBe(a.world.gateArrival(id).x);
    expect(a.state.quest.circuit.clears).toHaveLength(i + 1);
    expect(cross(a, 'devourer')).toBe(i === 9);
    if (i === 9) expect(cross(a, 'landing')).toBe(true);
    expect(cross(a, 'landing')).toBe(true);
  }
  const saved = State.decode(sea.checkpoint());
  for (const id of W.realms.areas) expect(saved[id].placed['42,72,42']).toBe(D.ids[id + 'Portal']);
});

test('two valid rays can split the Queen’s Swarm across the party without granting passage for priming', () => {
  const { a, b, sea } = crew();
  expect(start(a, 'wisp')).toBe(true);
  const boss = aim(a, 16);
  expect(aim(b, 16)).toBe(boss);
  const record = a.state.expedition.creatures[boss.id];
  const advance = t => {
    sea.time = a.state.time = b.state.time = t;
    sea.wildlife(.05);
  };
  // The first attack accepts one hit. Trigger the change of phase while open.
  expect(a.mine(.05)).toBe(true);
  expect(boss.cast.primed).toBe(true);
  advance(boss.cast.impactAt);
  record.health = Math.ceil(boss.species.health / 2) + 1;
  expect(a.mine(.05)).toBe(true);
  expect(record.health).toBeLessThan(boss.species.health / 2);
  advance(boss.nextCast);
  const { cast } = boss;
  expect(cast).toMatchObject({ name: 'Swarm', remaining: 2, fierce: true, primed: false });
  expect(a.mine(.05)).toBe(true);
  expect(cast.remaining).toBe(1);
  expect(a.mine(.05)).toBe(true);
  expect(cast.remaining).toBe(1);
  expect(cast.primed).toBe(false);
  expect(tacticalHint(boss, b.state.player, sea.time)).toContain('One more hit');
  expect(b.mine(.05)).toBe(true);
  expect(cast.primed).toBe(true);
  advance(cast.impactAt);
  expect(boss.exposedUntil).toBeGreaterThan(sea.time);
  expect(b.state.quest.circuit.arenaHit).toBe(false);
  strike(a, true);
  expect(a.state.quest.circuit.wins).toEqual(['wisp']);
  expect(b.state.quest.circuit.wins).toEqual([]);
  State.decode(sea.checkpoint());
});
