'use strict';
const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const { shapes } = require('../../../multiplayer/emberwake/js/mesher');
const State = require('../../../services/emberwake/state');
const { Simulation } = require('../../../services/emberwake/simulation');
const { validAction } = require('../../../services/emberwake/protocol');
const { beforeUnderstory } = require('./legacy');

const alice = 'a'.repeat(24), bob = 'b'.repeat(24), cara = 'c'.repeat(24);
const collect = g => g.sea.action(g, { op: 'claimMiniature' }).ok;

// A flat temporary backing lets the real placement ray reach each pixel.
function build(g, plan, index) {
  const [dx, dz] = [[1, 0], [0, -1], [-1, 0], [0, 1]][index % 4];
  const before = g.sea.statues;
  expect(g.give(plan.cost)).toBe(true);
  for (const { x: u, y: v, key } of plan.cells) {
    const x = 95 + u * dx, z = 15 + u * dz + index * 18, y = 65 + v;
    expect(g.sea.statues).toBe(before);
    expect(g.world.set(x + dz, y, z - dx, D.ids.dirt)).toBe(true);
    Object.assign(g.state.player, { x: x + .5 - 3 * dz, y: y - 1.12, z: z + .5 + 3 * dx,
      yaw: Math.atan2(-dz, dx), pitch: 0 });
    g.state.hotbar[0] = key;
    expect(g.target().prev).toEqual([x, y, z]);
    expect(g.sea.action(g, { op: 'place' }).ok).toBe(true);
  }
  expect(g.sea.statues).toBe(before + 1);
}

test('shipped statue rewards keep their IDs, usable anchors, materials and miniature models', () => {
  expect(D.statues.slice(0, 4).map(plan => [plan.reward, D.ids[plan.reward]])).toEqual([
    ['littlePick', 549], ['littleSloop', 550], ['littleCap', 551], ['littleMoth', 552]
  ]);
  expect(D.statues[0].cost).toEqual({ stone: 13, plank: 5 });
  expect(new Set(D.statues.map(plan => plan.reward)).size).toBe(D.statues.length);
  for (const plan of D.statues) {
    expect(plan.rows.every(row => row.length === plan.rows[0].length)).toBe(true);
    expect(plan.cells.some(cell => cell.y === 0)).toBe(true);
    expect(D.items[plan.reward]).toMatchObject({ category: 'art', quality: 25, rotatable: true });
    expect(shapes[plan.reward]).toHaveLength(plan.cells.length + 2);
    for (const key of Object.keys(plan.cost)) {
      expect(State.carry(key)).toBe(true);
      expect(D.items[key].block).toBeGreaterThan(0);
      expect(D.blocks[D.items[key].block].generatedOnly).toBeFalsy();
    }
  }
});

test('an existing sailor can miss the entire update and still collect, a brand new sailor cannot', () => {
  const old = new Simulation(State.initial(321));
  old.connect(alice);
  old.connect(bob);
  const upgraded = new Simulation(State.validate(beforeUnderstory(JSON.parse(old.checkpoint()))));
  build(upgraded.connect(alice), D.statues[0], 0);
  const saved = new Simulation(State.decode(upgraded.checkpoint()));
  expect(collect(saved.connect(cara))).toBe(false);
  expect(collect(saved.connect(bob))).toBe(true);
  saved.disconnect(bob);
  expect(collect(saved.connect(bob))).toBe(false);
});

test('all four orientations, absent crew, late arrivals, full packs, dismantling and one-time prizes across checkpoints', () => {
  let sea = new Simulation(State.initial(770)), g = sea.connect(alice);
  sea.connect(bob);
  sea.disconnect(bob);
  expect(collect(g)).toBe(false);
  build(g, D.statues[0], 0);
  const late = sea.connect(cara);
  expect(collect(late)).toBe(false);
  expect(late.state.quest.nextMiniature).toBe(1);
  // Remove a required block before anybody collects.
  const hit = g.target();
  expect(hit.id).toBe(D.ids.plank);
  expect(g.mine(10)).toBe(true);
  expect(g.world.get(hit.x, hit.y, hit.z)).toBe(0);
  sea = new Simulation(State.decode(sea.checkpoint()));
  g = sea.connect(alice);
  const b = sea.connect(bob), c = sea.connect(cara);
  const prior = b.state.inventory;
  b.state.inventory = { stone: 12000, plank: 12000 };
  expect(collect(b)).toBe(false);
  expect(b.state.quest.nextMiniature).toBe(0);
  b.state.inventory = prior;
  expect(collect(b)).toBe(true);
  expect(collect(b)).toBe(false);
  expect(collect(c)).toBe(false);
  for (let index = 1; index < D.statues.length; index++) build(g, D.statues[index], index);
  for (const [i, plan] of D.statues.entries()) {
    expect(collect(g)).toBe(true);
    if (i > 0) expect(collect(c)).toBe(true);
    expect(g.state.inventory[plan.reward]).toBe(1);
    expect(c.state.inventory[plan.reward]).toBe(i === 0 ? undefined : 1);
  }
  expect(collect(c)).toBe(false);
  expect(collect(g)).toBe(false);
  const save = State.decode(sea.checkpoint());
  expect(save.statues).toBe(D.statues.length);
  expect(() => State.validate({ ...save, statues: save.statues + 1 })).toThrow();
  save.crew[1].data.quest.nextMiniature = -1;
  expect(() => State.validate(save)).toThrow();
});

test('only matching player placements on one chart count, including at a negative seam', () => {
  const sea = new Simulation(State.initial(77)), g = sea.connect(alice);
  const { cells } = D.statues[0], last = cells.at(-1);
  for (const { x, y, key } of cells) g.state.placed[W.key(x - 17, y + 61, -16)] = D.ids[key];
  const pos = [last.x - 17, last.y + 61, -16];
  const other = W.key(-16, 66, -16);
  sea.realms.reach.shared.placed[other] = D.ids.stone;
  g.state.placed[other] = D.ids.sand;
  sea.checkStatue(g, ...pos);
  expect(sea.statues).toBe(0);
  delete g.state.placed[other];
  sea.checkStatue(g, ...pos);
  expect(sea.statues).toBe(0);
  g.state.placed[other] = D.ids.stone;
  sea.checkStatue(g, ...pos);
  sea.checkStatue(g, ...pos);
  expect(sea.statues).toBe(1);
});

test('signals are ephemeral, same-chart, rate limited and anchored by the server', () => {
  let now = 5000;
  const sea = new Simulation(State.initial(22), () => now);
  const a = sea.connect(alice), b = sea.connect(bob);
  const frame = () => sea.frame(b, sea.takeDelta(), 0);
  for (const op of ['signal', 'claimMiniature']) {
    expect(validAction({ op })).toBe(true);
    for (const data of [{ x: 1 }, { user: bob }, { reward: 'lastHorizon' }, { index: 0 }])
      expect(validAction({ op, ...data })).toBe(false);
  }
  expect(sea.action(a, { op: 'signal' }).ok).toBe(true);
  expect(sea.action(a, { op: 'signal' }).ok).toBe(false);
  const [point] = frame().signals;
  expect(point).toEqual({ number: 1, name: 'Kingfisher', color: expect.any(String), seconds: 60,
    x: Math.floor(a.state.player.x), y: Math.floor(a.state.player.y), z: Math.floor(a.state.player.z) });
  a.state.player.x += 3;
  expect(frame().signals).toEqual([point]);
  expect(sea.checkpoint()).not.toContain('signal');
  sea.enterRealm(b, 'reach');
  expect(frame().signals).toEqual([]);
  sea.enterRealm(b, 'home');
  now += 60000;
  expect(frame().signals).toEqual([]);
  expect(sea.action(a, { op: 'signal' }).ok).toBe(true);
  sea.enterRealm(a, 'reach');
  expect(frame().signals).toEqual([]);
});

test('peers see the latest flare first, update its location after ten seconds and lose it on sign-off', () => {
  let now = 5000;
  const sea = new Simulation(State.initial(22), () => now);
  const a = sea.connect(alice), b = sea.connect(bob), c = sea.connect(cara);
  const fire = g => sea.action(g, { op: 'signal' }).ok;
  const signals = () => sea.frame(c, sea.takeDelta(), 0).signals;
  expect(fire(a)).toBe(true);
  now++;
  expect(fire(b)).toBe(true);
  expect(signals().map(f => f.number)).toEqual([2, 1]);
  now += 9998;
  a.state.player.x += 10;
  expect(fire(a)).toBe(false);
  now++;
  expect(fire(a)).toBe(true);
  expect(signals().map(f => f.number)).toEqual([1, 2]);
  expect(signals()[0].x).toBe(Math.floor(a.state.player.x));
  sea.disconnect(alice);
  expect(signals().map(f => f.number)).toEqual([2]);
});
