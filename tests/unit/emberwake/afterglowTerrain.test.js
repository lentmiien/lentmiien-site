'use strict';

const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const State = require('../../../services/emberwake/state');

function standing(world, x, y, z) {
  return world.solid(x, y - 1, z) && !world.solid(x, y, z) && !world.solid(x, y + 1, z);
}

// Walk the local stair or water passage from its entrance to the actual
// southern coffer approach. Only one-block steps and two-block gaps count.
function reachable(world, start, [x, y, z]) {
  const pending = [start], seen = new Set();
  while (pending.length) {
    const [u, v, w] = pending.pop();
    const key = W.key(u, v, w);
    if (seen.has(key)) continue;
    seen.add(key);
    if (Math.abs(u - x) > 36 || Math.abs(w - z) > 10 || !standing(world, u, v, w)) continue;
    if (u === x && v === y && w === z + 2) return true;
    for (const h of [v - 1, v + 1, v]) {
      pending.push([u + 1, h, w], [u - 1, h, w], [u, h, w - 1], [u, h, w + 1]);
    }
  }
  return false;
}

test.each([1, 741092, 2147483647])('Afterglow stairs, tunnels, ledges and gallery access work across seams at seed %i', seed => {
  for (const realm of ['spire', 'ink']) {
    const w = new W.World(seed, {}, undefined, realm);
    expect(w.wayCaches).toHaveLength(7);
    for (const [i, site] of w.wayCaches.entries()) {
      const { x, z, chest } = site;
      expect(w.get(...chest)).toBe(D.ids.wayCoffer);
      if (site.gate) {
        expect(standing(w, x + site.dx * 2, chest[1], z)).toBe(true);
        continue;
      }
      let entrance;
      if (realm === 'spire') {
        const ground = w.surfaceHeight(x, z);
        entrance = [x, ground + 1, z + 9];
        expect(w.get(x + 9, ground, z)).toBe(D.ids.brassOre);
      } else {
        const r = [120, 120, 80, 40, 160][i];
        const bank = Math.sign(x) * Math.round(Math.sqrt(r ** 2 - (z + 4) ** 2));
        entrance = [bank, 11, z + 4];
        expect(w.waterAt(...entrance)).toBe(true);
        expect(w.get(x + 3, 17, z)).toBe(D.ids.inkOre);
      }
      expect(reachable(w, entrance, chest)).toBe(true);
    }
    for (const gate of w.gates) {
      const p = w.gateArrival(gate.id);
      expect(standing(w, p.x, Math.floor(p.y), p.z)).toBe(true);
    }
    const [x, y, z] = w.wardLock;
    expect(w.get(x, y, z)).toBe(D.ids.wardLock);
    expect(standing(w, x, y, z + 2)).toBe(true);
    expect(w.arenaAt(x, z)).toBe(false);
    expect(w.exhibits).toHaveLength(7);
    for (const e of w.exhibits) {
      expect(w.get(e.x, e.y, e.z)).toBe(D.ids.reliquary);
      expect(standing(w, e.x, e.y - 1, e.z + 2)).toBe(true);
      expect(w.set(e.x, e.y, e.z, 0)).toBe(false);
    }
  }
});

test.each(['spire', 'ink'])('%s protects its court from excavation and forged podium edits without making it safe', realm => {
  const w = new W.World(42, {}, undefined, realm);
  expect(w.isSacred(0, -145)).toBe(false);
  expect(w.isSacred(0, 0)).toBe(true);
  for (const z of [0, -145, -101]) {
    expect(w.set(0, 26, z, 0)).toBe(false);
    const save = State.initial(42);
    save[realm].edits[w.chunkKey(0, z)] = [[w.index(0, 26, z), 0]];
    expect(() => State.validate(save)).toThrow();
  }
  expect(w.mapColumn(0, 49).h).toBeGreaterThan(D.C.sea);
  expect(w.set(0, 60, 49, D.ids.compassTile)).toBe(true);
  expect(new W.World(42, w.serialize(), undefined, realm).mapColumn(0, 49).h).toBe(60);
});
