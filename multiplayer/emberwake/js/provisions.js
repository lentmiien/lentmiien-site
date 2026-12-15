(function (root, factory) {
  if (typeof module === 'object') module.exports = factory();
  else root.EWProvisions = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const crops = {
    grain: { seed: 'seed', seconds: 110, color: '#e4c174', width: .15, height: .7 },
    carrot: { seed: 'seed', seconds: 110, color: '#92b36a', width: .15, height: .7 },
    lanternBean: { seed: 'beanSeed', seconds: 130, color: '#e9aa52', width: .19, height: .9 },
    frostPea: { seed: 'peaSeed', seconds: 85, color: '#91cfc4', width: .23, height: .5 },
    emberBeet: { seed: 'beetSeed', seconds: 105, color: '#ac596b', width: .28, height: .32 }
  };
  const wildSeeds = ['beanSeed', 'peaSeed', 'beetSeed'];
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
    ['bakedBeet', 'Hearth-baked beets', '#b65c6b', { food: 44 }]
  ];
  // The cast position decides which local fish is common. Silverfin remains available everywhere.
  function catchFish(realm, depth, roll) {
    if (roll < .35) return 'fish';
    const coastalFish = depth >= 6 ? 'bluewaterBonito' : 'lagoonDarter';
    if (roll < .65 || realm === 'home') return coastalFish;
    return { reach: 'saltglassPerch', light: 'dawnKoi', dark: 'veilEel', glass: 'brineChar', loom: 'ribbonRay',
      bloom: 'petalFin', deep: 'reefSkate' }[realm] || coastalFish;
  }
  return {
    crops, wildSeeds, items, catchFish,
    recipes: [
      ['reefSkewer', 2, { lagoonDarter: 1, lanternBean: 2 }, 'campfire'],
      ['peaSoup', 2, { frostPea: 3, carrot: 1 }, 'galley'],
      ['bakedBeet', 2, { emberBeet: 3 }, 'campfire']
    ]
  };
});
