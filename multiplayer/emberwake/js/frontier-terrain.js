/* The dry seabeds of the Hourglass Sea and the braided ridges of the Thunderloom. */
(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./data.js') : root.EWData,
    typeof module === 'object' ? require('./realm-content.js') : root.EWRealms,
    typeof module === 'object' ? require('./realm-terrain.js') : root.EWRealmTerrain);
  if (typeof module === 'object') module.exports = api;
  else root.EWFrontierTerrain = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D, R, RealmTerrain) {
  'use strict';
  const B = D.ids, unit = n => Math.max(0, Math.min(1, n));
  class FrontierTerrain extends RealmTerrain {
    prepare() {
      const realm = this.world.realm;
      this.glass = realm === 'glass';
      this.arena = R.frontiers[realm].arena;
      this.rock = this.glass ? B.fossilGlass : B.stormSlate;
      this.band = this.glass ? B.saltCrust : B.cloudChalk;
      this.ore = this.glass ? B.brineSeam : B.fulguriteSeam;
      this.node = this.glass ? B.hourglassGeode : B.fulguriteSpool;
      this.masonry = this.glass ? B.glassBricks : B.stormBrick;
      this.trim = this.glass ? B.fossilMosaic : B.brocadeTile;
      this.lamp = this.glass ? B.brineLamp : B.stormLantern;
      for (const site of R.gates[realm]) this.gate(site, true, [this.masonry, this.trim]);
      for (const [i, site] of R.caches[realm].entries()) {
        if (site.mine) this.brineMine(site);
        else this.reliquary(site, i % 3);
      }
      this.bridges = this.glass ? [] : [-35, 76].map(z => this.suspensionBridge(z));
      this.wardCircle();
    }

    column(x, z) {
      const seed = this.seed + (this.glass ? 336 : 1009);
      const warp = this.noise(x / 58, z / 58, seed);
      const inland = 255 - Math.hypot(x, z * .96) + (warp - .5) * 33;
      if (inland < -5) return { h: 5, island: null };
      const detail = this.noise(x / 21, z / 21, seed + 4);
      let height;
      if (this.glass) {
        // Salt shorelines terrace down into two joined evaporating pans. A strip
        // of rippled amber dunes breaks through the salt along their eastern side.
        const bx = x + (warp - .5) * 24;
        const pan = Math.min(Math.hypot(bx * 1.43, z + 62), Math.hypot((bx - 14) * 1.29, z - 66));
        const shelf = Math.min(9, Math.floor((pan + detail * 6) / 12));
        const dunes = unit((x - 60) / 60) * (4 + 4 * Math.cos(x / 5 + z / 16 + warp * 3));
        height = 6 + shelf * 3 + dunes + detail * 1.8;
      } else {
        // Parallel zigzagging gorges divide a highland into long strips. Lower
        // cross-ridges tie them together so their ledges can be traversed on foot.
        const warpThread = Math.abs(Math.sin((x + 32 * Math.sin(z / 58) + warp * 19) / 29));
        const weftThread = Math.abs(Math.sin((z + 26 * Math.sin(x / 49)) / 34));
        height = 10 + Math.max(warpThread * 26, weftThread * 13) + 8 * warp + detail * 3;
      }
      let island = this.world.regions[0], nearest = Infinity;
      for (const region of this.world.regions) {
        const d = (x - region.x) ** 2 + (z - region.z) ** 2;
        if (d < nearest) { nearest = d; island = region; }
      }
      const r = Math.hypot(x - this.arena.x, z - this.arena.z);
      const flat = unit((57 - r) / 16);
      height += ((this.glass ? 26 : 39) - height) * flat;
      const h = Math.floor(6 + unit((inland + 5) / 31) * (height - 6));
      return { h, island: h >= D.C.sea ? island : null };
    }

    baseChunk(cx, cz, caveColumn) {
      const cells = new Uint8Array(256 * D.C.height);
      for (let local = 0; local < 256; local++) {
        const x = cx * 16 + (local & 15), z = cz * 16 + (local >> 4);
        const { h, island } = this.column(x, z);
        const [lo, hi] = caveColumn(x, z, this.networks);
        const layer = Math.floor(6 * this.noise(x / 17, z / 17, this.seed + 446));
        for (let y = 0; y <= h; y++) {
          if (y >= lo && y < hi) continue;
          const stripe = (y + layer) % 11;
          let id = this.rock;
          if (!y) id = B.bedrock;
          else if (y === h) id = island ? B[island.surface] : this.band;
          else if (stripe === 4 && ((x >> 2) + (z >> 2) + layer) % 4 === 0) id = this.ore;
          else if (stripe < 3) id = this.band;
          cells[y * 256 + local] = id;
        }
        if (island && h > D.C.sea + 1 && Math.hypot(x - this.arena.x, z - this.arena.z) > 42)
          this.outcrop(cells, local, x, h, z);
      }
      return cells;
    }

    outcrop(cells, local, x, h, z) {
      const spacing = 32, bx = Math.floor(x / spacing), bz = Math.floor(z / spacing);
      const roll = this.hash(bx, bz, this.seed + 554);
      const dx = x - (bx * spacing + 9 + roll % 13), dz = z - (bz * spacing + 9 + (roll >>> 8) % 13);
      if (Math.abs(dx) > 5 || Math.abs(dz) > 4) return;
      const put = (j, id) => { cells[(h + j) * 256 + local] = id; };
      if (!(roll % 4)) {
        // A low mineral bed with an exposed, reusable resonance node.
        if (Math.abs(dx) + Math.abs(dz) <= 3) put(0, (dx + dz) % 2 ? this.ore : this.band);
        if (!dx && !dz) put(1, this.node);
      } else if (this.glass && dz % 3 === 0) {
        // Paired calcified ribs, still hollow beneath the arch.
        const arch = 6 - Math.floor(dx * dx / 4);
        if (arch > 0) {
          put(arch, this.band);
          put(arch - 1, Math.abs(dx) === 1 ? this.ore : this.rock);
        }
      } else if (!this.glass && Math.abs(dz) < 2 && Math.abs(dx) < 4) {
        // Lightning strikes freeze into leaning, forked conductive trees.
        for (let j = 1; j <= 9; j++)
          if ((!dx && !dz && j < 6) || (Math.abs(dx) === Math.floor((j - 4) / 2) && dz === (j % 3 ? 0 : 1)))
            put(j, j > 6 ? this.ore : this.rock);
      }
    }

    reliquary(site, style) {
      const { x, z } = site, floor = Math.max(D.C.sea + 2, this.column(x, z).h);
      const put = (dx, dy, dz, id) => this.put(x + dx, floor + dy, z + dz, id);
      // A walk-in chamber under the monument opens onto a three-wide south stair.
      // Clear the natural outcrops and join its treads to the local hillside.
      for (let dx = -7; dx <= 7; dx++) {
        for (let dz = -6; dz <= 8; dz++) {
          const ground = this.column(x + dx, z + dz).h;
          const edge = Math.max(Math.abs(dx) - 4, Math.abs(dz - 1) - 4, 0);
          const top = floor + Math.sign(ground - floor) * Math.min(edge, Math.abs(ground - floor));
          for (let y = Math.min(top, ground); y <= top; y++) this.put(x + dx, y, z + dz, this.band);
          for (let y = top + 1; y <= Math.max(ground + 10, floor + 12); y++) this.put(x + dx, y, z + dz, 0);
        }
      }
      const base = [-1, -3, 0][style];
      for (let dz = -3; dz <= 6; dz++) {
        const depth = Math.max(base, Math.min(0, dz - 5));
        for (let dx = -2; dx <= 2; dx++) {
          put(dx, depth, dz, Math.abs(dx) === 2 ? this.trim : this.masonry);
          for (let dy = depth + 1; dy <= 0; dy++) put(dx, dy, dz, 0);
          if (style === 1 && dz <= -1) put(dx, 1, dz, this.masonry);
        }
      }

      // Every landmark also exposes one ore sample and one sounding node. These
      // stay outside sacred and warded areas, reachable before the guardian.
      put(4, 1, 3, this.node);
      put(4, 0, 4, this.ore);
      put(3, 0, 4, this.ore);
      if (this.glass) this.fossilMonument(put, style);
      else this.windMonument(put, style);
      put(-2, base + 1, -2, this.lamp);
      this.cache(site, [x, floor + base + 1, z - 2]);
    }

    fossilMonument(put, style) {
      if (style === 0) {
        // A raised ammonite spiral, seen head-on from the south approach.
        for (let n = 0; n <= 100; n++) {
          const t = n / 100, theta = t * Math.PI * 3.7, radius = .6 + 5.2 * t;
          const dx = Math.round(Math.cos(theta) * radius), dy = Math.round(6 + Math.sin(theta) * radius);
          put(dx, dy, -3, this.band);
          put(dx, dy, -4, n % 15 < 3 ? this.ore : this.rock);
        }
        for (const side of [-2, 2]) for (let j = 1; j <= 4; j++) put(side, j, -4, this.rock);
      } else if (style === 1) {
        for (let dy = 1; dy <= 12; dy++) {
          const gap = dy <= 3 ? 3 : dy <= 7 ? 2 : dy <= 10 ? 1 : 0;
          for (const side of [-1, 1]) {
            put(side * gap, dy, -3, dy % 3 ? this.rock : this.ore);
            put(side * gap, dy, -4, this.trim);
          }
        }
        put(0, 6, -3, this.lamp);
      } else {
        for (let dz = -5; dz <= 1; dz += 3) {
          for (const side of [-1, 1]) {
            for (let dy = 1; dy <= 8; dy++) {
              const stem = dy < 4 ? 5 : 8 - dy;
              put(side * stem, dy, dz, dy > 5 ? this.band : this.rock);
            }
            put(side * 4, 2, dz + 1, this.ore);
          }
        }
      }
    }

    windMonument(put, style) {
      if (style === 0) {
        // Resonating pipes grow taller downwind; each tube has an open mouth.
        for (let dx = -4; dx <= 4; dx += 2) {
          const top = 7 + dx;
          for (let j = 1; j <= top; j++) put(dx, j, -4, this.rock);
          put(dx, top - 1, -3, this.trim);
          put(dx, top, -3, this.band);
        }
        for (let dx = -4; dx <= 4; dx++) put(dx, 2, -4, this.trim);
      } else if (style === 1) {
        for (const dx of [-5, 5])
          for (let j = 1; j <= 10; j++) put(dx, j, -3, j % 3 ? this.rock : this.trim);
        for (let dx = -6; dx <= 6; dx++) put(dx, 9, -3, this.band);
        for (let dx = -4; dx <= 4; dx += 2) {
          const end = 2 + Math.abs(dx);
          for (let j = end; j <= 8; j++) put(dx, j, -3, this.trim);
          put(dx, end, -3, this.lamp);
        }
      } else {
        for (let dy = 1; dy <= 9; dy++) {
          const width = dy <= 2 || dy >= 8 ? 5 : 2;
          for (let dx = -width; dx <= width; dx++)
            for (let dz = -2; dz <= 2; dz++)
              if ((Math.abs(dx) === width || Math.abs(dz) === 2) && !(dz === 2 && Math.abs(dx) <= 1 && dy <= 3))
                put(dx, dy, dz - 3, (dx + dz + dy) % 3 ? this.trim : this.rock);
        }
      }
    }

    brineMine(site) {
      // A marked ramp splits into a short fossil bed and a deep paying seam.
      const cave = this.cavern({ id: site.id, x: site.x + 58, z: site.z - 18 });
      this.networks.push(cave);
      const branch = cave.paths[1].at(-1), end = cave.chamber;
      for (const [x, y, z] of [branch, end]) {
        for (let dx = -4; dx <= 4; dx++)
          for (let dz = -4; dz <= 4; dz++) {
            this.put(x + dx, y - 1, z + dz, this.band);
            for (let dy = 0; dy <= 4; dy++) this.put(x + dx, y + dy, z + dz, 0);
            if (Math.abs(dx) === 4) {
              this.put(x + dx, y, z + dz, dz % 2 ? this.rock : this.ore);
              this.put(x + dx, y + 1, z + dz, this.ore);
            }
          }
        this.put(x - 4, y + 2, z + 2, this.lamp);
      }
      // Cut the ramps through the chamber walls last to preserve each sloping tread.
      for (const path of cave.paths) {
        for (let j = 1; j < path.length; j++) {
          const a = path[j - 1], b = path[j], length = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[2] - a[2]));
          // The branch starts on the main ramp. Its side tiles would flatten adjacent steps.
          const start = path === cave.paths[1] && j === 1 ? 1 : 0;
          for (let n = start; n <= length; n++) {
            const x = Math.round(a[0] + (b[0] - a[0]) * n / length);
            const y = Math.round(a[1] + (b[1] - a[1]) * n / length);
            const z = Math.round(a[2] + (b[2] - a[2]) * n / length);
            for (const side of [-1, 0, 1]) {
              const px = x + (Math.abs(b[2] - a[2]) > Math.abs(b[0] - a[0]) ? side : 0);
              const pz = z + (Math.abs(b[2] - a[2]) <= Math.abs(b[0] - a[0]) ? side : 0);
              this.put(px, y - 1, pz, side === 1 ? this.trim : this.band);
              for (let head = 0; head < 3; head++) this.put(px, y + head, pz, 0);
            }
          }
        }
      }
      this.put(branch[0], branch[1], branch[2] - 2, this.node);
      this.cache(site, [end[0], end[1], end[2] - 2]);
      const [x, y, z] = cave.entrance;
      for (const side of [-3, 3]) {
        for (let j = 0; j <= 4; j++) this.put(x, y + j, z + side, this.rock);
        this.put(x, y + 5, z + side, this.lamp);
      }
    }

    suspensionBridge(z) {
      // Find the bed of this seed's western storm gorge, then sling a walkable
      // three-wide crossing between its banks. The cables and hangers are voxels.
      let x = Math.round(-32 * Math.sin(z / 58)), lowest = Infinity;
      for (let xx = x - 23, end = x + 2; xx <= end; xx++) {
        const h = this.column(xx, z).h;
        if (h < lowest) { x = xx; lowest = h; }
      }
      const span = 23, west = this.column(x - span, z).h, east = this.column(x + span, z).h;
      // Keep four blocks of midpoint clearance even where the banks are low.
      const deckOffset = Math.max(-2, lowest + 4 - Math.round((west + east) / 2));
      const bridge = { x, z, span, heights: [] };
      for (let dx = -span; dx <= span; dx++) {
        const t = (dx + span) / (2 * span), sag = Math.sin(t * Math.PI);
        const deck = Math.round(west + (east - west) * t + deckOffset * sag);
        bridge.heights.push(deck);
        for (let dz = -2; dz <= 2; dz++) {
          const px = x + dx, pz = z + dz;
          this.put(px, deck, pz, Math.abs(dz) === 2 ? this.masonry : B.redwoodBoards);
          for (let j = 1; j <= 4; j++) this.put(px, deck + j, pz, 0);
          if (Math.abs(dz) === 2) {
            const cable = 2 + Math.round((1 - sag) * 5);
            this.put(px, deck + cable, pz, this.trim);
            if (dx % 4 === 0 || Math.abs(dx) === span)
              for (let j = 1; j < cable; j++) this.put(px, deck + j, pz, B.fence);
            if (Math.abs(dx) === span) this.put(px, deck + cable + 1, pz, this.lamp);
          }
        }
      }
      return bridge;
    }

    chartMark(x, z) {
      for (const bridge of this.bridges) {
        if (Math.abs(z - bridge.z) <= 2 && Math.abs(x - bridge.x) <= bridge.span)
          return { h: bridge.heights[x - bridge.x + bridge.span], color: D.blocks[B.redwoodBoards].color };
      }
      return super.chartMark(x, z);
    }

    wardCircle() {
      const { x, z, radius } = this.arena;
      const floor = this.column(x, z).h;
      // Twelve stations mark the perimeter. Their beams leave room to walk in
      // once attuned. The lock sits outside the ring, directly on the south path.
      for (let i = 0; i < 12; i++) {
        const angle = (i + .5) * Math.PI / 6;
        const px = x + Math.round(radius * Math.sin(angle)), pz = z + Math.round(radius * Math.cos(angle));
        for (let j = 0; j <= 3; j++) this.put(px, floor + j, pz, j === 2 ? this.trim : this.masonry);
        this.put(px, floor + 4, pz, this.lamp);
      }
      this.wardLock = [x, floor + 1, z + radius + 2];
      for (let dx = -2; dx <= 2; dx++)
        for (let dz = radius - 2; dz <= radius + 5; dz++) {
          this.put(x + dx, floor, z + dz, dx ? this.masonry : this.trim);
          for (let j = 1; j <= 4; j++) this.put(x + dx, floor + j, z + dz, 0);
        }
      this.put(...this.wardLock, B.wardLock);
    }
  }
  return FrontierTerrain;
});
