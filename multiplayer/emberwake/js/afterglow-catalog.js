/* Afterglow starts after all 200 seasonal slots. IDs 505–529 are permanent. */
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory();
  else root.EWAfterglowCatalog = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  // The second gallery is a preview. No recipes, drops or offerings grant these.
  const legends = [
    ['lastHorizon', 'Last Horizon', '#ffa65f', {
      weapon: 166, range: 36, swing: .9, breach: 'all',
      lore: 'The archer strung First Light with a strand of sunset. The bow curled into a blazing wheel that always flies home.'
    }],
    ['nightwatch', 'The Eighth Sun', '#a7ceff', {
      armor: 86,
      lore: 'When the seven suns went out, a seamstress lined their mantle with the silver underside of night.'
    }],
    ['starCrown', 'Crown of the Falling Star', '#ff827e', {
      accessory: 'starCrown', effect: '+35% attack damage',
      lore: 'The other half of Starbreaker fell at last. A child found these burning splinters in a field of barley.'
    }],
    ['tideKnot', 'Godtide’s Knot', '#67f8dd', {
      accessory: 'tideKnot', effect: '+50% swim speed and 20% less creature damage',
      lore: 'Three oceans tied in one loop. Hold it to your ear and you can hear them arguing over the shore.'
    }],
    ['moonMoth', 'Moth of the Last Eclipse', '#fbb9f1', {
      accessory: 'moonMoth', effect: 'Triple health recovery',
      lore: 'A silk moth slipped through the hollow of the ring. It can stitch a wound closed with a single thread of moonlight.'
    }],
    ['windGreaves', 'The Roc’s Spurs', '#ffd869', {
      accessory: 'windGreaves', effect: '+2 blocks of jump height and 90% less fall damage',
      lore: 'The Roc shed a pair of golden feathers. Where they landed, the mountain goats learned to fly.'
    }],
    ['deepCompass', 'The Drowned Needle', '#ac9eff', {
      accessory: 'deepCompass', effect: '+60% mining speed and 50% slower hunger drain',
      lore: 'The Kraken swallowed a brass compass. Its needle has pointed down ever since.'
    }]
  ];

  const stone = { tier: 5, hardness: 2.4 };
  const ore = { tier: 5, hardness: 3 };
  const lamp = { shape: 'beaconLamp', category: 'light', quality: 16 };
  const trophy = { shape: 'armillary', category: 'art', quality: 32 };
  return {
    firstBlock: 505,
    legends: legends.map(([key]) => key),
    blocks: [
      ['ochreTurf', 'Ochre turf', '#c9a24d', { grain: 'sod' }],
      ['dawnChalk', 'Dawn chalk', '#f7d39c', { ...stone, grain: 'bedded' }],
      ['windstone', 'Windstone', '#698897', { ...stone, grain: 'jetstream' }],
      ['brassOre', 'Storm brass seam', '#635652', { ...ore, grain: 'stormBrass', drop: 'stormBrass' }],
      ['amberPine', 'Amber pine', '#ae6637', { grain: 'pipes', hardness: .85 }],
      ['windLeaf', 'Windswept needles', '#ce632e', { grain: 'flare', seedDrop: 'maizeSeed' }],
      ['windBrick', 'Windstone brick', '#54677f', { grain: 'bond' }],
      ['compassTile', 'Compass rose tile', '#216269', { grain: 'compassRose' }],
      ['pineBoards', 'Amber pine boards', '#dc9456', { grain: 'weave' }],
      ['spireLamp', 'Aerie signal lamp', '#ffcb4d', { ...lamp, grain: 'flare', lightColor: '#ffcb58' }],
      ['spirePortal', 'Aerie portal', '#ffc766', { shape: 'portal', grain: 'windPad' }],
      ['spireGlobe', 'Tempest Roc’s astrolabe', '#efad52', { ...trophy, grain: 'compassRose' }],

      ['reedLoam', 'Reed loam', '#498c85', { grain: 'sod' }],
      ['inkSand', 'Ink sandstone', '#9486b2', { ...stone, grain: 'rift' }],
      ['inkSlate', 'Ink slate', '#3f3c69', { ...stone, grain: 'tidepool' }],
      ['inkOre', 'Iris opal cluster', '#453262', { ...ore, grain: 'irisOpal', drop: 'irisOpal' }],
      ['indigoWood', 'Indigo willow', '#775980', { grain: 'pipes', hardness: .85 }],
      ['inkLeaf', 'Watercolour leaves', '#46bdaa', { grain: 'frond', seedDrop: 'tomatoSeed' }],
      ['inkBrick', 'Ink slate brick', '#494177', { grain: 'bond' }],
      ['nautilusTile', 'Nautilus tile', '#426581', { grain: 'nautilus' }],
      ['inkBoards', 'Willow boards', '#976991', { grain: 'weave' }],
      ['inkLamp', 'Opal signal lamp', '#7efae4', { ...lamp, grain: 'frond', lightColor: '#65edff' }],
      ['inkPortal', 'Inksea portal', '#89eada', { shape: 'portal', grain: 'inkPad' }],
      ['inkGlobe', 'Inkheart Kraken’s astrolabe', '#c69cf6', { ...trophy, grain: 'nautilus' }],

      ['skimmerMobile', 'Dragonfly mobile', '#8eeadb', {
        shape: 'skimmerMobile', category: 'art', quality: 70, grain: 'frond', lightColor: '#85e8ce'
      }]
    ],
    items: [
      ['solsticePick', 'Solstice pick', '#ffa476', { tool: 5 }],
      ['spireDew', 'Cloud dew', '#ffce75'],
      ['inkDew', 'Inkwell dew', '#ceaafa'],
      ['spireBow', 'Smoke key bow', '#f7ba53'],
      ['spireBit', 'Smoke key bit', '#ec944e'],
      ['inkBow', 'Unwritten key bow', '#c4a2ff'],
      ['inkBit', 'Unwritten key bit', '#a993ff'],
      ['spireKey', 'Smoke key', '#ffb752'],
      ['inkKey', 'Unwritten key', '#c7a6ff'],
      ['spireReed', 'Whistling reed', '#fad584'],
      ['spireVane', 'Gilded vane', '#f5a75d'],
      ['spireBell', 'Cloud bell', '#fff2b1'],
      ['inkPen', 'Glass nib', '#acdeff'],
      ['inkScroll', 'Blank scroll', '#ede2ba'],
      ['inkStamp', 'Squid stamp', '#ae7dea'],
      ['spireWrit', 'Aerie writ', '#ffc75e'],
      ['inkWrit', 'Inksea writ', '#be97ff'],
      ['stormBrass', 'Storm brass', '#ffbf4c'],
      ['irisOpal', 'Iris opal', '#f09cfa'],
      ['galeBronze', 'Gale bronze', '#e09d55'],
      ['irisGlass', 'Iris glass', '#9686f1'],
      ['spireRifle', 'Galesong rifle', '#f7ad5a', { weapon: 97, range: 30, swing: .95, breach: 'spire' }],
      ['inkBowgun', 'Squidbolt repeater', '#8de9dd', { weapon: 81, range: 24, swing: .75, breach: 'ink' }],
      ['spireMail', 'Thunderhead mail', '#cd844a', { armor: 77 }],
      ['inkCoat', 'Scribe’s scale coat', '#8375ce', { armor: 78 }],
      ['spireHeart', 'Tempest heart', '#ffb750'],
      ['inkHeart', 'Kraken heart', '#c696ff'],
      ['giltSailfin', 'Gilt sailfin', '#f2b959', { food: 28 }],
      ['inkPuffer', 'Inkwell puffer', '#9b84dc', { food: 28 }],
      ['sailfinPie', 'Golden sailfin pie', '#eca957', { food: 100, healing: 24, buff: 320 }],
      ['inkChowder', 'Violet chowder', '#b08ade', { food: 90, healing: 30, buff: 260 }],
      ...legends
    ],
    recipes: [
      ['solsticePick', 1, { rubySteel: 2, polarSilver: 2, charLog: 2, silverFir: 2 }, 'forge'],
      ['spireKey', 1, { spireBow: 1, spireBit: 1, rubySteel: 2, fireRuby: 6 }, 'forge', null, 'Voyaging'],
      ['inkKey', 1, { inkBow: 1, inkBit: 1, polarSilver: 2, starQuartz: 6 }, 'forge', null, 'Voyaging'],
      ['galeBronze', 2, { stormBrass: 3, windstone: 2, copper: 2 }, 'forge'],
      ['irisGlass', 2, { irisOpal: 3, inkSand: 2, glass: 2 }, 'forge'],
      ['spireWrit', 1, { spireReed: 1, spireVane: 1, spireBell: 1, galeBronze: 2 }, 'bench', null, 'Voyaging'],
      ['inkWrit', 1, { inkPen: 1, inkScroll: 1, inkStamp: 1, irisGlass: 2 }, 'bench', null, 'Voyaging'],

      ['windBrick', 8, { dawnChalk: 4, windstone: 3 }, 'kiln'],
      ['compassTile', 8, { dawnChalk: 4, stormBrass: 1, windLeaf: 2 }, 'kiln'],
      ['pineBoards', 6, { amberPine: 2 }, 'bench'],
      ['spireLamp', 2, { compassTile: 2, stormBrass: 2, glass: 1 }, 'artisans'],
      ['spirePortal', 1, { windBrick: 4, compassTile: 4, galeBronze: 2 }, 'glassKiln', null, 'Voyaging'],
      ['spireRifle', 1, { galeBronze: 5, amberPine: 4, rubySteel: 2 }, 'glassKiln', null, 'Equipment'],
      ['spireMail', 1, { galeBronze: 6, stormBrass: 5, cloth: 4 }, 'glassKiln', null, 'Equipment'],
      ['spireGlobe', 1, { spireHeart: 1, galeBronze: 3, compassTile: 4 }, 'artisans'],
      ['sailfinPie', 2, { giltSailfin: 1, grain: 2, sunMaize: 2 }, 'rangeStove'],

      ['inkBrick', 8, { inkSand: 4, inkSlate: 3 }, 'kiln'],
      ['nautilusTile', 8, { inkSlate: 4, irisOpal: 1, inkLeaf: 2 }, 'kiln'],
      ['inkBoards', 6, { indigoWood: 2 }, 'bench'],
      ['inkLamp', 2, { nautilusTile: 2, irisOpal: 2, glass: 1 }, 'artisans'],
      ['inkPortal', 1, { inkBrick: 4, nautilusTile: 4, irisGlass: 2 }, 'stormFrame', null, 'Voyaging'],
      ['inkBowgun', 1, { irisGlass: 5, indigoWood: 4, polarSilver: 2 }, 'stormFrame', null, 'Equipment'],
      ['inkCoat', 1, { irisGlass: 6, irisOpal: 5, cloth: 4 }, 'stormFrame', null, 'Equipment'],
      ['inkGlobe', 1, { inkHeart: 1, irisGlass: 3, nautilusTile: 4 }, 'artisans'],
      ['inkChowder', 2, { inkPuffer: 1, duskTomato: 2, tideMint: 2 }, 'rangeStove']
    ]
  };
});
