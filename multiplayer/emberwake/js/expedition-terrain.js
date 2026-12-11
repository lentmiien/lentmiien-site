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
      this.deepOre = this.light ? B.heliodorSeam : B.vesperSeam;
      this.seep = this.light ? B.flareCrust : B.gasCrust;
      this.lamp = this.light ? B.auroralLamp : B.choirLamp;
      const surveys = R.surveys[this.world.realm];
      this.networks = surveys.map((survey, i) => this.surveyCave(survey, i));
      for (const gate of R.gates[this.world.realm]) this.gate(gate, true, [this.masonry, this.inlay]);
      R.caches[this.world.realm].filter(site => !site.survey).forEach((site, i) => {
        if (site.gate) this.surveyVault(site);
        else this.landmark(site, i);
      });
      this.networks.forEach((cave, i) => this.surveyRooms(cave, i));
      for (const cave of this.networks) {
        const [x, y, z] = cave.entrance;
        // Twin signal lamps stand on opposite sides of the cut, visible on approach.
        for (const side of [-1, 1]) {
          const pz = z + side * 3, ground = this.column(x, pz).h;
          for (let h = Math.min(ground, y - 1); h <= y + 3; h++) this.put(x, h, pz, this.band);
          this.put(x, y + 2, pz, this.ore);
          this.put(x, y + 4, pz, this.lamp);
        }
      }
      // Four low, spaced markers outline the fight without blocking the boss's footing.
      for (const [dx, dz] of [[-12, 0], [12, 0], [-9, 12], [9, 12]]) {
        const x = this.arena.x + dx, z = this.arena.z + dz, h = this.column(x, z).h;
        this.put(x, h, z, this.masonry);
        this.put(x, h + 1, z, this.inlay);
      }
    }
    surveyCave(site, i) {
      // The original two entrances, ramps and main chambers retain their footprint.
      const { x, z } = site;
      const cave = this.cavern({ id: i < 2 ? this.regionList[i].id : site.id, x: x + 58, z: z - 18 });
      if (i >= 2) {
        const top = cave.entrance[1];
        const point = (dx, part, dz) => [x + dx, Math.round(top + (5 - top) * part), z + dz];
        // The aqueduct follows a bent flume. The observatory folds back beneath
        // its upper gallery, keeping even the final archive inland.
        const main = i === 2
          ? [cave.entrance, point(5, 0, 0), point(29, .3, 0), point(37, .56, -17), point(52, .76, -25), point(74, 1, -25)]
          : [cave.entrance, point(5, 0, 0), point(24, .25, -4), point(33, .5, 14), point(26, .71, 33), point(5, .94, 40), point(-6, 1, 40)];
        const spur = i === 2
          ? [main[2], point(29, .38, 10), point(18, .47, 22)]
          : [main[2], point(23, .34, -16), point(10, .42, -23)];
        cave.paths = [main, spur];
        cave.chamber = main[main.length - 1];
      }
      const [cx, cy, cz] = cave.chamber;
      const turn = i % 2 ? -1 : 1;
      const reach = 21 + this.hash(cx, cz, this.seed + 900) % 10;
      const bend = 10 + this.hash(cx, cz, this.seed + 901) % 8;
      cave.surveyId = site.id;
      cave.workshop = cave.paths[1][2];
      const cut = [cx + bend, cy + 3, cz + turn * reach];
      cave.vault = [cx - 14, cy + 1, cz + turn * (reach + 29)];
      // The first route follows the marked wall. A narrow ore drift joins the
      // opposite side of the deep cutting and returns to the main hall.
      cave.paths.push([
        cave.chamber, [cx + bend, cy, cz + 6 * turn], cut,
        [cx - 8, cy + 2, cut[2] + 9 * turn], cave.vault
      ], [
        cave.chamber, [cx - 8, cy, cz + 9 * turn],
        [cx - 4, cy + 2, cut[2]], cut
      ]);
      cave.cutting = cut;
      const points = cave.paths.flat();
      cave.bounds = {
        minX: Math.min(...points.map(p => p[0])) - 7, maxX: Math.max(...points.map(p => p[0])) + 7,
        minZ: Math.min(...points.map(p => p[2])) - 7, maxZ: Math.max(...points.map(p => p[2])) + 7
      };
      return cave;
    }
    surveyRooms(cave, i) {
      const caches = R.caches[this.world.realm].filter(c => c.survey === cave.surveyId);
      this.layWalks(cave);
      // Leave uninterrupted two-block-wide approaches through each hall.
      this.carveRoom(cave.workshop, 4, 4, 4);
      this.carveRoom(cave.chamber, 7, 5, 7);
      this.carveRoom(cave.cutting, 5, 4, 5);
      this.carveRoom(cave.vault, 5, 6, 6);
      this.decorateHall(cave.chamber, i);
      const [sx, sy, sz] = cave.workshop;
      this.put(sx - 3, sy, sz - 1, this.light ? B.prepCounter : B.shelf);
      this.put(sx - 3, sy + 1, sz - 1, this.lamp);
      this.put(sx - 3, sy, sz, this.light ? B.sunwheel : B.nightjarChimes);
      const [x, y, z] = cave.cutting;
      for (let dx = -3; dx <= 2; dx++)
        for (let dy = 0; dy <= 2; dy++)
          if ((dx + dy + i) % 3 !== 0) this.put(x + dx, y + dy, z - 4, this.deepOre);
      // Hot crust flanks the narrow cutting. The inlaid central crossing stays dry.
      for (const dx of [-3, 3]) {
        this.put(x + dx, y - 1, z + 1, this.seep);
        this.vents.push({ x: x + dx, y: y - 1, z: z + 1 });
      }
      const [vx, vy, vz] = cave.vault;
      for (const side of [-1, 1]) {
        for (let j = 0; j < 4; j++) this.put(vx + side * 4, vy + j, vz - 2, this.band);
        this.put(vx + side * 4, vy + 4, vz - 2, this.lamp);
      }
      this.put(vx, vy + 2, vz - 4, this.light ? B.sunDisk : B.eclipseTile);
      this.surveyCache(caches[0], cave.workshop);
      this.surveyCache(caches[1], cave.vault);
      // Marks at head height distinguish the winding exit from the ore drift.
      for (const [px, py, pz] of cave.paths[2].slice(1, -1)) {
        this.put(px + 2, py + 1, pz, this.inlay);
        this.put(px + 2, py + 2, pz, this.lamp);
      }
    }
    layWalks(cave) {
      // A cut across a steep surface terrace can otherwise start above a drop.
      // Lay a three-wide tread along every route, level with each room at its sill.
      const radius = new Map([[cave.chamber, 7], [cave.workshop, 4], [cave.cutting, 5], [cave.vault, 6]]);
      for (const path of cave.paths) {
        for (let j = 1; j < path.length; j++) {
          const a = path[j - 1], b = path[j];
          const dx = b[0] - a[0], dz = b[2] - a[2], dy = b[1] - a[1];
          const steps = Math.max(Math.abs(dx), Math.abs(dz));
          const start = Math.min(radius.get(a) || 0, steps - Math.abs(dy));
          const end = Math.max(start + Math.abs(dy), steps - (radius.get(b) || 0));
          for (let n = 0; n <= steps; n++) {
            const x = a[0] + Math.round(dx * n / steps), z = a[2] + Math.round(dz * n / steps);
            const y = a[1] + Math.round(dy * unit((n - start) / Math.max(1, end - start)));
            for (const side of [-1, 0, 1]) {
              const px = x + (Math.abs(dz) > Math.abs(dx) ? side : 0);
              const pz = z + (Math.abs(dx) >= Math.abs(dz) ? side : 0);
              this.put(px, y - 1, pz, side === -1 ? this.inlay : this.rock);
              for (let h = 0; h < 3; h++) this.put(px, y + h, pz, 0);
            }
          }
        }
      }
    }
    carveRoom(center, width, depth, height) {
      const [x, y, z] = center;
      for (let dx = -width; dx <= width; dx++)
        for (let dz = -depth; dz <= depth; dz++) {
          // Bevel the corners and spring the roof down over the side aisles.
          if (Math.abs(dx) + Math.abs(dz) > width + depth - 2) continue;
          const roof = height - Math.max(0, Math.abs(dx) - width + 2);
          this.put(x + dx, y - 1, z + dz, dx === 0 ? this.inlay : this.masonry);
          for (let dy = 0; dy < roof; dy++) this.put(x + dx, y + dy, z + dz, 0);
          this.put(x + dx, y + roof, z + dz, this.rock);
        }
    }
    decorateHall([x, y, z], i) {
      const put = (dx, dy, dz, id) => this.put(x + dx, y + dy, z + dz, id);
      for (const side of [-1, 1]) {
        if (i === 0) {
          // Pressed brass counterweights on the Strand; ranks of fluted pipes below the mere.
          for (let dz = -3; dz <= 3; dz += 2) {
            const h = 3 + Math.floor((dz + 3) / 2);
            if (this.light) {
              for (let j = h; j < 7; j++) put(side * 4, j, dz, B.fence);
              put(side * 4, h - 1, dz, B.copperTile);
              put(side * 4, h - 2, dz, this.inlay);
            } else {
              for (let j = 0; j < h; j++) put(side * 4, j, dz, this.band);
              put(side * 4, h - 1, dz + 1, this.inlay);
            }
          }
        } else if (i === 1) {
          for (let dz = -3; dz <= 3; dz += 3)
            for (let h = 0; h < 6; h++) {
              const dx = side * (5 - Math.max(0, h - 2));
              put(dx, h, dz, this.light ? B.glass : B.chalkPearl);
              if (h === 2) put(dx, h, dz + 1, this.lamp);
            }
        } else if (i === 2) {
          for (let dx = 2; dx <= 5; dx++)
            for (let dz = -3; dz <= 3; dz++) {
              if (dz === 0) continue;
              put(side * dx, -1, dz, 0);
              put(side * dx, -2, dz, this.deepOre);
            }
          for (let h = 0; h <= 4; h++) put(side * 5, h, 0, this.masonry);
          put(side * 5, 4, 1, this.lamp);
        } else {
          for (let dz = -3; dz <= 3; dz += 3) {
            for (let h = 0; h <= 3; h++) put(side * 4, h, dz, this.light ? this.band : B.shelf);
            put(side * 4, 4, dz, this.light ? B.glass : this.lamp);
          }
          for (let j = 0; j < 4; j++) put(side * (3 - j), 3 + j, -4, this.inlay);
        }
      }
    }
    surveyCache(site, [x, y, z]) {
      // A coffer cannot be mined. Edited cells remain in the checkpoint even
      // after another edit, so the first untouched plinth stays stable on reload.
      for (const dz of [-2, -1, 0, 1, 2])
        for (const dx of [0, 1, -1, 2, -2]) {
          const cx = x + dx, cz = z + dz;
          if (this.world.edits.get(this.world.chunkKey(cx, cz))?.has(this.world.index(cx, y, cz))) continue;
          this.cache(site, [cx, y, cz]);
          return;
        }
      // A crew can excavate an entire room before upgrading. A reserve copy
      // in the protected arrival plinth keeps its receipt obtainable in that case.
      const gate = this.gates[0], ix = R.caches[this.world.realm].filter(s => s.survey).indexOf(site);
      const cx = gate.x + [-5, -4, 4, 5][ix % 4], cz = gate.z + (ix < 4 ? -3 : 3);
      this.cache({ ...site, relocated: true }, [cx, gate.y, cz]);
    }
    hazardAt(x, y, z) {
      for (const v of this.vents) {
        if (y < v.y || y > v.y + 3 || Math.hypot(x - v.x - .5, z - v.z - .5) > 1.35) continue;
        if (this.world.get(v.x, v.y, v.z) === this.seep && !this.world.solid(v.x, v.y + 1, v.z))
          return { name: this.light ? 'Glassfire seep' : 'Vesper gas pocket', damage: this.light ? 21 : 24 };
      }
      return null;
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
          else if (y <= 12 && h - y >= 14 && seam === 7 && band <= 2) id = this.deepOre;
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
