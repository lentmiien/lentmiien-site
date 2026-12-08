/* Append after the shared harbor pennant and salvager's coffer. These IDs live in server saves. */
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory();
  else root.EWReachCatalog = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const furniture = [
    ['rangeStove', 'Enamel range cooker', '#468880', 'work', 4, 'range'],
    ['basinSink', 'Porcelain kitchen sink', '#e6e1cd', 'water', 4, 'sink'],
    ['prepCounter', 'Butcher-block counter', '#ad8965', 'work', 2, 'counter'],
    ['plateHutch', 'Plate dresser', '#ae7655', 'art', 4, 'hutch'],
    ['standingMirror', 'Dressing mirror', '#a0d4ca', 'art', 3, 'mirror'],
    ['firesideRocker', 'Fireside rocking chair', '#b98b64', 'rest', 5, 'rocker'],
    ['readingLamp', 'Pleated reading lamp', '#e8b363', 'light', 3, 'floorLamp'],
    ['shutterWindow', 'Louvered window', '#679a95', 'textile', 3, 'shutters'],
    ['nightstand', 'Bedside drawer', '#a67757', 'rest', 3, 'nightstand'],
    ['entryHooks', 'Hall coat rack', '#bf9676', 'social', 3, 'hooks'],
    ['starCabinet', 'Expedition chart case', '#566780', 'knowledge', 8, 'chartCase']
  ];
  return {
    firstBlock: 154,
    blocks: [
      ['reachGate', 'Crossing keystone', '#edb677', { grain: 'liveGate', tier: 99 }],
      ['dormantGate', 'Silent keystone', '#858da0', { grain: 'sealedGate', tier: 99 }],
      ['wayCoffer', 'Wayfarer’s cache', '#97734e', { shape: 'coffer', grain: 'coffer', tier: 99 }],
      ['waystone', 'Carved waystone', '#9c9392', { grain: 'incision', tier: 1 }],
      ['wardBrick', 'Watch-house brick', '#786f80', { grain: 'bedded', tier: 1 }],
      ['lichenTurf', 'Lantern lichen turf', '#99b874', { grain: 'sod' }],
      ['hearthShale', 'Hearth shale', '#926d67', { grain: 'bedded', tier: 1 }],
      ['ochreLoam', 'Cinder ochre', '#c68853', { grain: 'sod' }],
      ['opalSeam', 'Sun opal pocket', '#b9a17d', { grain: 'opal', tier: 2, drop: 'sunOpal' }],
      ['cobaltSeam', 'Blue salt seam', '#838aa1', { grain: 'salt', tier: 1, drop: 'blueSalt' }],
      ['redwood', 'Ember redwood', '#a96752', { grain: 'pipes' }],
      ['waxleaf', 'Waxleaf canopy', '#547d6c', { grain: 'sod' }],
      ['echoPortal', 'Echo portal', '#bcade9', { shape: 'portal', grain: 'echo' }],
      ['redwoodBoards', 'Redwood boards', '#bd8269', { grain: 'planks' }],
      ['opalMosaic', 'Opaline mosaic', '#ddb678', { grain: 'opalTile' }],
      ['wardStairs', 'Watch-house steps', '#786f80', { shape: 'stair', grain: 'bedded' }],
      ['fumarole', 'Fumarole crust', '#b15d46', { grain: 'ember', tier: 1, drop: 'hearthShale' }],
      ...furniture.map(([id, name, color, category, quality, shape]) => [
        id, name, color, { category, quality, shape, hardness: .35 }
      ])
    ],
    items: [
      ['tideSeal', 'Tide seal', '#68c3cd'],
      ['starSeal', 'Star seal', '#dfb365'],
      ['rootSeal', 'Root seal', '#8ab478'],
      ['reachKey', 'Restoration keystone', '#c5aa87'],
      ['blueSalt', 'Blue salt', '#98c0e8'],
      ['sunOpal', 'Sun opal', '#ffb776'],
      ['starChart', 'Star chart fragment', '#a1bad5'],
      ['wardenHorn', 'Warden horn', '#e1c49b'],
      ['wardPike', 'Opal-tipped pike', '#fbb37a', { weapon: 7 }],
      ['reedBow', 'Waxwood longbow', '#be9166', { weapon: 5, range: 22, swing: 1.1 }],
      ['sunspike', 'Sunspike halberd', '#f4cd77', { weapon: 13, range: 4.3, swing: .85 }],
      ['gloamArbalest', 'Gloam arbalest', '#ad9cdd', { weapon: 10, range: 26, swing: 1.4 }],
      ['rivetedJack', 'Riveted jack', '#bd805f', { armor: 20 }],
      ['meridianCuirass', 'Meridian cuirass', '#f0c56c', { armor: 32 }],
      ['gloamHauberk', 'Gloam hauberk', '#9687bc', { armor: 36 }],
      ['saltBroth', 'Blue salt chowder', '#e7b778', { food: 70, buff: 200 }],
      ['waybread', 'Expedition waybread', '#cd9157', { food: 85, buff: 320 }]
    ],
    recipes: [
      ['reachKey', 1, { tideSeal: 1, starSeal: 1, rootSeal: 1, copper: 2 }, 'bench', null, 'Voyaging'],
      ['echoPortal', 1, { blueSalt: 2, sunOpal: 1, hearthShale: 4 }, 'bench', null, 'Voyaging'],
      ['redwoodBoards', 4, { redwood: 1 }],
      ['wardBrick', 4, { hearthShale: 2, ochreLoam: 1 }, 'kiln'],
      ['wardStairs', 4, { wardBrick: 3 }, 'bench'],
      ['opalMosaic', 6, { blueSalt: 1, sunOpal: 1, clay: 3 }, 'kiln'],
      ['wardPike', 1, { redwood: 2, wardenHorn: 1, sunOpal: 2, rope: 1 }, 'bench', null, 'Equipment'],
      ['reedBow', 1, { redwood: 3, rope: 2, blueSalt: 1 }, 'bench', null, 'Equipment'],
      ['sunspike', 1, { lumenShard: 4, iron: 2, redwood: 2 }, 'bench', null, 'Equipment'],
      ['gloamArbalest', 1, { umberShard: 4, iron: 2, redwoodBoards: 2, rope: 2 }, 'bench', null, 'Equipment'],
      ['rivetedJack', 1, { copper: 4, cloth: 2, rope: 1 }, 'bench', null, 'Equipment'],
      ['meridianCuirass', 1, { lumenShard: 5, iron: 3, cloth: 2 }, 'bench', null, 'Equipment'],
      ['gloamHauberk', 1, { umberShard: 5, iron: 4, cloth: 2 }, 'bench', null, 'Equipment'],
      ['rangeStove', 1, { brick: 4, copper: 2, stone: 2 }, 'bench', null, 'Household'],
      ['basinSink', 1, { clay: 3, plank: 2, copper: 1 }, 'kiln', null, 'Household'],
      ['prepCounter', 1, { plank: 4, stone: 1 }, 'bench', null, 'Household'],
      ['plateHutch', 1, { plank: 4, clay: 2, resin: 1 }, 'bench', null, 'Household'],
      ['standingMirror', 1, { glass: 2, copper: 1, plank: 1 }, 'bench', null, 'Household'],
      ['firesideRocker', 1, { plank: 3, cloth: 1, rope: 1 }, 'bench', null, 'Household'],
      ['readingLamp', 1, { cloth: 1, copper: 1, torch: 1 }, 'bench', null, 'Household'],
      ['shutterWindow', 1, { plank: 2, glass: 1 }, 'bench', null, 'Household'],
      ['nightstand', 1, { plank: 2, resin: 1 }, 'bench', null, 'Household'],
      ['entryHooks', 1, { plank: 1, copper: 1 }, 'bench', null, 'Household'],
      ['starCabinet', 1, { starChart: 1, redwoodBoards: 3, glass: 1 }, 'bench', null, 'Household'],
      ['saltBroth', 2, { blueSalt: 1, fish: 1, carrot: 1 }, 'rangeStove'],
      ['waybread', 3, { blueSalt: 1, grain: 2, berry: 2 }, 'rangeStove']
    ]
  };
});
