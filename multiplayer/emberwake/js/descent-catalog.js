(function (root, factory) {
  if (typeof module === 'object') module.exports = factory();
  else root.EWDescent = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  // Each underground map has its own stone pool. Sizes are longest dimensions in mm.
  const stones = {
    emberOpal: ['Ember opal', '#ff854d', 9, 76],
    ghostJade: ['Ghost jade', '#55ebc4', 20, 136],
    starSpinel: ['Star spinel', '#f97fa6', 5, 48],
    deepIolite: ['Deep iolite', '#8a94ff', 12, 93]
  };
  const pools = { hollow: Object.keys(stones) };
  const seams = [[-5, 118], [-72, 90], [78, 80], [-135, 16], [5, 8], [137, -9],
    [-69, -51], [62, -67], [3, -129], [-124, -95], [122, -102]];
  const fixed = { tier: 99, generatedOnly: true };
  return {
    firstBlock: 647, maps: ['ruin', 'treasury', ...Object.keys(pools)],
    stones, pools, seams, bedrockRadius: 198, refill: 45, reward: { crystal: 3, pearl: 2 },
    wave: 30, limit: 10, exposure: 25, track: 18, court: { x: 0, z: 0, radius: 46 },
    assay: { x: 3, y: 21, z: 145 },
    blocks: [
      ['hollowRock', 'Ribbon basalt', '#413952', { grain: 'bedded', tier: 1, hardness: 1.2 }],
      ['hollowFloor', 'Jade scree', '#497573', { grain: 'sod' }],
      ['hollowSeam', 'Prismatic geode', '#633979', { ...fixed, grain: 'inclusion', mineral: '#ffdd79', hardness: 4 }],
      ['assayDesk', 'Assay counter', '#ffa43c', { ...fixed, grain: 'motif', rows: ['...G...', '..GTG..', '.GTTTG.', 'GTTTTTG', '.GTTTG.', '..GTG..', '...G...'], inlay: '#472755' }],
      ['hollowPortal', 'Hollow portal', '#7be6c7', { shape: 'portal', grain: 'sealPad', rows: ['...G...', '..G.G..', '.G...G.', 'G..G..G', '.G...G.', '..G.G..', '...G...'], inlay: '#244352' }],
      ['gemheartLamp', 'Gemheart lamp', '#79ffe5', { shape: 'beaconLamp', lightColor: '#79ffe5', grain: 'flare', category: 'light', quality: 36 }],
      ['opalineBasalt', 'Opaline basalt', '#364d69', { grain: 'foxFire', tier: 1, hardness: 1.2 }]
    ],
    items: [
      ['underworldKey', 'Key to the Underworld', '#ffab49'],
      ...Object.entries(stones).map(([id, [name, color]]) => [id, name, color])
    ],
    recipes: [
      ['hollowPortal', 1, { hollowRock: 8, ghostJade: 1, deepIolite: 1 }, 'glassKiln', null, 'Voyaging'],
      ['gemheartLamp', 4, { emberOpal: 1, starSpinel: 1, glass: 2 }, 'artisans']
    ]
  };
});
