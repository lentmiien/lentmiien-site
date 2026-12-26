/* Wind instruments on a mountain circuit and an archipelago of concentric canals. */
(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./data.js') : root.EWData,
    typeof module === 'object' ? require('./realm-content.js') : root.EWRealms,
    typeof module === 'object' ? require('./frontier-terrain.js') : root.EWFrontierTerrain);
  if (typeof module === 'object') module.exports = api;
  else root.EWAfterglowTerrain = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D, R, FrontierTerrain) {
  'use strict';
  const B = D.ids;
  const unit = n => Math.max(0, Math.min(1, n));
  const courtHeight = 26;

  class AfterglowTerrain extends FrontierTerrain {
    prepare() {
      const realm = this.world.realm, route = R.afterglow[realm];
      this.spire = realm === 'spire';
      this.arena = route.arena;
      this.rock = this.spire ? B.windstone : B.inkSlate;
      this.band = this.spire ? B.dawnChalk : B.inkSand;
      this.turf = this.spire ? B.ochreTurf : B.reedLoam;
      this.ore = this.spire ? B.brassOre : B.inkOre;
      this.masonry = this.spire ? B.windBrick : B.inkBrick;
      this.trim = this.spire ? B.compassTile : B.nautilusTile;
      this.lamp = this.spire ? B.spireLamp : B.inkLamp;
      this.wood = this.spire ? B.pineBoards : B.inkBoards;
      this.exhibits = [];
      this.decks = new Map();
      const [landing] = R.gates[realm], sites = R.caches[realm];
      this.peaks = sites.filter(s => !s.gate).map((site, i) => ({ ...site, h: [35, 41, 46, 32, 28][i] }));
      const lock = { x: 0, z: this.arena.z + this.arena.radius + 6 };
      const gallery = route.vault;
      if (this.spire) {
        const [organ, vane, bell, watch, nest] = this.peaks;
        // A high circuit with a lower north-south shortcut. The fifth peak
        // stays off the circuit so a well-aimed glide saves the long ascent.
        this.span(landing, organ);
        this.span(organ, bell);
        this.span(bell, gallery);
        this.span(gallery, vane);
        this.span(vane, landing);
        this.span(landing, watch);
        this.span(watch, gallery);
        this.ramp(nest);
        for (const [i, peak] of this.peaks.entries()) this.tower(peak, i);
      } else {
        this.span(landing, gallery);
        // A swimmer or a boat can follow the channels below the main road.
        // Cross stairs descend at the point where each canal meets the road.
        for (const z of [40, 80, 120, -40, -80]) this.waterStairs(z);
        for (const [i, site] of this.peaks.entries()) this.pavilion(site, i);
      }
      this.span(gallery, lock);
      this.gallery(gallery);
      for (const site of R.gates[realm]) this.gate(site, true, [this.masonry, this.trim], true);
      for (const site of sites) if (site.gate) this.surveyVault(site);
      this.wardCircle();
    }

    column(x, z) {
      const r = Math.hypot(x, z);
      if (r > 263) return { h: 5, island: null };
      const broad = this.noise(x / 40, z / 40, this.seed + 382);
      const detail = this.noise(x / 13, z / 13, this.seed + 51);
      const court = Math.hypot(x - this.arena.x, z - this.arena.z);
      const landing = Math.hypot(x, z - 170);
      let h, surface;
      if (court <= 49 || r <= 18 || landing <= 12) {
        h = courtHeight;
        surface = this.turf;
        if (court <= 40) {
          const radius = Math.round(court);
          const spoke = Math.abs(Math.sin(4 * Math.atan2(x, z - this.arena.z))) * court < 3;
          const mark = this.spire ? spoke && radius % 6 < 4 : [8, 14, 20].includes(radius);
          surface = mark ? this.band : this.masonry;
        }
      } else if (this.spire) {
        // The river forks around the Aerie. A second, much more sinuous
        // skyline of isolated chalk needles grows out of the low valley.
        const river = Math.abs(Math.abs(x) - 48 - Math.sin(z / 37) * 19 - broad * 8);
        const needle = Math.max(0, (detail - .66) * 3) ** 2;
        h = Math.floor(7 + (9 + broad * 6 + needle * 31) * unit((river - 4) / 10));
        surface = needle > .1 ? this.band : this.turf;
        for (const peak of this.peaks) {
          const d = Math.hypot(x - peak.x, z - peak.z);
          if (d < 25) {
            h = peak.h;
            surface = this.turf;
            break;
          }
          if (d < 41 && h < peak.h) {
            h += Math.floor((peak.h - h) * unit((39 + 5 * detail - d) / 16));
            surface = this.rock;
          }
        }
      } else {
        // Five ring canals. Alternating cuts between adjacent rings avoid
        // a straight radial passage from the outer sea to the Gallery.
        const ring = Math.floor(r / 40);
        const cut = ring % 2 === 0 ? Math.abs(x + .4 * z) : Math.abs(x - .4 * z);
        const bank = Math.min(Math.abs(r - Math.round(r / 40) * 40), cut);
        h = bank < 6 ? 7 : bank < 10 ? 11 + Math.floor(bank - 6) : Math.floor(21 + broad * 5 + detail * 3);
        surface = bank < 13 ? this.band : this.turf;
      }
      if (court > 49 && landing > 12 && r > 18) {
        const slope = Math.min(court - 49, r - 18, landing - 12);
        // Short slopes at the three flat plinths connect them to the valley.
        h = Math.round(h + (courtHeight - h) * unit(1 - slope / (this.spire ? 19 : 7)));
        h = Math.floor(5 + (h - 5) * unit((242 + broad * 21 - r) / 24));
        if (detail > .82 && h >= D.C.sea && this.hash(x, z, this.seed) % 7 === 0) surface = this.ore;
      }
      let island = null, best = Infinity;
      if (h >= D.C.sea) for (const region of this.world.regions) {
        const d = (x - region.x) ** 2 + (z - region.z) ** 2;
        if (d < best) { island = region; best = d; }
      }
      return { h, island, surface, color: D.blocks[surface].color };
    }

    baseChunk(cx, cz) {
      const cells = D.createChunk();
      for (let i = 0; i < 256; i++) {
        const x = cx * 16 + (i & 15), z = cz * 16 + (i >> 4);
        const { h, surface } = this.column(x, z);
        cells[i] = B.bedrock;
        const stripe = Math.floor(8 * this.noise(x / 11, z / 11, this.seed + 921));
        for (let y = 1; y < h; y++) {
          const band = (y + stripe) % 11;
          cells[i + 256 * y] = band === 3 && stripe % 3 === 0 ? this.ore : band < 3 ? this.band : this.rock;
        }
        cells[i + 256 * h] = surface || this.band;
        if (h > D.C.sea + 1) this.tree(cells, i, x, z, h);
      }
      return cells;
    }

    tree(cells, i, x, z, h) {
      const gx = Math.floor(x / 14), gz = Math.floor(z / 14);
      const roll = this.hash(gx, gz, this.seed + 732);
      if (roll % 4 === 0) return;
      const tx = gx * 14 + 4 + roll % 6, tz = gz * 14 + 4 + (roll >>> 8) % 6;
      const dx = x - tx, dz = z - tz, d = Math.abs(dx) + Math.abs(dz);
      if (d > 4) return;
      // Exclude whole trees by trunk position, including canopies that
      // would have crossed a chunk boundary or overhung a roof or stair.
      if (Math.hypot(tx, tz) < 23 || Math.hypot(tx, tz - 170) < 18 ||
          Math.hypot(tx, tz - this.arena.z) < 54 ||
          this.peaks.some(p => Math.max(Math.abs(p.x - tx), Math.abs(p.z - tz)) <= 14)) return;
      const key = tx + tz * 1024;
      if (this.decks.has(key) || this.decks.has(key - 4) || this.decks.has(key + 4) ||
          this.decks.has(key - 4096) || this.decks.has(key + 4096)) return;
      const base = this.column(tx, tz);
      if (base.surface !== this.turf || base.h <= D.C.sea + 1) return;
      const top = base.h + 8 + roll % 4;
      for (let y = h + 1; y <= top; y++) {
        const j = top - y;
        if (!d && j > 1) cells[i + 256 * y] = this.spire ? B.amberPine : B.indigoWood;
        else if (this.spire && j <= 6 && Math.abs(dx + Math.floor(j / 3)) + Math.abs(dz) <= 1 + j % 3)
          cells[i + 256 * y] = B.windLeaf;
        else if (!this.spire && (j < 3 && d <= j + 1 || d === 3 && j < 3 + roll % 5))
          cells[i + 256 * y] = B.inkLeaf;
      }
    }

    // Overlay a traversable deck without changing the underlying water column.
    deck(x, y, z, id) {
      this.put(x, y, z, id);
      for (let j = 1; j <= 4; j++) this.put(x, y + j, z, 0);
      this.decks.set(x + z * 1024, { h: y, color: D.blocks[id].color });
    }
    chartMark(x, z) {
      if (x * x + z * z <= 17 ** 2) return { h: courtHeight, color: D.blocks[B.sunDisk].color };
      return this.decks.get(x + z * 1024) || null;
    }
    span(a, b) {
      const dx = b.x - a.x, dz = b.z - a.z, alongX = Math.abs(dx) > Math.abs(dz);
      const length = Math.max(Math.abs(dx), Math.abs(dz));
      const start = a.h ?? courtHeight, end = b.h ?? courtHeight;
      // Level approaches let the road meet a plateau from any direction.
      for (let i = 0; i <= length; i++) {
        const t = i / length, u = unit((i - 25) / (length - 50));
        const x = Math.round(a.x + t * dx), z = Math.round(a.z + t * dz);
        const y = Math.round(start + u * (end - start) - (this.spire ? 4 : 0) * Math.sin(u * Math.PI));
        for (let k = -2; k <= 2; k++) {
          const px = x + (alongX ? 0 : k), pz = z + (alongX ? k : 0);
          this.deck(px, y, pz, Math.abs(k) === 2 ? this.trim : this.wood);
          if (Math.abs(k) === 2 && i % 12 === 0 && i >= 25 && length - i >= 25) {
            for (let j = this.column(px, pz).h; j < y; j++) this.put(px, j, pz, this.masonry);
            this.put(px, y + 1, pz, this.masonry);
            this.put(px, y + 2, pz, this.lamp);
          }
        }
      }
    }
    ramp({ x, z, h }) {
      for (let j = 11; j <= 54; j++) {
        const ground = this.column(x, z + j).h;
        const y = Math.max(17, h - Math.max(0, j - 27));
        for (let k = -2; k <= 2; k++) {
          for (let v = y; v <= ground + 12; v++) this.put(x + k, v, z + j, 0);
          this.deck(x + k, y, z + j, k === 0 ? this.trim : this.masonry);
        }
      }
    }
    tower(site, i) {
      const { x, h, z } = site, height = [11, 15, 17, 7, 9][i];
      const put = (dx, dy, dz, id) => this.put(x + dx, h + dy, z + dz, id);
      // One clockwise turn on a three-wide screw stair. Its low end and
      // high landing face south, with a clear path around the base.
      for (let u = -10; u <= 10; u++) for (let w = -10; w <= 10; w++) {
        const d = Math.max(Math.abs(u), Math.abs(w));
        for (let j = 1; j <= 11; j++) put(u, j, w, 0);
        if (d <= 4) {
          if (d === 4) for (let j = 0; j < height; j++) {
            const corner = Math.abs(u) === Math.abs(w);
            const stripe = j % 5 === 2;
            put(u, j, w, corner ? B.amberPine : stripe ? this.band : this.masonry);
            if (stripe && !u && w === 4) put(u, j, w, this.lamp);
          }
          put(u, height, w, d === 4 ? this.trim : this.wood);
        } else if (d <= 7) {
          const turn = (Math.atan2(-u, w) / (2 * Math.PI) + 1) % 1;
          const j = Math.floor(height * turn);
          put(u, j, w, d === 7 ? this.trim : this.wood);
          if (d === 5 && u * w === 0) {
            for (let v = 1; v < j; v++) put(u, v, w, this.masonry);
          }
          if (d === 7 && u * w === 0 && w < 7) put(u, j + 1, w, this.lamp);
        } else if (d === 9 && Math.abs(w) <= 3) put(u, 0, w, this.ore);
      }
      const crown = (u, v, w, id) => put(u, height + v, w, id);
      for (const side of [-1, 1]) crown(side * 3, 1, 3, this.lamp);
      if (i === 0) {
        for (let u = -4; u <= 4; u += 2) {
          const top = 6 + Math.abs(u) * 2;
          for (let v = 1; v <= top; v++) crown(u, v, -3, v === top ? this.ore : B.amberPine);
          crown(u, top - 1, -2, this.trim);
        }
      } else if (i === 1) {
        for (let v = 1; v <= 12; v++) crown(0, v, -3, this.rock);
        for (let u = -8; u <= 8; u++) {
          const width = u > 4 ? 8 - u : u < -4 ? -u - 4 : 0;
          for (let v = -width; v <= width; v++) crown(u, 10 + v, -3, v ? B.ochreTurf : B.sunDisk);
        }
      } else if (i === 2) {
        for (let v = 5; v <= 13; v++) {
          const width = v < 7 ? 5 : v < 11 ? 4 : 13 - v;
          for (let u = -width; u <= width; u++) for (let w = -width; w <= width; w++) {
            const r = Math.hypot(u, w);
            if (r <= width && r > width - 1.5) crown(u, v, w, v === 6 ? this.trim : B.ochreTurf);
          }
        }
        for (let v = 4; v <= 13; v++) crown(0, v, 0, v === 4 ? this.lamp : B.amberPine);
        for (const side of [-4, 4]) {
          for (let v = 1; v <= 14; v++) crown(side, v, 0, B.amberPine);
        }
        for (let u = -4; u <= 4; u++) crown(u, 14, 0, this.trim);
      } else {
        for (let u = -4; u <= 4; u++) for (let w = -4; w <= 4; w++) {
          if (Math.abs(u) + Math.abs(w) >= 7) crown(u, 1, w, i === 3 ? this.trim : B.windLeaf);
        }
      }
      this.cache(site, [x, h + height + 1, z]);
    }

    waterStairs(z) {
      for (let j = 0; j <= 16; j++) {
        const y = courtHeight - j;
        for (let k = -1; k <= 1; k++) this.deck(j + 2, y, z + k, k ? this.wood : this.trim);
      }
      for (const k of [-2, 2]) this.put(17, 12, z + k, this.lamp);
    }

    pavilion(site, i) {
      const { x, z } = site;
      const ring = [120, 120, 80, 40, 160][i];
      // The steps begin in water on the centreline of the specified canal.
      // Each passage turns north at the shell mosaic beneath the pavilion.
      const entry = Math.sign(x) * Math.round(Math.sqrt(ring ** 2 - (z + 4) ** 2));
      const direction = Math.sign(x - entry);
      const put = (u, y, w, id) => this.put(x + u, y, z + w, id);
      const floor = 26;
      for (let u = -7; u <= 7; u++) for (let w = -7; w <= 7; w++) {
        for (let y = 11; y <= floor; y++) put(u, y, w, y === floor ? this.wood : this.rock);
        for (let y = floor + 1; y <= floor + 14; y++) put(u, y, w, 0);
        if (Math.abs(u) === 5 && Math.abs(w) === 5)
          for (let y = 1; y < 7; y++) put(u, floor + y, w, B.indigoWood);
        // Stacked roofs with raised eaves, recognisable from the waterline.
        const d = Math.max(Math.abs(u), Math.abs(w));
        for (let tier = 0; tier < 2 + i % 3; tier++) {
          const width = 7 - tier;
          if (d > width) continue;
          const eave = d === width;
          const y = floor + 6 + tier * 5 + Math.floor((width - d) / 2);
          put(u, y, w, eave ? this.band : this.masonry);
          if (eave && Math.min(Math.abs(u), Math.abs(w)) === d) {
            put(u, y + 1, w, this.trim);
            put(u, y - 1, w, this.lamp);
          }
          if (!tier || d !== 3) continue;
          for (let j = 1; j <= 5; j++) put(u, y - j, w, j === 3 ? this.ore : this.wood);
        }
      }
      for (let u = -3; u <= 3; u++) for (let w = -3; w <= 5; w++) {
        put(u, 16, w, u ? this.masonry : this.trim);
        for (let y = 17; y <= 21; y++) put(u, y, w, 0);
        if (Math.abs(u) === 3 && w < 3) put(u, 17, w, this.ore);
      }
      for (let j = 0; j <= Math.abs(x - entry); j++) {
        const u = entry + j * direction - x;
        const y = 10 + Math.min(6, Math.max(0, j - 3));
        for (let k = -2; k <= 2; k++) {
          const edge = Math.abs(k) === 2;
          put(u, y, 4 + k, k ? this.masonry : this.trim);
          for (let a = 1; a <= 4; a++)
            put(u, y + a, 4 + k, edge && j >= 4 && Math.abs(u) > 3 ? this.band : 0);
          if (j >= 4) put(u, y + 5, 4 + k, this.masonry);
          if (edge && j % 7 === 4) put(u, y + 3, 4 + k, this.lamp);
        }
      }
      for (const side of [-2, 2]) put(side, 19, -2, this.lamp);
      this.cache(site, [x, 17, z]);
    }

    gallery({ x, z }) {
      const put = (u, y, w, id) => this.put(x + u, courtHeight + y, z + w, id);
      // A seven-armed astrolabe. The open south spoke aligns with the
      // arrival road, and every plinth has room to approach from the south.
      for (let u = -16; u <= 16; u++) for (let w = -16; w <= 16; w++) {
        const r = Math.hypot(u, w);
        if (r > 16) continue;
        const spoke = Math.abs(Math.sin(4 * Math.atan2(w, u))) * r < 4;
        const ring = Math.round(r) % 5 === 0;
        put(u, 0, w, ring ? B.sunDisk : spoke ? this.trim : this.masonry);
        if (spoke || ring) {
          const y = 18 - Math.floor(Math.round(r) * .6);
          put(u, y, w, ring ? this.band : this.masonry);
          put(u, y - 1, w, this.masonry);
        }
      }
      for (const [u, w] of [[0, -11], [-8, -8], [8, -8], [-11, 0], [11, 0], [-8, 8], [8, 8]]) {
        for (const side of [-2, 2]) {
          for (let y = 1; y <= 11; y++) put(u + side, y, w - 1, y % 4 === 0 ? this.trim : this.band);
          put(u + side, 3, w, this.lamp);
        }
        for (let j = -2; j <= 2; j++) put(u + j, 11, w - 1, this.band);
        put(u, 1, w, B.sunDisk);
        put(u, 2, w, B.reliquary);
        this.exhibits.push({ x: x + u, y: courtHeight + 2, z: z + w });
      }
    }
  }
  return AfterglowTerrain;
});
