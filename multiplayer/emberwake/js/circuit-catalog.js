(function (root, factory) {
  if (typeof module === 'object') module.exports = factory();
  else root.EWCircuitCatalog = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const rock = { tier: 5, hardness: 2.8 };
  return {
    firstBlock: 553,
    blocks: [
      ['organStone', 'Organ basalt', '#413455', { ...rock, grain: 'pipes' }],
      ['reedGold', 'Singing reed', '#efac53', { grain: 'pipes' }],
      ['luteWood', 'Rosewood', '#a33e55', { grain: 'bedded' }],
      ['deltaSod', 'Peacock moss', '#198780', { grain: 'sod' }],
      ['chordOre', 'Chorus geode', '#6453a2', { ...rock, grain: 'chord', drop: 'chord' }],
      ['scoreTile', 'Sheet music tile', '#ffe3af', { grain: 'score' }],
      ['lyreLamp', 'Lyrebird lamp', '#ff7694', { grain: 'flare', shape: 'beaconLamp', lightColor: '#ff7694', category: 'light', quality: 23 }],
      ['deltaPortal', 'Singing Delta portal', '#ab86ff', { shape: 'portal', grain: 'blossomPad' }],
      ['victoryDesk', 'Challenger’s register', '#ee8c40', { grain: 'register', tier: 99, generatedOnly: true }],
      ['concertHarp', 'The last chord', '#ffcb65', { shape: 'windHarp', category: 'music', quality: 64 }],
      ['nightVelvet', 'Opera velvet', '#651743', { grain: 'weave' }],
      ['starMarble', 'Star marble', '#2b3057', { grain: 'stars' }],
      ['pocketOrgan', 'The pocket cathedral', '#eab269', { shape: 'pocketOrgan', category: 'music', quality: 72 }]
    ],
    items: [
      ['arenaDew', 'Laurel dew', '#ffc454'], ['hubDew', 'Astral dew', '#c795ff'], ['deltaDew', 'Lyric dew', '#ff80aa'],
      ['chord', 'Chorus crystal', '#bc95ff'], ['ariaHeart', 'Heart of the aria', '#ff80aa'],
      ['tuningBow', 'Resonance bow', '#ffaf74', { weapon: 162, range: 32, swing: .78, breach: 'delta' }],
      ['chorusStew', 'Three rivers stew', '#ff916e', { food: 100, buff: 320 }]
    ],
    recipes: [
      ['scoreTile', 12, { organStone: 4, reedGold: 2, chord: 1 }, 'kiln'],
      ['nightVelvet', 8, { luteWood: 2, reedGold: 4 }, 'bench'],
      ['starMarble', 12, { organStone: 6, hubDew: 1 }, 'kiln'],
      ['lyreLamp', 3, { chord: 2, glass: 1, luteWood: 2 }, 'artisans'],
      ['deltaPortal', 1, { scoreTile: 4, chord: 2, reedGold: 3 }, 'glassKiln', null, 'Voyaging'],
      ['tuningBow', 1, { chord: 8, luteWood: 4, reedGold: 6, arenaDew: 1 }, 'forge', null, 'Equipment'],
      ['concertHarp', 1, { ariaHeart: 1, reedGold: 6, deltaDew: 1 }, 'artisans'],
      ['chorusStew', 6, { glowLoach: 1, glazeCarp: 1, lyreBass: 1 }, 'rangeStove']
    ]
  };
});
