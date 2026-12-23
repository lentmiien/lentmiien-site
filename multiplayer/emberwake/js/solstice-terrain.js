/* A breached volcanic cone and a glacier carved into a silver fir forest. */
(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./data.js') : root.EWData,
    typeof module === 'object' ? require('./realm-content.js') : root.EWRealms,
    typeof module === 'object' ? require('./frontier-terrain.js') : root.EWFrontierTerrain);
  if (typeof module === 'object') module.exports = api;
  else root.EWSolsticeTerrain = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D, R, FrontierTerrain) {
  'use strict';
  const B = D.ids, unit = n => Math.max(0, Math.min(1, n));
  class SolsticeTerrain extends FrontierTerrain {
    prepare() {
      const realm = this.world.realm;
      this.ash = realm === 'ash';
      this.arena = R.solstice[realm].arena;
      this.rock = this.ash ? B.coalGlass : B.slateGneiss;
      this.band = this.ash ? B.fireClay : B.blueIce;
      this.ore = this.ash ? B.magmaOre : B.starOre;
      this.masonry = this.ash ? B.basaltBond : B.fjordBrick;
      this.trim = this.ash ? B.sunTile : B.starTile;
      this.lamp = this.ash ? B.rubyLamp : B.snowLamp;
      this.wood = this.ash ? B.smokeBoards : B.firBoards;
      for (const gate of R.gates[realm]) this.gate(gate, true, [this.masonry, this.trim]);
      for (const [i, site] of R.caches[realm].entries()) {
        if (site.gate) this.surveyVault(site);
        else this.monument(site, i);
      }
      this.wardCircle();
      this.bridges = [];
      if (this.ash) {
        for (let n = 0; n < 16; n++) {
          const angle = (n + .5) * Math.PI / 8;
          const x = Math.round(19 * Math.sin(angle)), z = Math.round(19 * Math.cos(angle));
          const vent = { x, z, y: this.column(x, z).h + 1 };
          this.vents.push(vent);
          this.vent(vent);
        }
      }
    }
    column(x, z) {
      const r = Math.hypot(x, z), seed = this.seed + (this.ash ? 327 : 1456);
      const swell = this.noise(x / 48, z / 48, seed);
      const coast = unit((253 + 25 * (swell - .5) - r) / 40);
      if (!coast) return { h: 5, island: null };
      const detail = this.noise(x / 13, z / 13, seed + 1);
      let h, surface;
      if (this.ash) {
        // The south pass cuts through a high, fluted ring to the vents below.
        const angle = Math.atan2(x, z);
        const ridge = unit(1 - Math.abs(r - 56 - 5 * Math.cos(7 * angle)) / 40);
        const pass = unit((Math.abs(angle) - .08) * 3);
        h = 21 + swell * 7 + detail * 3 + ridge * pass * (24 + 6 * Math.sin(11 * angle));
        surface = ridge > .52 || r < 23 ? this.rock : detail < .43 ? this.band : B.redPumice;
      } else {
        // A smooth frozen river winds between steep, scalloped banks.
        const bank = Math.abs(x - 35 * Math.sin(z / 44) - 15 * (swell - .5));
        const valley = unit((bank - 14) / 43);
        h = 21 + 2 * detail + valley * (8 + 16 * swell + 4 * Math.cos(z / 11));
        surface = bank < 18 ? this.band : detail < .23 ? this.rock : B.rimeSnow;
      }
      const court = Math.hypot(x - this.arena.x, z - this.arena.z);
      const flat = Math.max(unit((63 - court) / 21), unit((32 - Math.hypot(x, z - 170)) / 20));
      h = Math.floor(5 + coast * ((h - 5) * (1 - flat) + 21 * flat));
      if (flat === 1) surface = this.ash ? B.redPumice : this.band;
      else if (detail > .84) surface = this.ore;
      let island = null, distance = Infinity;
      if (h >= D.C.sea) for (const region of this.world.regions) {
        const d = (x - region.x) ** 2 + (z - region.z) ** 2;
        if (d < distance) { island = region; distance = d; }
      }
      return { h, island, surface, color: D.blocks[surface].color };
    }
    baseChunk(cx, cz) {
      const cells = D.createChunk();
      for (let i = 0; i < 256; i++) {
        const x = cx * 16 + i % 16, z = cz * 16 + (i >> 4);
        const { h, island, surface } = this.column(x, z);
        cells[i] = B.bedrock;
        const band = Math.floor(this.noise(x / 10, z / 10, this.seed + 72) * 9);
        for (let y = 1; y < h; y++) {
          const layer = (y + band) % 13;
          cells[i + 256 * y] = layer === 3 && band % 3 === 0 ? this.ore : layer < 3 ? this.band : this.rock;
        }
        cells[i + h * 256] = island ? surface : this.band;
        if (h > D.C.sea + 1) this.tree(cells, i, x, h, z);
      }
      return cells;
    }
    tree(cells, i, x, h, z) {
      const span = this.ash ? 16 : 10;
      const gx = Math.floor(x / span), gz = Math.floor(z / span);
      const roll = this.hash(gx, gz, this.seed + 672);
      if (roll % 4 === 0) return;
      const tx = gx * span + 3 + roll % (span - 6), tz = gz * span + 3 + (roll >>> 8) % (span - 6);
      const dx = Math.abs(tx - x), dz = Math.abs(tz - z), d = dx + dz;
      if (d > 3 || Math.hypot(tx, tz + 145) < 46 || Math.hypot(tx, tz - 170) < 13) return;
      const base = this.column(tx, tz);
      if (this.ash ? Math.hypot(tx, tz) < 70 : base.surface !== B.rimeSnow) return;
      const peak = base.h + (this.ash ? 7 : 11) + roll % 4;
      for (let y = Math.max(h, base.h) + 1; y <= peak; y++) {
        const j = peak - y;
        if (!d && j > 1) cells[i + y * 256] = this.ash ? B.charLog : B.silverFir;
        else if (this.ash && d <= 2 && j >= d && j < 5 - d / 2)
          cells[i + y * 256] = B.emberLeaf;
        else if (!this.ash && j < 9 && d <= Math.floor(j / 3) + (j % 3 ? 1 : 0))
          cells[i + y * 256] = j % 3 === 1 ? B.rimeSnow : B.frostNeedles;
      }
    }
    monument(site, i) {
      const { x, z } = site, floor = this.column(x, z).h;
      const put = (u, v, w, id) => this.put(x + u, floor + v, z + w, id);
      // Blend the apron into the slope with a one-block rise per tread.
      for (let u = -12; u <= 12; u++) for (let w = -12; w <= 12; w++) {
        const ground = this.column(x + u, z + w).h;
        const edge = Math.max(0, Math.abs(u) - 7, Math.abs(w) - 8);
        const top = Math.sign(ground - floor) * Math.min(edge, Math.abs(ground - floor));
        for (let y = Math.min(ground - floor, top); y <= top; y++) put(u, y, w, this.band);
        for (let y = top + 1; y <= ground - floor + 16; y++) put(u, y, w, 0);
      }
      const level = [0, -4, 5, -6, -3][i];
      if (this.ash) this.foundry(put, i);
      else this.archive(put, i);
      // Three-wide stepped approach. The two deep chambers have a lintel
      // and an intact ceiling over the last few metres.
      for (let w = -5; w <= 8; w++) {
        const y = Math.sign(level) * Math.min(Math.abs(level), 8 - w);
        for (let u = -2; u <= 2; u++) {
          put(u, y, w, u === 0 ? this.trim : this.masonry);
          for (let j = y + 1; j <= y + 3; j++) put(u, j, w, 0);
        }
      }
      for (const side of [-1, 1]) {
        put(side * 2, level + 1, -3, this.lamp);
        for (let j = 0; j < 4; j++) put(side * 4, 0, j + 4, this.ore);
      }
      this.cache(site, [x, floor + level + 1, z - 3]);
    }
    foundry(put, i) {
      if (i === 0 || i === 4) {
        for (let y = 1; y <= 12; y++) {
          const radius = Math.max(2, 6 - Math.floor(Math.max(0, y - 4) / 1.6));
          for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) {
            const r = Math.hypot(x, z);
            if (r <= radius && r > radius - 1.5) put(x, y, z, y % 4 ? this.masonry : this.trim);
          }
        }
      } else if (i === 2) {
        for (let y = 1; y <= 13; y++) {
          for (let x = -5; x <= 5; x++) {
            if (Math.abs(x) <= (y < 4 ? 2 : 5) && y <= 5) put(x, y, -4, this.rock);
            if (y >= 10) put(x, y, -4, Math.abs(x) === 4 ? this.trim : this.masonry);
          }
          put(0, y, -5, this.wood);
        }
      } else {
        for (const side of [-1, 1]) for (let n = 0; n < 4; n++) {
          const height = i === 3 ? 6 - n : 15 - n * 3;
          for (let y = 1; y <= height; y++) for (let u = 3; u <= 5; u++) {
            put(side * u, y, n * 3 - 5, y === height ? this.ore : y % 4 ? this.masonry : this.trim);
          }
        }
      }
    }
    archive(put, i) {
      if (i === 0 || i === 4) {
        for (let x = -7; x <= 7; x++) {
          const y = 6 + Math.round(3 * Math.sin(Math.abs(x) * .36));
          for (let z = -5; z <= 3; z++) {
            put(x, y, z, this.wood);
            put(x, y + 1, z, x === 0 ? this.trim : B.rimeSnow);
            if (Math.abs(x) === 6 && Math.abs(z) === 3)
              for (let j = 1; j < y; j++) put(x, j, z, B.silverFir);
          }
        }
      } else if (i === 1) {
        for (let z = -7; z <= 7; z++) {
          const width = 3 + Math.floor(3 * Math.cos(z / 5));
          for (const side of [-1, 1]) for (let j = 1; j <= 4; j++)
            put(side * (width - (j < 3 ? 1 : 0)), j, z, j === 4 ? this.trim : this.wood);
        }
        for (let y = 1; y <= 16; y++) put(0, y, -6, B.silverFir);
        for (let y = 6; y <= 14; y++) for (let x = -4; x <= 4; x++)
          put(x, y, -5 + Math.floor(Math.cos(x / 3) * 2), x === 0 || y === 10 ? this.trim : B.rimeSnow);
      } else if (i === 2) {
        for (const side of [-1, 1]) for (let z = -6; z <= 3; z++) {
          for (let y = 1; y <= 12; y++)
            put(side * (6 - Math.floor(y / 4)), y, z, y % 3 === 0 ? this.wood : z % 2 ? this.trim : this.band);
          for (let x = 0; x <= 5; x++) put(side * x, 5, z, this.wood);
        }
      } else {
        for (const z of [-5, 0, 5]) for (let x = -7; x <= 7; x++) {
          const h = 12 - Math.floor(x * x / 5);
          for (let y = Math.abs(x) === 7 ? 1 : h; y <= h + 1; y++) put(x, y, z, y === h ? this.ore : this.band);
        }
      }
    }
  }
  return SolsticeTerrain;
});
