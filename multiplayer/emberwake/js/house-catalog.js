/* Saltbox houses. The order of the rows below is part of the checkpoint format. */
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory();
  else root.EWHouseCatalog = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  // Wall arms point east, south, west and north in successive clockwise bits.
  // Both the wall and its return meet the neighbouring part at the cell centreline.
  const lime = '#efd5a4', beam = '#714334', slate = '#457083';
  const wall = { shape: 'thinWall', arms: 5 };
  const roof = { grain: 'fishScale', roof: true };
  const parts = [
    ['parquet', 'Honey oak parquet', '#cf9459', { grain: 'parquet' }, 8, { plank: 6, resin: 1 }],
    ['limeWall', 'Limewash wall', lime, { ...wall, grain: 'limewash' }, 8, { plank: 3, clay: 2 }],
    ['cedarWall', 'Cedar clapboard wall', '#be6d46', { ...wall, grain: 'clapboard' }, 8, { plank: 5 }],
    ['brickWall', 'Terracotta wall', '#c48160', { ...wall, grain: 'mortar' }, 8, { plank: 2, brick: 3 }],
    ['wallCorner', 'Limewash corner', lime, { shape: 'wallCorner', grain: 'limewash', arms: 3 }, 4, { plank: 3, clay: 1 }],
    ['wallTee', 'Limewash T junction', lime, { shape: 'wallTee', grain: 'limewash', arms: 7 }, 4, { plank: 4, clay: 2 }],
    ['wallCross', 'Limewash cross junction', lime, { shape: 'wallCross', grain: 'limewash', arms: 15 }, 4, { plank: 4, clay: 3 }],
    ['bayWindow', 'Copper lattice window', beam, { shape: 'bayWindow', grain: 'oak', arms: 5 }, 4, { plank: 3, glass: 2, copper: 1 }],
    ['doorJamb', 'Doorway · lower posts', beam, { shape: 'doorJamb', grain: 'oak', arms: 5 }, 1, { plank: 2, stone: 1 }],
    ['doorArch', 'Doorway · upper arch', beam, { shape: 'doorArch', grain: 'oak', arms: 5 }, 1, { plank: 3 }],
    ['oakPost', 'Carved oak post', beam, { shape: 'oakPost', grain: 'oak' }, 4, { log: 2, plank: 1 }],
    ['oakBeam', 'Exposed oak beam', beam, { shape: 'oakBeam', grain: 'oak' }, 4, { log: 2, plank: 1 }],
    ['slateRoof', 'Slate roof slope', slate, { ...roof, shape: 'roofSlope' }, 8, { plank: 3, stone: 4 }],
    ['slateRidge', 'Slate roof ridge', slate, { ...roof, shape: 'roofRidge' }, 4, { plank: 2, stone: 2, clay: 1 }],
    ['gableRoof', 'Plastered gable slope', slate, { ...roof, shape: 'gableSlope' }, 4, { plank: 3, stone: 2, clay: 2 }],
    ['gableRidge', 'Plastered gable peak', slate, { ...roof, shape: 'gableRidge' }, 2, { plank: 2, stone: 2, clay: 1 }],
    ['slateHip', 'Slate roof corner', slate, { ...roof, shape: 'roofHip' }, 4, { plank: 3, stone: 3 }],
    ['slateEave', 'Slate overhang', slate, { ...roof, shape: 'roofEave' }, 8, { plank: 3, stone: 2 }],
    ['chimney', 'Brick chimney', '#b66849', { shape: 'chimney', grain: 'mortar' }, 4, { brick: 3, stone: 1 }],
    ['chimneyPot', 'Chimney crown', '#d78e5c', { shape: 'chimneyPot', grain: 'mortar' }, 2, { brick: 2, clay: 1 }]
  ];
  return {
    firstBlock: 280,
    blocks: [
      ...parts.map(row => row.slice(0, 4)),
      ['cometHearth', 'Comet hearth', '#64efe1', {
        shape: 'cometHearth', grain: 'starfire', category: 'light', quality: 60, lightColor: '#70eee4'
      }]
    ],
    items: [],
    recipes: parts.map(([id, , , , count, cost]) => [id, count, cost, 'bench', null, 'Houses'])
  };
});
