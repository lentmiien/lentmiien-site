/* The outer eight charts. Survey structures are chunked by RealmTerrain.put.
   Vegetation works from the same parcel centre on both sides of a chunk seam. */
(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./data.js') : root.EWData,
    typeof module === 'object' ? require('./realm-content.js') : root.EWRealms,
    typeof module === 'object' ? require('./realm-terrain.js') : root.EWRealmTerrain);
  if (typeof module === 'object') module.exports = api;
  else root.EWOrreryTerrain = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D, R, RealmTerrain) {
  'use strict';
  const B = D.ids;
  const unit = n => Math.max(0, Math.min(1, n));
  const periodic = (x, spacing) => Math.abs(x - spacing * Math.round(x / spacing));

  // Elevations before blending the shoreline, survey sites and court.
  function relief(id, x, z, r, n) {
    switch (id) {
      case 'rime':
        return Math.min(15 + 31 * n, 5 + 1.1 * Math.abs(Math.abs(x) - 50 - 23 * Math.sin(z / 38)));
      case 'wisp': {
        const row = Math.round(z / 55);
        return Math.min(16 + 12 * n, 5 + Math.hypot(periodic(x - row * 32, 64), z - row * 55) * .87);
      }
      case 'cairn': {
        const wall = Math.abs(x - 57 * Math.cos(z / 42));
        return Math.min(12 + 5 * Math.floor(6 * n), 5 + wall * .76);
      }
      case 'silk':
        return Math.min(15 + 15 * n, 6 + periodic(r, 56) + 12 * Math.pow(Math.cos(4 * Math.atan2(x, z)), 16));
      case 'gale':
        return 10 + 14 * n + 10 * Math.sin((x + z * .38) / 15) + 4 * Math.sin(z / 18);
      case 'rust':
        return Math.min(19 + 4 * Math.floor(n * 3), 6 + 1.8 * Math.min(periodic(x - 30, 72), periodic(z + 17, 68)));
      case 'veil':
        return 5 + 22 * n + 3 * Math.cos((Math.abs(x) - z) / 16);
      case 'void':
        return Math.min(16 + n * 23, 6 + periodic(r + 9 * Math.cos(3 * Math.atan2(x, z)), 66));
      case 'thorn':
        return Math.min(14 + 19 * n, 5 + .67 * Math.abs(r - 77 - 30 * Math.cos(5 * Math.atan2(x, z))));
    }
  }

  // One route per world has a traversal of its own. Everything fits inside
  // the protected 16 m radius. No switches, inventory gates or shared timers.
  function treasureRoute(structure, { Ground, Stem, Rock, Leaf, Tile, Ore, Lamp }, put, square, coffer) {
    switch (structure) {
      case 'sundial': {
        square(13, (u, v, r) => {
          if (Math.abs(r - 12) < .7) put(u, 20, v, Tile);
          if (Math.abs(r - 12) < .6 && Math.cos(12 * Math.atan2(u, v)) > .95 && v < 11)
            put(u, 21, v, Lamp);
        });
        for (let i = 0; i <= 28; i++) {
          const x = Math.max(0, Math.min(8, i - 14)), z = Math.max(-4, 10 - i, i - 26);
          const y = 20 + Math.floor(i / 2);
          for (let w = -1; w <= 1; w++) {
            const u = i < 14 || i > 22 ? x + w : x, v = u === x ? z + w : z;
            put(u, y, v, w ? Stem : Tile);
          }
          if (i === 14 || i === 22) for (let j = 21; j < y; j++) put(x, j, z, Rock);
        }
        coffer(8, 35, 2);
        break;
      }
      case 'bearDen':
        // A sleeping polar bear forms the vault. Leave the lower jaw open.
        square(12, (u, v) => {
          const a = Math.abs(u);
          const flank = Math.hypot(u / 9, (v + 2) / 10);
          const head = a <= 6 && v >= 2 && v <= 9;
          if (flank <= 1 || head) {
            const roof = head ? 31 : 30 - Math.floor(5 * flank ** 2);
            for (let y = !head && flank > .78 || head && a >= 5 ? 21 : 25; y <= roof; y++)
              put(u, y, v, y === 25 ? Leaf : Ground);
          }
          if (v >= 7 && a >= 5 && a < 9)
            for (let y = 21; y <= 23; y++) put(u, y, v, v === 12 && a % 2 ? Tile : Ground);
          if (a >= 4 && a <= 6 && v >= 4 && v <= 6)
            for (let y = 32; y <= 34; y++) put(u, y, v, v === 6 && a === 5 ? Stem : Ground);
          if (v === 10 && (a === 3 || a === 4)) put(u, 29, v, Rock);
          if (v >= 10 && a <= 2 && v <= 11)
            for (let y = 25; y <= 28; y++) put(u, y, v, v === 11 && y >= 27 ? Rock : Ground);
          if (v === 9 && a === 3) for (let y = 23; y < 25; y++) put(u, y, v, Ore);
          if (a === 4 && v === -3) put(u, 21, v, Lamp);
        });
        coffer(0, 21, -5);
        break;
      case 'bounce':
        // A honeycomb jump peaks 7.65 m above take-off. Six metre
        // increments leave time to steer. A missed jump lands on wax.
        square(13, (u, v, r) => { if (r < 13) put(u, 20, v, Leaf); });
        for (let step = 0; step < 4; step++) {
          const x = 6 * step - 9, h = 20 + 6 * step;
          square(3, (u, v) => {
            if (Math.abs(u) > 2 || Math.abs(v) > 3 - Math.abs(u) * .5) return;
            if (!u && !v) for (let y = 21; y < h; y++) put(x, y, v, y % 3 ? Stem : Ore);
            if (step) put(x + u, h - 1, v, Math.abs(v) > 1 ? Tile : Stem);
            put(x + u, h, v, Leaf);
          });
          for (const side of [-1, 1]) put(x, h + 1, 3 * side, Lamp);
        }
        coffer(10, 39, 0);
        break;
      case 'aquifer':
        // The water above the coffer is capped. Dive from the open
        // southern end of the pool and swim under the jade lintel.
        square(10, (u, v, r) => {
          if (r > 10 || v > 2) return;
          const a = Math.abs(u), floor = 6 + Math.floor(r);
          const lip = a <= 2 && v >= -4;
          const top = 24 + Math.round(4 * Math.cos(u / 3)) + Math.floor(-v / 3);
          for (let y = lip ? 12 : floor + 1; y <= top; y++)
            put(u, y, v, y % 5 === 0 ? Tile : y % 5 === 1 ? Stem : Rock);
          if (a === 2 && [2, -2].includes(v)) put(u, floor + 1, v, Lamp);
          if (lip && v === 2) put(u, 12, v, Ore);
        });
        coffer(0, 9, -2);
        break;
      case 'loom':
        // Three ascending passes of the shuttle, with a silk safety net.
        square(13, (u, v) => {
          if (Math.abs(v) <= 8 && Math.abs(u) <= 12) put(u, 20, v, Leaf);
          if (v === -9 && Math.abs(u) <= 10 && u % 2 === 0)
            for (let y = 21; y <= 49; y++) put(u, y, v, Math.abs(u) === 10 || y === 49 ? Stem : y % 5 ? Leaf : Tile);
        });
        for (let row = 0; row < 3; row++) {
          const dir = row % 2 ? -1 : 1, v = 5 - row * 5;
          for (let i = 0; i <= 16; i++) {
            const u = dir * (i - 8), h = 21 + row * 8 + Math.floor(i / 2);
            for (let j = -1; j <= 1; j++) put(u, h, v + j, i % 4 ? Tile : Leaf);
            if (i % 8 === 0) for (let y = 21; y < h; y++) put(u, y, v, Stem);
          }
          if (row < 2) for (let j = 1; j < 5; j++)
            for (let i = -1; i <= 1; i++) put(dir * 8 + i, 29 + 8 * row, v - j, Tile);
        }
        coffer(8, 46, -5);
        break;
      case 'glide':
        // The suspended sail lies beyond an ordinary running jump.
        for (let u = -14; u <= -2; u++) for (let v = -2; v <= 2; v++) {
          const h = Math.min(32, u + 35);
          if (u % 4 === 0) for (let y = 21; y < h; y++) put(u, y, v, Stem);
          put(u, h, v, u === -2 ? Leaf : Tile);
        }
        square(5, (u, v) => {
          if (Math.abs(u) + Math.abs(v) > 5) return;
          put(9 + u, 27, v, !u || !v ? Tile : Leaf);
          if (Math.abs(v) === 5) put(9, 28, v, Lamp);
        });
        for (let i = 0; i < 5; i++) put(5 - i, 26 - Math.floor(i / 2), Math.round(Math.sin(i * 1.4)), i % 2 ? Stem : Leaf);
        coffer(10, 28, 0);
        break;
      case 'furnace':
        square(10, (u, v) => {
          const a = Math.abs(u);
          // Three bends through the cooling channels. Leave a path at
          // least three blocks wide, including the turns under the pipes.
          const cool = a <= 1 && (v >= 6 || v <= -4) || Math.abs(v - 6) <= 1 && u >= -7 && u <= 1 ||
            Math.abs(u + 6) <= 1 && v >= 2 && v <= 6 || Math.abs(v - 2) <= 1 && a <= 7 ||
            Math.abs(u - 6) <= 1 && v >= -4 && v <= 2 || Math.abs(v + 4) <= 1 && u >= -1 && u <= 7;
          put(u, 20, v, cool ? Tile : Ore);
          const wall = a === 10 || v === -10 || v === 10 && a > 1;
          const gate = v === 4 && Math.abs(u + 6) > 1 || v === -1 && Math.abs(u - 6) > 1;
          if (wall || gate) for (let y = 21; y <= 30; y++) put(u, y, v, y % 4 ? Stem : Rock);
          if (v === 4 || v === -1 || v === 10) {
            for (let y = 25; y <= 26; y++) put(u, y, v, u % 4 ? Stem : Leaf);
            if (!wall && !gate && u % 3 === 0) put(u, 24, v, Lamp);
          }
        });
        coffer(0, 21, -8);
        break;
      case 'reflection':
        for (let v = 13; v >= 4; v--) {
          const h = 34 - v;
          for (let u = -2; u <= 2; u++) put(u, h, v, Tile);
        }
        for (const side of [-1, 1]) {
          for (let i = 0; i <= 9; i++) for (let j = -1; j <= 1; j++) {
            put(i * side, 30, 3 + j, Tile);
            put(8 * side + j, 30, 4 - i, Tile);
            if (!j && i % 4 === 0) put(8 * side, 31, 4 - i, side < 0 ? Lamp : Leaf);
          }
          for (let i = -3; i <= 3; i++) {
            for (let v = -8; v <= -4; v++) put(8 * side + i, 30, v, Tile);
            for (let y = 21; y <= 41; y++) {
              if (y < 30 && Math.abs(i) < 3) continue;
              put(8 * side + i, y, -8, Math.abs(i) === 3 || y === 41 ? Stem : y % 4 ? Rock : Leaf);
            }
          }
        }
        coffer(-8, 31, -6);
        break;
      case 'thicket':
        square(13, (u, v, r) => {
          if (r > 13) return;
          const opening = r > 9 ? u > 0 && Math.abs(v) < 2 : u < 0 && Math.abs(v) < 2;
          const path = opening || r > 6 && r < 10 && v >= 0 || r < 5;
          if (path) put(u, 20, v, Leaf);
          const root = r > 10 && r < 12 || r > 4 && r < 6;
          if (root && !opening) {
            const h = Math.round(27 + 2 * Math.sin(Math.atan2(u, v) * 8));
            for (let y = 21; y <= h; y++) put(u, y, v, y > h - 2 ? Leaf : Stem);
          }
          if (r < 7) {
            const h = Math.floor(36 - r - 2 * Math.sin(Math.atan2(u, v) * 5));
            put(u, h, v, r < 2 ? Ore : Leaf);
          }
        });
        coffer(0, 21, 0);
        break;
      default: return false;
    }
    return true;
  }

  class OrreryTerrain extends RealmTerrain {
    prepare() {
      this.id = this.world.realm;
      this.sites = R.caches[this.id];
      this.pool = this.sites.find(site => ['dive', 'aquifer'].includes(site.structure));
      this.plan = D.orrery.trophies.find(t => t.reward === this.id + 'Trophy');
      this.palette = {};
      for (const key of ['Ground', 'Rock', 'Stem', 'Leaf', 'Tile', 'Ore', 'Lamp']) this.palette[key] = B[this.id + key];
      const { Tile, Stem, Leaf, Ore } = this.palette;
      this.gate(R.gates[this.id][0], true, [Tile, Stem], true);
      // Split standards keep the way back visible above the canopy.
      for (const side of [-1, 1]) for (let i = 1; i <= 16; i++) {
        this.put(side * 6, 20 + i, 165, i === 16 ? Ore : Stem);
        if (i >= 10) for (let j = 1; j <= 4; j++)
          this.put(side * (6 + j), 20 + i + Math.floor(j / 3), 165, i === 13 ? Tile : Leaf);
      }
      // An exposed lode west of the spring gives newcomers a sample of
      // the local mineral and a marker for the matching seams underground.
      for (let dx = -2; dx <= 2; dx++) for (let dz = -1; dz <= 1; dz++) {
        for (let y = 21; y <= 24 - Math.abs(dx) - Math.abs(dz); y++)
          this.put(-20 + dx, y, 142 + dz, y === 24 - Math.abs(dx) - Math.abs(dz) ? Ore : this.palette.Rock);
      }
      for (const site of this.sites) this.landmark(site);
    }
    column(x, z) {
      const r = Math.hypot(x, z);
      if (r > 264) return { h: 4, island: null };
      const { Ground, Rock, Tile } = this.palette;
      const court = Math.hypot(x, z + 144);
      let edge = Math.min(court - 48, Math.hypot(x, z - 165) - 14, Math.hypot(x + 20, z - 142) - 6);
      // The spine gives even the flooded charts a walkable route to the hunt.
      const road = Math.max(Math.abs(x) - 3, Math.abs(z - 12) - 154);
      edge = Math.min(edge, road);
      let island, best = Infinity;
      for (const region of this.world.regions) {
        const d = Math.hypot(x - region.x, z - region.z);
        if (d < best) { best = d; island = region; }
      }
      for (const site of this.sites) edge = Math.min(edge, Math.hypot(x - site.x, z - site.z) - 17);
      const n = this.noise((this.id === 'veil' ? Math.abs(x) : x) / 40, z / 40, this.seed + this.palette.Rock);
      const raw = Math.min(relief(this.id, x, z, r, n), 4 + (252 - r) * .55);
      let h = Math.max(4, Math.floor(20 + (raw - 20) * unit(edge / 24)));
      // A guaranteed spring near the landing with a gently sloped fishing bank.
      const spring = Math.hypot(x - 26, z - 142);
      if (spring < 24) h = Math.floor(6 + spring + (h - 6 - spring) * unit((spring - 14) / 10));
      if (this.pool) {
        const pond = Math.hypot(x - this.pool.x, z - this.pool.z);
        if (pond < 14) h = 6 + Math.floor(pond);
      }
      const patch = this.id === 'wisp' || this.id === 'thorn' || this.id === 'silk';
      const surface = court <= 42 ? this.courtFloor(x, z + 144, court) :
        road === 0 || (road < 0 && z % 14 === 0) ? Tile :
        patch && h > 14 && edge > 2 && periodic(x, 25) <= 2 && periodic(z, 23) <= 2 ? this.palette.Leaf : h < 13 || n > .73 ? Rock : Ground;
      return { h, island, surface, color: D.blocks[surface].color, clear: edge < 1 || spring < 20, court };
    }
    baseChunk(cx, cz) {
      const cells = D.createChunk();
      const { Rock, Ore } = this.palette;
      for (let i = 0; i < 256; i++) {
        const x = cx * 16 + i % 16, z = cz * 16 + (i >> 4);
        const { h, surface, island, clear, court } = this.column(x, z);
        const put = (y, id) => { cells[i + 256 * y] = id; };
        put(0, B.bedrock);
        const seam = this.hash(x >> 2, z >> 2, this.seed + Ore) % 19;
        for (let y = 1; y < h; y++) put(y, (y + seam) % 19 === 0 ? Ore : Rock);
        put(h, surface || Rock);
        if (!island) continue;
        if (court > 42 && court < 47 && z < -121) this.rampart(x, z + 144, court, put);
        else if (!clear && h >= 13) this.flora(x, z, h, put);
      }
      return cells;
    }
    // Keep the fighting surface quiet under bright attack markers. The
    // inlaid apron and the skyline beyond it use the local architecture.
    courtFloor(x, z, r) {
      const { Rock, Tile, Stem } = this.palette;
      if (Math.abs(r - 39) < .8 || r < 2) return Tile;
      if (r < 21) return Math.abs(r - 12) < .6 ? Stem : Rock;
      const a = Math.atan2(x, z);
      let inlay;
      switch (this.id) {
        case 'rime': inlay = Math.abs(Math.sin(6 * a)) < .13; break;
        case 'wisp': inlay = Math.abs(r - 27 - 3 * Math.cos(6 * a)) < 1; break;
        case 'cairn': inlay = Math.abs(x) + Math.abs(z) === 35; break;
        case 'silk': inlay = Math.abs(Math.cos(4 * a + r / 4)) < .15; break;
        case 'gale': inlay = periodic(x + z * .5, 12) < .75; break;
        case 'rust': inlay = Math.abs(r - (Math.sin(16 * a) > 0 ? 30 : 34)) < 1; break;
        case 'veil': inlay = Math.abs(Math.hypot(x, z * 1.5) - 34) < 1; break;
        case 'void': inlay = Math.abs(r - 29 - 6 * Math.abs(Math.sin(5 * a))) < 1; break;
        case 'thorn': inlay = Math.abs(r - 30 - 7 * Math.cos(5 * a)) < 1; break;
      }
      return inlay ? Tile : Rock;
    }
    rampart(x, z, r, put) {
      const { Rock, Stem, Tile, Leaf } = this.palette;
      const a = Math.atan2(x, z);
      const bay = periodic(a * 8 / Math.PI, 1) * 2;
      const crown = Math.round(8 * (1 - bay));
      switch (this.id) {
        case 'rime': // Jagged glacial teeth
          for (let y = 0; y <= 4 + crown * 2; y++)
            put(21 + y, y > 2 * crown ? Leaf : y < 5 ? Rock : Tile);
          break;
        case 'wisp': // Alternating honey cells
          for (let y = 0; y < 18; y++) {
            const u = y % 10 < 5 ? bay : 1 - bay;
            if (u < .16 || Math.abs(y % 5 - 2) > 2.4 - u) put(21 + y, y % 2 ? Leaf : Stem);
          }
          break;
        case 'cairn':
          for (let y = 0; y <= 4 + 4 * Math.floor(crown / 3); y++)
            put(21 + y, y % 4 === 0 ? Stem : y % 4 === 1 ? Tile : Rock);
          break;
        case 'silk': // Hanging drapery between spindles
          for (let y = 0; y <= 19; y++) {
            if (bay < .15) put(21 + y, y === 19 ? Tile : Stem);
            else if (y >= 7 + crown && y < 11 + crown) put(21 + y, Leaf);
          }
          break;
        case 'gale':
          if (r > 45) break;
          for (let y = 0; y < 21; y++) {
            if (bay < .13) put(21 + y, Stem);
            else if (Math.sin(16 * a) > 0 && y > 11 + bay * 7) put(21 + y, y === 19 ? Tile : Leaf);
          }
          break;
        case 'rust':
          if (bay < .35 || r > 45) {
            const height = bay < .35 ? 17 + Math.round(5 * Math.cos(a * 8)) : 5;
            for (let y = 0; y < height; y++) put(21 + y, y % 5 ? Stem : Leaf);
            put(21 + height, Tile);
          }
          break;
        case 'veil':
          for (let y = 0; y < 16; y++)
            if (bay < .19 || y > 6 + crown) put(21 + y, y % 7 ? Rock : Tile);
          break;
        case 'void':
          for (let y = 0; y <= 6 + 3 * crown; y++)
            put(21 + y, y === 6 + 3 * crown ? Leaf : y % 6 ? Rock : Tile);
          break;
        case 'thorn':
          for (let y = 0; y < 17; y++) {
            const offset = Math.abs(Math.cos(12 * a + y * .24));
            if (offset < .3) put(21 + y, Stem);
            else if (y > 9 && Math.abs(Math.sin(8 * a)) + Math.abs(y - 13) / 5 < 1)
              put(21 + y, Leaf);
          }
          break;
      }
    }
    hazardAt(x, y, z) {
      if (this.id === 'rust' && this.world.get(x, y - .2, z) === B.rustOre && !this.world.solid(x, y, z))
        return { name: 'Live clinker', damage: 16 };
      return null;
    }
    flora(x, z, h, put) {
      const { Rock, Stem, Leaf, Ore, Ground } = this.palette;
      const gx = Math.floor(x / 16), gz = Math.floor(z / 16);
      const seed = this.hash(gx, gz, this.seed + Stem);
      if (seed % 5 === 0) return;
      const dx = x - (gx * 16 + 6 + seed % 4), dz = z - (gz * 16 + 6 + (seed >> 4 & 3));
      const r = Math.hypot(dx, dz);
      if (r > 5) return;
      const base = this.column(x - dx, z - dz);
      if (base.clear || base.h < 14 || Math.abs(base.h - h) > 5) return;
      const top = base.h + 8 + seed % 7;
      const angle = Math.atan2(dx, dz);
      const pillar = (end, block) => { for (let y = h + 1; y <= end; y++) put(y, block); };
      switch (this.id) {
        case 'rime':
          if (!r) pillar(top, Stem);
          for (let i = 0; i <= 8; i++)
            if (r <= 1 + i * .4 - (i % 3 === 0 ? .85 : 0)) put(top - i, Leaf);
          break;
        case 'wisp':
          if (r < 1.2) pillar(top, Stem);
          if (r <= 4 + Math.cos(6 * angle)) put(top + Math.floor(r / 2), r < 1.8 ? Ore : Leaf);
          break;
        case 'cairn': {
          const peak = top + Math.floor(3 * Math.sin(dx * 2 + dz)) - Math.floor(1.6 * r);
          pillar(peak, Rock);
          if (peak > h) put(peak, r < 1 ? Ore : r < 2 ? Leaf : Stem);
          break;
        }
        case 'silk':
          if (!r) pillar(top, Stem);
          if (r < 4) put(top - Math.floor(r / 2), Leaf);
          if (r >= 3 && r <= 4 && (dx + dz) % 2)
            for (let i = 2; i < 6 + Math.abs(dx); i++) put(top - i, Leaf);
          break;
        case 'gale':
          if (!r) pillar(top, Stem);
          if (dz === 0 && dx > 0)
            for (let i = 0; i <= 4 - dx; i++) put(top - i, i === 1 ? Ground : Leaf);
          break;
        case 'rust':
          if (r <= 2 && r >= 1) {
            pillar(top, Stem);
            for (let y = top; y > h; y -= 4) put(y, Leaf);
          }
          if (!r) put(h + 1, Ore);
          break;
        case 'veil':
          if (r < 1.5) pillar(top, Stem);
          if (r < 5) put(top - Math.floor(r * .6), Leaf);
          if (r > 3.9 && r < 5 && dx * dz % 3)
            for (let y = top - 2; y > h + 2; y--) put(y, Leaf);
          break;
        case 'void':
          if (!r) pillar(top, Stem);
          if (r <= 4 && (r < 1 || Math.cos(5 * angle) > .15))
            put(top + Math.floor(r / 2), r < 1 ? Ore : Leaf);
          break;
        case 'thorn':
          if (r < 1.5) pillar(top, Stem);
          if (r < 4 && (dx === 0 || dz === 0)) put(top - 6 + Math.floor(r), Stem);
          if (r < 3 + Math.cos(5 * angle)) put(top + Math.floor(r * .75), r < 1.3 ? Ore : Leaf);
          break;
      }
    }

    landmark(site) {
      const { x, z, structure } = site;
      const { Stem, Rock, Leaf, Tile, Ore, Lamp } = this.palette;
      const put = (u, y, v, block) => this.put(x + u, y, z + v, block);
      const coffer = (u, y, v) => this.cache(site, [x + u, y, z + v]);
      const square = (radius, fn) => {
        for (let u = -radius; u <= radius; u++)
          for (let v = -radius; v <= radius; v++) fn(u, v, Math.hypot(u, v));
      };
      if (treasureRoute(structure, this.palette, put, square, coffer)) return;
      switch (structure) {
        case 'dive':
          square(13, (u, v, r) => {
            const floor = 6 + Math.floor(r);
            if (r < 14) put(u, floor, v, Tile);
            if (Math.abs(u) === 4 && !v)
              for (let y = floor; y <= 31; y++) put(u, y, v, y === 31 ? Lamp : Stem);
          });
          coffer(0, 7, 0);
          break;
        case 'stair':
          for (let u = -11; u <= 10; u++) for (let v = -2; v <= 2; v++)
            for (let y = 21; y <= 32 + u; y++) put(u, y, v, y === 32 + u ? Tile : u % 2 ? Rock : Stem);
          put(10, 42, 0, 0);
          coffer(10, 41, 0);
          break;
        case 'igloo':
          square(10, (u, v, r) => {
            if (v < 0 && Math.abs(u) <= 1) return;
            for (let y = 1; y <= 10; y++) {
              const d = Math.hypot(r, y);
              if (d > 8 && d <= 10) put(u, 20 + y, v, y % 4 ? Leaf : Stem);
            }
          });
          for (let v = -10; v < 0; v++) put(0, 25, v, Tile);
          coffer(0, 21, 5);
          break;
        case 'burrow':
          for (let v = 12; v >= -9; v--) for (let u = -2; u <= 2; u++) {
            const floor = Math.max(14, 8 + v);
            put(u, floor, v, Tile);
            for (let y = floor + 1; y <= (v >= 5 ? 20 : 18); y++) put(u, y, v, 0);
            if (v <= 4 && Math.abs(u) === 2 && v % 4 === 0) put(u, 17, v, Lamp);
          }
          coffer(0, 15, -8);
          break;
        case 'maze':
          for (const radius of [11, 7, 3]) square(radius, (u, v) => {
            if (Math.max(Math.abs(u), Math.abs(v)) !== radius) return;
            if (radius === 11 && u > 0 && Math.abs(v) < 2 ||
                radius === 7 && v < 0 && Math.abs(u) < 2 ||
                radius === 3 && u < 0 && Math.abs(v) < 2) return;
            for (let y = 21; y <= 26; y++) put(u, y, v, y === 26 ? Leaf : Rock);
          });
          coffer(0, 21, 0);
          break;
        case 'flower':
          square(9, (u, v, r) => {
            if (r < 2) for (let y = 21; y <= 31; y++) put(u, y, v, Stem);
            if (r <= 7 + 2 * Math.cos(6 * Math.atan2(u, v))) put(u, 32, v, r < 3 ? Tile : Leaf);
          });
          for (let i = 1; i <= 11; i++) for (let u = -2; u <= 2; u++) {
            put(u, 20 + i, 13 - i, Stem);
            if (i > 7) put(u, 32, 13 - i, 0);
          }
          coffer(0, 33, 0);
          break;
        case 'helix': {
          const corners = [[-5, 5], [-5, -5], [5, -5], [5, 5], [-5, 5]];
          for (let i = 0; i < 40; i++) {
            const j = Math.floor(i / 10), [a, b] = corners[j], [c, d] = corners[j + 1];
            const u = a + (c - a) * (i % 10) / 10, v = b + (d - b) * (i % 10) / 10;
            for (let w = -1; w <= 1; w++)
              put(u + (a === c ? w : 0), 21 + Math.floor(i / 2), v + (b === d ? w : 0), i % 5 ? Tile : Leaf);
          }
          square(3, (u, v) => {
            for (let y = 21; y <= 40; y++) put(u, y, v, y % 5 ? Rock : Stem);
          });
          coffer(0, 41, 0);
          break;
        }
        case 'bridge':
          for (let u = -13; u <= 13; u++) {
            const h = Math.min(28, 34 - Math.abs(u));
            for (let v = -2; v <= 2; v++) {
              put(u, h, v, Tile);
              if (Math.abs(v) === 2 && Math.abs(u) === 6)
                for (let y = 21; y <= 37; y++) put(u, y, v, y === 37 ? Lamp : Stem);
              if (Math.abs(v) === 2 && Math.abs(u) < 6) put(u, 31 + Math.floor(u * u / 6), v, Leaf);
            }
          }
          coffer(8, 21, 0);
          break;
        default:
          // The floor immediately south of the emblem is a stage for the
          // local light display. Its response follows the original tiles.
          square(6, (u, v, r) => {
            if (r <= 6) put(u, 20, v + 8, r > 5 ? Stem : Tile);
          });
          // A monumental version of the local trophy, raised over an open arch.
          for (const side of [-1, 1]) for (let y = 21; y <= 49; y++)
            put(11 * side, y, 0, y === 49 ? Lamp : y % 5 ? Stem : Ore);
          for (let u = -10; u <= 10; u++) put(u, 26, 0, Rock);
          for (const cell of this.plan.cells) for (let i = -1; i <= 1; i++) for (let j = 0; j < 3; j++)
            put(3 * (cell.x - 3) + i, 27 + cell.y * 3 + j, 0, B[cell.key]);
          coffer(0, 21, 0);
      }
    }
  }
  return OrreryTerrain;
});
