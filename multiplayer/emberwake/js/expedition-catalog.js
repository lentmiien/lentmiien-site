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
      ['hollowLantern', 'Hollow bell lantern', '#878bb4', { shape: 'sailLamp', category: 'light', quality: 7 }],
      ['heliodorSeam', 'Heliodor rosette', '#ba7c48', { grain: 'rosette', tier: 3, hardness: 2, drop: 'heliodor' }],
      ['vesperSeam', 'Vesperite seam', '#526979', { grain: 'vesper', tier: 3, hardness: 2, drop: 'vesperite' }],
      ['flareCrust', 'Glassfire crust', '#b56643', { grain: 'ember', tier: 2, drop: 'sunstone' }],
      ['gasCrust', 'Vesper gas crust', '#698a83', { grain: 'vesper', tier: 2, drop: 'violetTuff' }],
      ['solarCloisonne', 'Sunfire cloisonné', '#a35c3b', { grain: 'rosette' }],
      ['moonEnamel', 'Midnight enamel', '#394959', { grain: 'vesper' }],
      ['auroralLamp', 'Surveyor’s sunlamp', '#eabf7c', { shape: 'starCage', category: 'light', quality: 6, lightColor: '#ffd38a' }],
      ['choirLamp', 'Choir lantern', '#8db8bf', { shape: 'sailLamp', category: 'light', quality: 6, lightColor: '#aac8ff' }],
      ['strandAstrolabe', 'Parallax astrolabe', '#e5b974', { shape: 'armillary', category: 'knowledge', quality: 10 }],
      ['gloamOrgan', 'Archive pipe organ', '#7f8199', { shape: 'archiveOrgan', category: 'music', quality: 10 }]
    ],
    items: [
      ['dawnLens', 'Dawn lens', '#f2bf66'],
      ['gloamLens', 'Gloam lens', '#aaa4de'],
      ['meridianPin', 'Meridian pin', '#89bead'],
      ['expeditionKey', 'Equinox expedition key', '#e5b868'],
      ['lumenShard', 'Lumen shard', '#f7c96c'],
      ['umberShard', 'Umbral shard', '#a990d3'],
      ['sunAntler', 'Meridian antler', '#efc57f'],
      ['bellClapper', 'Hollow bell clapper', '#afa3c9'],
      ['heliodor', 'Rough heliodor', '#f3c16c'],
      ['vesperite', 'Vesperite', '#9cbfd0'],
      ['sunFoil', 'Sunfire foil', '#e4a569'],
      ['hushSteel', 'Resonant steel', '#7ca8b6'],
      ['facetLoupe', 'Facet loupe', '#e9bf7f'],
      ['echoFork', 'Echo fork', '#97accc']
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
      ['hollowLantern', 1, { bellClapper: 1, glass: 2, torch: 1 }, 'bench'],
      ['sunFoil', 2, { heliodor: 3, copper: 1 }, 'forge'],
      ['hushSteel', 2, { vesperite: 3, iron: 1 }, 'forge'],
      ['facetLoupe', 1, { sunFoil: 2, glass: 2, lumenShard: 2 }, 'bench', null, 'Equipment'],
      ['echoFork', 1, { hushSteel: 2, umberShard: 2, redwoodBoards: 1 }, 'bench', null, 'Equipment'],
      ['solarCloisonne', 8, { sunFoil: 1, chalkPearl: 4 }, 'kiln'],
      ['moonEnamel', 8, { hushSteel: 1, violetTuff: 4 }, 'kiln'],
      ['auroralLamp', 1, { sunFoil: 2, glass: 2, torch: 1 }, 'bench'],
      ['choirLamp', 1, { hushSteel: 2, glass: 2, torch: 1 }, 'bench'],
      ['strandAstrolabe', 1, { sunFoil: 8, solarCloisonne: 4, glass: 6, lumenShard: 6 }, 'artisans'],
      ['gloamOrgan', 1, { hushSteel: 8, moonEnamel: 4, redwoodBoards: 6, umberShard: 6 }, 'artisans']
    ]
  };
});
