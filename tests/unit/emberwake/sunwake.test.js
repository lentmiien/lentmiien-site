'use strict';

const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const State = require('../../../services/emberwake/state');
const { Simulation } = require('../../../services/emberwake/simulation');
const { validAction } = require('../../../services/emberwake/protocol');
const { alice, face, use } = require('./lateVoyage');

const bob = 'b'.repeat(24);
const { sunwake } = W.realms;
const gate = sunwake.gate;
const { x, y, z } = gate;
const shell = { x: -114, y: 25, z: 45 };

test.each([0, 123, 741092, 2147483647])('Sunwake %i has a dry, walkable descent above the old cave', seed => {
  const sea = new Simulation(State.initial(seed)), g = sea.connect(alice);
  const world = sea.world, p = g.state.player;
  expect(gate).toMatchObject({ x: D.islands[0].x, z: D.islands[0].z, destination: { realm: 'hollow' } });
  expect(world.surfaceHeight(x, z + 5)).toBe(y - 1);
  expect(world.mapColumn(x, z + 5).h).toBe(y - 1);
  expect(world.get(x, y, z)).toBe(D.ids.reachGate);
  expect(world.get(shell.x, shell.y, shell.z)).toBe(D.ids.relic);
  expect(world.get(shell.x - 5, shell.y, shell.z - 5)).toBe(D.ids.sandstone);
  expect(world.get(-119, 5, 83)).toBe(D.ids.relic);
  const old = world.surfaceHeight(-133, 55) + 1;
  expect(world.get(-133, old, 55)).not.toBe(D.ids.relic);
  for (const [u, v] of [[-4, 12], [1, 12], [4, 12]]) {
    const [lo, hi] = W.caveColumn(x + u, z + v, world.networks);
    expect(world.get(x + u, lo, z + v)).toBe(0);
    expect(world.get(x + u, hi - 1, z + v)).toBe(0);
    expect(world.solid(x + u, hi, z + v)).toBe(true);
  }
  // No equipment, jump or teleport. Gravity and blocking are the actual game rules.
  Object.assign(p, { x: x + .5, z: z + 26.5, y: 26.01, yaw: 0, pitch: .25 });
  for (let n = 0; n < 115; n++) g.step({ forward: true }, .05);
  expect(p.y).toBeCloseTo(y, 1);
  expect(p.z).toBeGreaterThan(z + 1);
  expect(p.z).toBeLessThan(z + 2);
  expect(sunwake.doorAt(g.target())).toBe(true);
  for (let n = 0; n < 110; n++) g.step({ back: true }, .05);
  expect(p.z).toBeGreaterThan(z + 26);
  expect(p.y).toBeGreaterThanOrEqual(26);
  expect(p.health).toBe(100);
});

test('both door leaves and the keystone can only report the lock, even to a veteran', () => {
  const sea = new Simulation(State.initial(123)), g = sea.connect(alice);
  const { player, quest } = g.state;
  expect(gate.destination.realm).toBe('hollow');
  expect(W.realms.names.underworld).toBeUndefined();
  expect(W.realms.opponent('void').species.form).toBe('king');
  expect(W.realms.gates.hub.find(g => g.id === 'devourer').destination.realm).toBe('ruin');
  expect(use(g, gate)).toBe(false);
  expect(g.message).toMatch(/Locked.*Devourer.*whole crew/);
  g.world.set(100, 61, 0, D.ids.baseMarker);
  g.state.base = '100,61,0';
  g.state.placed[g.state.base] = D.ids.baseMarker;
  delete g.state.inventory.baseMarker;
  Object.assign(quest, { restored: true, wayfinder: true });
  quest.circuit.wins = [...W.realms.areas];
  quest.circuit.clears = [...W.realms.areas];
  g.give({ plank: 3 });
  g.state.hotbar[0] = 'plank';
  const before = structuredClone({ quest, inventory: g.state.inventory });
  for (const u of [-3, 0, 3]) {
    Object.assign(player, { x: x + u + .5, y: y + .01, z: z + 5.5, yaw: 0, pitch: .36 });
    expect(g.target()).toMatchObject({ x: x + u, y: y + 3, z, id: D.ids.coalGlass });
    expect(sea.action(g, { op: 'use' })).toEqual({ ok: false, message: gate.hint, chest: null });
    expect(g.mine(3)).toBe(false);
    expect(g.place()).toBe(false);
    expect(g.atCauseway()).toBe(false);
    expect(g.shortcut('reach')).toBe(false);
    expect(g.state.realm).toBe('home');
  }
  expect({ quest, inventory: g.state.inventory }).toEqual(before);
  player.z = z + 10.5;
  expect(sea.action(g, { op: 'use' }).message).not.toBe(gate.hint);
  expect(validAction({ op: 'use', gate: 'underworld' })).toBe(false);
  expect(validAction({ op: 'shortcut', realm: 'underworld' })).toBe(false);
  expect(g.world.set(x + 4, 79, z + 26, D.ids.brick)).toBe(false);
  expect(g.world.set(x + 5, 79, z + 26, D.ids.brick)).toBe(true);
});

test('the relocated shell pays each finder once and is independent of the underground tablet', () => {
  const sea = new Simulation(State.initial(123));
  expect(sea.treasures).toContainEqual({ x: shell.x + .5, z: shell.z + .5 });
  expect(sea.treasures).not.toContainEqual({ x: -132.5, z: 55.5 });
  for (const g of [sea.connect(alice), sea.connect(bob)]) {
    expect(use(g, shell)).toBe(true);
    expect(g.message).toContain('The Listening Shell');
    expect(use(g, shell)).toBe(true);
    expect(g.state.inventory).toMatchObject({ pearl: 2, shell: 4 });
    expect(g.state.secrets).toEqual(['tropic']);
    expect(use(g, [-119, 5, 83])).toBe(true);
    expect(g.message).toContain('Singing Rain Chamber');
    expect(g.state.caveFinds).toEqual(['tropic']);
    expect(g.state.inventory.pearl).toBe(3);
  }
  const next = new Simulation(State.decode(sea.checkpoint())).connect(alice);
  use(next, shell);
  expect(next.state.inventory.pearl).toBe(3);
});

function oldCrew() {
  const sea = new Simulation(State.initial(123));
  const g = sea.connect(alice);
  g.state.secrets.push('tropic');
  sea.connect(bob);
  const save = State.decode(sea.checkpoint());
  require('./legacy').beforeDescent(save);
  save.version = 13;
  for (const id of Object.keys(D.orrery.routes)) delete save[id];
  for (const { data } of save.crew) {
    data.quest.circuit.deltaHit = false;
    delete data.quest.circuit.hunts;
  }
  return save;
}
function edit(save, x, y, z, id) {
  const chunk = [Math.floor(x / 16), Math.floor(z / 16)].join(',');
  (save.edits[chunk] ||= []).push([y * 256 + (z & 15) * 16 + (x & 15), id]);
}

test('v13 fits the gate once, keeping offshore berths, loose storage, receipts and divers', () => {
  const old = oldCrew();
  const [a, b] = old.crew.map(r => r.data);
  Object.assign(a.player, { x: x + .5, y: 30.01, z: z + 3.5 });
  Object.assign(b.player, { x: x + .5, y: 9.01, z: z + 12.5 });
  edit(old, -257, 16, 150, D.ids.plank);
  old.homeLayout = W.realms.homeLayout(old.edits, []);
  expect(old.homeLayout[0]).not.toEqual([0, 0]);
  edit(old, x, y, z, 0);
  edit(old, x, 30, z + 9, D.ids.chest);
  const chest = W.key(x, 30, z + 9);
  old.placed[chest] = D.ids.chest;
  old.harvests['chest:' + chest] = { log: 7 };
  edit(old, shell.x, shell.y, shell.z, 0);
  edit(old, shell.x + 4, shell.y, shell.z, D.ids.glass);
  old.placed[W.key(shell.x + 4, shell.y, shell.z)] = D.ids.glass;
  edit(old, x - 1, y + 3, z + 6, D.ids.glass);
  old.placed[W.key(x - 1, y + 3, z + 6)] = D.ids.glass;
  old.facings[W.key(x - 1, y + 3, z + 6)] = 2;
  const before = structuredClone(old);
  const upgraded = State.validate(old);
  expect(old).toEqual(before);
  expect(upgraded.homeLayout).toEqual(before.homeLayout);
  expect(upgraded.homeLayout).toHaveLength(4);
  expect(upgraded.crew[1].data.player).toEqual(before.crew[1].data.player);
  const sea = new Simulation(upgraded), g = sea.connect(alice);
  expect(sea.world.get(-257, 16, 150)).toBe(D.ids.plank);
  expect(sea.world.gates[0].x).toBe(-257 + old.homeLayout[0][0]);
  expect(sea.world.gates[1]).toEqual(gate);
  expect(sea.world.get(x, y, z)).toBe(D.ids.reachGate);
  expect(g.state.player).toMatchObject({ x: x + .5, y: y + .01, z: z + 7.5 });
  expect(sea.world.get(shell.x + 4, shell.y, shell.z)).toBe(D.ids.glass);
  const [rotated] = Object.keys(upgraded.facings);
  expect(sea.world.get(...W.decodeKey(rotated))).toBe(D.ids.glass);
  expect(upgraded.facings[rotated]).toBe(2);
  const moved = Object.keys(upgraded.placed).find(key => upgraded.placed[key] === D.ids.chest);
  expect(moved).not.toBe(chest);
  expect(sea.world.get(...W.decodeKey(moved))).toBe(D.ids.chest);
  expect(upgraded.harvests).toEqual({ ['chest:' + moved]: { log: 7 } });
  use(g, shell);
  expect(g.state.inventory.pearl).toBeUndefined();
  face(g, gate);
  const reloaded = State.decode(sea.checkpoint());
  expect(reloaded.crew[0].data.player).toEqual(g.state.player);
  expect(State.decode(State.encode(reloaded))).toEqual(reloaded);
});

test('malformed old edits are rejected before clearing and current saves cannot alter the gate', () => {
  const old = oldCrew();
  edit(old, x, y, z, 0);
  edit(old, x, y, z, 0);
  expect(() => State.validate(old)).toThrow();
  for (const [u, v] of [[0, 0], [-8, 0], [4, 26]]) {
    const live = State.initial(123);
    edit(live, x + u, 78, z + v, 0);
    expect(() => State.validate(live)).toThrow();
  }
  const forged = State.initial(123);
  forged.underworldOpen = true;
  expect(() => State.validate(forged)).toThrow();
});
