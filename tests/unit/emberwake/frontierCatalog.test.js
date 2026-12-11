const D = require('../../../multiplayer/emberwake/js/data');
const R = require('../../../multiplayer/emberwake/js/realm-content');
const M = require('../../../multiplayer/emberwake/js/mesher');
const catalog = require('../../../multiplayer/emberwake/js/frontier-catalog');

const frontierKeys = new Set([...catalog.blocks, ...catalog.items].map(([id]) => id));
const olderSupplies = Object.keys(D.items).filter(id => !frontierKeys.has(id));

function craftableFrom(sources) {
  const reachable = new Set(sources);
  let size;
  do {
    size = reachable.size;
    for (const [id, , cost, station] of catalog.recipes) {
      if (reachable.has(station) && Object.keys(cost).every(key => reachable.has(key))) reachable.add(id);
    }
  } while (size < reachable.size);
  return reachable;
}

test.each([
  ['glass', 'brineSeam', 'chronoSand', 'nacrePlate', 'saltglassGlaive', 'nacreMail', 'glassHeart', 'chronometer'],
  ['loom', 'fulguriteSeam', 'stormFilament', 'stormCord', 'stormNeedle', 'stormweaveCoat', 'stormHeart', 'stormHarp']
])('%s can equip and unlock its guardian with its own supplies before earning its trophy',
  (realm, ore, activityReward, alloy, weapon, armor, heart, trophy) => {
    const frontier = R.frontiers[realm];
    const natural = R.regionsFor(realm).map(r => r.surface);
    const prizes = [...R.caches[frontier.origin], ...R.caches[realm]].flatMap(c => Object.keys(c.loot));
    const local = [...olderSupplies, ...natural, ...prizes, D.items[ore].drop];
    expect(D.items[ore].tier).toBeLessThanOrEqual(D.items.ironPick.tool);
    const beforeSounding = craftableFrom(local);
    expect(beforeSounding.has('soundingMallet')).toBe(true);
    expect(beforeSounding.has(frontier.key)).toBe(true);
    expect(beforeSounding.has(weapon)).toBe(false);

    const ready = craftableFrom([...local, activityReward]);
    for (const key of [alloy, weapon, armor, frontier.writ, R.portalKeys[realm]]) expect(ready.has(key)).toBe(true);
    expect(D.items[weapon].breach).toBe(realm);
    expect(D.items[armor].armor).toBeGreaterThan(D.items.gloamHauberk.armor);
    expect(ready.has(trophy)).toBe(false);
    const guardian = R.regionsFor(realm).find(region => region.species.guardian);
    expect(guardian.species.loot[heart]).toBe(1);
    expect(craftableFrom([...ready, heart]).has(trophy)).toBe(true);
  });

test('frontier tiles retain the earlier block IDs and model the new workshops and chests within one voxel', () => {
  expect(D.ids.gloamOrgan).toBe(catalog.firstBlock - 1);
  expect(D.ids.saltCrust).toBe(catalog.firstBlock);
  expect(D.items.chest.storage).toBe(4000);
  expect(D.items.vaultChest.storage).toBe(20000);
  for (const key of ['glassKiln', 'brineLamp', 'chronometer', 'stormFrame', 'stormHarp', 'windScreen', 'vaultChest']) {
    const parts = M.shapes[D.items[key].shape];
    expect(parts.length).toBeGreaterThan(2);
    for (const [x,y,z,X,Y,Z,material] of parts) {
      expect(x >= 0 && x < X && X <= 1 && y >= 0 && y < Y && Y <= 1 && z >= 0 && z < Z && Z <= 1).toBe(true);
      if (material) expect(D.ids[material]).toBeGreaterThan(0);
    }
  }
});
