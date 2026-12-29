const fs = require('node:fs');
const path = require('node:path');
const D = require('../../../multiplayer/emberwake/js/data');
const R = require('../../../multiplayer/emberwake/js/realm-content');
const { shapes } = require('../../../multiplayer/emberwake/js/mesher');
const { Game } = require('../../../multiplayer/emberwake/js/game');
const catalog = require('../../../multiplayer/emberwake/js/highwater-catalog');
const { legendArt } = require('../../../multiplayer/emberwake/scripts/legend-art.cjs');
const { carry } = require('../../../services/emberwake/state');

const keys = new Set([...catalog.blocks, ...catalog.items].map(([id]) => id));
const previous = Object.keys(D.items).filter(id => !keys.has(id));

test('the last byte-sized tiles preserve the Caravan vault and protect generated floor mechanics', () => {
  expect(D.ids.vaultChest).toBe(239);
  expect(D.ids.tuningBud).toBe(240);
  expect(D.ids.orchidLamp).toBe(255);
  for (const [id] of catalog.blocks) {
    const block = D.blocks[D.ids[id]];
    expect(block.key).toBe(id);
    const fixed = ['springPetal', 'veilCap', 'reliquary', 'tuningBud', 'dewWell'].includes(id);
    expect(carry(id)).toBe(!fixed);
    if (fixed) expect(block).toMatchObject({ generatedOnly: true, solid: true, tier: 99 });
    if (!block.shape) continue;
    for (const [x, y, z, X, Y, Z, tile] of shapes[block.shape]) {
      expect(x >= 0 && x < X && X <= 1 && y >= 0 && y < Y && Y <= 1 && z >= 0 && z < Z && Z <= 1).toBe(true);
      if (tile) expect(D.ids[tile]).toBeGreaterThan(0);
    }
  }
});

test.each([
  ['bloom', 'nectarOre', 'petalFin', 'nectarBow', 'petalCoat', 'ashFan'],
  ['deep', 'opalOre', 'reefSkate', 'opalLance', 'abyssPlate', 'tideHarp']
])('%s gear and travel can be made before its guardian, then the heart unlocks the trophy',
  (realm, ore, fish, weapon, armor, trophy) => {
    const supplies = new Set(previous);
    expect(D.provisions.catchFish(realm, 3, .99)).toBe(fish);
    expect(D.items[ore].tier).toBeLessThanOrEqual(D.items.ironPick.tool);
    const guardian = R.regionsFor(realm).find(r => r.species.guardian);
    const discover = () => {
      for (const [id, , cost, station] of catalog.recipes) {
        if (supplies.has(station) && Object.keys(cost).every(key => supplies.has(key))) supplies.add(id);
      }
    };
    discover();
    expect(supplies.has(R.highwater[realm].key)).toBe(true);
    expect(supplies.has(weapon)).toBe(false);
    for (const region of R.regionsFor(realm)) supplies.add(region.surface);
    supplies.add(D.items[ore].drop);
    supplies.add(fish);
    discover();
    for (const id of [weapon, armor, R.portalKeys[realm]]) expect(supplies.has(id)).toBe(true);
    expect(D.items[weapon].breach).toBe(realm);
    expect(D.items[armor].armor).toBeGreaterThan(D.items.stormweaveCoat.armor);
    expect(supplies.has(trophy)).toBe(false);
    for (const id of Object.keys(guardian.species.loot)) supplies.add(id);
    discover();
    expect(supplies.has(trophy)).toBe(true);
  });

test('all Highwater recipes resolve at their stations and use every chart’s limited dew for trinkets', () => {
  const g = new Game();
  const { player, quest } = g.state;
  const k = [player.x, player.y, player.z].map(Math.floor).join(',');
  quest.restored = true;
  quest.echoes = ['glass', 'loom'];
  const used = new Set();
  const effects = new Set();
  for (const [id, count, cost, station] of catalog.recipes) {
    g.state.inventory = { ...cost };
    g.state.placed = {};
    g.nearbyStations = null;
    expect(g.craft(id)).toBe(false);
    expect(g.state.inventory).toEqual(cost);
    g.state.placed[k] = D.ids[station];
    g.nearbyStations = null;
    expect(g.craft(id)).toBe(true);
    expect(g.state.inventory).toEqual({ [id]: count });
    if (!D.items[id].accessory) continue;
    effects.add(D.items[id].accessory);
    const dew = Object.keys(cost).filter(item => item.endsWith('Dew'));
    expect(dew.length).toBeGreaterThan(0);
    for (const item of dew) used.add(item);
    if (['attack', 'defense'].includes(D.items[id].accessory)) {
      expect(Math.max(...dew.map(item => cost[item]))).toBeGreaterThanOrEqual(3);
    }
  }
  expect(effects).toEqual(new Set(['warmth', 'jump', 'recovery', 'attack', 'defense', 'feather']));
  expect(used).toEqual(new Set(Object.keys(R.names).filter(id => !['ruin', 'treasury', 'hollow'].includes(id) && !R.solstice[id] && !R.afterglow[id] && !R.understory[id] && !R.circuit.includes(id)).map(realm => realm + 'Dew')));
});

test('all five Treasury legends are carryable and have distinct shipped art', () => {
  expect(D.legends).toHaveLength(5);
  expect(D.legends[0]).toBe('firstLight');
  const drawings = new Set();
  for (const id of D.legends) {
    expect(carry(id)).toBe(true);
    expect(D.recipes.some(recipe => recipe.out === id)).toBe(false);
    expect(R.boundRelics).toContain(id);
    const item = D.items[id];
    expect(item.lore).toBeTruthy();
    if (item.weapon && id !== 'firstLight') expect(item.weapon).toBeGreaterThan(D.items.firstLight.weapon);
    const icon = fs.readFileSync(path.join(__dirname, '../../../multiplayer/emberwake/assets/icons', id + '.svg'), 'utf8');
    expect(icon).toContain(legendArt(id));
    drawings.add(legendArt(id));
  }
  expect(drawings.size).toBe(5);
});
