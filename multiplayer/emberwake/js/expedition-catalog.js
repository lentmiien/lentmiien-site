/* Append after the Reach furnishings. Voxel IDs are part of the shared checkpoint. */
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory();
  else root.EWExpeditionCatalog = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  return {
    firstBlock: 182,
    blocks: [
      ['sunstone', 'Sunstone', '#d9ac60', { grain: 'mica', tier: 1 }],
      ['chalkPearl', 'Mother-of-pearl chalk', '#eee4c7', { grain: 'spar', tier: 1 }],
      ['aureoleTurf', 'Halo grass', '#b7b875', { grain: 'sod' }],
      ['lumenSeam', 'Lumen crystal', '#d8ad60', { grain: 'sunburst', tier: 2, drop: 'lumenShard' }],
      ['prismBrick', 'Sunstone ashlar', '#cfac7b', { grain: 'bedded' }],
      ['sunSteps', 'Heliograph steps', '#dfbe85', { shape: 'stair', grain: 'bedded' }],
      ['sunDisk', 'Heliograph inlay', '#eace83', { grain: 'sunburst' }],
      ['lightPortal', 'Heliograph portal', '#f8cb65', { shape: 'portal', grain: 'sunPad' }],
      ['nightstone', 'Nightstone', '#47465f', { grain: 'bedded', tier: 1 }],
      ['violetTuff', 'Violet tuff', '#705d85', { grain: 'mica', tier: 1 }],
      ['duskMoss', 'Twilight moss', '#447477', { grain: 'sod' }],
      ['umberSeam', 'Umbral geode', '#5b506f', { grain: 'geode', tier: 2, drop: 'umberShard' }],
      ['eclipseBrick', 'Eclipse brick', '#61546f', { grain: 'bedded' }],
      ['gloamSteps', 'Vesper steps', '#726883', { shape: 'stair', grain: 'bedded' }],
      ['eclipseTile', 'Crescent inlay', '#7881a2', { grain: 'crescent' }],
      ['darkPortal', 'Vesper portal', '#a2a6e8', { shape: 'portal', grain: 'moonPad' }],
      ['antlerCarillon', 'Meridian antler carillon', '#e1bf79', { shape: 'carillon', category: 'art', quality: 7 }],
      ['hollowLantern', 'Hollow bell lantern', '#878bb4', { shape: 'sailLamp', category: 'light', quality: 7 }]
    ],
    items: [
      ['dawnLens', 'Dawn lens', '#f2bf66'],
      ['gloamLens', 'Gloam lens', '#aaa4de'],
      ['meridianPin', 'Meridian pin', '#89bead'],
      ['expeditionKey', 'Equinox expedition key', '#e5b868'],
      ['lumenShard', 'Lumen shard', '#f7c96c'],
      ['umberShard', 'Umbral shard', '#a990d3'],
      ['sunAntler', 'Meridian antler', '#efc57f'],
      ['bellClapper', 'Hollow bell clapper', '#afa3c9']
    ],
    recipes: [
      ['expeditionKey', 1, { dawnLens: 1, gloamLens: 1, meridianPin: 1, blueSalt: 2 }, 'bench', null, 'Voyaging'],
      ['lightPortal', 1, { lumenShard: 3, sunstone: 4, chalkPearl: 2 }, 'bench', null, 'Voyaging'],
      ['prismBrick', 4, { sunstone: 3, chalkPearl: 1 }, 'kiln'],
      ['sunSteps', 4, { prismBrick: 3 }, 'bench'],
      ['sunDisk', 4, { chalkPearl: 2, lumenShard: 1 }, 'bench'],
      ['darkPortal', 1, { umberShard: 3, nightstone: 4, duskMoss: 2 }, 'bench', null, 'Voyaging'],
      ['eclipseBrick', 4, { nightstone: 3, violetTuff: 1 }, 'kiln'],
      ['gloamSteps', 4, { eclipseBrick: 3 }, 'bench'],
      ['eclipseTile', 4, { violetTuff: 2, umberShard: 1 }, 'bench'],
      ['antlerCarillon', 1, { sunAntler: 1, copper: 2, rope: 1 }, 'bench'],
      ['hollowLantern', 1, { bellClapper: 1, glass: 2, torch: 1 }, 'bench']
    ]
  };
});
