/* Solstice occupies 256–279. Keep the two twelve-tile palettes in order. */
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory();
  else root.EWSolsticeCatalog = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const rock = { hardness: 1.2, tier: 2 };
  const lamp = { shape: 'orchid', category: 'light', quality: 14 };
  const trophy = { shape: 'armillary', category: 'art', quality: 22 };
  return {
    firstBlock: 256,
    blocks: [
      ['redPumice', 'Red pumice', '#ac5041', { grain: 'pitted' }],
      ['fireClay', 'Fire clay', '#db8859', { grain: 'rift' }],
      ['coalGlass', 'Coal glass', '#423544', { ...rock, grain: 'obsidian' }],
      ['magmaOre', 'Magma geode', '#753e3d', { grain: 'magma', tier: 3, hardness: 2, drop: 'fireRuby' }],
      ['charLog', 'Carbonised log', '#49342d', { grain: 'rosewood' }],
      ['emberLeaf', 'Candle leaves', '#f19936', { grain: 'blossom', seedDrop: 'pepperSeed' }],
      ['basaltBond', 'Clinker brick', '#703f44', { grain: 'bond' }],
      ['sunTile', 'Saffron encaustic tile', '#cd5933', { grain: 'corona' }],
      ['smokeBoards', 'Smoked parquet', '#875342', { grain: 'parquet' }],
      ['rubyLamp', 'Ruby lily lamp', '#f85036', { ...lamp, grain: 'magma', lightColor: '#ff9654' }],
      ['ashPortal', 'Caldera portal', '#ef6832', { shape: 'portal', grain: 'corona' }],
      ['ramGlobe', 'Ram’s solar globe', '#eda552', { ...trophy, grain: 'corona' }],

      ['rimeSnow', 'Wind-packed snow', '#e3f2fb', { grain: 'rift' }],
      ['blueIce', 'Glacier ice', '#70bdd9', { grain: 'iceLens' }],
      ['slateGneiss', 'Ribbon gneiss', '#59678a', { ...rock, grain: 'rift' }],
      ['starOre', 'Polar geode', '#477098', { grain: 'starlit', tier: 3, hardness: 2, drop: 'starQuartz' }],
      ['silverFir', 'Silver fir', '#82687c', { grain: 'rosewood' }],
      ['frostNeedles', 'Hoarfrost needles', '#548a99', { grain: 'clover', seedDrop: 'mintSeed' }],
      ['fjordBrick', 'Fjord ashlar', '#657fa5', { grain: 'bond' }],
      ['starTile', 'Polar star mosaic', '#395581', { grain: 'snowStar' }],
      ['firBoards', 'Frosted fir parquet', '#b39998', { grain: 'parquet' }],
      ['snowLamp', 'Snowdrop lamp', '#8dddfa', { ...lamp, grain: 'starlit', lightColor: '#8adeff' }],
      ['frostPortal', 'Glacier portal', '#71cffe', { shape: 'portal', grain: 'snowStar' }],
      ['owlGlobe', 'Owl’s lunar globe', '#90e2ff', { ...trophy, grain: 'snowStar' }]
    ],
    items: [
      ['ashDew', 'Smouldering dew', '#ff7545'],
      ['frostDew', 'Winter dew', '#9ed9ff'],
      ['ashBow', 'Apricot bow of the key', '#e6a956'],
      ['ashBit', 'Charred key bit', '#ea693c'],
      ['frostBow', 'Whalebone bow of the key', '#bde7ff'],
      ['frostBit', 'Frozen key bit', '#79bdff'],
      ['ashKey', 'Summer key', '#ff9d51'],
      ['frostKey', 'Soundless key', '#88deff'],
      ['ashHorn', 'Clay horn', '#d77954'],
      ['ashBellows', 'Glass bellows', '#edac51'],
      ['ashBrand', 'Brass brand', '#ef864f'],
      ['frostQuill', 'Scribe’s quill', '#c9e8ff'],
      ['frostMap', 'Mariner’s map', '#82c8fb'],
      ['frostSeal', 'Archivist’s seal', '#a39eed'],
      ['ashWrit', 'Foundry writ', '#ff8c50'],
      ['frostWrit', 'Archive writ', '#a2dbff'],
      ['fireRuby', 'Fire ruby', '#ff7143'],
      ['starQuartz', 'Star quartz', '#8eeaff'],
      ['rubySteel', 'Crucible steel', '#dc6460'],
      ['polarSilver', 'Polar silver', '#accdeb'],
      ['sunMaul', 'Dayforge maul', '#ff9953', { weapon: 78, range: 6, swing: .86, breach: 'ash' }],
      ['winterStaff', 'Solstice staff', '#87f4ff', { weapon: 69, range: 23, swing: .91, breach: 'frost' }],
      ['rubyScale', 'Ruby scale coat', '#c34939', { armor: 72 }],
      ['silverRuff', 'Silversnow mantle', '#9eb9f4', { armor: 74 }],
      ['ramHeart', 'Crucible heart', '#ff694b'],
      ['owlHeart', 'Midnight heart', '#98bcff']
    ],
    recipes: [
      ['ashKey', 1, { ashBow: 1, ashBit: 1, sunSilk: 2, nectar: 6 }, 'glassKiln', null, 'Voyaging'],
      ['frostKey', 1, { frostBow: 1, frostBit: 1, lunarPearl: 2, nightOpal: 6 }, 'stormFrame', null, 'Voyaging'],
      ['rubySteel', 2, { fireRuby: 3, iron: 2, coalGlass: 2 }, 'forge'],
      ['polarSilver', 2, { starQuartz: 3, blueIce: 2, copper: 2 }, 'forge'],
      ['ashWrit', 1, { ashHorn: 1, ashBellows: 1, ashBrand: 1, rubySteel: 2 }, 'bench', null, 'Voyaging'],
      ['frostWrit', 1, { frostQuill: 1, frostMap: 1, frostSeal: 1, polarSilver: 2 }, 'bench', null, 'Voyaging'],
      ['basaltBond', 8, { redPumice: 4, fireClay: 3 }, 'kiln'],
      ['sunTile', 8, { fireClay: 5, fireRuby: 1, emberLeaf: 2 }, 'kiln'],
      ['smokeBoards', 6, { charLog: 2 }, 'bench'],
      ['rubyLamp', 2, { sunTile: 2, fireRuby: 2, glass: 1 }, 'artisans'],
      ['ashPortal', 1, { basaltBond: 4, sunTile: 4, rubySteel: 2 }, 'glassKiln', null, 'Voyaging'],
      ['sunMaul', 1, { rubySteel: 5, charLog: 4, sunSilk: 2 }, 'glassKiln', null, 'Equipment'],
      ['rubyScale', 1, { rubySteel: 6, fireRuby: 8, cloth: 4 }, 'glassKiln', null, 'Equipment'],
      ['ramGlobe', 1, { ramHeart: 1, rubySteel: 3, sunTile: 4 }, 'artisans'],
      ['fjordBrick', 8, { slateGneiss: 4, rimeSnow: 3 }, 'kiln'],
      ['starTile', 8, { blueIce: 5, starQuartz: 1, frostNeedles: 2 }, 'kiln'],
      ['firBoards', 6, { silverFir: 2 }, 'bench'],
      ['snowLamp', 2, { starTile: 2, starQuartz: 2, glass: 1 }, 'artisans'],
      ['frostPortal', 1, { fjordBrick: 4, starTile: 4, polarSilver: 2 }, 'stormFrame', null, 'Voyaging'],
      ['winterStaff', 1, { polarSilver: 5, silverFir: 4, lunarPearl: 2 }, 'stormFrame', null, 'Equipment'],
      ['silverRuff', 1, { polarSilver: 6, starQuartz: 8, cloth: 4 }, 'stormFrame', null, 'Equipment'],
      ['owlGlobe', 1, { owlHeart: 1, polarSilver: 3, starTile: 4 }, 'artisans']
    ]
  };
});
