/* The inner Orrery and the first underground chart. The same cross section
   drives cave generation, navigation and edited map samples. */
(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./data.js') : root.EWData,
    typeof module === 'object' ? require('./realm-content.js') : root.EWRealms,
    typeof module === 'object' ? require('./realm-terrain.js') : root.EWRealmTerrain);
  if (typeof module === 'object') module.exports = api;
  else root.EWDescentTerrain = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D, R, RealmTerrain) {
  'use strict';
  const B = D.ids, floor = 20;
  // Link the eleven chambers followed by arrival, west and east descents.
  const rooms = [...D.descent.seams, ...R.gates.hollow.map(g => [g.x, g.z])];
  const tunnels = [[11, 0], [0, 1], [0, 2], [1, 3], [1, 4], [2, 4], [2, 5], [3, 6],
    [3, 9], [4, 6], [4, 7], [5, 7], [5, 10], [6, 9], [6, 8], [7, 10], [7, 8],
    [9, 12], [8, 12], [8, 13], [10, 13]].map(([a, b], i) => {
    const [x, z] = rooms[a], dx = rooms[b][0] - x, dz = rooms[b][1] - z;
    return { x, z, dx, dz, length: Math.hypot(dx, dz), bend: i % 2 ? 9 : -9 };
  });

  class DescentTerrain extends RealmTerrain {
    prepare() {
      this.id = this.world.realm;
      const [gate, vault] = R.gates[this.id];
      if (this.id === 'hollow') {
        this.lights = [];
        for (const site of R.gates.hollow) this.gate(site, true, [B.organStone, site.future ? B.voidTile : B.hollowFloor], true);
        const { x, y, z } = D.descent.assay;
        this.put(x, y, z, B.assayDesk);
        this.lights.push({ x, y, z, id: B.assayDesk });
        for (const [x, z] of D.descent.seams) {
          this.put(x, 21, z, B.hollowSeam);
          for (const side of [-1, 1]) {
            this.put(x + side * 2, 21, z, B.hollowRock);
            this.put(x + side * 2, 22, z, B.gemheartLamp);
            this.lights.push({ x: x + side * 2, y: 22, z, id: B.gemheartLamp });
          }
        }
        this.landmarks = new Map([...this.structures].map(([key, cells]) => [key, new Map(cells)]));
        return;
      }
      this.gate(gate, true, [B.starMarble, B.reedGold], true);
      if (this.id === 'ruin') {
        // A second stone on the same safe plinth, west of the arch.
        this.gates.push({ ...vault, y: 21 });
        this.put(vault.x, 21, vault.z, B.reachGate);
        for (const sign of [-1, 1]) {
          this.put(vault.x + sign, 21, vault.z, B.voidTile);
          this.put(vault.x + sign, 22, vault.z, B.gemheartLamp);
        }
      } else {
        for (const site of R.caches.treasury) {
          this.cache(site, [site.x, 21, site.z]);
          for (const sign of [-1, 1]) {
            const x = site.x || sign * 2, z = site.z || sign * 2;
            for (let y = 21; y < 26; y++) this.put(x, y, z, y === 25 ? B.gemheartLamp : B.reedGold);
          }
        }
        // A half sun reflected in the floor behind the key.
        for (let u = -9; u <= 9; u++) for (let v = 0; v <= 9; v++) {
          const r = Math.hypot(u, v);
          if (r < 5 || r < 9 && Math.cos(16 * Math.atan2(u, v)) > .5)
            this.put(u, 21 + v, -12, r < 4 ? B.reedGold : B.voidTile);
        }
      }
    }
    section(x, z) {
      let nearest = Infinity, index = 0;
      for (let i = 0; i < rooms.length; i++) {
        const [u, v] = rooms[i], d = (x - u) ** 2 + (z - v) ** 2;
        if (d < nearest) { nearest = d; index = i; }
      }
      let width = 19 + index % 4 * 2 - Math.sqrt(nearest);
      for (const t of tunnels) {
        const dx = x - t.x, dz = z - t.z;
        const along = (dx * t.dx + dz * t.dz) / (t.length * t.length);
        if (along < 0 || along > 1) continue;
        const across = (dx * t.dz - dz * t.dx) / t.length;
        width = Math.max(width, 6 - Math.abs(across - t.bend * Math.sin(Math.PI * along)));
      }
      width += 5 * (this.noise(x / 9, z / 9, this.seed) - .5);
      const roof = width <= 0 ? 21 : 26 + Math.floor(width * .75 + 3 * Math.sin(x * .19) * Math.cos(z * .21));
      return { roof, island: this.world.regions[index] || this.world.regions[0] };
    }
    column(x, z) {
      if (this.id === 'hollow') {
        const { roof, island } = this.section(x, z);
        return { h: floor, roof, island, color: roof === 21 ? '#201d30' : roof > 32 ? '#629e97' : '#4b7d81' };
      }
      const r = Math.hypot(x, z), a = Math.atan2(x, z), vault = this.id === 'treasury';
      const ray = Math.cos(10 * a);
      const surface = vault ? ray > .93 || Math.round(r) === 12 ? B.reedGold : B.starMarble :
        Math.abs(r - D.descent.track) < .55 ? B.hollowFloor : Math.abs(r - 30) < .55 || ray > .99 ? B.voidTile : B.voidRock;
      return { h: floor, surface, island: this.world.regions[0], color: D.blocks[surface].color };
    }
    // Read just the two cells at head and foot height. No chunk generation,
    // even when a distant marker in the full chart has been excavated.
    slice(x, z, y) {
      const { roof, color } = this.column(x, z);
      const key = this.world.chunkKey(x, z);
      const edits = this.world.edits.get(key), landmarks = this.landmarks.get(key);
      const blocked = h => {
        if (h <= 0 || h >= D.C.height - 1 || x * x + z * z >= D.descent.bedrockRadius ** 2) return true;
        const index = this.world.index(x, h, z);
        const id = edits?.get(index) ?? landmarks?.get(index);
        return id === undefined ? h <= floor || h >= roof : D.blocks[id].solid;
      };
      if (blocked(y) || blocked(y + 1)) return '#201d30';
      if (!blocked(y - 1)) return '#3c5367';
      return y === 21 && roof > 21 ? color : '#c49461';
    }
    baseChunk(cx, cz) {
      const cells = D.createChunk();
      const hollow = this.id === 'hollow', vault = this.id === 'treasury';
      for (let i = 0; i < 256; i++) {
        const x = cx * 16 + i % 16, z = cz * 16 + (i >> 4);
        const put = (y, id) => { cells[i + 256 * y] = id; };
        const { roof, surface } = this.column(x, z);
        const r = Math.hypot(x, z);
        put(0, B.bedrock);
        if (hollow) {
          // Luminous strata follow the folds of the cave wall. The seams
          // are ordinary building stone, distinct from the timed geodes.
          const vein = 25 + Math.round(2 * Math.sin(x / 7) + 2 * Math.cos(z / 6));
          const glow = this.noise(x / 5, z / 5, this.seed + 71);
          for (let y = 1; y < D.C.height - 1; y++) {
            if (r >= D.descent.bedrockRadius) put(y, B.bedrock);
            else if (y === floor) put(y, B.hollowFloor);
            else if (y < floor || y >= roof)
              put(y, (y === vein && glow > .35 || y === roof && roof > 21 && glow > .74) ? B.opalineBasalt : B.hollowRock);
          }
          put(D.C.height - 1, B.bedrock);
        } else {
          for (let y = 1; y < floor; y++) put(y, B.voidRock);
          put(floor, surface);
          // The walls are continuous so neither imps nor players can escape.
          if (r >= (vault ? 21 : D.descent.court.radius)) {
            const bay = Math.cos(Math.atan2(x, z) * 20);
            const height = 28 + Math.floor(5 * (1 + bay));
            for (let y = 21; y <= height; y++)
              put(y, y === height || y === 24 ? B.voidTile : bay > .84 ? B.voidStem : B.organStone);
          }
        }
      }
      return cells;
    }
  }
  return DescentTerrain;
});
