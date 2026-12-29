/* Sunwake Cay. Shared by the survey, terrain generator and authoritative Use ray. */
(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./data.js') : root.EWData);
  if (typeof module === 'object') module.exports = api;
  else root.EWSunwake = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D) {
  'use strict';

  const cay = D.islands.find(i => i.id === 'tropic');
  const gate = {
    id: 'underworld', name: 'The Underworld Gate', x: cay.x, y: 16, z: cay.z, destination: { realm: 'hollow', gate: 'landing' },
    hint: 'Locked · Bring the Devourer’s key from the Dawn Vault to open this gate for the whole crew.'
  };
  const stairs = { x: gate.x, z: gate.z + 26 };
  const shell = { x: cay.x + 31, y: 25, z: cay.z - 20 };
  const floor = gate.y - 1;
  const B = D.ids;
  function tablet(island) {
    return island.id === cay.id ? shell : { x: island.x + 12, z: island.z - 10 };
  }

  // Keep the original sandstone arch above the same tablet. The migration
  // uses these exact cells, plus space to stand in front and read it.
  const arch = [];
  for (let dx = -5; dx <= 5; dx++) {
    for (let dy = 0; dy < 7; dy++) {
      if (Math.abs(Math.hypot(dx, dy) - 5) < .9) arch.push([shell.x + dx, shell.y + dy, shell.z - 5, B.sandstone]);
    }
    if (Math.abs(dx) <= 4) arch.push([shell.x + dx, shell.y, shell.z - 4, B.sandstone]);
  }
  const shellCells = new Set(arch.map(([x, y, z]) => [x, y, z].join(',')));
  for (let dz = 0; dz <= 3; dz++) for (let dy = -1; dy <= 1; dy++)
    shellCells.add([shell.x, shell.y + dy, shell.z + dz].join(','));

  // Seven blocks wide, with two kerbs and a one-block rise at most.
  // The steps pass over the old cave, leaving the Singing Rain Chamber below.
  function tread(v) {
    return floor + Math.min(10, Math.max(0, Math.floor((v - 9) * 2 / 3)));
  }
  const lamps = [-1, 1].flatMap(side => [6, 12, 18, 25].map(v => ({
    x: gate.x + side * 4, y: tread(v) + 3, z: gate.z + v, id: B.lantern
  })));
  function approach(x, z) {
    return Math.abs(x - gate.x) <= 4 && z >= gate.z && z <= stairs.z;
  }
  // Cut against a steep north face. Blend the irregular outer terraces and the
  // shelf under the Listening Shell into the original seed at the rim.
  function profile(x, z, original) {
    const u = x - gate.x, w = Math.abs(u), v = z - gate.z;
    const shelf = Math.max(Math.abs(x - shell.x) - 6, Math.abs(z - shell.z + 2) - 4);
    if (shelf < 5) return { h: Math.round(shell.y - 1 + (original - shell.y + 1) * Math.max(0, shelf) / 5) };
    if (w > 25 || v < -8 || v > 32) return null;
    if (v < 0) {
      if (w > 16) return null;
      const slope = Math.max(w - 8, -v - 1, 0) / 8;
      const h = Math.round(28 + (original - 28) * slope);
      return { h, top: B.grass };
    }
    if (approach(x, z)) {
      const top = w === 4 ? B.basalt : w === 3 ? B.sandstone : v < 9 ? B.nightstone : B.stone;
      return { h: tread(v), top };
    }
    const edge = Math.hypot(u, (v - 5) * .94) + .85 * Math.sin(.71 * u + .33 * v) + .6 * Math.cos(v - u * .26);
    const lane = Math.max(w - 4, z - stairs.z);
    if (edge > 24 && lane >= 6) return null;
    const side = Math.min(original, floor + Math.max(0, Math.ceil((edge - 9) * 1.22)));
    const h = lane < 6 ? Math.round(tread(v) + (side - tread(v)) * lane / 6) : side;
    return { h, top: h < original - 1 ? B.basalt : B.grass };
  }

  // The same silhouette is used to build and to inspect both leaves. The
  // silent keystone is at the foot, as on the other fixed crossings.
  const heights = [10, 10, 9, 8];
  function doorAt(hit) {
    if (!hit || hit.z !== gate.z || hit.y < gate.y) return false;
    return hit.y < gate.y + (heights[Math.abs(hit.x - gate.x)] || 0);
  }
  function build(terrain) {
    const put = (u, h, v, id) => terrain.put(gate.x + u, gate.y + h, gate.z + v, id);
    // Obsidian vault, stepped voussoirs and a pair of buttressed torch towers.
    for (let u = -7; u <= 7; u++) {
      const w = Math.abs(u);
      const opening = heights[w] || 0;
      for (let h = 0; h <= 12; h++) {
        const door = h < opening;
        const trim = w < 4 ? h === opening : w === 4 && h < 8;
        put(u, h, 0, door ? B.coalGlass : trim ? B.copperTile : B.nightstone);
        if (trim || w < 4 && h === opening + 1) put(u, h, 1, trim ? B.prismBrick : B.basalt);
      }
    }
    put(0, 0, 0, B.reachGate);
    for (const sign of [-1, 1]) {
      for (let h = 0; h < 13; h++) {
        const band = h === 1 || h === 8 || h === 11;
        for (let u = 5; u <= 7; u++) {
          put(sign * u, h, 1, band ? B.copperTile : B.nightstone);
          if (u === 6 || band || h === 0 || h === 9)
            put(sign * u, h, 2, band ? B.prismBrick : u === 6 && h >= 3 && h < 7 ? B.magmaOre : B.wardBrick);
        }
      }
      put(6 * sign, 13, 1, B.sunDisk);
      // Shoulders of weathered rock. On the two sides, roots emerge
      // from different cracks in the ledges above the buried masonry.
      for (let u = 8; u <= 13; u++) {
        const h = terrain.world.surfaceHeight(gate.x + sign * u, gate.z - 1) - gate.y;
        const drop = [5, 2, 7, 4, 1, 5][sign > 0 ? u - 8 : 13 - u];
        for (let j = 0; j <= drop; j++) {
          put(sign * u, h - j, 0, j === 0 ? B.grass : j === drop && drop > 2 ? B.leaves : B.basalt);
          if (j < drop - 1) put(sign * u, h - j, 1, j % 3 === 1 ? B.log : B.leaves);
        }
      }
    }
    for (const lamp of lamps) {
      const { x, y, z, id } = lamp;
      terrain.put(x, y - 2, z, B.basalt);
      terrain.put(x, y - 1, z, B.copperTile);
      terrain.put(x, y, z, id);
    }
    put(0, 10, 1, B.sunDisk);
    put(0, 11, 1, B.copperTile);
    put(0, 12, 1, B.sunDisk);
    terrain.gates.push({ ...gate });
  }
  return { gate, heights, lamps, stairs, shell, arch, shellCells, tablet, approach, profile, doorAt, build };
});
