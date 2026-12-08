const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const Chart = require('../../../multiplayer/emberwake/js/cartography');
const catalog = require('../../../multiplayer/emberwake/js/expedition-catalog');
const { Game, fresh } = require('../../../multiplayer/emberwake/js/game');

function enter(seed, realm) {
  const state = fresh(seed);
  state.realm = realm;
  return new Game(state, new W.World(seed, {}, undefined, realm));
}
function aimFrom(g, x, y, z, tx, ty, tz) {
  const dx = tx + .5 - x, dz = tz + .5 - z;
  Object.assign(g.state.player, { x, y, z, yaw: Math.atan2(-dx, -dz) });
  g.state.player.pitch = Math.atan2(ty + .5 - g.eye().y, Math.hypot(dx, dz));
  expect(g.collides(x, y, z)).toBe(false);
  expect(g.world.solid(x, y - .2, z)).toBe(true);
  expect(g.target()).toMatchObject({ x: tx, y: ty, z: tz });
}
test.each([1, 741092, 989143])('both passages have walkable approaches and every new cache can be claimed by sight, seed %i', (seed) => {
  const reach = enter(seed, 'reach');
  const parts = reach.world.wayCaches.filter(c => W.realms.expeditionFinds.includes(c.id));
  for (const cache of parts) {
    const [x, y, z] = cache.chest;
    const { dx, dz } = cache;
    expect(reach.world.get(x, y, z)).toBe(D.ids.wayCoffer);
    expect(reach.world.isSacred(x, z)).toBe(true);
    expect(reach.world.set(x, y, z, 0)).toBe(false);
    for (let n = 1; n <= 4; n++) {
      const sx = x + dx * n, sz = z + dz * n;
      const stand = y + Math.max(0, n - 2) + .01;
      expect(reach.collides(sx + .5, stand, sz + .5)).toBe(false);
      expect(reach.world.solid(sx, stand - .2, sz)).toBe(true);
    }
    aimFrom(reach, x + .5 + dx * 2, y + .01, z + .5 + dz * 2, x, y, z);
  }
  expect(parts.map(c => c.id).sort()).toEqual([...W.realms.expeditionFinds].sort());
  for (const name of ['light', 'dark']) {
    const g = enter(seed, name), w = g.world;
    for (const gate of w.gates) {
      const a = w.gateArrival(gate.id);
      aimFrom(g, a.x, a.y, a.z, gate.x, gate.y, gate.z);
      expect(w.hazardAt(a.x, a.y, a.z)).toBeNull();
      expect(Math.hypot(a.x, a.z)).toBeLessThan(w.limits.warning);
    }
    for (const cache of w.wayCaches) {
      const [x, y, z] = cache.chest;
      expect(w.get(x, y, z)).toBe(D.ids.wayCoffer);
      aimFrom(g, x + .5, y + .01, z + 2.5, x, y, z);
    }
    const guardian = w.regions.find(r => r.species.guardian);
    expect(w.habitatAt(guardian.x, guardian.z)).toBe(guardian);
    const gate = w.gates.find(gate => gate.guarded);
    expect(w.habitatAt(gate.x, gate.z)).toBe(guardian);
    expect(w.guardianGateAt(gate.x, gate.z)).toBe(gate);
    expect(w.guardianGateAt(guardian.x, guardian.z)).toBeUndefined();
    const floor = w.surfaceHeight(guardian.x, guardian.z);
    expect(w.get(guardian.x, floor, guardian.z)).toBe(D.ids[guardian.surface]);
    expect(g.collides(guardian.x + .5, floor + 1.01, guardian.z + .5)).toBe(false);
    expect(w.regions.every(r => r.species.health > 10 && r.species.damage >= 20)).toBe(true);
  }
});

test.each(['light', 'dark'])('%s geology, caves, pigment and edit-aware map remain local to the seed and chart', name => {
  const w = enter(82, name).world, same = enter(82, name).world, other = enter(177, name).world;
  const sample = world => Buffer.from(world.generate(-2, 1));
  expect(sample(w)).toEqual(sample(same));
  expect(sample(w)).not.toEqual(sample(other));
  expect(w.networks).toHaveLength(2);
  for (const cave of w.networks) {
    const [x, y, z] = cave.entrance;
    expect(w.solid(x, y - 1, z)).toBe(true);
    expect(w.solid(x, y, z)).toBe(false);
    expect(w.solid(x, y + 1, z)).toBe(false);
  }
  const light = name === 'light';
  // A guaranteed sample at each chamber entrance puts the pad recipe in reach of a stone pick.
  const ore = D.blocks[D.ids[light ? 'lumenSeam' : 'umberSeam']];
  const [x, y, z] = w.wayCaches[0].chest;
  expect(w.get(x - 3, y, z + 2)).toBe(ore.id);
  expect(ore.tier).toBeLessThanOrEqual(D.items.stonePick.tool);
  const padRecipe = D.recipes.find(r => r.out === W.realms.portalKeys[name]);
  const geology = new Set([...w.regions.map(r => r.surface), ore.drop]);
  expect(Object.keys(padRecipe.cost).every(id => geology.has(id))).toBe(true);
  expect(w.surfaceHeight(0, light ? 0 : 8) >= D.C.sea).toBe(light);
  const initial = Chart.color(w, 310, -160);
  expect(w.set(310, 60, -160, D.ids[light ? 'sunDisk' : 'eclipseTile'])).toBe(true);
  expect(Chart.color(w, 310, -160)).not.toEqual(initial);
  const reload = new W.World(82, w.serialize(), undefined, name);
  expect(Chart.color(reload, 310, -160)).toEqual(Chart.color(w, 310, -160));
  expect(reload.chunks.size).toBe(0);
});

test('the equinox catalog preserves Reach IDs and every material and recipe has a source', () => {
  expect(D.ids.sunstone).toBe(182);
  const ids = new Set(catalog.items.map(([id]) => id).concat(catalog.blocks.map(([id]) => id)));
  const sources = new Set(Object.keys(D.items).filter(id => !ids.has(id)));
  for (const name of ['light', 'dark']) {
    const w = enter(9, name).world;
    for (const r of w.regions) {
      sources.add(r.surface);
      for (const id of Object.keys(r.species.loot)) sources.add(id);
    }
    for (const c of w.wayCaches) for (const id of Object.keys(c.loot)) sources.add(id);
  }
  for (const id of W.realms.expeditionFinds) sources.add(id);
  for (const [out, count, cost, station] of catalog.recipes) {
    expect(count).toBeGreaterThan(0);
    expect(sources.has(station)).toBe(true);
    expect(Object.keys(cost).filter(id => !sources.has(id))).toEqual([]);
    sources.add(out);
  }
});
