/* Highwater uses voxel IDs 240–255. Never reorder these rows. */
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory();
  else root.EWHighwaterCatalog = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  // This order also determines the walk around the mirrored gallery.
  const legends = [
    ['firstLight', 'First Light', '#ffca5c', {
      weapon: 64, range: 24, swing: .9, breach: 'all',
      lore: 'The first sunrise still bends between the tips of this bow. Draw it and every guardian remembers the morning it was born.'
    }],
    ['starBreaker', 'Starbreaker', '#ff8298', {
      weapon: 92, range: 7, swing: .8, breach: 'all',
      lore: 'The smith chipped a falling star in two. One half became this blade. The other still burns in the northern sky.'
    }],
    ['godTide', 'Godtide', '#70fff5', {
      weapon: 128, range: 32, swing: .95, breach: 'all',
      lore: 'Three oceans once fought over a single shore. A child bound their waves in a fork of coral and walked home on dry sand.'
    }],
    ['sunMantle', 'Mantle of Seven Suns', '#ffc469', {
      armor: 82,
      lore: 'One sun for each night the orchard hung in darkness. Even the coldest wind falls quiet inside its folds.'
    }],
    ['eclipseRing', 'The Last Eclipse', '#c1a2ff', {
      accessory: 'eclipse', effect: '+25% attack and double health recovery',
      lore: 'A ring without an inside. Through the hollow, its bearer sees the world as it might have been.'
    }]
  ];
  const landmark = { generatedOnly: true, tier: 99 };

  return {
    firstBlock: 240,
    legends: legends.map(([key]) => key),
    blocks: [
      ['tuningBud', 'Tuning bud', '#ffe18d', { ...landmark, shape: 'tuningBud', grain: 'sunburst' }],
      ['reliquary', 'Legendary reliquary', '#ffd987', { ...landmark, shape: 'reliquary', grain: 'gilt' }],
      ['dewWell', 'Dew well', '#77ebef', { ...landmark, shape: 'dewWell', grain: 'spring' }],
      ['springPetal', 'Spring petal', '#ed5488', { ...landmark, grain: 'leap' }],
      ['veilCap', 'Veil cap', '#4ce3cd', { ...landmark, grain: 'gills' }],
      ['bloomPortal', 'Orchard portal', '#f39794', { shape: 'portal', grain: 'blossomPad' }],
      ['deepPortal', 'Pulse portal', '#5acbd4', { shape: 'portal', grain: 'reefPad' }],
      ['orchardTurf', 'Orchard turf', '#78b866', { grain: 'clover' }],
      ['roseBark', 'Rosewood bark', '#ae5257', { grain: 'rosewood', hardness: .85 }],
      ['nectarOre', 'Nectar comb', '#e58a55', { grain: 'nectar', tier: 3, hardness: 2, drop: 'nectar' }],
      ['mycelium', 'Velvet mycelium', '#695290', { grain: 'hyphae' }],
      ['inkStone', 'Inkstone', '#214259', { grain: 'current', tier: 2, hardness: 1.1 }],
      ['opalOre', 'Night opal vein', '#3998ad', { grain: 'nightOpal', tier: 3, hardness: 2, drop: 'nightOpal' }],
      ['blossomTile', 'Cherry blossom mosaic', '#d26378', { grain: 'blossom' }],
      ['reefBrick', 'Pearly reef brick', '#28757d', { grain: 'scale' }],
      ['orchidLamp', 'Moon orchid lamp', '#ffd3b1', {
        shape: 'orchid', grain: 'sunburst', category: 'light', quality: 12, lightColor: '#ffc289'
      }]
    ],
    items: [
      ['bloomKey', 'Orchard crossing key', '#ff9c82'],
      ['deepKey', 'Reef crossing key', '#6be3eb'],
      ['wayfinder', 'Wayfinder compass', '#f7c377'],
      ['homeDew', 'Seafoam dew', '#89c6ff'],
      ['reachDew', 'Fern dew', '#93d771'],
      ['lightDew', 'Sunrise dew', '#ffd06a'],
      ['darkDew', 'Vesper dew', '#a588ed'],
      ['glassDew', 'Hourglass dew', '#ee905c'],
      ['loomDew', 'Tempest dew', '#778efa'],
      ['bloomDew', 'Cherry dew', '#ff7eae'],
      ['deepDew', 'Abyssal dew', '#45e1d1'],

      ['emberBrooch', 'Hearthfire brooch', '#f79053', { accessory: 'warmth', effect: 'Prevents cold in the snow' }],
      ['larkAnklet', 'Skylark anklet', '#8adbe3', { accessory: 'jump', effect: 'Jump about 1.5 blocks higher on land' }],
      ['downPin', 'Cloud down pin', '#c0b7ff', { accessory: 'feather', effect: '75% less fall damage' }],
      ['poppyLocket', 'Poppy locket', '#e86576', { accessory: 'recovery', effect: '+50% health recovery' }],
      ['thornBand', 'Crown of thorns', '#ff9b9f', { accessory: 'attack', effect: '+10% attack damage' }],
      ['pearlGuard', 'Black pearl signet', '#60e6d4', { accessory: 'defense', effect: '10% less creature damage' }],

      ['nectar', 'Crystal nectar', '#fcb264'],
      ['nightOpal', 'Night opal', '#7be8d7'],
      ['sunSilk', 'Spun sunsilk', '#ffca89'],
      ['lunarPearl', 'Cultured moon pearl', '#bedaff'],
      ['nectarBow', 'Honeysong bow', '#ffab78', { weapon: 48, range: 25, swing: 1.05, breach: 'bloom' }],
      ['petalCoat', 'Sunsilk haori', '#ed939b', { armor: 65 }],
      ['opalLance', 'Night opal lance', '#8cdcef', { weapon: 54, range: 6, swing: .88, breach: 'deep' }],
      ['abyssPlate', 'Abyssal plate', '#659fd6', { armor: 68 }],
      ['bloomHeart', 'Heart of the orchard', '#ff995e'],
      ['deepHeart', 'Heart of the reef', '#64dedd'],
      ['ashFan', 'Firebird fan', '#ef805d', { weapon: 56, range: 18, swing: .9, breach: 'bloom' }],
      ['tideHarp', 'Undertow harp', '#69ccd7', { weapon: 58, range: 20, swing: .95, breach: 'deep' }],

      ['petalFin', 'Petalfin', '#fd9691', { food: 23 }],
      ['reefSkate', 'Starlit skate', '#8bb0ec', { food: 25 }],
      ['roseCake', 'Rosewood honey cake', '#f0a57f', { food: 90, buff: 300 }],
      ['kelpPie', 'Skate and kelp pie', '#d2ae69', { food: 92, buff: 300 }],
      ['petalRoll', 'Petalfin roll', '#ffc0b0', { food: 85, buff: 260 }],
      ['nectarTea', 'Crystal nectar tea', '#f1ba66', { food: 65, buff: 320 }],
      ['capSoup', 'Velvet mushroom bisque', '#ab80aa', { food: 75, buff: 260 }],
      ...legends
    ],
    recipes: [
      ['wayfinder', 1, { sunOpal: 4, blueSalt: 6, copper: 3, glass: 2 }, 'bench', null, 'Voyaging'],
      ['bloomKey', 1, { chronoSand: 2, nacrePlate: 3, brineCrystal: 6 }, 'glassKiln', null, 'Voyaging'],
      ['deepKey', 1, { stormFilament: 2, stormCord: 3, fulgurite: 6 }, 'stormFrame', null, 'Voyaging'],

      ['emberBrooch', 1, { homeDew: 1, coal: 3, copper: 2 }, 'bench', null, 'Accessories'],
      ['larkAnklet', 1, { homeDew: 1, reachDew: 1, blueSalt: 3, rope: 2 }, 'bench', null, 'Accessories'],
      ['downPin', 1, { reachDew: 1, lightDew: 1, darkDew: 1, sunFoil: 2 }, 'artisans', null, 'Accessories'],
      ['poppyLocket', 1, { homeDew: 2, darkDew: 2, glassDew: 1, loomDew: 1, hushSteel: 3 }, 'artisans', null, 'Accessories'],
      ['thornBand', 1, { lightDew: 2, glassDew: 2, bloomDew: 3, sunSilk: 5, wardenHorn: 2 }, 'glassKiln', null, 'Accessories'],
      ['pearlGuard', 1, { darkDew: 2, loomDew: 2, deepDew: 3, lunarPearl: 5, iron: 4 }, 'stormFrame', null, 'Accessories'],

      ['blossomTile', 8, { roseBark: 3, orchardTurf: 2, nectar: 1 }, 'kiln'],
      ['sunSilk', 2, { nectar: 3, fiber: 4, roseBark: 2 }, 'loom'],
      ['bloomPortal', 1, { blossomTile: 6, sunSilk: 2, brineCrystal: 4 }, 'glassKiln', null, 'Voyaging'],
      ['nectarBow', 1, { sunSilk: 4, roseBark: 6, nacrePlate: 3 }, 'glassKiln', null, 'Equipment'],
      ['petalCoat', 1, { sunSilk: 6, nectar: 6, cloth: 4 }, 'glassKiln', null, 'Equipment'],
      ['ashFan', 1, { bloomHeart: 1, sunSilk: 6, roseBark: 8 }, 'glassKiln', null, 'Equipment'],
      ['roseCake', 2, { grain: 3, nectar: 2, berry: 2 }, 'rangeStove'],
      ['petalRoll', 2, { petalFin: 1, grain: 2, frostPea: 2 }, 'rangeStove'],
      ['nectarTea', 2, { berry: 2, nectar: 1 }, 'campfire'],

      ['reefBrick', 8, { inkStone: 4, mycelium: 2, nightOpal: 1 }, 'kiln'],
      ['lunarPearl', 2, { nightOpal: 3, mycelium: 4, pearl: 1 }, 'forge'],
      ['deepPortal', 1, { reefBrick: 6, lunarPearl: 2, fulgurite: 4 }, 'stormFrame', null, 'Voyaging'],
      ['opalLance', 1, { lunarPearl: 4, inkStone: 6, stormCord: 3 }, 'stormFrame', null, 'Equipment'],
      ['abyssPlate', 1, { lunarPearl: 6, nightOpal: 6, iron: 4 }, 'stormFrame', null, 'Equipment'],
      ['tideHarp', 1, { deepHeart: 1, lunarPearl: 6, inkStone: 8 }, 'stormFrame', null, 'Equipment'],
      ['kelpPie', 2, { reefSkate: 1, grain: 2, lanternBean: 2 }, 'rangeStove'],
      ['capSoup', 2, { mycelium: 3, carrot: 2, blueSalt: 1 }, 'campfire'],

      ['orchidLamp', 2, { blossomTile: 2, reefBrick: 2, lunarPearl: 1, sunSilk: 1 }, 'artisans']
    ]
  };
});
