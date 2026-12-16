const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const Chart = require('../../../multiplayer/emberwake/js/cartography');

function clearStanding(world, x, y, z) {
  return world.solid(x, y - 1, z) && !world.solid(x, y, z) && !world.solid(x, y + 1, z);
}

test.each([1, 7, 98, 741092, 902001])('frontier monuments, mines and locks have accessible objectives across seams, seed %i', seed => {
  for (const [name, frontier] of Object.entries(W.realms.frontiers)) {
    const w = new W.World(seed, {}, undefined, name);
    const [wx, wy, wz] = w.wardLock;
    expect(w.arenaAt(wx + .5, wz + .5)).toBe(false);
    expect(w.get(wx, wy, wz)).toBe(D.ids.wardLock);
    expect(clearStanding(w, wx, wy, wz + 2)).toBe(true);
    for (const gate of w.gates) {
      const p = w.gateArrival(gate.id);
      expect(clearStanding(w, p.x, Math.floor(p.y), p.z)).toBe(true);
      expect(w.arenaAt(p.x, p.z)).toBe(gate.guarded === true);
      expect(Math.hypot(p.x, p.z)).toBeLessThan(w.limits.warning);
    }
    const boss = w.regions.find(site => site.species.guardian);
    expect(w.arenaAt(boss.x + .5, boss.z + .5)).toBe(true);
    expect(clearStanding(w, boss.x, w.surfaceHeight(boss.x, boss.z) + 1, boss.z)).toBe(true);
    expect(w.isSacred(boss.x, boss.z)).toBe(false);
    expect(w.nearbyHabitats(boss.x, wy, boss.z)).toContain(boss);
    const node = D.ids[name === 'glass' ? 'hourglassGeode' : 'fulguriteSpool'];
    const seam = D.ids[name === 'glass' ? 'brineSeam' : 'fulguriteSeam'];
    const receiptLocations = new Set();
    for (const site of w.wayCaches) {
      expect(receiptLocations.has(site.chest.join(','))).toBe(false);
      receiptLocations.add(site.chest.join(','));
      const [x, y, z] = site.chest;
      expect(w.get(x, y, z)).toBe(D.ids.wayCoffer);
      expect(clearStanding(w, x, y, z + 2)).toBe(true);
      const origin = { x: x + .5, y: y + 1.62, z: z + 2.5 };
      const length = Math.hypot(1.12, 2);
      expect(w.ray(origin, { x: 0, y: -1.12 / length, z: -2 / length })).toMatchObject({ x, y, z, id: D.ids.wayCoffer });
      expect(w.arenaAt(x, z)).toBe(false);
      if (site.mine) continue;
      const floor = Math.max(D.C.sea + 2, w.surfaceHeight(site.x, site.z));
      expect(w.get(site.x + 4, floor + 1, site.z + 3)).toBe(node);
      expect(w.get(site.x + 4, floor, site.z + 4)).toBe(seam);
      expect(clearStanding(w, site.x + 4, floor + 1, site.z + 4)).toBe(true);
      expect(w.isSacred(site.x + 4, site.z + 3)).toBe(false);
    }
    for (const id of frontier.wardFinds) expect(w.wayCaches.find(site => site.id === id).loot[id]).toBe(1);

    for (const bridge of w.survey.bridges) {
      expect(bridge.heights[0]).toBe(w.surfaceHeight(bridge.x - bridge.span, bridge.z));
      expect(bridge.heights.at(-1)).toBe(w.surfaceHeight(bridge.x + bridge.span, bridge.z));
      let previous = bridge.heights[0];
      for (const [i, y] of bridge.heights.entries()) {
        const x = bridge.x - bridge.span + i, z = bridge.z;
        expect(Math.abs(previous - y)).toBeLessThanOrEqual(1);
        expect(w.mapColumn(x, z).h).toBe(y);
        expect(w.get(x, y, z)).toBe(D.ids.redwoodBoards);
        expect(clearStanding(w, x, y + 1, z)).toBe(true);
        previous = y;
      }
      expect(bridge.heights[bridge.span]).toBeGreaterThan(w.surfaceHeight(bridge.x, bridge.z) + 3);
    }
    for (const mine of w.networks) {
      for (const path of mine.paths) {
        for (let i = 1; i < path.length; i++) {
          const a = path[i - 1], b = path[i], length = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[2] - a[2]));
          for (let n = 0; n <= length; n++) {
            const [x, y, z] = a.map((v, j) => Math.round(v + (b[j] - v) * n / length));
            expect(clearStanding(w, x, y, z)).toBe(true);
          }
        }
      }
    }
  }
});

test.each(['glass', 'loom'])('%s has repeatable seeded geology and a chart that follows local edits', name => {
  const w = new W.World(410, {}, undefined, name);
  const sample = world => Buffer.copyBytesFrom(world.generate(-6, 4));
  expect(sample(new W.World(410, {}, undefined, name))).toEqual(sample(w));
  expect(sample(new W.World(517, {}, undefined, name))).not.toEqual(sample(w));
  const before = Chart.color(w, 263, 200);
  expect(w.set(263, 65, 200, D.ids.glassBricks)).toBe(true);
  expect(Chart.color(w, 263, 200)).not.toEqual(before);
  const reloaded = new W.World(410, w.serialize(), undefined, name);
  expect(Chart.color(reloaded, 263, 200)).toEqual(Chart.color(w, 263, 200));
  expect(w.set(263, 65, 200, 0)).toBe(true);
  expect(Chart.color(w, 263, 200)).toEqual(before);
});
