/* The Hanging Orchard and the Pulse Reef. Terrain and route geometry are shared by the host and chart. */
(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./data.js') : root.EWData,
    typeof module === 'object' ? require('./realm-content.js') : root.EWRealms,
    typeof module === 'object' ? require('./realm-terrain.js') : root.EWRealmTerrain);
  if (typeof module === 'object') module.exports = api;
  else root.EWHighwaterTerrain = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D, R, RealmTerrain) {
  'use strict';
  const B = D.ids;
  const spacing = 64;
  // Follow the low gardens up to the crown. Neighbours differ by at most
  // twelve blocks, leaving a generous landing window even at walking pace.
  const gardens = [
    [0, 3, 18], [0, 2, 28], [1, 2, 40], [2, 2, 52], [2, 1, 40], [2, 0, 28],
    [1, 0, 18], [0, 0, 28], [-1, 0, 40], [-2, 0, 52], [-2, -1, 40],
    [-2, -2, 28], [-1, -2, 40], [0, -2, 52],
    [-1, 2, 18], [-2, 2, 28], [-2, 3, 40], [0, 1, 18],
    [3, 0, 18], [3, -1, 28], [3, -2, 40], [2, -2, 28],
    [-3, -1, 28], [-3, 0, 40], [-1, -3, 28], [0, -3, 40]
  ];
  const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const unit = n => Math.min(1, Math.max(0, n));

  class HighwaterTerrain extends RealmTerrain {
    prepare() {
      const realm = this.world.realm, course = R.highwater[realm];
      this.bloom = realm === 'bloom';
      this.trim = this.bloom ? B.blossomTile : B.reefBrick;
      this.ore = this.bloom ? B.nectarOre : B.opalOre;
      this.ground = this.bloom ? B.orchardTurf : B.mycelium;
      this.rock = this.bloom ? B.roseBark : B.inkStone;
      this.springs = [];
      this.exhibits = [];
      this.trials = [];
      if (this.bloom) this.orchard();
      else this.trails(course);
      for (const site of R.gates[realm]) {
        this.gate(site, true, [this.trim, B.sunDisk]);
        // The inherited plinth tapers down three steps. Extend the top
        // deck to meet these elevated paths without a gap at the rim.
        const floor = this.column(site.x, site.z).h;
        for (let dx = -8; dx <= 8; dx++)
          for (let dz = -8; dz <= 8; dz++) {
            const r = Math.hypot(dx, dz);
            if (r > 5 && r <= 8) this.put(site.x + dx, floor, site.z + dz, this.trim);
          }
      }
      for (const [i, site] of course.trial.entries()) this.resonator(site, i);
      for (const [i, site] of R.caches[realm].entries()) {
        if (site.gate) this.surveyVault(site);
        else this.trove(site, i);
      }
      this.treasury(course.vault);
      this.shrine(this.world.regions.at(-1));
    }

    orchard() {
      this.gardens = new Map();
      for (const [i, j, h] of gardens) {
        const garden = { x: i * spacing, z: j * spacing, h, beds: [] };
        this.gardens.set(i + 16 * j, garden);
        for (const [dx, dz] of directions) {
          const next = gardens.find(([u, v]) => u === i + dx && v === j + dz);
          if (next && Math.abs(next[2] - h) > 12) continue;
          if (next || h <= 28) {
            garden.beds.push([dx, dz]);
            this.springs.push({ x: garden.x + 27 * dx, y: h, z: garden.z + 27 * dz });
          }
          // A swimmer can step onto a petal at the waterline and launch
          // back into the gardens. Keep their airspace free of the next isle.
          if (!next && h <= 28)
            this.springs.push({ x: garden.x + 36 * dx, y: D.C.sea, z: garden.z + 36 * dz });
        }
      }
      for (const { x, y, z } of this.springs) {
        if (y !== D.C.sea) continue;
        for (let dx = -5; dx <= 5; dx++)
          for (let dz = -5; dz <= 5; dz++) {
            const r = Math.hypot(dx, dz);
            // A submerged lip lets swimmers climb out in two short steps.
            if (r <= 5) this.put(x + dx, r > 3 ? y - 1 : y, z + dz, B.springPetal);
          }
      }
    }

    gardenColumn(x, z) {
      const garden = this.gardens.get(Math.round(x / spacing) + 16 * Math.round(z / spacing));
      if (!garden) return { h: 4, island: null };
      const dx = x - garden.x, dz = z - garden.z, radius = Math.hypot(dx, dz);
      const noise = this.noise(x / 11, z / 11, this.seed + 413);
      const rim = 27 + Math.sin(5 * Math.atan2(dz, dx)) * 1.6 + 3 * (noise - .5);
      const bed = garden.beds.some(([a, b]) => Math.abs(dx * b - dz * a) <= 4 && dx * a + dz * b >= 22);
      if (bed && radius <= 30.5) {
        return { h: garden.h, bottom: garden.h - 1, surface: B.springPetal, island: this.nearest(x, z) };
      }
      if (radius > rim) return { h: 4, island: null };
      const court = garden.x === 0 && garden.z === -128;
      const trail = Math.min(Math.abs(dx), Math.abs(dz)) < 5;
      const h = garden.h + (trail || court ? 0 : Math.round(3 * noise - 1.5));
      // The skirt tapers to long roots at the centre. Even the lowest garden
      // floats above a navigable layer of open sea.
      const bottom = Math.max(16, h - 2 - Math.floor((rim - radius) * (.25 + .45 * noise)));
      const surface = !trail && !court && noise > .79 ? this.ore : this.ground;
      return { h, bottom, surface, island: this.nearest(x, z) };
    }

    trails(course) {
      // The walkable cap network is part of the natural column. Neither the
      // chart nor a new creature needs to generate chunks to find its top.
      this.caps = new Map();
      const [a, b, c] = course.trial;
      const route = [R.gates.deep[0], a, b, { x: 38, z: -12 }, c, this.world.regions.at(-1)];
      const lay = (start, end) => {
        const dx = end.x - start.x, dz = end.z - start.z;
        const length = Math.ceil(Math.hypot(dx, dz));
        for (let n = 0; n <= length; n++) {
          const t = n / length, wave = 7 * Math.sin(t * 2 * Math.PI);
          const x = Math.round(start.x + t * dx - dz * wave / length);
          const z = Math.round(start.z + t * dz + dx * wave / length);
          const h = length < 90 ? 26 : 26 + Math.round(6 * Math.sin(unit((n - 20) / (length - 40)) * Math.PI));
          for (let u = x - 2; u <= x + 2; u++)
            for (let v = z - 2; v <= z + 2; v++) {
              if ((u - x) ** 2 + (v - z) ** 2 > 5) continue;
              this.caps.set(u + 1024 * v, h);
            }
        }
      };
      for (let i = 1; i < route.length; i++) lay(route[i - 1], route[i]);
      lay(course.vault, route[3]);
    }

    reefColumn(x, z) {
      const cap = this.caps.get(Math.floor(x) + 1024 * Math.floor(z));
      const swell = this.noise(x / 34, z / 34, this.seed + 309);
      const coast = unit((258 - Math.hypot(x, z) + 26 * (swell - .5)) / 44);
      if (!coast) return { h: 4, island: null };
      const detail = this.noise(x / 12, z / 12, this.seed + 701);
      const basin = Math.sin(x / 21 + 2 * Math.cos(z / 32)) * Math.cos(z / 23);
      const plain = unit((55 - Math.hypot(x, z + 157)) / 15);
      const ground = Math.floor(4 + coast * ((7 + 10 * swell + 5 * detail + 7 * basin) * (1 - plain) + 22 * plain));
      const h = cap || ground;
      const surface = cap ? B.veilCap : detail > .81 ? this.ore : basin < -.24 ? this.rock : this.ground;
      return { h, ground, surface, island: h >= D.C.sea ? this.nearest(x, z) : null };
    }

    nearest(x, z) {
      let nearest = Infinity, island;
      for (const region of this.world.regions) {
        const d = (x - region.x) ** 2 + (z - region.z) ** 2;
        if (d < nearest) { nearest = d; island = region; }
      }
      return island;
    }
    column(x, z) {
      const col = this.bloom ? this.gardenColumn(x, z) : this.reefColumn(x, z);
      if (col.surface) col.color = D.blocks[col.surface].color;
      return col;
    }
    baseChunk(cx, cz) {
      const cells = D.createChunk();
      for (let local = 0; local < 256; local++) {
        const x = cx * 16 + (local & 15), z = cz * 16 + (local >> 4);
        const col = this.column(x, z);
        const floor = this.bloom ? 4 : Math.min(col.ground || col.h, col.h);
        cells[local] = B.bedrock;
        for (let y = 1; y <= floor; y++) cells[y * 256 + local] = y === floor ? this.ground : this.rock;
        if (!col.surface) continue;
        const bottom = col.bottom || 1;
        for (let y = bottom; y < col.h; y++) {
          if (y > floor && col.surface === B.veilCap && x % 7 && z % 7) continue;
          cells[y * 256 + local] = this.hash(x + y, z, this.seed) % 47 === 0 ? this.ore : this.rock;
        }
        cells[col.h * 256 + local] = col.surface;
        if (col.island && col.h > D.C.sea && col.surface !== B.veilCap && col.surface !== B.springPetal) {
          if (this.bloom) this.tree(cells, local, x, z);
          else this.mushroom(cells, local, x, z);
        }
      }
      return cells;
    }

    tree(cells, local, x, z) {
      // One crooked fruit tree per quadrant, leaving the launch lanes open.
      const gx = Math.round(x / spacing) * spacing, gz = Math.round(z / spacing) * spacing;
      if ((!gx && (gz === -128 || !gz)) || Math.min(Math.abs(x - gx), Math.abs(z - gz)) < 5) return;
      const roll = this.hash(gx + Math.sign(x - gx), gz + Math.sign(z - gz), this.seed);
      const tx = gx + Math.sign(x - gx) * (10 + roll % 5);
      const tz = gz + Math.sign(z - gz) * (10 + (roll >> 8 & 7));
      const dx = x - tx, dz = z - tz, r = Math.hypot(dx, dz);
      if (r > 8) return;
      const h = this.gardenColumn(tx, tz).h, top = h + 9 + roll % 6;
      const petal = Math.cos(5 * Math.atan2(dz, dx));
      const put = (y, block) => { cells[y * 256 + local] = block; };
      if (r < 1.5) for (let y = h - 2; y < top; y++) put(y, this.rock);
      if (r > 5.8 + 1.7 * petal) return;
      const crown = top + Math.floor((6 - r) / 2);
      if (!dx || !dz) put(top - 1, this.rock);
      for (let y = top; y <= crown; y++) put(y, petal > .28 ? B.blossomTile : B.orchardTurf);
      if (r > 3 && this.hash(x, z, this.seed + 6) % 7 === 0) {
        const length = 1 + (Math.abs(dx) + Math.abs(dz)) % 5;
        for (let y = top - 1; y > top - length; y--) put(y, B.waxleaf);
        put(top - length, this.ore);
      }
    }

    mushroom(cells, local, x, z) {
      // Wide vaulted undersides with radial gills and pendant lights.
      const i = Math.floor(x / 28), j = Math.floor(z / 28), roll = this.hash(i, j, this.seed + 73);
      const tx = i * 28 + 12 + roll % 5, tz = j * 28 + 12 + (roll >> 8 & 3);
      const dx = x - tx, dz = z - tz, r = Math.hypot(dx, dz);
      if (r > 12 || Math.hypot(tx, tz + 157) < 47 || Math.hypot(tx, tz) < 28) return;
      const base = this.reefColumn(tx, tz);
      if (base.h <= D.C.sea || base.surface === B.veilCap) return;
      const crown = base.h + 17 + roll % 19, cap = crown - Math.floor(r * r / 28);
      const put = (y, id) => { cells[y * 256 + local] = id; };
      if (r < 2.7) for (let y = base.h - 4; y < cap; y++) put(y, r > 2 ? this.ore : this.rock);
      const gill = Math.sin(13 * Math.atan2(dz, dx)) > 0;
      if (r > 8 + roll % 5) return;
      put(cap - 2, gill ? this.ore : this.ground);
      put(cap - 1, this.ground);
      put(cap, (r + roll) % 5 < 1 ? this.ore : B.veilCap);
      if (r > 5 && gill && this.hash(x, z, this.seed + 1) % 9 === 0) {
        const length = 4 + Math.abs(dx);
        for (let k = 3; k < length; k++) put(cap - k, this.ore);
        put(cap - length, B.veilCap);
      }
    }

    // Level the footprint and preserve smooth approaches to the raised paths.
    dais(site, radius) {
      const { x, z } = site, floor = this.bloom ? this.column(x, z).h : 26;
      for (let dx = -radius; dx <= radius; dx++)
        for (let dz = -radius; dz <= radius; dz++) {
          if (Math.hypot(dx, dz) > radius) continue;
          const px = x + dx, pz = z + dz;
          const h = this.column(px, pz).h;
          for (let y = Math.min(h, floor); y <= floor; y++) this.put(px, y, pz, this.trim);
          for (let y = floor + 1; y <= floor + 19; y++) this.put(px, y, pz, 0);
        }
      return floor;
    }

    resonator(site, i) {
      const { x, z } = site, y = this.dais(site, 5) + 1;
      for (let n = 0; n < 6; n++) {
        const a = n * Math.PI / 3, dx = Math.round(4 * Math.cos(a)), dz = Math.round(4 * Math.sin(a));
        const height = 2 + (n % 2 ? i : 0);
        for (let j = 0; j < height; j++) this.put(x + dx, y + j, z + dz, j ? this.ore : this.rock);
        this.put(x + dx, y + height, z + dz, B.orchidLamp);
      }
      this.put(x, y, z, B.tuningBud);
      this.trials.push({ ...site, y });
    }

    trove(site, i) {
      const { x, z } = site, floor = this.dais(site, 7);
      const put = (dx, dy, dz, id) => this.put(x + dx, floor + dy, z + dz, id);
      if (!this.bloom) {
        // Join the shell to the seabed, even on seeds where the treasure
        // platform juts out over a pool.
        for (let side = -1; side <= 1; side++) {
          for (let step = 1; step <= floor - D.C.sea; step++) {
            const dz = step + 4;
            if (dz >= 8 && this.column(x + side, z + dz).h >= floor - step) break;
            put(side, -step, dz, B.reefBrick);
            for (let j = 1; j <= 4; j++) put(side, -step + j, dz, 0);
          }
        }
      }
      const hive = this.bloom && i !== 1;
      for (let dx = -5; dx <= 5; dx++)
        for (let dz = -5; dz <= 5; dz++) {
          const r = Math.hypot(dx, dz);
          if (r > 5) continue;
          if (hive) {
            // A hollow hive. The low south entrance is its only opening.
            for (let y = 1; y <= 10; y++) {
              if (Math.abs(dx) < 2 && dz > 0 && y < 4) continue;
              if (Math.abs(Math.hypot(r, y - 5) - 4.5) < .75)
                put(dx, y, dz, (y >> 1) % 2 ? this.ore : this.rock);
            }
          } else if (this.bloom) {
            if (r > 3 && (dz < 0 || Math.abs(dx) > 1))
              for (let y = 1; y <= 3; y++) put(dx, y, dz, (dx + y + dz) % 3 ? this.rock : B.waxleaf);
            if (dz === -2 && dx % 2 === 0 && Math.abs(dx) <= 2) put(dx, 1, dz, B.opalOre);
          } else {
            const roof = 3 + Math.round(dz * .55);
            put(dx, roof, dz, Math.abs(dx) % 2 ? this.rock : this.ground);
            if (r > 4 && i === 1 && Math.abs(dx) > 1) {
              put(dx, 1, dz, B.chalkPearl);
              put(dx, roof - 1, dz, B.chalkPearl);
            }
          }
        }
      put(0, 3, 1, B.orchidLamp);
      this.cache(site, [x, floor + 1, z]);
    }

    shrine(site) {
      // The bird fans its tail on both sides of the Summer Door. The reef
      // has an oversized pipe organ whose lowest notes reach the ground.
      const { x, z } = site, floor = this.column(x, z).h;
      for (const side of [-1, 1]) {
        for (let n = 0; n < 6; n++) {
          const height = 7 + 3 * (5 - n);
          const px = x + side * (6 + 3 * n), pz = z - 15 + n;
          for (let dy = 0; dy <= height; dy++) {
            const u = px + (this.bloom ? side * Math.floor(dy / 4) : 0);
            const eye = dy > height - 5 && dy < height;
            this.put(u, floor + dy, pz, eye ? B.sunDisk : this.rock);
            if (!this.bloom || eye) {
              this.put(u - 1, floor + dy, pz, this.trim);
              this.put(u + 1, floor + dy, pz, this.trim);
            }
            if (dy === height - 2) this.put(u, floor + dy, pz + 1, this.ore);
          }
        }
      }
    }

    treasury(site) {
      const { x, z } = site, floor = this.dais(site, 17);
      const put = (dx, dy, dz, id) => this.put(x + dx, floor + dy, z + dz, id);
      // A compass rose in gold and pearl sits beneath a fluted dome. The
      // matching north and south doorways frame the first legendary bow.
      for (let dx = -16; dx <= 16; dx++)
        for (let dz = -16; dz <= 16; dz++) {
          const r = Math.hypot(dx, dz), angle = Math.atan2(dz, dx);
          if (r > 16) continue;
          const spoke = Math.abs(Math.sin(4 * angle));
          const star = r < 11 - 7 * spoke || Math.abs(r - 13) < .65;
          put(dx, 0, dz, star ? B.sunDisk : r < 14 ? B.inkStone : B.chalkPearl);
          if (r > 14 && r <= 15 && Math.min(Math.abs(dx), Math.abs(dz)) > 3) {
            for (let y = 1; y <= 9; y++)
              if (y <= 2 || y >= 8 || Math.abs(Math.sin(8 * angle)) < .35)
                put(dx, y, dz, y === 2 || y === 8 ? B.sunDisk : B.chalkPearl);
          }
          if (r >= 3) {
            const h = 10 + Math.round(7 * Math.sqrt(1 - (r / 16) ** 2));
            const rib = spoke < .25 || r <= 4 || r > 15;
            put(dx, h, dz, rib ? B.sunDisk : this.trim);
            if (rib) put(dx, h - 1, dz, B.chalkPearl);
          }
        }
      for (const [i, [dx, dz]] of [[0, -9], [-7, -6], [-10, 1], [10, 1], [7, -6]].entries()) {
        const jewel = [B.sunDisk, B.blossomTile, B.reefBrick, B.nectarOre, B.mycelium][i];
        for (let u = -2; u <= 2; u++) {
          for (let v = -1; v <= 2; v++) put(dx + u, 0, dz + v, Math.abs(u) === 2 ? B.sunDisk : jewel);
          for (let y = 1; y <= 7; y++)
            if (Math.abs(u) === 2 || y >= 7 - Math.abs(u)) put(dx + u, y, dz - 1, y % 3 ? jewel : B.sunDisk);
        }
        put(dx, 5, dz - 1, B.orchidLamp);
        put(dx, 1, dz, B.sunDisk);
        put(dx, 2, dz, B.reliquary);
        this.exhibits.push({ x: x + dx, y: floor + 2, z: z + dz });
      }
    }

    chartMark(x, z) {
      const gate = this.gates.find(g => Math.abs(x - g.x) <= 8 && Math.abs(z - g.z) <= 8 &&
        Math.hypot(x - g.x, z - g.z) <= 8);
      if (gate) return { h: gate.y - 1, color: D.blocks[this.trim].color };
      if (Math.abs(x) <= 17 && Math.abs(z) <= 17 && x * x + z * z <= 289)
        return { h: this.exhibits[0].y - 2, color: D.blocks[B.sunDisk].color };
      return null;
    }
  }
  return HighwaterTerrain;
});
