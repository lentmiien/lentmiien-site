/* Sunfall, the Orrery and the flooded instruments of the Singing Delta. */
(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./data.js') : root.EWData,
    typeof module === 'object' ? require('./realm-content.js') : root.EWRealms,
    typeof module === 'object' ? require('./realm-terrain.js') : root.EWRealmTerrain);
  if (typeof module === 'object') module.exports = api;
  else root.EWCircuitTerrain = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D, R, RealmTerrain) {
  'use strict';
  const B = D.ids, unit = n => Math.max(0, Math.min(1, n));
  const floor = 20;
  class CircuitTerrain extends RealmTerrain {
    prepare() {
      const realm = this.world.realm;
      this.arena = realm === 'arena';
      this.delta = realm === 'delta';
      this.sites = R.caches[realm];
      if (this.delta) this.instruments();
      for (const site of R.gates[realm]) {
        if (site.id === 'devourer') {
          this.gates.push({ ...site, y: floor + 1 });
          this.put(0, floor + 1, 0, B.dormantGate);
        } else if (site.route) {
          this.routeGate(site);
        } else {
          this.gate(site, true, [this.arena ? B.milkClay : B.starMarble, B.reedGold], true);
          // Forked finials rise above the ordinary gate lintel.
          for (const side of [-1, 1]) for (let y = 1; y <= 13; y++) {
            const x = site.x + side * (y < 9 ? 5 : 5 - Math.floor((y - 8) / 2));
            this.put(x, floor + y, site.z, y === 13 ? B.lyreLamp : y % 4 ? B.organStone : B.reedGold);
          }
        }
      }
      if (this.arena) {
        for (let x = -4; x <= 4; x++) {
          this.put(x, 21, 36, Math.abs(x) <= 2 ? B.victoryDesk : B.nightVelvet);
          if (Math.abs(x) === 4) {
            for (let y = 22; y < 27; y++) this.put(x, y, 36, B.reedGold);
            this.put(x, 27, 36, B.lyreLamp);
          }
          this.put(x, 26, 36, x % 2 ? B.nightVelvet : B.reedGold);
        }
      }
    }
    // All ten thresholds face the central eye. Build each arch in its own
    // radial and tangential coordinates so the veil and stonework agree.
    routeGate(site) {
      const { x, z, angle, future } = site;
      const sin = Math.sin(angle), cos = Math.cos(angle);
      const put = (across, y, back, id) =>
        this.put(x + Math.round(across * cos + back * sin), floor + y,
          z + Math.round(back * cos - across * sin), id);
      for (let u = -6; u <= 6; u++) for (let v = -6; v <= 6; v++) {
        const radius = Math.hypot(u, v);
        if (radius <= 6) this.put(x + u, floor, z + v, radius > 5 ? B.reedGold : B.starMarble);
      }
      for (const sign of [-1, 1]) {
        for (let y = 1; y <= 13; y++) {
          const width = y > 8 ? 5 - Math.floor((y - 8) / 2) : 5;
          put(sign * width, y, 0, y === 13 ? B.lyreLamp : y % 4 ? B.organStone : B.reedGold);
          if (y <= 6) {
            const frame = y === 6 ? 2 : 3;
            put(sign * frame, y, 0, B.starMarble);
            put(sign * frame, y, 1, y % 3 ? B.organStone : B.reedGold);
          }
        }
        put(sign, 7, 0, B.reedGold);
      }
      put(0, 7, 0, B.starMarble);
      put(0, 1, 0, future ? B.dormantGate : B.reachGate);
      this.gates.push({ ...site, y: floor + 1 });
    }
    column(x, z) {
      const r = Math.hypot(x, z), angle = Math.atan2(x, z);
      let h = floor, surface, island = this.world.regions[0];
      if (!this.delta) {
        const ray = Math.abs(Math.sin(angle * (this.arena ? 12 : 5)));
        if (r > 68) return { h: 4, island: null };
        if (this.arena) {
          const sun = 7 + 3 * Math.cos(12 * angle);
          const edge = Math.abs(r - 31);
          surface = edge < .65 || Math.abs(r - 12) < .55 || r < 2 || (r > 23 && ray < .18)
            ? B.reedGold : edge < 1.6 || Math.abs(r - sun) < .7 ? B.luteWood : r > 31 ? B.milkClay : B.sandstone;
          if (z > 32 && Math.abs(x) < 4) surface = Math.abs(x) === 3 ? B.reedGold : B.nightVelvet;
        } else {
          surface = Math.abs(r - 33) < .8 || Math.abs(r - 14) < .8 || ray > .987 || Math.abs(x) <= 1 && z > 0
            ? B.reedGold : Math.floor(r / 5) % 2 ? B.starMarble : B.organStone;
        }
      } else {
        if (r > 264) return { h: 4, island: null };
        const noise = this.noise(x / 41, z / 41, this.seed + 341);
        const stream = Math.min(Math.abs(x - 37 * Math.sin(z / 38) - 42),
          Math.abs(x + 56 + 26 * Math.cos(z / 27)), Math.abs(z - 21 * Math.sin(x / 28)));
        const court = Math.hypot(x, z + 144);
        let distance = Math.min(court - 48, Math.hypot(x, z - 165) - 13);
        let best = Infinity;
        for (const region of this.world.regions) {
          const d = Math.hypot(x - region.x, z - region.z);
          if (d < best) { best = d; island = region; }
        }
        for (const site of this.sites)
          distance = Math.min(distance, Math.hypot(x - site.x, z - site.z) - 16);
        const bridge = Math.max(Math.abs(x) - 5, Math.abs(z) - 43);
        distance = Math.min(distance, bridge);
        const raw = Math.min(7 + stream * .9, 14 + 20 * noise, 4 + (253 - r) * .55);
        h = Math.max(4, Math.floor(floor + (raw - floor) * unit(distance / 26)));
        surface = court < 42 ? Math.abs(court - 39) < .8 || Math.abs(court - 12) < .6 ? B.reedGold : B.starMarble :
          h < 14 ? B.milkClay : noise > .68 ? B.organStone : B.deltaSod;
        // A flooded sound box with a gentle lip and two banks for casting.
        if (Math.abs(z) > 16 && Math.abs(z) < 38 && Math.abs(x) < 6) h = 7 + Math.max(0, Math.abs(x) - 3);
        const pond = Math.hypot(x + 84, z - 79);
        if (pond < 14) h = Math.max(7, Math.floor(pond + 6));
      }
      return { h, surface, color: D.blocks[surface].color, island };
    }
    baseChunk(cx, cz) {
      const cells = D.createChunk();
      for (let i = 0; i < 256; i++) {
        const x = cx * 16 + i % 16, z = cz * 16 + (i >> 4);
        const { h, surface, island } = this.column(x, z);
        const put = (y, id) => { cells[i + 256 * y] = id; };
        put(0, B.bedrock);
        for (let y = 1; y < h; y++) put(y, this.delta && (y + (x >> 2) + (z >> 2)) % 17 === 4 ? B.chordOre : B.organStone);
        put(h, surface || B.organStone);
        if (!island) continue;
        if (this.delta) this.grove(x, z, h, put);
        else this.gallery(x, z, put);
      }
      return cells;
    }
    gallery(x, z, put) {
      const r = Math.hypot(x, z), a = Math.atan2(x, z);
      // A double arcade above twelve tiers of seating. The axial passages
      // run through the stands, leaving both entrances and the desk clear.
      const bay = a * (this.arena ? 16 : 10) / Math.PI;
      const u = Math.abs(bay - Math.round(bay));
      const gold = B.reedGold, stone = this.arena ? B.milkClay : B.starMarble;
      if (this.arena && r >= 33 && r < 56 && Math.abs(x) > (z > 0 ? 19 : 9)) {
        const step = Math.floor((r - 33) / 2);
        const top = 23 + step;
        for (let y = 21; y <= top; y++) put(y, y === 23 ? gold : y === top && u > .1 ? B.nightVelvet : stone);
        if (step === 0 && u < .06) put(top + 1, B.lyreLamp);
      }
      if (r >= 56 && r <= 61) {
        const course = this.arena ? 14 : 18;
        for (let y = 1; y <= course * 2; y++) {
          const height = y % course;
          const rib = u < .1 || height > course - 3 - Math.floor(4 * (1 - u * 2) ** 2);
          if (rib || height < 2) put(floor + y, height <= 1 || height === 3 ? gold : stone);
        }
        if (u < .1) for (let y = 1; y <= 7; y++)
          put(floor + course * 2 + y, y === 7 ? B.lyreLamp : y < 5 ? stone : gold);
      }
      if (r >= 54 && r < 56 && u < .14 && Math.abs(x) > 18) {
        for (let y = 35 + Math.round(u * 22); y < 48; y++)
          put(y, y === 42 || u > .11 || y === 47 ? gold : this.arena ? B.nightVelvet : B.chordOre);
      }
    }
    grove(x, z, h, put) {
      const d = Math.hypot(x, z + 144);
      if (d < 49) {
        if (d > 42 && z < -123 && Math.floor(d) % 2)
          for (let y = 21; y <= 29 + 6 * Math.cos(Math.atan2(x, z + 144) * 18); y++)
            put(y, y % 8 ? B.organStone : B.reedGold);
        return;
      }
      if (Math.abs(x) < 6 && Math.abs(z) <= 44) return;
      if (Math.hypot(x, z - 165) < 14 || this.sites.some(site => Math.hypot(x - site.x, z - site.z) < 16)) return;
      const roll = this.hash(x, z, this.seed);
      if (h >= 11 && h <= 14 && roll % 5 === 0)
        for (let y = 1; y <= 2 + roll % 6; y++) put(h + y, B.reedGold);
      if (h < 15) return;
      const gx = Math.floor(x / 14), gz = Math.floor(z / 14);
      const parcel = this.hash(gx, gz, this.seed + 87);
      const dx = x - (gx * 14 + 5 + parcel % 4), dz = z - (gz * 14 + 5 + (parcel >> 3 & 3));
      const r = Math.hypot(dx, dz);
      if (r > 4.5) return;
      if (parcel % 3) {
        const tx = x - dx, tz = z - dz, base = this.column(tx, tz).h;
        if (base < 15 || Math.hypot(tx, tz + 144) < 50 || Math.hypot(tx, tz - 165) < 15 ||
            Math.abs(tx) < 6 && Math.abs(tz) <= 44 || this.sites.some(site => Math.hypot(tx - site.x, tz - site.z) < 17)) return;
        const crown = base + 9 + parcel % 7;
        if (r < 1.4) for (let y = h + 1; y < crown; y++) put(y, B.luteWood);
        if (Math.cos(5 * Math.atan2(dx, dz)) > -.3 || r < 2)
          for (let y = 0; y < 2; y++) put(crown + Math.floor(r * .6) + y, r < 2 ? B.reedGold : B.nightVelvet);
      } else {
        const top = h + 2 + Math.floor((5 - r) * 3);
        for (let y = h + 1; y <= top; y++) put(y, y === top && roll % 3 === 0 ? B.chordOre : B.organStone);
      }
    }
    bridgeKey(player) {
      if (!this.keys || Math.abs(player.y - 21) > .12 || player.boat != null) return;
      const x = Math.floor(player.x), z = Math.floor(player.z);
      if (Math.abs(x) > 3 || Math.abs(z) > 42) return;
      const key = this.keys.get(x + ',' + z);
      if (this.world.get(x, 20, z) === key.block) return key;
    }
    instruments() {
      const [harp, pipes, drum, rest, coda] = this.sites;
      // A freestanding keyboard runs across the confluence. The outer
      // keys end on low banks. A golden fork straddles the middle octave.
      this.keys = new Map();
      const notes = new Map();
      for (let i = -42; i <= 42; i++) {
        const key = (i + 42) % 14;
        for (let x = -4; x <= 4; x++) {
          const black = x < 1 && [1, 3, 7, 9, 11].includes(key);
          const block = Math.abs(x) === 4 ? B.luteWood : black ? B.starMarble : B.milkClay;
          this.put(x, 20, i, block);
          if (Math.abs(x) < 4) {
            const octave = Math.floor((i + 42) / 14);
            const pitch = [0, 2, 4, 5, 7, 9, 11][key >> 1] + Number(black);
            const index = octave * 12 + pitch;
            if (!notes.has(index)) notes.set(index, {
              cells: [], block, frequency: 130.81 * 2 ** (octave % 3 + pitch / 12)
            });
            const note = notes.get(index);
            note.cells.push([x, i]);
            this.keys.set(x + ',' + i, note);
          }
          if (i % 7 === 0 && Math.abs(x) === 4)
            for (let y = 6; y < 20; y++) this.put(x, y, i, B.luteWood);
        }
      }
      for (let x = -6; x <= 6; x++) {
        for (let z = -2; z <= 0; z++) {
          for (let y = 21; y <= 49; y++) {
            const side = Math.abs(x);
            if (side >= 5 || y >= 28 && y <= 30)
              this.put(x, y, z, y > 47 ? B.chordOre : y % 9 === 0 ? B.starMarble : B.reedGold);
          }
        }
      }
      // The bow of the harp spans the spring.
      for (let u = -12; u <= 12; u++) {
        const top = 40 + Math.round(5 * Math.sin(u / 5));
        for (let y = 7; y <= top; y++) {
          if (Math.abs(u) >= 11 || y > top - 3 || y === 17) this.put(harp.x + u, y, harp.z, B.luteWood);
          else if (u % 3 === 0 && y > 17) this.put(harp.x + u, y, harp.z, B.reedGold);
        }
      }
      this.cache(harp, [harp.x, 8, harp.z]);
      for (let i = 0; i <= 20; i++) {
        for (let w = -2; w <= 2; w++) {
          for (let y = 21; y <= 21 + i; y++) this.put(pipes.x - 10 + i, y, pipes.z + w,
            y === 21 + i ? B.scoreTile : i % 3 ? B.reedGold : B.organStone);
        }
      }
      this.put(pipes.x + 10, 41, pipes.z, 0);
      this.cache(pipes, [pipes.x + 10, 40, pipes.z]);
      for (let u = -10; u <= 10; u++) for (let w = -10; w <= 10; w++) {
        const r = Math.hypot(u, w);
        if (r > 10) continue;
        for (let y = 21; y <= 33; y++) {
          if (r > 8 && !(u < 0 && Math.abs(w) <= 1 && y < 25) || y === 33)
            this.put(drum.x + u, y, drum.z + w, y === 33 ? B.milkClay : y % 5 ? B.luteWood : B.reedGold);
        }
      }
      this.cache(drum, [drum.x + 6, 21, drum.z]);
      for (let i = -46; i <= 0; i++) {
        for (let k = -2; k <= 2; k++) this.put(rest.x + i, 20, rest.z + k * 2, B.scoreTile);
        if (i % 11 === 0) for (let y = 21; y <= 31; y++) {
          this.put(rest.x + i, y, rest.z, B.organStone);
          if (y > 28) this.put(rest.x + i + 1, y, rest.z, B.reedGold);
        }
      }
      this.cache(rest, [rest.x, 21, rest.z - 1]);
      this.cache(coda, [0, 21, 0]);
    }
  }
  return CircuitTerrain;
});
