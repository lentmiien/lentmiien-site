'use strict';
const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const { LocalChart } = require('../../../multiplayer/emberwake/js/cartography');
const { castShapes, insideCast, finalStage } = require('../../../multiplayer/emberwake/js/actors');
const { Simulation } = require('../../../services/emberwake/simulation');
const State = require('../../../services/emberwake/state');
const { validAction } = require('../../../services/emberwake/protocol');
const { archive, readArchive } = require('../../../services/emberwake/backup');
const { beforeDescent } = require('./legacy');
const { understory, face, use, alice, addSailor } = require('./lateVoyage');
const bob = 'b'.repeat(24), carol = 'c'.repeat(24), day = 86400000;

// Stage only the earlier lights. Cross the actual central stone.
function orbit() {
  const g = understory(), c = g.state.quest.circuit;
  const clock = { now: 100 * day };
  c.entry = 'cap';
  for (const id of W.realms.areas) {
    c.wins.push(id);
    c.clears.push(id);
    const e = g.sea.realms[id].shared.expedition;
    e.guardianDefeated = true;
    e.creatures[id + 'Court:0'] = { health: 0, recoveryAt: clock.now + 300000 };
  }
  g.sea.enterRealm(g, 'hub');
  g.give({ voidBow: 1, ironPick: 1 });
  g.state.hotbar[0] = 'voidBow';
  const data = State.decode(g.sea.checkpoint());
  addSailor(data, bob);
  const sea = new Simulation(data, () => clock.now);
  const a = sea.connect(alice), b = sea.connect(bob);
  for (const v of [a, b]) expect(use(v, v.world.gates.at(-1))).toBe(true);
  const advance = t => {
    sea.time = t;
    for (const v of sea.online.values()) v.state.time = t;
    sea.wildlife(.05);
  };
  advance(0);
  return { a, b, sea, advance, clock };
}
function aim(g, actor) {
  const p = g.state.player;
  p.yaw = Math.atan2(p.x - actor.x, p.z - actor.z);
  p.pitch = Math.atan2(actor.y + (actor.species.guardian ? 1.25 : (actor.species.scale || 1) / 2) - g.eye().y,
    Math.hypot(p.x - actor.x, p.z - actor.z));
}
function shoot(g, id, finish = false) {
  const a = g.encounters.actors.find(a => a.id === id);
  const record = g.state.expedition.creatures[id];
  Object.assign(g.state.player, { x: a.x, z: a.z + (g.selected() ? 7 : 3), y: 21.01 });
  aim(g, a);
  expect(g.encounters.target()).toBe(a);
  g.encounters.nextSwing = 0;
  if (finish) record.health = 1;
  const before = record.health;
  expect(g.mine(.05)).toBe(true);
  return before - record.health;
}

test('all stages, repeat shield cycles and a full solo victory through real movement and cooldowns', () => {
  const { a, sea } = orbit();
  sea.disconnect(bob);
  const p = a.state.player, stages = new Set(), e = a.state.expedition;
  p.z = 12.5;
  const boss = a.encounters.actors.find(a => a.species.final);
  const sentinel = a.encounters.actors.find(a => a.species.sentinel);
  let cycles = 0, active = true;
  // Strafe clockwise around the eye, aiming at the runner on firing ticks.
  for (let i = 1; boss.alive && i <= 5000; i++) {
    const fire = a.state.time >= a.encounters.nextSwing;
    aim(a, fire && sentinel.alive ? sentinel : boss);
    const keys = fire ? 128 : 8 + 32;
    sea.input(a, { keys, seq: i, yaw: p.yaw, pitch: p.pitch }, i * 50);
    sea.tick(.05, i * 50);
    if (boss.cast) stages.add(boss.cast.stage);
    if (active && !sentinel.alive) cycles++;
    active = sentinel.alive;
    if (a.state.realm !== 'ruin') throw Error('Lost at ' + sea.time + ' during ' + boss.cast?.name);
  }
  if (boss.alive) throw Error(JSON.stringify({ cycles, p, creatures: e.creatures }));
  expect(stages).toEqual(new Set([1, 2, 3]));
  expect(cycles).toBeGreaterThan(1);
  expect(e.creatures['devourer:0'].health).toBe(0);
  expect(a.state.quest.circuit.vault).toBe(true);
  expect(a.encounters.actors.every(v => !v.alive)).toBe(true);
  State.decode(sea.checkpoint());
}, 30000);

test('the three warnings cover the actual danger on the health thresholds, including both arms of Totality', () => {
  const cast = { form: 'devourer', origin: [.5, 21, .5], aim: [.5, 21, 10.5] };
  const hits = (x, z) => insideCast({ mark: cast.aim, cast }, { x, y: 21, z });
  for (const [hp, stage] of [[28001, 1], [28000, 2], [14001, 2], [14000, 3]]) {
    cast.stage = finalStage(hp, 42000);
    expect(cast.stage).toBe(stage);
    expect(castShapes(cast)).toHaveLength(stage);
    expect(hits(.5, 10.5)).toBe(true);
    expect(hits(.5, 25)).toBe(stage >= 2);
    expect(hits(25, 10.5)).toBe(stage === 3);
    expect(hits(6.5, 16.5)).toBe(false);
  }
});

test('the plinth alone hides players, shared waves stop at ten, the runner ignores everyone', () => {
  const { a, b, advance, sea } = orbit();
  const boss = a.encounters.actors.find(v => v.species.final);
  const guard = b.encounters.actors.find(v => v.species.sentinel);
  const imps = () => a.encounters.actors.filter(v => v.alive && v.species.summon);
  expect(a.isSanctuary(.5, 28.5)).toBe(true);
  expect(a.isSanctuary(-10, 36)).toBe(false);
  expect(boss.cast).toBeNull();
  aim(a, boss);
  expect(a.encounters.target()).toBe(boss);
  expect(a.mine(.05)).toBe(true);
  expect(a.message).toContain('Leave the sanctuary');
  const start = { ...guard };
  advance(.05);
  expect(Math.hypot(guard.x - start.x, guard.z - start.z) / .05).toBeCloseTo(9.5);
  expect(guard.winding).toBeFalsy();
  Object.assign(a.state.player, { x: -40, z: -12 });
  advance(1);
  expect(boss.castTarget).toBe(a);
  a.state.player.z = 33;
  a.state.player.x = .5;
  advance(boss.cast.impactAt);
  expect(a.state.player.health).toBe(100);
  Object.assign(a.state.player, { x: -40, z: -12 });
  advance(10);
  advance(30.999);
  expect(imps()).toHaveLength(0);
  a.state.player.health = 50000;
  for (let i = 1; i <= 6; i++) {
    advance(1 + 30 * i);
    expect(imps()).toHaveLength(Math.min(2 * i, 10));
  }
  const imp = imps()[0], x = imp.x;
  advance(191);
  expect(imp.x).toBeLessThan(x);
  const before = a.state.player.health;
  Object.assign(a.state.player, { x: imp.x, z: imp.z + 1 });
  advance(192);
  expect(imp.winding).toBe(true);
  advance(193);
  expect(a.state.player.health).toBeLessThan(before);
  expect(b.state.player.health).toBe(100);
  expect(shoot(a, imp.id, true)).toBe(1);
  expect(imps()).toHaveLength(9);
  advance(211);
  expect(imps()).toHaveLength(10);
  expect(b.state.quest.circuit.finalHit).toBe(false);
  a.state.player.health = 100;
  State.decode(sea.checkpoint());
});

test('no difficulty can bypass the runner, including at its exact return or after a restart', () => {
  const { a, b, sea, advance, clock } = orbit();
  b.state.difficulty = 'easy';
  for (const g of [a, b]) expect(shoot(g, 'devourer:0')).toBe(0);
  expect(shoot(a, 'sunEater:0', true)).toBe(1);
  expect(a.state.quest.circuit.finalHit).toBe(false);
  expect(shoot(b, 'devourer:0')).toBeGreaterThan(0);
  const raw = sea.checkpoint();
  const restarted = new Simulation(State.decode(raw), () => clock.now);
  const v = restarted.connect(bob);
  restarted.wildlife(.05);
  expect(shoot(v, 'devourer:0')).toBeGreaterThan(0);
  // A swing on the 24-hour boundary cannot use yesterday's exposure.
  clock.now += day;
  shoot(v, 'devourer:0');
  expect(v.state.expedition.creatures['devourer:0']).toEqual({ health: 42000, recoveryAt: 0 });
  expect(v.state.expedition.creatures['sunEater:0'].health).toBe(1500);
  expect(v.state.quest.circuit.finalHit).toBe(false);
  State.decode(restarted.checkpoint());
  clock.now -= day;
  advance(25);
  expect(shoot(b, 'devourer:0')).toBe(0);
  clock.now += day;
  sea.refreshRecoveries();
  expect(b.state.quest.circuit.finalHit).toBe(false);
  expect(b.state.expedition.creatures['devourer:0'].health).toBe(42000);
  State.decode(sea.checkpoint());
});

test('only boss damage earns a vault, including one point, with a retryable key and permanent access', () => {
  const { a, b, sea, clock } = orbit();
  expect(shoot(b, 'devourer:0')).toBe(0);
  expect(shoot(b, 'sunEater:0', true)).toBe(1);
  expect(shoot(a, 'devourer:0', true)).toBe(1);
  expect(b.state.quest.circuit.vault).toBe(false);
  expect(use(b, b.world.gates[1])).toBe(false);
  expect(use(a, a.world.gates[1])).toBe(true);
  const key = a.world.wayCaches.find(site => site.id === 'solarKey');
  const stock = a.state.inventory;
  a.state.inventory = { log: 12000, stone: 12000 };
  expect(use(a, key.chest)).toBe(false);
  expect(a.state.quest.finds).not.toContain('solarKey');
  a.state.inventory = stock;
  expect(use(a, key.chest)).toBe(true);
  expect(a.transfer('0,21,0', 'underworldKey', 1, true)).toBe(false);
  expect(a.state.inventory.underworldKey).toBe(1);
  clock.now += 300000;
  sea.wildlife(.05);
  expect(b.state.expedition.creatures['devourer:0'].health).toBe(42000);
  expect(use(a, a.world.gates[0])).toBe(true);
  expect(use(a, a.world.gates[1])).toBe(true);
  expect(use(a, key.chest)).toBe(false);
  State.decode(sea.checkpoint());
});

test('shortcuts, absent seals, forged contributors and impossible clocks cannot skip the hunt', () => {
  for (const realm of ['ruin', 'treasury', 'hollow']) expect(validAction({ op: 'shortcut', realm })).toBe(false);
  const { a, b, sea } = orbit();
  expect(use(a, a.world.gates[0])).toBe(true);
  a.state.quest.circuit.clears.pop();
  expect(use(a, a.world.gates.at(-1))).toBe(false);
  expect(a.state.realm).toBe('hub');
  expect(shoot(b, 'sunEater:0', true)).toBe(1);
  expect(shoot(b, 'devourer:0')).toBeGreaterThan(0);
  const raw = sea.checkpoint();
  State.decode(raw);
  for (const change of [
    s => { s.crew[0].data.realm = 'ruin'; },
    s => { s.crew[0].data.quest.circuit.finalHit = true; },
    s => { s.crew[1].data.quest.circuit.finalHit = false; },
    s => { s.crew[1].data.inventory.underworldKey = 1; },
    s => { s.ruin.expedition.nextWave = s.time + 31; },
    s => { s.ruin.expedition.creatures['sunEater:0'].respawn = s.time + 26; },
    s => { s.ruin.expedition.creatures['cinders:10'] = { health: 1, respawn: 0 }; },
    s => { s.hollow.edits['0,0'] = [[12 * 256, 0]]; }
  ]) {
    const save = JSON.parse(raw);
    change(save);
    expect(() => State.validate(save)).toThrow();
  }
});

function victory() {
  const { a, b, sea, clock } = orbit();
  expect(use(a, a.world.gates[1])).toBe(false);
  shoot(a, 'sunEater:0', true);
  a.state.hotbar[0] = null;
  expect(shoot(a, 'devourer:0')).toBeGreaterThanOrEqual(1);
  a.state.hotbar[0] = 'voidBow';
  sea.disconnect(alice);
  expect(shoot(b, 'devourer:0', true)).toBe(1);
  const restart = new Simulation(State.decode(sea.checkpoint()), () => clock.now);
  const first = restart.connect(alice), second = restart.connect(bob);
  for (const g of [first, second]) {
    expect(g.state.quest.circuit.vault).toBe(true);
    expect(use(g, g.world.gates[1])).toBe(true);
    for (const site of g.world.wayCaches) {
      expect(use(g, site.chest, -Math.sign(site.x))).toBe(true);
      expect(use(g, site.chest, -Math.sign(site.x))).toBe(false);
    }
    expect(use(g, g.world.gates[0])).toBe(true);
    expect(g.isSanctuary(g.state.player.x, g.state.player.z)).toBe(true);
    g.returnCamp();
  }
  return { a: first, b: second, sea: restart, clock };
}

test('one earned key opens Sunwake for both contributors and a brand new sailor across ZIP restore', () => {
  const { a, b, sea, clock } = victory();
  const gate = W.realms.sunwake.gate;
  const fresh = sea.connect(carol);
  expect(use(fresh, gate)).toBe(false);
  expect(use(a, gate)).toBe(true);
  expect(a.state.inventory.underworldKey).toBeUndefined();
  expect(sea.frame(fresh, sea.takeDelta()).self.underworldOpen).toBe(true);
  expect(use(b, gate)).toBe(true);
  expect(b.state.inventory.underworldKey).toBe(1);
  expect(use(fresh, gate)).toBe(true);
  expect(fresh.state.quest.restored).toBe(false);
  expect(fresh.state.base).toBeNull();
  for (const site of fresh.world.gates.slice(1)) expect(use(fresh, site)).toBe(false);
  const raw = sea.checkpoint();
  expect(readArchive(archive(raw), clock.now)).toBe(raw);
  const restart = new Simulation(State.decode(raw), () => clock.now);
  const guest = restart.connect(carol);
  expect(use(guest, guest.world.gates[0])).toBe(true);
  expect(guest.world.realm).toBe('home');
  expect(guest.atCauseway()).toBe(false);
  expect(use(guest, gate)).toBe(true);
  clock.now += 300000;
  restart.refreshRecoveries();
  State.decode(restart.checkpoint());
  for (const change of [
    s => { s.underworldOpen = false; },
    s => { s.crew[1].data.inventory.underworldKey = 0; },
    s => { s.crew[2].data.realm = 'treasury'; },
    s => { s.crew[2].data.quest.circuit.finalHit = true; },
    s => { s.crew[2].data.quest.circuit.vault = true; },
    s => { s.hollow.edits['0,0'] = [[79 * 256, 0]]; },
    s => { s.hollow.expedition.seams['0,21,0'] = 20; }
  ]) {
    const save = JSON.parse(raw);
    change(save);
    expect(() => State.validate(save)).toThrow();
  }
});

test('v14 migrates without inventing unlocks or allowing the old archive in v15', () => {
  const g = understory();
  expect(use(g, g.world.gates[1])).toBe(true);
  face(g, [0, 21, 36]);
  expect(g.sea.action(g, { op: 'summon', boss: 'thorn', replace: null }).ok).toBe(true);
  g.state.expedition.creatures['bout-thorn:0'].health--;
  g.state.quest.circuit.arenaHit = true;
  const raw = g.sea.checkpoint();
  const old = beforeDescent(JSON.parse(raw));
  expect(State.decode(JSON.stringify(old))).toEqual(JSON.parse(raw));
  expect(() => readArchive(archive(JSON.stringify(old)), Date.now())).toThrow();
  old.crew[0].data.quest.circuit.wins = ['void'];
  expect(() => State.validate(old)).toThrow();
});

test('a fresh miner can dig below sea level, with no shells, fishing or boats underground', () => {
  const { a, sea } = victory();
  expect(use(a, W.realms.sunwake.gate)).toBe(true);
  const miner = sea.connect(carol);
  expect(use(miner, W.realms.sunwake.gate)).toBe(true);
  const s = miner.state, p = s.player;
  miner.give({ woodPick: 1, rod: 1, raft: 1 });
  s.hotbar[0] = 'woodPick';
  Object.assign(p, { x: .5, y: 21.01, z: 135.5, yaw: 0, pitch: -1.48 });
  for (let y = 20; y >= D.C.sea - 1; y--) {
    expect(miner.target()).toMatchObject({ x: 0, y, z: 135 });
    expect(miner.mine(4)).toBe(true);
    p.y = y + .01;
  }
  expect(s.inventory.hollowRock).toBeGreaterThan(0);
  expect(miner.world.waterAt(p.x, p.y, p.z)).toBe(false);
  for (const id of ['woodPick', 'rod', 'raft']) {
    s.hotbar[0] = id;
    expect(sea.action(miner, { op: 'use' }).ok).toBe(false);
  }
  expect(s.inventory.shell).toBeUndefined();
  expect(miner.fishing).toBe(0);
  expect(miner.launchBoat('raft')).toBe(false);
  expect(s.boats).toEqual([]);
  State.decode(sea.checkpoint());
});

test('geodes use real rays and owned picks, share cooldowns and award personal records only after inventory success', () => {
  const { a, b, sea, clock } = victory();
  for (const g of [a, b]) {
    use(g, W.realms.sunwake.gate);
    face(g, [-5, 21, 118]);
  }
  const pack = a.state.inventory;
  a.state.hotbar[0] = 'woodPick';
  expect(a.mine(10)).toBe(false);
  a.state.hotbar[0] = 'ironPick';
  a.state.inventory = { ironPick: 1, log: 11999, stone: 12000 };
  expect(a.mine(10)).toBe(false);
  expect(a.state.expedition.seams).toEqual({});
  expect(sea.mining.current()).toBeNull();
  a.state.inventory = pack;
  b.state.hotbar[0] = 'ironPick';
  const random = jest.spyOn(Math, 'random').mockReturnValue(0);
  try {
    expect(a.mine(.05)).toBe(false);
    expect(a.mine(2)).toBe(true);
    expect(b.mine(2)).toBe(false);
    const other = sea.frame(b, sea.takeDelta());
    expect(other.self.prospecting.today.emberOpal).toMatchObject({ number: 1, mm: 9 });
    expect(other.self.homestead.stones).toEqual({});
    expect(other.recordFlash).toBeUndefined();
    expect(sea.frame(a, sea.takeDelta()).recordFlash).toMatchObject({ id: 'emberOpal', mm: 9 });
    expect(sea.derby.current()).toBeNull();
    sea.time = a.state.time = b.state.time = D.descent.refill;
    expect(b.mine(2)).toBe(true);
    expect(sea.mining.current().today.emberOpal.number).toBe(1);
    for (const [i, id] of D.descent.pools.hollow.entries()) {
      const [x, z] = D.descent.seams[i + 1];
      face(a, [x, 21, z]);
      random.mockReturnValueOnce((i + .5) / 4).mockReturnValueOnce(.99999);
      expect(a.mine(2)).toBe(true);
      expect(a.state.homestead.stones[id]).toBe(D.descent.stones[id][3]);
    }
  } finally { random.mockRestore(); }
  const raw = sea.checkpoint();
  clock.now += day;
  const next = new Simulation(State.decode(raw), () => clock.now);
  const winner = next.connect(alice), loser = next.connect(bob);
  const desk = [3, 21, 145];
  expect(use(loser, desk)).toBe(false);
  const inventory = winner.state.inventory;
  winner.state.inventory = { log: 12000, stone: 12000 };
  expect(use(winner, desk)).toBe(false);
  winner.state.inventory = inventory;
  const before = inventory.crystal;
  expect(use(winner, desk)).toBe(true);
  expect(winner.state.inventory.crystal).toBe(before + D.descent.reward.crystal * 4);
  expect(use(winner, desk)).toBe(false);
  const paid = next.checkpoint();
  for (const change of [
    s => { s.mining.paid.push(1); },
    s => { s.mining.yesterday.emberOpal.number = 2; },
    s => { s.crew[0].data.homestead.stones.emberOpal = 77; },
    s => { s.mining.yesterday.fish = { number: 1, mm: 100 }; }
  ]) {
    const save = JSON.parse(paid);
    change(save);
    expect(() => State.validate(save)).toThrow();
  }
  clock.now += day;
  expect(next.mining.current()).toBeNull();
});

test('stone recipes, local pads and ordinary cave predators work in the shared tunnels', () => {
  const { a, b, sea } = victory();
  for (const g of [a, b]) expect(use(g, W.realms.sunwake.gate)).toBe(true);
  const s = a.state, p = s.player;
  const place = (id, x, z) => {
    Object.assign(p, { x: x + .5, y: 21.01, z: z + 2.5, yaw: 0, pitch: -Math.atan2(1.63, 2) });
    s.hotbar[0] = id;
    expect(a.target().prev).toEqual([x, 21, z]);
    return a.place();
  };
  a.give({ glassKiln: 1, artisans: 1, voidPortal: 1, hollowRock: 16,
    ghostJade: 2, deepIolite: 2, starSpinel: 1, emberOpal: 1, glass: 2 });
  expect(place('glassKiln', -2, 137)).toBe(true);
  expect(place('artisans', 2, 137)).toBe(true);
  expect(a.craft('hollowPortal', 2)).toBe(true);
  expect(a.craft('gemheartLamp')).toBe(true);
  expect(place('voidPortal', 0, 136)).toBe(false);
  expect(place('hollowPortal', 0, 136)).toBe(true);
  expect(place('hollowPortal', -5, 128)).toBe(true);
  expect(b.portalStops()).toEqual(['0,21,136', '-5,21,128']);
  Object.assign(b.state.player, { x: .5, y: 21.18, z: 136.5 });
  expect(b.travelPortal('-5,21,128')).toBe(true);
  expect(b.state.player.z).toBe(128.5);
  for (const [i, name] of ['Prism bat', 'Basalt crab'].entries()) {
    const [x, y, z] = a.world.habitats[i].posts[0];
    Object.assign(p, { x: x + .5, y, z: z + 1.5 });
    sea.wildlife(.05);
    const enemy = a.encounters.actors.find(v => v.species.name === name && v.winding);
    expect(enemy).toBeDefined();
    const hp = p.health;
    sea.time += 1;
    s.time = sea.time;
    sea.wildlife(.05);
    expect(p.health).toBeLessThan(hp);
  }
  State.decode(sea.checkpoint());
});

test.each([0, 741092, 2147483647])('cave %i has reachable chambers and edited tunnels at the current elevation, never the roof', seed => {
  const world = new W.World(seed, {}, undefined, 'hollow');
  expect(world.waterAt(1, 1, 1)).toBe(false);
  expect(world.habitats.every(h => h.enemies && !h.species.guardian)).toBe(true);
  expect(world.gates.filter(g => g.future)).toHaveLength(2);
  const queue = [[0, 147]], seen = new Set(['0,147']);
  for (const [x, z] of queue) {
    for (const [u, v] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) {
      const key = u + ',' + v;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!world.solid(u, 21, v) && !world.solid(u, 22, v) && world.solid(u, 20, v)) queue.push([u, v]);
    }
  }
  const walked = new Set(queue.map(point => point.join(',')));
  for (const [x, z] of [...D.descent.seams, ...world.gates.map(g => [g.x, g.z])]) {
    expect(walked.has([x, z + 2].join(','))).toBe(true);
    expect(world.get(x, 0, z)).toBe(D.ids.bedrock);
    expect(world.get(x, 79, z)).toBe(D.ids.bedrock);
  }
  expect(world.set(40, 79, 40, 0)).toBe(false);
  expect(world.set(40, 0, 40, 0)).toBe(false);
  expect(world.set(198, 21, 0, 0)).toBe(false);
  expect(world.get(198, 21, 0)).toBe(D.ids.bedrock);
  expect(world.set(3, 21, 145, 0)).toBe(false);
  expect(world.set(-5, 21, 118, 0)).toBe(false);
  const chart = new LocalChart(world, 16);
  const sample = level => [...chart.raster(40, 40, level).data.slice(544, 547)];
  const wall = sample(10);
  for (const y of [10, 11]) expect(world.set(40, y, 40, 0)).toBe(true);
  chart.invalidate(40, 40);
  expect(sample(10)).not.toEqual(wall);
  expect(sample(11)).toEqual(wall);
  expect(world.mapColumn(0, 147).color).not.toBe(world.mapColumn(190, 0).color);
}, 30000);
