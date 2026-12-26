/* Two vertical journeys. The same stratum that supports the canopy trails
   forms the ceiling over the fossil galleries. */
(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./data.js') : root.EWData,
    typeof module === 'object' ? require('./realm-content.js') : root.EWRealms,
    typeof module === 'object' ? require('./afterglow-terrain.js') : root.EWAfterglowTerrain);
  if (typeof module === 'object') module.exports = api;
  else root.EWUnderstoryTerrain = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D, R, AfterglowTerrain) {
  'use strict';
  const B = D.ids;
  const unit = n => Math.max(0, Math.min(1, n));

  class UnderstoryTerrain extends AfterglowTerrain {
    prepare() {
      const realm = this.world.realm;
      this.forest = realm === 'cap';
      this.arena = R.understory[realm].arena;
      this.rock = this.forest ? B.peatStone : B.kilnRock;
      this.band = this.forest ? B.velvetMoss : B.milkClay;
      this.ore = this.forest ? B.sporeOre : B.lacquerOre;
      this.masonry = this.forest ? B.capStem : B.blueGlaze;
      this.trim = this.forest ? B.capTile : B.boneTile;
      this.wood = this.forest ? B.capGill : B.whaleBone;
      this.lamp = this.forest ? B.capLamp : B.boneLamp;
      this.decks = new Map();
      this.lifts = [];
      this.guides = [];
      this.sites = R.caches[realm].filter(site => !site.gate).map((s, i) => ({ ...s, h: this.forest ? R.understory.cap.heights[i] : 26 }));
      const [entry] = R.gates[realm], lock = { x: 0, z: -97 };
      if (this.forest) {
        const [cup, market, bells, seed, picnic] = this.sites;
        for (const [a, b] of [[entry, cup], [entry, market], [cup, bells], [market, bells],
          [cup, seed], [market, picnic], [bells, lock]]) this.span(a, b);
        this.sites.forEach((site, i) => this.crown(site, i));
      } else {
        this.span(entry, lock);
        // The western spine runs to a wreck. Across the road the great
        // shell joins two skulls. Each route has independent surface access.
        for (const [a, b] of R.understory.bone.tunnels) this.tunnel(this.sites[a], this.sites[b]);
        this.sites.forEach((site, i) => this.dig(site, i));
      }
      for (const gate of R.gates[realm]) this.gate(gate, true, [this.masonry, this.trim], true);
      this.wardCircle();
    }

    column(x, z) {
      const r = Math.hypot(x, z);
      if (r > 266) return { h: 5, island: null };
      const broad = this.noise(x / 48, z / 48, this.seed + 315);
      const f = this.noise(x / 15, z / 15, this.seed + 918);
      const court = Math.hypot(x, z - this.arena.z);
      let flat = Math.min(court - 49, Math.hypot(x, z - 170) - 12);
      let surface, h;
      if (this.forest) {
        h = 6 + broad * 17 + f * 6;
        surface = f > .76 ? this.rock : this.band;
      } else {
        // White china plates divided by cobalt glaze and red kiln ridges.
        const crack = Math.abs(Math.sin((x + f * 12) / 23) * Math.sin((z + broad * 29) / 18));
        h = 22 + Math.floor(6 * broad) + 3 * Math.floor(5 * Math.max(0, crack - .44));
        surface = crack < .065 ? this.masonry : crack > .7 ? this.rock : this.band;
        flat = Math.min(flat, Math.abs(x) - 5);
        for (const site of this.sites) flat = Math.min(flat, Math.hypot(site.x - x, site.z - z) - 24);
      }
      h = Math.round(5 + (21 + (h - 26) * unit(flat / 18)) * unit((248 + 16 * broad - r) / 26));
      if (court < 42) {
        const angle = Math.atan2(x, z - this.arena.z);
        const line = this.forest ? court - 5 * Math.sin(6 * angle) : court + angle * 2;
        surface = Math.abs(Math.sin(line * Math.PI / 12)) < .22 ? this.trim : this.masonry;
      } else if (flat > 0 && f > .67 && this.hash(x, z, this.seed) % 6 === 0) surface = this.ore;
      let island = null, best = Infinity;
      if (h >= D.C.sea) for (const region of this.world.regions) {
        const d = (x - region.x) ** 2 + (z - region.z) ** 2;
        if (d < best) { island = region; best = d; }
      }
      return { h, surface, island, color: D.blocks[surface].color };
    }

    chartMark(x, z) {
      return this.decks.get(x + z * 1024) || null;
    }

    // Called per column by the shared stratum generator. A whole mushroom
    // uses one seeded cell, so even the hanging gills match at chunk seams.
    tree(cells, i, x, z, h) {
      if (!this.forest) return;
      const gx = Math.floor(x / 24), gz = Math.floor(z / 24);
      const roll = this.hash(gx, gz, this.seed + 832);
      const tx = gx * 24 + 9 + roll % 6, tz = gz * 24 + 9 + (roll >>> 6) % 6;
      const r = Math.hypot(x - tx, z - tz), radius = 4 + roll % 5;
      if (r > radius || Math.hypot(tx, tz + 145) < 60 || Math.hypot(tx, tz - 170) < 23 ||
          this.sites.some(s => Math.hypot(tx - s.x, tz - s.z) < 22)) return;
      const base = this.column(tx, tz).h;
      if (base <= 13) return;
      const top = base + 10 + (roll >>> 12) % 19 - Math.floor(r * r / 14);
      for (let y = r < 1.6 ? h + 1 : Math.max(h + 1, top - 2); y <= top; y++) {
        cells[i + 256 * y] = y === top ? (roll % 3 ? B.capSkin : B.capTile) :
          y >= top - 2 && r >= 1.6 ? B.capGill : B.capStem;
      }
    }

    crown({ x, z, h, ...site }, index) {
      const put = (u, y, w, id) => this.put(x + u, y, z + w, id);
      for (let u = -13; u <= 13; u++) for (let w = -13; w <= 13; w++) {
        const r = Math.hypot(u, w);
        if (r > 13) continue;
        const base = r < 3 ? this.column(x + u, z + w).h : h - 2 - Math.floor((13 - r) / 3);
        for (let y = base; y < h; y++) put(u, y, w, r < 3 ? B.capStem : y === base ? B.capGill : B.capSkin);
        this.deck(x + u, h, z + w, r < 3 || r > 11 ? B.capGill : (u * u + w * w) % 13 < 2 ? B.capStem : B.capSkin);
        if (r > 9 && r < 11 && this.hash(u, w, this.seed) % 9 === 0)
          for (let j = 1; j <= 6; j++) put(u, base - j, w, j === 6 ? this.ore : B.capGill);
        if (index === 2) {
          if (Math.abs(u) === 4 && Math.abs(w) <= 1)
            for (let y = 1; y <= 11; y++) put(u, h + y, w, B.capStem);
          if (Math.abs(u) <= 5 && !w) put(u, h + 12 - Math.floor(Math.abs(u) / 2), w, B.capGill);
          if (Math.abs(u) === 2 && Math.abs(w) < 2) put(u, h + 9, w, this.lamp);
        } else if (index % 2) {
          if (Math.abs(u) === 4 && Math.abs(w) === 4)
            for (let j = 1; j < 8; j++) put(u, h + j, w, B.capStem);
          if (r <= 7) {
            const stripe = Math.round(Math.atan2(w, u) * 6 / Math.PI);
            const top = 10 - Math.floor(r * r / 13);
            for (let y = top - 1; y <= top; y++) put(u, h + y, w, stripe % 2 ? B.capGill : B.capSkin);
            if (!r) {
              put(u, h + top + 1, w, this.trim);
              put(u, h + top + 2, w, this.lamp);
            }
          }
        } else if (r > 4 && r < 6 && Math.abs(u) > 1) {
          for (let j = 1; j <= (index ? 6 : 2); j++) put(u, h + j, w, j % 2 ? B.capSkin : B.capStem);
        }
      }
      // The market and picnic look quite different from the other side
      // of the valley. Keep the central walk through every shelter clear.
      for (const side of [-1, 1]) {
        if (index === 1) {
          for (let w = -3; w <= 3; w++) {
            put(4 * side, h + 1, w, this.trim);
            if (w % 2) put(4 * side, h + 2, w, [B.capGill, this.ore, B.capSkin][(w + 3) % 3]);
          }
          for (const w of [-4, 4]) put(3 * side, h + 5, w, this.lamp);
        } else if (index === 2) {
          for (let w = -6; w <= 6; w += 3) {
            if (side === 1 && w > 0) continue; // leave the lift approach open
            for (let i = 6; i <= 8; i++) put(i * side, h + 1, w, this.trim);
            put(9 * side, h + 1, w, B.capStem);
            put(9 * side, h + 2, w, this.lamp);
          }
        } else if (index === 3 && side === 1) {
          for (let u = -3; u <= 3; u++) for (let w = -3; w <= 3; w++) {
            const d = Math.hypot(u, w);
            if (d <= 3.5) put(u, h + 10 - Math.floor(d), w, d < 1.5 ? B.capGill : B.capSkin);
          }
        } else if (index === 4) {
          for (let w = -2; w <= 2; w++) {
            put(4 * side, h + 1, w, B.capStem);
            put(3 * side, h + 1, w, B.capStem);
            if (!w) put(3 * side, h + 2, w, this.lamp);
          }
        }
      }
      this.lift(x + 7, z + 5, h);
      this.guides.push({ id: site.id, x: x + 7, z: z + 5 });
      this.cache({ ...site, x, z }, [x, h + 1, z]);
    }

    lift(x, z, h) {
      // A three-block shaft with a striped rim, always open to the bog.
      const base = Math.max(D.C.sea - 1, this.column(x, z).h);
      this.lifts.push({ x: x + .5, z: z + .5, base, h });
      for (let u = -2; u <= 2; u++) for (let w = -2; w <= 2; w++) {
        const edge = Math.max(Math.abs(u), Math.abs(w)) === 2;
        this.put(x + u, base, z + w, edge ? B.capStem : B.capGill);
        if (edge) {
          this.put(x + u, h, z + w, (u + w) % 2 ? this.trim : B.capGill);
          for (let y = base + 1; y <= base + 3; y++) this.put(x + u, y, z + w, 0);
          if (Math.abs(u * w) === 4) this.put(x + u, base + 1, z + w, this.lamp);
        } else {
          for (let y = base + 1; y < h + 4; y++) this.put(x + u, y, z + w, 0);
        }
      }
    }
    liftAt({ x, y, z }) {
      return this.lifts.find(l => Math.max(Math.abs(x - l.x), Math.abs(z - l.z)) <= 1.5 &&
        y >= l.base && y <= l.h + 1.5);
    }

    tunnel(start, end) {
      // Rounded ends point straight through the chamber doors. Cinnabar
      // geodes light the wider bays between runs of glazed arches.
      const dx = end.x - start.x, dz = end.z - start.z;
      const alongX = Math.abs(dx) > Math.abs(dz);
      const length = Math.max(Math.abs(dx), Math.abs(dz));
      for (let i = 0; i <= length; i++) {
        const t = unit((i - 10) / (length - 20));
        const x = start.x + Math.round(dx * (alongX ? i / length : t));
        const z = start.z + Math.round(dz * (alongX ? t : i / length));
        const put = (u, y, id) => this.put(x + (alongX ? 0 : u), y, z + (alongX ? u : 0), id);
        const bay = Math.max(0, 4 - Math.abs(i % 32 - 16));
        const width = 3 + bay;
        for (let u = -width; u <= width; u++) {
          const side = Math.abs(u) === width;
          const top = 19 + Math.min(width - Math.abs(u), 2);
          put(u, 15, Math.abs(u) <= 1 ? this.trim : this.masonry);
          for (let y = 16; y < top; y++)
            put(u, y, !side ? 0 : bay ? this.ore : i % 6 ? this.masonry : B.whaleBone);
          put(u, top, !u && i % 6 === 0 ? this.lamp : i % 6 ? B.kilnRock : B.whaleBone);
        }
      }
    }

    dig(site, index) {
      const { x, z } = site, sign = Math.sign(x);
      // The dig mouth lies ten blocks toward the road. A right-angle
      // passage runs beneath the fossil, down to a ribbed burial chamber.
      const put = (u, y, w, id) => {
        this.put(x + sign * u, y, z + w, id);
        // Mark the projecting bones and the two entrance lamps on both
        // charts. An edit still overrides this sample through World.mapColumn.
        if (id && y > 26) {
          const key = x + sign * u + (z + w) * 1024;
          if ((this.decks.get(key)?.h || 0) <= y)
            this.decks.set(key, { h: y, color: D.blocks[id].color });
        }
      };
      for (let u = -12; u <= 5; u++) for (let w = -5; w <= 17; w++) {
        const stairs = u <= -8 && w > 2;
        if (!stairs && Math.abs(w) > (u >= -5 ? 5 : 2)) continue;
        const floor = 15 + (stairs ? Math.min(11, w - 2) : 0);
        put(u, floor, w, (u === -10 || !u || !w) ? this.trim : B.milkClay);
        for (let y = floor + 1; y <= (stairs ? 30 : 21); y++) put(u, y, w, 0);
        if (Math.abs(w) === 4 && Math.abs(u) === 3) {
          for (let y = 16; y <= 21; y++) put(u, y, w, y === 18 ? this.lamp : B.whaleBone);
        }
      }
      this.guides.push({ id: site.id, x: x - 10 * sign, z: z + 14 });
      for (const u of [-13, -7]) {
        for (let y = 27; y <= 30; y++) put(u, y, 14, this.trim);
        put(u, 31, 14, this.lamp);
        put(u, 17, 0, this.ore);
      }
      for (let w = 0; w <= 14; w++) this.decks.set(x - 10 * sign + (z + w) * 1024,
        { h: 26, color: D.blocks[this.trim].color });
      if (index === 2) {
        for (let j = 0; j < 320; j++) {
          const a = j / 18, r = 1 + j / 28;
          const u = Math.round(r * Math.cos(a)), y = Math.round(38 + r * Math.sin(a));
          for (let w = -2; w <= 2; w++) for (let k = 0; k < 2; k++)
            put(u, y + k, w, w ? B.whaleBone : this.trim);
        }
      } else if (index % 2) {
        for (let w = -17; w <= 17; w++) {
          for (let u = -1; u <= 1; u++) put(u, 39, w, B.whaleBone);
          if (w % 4) continue;
          for (let u = -8; u <= 8; u++) {
            const y = 39 - Math.floor(u * u / 7);
            for (let j = Math.abs(u) === 8 ? 26 : y - 2; j <= y; j++) put(u, j, w, B.whaleBone);
          }
        }
      } else {
        for (let u = -8; u <= 8; u++) for (let w = -6; w <= 6; w++) {
          const r = Math.hypot(u, w);
          if (r > 8) continue;
          put(u, 27, w, B.whaleBone);
          if (Math.abs(u) > 3 && Math.abs(u) < 7 && Math.abs(w) < 3) {
            if (index === 4 && u > 0) put(u, 37, w, w === 0 && u === 5 ? this.ore : B.blueGlaze);
            continue;
          }
          for (let y = w < -3 ? 27 : 36; y <= 41 - Math.floor(r / 2); y++) put(u, y, w, B.whaleBone);
          if (w === 5 && u % 2 === 0) for (let y = 32 + Math.abs(u % 3); y < 36; y++) put(u, y, w, B.whaleBone);
        }
      }
      if (index === 3) {
        // The ship buried in the ribs still carries a snapped mast.
        for (let w = -10; w <= 10; w++) for (let u = -4; u <= 4; u++) {
          if (Math.abs(u) + Math.floor(Math.abs(w) / 3) > 4) continue;
          put(u, 27, w, B.darkwood);
          if (Math.abs(u) + Math.floor(Math.abs(w) / 3) === 4) put(u, 28, w, B.boneTile);
        }
        for (let y = 28; y < 36; y++) put(0, y, 1, B.darkwood);
        for (let u = -4; u <= 4; u++) put(u, 34, 1, B.darkwood);
      }
      this.cache(site, [x, 16, z]);
    }
  }
  return UnderstoryTerrain;
});
