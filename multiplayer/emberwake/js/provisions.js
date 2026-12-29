(function (root, factory) {
  if (typeof module === 'object') module.exports = factory(require('./orrery-catalog.js'));
  else root.EWProvisions = factory(root.EWOrreryCatalog);
})(typeof window !== 'undefined' ? window : globalThis, function (orrery) {
  'use strict';

  const crops = {
    grain: { seed: 'seed', seconds: 110, color: '#e4c174', width: .15, height: .7 },
    carrot: { seed: 'seed', seconds: 110, color: '#efa34a', width: .15, height: .7 },
    lanternBean: { seed: 'beanSeed', seconds: 130, color: '#e9aa52', width: .19, height: .9 },
    frostPea: { seed: 'peaSeed', seconds: 85, color: '#91cfc4', width: .23, height: .5 },
    emberBeet: { seed: 'beetSeed', seconds: 105, color: '#ac596b', width: .28, height: .32 },
    tideMint: { seed: 'mintSeed', seconds: 75, color: '#64d9a9', width: .18, height: .42 },
    sparkPepper: { seed: 'pepperSeed', seconds: 95, color: '#fa553c', width: .09, height: .56 },
    duskTomato: { seed: 'tomatoSeed', seconds: 115, color: '#9f648f', width: .16, height: .66 },
    sunMaize: { seed: 'maizeSeed', seconds: 135, color: '#ffcf47', width: .12, height: 1.16 },
    honeySquash: { seed: 'squashSeed', seconds: 150, color: '#ef873a', width: .35, height: .34 }
  };
  const wildSeeds = Object.values(crops).map(c => c.seed).filter(seed => seed !== 'seed');
  const items = [
    ['lagoonDarter', 'Lagoon darter', '#e98364', { food: 14 }],
    ['bluewaterBonito', 'Bluewater bonito', '#538da9', { food: 20 }],
    ['saltglassPerch', 'Saltglass perch', '#aad3a3', { food: 17 }],
    ['dawnKoi', 'Dawn koi', '#efb34d', { food: 22 }],
    ['veilEel', 'Veil eel', '#a597ce', { food: 24 }],
    ['beanSeed', 'Lantern bean seed', '#d79953', { crop: 'lanternBean' }],
    ['peaSeed', 'Frost pea seed', '#8dbfaf', { crop: 'frostPea' }],
    ['beetSeed', 'Ember beet seed', '#bc7d82', { crop: 'emberBeet' }],
    ['lanternBean', 'Lantern bean', '#e4a450', { food: 18 }],
    ['frostPea', 'Frost pea', '#90c8b8', { food: 12 }],
    ['emberBeet', 'Ember beet', '#b75568', { food: 19 }],
    ['reefSkewer', 'Darter & bean skewer', '#df9b63', { food: 56 }],
    ['peaSoup', 'Frost pea soup', '#98ba8b', { food: 48, buff: 80 }],
    ['bakedBeet', 'Hearth-baked beets', '#b65c6b', { food: 44 }],

    ['mintSeed', 'Tide mint seed', '#68cea8', { crop: 'tideMint' }],
    ['pepperSeed', 'Spark pepper seed', '#f67854', { crop: 'sparkPepper' }],
    ['tomatoSeed', 'Dusk tomato seed', '#ba85bf', { crop: 'duskTomato' }],
    ['maizeSeed', 'Sun maize seed', '#ffe47c', { crop: 'sunMaize' }],
    ['squashSeed', 'Honey squash seed', '#e78639', { crop: 'honeySquash' }],
    ['tideMint', 'Tide mint', '#64d9a9', { food: 9 }],
    ['sparkPepper', 'Spark pepper', '#fa553c', { food: 12 }],
    ['duskTomato', 'Dusk tomato', '#9f648f', { food: 16 }],
    ['sunMaize', 'Sun maize', '#ffcf47', { food: 18 }],
    ['honeySquash', 'Honey squash', '#ef873a', { food: 24 }],
    ['glowLoach', 'Firefly loach', '#66ffd8', { food: 30 }],
    ['glazeCarp', 'Kintsugi carp', '#608bef', { food: 32 }],
    ['lyreBass', 'Lyretail bass', '#ef719b', { food: 36 }],
    ['coalBream', 'Coal bream', '#707383', { food: 26 }],
    ['glassSmelt', 'Glass smelt', '#82e5fa', { food: 26 }],

    ['mintTea', 'Sunberry mint tea', '#68cea8', { food: 35, buff: 160 }],
    ['fireCorn', 'Fire-roasted maize', '#f8bb39', { food: 55, buff: 90 }],
    ['squashWedges', 'Hearth squash wedges', '#efa145', { food: 50 }],
    ['duskSalsa', 'Dusk salsa', '#cd5f58', { food: 62, buff: 180 }],
    ['peaSalad', 'Minted pea salad', '#9bcf79', { food: 68, buff: 120 }],
    ['maizeCakes', 'Sun maize griddlecakes', '#dab46c', { food: 74, buff: 160 }],
    ['stuffedSquash', 'Bean-stuffed squash', '#ee8f33', { food: 95, buff: 260 }],
    ['harvestPot', 'Harvest hotpot', '#b14c42', { food: 100, buff: 300 }],
    ['pepperBream', 'Pepper-crusted bream', '#b0684d', { food: 98, buff: 320 }],
    ['smeltFritters', 'Mint and smelt fritters', '#deac5d', { food: 96, buff: 320 }]
  ];
  // Local box centers, dimensions and colors within one quarter of a garden bed.
  // Immature plants have only leaves and stems. Seeing produce means E can harvest it.
  function plantParts(type, ripe) {
    const { width: w, height: h, color } = crops[type];
    const leaf = '#6d9d4f', stem = '#4b7b46';
    const parts = [
      [0, h * .48, 0, .05, h * .96, .05, stem],
      [-.08, .52 * h, 0, .2, .05, .11, leaf],
      [.08, .72 * h, 0, .2, .05, .11, leaf]
    ];
    if (!ripe) return parts;
    if (type === 'tideMint') {
      parts.push([0, .82 * h, -.08, .11, .08, w, color], [0, h, .08, .11, .08, w, color]);
    } else if (type === 'honeySquash' || type === 'emberBeet' || type === 'carrot') {
      parts.push([0, .23 * h, 0, w, .46 * h, w, color]);
    } else if (type === 'grain' || type === 'sunMaize') {
      parts.push([0, .86 * h, 0, w, .28 * h, w, color]);
    } else {
      const length = type === 'sparkPepper' ? .22 : w;
      parts.push([-.1, .52 * h - length / 2, 0, w, length, w, color],
        [.1, .72 * h - length / 2, 0, w, length, w, color]);
    }
    return parts;
  }
  const specialties = { reach: 'saltglassPerch', light: 'dawnKoi', dark: 'veilEel', glass: 'brineChar', loom: 'ribbonRay',
      bloom: 'petalFin', deep: 'reefSkate', ash: 'coalBream', frost: 'glassSmelt',
      spire: 'giltSailfin', ink: 'inkPuffer', cap: 'glowLoach', bone: 'glazeCarp', delta: 'lyreBass' };
  for (const [id, { fish }] of Object.entries(orrery.routes)) specialties[id] = fish[0];
  const species = ['fish', 'lagoonDarter', 'bluewaterBonito', ...Object.values(specialties)];
  // Keep existing collectors' pearl bonus as the species list grows.
  const pearlThreshold = 12;
  // Whole millimetres keep ties exact on both sides of the wire.
  const lengths = {
    fish: [120, 480], lagoonDarter: [70, 240], bluewaterBonito: [420, 1250],
    saltglassPerch: [180, 570], dawnKoi: [230, 950], veilEel: [460, 1850],
    brineChar: [240, 760], ribbonRay: [520, 2300], petalFin: [90, 350],
    reefSkate: [360, 1550], coalBream: [210, 640], glassSmelt: [80, 310],
    giltSailfin: [160, 860], inkPuffer: [100, 420],
    glowLoach: [85, 315], glazeCarp: [310, 1430], lyreBass: [460, 1680]
  };
  for (const { fish: [key, , min, max] } of Object.values(orrery.routes)) lengths[key] = [min, max];
  function measure(id, roll) {
    const [min, max] = lengths[id];
    return min + Math.floor((max - min + 1) * roll);
  }
  const size = mm => (mm / 10).toFixed(1) + ' cm';
  const castSeconds = count => 6 - Math.min(3, Math.floor(count / 3));
  // The cast position decides which local fish is common. Silverfin remains available everywhere.
  function catchFish(realm, depth, roll) {
    if (roll < .35) return 'fish';
    const coastalFish = depth >= 6 ? 'bluewaterBonito' : 'lagoonDarter';
    if (roll < .65 || realm === 'home') return coastalFish;
    return specialties[realm] || coastalFish;
  }
  return {
    crops, wildSeeds, items, specialties, species, pearlThreshold, lengths, measure, size, castSeconds, catchFish, plantParts,
    recipes: [
      ['reefSkewer', 2, { lagoonDarter: 1, lanternBean: 2 }, 'campfire'],
      ['peaSoup', 2, { frostPea: 3, carrot: 1 }, 'galley'],
      ['bakedBeet', 2, { emberBeet: 3 }, 'campfire'],
      ['mintTea', 2, { tideMint: 2, berry: 2 }, 'campfire'],
      ['fireCorn', 2, { sunMaize: 2, sparkPepper: 1 }, 'campfire'],
      ['squashWedges', 2, { honeySquash: 3 }, 'campfire'],
      ['duskSalsa', 2, { duskTomato: 3, sparkPepper: 1 }, 'galley'],
      ['peaSalad', 2, { frostPea: 2, tideMint: 1, duskTomato: 1 }, 'galley'],
      ['maizeCakes', 2, { sunMaize: 3, grain: 2 }, 'galley'],
      ['stuffedSquash', 2, { honeySquash: 2, lanternBean: 3, sparkPepper: 1 }, 'rangeStove'],
      ['harvestPot', 3, { duskTomato: 2, honeySquash: 2, emberBeet: 2, carrot: 2 }, 'rangeStove'],
      ['pepperBream', 2, { coalBream: 1, sparkPepper: 2, duskTomato: 2 }, 'rangeStove'],
      ['smeltFritters', 2, { glassSmelt: 1, sunMaize: 2, tideMint: 2 }, 'rangeStove']
    ]
  };
});
