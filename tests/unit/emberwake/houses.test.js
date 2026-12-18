const D = require('../../../multiplayer/emberwake/js/data');
const G = require('../../../multiplayer/emberwake/js/game');
const M = require('../../../multiplayer/emberwake/js/mesher');
const catalog = require('../../../multiplayer/emberwake/js/house-catalog');
const { key } = require('../../../multiplayer/emberwake/js/world');
const State = require('../../../services/emberwake/state');
const { Simulation } = require('../../../services/emberwake/simulation');

const B = D.ids, base = key(100, 61, 0);
function cottage(x0 = 103) {
  const placed = { [base]: B.baseMarker }, facings = {};
  function put(x, y, z, id, turns = 0) {
    const k = key(x0 + x, y + 60, z);
    placed[k] = id;
    if (turns) facings[k] = turns;
  }
  for (let z = 0; z <= 4; z++) for (let x = 0; x <= 4; x++) {
    put(x, 0, z, B.parquet);
    const end = x === 0 || x === 4;
    const rise = Math.min(z, 4 - z);
    for (const y of [1, 2]) {
      if (x === 2 && z === 0) put(x, y, z, y === 1 ? B.doorJamb : B.doorArch);
      else if (end && !rise) put(x, y, z, B.wallCorner, z === 0 ? (x === 0 ? 0 : 1) : (x === 0 ? 3 : 2));
      else if (end) put(x, y, z, y === 1 ? B.limeWall : B.bayWindow, 1);
      else if (!rise) put(x, y, z, B.cedarWall);
    }
    if (end) for (let y = 3; y < 3 + rise; y++) put(x, y, z, B.limeWall, 1);
    if (rise === 2) put(x, 5, z, end ? B.gableRidge : B.slateRidge);
    else put(x, 3 + rise, z, end ? B.gableRoof : B.slateRoof, z > 2 ? 2 : 0);
  }
  return { placed, facings };
}

test('a pitched, furnished cottage scores once and only as a complete camp building', () => {
  const { placed, facings } = cottage();
  const score = () => G.campComfort(placed, base, facings);
  const home = score();
  expect(home.house).toBe(60);
  expect(home.points).toBe(home.architecture + home.house);
  expect(G.campComfort(placed, null, facings).points).toBe(0);
  placed['105,61,2'] = B.rug;
  expect(score().house).toBe(60);
  for (const k of ['105,60,2', '105,61,0', '105,62,0', '103,62,0', '103,61,3', '106,64,1', '105,65,2']) {
    const id = placed[k];
    delete placed[k];
    expect({ k, house: score().house }).toEqual({ k, house: 0 });
    placed[k] = id;
  }
  facings['105,62,0'] = 1;
  expect(score().house).toBe(0);
  delete facings['105,62,0'];
  const second = cottage(110);
  Object.assign(placed, second.placed);
  Object.assign(facings, second.facings);
  expect(score().house).toBe(60);
  const distant = cottage(122);
  expect(G.campComfort(distant.placed, base, distant.facings).house).toBe(0);
});

test('the uncraftable Comet hearth scores once within camp', () => {
  expect(D.recipes.some(r => r.out === 'cometHearth')).toBe(false);
  const placed = { [base]: B.baseMarker, '137,61,0': B.cometHearth };
  expect(G.campComfort(placed, base).points).toBe(0);
  placed['104,61,0'] = B.cometHearth;
  const rating = G.campComfort(placed, base);
  expect(rating.points).toBeGreaterThanOrEqual(60);
  placed['114,61,0'] = B.cometHearth;
  expect(G.campComfort(placed, base)).toEqual(rating);
});

test('the same joined room works on every bearing and fails when a junction points away', () => {
  const source = cottage();
  source.placed['103,61,2'] = B.wallTee;
  source.placed['103,62,2'] = B.wallCross;
  for (let turn = 0; turn < 4; turn++) {
    const placed = {}, facings = {};
    let joint;
    for (const [k, id] of Object.entries(source.placed)) {
      let [x, y, z] = k.split(',').map(Number);
      for (let i = 0; i < turn; i++) [x, z] = [100 - z, x - 100];
      const dst = key(x, y, z);
      placed[dst] = id;
      if (D.blocks[id].rotatable) facings[dst] = ((source.facings[k] || 0) + turn) % 4;
      if (id === B.wallTee) joint = dst;
    }
    expect(G.campComfort(placed, base, facings).house).toBe(60);
    facings[joint] = (facings[joint] + 1) % 4;
    expect(G.campComfort(placed, base, facings).house).toBe(0);
  }
});

test('house parts craft at a workbench and use real, bounded materials in each orientation', () => {
  expect(B.parquet).toBe(280);
  const g = new G.Game(), p = g.state.player;
  const station = key(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
  for (const [id, n, cost] of catalog.recipes) {
    g.state.inventory = { ...cost };
    g.state.placed = {};
    g.nearbyStations = null;
    expect(g.craft(id)).toBe(false);
    g.state.placed[station] = B.bench;
    g.nearbyStations = null;
    expect(g.craft(id)).toBe(true);
    expect(g.state.inventory).toEqual({ [id]: n });
  }
  for (const [id] of catalog.blocks) {
    const block = D.blocks[B[id]];
    if (!block.shape) continue;
    for (const part of M.shapes[block.shape]) if (part[6]) expect(B[part[6]]).toBeGreaterThan(0);
    for (let pose = 0; pose < 4; pose++) {
      for (const [x, y, z, X, Y, Z] of M.boxesFor(block, pose)) {
        expect(x >= 0 && x < X && X <= 1 && y >= 0 && y < Y && Y <= 1 && z >= 0 && z < Z && Z <= 1).toBe(true);
      }
    }
  }
});

test.each([0, 1, 2, 3])('doorway facing %i admits a walking sailor in both directions and keeps solid edges', turns => {
  const g = new Simulation(State.initial(74621)).connect('a'.repeat(24));
  const p = g.state.player;
  const across = turns % 2 ? 'z' : 'x', through = turns % 2 ? 'x' : 'z';
  for (let x = 98; x <= 102; x++) for (let z = 98; z <= 102; z++) g.world.set(x, 60, z, B.parquet);
  for (const [y, id] of [[61, B.doorJamb], [62, B.doorArch]]) {
    g.world.set(100, y, 100, id);
    g.state.facings[key(100, y, 100)] = turns;
  }
  // A landing can leave the feet slightly above the floor between gravity steps.
  expect(g.collides(100.5, 61.04, 100.5)).toBe(false);
  expect(g.collides(100.5, 61.25, 100.5)).toBe(true);
  for (const sign of [-1, 1]) {
    Object.assign(p, { x: 100.5, y: 61.04, z: 100.5, yaw: turns % 2 ? Math.PI / 2 : 0 });
    p[across] += sign * .18;
    expect(g.collides(p.x, p.y, p.z)).toBe(true);
    p[across] = 100.5 + sign * .12;
    p[through] += sign * 1.5;
    for (let i = 0; i < 13; i++) g.step({ forward: sign > 0, back: sign < 0 }, .05);
    expect((100.5 - p[through]) * sign).toBeGreaterThan(1);
    expect(p.y).toBeCloseTo(61.04);
  }
});

test('crew can walk through the arch, only the owner can rotate it, and saves recompute the bonus', () => {
  const sea = new Simulation(State.initial(74621));
  const a = sea.connect('a'.repeat(24)), b = sea.connect('b'.repeat(24));
  const { placed, facings } = cottage();
  for (const [k, id] of Object.entries(placed)) expect(a.world.set(...k.split(',').map(Number), id)).toBe(true);
  Object.assign(a.state.placed, placed);
  Object.assign(a.state.facings, facings);
  delete a.state.inventory.baseMarker;
  a.state.base = base;
  a.state.camp = { x: 100.5, y: 62, z: .5 };
  expect(a.luxury().house).toBe(60);
  expect(b.luxury().house).toBe(0);
  for (let i = 0; i <= 10; i++) expect(a.collides(105.5, 61.01, i / 10)).toBe(false);
  expect(a.collides(104.5, 61.01, .5)).toBe(true);
  expect(a.collides(104.5, 61.01, .05)).toBe(false);
  a.state.player.health = a.campStats().maxHealth;
  const oldHealth = a.state.player.health;
  const saved = State.decode(sea.checkpoint());
  expect(new Simulation(saved).connect(a.crew.user).luxury().house).toBe(60);
  for (const g of [a, b]) Object.assign(g.state.player, { x: 105.5, y: 61.01, z: -2, yaw: Math.PI, pitch: 0 });
  expect(b.target().id).toBe(B.doorArch);
  expect(b.rotate()).toBe(false);
  expect(a.rotate()).toBe(true);
  expect(a.luxury().house).toBe(0);
  expect(a.state.player.health).toBe(oldHealth - 9);
  expect(() => State.decode(sea.checkpoint())).not.toThrow();
  saved.facings['105,62,0'] = 1;
  expect(() => State.encode(saved)).toThrow();
});
