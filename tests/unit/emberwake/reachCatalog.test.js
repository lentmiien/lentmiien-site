const fs = require('node:fs');
const path = require('node:path');
const D = require('../../../multiplayer/emberwake/js/data');
const M = require('../../../multiplayer/emberwake/js/mesher');
const { Game } = require('../../../multiplayer/emberwake/js/game');
const catalog = require('../../../multiplayer/emberwake/js/reach-catalog');
const art = path.join(__dirname, '../../../multiplayer/emberwake/assets');

test('the expedition appends IDs and every recipe, station and harvested item resolves', () => {
  expect(D.ids.baseMarker).toBe(152);
  expect(D.ids.tideCoffer).toBe(153);
  expect(D.ids.reachGate).toBe(catalog.firstBlock);
  expect(D.blocks.length).toBeLessThanOrEqual(256);
  expect(new Set(D.recipes.map(r => r.id)).size).toBe(D.recipes.length);
  for (const block of D.blocks.filter(b => b.id)) {
    expect(D.items[block.drop || block.key]).toBeDefined();
    expect(D.items[block.key].block).toBe(block.id);
  }
  // Start from the original playable economy and only the new geology, enemies and personal caches.
  const reachable = new Set(Object.keys(D.items).filter(id => !catalog.items.some(([k]) => k === id) &&
    !catalog.blocks.some(([k]) => k === id)));
  for (const id of ['hearthShale', 'ochreLoam', 'redwood', 'sunOpal', 'blueSalt', 'wardenHorn', 'starChart', 'tideSeal', 'starSeal', 'rootSeal']) reachable.add(id);
  let count;
  do {
    count = reachable.size;
    for (const [out, n, cost, station] of catalog.recipes) {
      expect(Number.isInteger(n) && n > 0).toBe(true);
      if ((!station || reachable.has(station)) && Object.entries(cost).every(([k, v]) =>
        reachable.has(k) && Number.isInteger(v) && v > 0)) reachable.add(out);
    }
  } while (count !== reachable.size);
  expect(catalog.recipes.map(([out]) => out).filter(id => !reachable.has(id))).toEqual([]);
});

test('the range cooks travel provisions in actual batches and missing seals cannot be consumed by crafting', () => {
  const g = new Game();
  const p = g.state.player, key = [Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)].join(',');
  Object.assign(g.state.inventory, { blueSalt: 2, grain: 4, berry: 4 });
  expect(g.craft('waybread', 2)).toBe(false);
  g.state.placed[key] = D.ids.rangeStove;
  g.nearbyStations = null;
  expect(g.craft('waybread', 2)).toBe(true);
  expect(g.state.inventory.waybread).toBe(6);
  expect(g.state.inventory.blueSalt).toBeUndefined();
  g.state.player.food = 10;
  expect(g.eat('waybread')).toBe(true);
  expect(g.state.player.food).toBe(95);
  expect(g.state.buff).toBe(320);

  g.state.placed[key] = D.ids.bench;
  g.nearbyStations = null;
  Object.assign(g.state.inventory, { tideSeal: 1, starSeal: 1, copper: 2 });
  const before = { ...g.state.inventory };
  expect(g.craft('reachKey')).toBe(false);
  expect(g.state.inventory).toEqual(before);
  g.state.inventory.rootSeal = 1;
  expect(g.craft('reachKey')).toBe(true);
  expect(g.state.inventory.reachKey).toBe(1);
  expect(g.state.inventory.tideSeal).toBeUndefined();
});

test('rotated chair collision bounds and rendered chair vertices share four distinct poses', () => {
  const blocks = new Uint8Array(16 * 16 * D.C.height);
  const empty = new Uint8Array(blocks.length);
  const world = { seed: 1, chunks: new Map([['0,0', blocks]]), generate: () => empty, column: () => ({}) };
  const chair = D.blocks[D.ids.chair];
  blocks[256 + 2 * 16 + 1] = chair.id;
  const snapshots = [];
  for (let turns = 0; turns < 4; turns++) {
    world.turnsAt = (x,y,z) => x === 1 && y === 1 && z === 2 ? turns : 0;
    const boxes = M.boxesFor(chair, turns);
    const mesh = M.mesh(world, 0, 0);
    expect(mesh.positions.length).toBe(boxes.length * 6 * 4 * 3);
    for (const [i, box] of boxes.entries()) {
      const vertices = mesh.positions.slice(i * 72, (i + 1) * 72);
      for (let axis = 0; axis < 3; axis++) {
        const offset = [1, 1, 2][axis];
        const values = vertices.filter((v, j) => j % 3 === axis);
        expect(Math.min(...values) - offset).toBeCloseTo(box[axis]);
        expect(Math.max(...values) - offset).toBeCloseTo(box[axis + 3]);
      }
    }
    snapshots.push(boxes.map(b => b.map(n => n.toFixed(2))).join('|'));
  }
  expect(new Set(snapshots).size).toBe(4);
  expect(M.boxesFor(chair, 4)).toEqual(M.boxesFor(chair, 0));
  expect(M.boxesFor(D.ids.sand, 1)).toEqual([[0, 0, 0, 1, 1, 1]]);
});

test('every household piece has a modeled silhouette, craft, icon and valid material tiles', () => {
  const household = D.recipes.filter(r => r.category === 'Household');
  expect(household).toHaveLength(11);
  for (const r of household) {
    const item = D.items[r.out], parts = M.shapes[item.shape];
    expect(parts.length).toBeGreaterThan(1);
    for (const b of parts) {
      for (let n = 0; n < 3; n++) {
        expect(b[n]).toBeGreaterThanOrEqual(0);
        expect(b[n]).toBeLessThan(b[n + 3]);
        expect(b[n + 3]).toBeLessThanOrEqual(1);
      }
      if (b[6]) expect(D.ids[b[6]]).toBeDefined();
    }
    const svg = fs.readFileSync(path.join(art, 'icons', item.key + '.svg'), 'utf8');
    expect(svg).toContain('<polygon');
  }
  const png = fs.readFileSync(path.join(art, 'atlas.png'));
  expect(png.readUInt32BE(16)).toBe(D.atlas.width);
  expect(png.readUInt32BE(20)).toBe(D.atlas.height);
  for (const item of Object.values(D.items)) {
    expect(fs.existsSync(path.join(art, 'icons', item.key + '.svg'))).toBe(true);
  }
});
