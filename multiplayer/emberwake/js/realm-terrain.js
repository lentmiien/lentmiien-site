/* Seeded continental terrain and chunk-indexed, hand-built expedition landmarks. */
(function (root, factory) {
  const api = factory(
    typeof module === 'object' ? require('./data.js') : root.EWData,
    typeof module === 'object' ? require('./realm-content.js') : root.EWRealms
  );
  if (typeof module === 'object') module.exports = api;
  else root.EWRealmTerrain = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D, R) {
  'use strict';

  const B = D.ids,
    H = D.C.height;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const vents = [
    [2, -221],
    [16, -226],
    [-19, -208],
    [12, -258],
    [25, -270],
    [208, 124],
    [187, 99],
    [221, 89]
  ];
  const routes = [
    [-114, 205, -33, 90],
    [-33, 90, 202, 109],
    [-33, 90, -199, -113],
    [-199, -113, 7, -238],
    [7, -238, 236, -153],
    [236, -153, 202, 109]
  ];
  function besideTrail(x, z) {
    for (const [ax, az, bx, bz] of routes) {
      if (
        x < Math.min(ax, bx) - 3 ||
        x > Math.max(ax, bx) + 3 ||
        z < Math.min(az, bz) - 3 ||
        z > Math.max(az, bz) + 3
      )
        continue;
      const dx = bx - ax,
        dz = bz - az,
        t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
      if ((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2 < 3) return true;
    }
    return false;
  }
  class RealmTerrain {
    constructor(world, noise, hash, layout) {
      this.world = world;
      this.noise = noise;
      this.hash = hash;
      this.seed = world.seed;
      this.structures = new Map();
      this.gates = [];
      this.wayCaches = [];
      this.networks = [];
      this.vents = [];
      this.prepare(layout);
      // The first plinth is always protected, including on relocated v1 home sites.
      if (!D.items[world.realm + 'Dew']) return;
      const { x, y, z } = this.gates[0];
      world.dewWell = [x + 3, y, z + 2];
      this.put(...world.dewWell, B.dewWell);
    }
    prepare(layout) {
      const world = this.world, reach = world.realm === 'reach';
      if (reach) {
        this.networks = R.regions.map((region) => this.cavern(region));
        this.vents = vents.map(([x, z]) => ({ x, z, y: this.column(x, z).h + 1 }));
        for (const v of this.vents) this.vent(v);
      }
      const move = (site, i) => ({
        ...site,
        x: site.x + (layout?.[i][0] || 0),
        z: site.z + (layout?.[i][1] || 0)
      });
      for (const site of reach ? R.gates.reach : R.homeGates(layout)) {
        if (site.id === R.sunwake.gate.id) R.sunwake.build(this);
        else this.gate(site, reach);
      }
      if (reach) {
        R.caches.reach.forEach((site, i) => {
          if (site.gate) this.surveyVault(site);
          else this.landmark(site, i);
        });
        this.milestones();
      } else {
        R.caches.home.forEach((site, i) => this.salvage(move(site, i + 1), i));
      }
    }
    column(x, z) {
      const n = this.noise,
        s = this.seed;
      const a = Math.atan2(z, x),
        r = Math.hypot(x, z);
      const coastline =
        408 +
        30 * Math.sin(3 * a + 0.6) +
        25 * Math.cos(5 * a - 0.8) +
        14 * Math.sin(8 * a) +
        (n(x / 39, z / 39, s + 71) - 0.5) * 25;
      const inland = coastline - r;
      if (inland < -10) return { h: 3 + Math.floor(4 * n(x / 33, z / 33, s + 94)), island: null };
      const wx = x + 23 * (n(x / 72, z / 72, s + 310) - 0.5),
        wz = z + 23 * (n(x / 72, z / 72, s + 311) - 0.5);
      let region,
        nearest = Infinity;
      for (const candidate of R.regions) {
        const d = (candidate.x - wx) ** 2 + (candidate.z - wz) ** 2;
        if (d < nearest) {
          nearest = d;
          region = candidate;
        }
      }
      const ridge = 1 - Math.abs(2 * n(x / 48, z / 48, s + 65) - 1);
      const crown = Math.exp(-((x + 8) ** 2 / 27400 + (z + 227) ** 2 / 10600));
      const mesa = Math.exp(-((x - 215) ** 2 / 18000 + (z - 127) ** 2 / 19700));
      const rolling = n(x / 51, z / 51, s + 91);
      let plateau = 19 + 9 * rolling + ridge * 3 + crown * (19 + 15 * ridge) + mesa * (8 + 10 * rolling);
      // The river winds from a salt spring to the southern sea. It can be
      // crossed on foot at the amber ford or followed in a small boat.
      const riverX = 52 + 45 * Math.sin(z / 61) + 11 * Math.sin(z / 26);
      const bed = Math.abs(x - riverX),
        river = clamp((z + 100) / 100, 0, 1) * clamp((17 - bed) / 13, 0, 1);
      plateau += river * ((Math.abs(z - 117) < 7 ? 12 : 8) - plateau);
      const h = Math.floor(8 + clamp((inland + 5) / 46, 0, 1) * (plateau - 8));
      return { h, island: h >= D.C.sea ? region : null };
    }
    cavern(region) {
      const x = region.x - 58,
        z = region.z + 18,
        y = this.column(x, z).h + 1;
      const ramp = (step) => Math.round(y - ((y - 5) * step) / 67);
      const main = [
        [x, y, z],
        [x + 4, y, z],
        [x + 31, ramp(27), z - 2],
        [x + 63, ramp(59), z + 2],
        [x + 71, 5, z + 5],
        [x + 78, 5, z + 6]
      ];
      const branch = [
        main[2],
        [x + 32, Math.max(6, main[2][1] - 3), z + 12],
        [x + 43, Math.max(6, main[2][1] - 7), z + 21]
      ];
      return {
        island: region.id,
        entrance: main[0],
        paths: [main, branch],
        chamber: main[main.length - 1]
      };
    }
    put(x, y, z, id) {
      if (!Number.isInteger(y) || y < 1 || y >= H) return;
      const ck = Math.floor(x / 16) + ',' + Math.floor(z / 16);
      if (!this.structures.has(ck)) this.structures.set(ck, []);
      this.structures.get(ck).push([y * 256 + (z & 15) * 16 + (x & 15), id]);
    }
    gate(site, onLand, palette, level = false) {
      const { x, z, future } = site,
        floor = onLand ? this.column(x, z).h : 13;
      const [material, accent] = palette || (future ? [B.hearthShale, B.cobaltSeam] : [B.wardBrick, B.waystone]);
      // Build a level, climbable circular plinth. Clear enough air for the
      // ceiling and for arrivals even under the waxwood canopy.
      for (let dx = -8; dx <= 8; dx++)
        for (let dz = -8; dz <= 8; dz++) {
          const radius = Math.hypot(dx, dz);
          if (radius > 8) continue;
          const top = level ? floor : floor - Math.max(0, Math.ceil(radius) - 5);
          for (let y = onLand ? Math.min(this.column(x + dx, z + dz).h, top) : 3; y <= top; y++)
            this.put(x + dx, y, z + dz, material);
          for (let y = top + 1; y <= Math.min(H - 1, floor + 12); y++) this.put(x + dx, y, z + dz, 0);
          this.put(
            x + dx,
            top,
            z + dz,
            (radius > 4 && radius <= 5) || (dx === 0 && dz > 0) ? accent : material
          );
        }
      for (const sign of [-1, 1]) {
        for (let j = 0; j < 6; j++) {
          const dx = sign * (j > 3 ? 2 : 3);
          this.put(x + dx, floor + j + 1, z, material);
          this.put(x + dx, floor + j + 1, z - 1, j % 3 === 1 ? accent : material);
        }
        this.put(x + sign, floor + 7, z, accent);
      }
      this.put(x, floor + 7, z, material);
      this.put(x, floor + 1, z, future ? B.dormantGate : B.reachGate);
      this.gates.push({ ...site, y: floor + 1 });
    }
    surveyVault(site) {
      // All cells lie within an existing eight-block gate reserve. Old player
      // construction cannot occupy a quest coffer or the stairs down to it.
      const gate = this.gates.find(g => g.id === site.gate);
      const { dx, dz } = site, floor = gate.y - 1;
      for (let step = 3; step <= 7; step++) {
        const bottom = floor - 3 + Math.max(0, step - 5);
        for (let side = -1; side <= 1; side++) {
          const x = gate.x + step * dx - side * dz, z = gate.z + step * dz + side * dx;
          this.put(x, bottom, z, side === 0 ? B.waystone : B.wardBrick);
          for (let y = bottom + 1; y <= floor + (step <= 4 ? -1 : 3); y++) this.put(x, y, z, 0);
        }
      }
      this.cache(site, [site.x, floor - 2, site.z]);
    }
    chartMark(x, z) {
      for (const { x: gx, y, z: gz, id } of this.gates) {
        if (id === R.sunwake.gate.id) continue; // The hollow has its own terrain profile.
        const r = Math.hypot(x - gx, z - gz);
        if (r <= 8) return { h: y - 1 - Math.max(0, Math.ceil(r) - 5), color: D.blocks[B.wardBrick].color };
      }
      return null;
    }
    salvage(site, index) {
      const { x, z } = site,
        material = [B.quillChalk, B.sandstone, B.darkwood][index],
        trim = [B.jadeOre, B.honeyMica, B.leaves][index];
      // Each coffer has an open, swim-in side. The clues are visible from a boat.
      const y = index === 1 ? 11 : 7;
      for (let dx = -4; dx <= 4; dx++)
        for (let dz = -3; dz <= 3; dz++) {
          this.put(x + dx, y - 1, z + dz, material);
          for (let h = 0; h < 4; h++) this.put(x + dx, y + h, z + dz, 0);
          if (Math.abs(dx) === 4 || dz === -3)
            for (let h = 0; h < 3; h++) this.put(x + dx, y + h, z + dz, material);
          this.put(x + dx, y + 3, z + dz, index === 2 ? B.plank : material);
        }
      for (let n = -1; n <= 1; n += 2) {
        const px = x + n * 3;
        for (let h = y + 4; h <= 16 + (n === 1 ? 2 : 0); h++) this.put(px, h, z, material);
        this.put(px, 17 + (n === 1 ? 2 : 0), z, trim);
        if (index === 2) {
          this.put(px + 1, 17 + (n === 1 ? 2 : 0), z, trim);
          this.put(px, 17 + (n === 1 ? 2 : 0), z + 1, trim);
        }
      }
      if (index === 0) {
        for (let dz = -1; dz <= 7; dz++) this.put(x, y - 1, z + dz, B.quillChalk);
        for (let dz = -1; dz <= 2; dz++) {
          this.put(x - 3, 15 - Math.abs(dz), z + dz, B.jadeOre);
          this.put(x + 3, 16 - Math.abs(dz), z + dz, B.jadeOre);
        }
      } else if (index === 1) {
        for (let dx = -3; dx <= 3; dx++)
          for (let dy = -3; dy <= 3; dy++) {
            const ring = Math.hypot(dx, dy);
            if (ring > 2.2 && ring < 3.5) this.put(x + dx, 15 + dy, z + Math.round(dx / 2), trim);
          }
        this.put(x, 13, z, B.glass);
      } else {
        for (let j = 0; j <= 4; j++) this.put(x, 13 + j, z - 2, B.log);
        for (let dx = -2; dx <= 2; dx++)
          for (let dz = -2; dz <= 2; dz++) {
            if (Math.abs(dx) + Math.abs(dz) <= 3) this.put(x + dx, 18, z - 2 + dz, B.leaves);
          }
      }
      this.cache(site, [x, y, z - 1]);
    }
    cache(site, chest) {
      this.put(...chest, B.wayCoffer);
      this.wayCaches.push({ ...site, chest });
    }
    landmark(site, i) {
      const { x, z } = site,
        floor = this.column(x, z).h + 1;
      const stone = [B.wardBrick, B.ochreLoam, B.redwood, B.hearthShale, B.quillChalk][i];
      const trim = [B.waystone, B.sunwheel, B.waxleaf, B.opalSeam, B.cobaltSeam][i];
      const put = (dx, y, dz, id = stone) => this.put(x + dx, y, z + dz, id);
      for (let dx = -8; dx <= 8; dx++)
        for (let dz = -6; dz <= 6; dz++) {
          const ground = this.column(x + dx, z + dz).h;
          for (let y = Math.min(ground, floor - 1); y < floor; y++) put(dx, y, dz);
          for (let y = floor; y < Math.min(H, floor + 13); y++) put(dx, y, dz, 0);
        }
      if (i === 0) {
        // Lit stone causeway with an accessible crawlspace underneath.
        for (let dz = -6; dz <= 6; dz++) for (let dx = -2; dx <= 2; dx++) put(dx, floor + 3, dz);
        for (const dz of [-6, 0, 6])
          for (const dx of [-2, 2]) {
            for (let y = 0; y <= 5; y++) put(dx, floor + y, dz);
            put(dx, floor + 6, dz, B.lantern);
          }
        for (let j = 0; j < 4; j++) put(3 + j, floor + 3 - j, 5);
        this.cache(site, [x, floor, z - 5]);
      } else if (i === 1) {
        // A half-buried cog with an offset maintenance hatch.
        for (let dx = -7; dx <= 7; dx++)
          for (let dy = 0; dy <= 12; dy++) {
            const radius = Math.hypot(dx, dy - 5);
            if (
              (radius >= 4.5 && radius < 6) ||
              (radius >= 5.7 && radius < 7 && (dx % 3 === 0 || dy % 3 === 0))
            )
              put(dx, floor + dy, 0, B.wardBrick);
            if (dy === 5 || (dx === 0 && dy > 2)) put(dx, floor + dy, 0, B.copperOre);
          }
        for (let dx = -3; dx <= 3; dx++) put(dx, floor + 3, -2, stone);
        put(0, floor + 5, 1, trim);
        this.cache(site, [x + 2, floor, z - 2]);
      } else if (i === 2) {
        for (const dx of [-5, 5])
          for (const dz of [-3, 3]) for (let j = 0; j < 10; j++) put(dx, floor + j, dz);
        for (let dx = -5; dx <= 5; dx++)
          for (let dz = -3; dz <= 3; dz++) {
            put(dx, floor + 5, dz, B.plank);
            if (dz === -3) put(dx, floor + 9, dz, dx % 2 === 0 ? trim : stone);
          }
        for (let dx = -4; dx <= 4; dx += 2)
          for (let j = 6; j < 9; j++) put(dx, floor + j, -3, B.opalScreen);
        for (let j = 0; j <= 5; j++) put(-7 + j, floor + j, 4, B.plank);
        this.cache(site, [x + 4, floor + 6, z - 2]);
      } else if (i === 3) {
        for (let k = 0; k < 9; k++) {
          const dx = ((k % 3) - 1) * 5,
            dz = (Math.floor(k / 3) - 1) * 4,
            height = 3 + ((k * 5) % 8);
          for (let j = 0; j < height; j++)
            for (const [ox, oz] of [
              [-1, 0],
              [1, 0],
              [0, -1],
              [0, 1]
            ])
              put(dx + ox, floor + j, dz + oz, j === height - 1 ? trim : stone);
        }
      } else {
        for (let j = 0; j < 140; j++) {
          const angle = (j * Math.PI) / 70;
          if (angle > 0.8 && angle < 1.2) continue;
          const dx = Math.round(7 * Math.cos(angle)),
            dy = Math.round(6 + 6 * Math.sin(angle));
          put(dx, floor + dy, Math.round(dx / 3), trim);
          put(Math.round(dx / 2), floor + dy, -Math.round(dx / 1.6), stone);
        }
        for (let h = 0; h < 7; h++) put(0, floor + h, 0, B.wardBrick);
        put(0, floor + 7, 0, B.opalSeam);
      }
      const cave = this.networks[i];
      // The entrance lamp and alternating veins lead to a vaulted chamber.
      const [cx, cy, cz] = cave.chamber,
        [ex, ey, ez] = cave.entrance;
      this.put(ex - 3, ey, ez, B.waystone);
      this.put(ex - 3, ey + 1, ez, B.lantern);
      for (let k = -3; k <= 3; k++) this.put(cx + k, cy - 1, cz + 1, k % 2 ? B.cobaltSeam : B.opalSeam);
      this.put(cx - 3, cy, cz + 2, B.lantern);
      if (site.cave) this.cache(site, [cx, cy, cz + 3]);
    }
    vent({ x, y, z }) {
      for (let dx = -2; dx <= 2; dx++)
        for (let dz = -2; dz <= 2; dz++) {
          if (dx * dx + dz * dz > 5) continue;
          const h = this.column(x + dx, z + dz).h;
          this.put(x + dx, h, z + dz, B.hearthShale);
        }
      this.put(x, y, z, B.fumarole);
    }
    milestones() {
      for (const [ax, az, bx, bz] of routes) {
        const count = Math.floor(Math.hypot(bx - ax, bz - az) / 44);
        for (let j = 1; j < count; j++) {
          const x = Math.round(ax + ((bx - ax) * j) / count) + 3,
            z = Math.round(az + ((bz - az) * j) / count),
            y = this.column(x, z).h + 1;
          this.put(x, y, z, B.wardBrick);
          this.put(x, y + 1, z, B.waystone);
        }
      }
    }
    outcrop(cells, local, x, h, z, region) {
      // Off-trail silhouettes come from small seeded parcels. Sampling by world
      // position keeps the same reed fans and crystal blades across chunk edges.
      const gx = Math.floor(x / 27),
        gz = Math.floor(z / 27);
      const roll = this.hash(gx, gz, this.seed + 513);
      if (roll % 3 === 0) return;
      const dx = x - (gx * 27 + 8 + (roll % 11));
      const dz = z - (gz * 27 + 8 + ((roll >>> 10) % 11));
      if (Math.abs(dx) > 6 || Math.abs(dz) > 3) return;
      let height, material, cap;
      if (region === 'reachFen') {
        if (Math.abs(dx) + Math.abs(dz) > 4 || (dx * dx + dz + 17) % 3 !== 0) return;
        height = 1 + (Math.abs(dx - dz) % 4);
        material = B.bamboo;
        cap = B.waxleaf;
      } else if (region === 'reachCopper') {
        // Wind-carved horizontal fins run in alternating bands of warm rock.
        height = Math.max(0, 6 - Math.abs(dx) - Math.abs(dz) * 3);
        material = B.ochreLoam;
        cap = B.sandstone;
      } else if (region === 'reachCrown') {
        height = Math.max(0, 9 - Math.abs(dx) * 2 - Math.abs(dz) * 3);
        material = B.hearthShale;
        cap = B.basalt;
      } else {
        // White and lavender blades grow in staggered pairs in the salt basin.
        height = Math.max(0, 7 - Math.abs(dx + dz) * 3 - Math.abs(Math.abs(dz) - 2) * 3);
        material = B.cobaltSeam;
        cap = B.quillChalk;
      }
      for (let j = 1; j <= height && h + j < H; j++) {
        cells[(h + j) * 256 + local] =
          j === height || (region === 'reachCopper' && j % 3 === 0) ? cap : material;
      }
    }
    baseChunk(cx, cz, caveColumn) {
      const cells = D.createChunk();
      for (let lz = 0; lz < 16; lz++)
        for (let lx = 0; lx < 16; lx++) {
          const x = cx * 16 + lx,
            z = cz * 16 + lz,
            local = lz * 16 + lx,
            col = this.column(x, z),
            h = col.h;
          const region = col.island,
            id = region?.id,
            pattern = this.noise(x / 19, z / 19, this.seed + 101);
          const [lo, hi] = caveColumn(x, z, this.networks);
          let surface = region ? B[region.surface] : B.sand;
          if (id === 'reachGlass') surface = pattern > 0.74 ? B.cobaltSeam : B.quillChalk;
          if (h < 15) surface = B.sand;
          if (region && x * x + z * z >= R.limits.warning ** 2) surface = B.hearthShale;
          const trail = region && besideTrail(x, z);
          if (trail && h >= 13) surface = B.ochreLoam;
          for (let y = 0; y <= h; y++) {
            if (y >= lo && y < hi) continue;
            const vein =
              (Math.floor(x / 3) +
                Math.floor(z / 4) +
                Math.floor(y / 2) +
                Math.floor(pattern * 20) +
                1000) %
              17;
            const mineral = vein === 0 ? B.opalSeam : vein === 5 ? B.cobaltSeam : B.hearthShale;
            cells[y * 256 + local] =
              y === 0
                ? B.bedrock
                : y === h
                  ? surface
                  : y >= h - 2 && id !== 'reachGlass'
                    ? B.ochreLoam
                    : mineral;
          }
          if (!region || h <= 14 || lo < h + 8 || trail) continue;
          if (id !== 'reachPines') {
            this.outcrop(cells, local, x, h, z, id);
            continue;
          }
          // Parcel-local redwoods have continuous crowns across chunk seams.
          const gx = Math.floor(x / 12),
            gz = Math.floor(z / 12);
          const roll = this.hash(gx, gz, this.seed + 291);
          if (roll % 4 === 0) continue;
          const tx = gx * 12 + 5 + (roll % 3),
            tz = gz * 12 + 5 + ((roll >>> 4) % 3);
          const dx = Math.abs(tx - x),
            dz = Math.abs(tz - z);
          if (dx + dz > 4) continue;
          const base = this.column(tx, tz).h,
            crown = base + 8 + (roll % 4);
          if (besideTrail(tx, tz)) continue;
          for (let y = Math.max(h + 1, base + 1); y <= crown; y++) {
            if (dx === 0 && dz === 0 && y <= crown - 2) cells[y * 256 + local] = B.redwood;
            else if (y >= crown - 4 && dx + dz <= 1 + Math.min(3, crown - y))
              cells[y * 256 + local] = B.waxleaf;
          }
        }
      return cells;
    }
    finish(cx, cz, cells) {
      for (const [index, id] of this.structures.get(cx + ',' + cz) || []) cells[index] = id;
    }
    hazardAt(x, y, z) {
      for (const v of this.vents) {
        if (y < v.y - 0.3 || y > v.y + 3 || Math.hypot(x - v.x - 0.5, z - v.z - 0.5) > 1.8) continue;
        if (this.world.get(v.x, v.y, v.z) === B.fumarole && !this.world.solid(v.x, v.y + 1, v.z))
          return { name: 'Scalding fumarole', damage: 18 };
      }
      return null;
    }
  }
  return RealmTerrain;
});
