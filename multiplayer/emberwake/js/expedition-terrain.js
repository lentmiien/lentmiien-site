/* The Strand's chalk terraces and the Hollows' drowned caldera are independent seeded charts. */
(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./data.js') : root.EWData,
    typeof module === 'object' ? require('./realm-content.js') : root.EWRealms,
    typeof module === 'object' ? require('./realm-terrain.js') : root.EWRealmTerrain);
  if (typeof module === 'object') module.exports = api;
  else root.EWExpeditionTerrain = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D, R, RealmTerrain) {
  'use strict';
  const B = D.ids, H = D.C.height;
  const unit = x => Math.max(0, Math.min(1, x));
  class ExpeditionTerrain extends RealmTerrain {
    prepare() {
      this.light = this.world.realm === 'light';
      this.regionList = this.world.regions;
      this.arena = this.regionList.find(r => r.species.guardian);
      this.rock = this.light ? B.sunstone : B.nightstone;
      this.ore = this.light ? B.lumenSeam : B.umberSeam;
      this.band = this.light ? B.chalkPearl : B.violetTuff;
      this.masonry = this.light ? B.prismBrick : B.eclipseBrick;
      this.inlay = this.light ? B.sunDisk : B.eclipseTile;
      this.networks = this.regionList.filter(r => !r.species.guardian).map(r => this.cavern(r));
      for (const gate of R.gates[this.world.realm]) this.gate(gate, true, [this.masonry, this.inlay]);
      R.caches[this.world.realm].forEach((site, i) => this.landmark(site, i));
      for (const cave of this.networks) {
        const [x, y, z] = cave.entrance;
        this.put(x - 3, y, z, this.masonry);
        this.put(x - 3, y + 1, z, this.ore);
      }
      // Four low, spaced markers outline the fight without blocking the boss's footing.
      for (const [dx, dz] of [[-12, 0], [12, 0], [-9, 12], [9, 12]]) {
        const x = this.arena.x + dx, z = this.arena.z + dz, h = this.column(x, z).h;
        this.put(x, h, z, this.masonry);
        this.put(x, h + 1, z, this.inlay);
      }
    }
    column(x, z) {
      const s = this.seed + (this.light ? 382 : 711), n = this.noise;
      const radius = Math.hypot(x, z), angle = Math.atan2(z, x);
      const coast = this.light
        ? 249 + 23 * Math.cos(3 * angle) + 16 * Math.sin(5 * angle)
        : 244 + 18 * Math.sin(4 * angle) - 27 * Math.cos(2 * angle);
      const inland = coast - radius + (n(x / 41, z / 41, s) - .5) * 22;
      if (inland < -10) return { h: 4 + Math.floor(n(x / 34, z / 34, s + 1) * 3), island: null };
      const wx = x + 15 * (n(x / 43, z / 43, s + 3) - .5);
      let island = this.regionList[0], nearest = Infinity;
      for (const site of this.regionList) {
        const d = (site.x - wx) ** 2 + (site.z - z) ** 2;
        if (d < nearest) { island = site; nearest = d; }
      }
      const broad = n(x / 65, z / 65, s + 6), ridge = n(x / 28, z / 28, s + 8);
      let height;
      if (this.light) {
        // White benches descend to a long tidal inlet on the eastern strand.
        const terraces = 3 * Math.floor((15 + 11 * broad + 7 * Math.sin((x + z * .4) / 41)) / 3);
        const inlet = unit((z - 42) / 75) * unit(1 - Math.abs(x - 52 - 26 * Math.sin(z / 46)) / 23);
        height = (18 + terraces + 5 * ridge) * (1 - inlet) + 6 * inlet;
      } else {
        // A mossy flooded bowl is surrounded by a broken volcanic rim.
        const bowl = Math.hypot(x * .94, z * 1.25);
        const rim = 20 * Math.exp(-((bowl - 112) ** 2) / 850) * (.45 + .55 * ridge);
        height = 17 + 12 * broad + 5 * ridge + rim - 22 * unit((83 - bowl) / 55);
      }
      // Level the last approach and the guardian's roaming ground. No ore
      // spires or cave galleries can trap a guardian in this arena.
      const arenaDistance = Math.hypot(x - this.arena.x, z - this.arena.z);
      const flat = unit((61 - arenaDistance) / 22);
      height += ((this.light ? 37 : 25) - height) * flat;
      const h = Math.floor(6 + unit((inland + 5) / 38) * (height - 6));
      return { h, island: h >= D.C.sea ? island : null };
    }
    landmark(site, i) {
      const { x, z } = site, floor = this.column(x, z).h;
      const put = (dx, dy, dz, id) => this.put(x + dx, floor + dy, z + dz, id);
      for (let dx = -5; dx <= 5; dx++)
        for (let dz = -4; dz <= 4; dz++) {
          const ground = this.column(x + dx, z + dz).h;
          for (let y = Math.min(ground, floor); y <= floor; y++) this.put(x + dx, y, z + dz, this.masonry);
          for (let dy = 1; dy <= 13; dy++) put(dx, dy, dz, 0);
        }
      // Low chamber, open to the south, with ore samples at the sill.
      for (let dx = -3; dx <= 3; dx++)
        for (let dz = -2; dz <= 1; dz++) {
          put(dx, 4, dz, this.masonry);
          if (Math.abs(dx) === 3 || dz === -2)
            for (let dy = 1; dy < 4; dy++) put(dx, dy, dz, this.band);
        }
      put(-3, 1, 1, this.ore);
      put(3, 1, 1, this.ore);
      if (this.light) {
        if (i === 0) {
          for (let j = 0; j < 8; j++) {
            put(-4, j + 1, 0, this.band);
            put(4, j + 1, 0, this.band);
            put(j - 4, 5 + Math.floor(j / 2), 0, this.ore);
          }
        } else {
          // A broken, octagonal mirror rises above the cache chamber.
          for (let dx = -5; dx <= 5; dx++)
            for (let dy = -4; dy <= 4; dy++) {
              const edge = Math.hypot(dx, dy);
              if (edge > 3.8 && edge < 5 && !(dx > 1 && dy < 0)) put(dx, dy + 7, -1, this.inlay);
            }
        }
      } else if (i === 0) {
        for (let tube = -2; tube <= 2; tube++) {
          const height = 11 - Math.abs(tube + 1) * 2;
          for (let j = 5; j <= height; j++) put(tube * 2, j, -1, j === height ? this.ore : this.rock);
        }
      } else {
        for (let dz = -3; dz <= 3; dz += 3)
          for (const side of [-1, 1])
            for (let j = 0; j < 8; j++) put(side * (5 - Math.max(0, j - 4)), 1 + j, dz, this.band);
      }
      this.cache(site, [x, floor + 1, z - 1]);
    }
    outcrop(cells, local, x, h, z) {
      const side = this.light ? 22 : 19;
      const gx = Math.floor(x / side), gz = Math.floor(z / side), roll = this.hash(gx, gz, this.seed + 591);
      const dx = x - (gx * side + 6 + roll % 6), dz = z - (gz * side + 6 + (roll >>> 6) % 6);
      if (Math.abs(dx) > 4 || Math.abs(dz) > 4) return;
      const family = roll % 3;
      if (this.light) {
        // Inclined crystal blades have a small adjoining spur.
        const height = Math.max(0, 8 - 2 * Math.abs(dx + dz) - 3 * Math.abs(dz + 1),
          5 - 2 * Math.abs(dx + dz - 2) - 4 * Math.abs(dz - 1));
        for (let j = 1; j <= height; j++) cells[(h + j) * 256 + local] = j >= height - 1 ? this.ore : this.band;
      } else if (family === 0) {
        // Gilled shelves around the vein chimneys of the dark basin.
        const d = Math.abs(dx) + Math.abs(dz);
        for (let j = 1; j <= 6; j++)
          if (d <= 1 || (j === 4 && d <= 4) || (j === 5 && d <= 3))
            cells[(h + j) * 256 + local] = j < 4 ? this.rock : j === 4 ? this.ore : B.duskMoss;
      } else {
        const height = Math.max(0, 8 - dx * dx - dz * dz, 5 - (dx - 2) ** 2 - (dz + 2) ** 2);
        for (let j = 1; j <= height; j++) cells[(h + j) * 256 + local] = j % 4 ? this.band : this.ore;
      }
    }
    baseChunk(cx, cz, caveColumn) {
      const cells = new Uint8Array(256 * H);
      for (let local = 0; local < 256; local++) {
        const x = cx * 16 + (local & 15), z = cz * 16 + (local >> 4);
        const { h, island } = this.column(x, z), [lo, hi] = caveColumn(x, z, this.networks);
        const band = Math.floor(5 * this.noise(x / 27, z / 27, this.seed + 241));
        for (let y = 0; y <= h; y++) {
          if (y >= lo && y < hi) continue;
          const seam = (Math.floor(x / 4) + Math.floor(z / 5) + Math.floor(y / 2) + band + 200) % 19;
          let id = this.rock;
          if (y === 0) id = B.bedrock;
          else if (y === h) id = island ? B[island.surface] : this.band;
          else if (seam === 0) id = this.ore;
          else if ((y + band) % 9 <= 2) id = this.band;
          cells[y * 256 + local] = id;
        }
        if (island && h > 14 && lo > h + 8 && Math.hypot(x - this.arena.x, z - this.arena.z) > 42)
          this.outcrop(cells, local, x, h, z);
      }
      return cells;
    }
  }
  return ExpeditionTerrain;
});
