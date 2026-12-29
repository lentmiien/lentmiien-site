(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./data.js') : root.EWData);
  if (typeof module === 'object') module.exports = api;else root.EWWorld = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D) {
  'use strict';

  const {
    C,
    ids: B,
    islands,
    islets,
    blocks
  } = D;
  const soundings = typeof module === 'object' ? require('./soundings.js') : window.EWSoundings;
  const SkyTerrain = typeof module === 'object' ? require('./sky-terrain.js') : window.EWSkyTerrain;
  const realms = typeof module === 'object' ? require('./realm-content.js') : window.EWRealms;
  const RealmTerrain = typeof module === 'object' ? require('./realm-terrain.js') : window.EWRealmTerrain;
  const ExpeditionTerrain = typeof module === 'object' ? require('./expedition-terrain.js') : window.EWExpeditionTerrain;
  const FrontierTerrain = typeof module === 'object' ? require('./frontier-terrain.js') : window.EWFrontierTerrain;
  const SolsticeTerrain = typeof module === 'object' ? require('./solstice-terrain.js') : window.EWSolsticeTerrain;
  const DescentTerrain = typeof module === 'object' ? require('./descent-terrain.js') : window.EWDescentTerrain;
  const OrreryTerrain = typeof module === 'object' ? require('./orrery-terrain.js') : window.EWOrreryTerrain;
  const CircuitTerrain = typeof module === 'object' ? require('./circuit-terrain.js') : window.EWCircuitTerrain;
  const UnderstoryTerrain = typeof module === 'object' ? require('./understory-terrain.js') : window.EWUnderstoryTerrain;
  const AfterglowTerrain = typeof module === 'object' ? require('./afterglow-terrain.js') : window.EWAfterglowTerrain;
  const HighwaterTerrain = typeof module === 'object' ? require('./highwater-terrain.js') : window.EWHighwaterTerrain;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function hash(x, z, seed = 0) {
    let h = Math.imul(x ^ seed, 374761393) ^ Math.imul(z, 668265263);
    h = Math.imul(h ^ h >>> 13, 1274126177);
    return (h ^ h >>> 16) >>> 0;
  }
  const rand = (x, z, s) => hash(x, z, s) / 4294967295;
  function noise(x, z, s) {
    const ix = Math.floor(x),
      iz = Math.floor(z),
      u = x - ix,
      v = z - iz,
      a = u * u * (3 - 2 * u),
      b = v * v * (3 - 2 * v);
    return (rand(ix, iz, s) * (1 - a) + rand(ix + 1, iz, s) * a) * (1 - b) + (rand(ix, iz + 1, s) * (1 - a) + rand(ix + 1, iz + 1, s) * a) * b;
  }
  const key = (x, y, z) => `${x},${y},${z}`;
  function decodeKey(k) {
    return k.split(',').map(Number);
  }
  function starfall([x, z]) {
    return { id: 'starfall', name: 'Starfall Shoal', biome: 'Event island', color: blocks[B.sand].color, x, z, y: C.sea + 1 };
  }
  const defaultShoal = starfall(realms.eventSite());
  function column(x, z, seed, shoal = defaultShoal) {
    let h = 3 + Math.floor(noise(x / 35, z / 35, seed) * 3),
      island = null;
    if (Math.abs(x - shoal.x) <= realms.eventRadius && Math.abs(z - shoal.z) <= realms.eventRadius) {
      // A level sandbar one block above the tide, with a softly scalloped
      // shoreline and submerged apron inside its protected footprint.
      const shore = 26 + 4 * noise(x / 10, z / 10, seed + 83);
      const depth = Math.max(0, Math.ceil((Math.hypot(x - shoal.x, z - shoal.z) - shore) * 1.5));
      return { h: Math.max(h, C.sea - depth), island: depth ? null : shoal };
    }
    for (const i of islands) {
      // Shore noise extends a radius by at most six percent. Skip distant regions.
      if (Math.abs(x - i.x) > i.rx * 1.061 || Math.abs(z - i.z) > i.rz * 1.061) continue;
      const dx = (x - i.x) / i.rx,
        dz = (z - i.z) / i.rz,
        r = Math.hypot(dx, dz);
      const edge = 1 - r + (noise(x / 28, z / 28, seed + 17) - .5) * .12;
      if (edge > 0) {
        let ih = 9 + Math.pow(edge, .65) * i.rise + (noise(x / 19, z / 19, seed + 3) - .5) * 5 * clamp(edge * 5, 0, 1);
        if (i.id === 'dunes') ih = Math.floor(ih / 3) * 3;
        if (ih > h) {
          h = Math.floor(ih);
          island = i;
        }
      }
    }
    for (const i of islets) {
      const r = Math.hypot(x - i.x, z - i.z) / i.r;
      if (r < 1) h = Math.max(h, Math.floor(9 + (1 - r) * 10));
    }
    if (island?.id === 'tropic') {
      const site = realms.sunwake.profile(x, z, h);
      if (site) return { h: site.h, island, sunwake: true, top: site.top, color: blocks[site.top]?.color };
    }
    return { h, island };
  }
  function strataPattern(i, x, z, h, seed) {
    let offset = x / 12;
    if (i.strata === 'rings') offset = Math.hypot(x - i.x, z - i.z) / 8;
    if (i.strata === 'folds') offset = z / 10;
    if (i.strata === 'terraces') offset = h / 3;
    return noise(x / 17, z / 17, seed) * 9 + offset;
  }
  function strataBlock(i, pattern, y, roll) {
    if (roll % 43 === 0) return B[i.ore];
    const n = i.shades.length, band = Math.floor(pattern + y / 3);
    return B[i.shades[(band % n + n) % n]];
  }
  function caves(seed) {
    return islands.map(i => {
      const x = i.x - 55,
        z = i.z + 9,
        h = column(x, z, seed).h + 1;
      const main = [0, 12, 28, 44, 65, 73, 81].map((dx, j) => [x + dx, Math.round(h - (h - 5) * Math.min(1, dx / 73)), z + [0, 0, 2, 3, 3, 5, 6][j]]);
      return {
        island: i.id,
        entrance: main[0],
        paths: [main, [main[4], [x + 66, 5, z - 12], [x + 76, 4, z - 25]], [main[3], [x + 43, Math.max(5, main[3][1] - 5), z + 20], [x + 28, Math.max(5, main[3][1] - 9), z + 26]]],
        chamber: [x + 81, 5, z + 6]
      };
    });
  }
  function caveColumn(x, z, networks) {
    let lo = Infinity,
      hi = -Infinity;
    for (const c of networks) {
      if (c.bounds) {
        if (x < c.bounds.minX || x > c.bounds.maxX || z < c.bounds.minZ || z > c.bounds.maxZ) continue;
      } else if (Math.abs(x - c.entrance[0]) > 90 || Math.abs(z - c.entrance[2]) > 35) continue;
      for (const path of c.paths) for (let j = 1; j < path.length; j++) {
        const a = path[j - 1],
          b = path[j],
          dx = b[0] - a[0],
          dz = b[2] - a[2];
        const t = clamp(((x + .5 - a[0]) * dx + (z + .5 - a[2]) * dz) / (dx * dx + dz * dz), 0, 1);
        if (Math.hypot(x + .5 - a[0] - dx * t, z + .5 - a[2] - dz * t) < 2.3) {
          const floor = Math.floor(a[1] + (b[1] - a[1]) * t);
          lo = Math.min(lo, floor);
          hi = Math.max(hi, floor + 4);
        }
      }
      if (Math.hypot(x + .5 - c.chamber[0], z + .5 - c.chamber[2]) < 5.7) {
        lo = Math.min(lo, 5);
        hi = Math.max(hi, 12);
      }
    }
    return [lo, hi];
  }
  class World {
    constructor(seed = 741092, edits = {}, skyLayout = D.sky.layoutFor(), realm = 'home', homeLayout, eventSite) {
      if (!Object.hasOwn(realms.gates, realm)) throw new Error('Unknown chart');
      this.realm = realm;
      this.regions = realms.regionsFor(realm);
      this.limits = realms.limitsFor(realm);
      this.seed = seed;
      this.eventIsland = realm === 'home' ? starfall(eventSite || realms.eventSite({}, [], [], homeLayout)) : null;
      const shoal = this.eventIsland;
      this.eventPortal = shoal ? key(shoal.x, shoal.y, shoal.z + 7) : null;
      this.sky = realm === 'home' ? new SkyTerrain(seed, skyLayout, noise) : {
        sites: [], vaults: new Map(), profile: () => null, prepare() {}
      };
      this.edits = new Map();
      this.chunks = new Map();
      this.dirty = new Set();
      this.revision = 0;
      this.editCount = 0;
      this.editedColumns = new Set();
      this.mapSurfaces = new Map();
      for (const [ck, entries] of Object.entries(edits)) {
        const map = new Map(entries);
        this.edits.set(ck, map);
        this.editCount += map.size;
        const [cx, cz] = ck.split(',').map(Number);
        for (const index of map.keys()) this.editedColumns.add(`${cx * 16 + index % 16},${cz * 16 + Math.floor(index / 16) % 16}`);
      }
      const Terrain = D.descent.maps.includes(realm) ? DescentTerrain : D.orrery.routes[realm] ? OrreryTerrain : realms.circuit.includes(realm) ? CircuitTerrain : realms.understory[realm] ? UnderstoryTerrain : realms.afterglow[realm] ? AfterglowTerrain : realms.solstice[realm] ? SolsticeTerrain : realms.highwater[realm] ? HighwaterTerrain :
        realms.frontiers[realm] ? FrontierTerrain : realms.surveys[realm] ? ExpeditionTerrain : RealmTerrain;
      this.survey = new Terrain(this, noise, hash, homeLayout);
      if (this.eventPortal) this.survey.put(...decodeKey(this.eventPortal), B.portal);
      this.gates = this.survey.gates;
      this.wayCaches = this.survey.wayCaches;
      this.wardLock = this.survey.wardLock;
      this.trials = this.survey.trials || [];
      this.springs = this.survey.springs || [];
      this.exhibits = this.survey.exhibits || [];
      this.networks = realm === 'home' ? caves(seed) : this.survey.networks;
      this.habitats = realms.habitatsFor(realm).map(site => {
        if (!site.surveyId) return site;
        const cave = this.networks.find(c => c.surveyId === site.surveyId);
        const [x, , z] = cave.entrance;
        if (site.layer === 'approach') return { ...site, x, z };
        // Keep the spawns on a carved floor on the way to each underground reward.
        const main = cave.paths[0];
        const posts = [main[Math.floor(main.length / 2)], cave.chamber, cave.vault];
        return { ...site, x: cave.chamber[0], z: cave.chamber[2], posts };
      });
      this.soundings = realm === 'home' ? soundings.sites(seed, column) : [];
    }
    chunkKey(x, z) {
      return `${Math.floor(x / C.chunk)},${Math.floor(z / C.chunk)}`;
    }
    index(x, y, z) {
      return y * 256 + (z % 16 + 16) % 16 * 16 + (x % 16 + 16) % 16;
    }
    inBounds(x, y, z) {
      const {extent} = this.limits;
      return x >= -extent && x < extent && z >= -extent && z < extent && y >= 0 && y < C.height;
    }
    get(x, y, z) {
      x = Math.floor(x);
      y = Math.floor(y);
      z = Math.floor(z);
      if (!this.inBounds(x, y, z)) return y < 0 ? B.bedrock : 0;
      const ck = this.chunkKey(x, z);
      const chunk = this.chunks.get(ck) || this.generate(Math.floor(x / 16), Math.floor(z / 16));
      return chunk[this.index(x, y, z)];
    }
    column(x, z) {
      return this.realm === 'home' ? column(x, z, this.seed, this.eventIsland) : this.survey.column(x, z);
    }
    surfaceHeight(x, z) { return this.column(x, z).h; }
    gateArrival(id = this.gates[0].id) {
      const { x, y, z, angle } = this.gates.find(g => g.id === id);
      // Put the entrance behind the visitor and frame the next landmark.
      if (this.realm === 'home' && id === 'underworld')
        return { x: x + .5, y: y + .01, z: z + 4.5, yaw: 0, pitch: .24 };
      if (this.realm === 'hollow' && id === 'landing')
        return { x: x + .5, y: y + .01, z: z - .5, yaw: -.04, pitch: 0 };
      if (angle !== undefined) {
        const dx = x - Math.round(3 * Math.sin(angle)), dz = z - Math.round(3 * Math.cos(angle));
        return { x: dx + .5, y: y + .01, z: dz + .5, yaw: Math.atan2(dx, dz), pitch: .3 };
      }
      if (realms.circuit.includes(this.realm) || D.descent.maps.includes(this.realm)) {
        const direction = z < 0 ? 1 : -1;
        const arrivalZ = z + 3 * direction;
        const desk = this.realm === 'arena' && z > 0;
        return { x: x + .5, y: y + .01, z: arrivalZ + .5,
          yaw: Math.atan2(x, arrivalZ - (desk ? 36 : 0)), pitch: this.realm === 'hub' ? .23 : desk ? .04 : .08 };
      }
      return { x: x + .5, y: y + .01, z: z + 3.5 };
    }
    isSacred(x, z) {
      if (this.realm === 'ruin') return realms.gateProtects(this.gates[0], Math.floor(x), Math.floor(z));
      return this.isProtected(x, z, false);
    }
    isProtected(x, z, includeCourt = true) {
      const shoal = this.eventIsland;
      return (shoal && Math.hypot(Math.floor(x) - shoal.x, Math.floor(z) - shoal.z) <= realms.eventRadius) ||
        realms.isProtectedSite(this.realm, Math.floor(x), Math.floor(z), includeCourt) ||
        this.gates.some(g => realms.gateProtects(g, Math.floor(x), Math.floor(z)));
    }
    arenaAt(x, z) { return realms.inArena(this.realm, x, z); }
    guardianGateAt(x, z) {
      return this.gates.find(g => g.guarded && Math.hypot(Math.floor(x) - g.x, Math.floor(z) - g.z) <= realms.sacredRadius);
    }
    hazardAt(x, y, z) { return this.survey.hazardAt(x, y, z); }
    habitatAt(x, z) {
      if (realms.surveys[this.realm] || realms.wardRoutes[this.realm] || realms.highwater[this.realm]) {
        let closest, distance = 120;
        for (const region of this.regions) {
          const d = Math.hypot(x - region.x, z - region.z);
          if (d < distance) { closest = region; distance = d; }
        }
        return closest;
      }
      return this.regions.find(i => i.enemies && Math.hypot(x - i.x, z - i.z) <= 120);
    }
    surveyReading(site) {
      return hash(site.x, site.z, this.seed) % realms.settings[this.realm].length;
    }
    nearbyHabitats(x, y, z) {
      if (this.realm === 'ruin') return this.habitats;
      if (this.realm === 'hollow') return this.habitats.filter(site => Math.hypot(x - site.x, z - site.z) < 58);
      if (this.realm === 'arena') return this.bout && Math.hypot(x, z) < 66 ? [this.bout] : [];
      if (realms.areas.includes(this.realm)) return this.habitats.filter(site => Math.hypot(x - site.x, z - site.z) < 66);
      if (!realms.surveys[this.realm] && !realms.wardRoutes[this.realm] && !realms.highwater[this.realm]) {
        const site = this.habitatAt(x, z);
        return site ? [site] : [];
      }
      return this.habitats.filter(site => site.species.roamer || (site.posts
        ? site.posts.some(([px, py, pz]) => Math.abs(y - py) < 12 && Math.hypot(x - px, z - pz) < 42)
        : Math.hypot(x - site.x, z - site.z) < (site.species.guardian ? 66 : site.layer ? 52 : 66)));
    }
    waterAt(x, y, z) {
      // Existing ocean stays wet under bridges; mined land can open new water columns.
      return this.realm !== 'hollow' && y < C.sea && (this.realm === 'bloom' || this.surfaceHeight(Math.floor(x), Math.floor(z)) < C.sea || this.mapColumn(Math.floor(x), Math.floor(z)).h < C.sea);
    }
    // Derived chart data never retains generated chunks. Only edited columns need a scan.
    mapColumn(x, z, level = 21) {
      x = Math.floor(x); z = Math.floor(z);
      if (this.realm === 'hollow') return { h: 20, color: this.survey.slice(x, z, level) };
      const k = `${x},${z}`;
      if (!this.editedColumns.has(k)) {
        const charted = this.survey.chartMark(x,z);
        if (charted) return charted;
        if (this.realm !== 'home') {
          const surface = this.column(x, z);
          if (this.realm === 'reach' && surface.h >= C.sea && Math.hypot(x,z) >= this.limits.warning) surface.color = blocks[B.hearthShale].color;
          return surface;
        }
        const sky = this.sky.profile(x, z);
        if (sky) return { h: sky.top, island: sky.site, color: blocks[B[sky.surface]].color };
        const reef = soundings.reefColumn(x,z);
        if (reef) return {h:reef.fin?.[2] ?? reef.top, color:blocks[B[reef.fin ? reef.reef.accent : 'pinionSlate']].color};
        const surface = this.column(x, z), { island, h } = surface;
        if (island?.shades) {
          const pattern = strataPattern(island, x, z, h, this.seed);
          surface.color = blocks[strataBlock(island, pattern, h, hash(x + h * 5, z - h * 7, this.seed))].color;
        }
        return surface;
      }
      if (this.mapSurfaces.has(k)) return this.mapSurfaces.get(k);
      const ck = this.chunkKey(x, z), resident = this.chunks.has(ck);
      const chunk = this.chunks.get(ck) || this.generate(Math.floor(x / 16), Math.floor(z / 16));
      // Resolve all modified columns of this chunk in one pass, then release it.
      const edits = this.edits.get(ck), columns = new Set([...edits.keys()].map(index => index % 256));
      for (const local of columns) {
        const px = Math.floor(x / 16) * 16 + local % 16, pz = Math.floor(z / 16) * 16 + Math.floor(local / 16), columnKey = `${px},${pz}`;
        if (this.mapSurfaces.has(columnKey)) continue;
        let h = 0, id = B.bedrock;
        for (let y = C.height - 1; y >= 0; y--) {
          const index = y * 256 + local, b = blocks[chunk[index]];
          if (b.solid && (edits.get(index) || !['relic', 'leaves', 'bamboo', 'log', 'cactus', 'redwood', 'waxleaf'].includes(b.key))) { h = y; id = b.id; break; }
        }
        this.mapSurfaces.set(columnKey, { h, island: this.islandAt(px, h, pz), color: blocks[id].color });
      }
      if (!resident) this.chunks.delete(ck);
      return this.mapSurfaces.get(k);
    }

    islandAt(x, y, z) {
      const sky = y >= 24 ? this.sky.profile(Math.floor(x), Math.floor(z)) : null;
      if (sky && y >= sky.bottom) return sky.site;
      return this.column(x, z).island;
    }
    solid(x, y, z) {
      return !!blocks[this.get(x, y, z)].solid;
    }
    generate(cx, cz) {
      if (this.realm !== 'home') {
        return this.finishChunk(cx, cz, this.survey.baseChunk(cx, cz, caveColumn));
      }
      const arr = D.createChunk();
      for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
        const x = cx * 16 + lx,
          z = cz * 16 + lz,
          {
            h,
            island: i, sunwake, top
          } = this.column(x, z),
          [lo, hi] = caveColumn(x, z, this.networks);
        const surface = h <= 14 ? B.sand : i?.id === 'dunes' ? B.sandstone : i?.id === 'frost' && h > 24 ? B.snow : i?.id === 'cinder' ? B.basalt : i?.surface ? B[i.surface] : B.grass;
        // Broad contiguous veins run through the top twelve metres and exposed cliffs.
        const pattern = i?.shades ? strataPattern(i, x, z, h, this.seed) : 0;
        for (let y = 0; y <= h; y++) {
          let id = y === 0 ? B.bedrock : y === h ? surface : y > h - 3 ? surface === B.sand || surface === B.sandstone ? B.sand : B.dirt : B.stone;
          const n = hash(x + y * 5, z - y * 7, this.seed);
          if (y > 0 && y < h - 3) {
            if (n % 59 < 3) id = B.coalOre;else if (n % 61 < 3) id = B.copperOre;else if (n % 67 < 3 && y < 20) id = B.ironOre;else if (i?.id === 'cinder' && n % 43 < 4 && y < 18) id = B.crystalOre;
          }
          if (i?.ore && y > 0 && y < h - 3 && n % 37 < 5) id = B[i.ore];
          if (y === h && h > 13 && h < 20 && n % 5 === 0) id = B.clay;
          if (i?.shades && y > 0 && y > h - 12) id = strataBlock(i, pattern, y, n);
          if (top && y >= 13) {
            if (y === h) id = top;
            else id = (y + Math.floor(x / 6)) % 5 === 0 ? B.stone : B.basalt;
          }
          if (y >= lo && y < hi) id = 0;
          arr[y * 256 + lz * 16 + lx] = id;
        }
        if (sunwake || h <= 14 || !i || lo < h + 6) continue;
        if (i.plant && hash(x, z, this.seed + 77) % 29 === 0) {
          for (let y = h + 1; y <= Math.min(C.height - 1, h + 4); y++) arr[y * 256 + lz * 16 + lx] = B[i.plant];
        }
        const gx = Math.floor(x / 10),
          gz = Math.floor(z / 10),
          tx = gx * 10 + 4 + hash(gx, gz, this.seed) % 2,
          tz = gz * 10 + 4 + hash(gz, gx, this.seed + 1) % 2;
        const tree = rand(gx, gz, this.seed + 7) > (i.id === 'forest' ? .2 : i.id === 'tropic' ? .5 : .45) && ['tropic', 'forest', 'frost'].includes(i.id);
        if (tree && Math.abs(x - tx) <= 2 && Math.abs(z - tz) <= 2) {
          const base = column(tx, tz, this.seed);
          if (base.sunwake) continue;
          const th = base.h;
          if (th > 15 && Math.abs(th - h) < 4 && caveColumn(tx, tz, this.networks)[0] > th + 8) {
            const crown = i.id === 'frost' ? 8 : i.id === 'forest' ? 7 : 6;
            for (let y = th + 1; y <= th + crown && y < C.height; y++) {
              const spread = Math.abs(x - tx) + Math.abs(z - tz);
              let id = 0;
              if (x === tx && z === tz && y <= th + (i.id === 'tropic' ? 5 : 4)) id = B.log;else if (i.id === 'tropic' && y === th + 6 && (x === tx || z === tz || spread < 3)) id = B.leaves;else if (i.id === 'tropic' && y === th + 5 && spread === 3) id = B.leaves;else if (i.id === 'forest' && y >= th + 4 && spread <= Math.min(4, th + 8 - y + 1)) id = B.leaves;else if (i.id === 'frost' && y >= th + 3 && spread <= th + 8 - y) id = B.leaves;
              if (id && y > h) arr[y * 256 + lz * 16 + lx] = id;
            }
          }
        } else if (hash(x, z, this.seed + 21) % 91 === 0 && surface === B.grass) arr[(h + 1) * 256 + lz * 16 + lx] = B.berryBush;else if (i.id === 'dunes' && hash(x, z, this.seed) % 173 === 0) for (let y = h + 1; y <= h + 3; y++) arr[y * 256 + lz * 16 + lx] = B.cactus;
      }
      // An authored trail cache: generous driftwood, berries and resin-rich shrubs at the starting beach.
      for (const p of this.starterProps()) if (Math.floor(p[0] / 16) === cx && Math.floor(p[2] / 16) === cz) arr[this.index(...p.slice(0, 3))] = p[3];
      for (const p of this.landmarkProps()) if (Math.floor(p[0] / 16) === cx && Math.floor(p[2] / 16) === cz) arr[this.index(...p.slice(0, 3))] = p[3];
      for (const i of islands) {
        const { x, z } = realms.sunwake.tablet(i),
          y = column(x, z, this.seed).h + 1;
        if (Math.floor(x / 16) === cx && Math.floor(z / 16) === cz) arr[this.index(x, y, z)] = B.relic;
      }
      for (const cave of this.networks) {
        const [x, y, z] = cave.chamber;
        if (Math.floor(x / 16) === cx && Math.floor((z + 3) / 16) === cz) arr[this.index(x, y, z + 3)] = B.relic;
      }
      soundings.writeChunk(cx, cz, arr, this, B);
      this.sky.writeChunk(cx, cz, arr);
      return this.finishChunk(cx, cz, arr);
    }
    finishChunk(cx, cz, arr) {
      const ck = `${cx},${cz}`;
      this.survey.finish(cx, cz, arr);
      for (const [index, id] of this.edits.get(ck) || []) arr[index] = id;
      this.chunks.set(ck, arr);
      return arr;
    }
    landmarkProps() {
      if (this._landmarks) return this._landmarks;
      const props = [];
      islands.forEach((i, n) => {
        const { x, z: tabletZ } = realms.sunwake.tablet(i),
          z = tabletZ - 5,
          y = column(x, z, this.seed).h + 1;
        const add = (dx, dy, dz, id) => props.push([x + dx, y + dy, z + dz, id]);
        if (n === 0) props.push(...realms.sunwake.arch);
        if (n === 1) {
          for (let dx = -3; dx <= 3; dx++) for (let dz = -2; dz <= 2; dz++) add(dx, 0, dz, B.cobble);
          for (let dy = 1; dy <= 5; dy++) {
            add(-3, dy, -2, B.log);
            add(3, dy, -2, B.log);
            add(-3, dy, 2, B.log);
            add(3, dy, 2, B.log);
          }
          for (let dx = -4; dx <= 4; dx++) for (let dz = -3; dz <= 3; dz++) add(dx, 6, dz, B.plank);
          for (let dx = -1; dx <= 1; dx++) for (let dy = 1; dy <= 3; dy++) add(dx, dy, 0, B.brick);
          add(0, 4, 0, B.copperOre);
        }
        if (n === 2) {
          for (let dx = -3; dx <= 3; dx++) for (let dy = 0; dy <= 5; dy++) for (let dz = -3; dz <= 3; dz++) if (Math.hypot(dx, (dy - 2) * 1.15, dz) < 3.3) add(dx, dy, dz, B.sandstone);
          for (let j = 0; j < 4; j++) add(3 + j, 2 + Math.floor(j / 2), 0, B.sandstone);
          add(0, 6, 0, B.copperOre);
          for (let j = 0; j < 5; j++) add(-4, 1 + j, 0, B.sandstone);
        }
        if (n === 3) {
          for (let dy = 0; dy < 8; dy++) {
            add(-3, dy, 0, B.stone);
            add(3, dy, 0, B.stone);
          }
          for (let dx = -3; dx <= 3; dx++) add(dx, 8, 0, B.snow);
          for (let dx = -1; dx <= 1; dx++) for (let dy = 4; dy < 7; dy++) add(dx, dy, 0, B.copperOre);
          add(0, 3, 0, B.ironOre);
        }
        if (i.shades) {
          // Each tablet displays a local sculpture made from the five quarry stones.
          for (let dx = -6; dx <= 6; dx++) for (let dy = 0; dy <= 10; dy++) {
            let band;
            switch (i.id) {
              case 'poppy': band = Math.round(Math.hypot(dx, dy)) - 2; break;
              case 'sundial': {
                const radius = Math.round(Math.hypot(dx, dy - 5));
                if (radius === 4 || radius === 5 || dx === dy - 5 && dy >= 5 && dy <= 8) band = (dy + 2) % 5;
                break;
              }
              case 'fern': {
                const leaf = Math.abs(dx) + Math.abs(dy - 5);
                if (leaf <= 5 && (dx === 0 || leaf >= 3)) band = (5 + dx + dy) % 5;
                break;
              }
              case 'iris':
                if (Math.abs(dx) >= 4 || dy === 0 || dy >= 8) band = (dy + 1) % 5;
                break;
            }
            if (band >= 0 && band < 5) add(dx, dy, 0, B[i.shades[band]]);
          }
        }
        if (i.id === 'reed') {
          for (let dx = -4; dx <= 4; dx++) {
            add(dx, 0, 0, B.limestoneBrick);
            for (let dy = 1; dy <= 6 - Math.abs(dx); dy++) add(dx, dy, 0, B.bamboo);
          }
          add(-5, 1, 0, B.jadeOre);
        }
        if (i.id === 'amber') {
          for (let dx = -4; dx <= 4; dx++) for (let dz = -3; dz <= 3; dz++) if (Math.abs(dx) === 4 || Math.abs(dz) === 3) add(dx, 0, dz, B.ochreBrick);
          for (let dy = 0; dy < 5; dy++) { add(-4, dy, -3, B.amberOre); add(4, dy, -3, B.amberOre); }
          for (let dx = -4; dx <= 4; dx++) add(dx, 5, -3, B.ochreBrick);
        }
        if (n === 4) {
          for (let dy = 0; dy < 7; dy++) add(0, dy, 0, B.basalt);
          for (let dx = -5; dx <= 5; dx++) for (let dy = 2; dy < 7; dy++) if (Math.abs(dx) > 1 && Math.abs(dx) + Math.abs(dy - 4) < 6) add(dx, dy, 0, B.crystalOre);
          for (let dz = -4; dz <= 4; dz++) add(0, 0, dz, B.basalt);
        }
      });
      this._landmarks = props;
      return props;
    }
    starterProps() {
      if (this._props) return this._props;
      const props = [];
      for (let j = 0; j < 16; j++) {
        const x = -210 + j % 8 * 2,
          z = 87 + Math.floor(j / 8) * 5,
          y = column(x, z, this.seed).h + 1;
        props.push([x, y, z, B.log]);
      }
      for (let j = 0; j < 5; j++) {
        const x = -205 + j * 3,
          z = 98,
          y = column(x, z, this.seed).h + 1;
        props.push([x, y, z, B.berryBush]);
      }
      this._props = props;
      return props;
    }
    set(x, y, z, id) {
      if (this.realm === 'hollow' && y === C.height - 1) return false;
      if (![x, y, z, id].every(Number.isInteger) || !this.inBounds(x, y, z) || y === 0 ||
          !blocks[id] || blocks[id].inventoryOnly || this.isProtected(x, z)) return false;
      const ck = this.chunkKey(x, z),
        index = this.index(x, y, z),
        map = this.edits.get(ck) || new Map();
      if (!map.has(index) && this.editCount >= C.maxEdits) return false;
      if (!map.has(index)) this.editCount++;
      map.set(index, id);
      this.edits.set(ck, map);
      this.get(x, y, z);
      this.chunks.get(ck)[index] = id;
      this.dirty.add(ck);
      if (x % 16 === 0) this.dirty.add(this.chunkKey(x - 1, z));
      if ((x + 1) % 16 === 0) this.dirty.add(this.chunkKey(x + 1, z));
      if (z % 16 === 0) this.dirty.add(this.chunkKey(x, z - 1));
      if ((z + 1) % 16 === 0) this.dirty.add(this.chunkKey(x, z + 1));
      this.editedColumns.add(`${x},${z}`);
      this.mapSurfaces.delete(`${x},${z}`);
      this.revision++;
      this.onEdit?.(x, y, z, id);
      return true;
    }
    unload(px, pz, radius = 6) {
      for (const ck of this.chunks.keys()) {
        const [cx, cz] = ck.split(',').map(Number);
        if (Math.abs(cx - Math.floor(px / 16)) > radius || Math.abs(cz - Math.floor(pz / 16)) > radius) this.chunks.delete(ck);
      }
    }
    serialize() {
      return Object.fromEntries([...this.edits].map(([ck, map]) => [ck, [...map].sort((a, b) => a[0] - b[0])]));
    }
    spawn() {
      if (this.realm !== 'home') return this.gateArrival();
      const x = -208.5,
        z = 102.5;
      return {
        x,
        y: column(Math.floor(x), Math.floor(z), this.seed).h + 1.01,
        z
      };
    }
    top(x, z) {
      for (let y = C.height - 1; y >= 0; y--) if (this.solid(x, y, z)) return y + 1;
      return C.sea;
    }
    ray(origin, dir, reach = C.reach) {
      let x = Math.floor(origin.x),
        y = Math.floor(origin.y),
        z = Math.floor(origin.z),
        prev = [x, y, z],
        t = 0;
      const ds = [dir.x, dir.y, dir.z],
        os = [origin.x, origin.y, origin.z],
        p = [x, y, z];
      const step = ds.map(v => v > 0 ? 1 : -1),
        delta = ds.map(v => v === 0 ? Infinity : Math.abs(1 / v));
      const max = ds.map((v, j) => v === 0 ? Infinity : (p[j] + (v > 0 ? 1 : 0) - os[j]) / v);
      for (let n = 0; n < 128 && t <= reach; n++) {
        const id = this.get(...p);
        if (id) return {
          x: p[0],
          y: p[1],
          z: p[2],
          id,
          prev,
          distance: t
        };
        prev = p.slice();
        const axis = max[0] < max[1] ? max[0] < max[2] ? 0 : 2 : max[1] < max[2] ? 1 : 2;
        t = max[axis];
        p[axis] += step[axis];
        max[axis] += delta[axis];
      }
      return null;
    }
  }
  return {
    World,
    realms,
    column,
    caves,
    caveColumn,
    hash,
    rand,
    noise,
    clamp,
    key,
    decodeKey
  };
});
