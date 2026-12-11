/* Append after the Equinox survey workshops. These voxel IDs are stored in shared checkpoints. */
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory();
  else root.EWFrontierCatalog = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  return {
    firstBlock: 210,
    blocks: [
      ['saltCrust', 'Rose salt crust', '#e5b2a6', { grain: 'evaporite', tier: 1 }],
      ['fossilGlass', 'Fossil glass', '#428b88', { grain: 'ammonite', tier: 2 }],
      ['amberDune', 'Apricot dune sand', '#e0ac6a', { grain: 'ripple' }],
      ['brineSeam', 'Brine crystal pocket', '#679895', { grain: 'halite', tier: 3, hardness: 1.8, drop: 'brineCrystal' }],
      ['hourglassGeode', 'Hourglass geode', '#b28871', { grain: 'hourglass', tier: 99, generatedOnly: true }],
      ['glassBricks', 'Striated salt brick', '#d6b09e', { grain: 'evaporite' }],
      ['glassSteps', 'Salt-carved steps', '#debca6', { shape: 'stair', grain: 'evaporite' }],
      ['glassSlab', 'Brineglass slab', '#76b0a4', { shape: 'slab', grain: 'halite' }],
      ['fossilMosaic', 'Ammonite mosaic', '#377b78', { grain: 'ammonite' }],
      ['saltLattice', 'Salt-glazed lattice', '#a2cfbb', { shape: 'fanlight', grain: 'halite' }],
      ['brineLamp', 'Brine wick lamp', '#80e1cd', { shape: 'brineFlask', category: 'light', quality: 7, lightColor: '#a5ffdc' }],
      ['glassKiln', 'Saltglass annealer', '#c18866', { shape: 'annealer', category: 'work', quality: 6 }],
      ['glassPortal', 'Hourglass portal', '#83daca', { shape: 'portal', grain: 'hourglassPad' }],
      ['chronometer', 'Tidekeeper’s clepsydra', '#86c8ac', { shape: 'clepsydra', category: 'knowledge', quality: 11 }],

      ['stormTurf', 'Storm heather', '#64958a', { grain: 'heather' }],
      ['stormSlate', 'Lapis storm slate', '#445679', { grain: 'ripple', tier: 1 }],
      ['cloudChalk', 'Cloud chalk', '#cac6de', { grain: 'spar', tier: 1 }],
      ['fulguriteSeam', 'Fulgurite root', '#665b88', { grain: 'lightning', tier: 3, hardness: 1.8, drop: 'fulgurite' }],
      ['fulguriteSpool', 'Fulgurite spool', '#8b86a6', { grain: 'coil', tier: 99, generatedOnly: true }],
      ['stormBrick', 'Lapis clinker', '#4e627d', { grain: 'bedded' }],
      ['loomSteps', 'Spindrift steps', '#887f9a', { shape: 'stair', grain: 'ripple' }],
      ['cloudSlab', 'Cloud chalk slab', '#c9c6e0', { shape: 'slab', grain: 'spar' }],
      ['brocadeTile', 'Storm brocade tile', '#595386', { grain: 'brocade' }],
      ['windScreen', 'Windsong screen', '#988db9', { shape: 'warpScreen', grain: 'brocade', category: 'textile', quality: 6 }],
      ['stormLantern', 'Static lantern', '#b6acf9', { shape: 'starCage', category: 'light', quality: 7, lightColor: '#cad0ff' }],
      ['stormFrame', 'Galvanic loom', '#8b839e', { shape: 'galvanicLoom', category: 'work', quality: 6 }],
      ['loomPortal', 'Thunderloom portal', '#b6abff', { shape: 'portal', grain: 'thunderPad' }],
      ['stormHarp', 'Harp of the upper air', '#ad9ab8', { shape: 'windHarp', category: 'music', quality: 11 }],

      ['wardLock', 'Ward lock', '#a07952', { grain: 'wardLatch', tier: 99, generatedOnly: true }],
      ['vaultChest', 'Caravan vault', '#475e6e', { shape: 'vault', grain: 'coffer', category: 'storage', quality: 8, storage: 20000 }]
    ],
    items: [
      ['dawnSpindle', 'Dawn spindle', '#e8b55c'],
      ['dawnWeight', 'Heliostat plumb weight', '#d99158'],
      ['glassKey', 'Hourglass crossing key', '#e6c482'],
      ['duskShuttle', 'Dusk shuttle', '#a89fd2'],
      ['duskBobbin', 'Night choir bobbin', '#859ac7'],
      ['loomKey', 'Thunderloom crossing key', '#a49acc'],

      ['glassScute', 'Fossil scute', '#b8a27e'],
      ['glassEye', 'Fossil eye', '#85cfae'],
      ['glassTooth', 'Fossil tooth', '#dfc4a3'],
      ['loomReed', 'Wind reed', '#a0bfb6'],
      ['loomComb', 'Cloud comb', '#acb5c8'],
      ['loomSpool', 'Lightning spool', '#c8a6db'],
      ['glassWrit', 'Writ of the Hourglass', '#afd3b3'],
      ['loomWrit', 'Writ of the Thunderloom', '#b6acd6'],

      ['brineCrystal', 'Brine crystal', '#86d2ba'],
      ['fulgurite', 'Forked fulgurite', '#ad9acd'],
      ['soundingMallet', 'Sounding mallet', '#c59d71'],
      ['chronoSand', 'Chronosand', '#e9c08d'],
      ['stormFilament', 'Storm filament', '#c1b6fa'],
      ['nacrePlate', 'Annealed nacre plate', '#b8d7ca'],
      ['stormCord', 'Galvanic cord', '#948fc1'],
      ['saltglassGlaive', 'Saltglass glaive', '#9ee0bf', { weapon: 36, range: 5.2, swing: .85, breach: 'glass' }],
      ['stormNeedle', 'Stormneedle caster', '#c1b5ee', { weapon: 31, range: 26, swing: 1.2, breach: 'loom' }],
      ['nacreMail', 'Lamellar nacre mail', '#99c5ab', { armor: 57 }],
      ['stormweaveCoat', 'Stormweave coat', '#9690c1', { armor: 60 }],
      ['glassHeart', 'Hourglass heart', '#76c7ad'],
      ['stormHeart', 'Thunderloom heart', '#a798d8'],
      ['brineChar', 'Brine char', '#dba08c', { food: 21 }],
      ['ribbonRay', 'Ribbon ray', '#bab2dd', { food: 22 }],
      ['saltCradle', 'Salt-crusted char', '#d4ad88', { food: 85, buff: 240 }],
      ['cloudRoll', 'Steamed ribbon roll', '#b1b9c8', { food: 85, buff: 240 }]
    ],
    recipes: [
      ['glassKey', 1, { dawnSpindle: 1, dawnWeight: 1, sunFoil: 2 }, 'bench', null, 'Voyaging'],
      ['loomKey', 1, { duskShuttle: 1, duskBobbin: 1, hushSteel: 2 }, 'bench', null, 'Voyaging'],
      ['soundingMallet', 1, { redwoodBoards: 2, copper: 2, rope: 1 }, 'bench', null, 'Equipment'],

      ['glassBricks', 6, { saltCrust: 4, amberDune: 2 }, 'kiln'],
      ['glassSteps', 4, { glassBricks: 3 }, 'bench'],
      ['glassSlab', 6, { fossilGlass: 2, brineCrystal: 1 }, 'bench'],
      ['glassKiln', 1, { glassBricks: 6, fossilGlass: 4, iron: 2 }, 'bench'],
      ['nacrePlate', 2, { fossilGlass: 3, brineCrystal: 2, chronoSand: 1 }, 'glassKiln'],
      ['fossilMosaic', 8, { fossilGlass: 2, saltCrust: 2, amberDune: 1 }, 'glassKiln'],
      ['saltLattice', 4, { glassSlab: 3, brineCrystal: 1 }, 'glassKiln'],
      ['brineLamp', 1, { brineCrystal: 3, glass: 2, torch: 1 }, 'glassKiln'],
      ['glassPortal', 1, { glassBricks: 4, brineCrystal: 3, chronoSand: 1 }, 'glassKiln', null, 'Voyaging'],
      ['saltglassGlaive', 1, { nacrePlate: 4, brineCrystal: 4, redwoodBoards: 2 }, 'glassKiln', null, 'Equipment'],
      ['nacreMail', 1, { nacrePlate: 6, rope: 2, cloth: 2 }, 'glassKiln', null, 'Equipment'],
      ['glassWrit', 1, { glassScute: 1, glassEye: 1, glassTooth: 1, chronoSand: 1 }, 'glassKiln', null, 'Voyaging'],
      ['chronometer', 1, { glassHeart: 1, fossilMosaic: 4, nacrePlate: 2 }, 'glassKiln'],
      ['saltCradle', 2, { brineChar: 1, saltCrust: 2, lanternBean: 1 }, 'rangeStove'],

      ['stormBrick', 6, { stormSlate: 4, cloudChalk: 2 }, 'kiln'],
      ['loomSteps', 4, { stormBrick: 3 }, 'bench'],
      ['cloudSlab', 6, { cloudChalk: 3 }, 'bench'],
      ['stormFrame', 1, { stormBrick: 6, redwoodBoards: 4, fulgurite: 2 }, 'bench'],
      ['stormCord', 2, { fulgurite: 2, stormFilament: 1, fiber: 3 }, 'stormFrame'],
      ['brocadeTile', 8, { stormSlate: 3, cloudChalk: 2, fulgurite: 1 }, 'stormFrame'],
      ['windScreen', 2, { stormCord: 1, rope: 2, redwoodBoards: 2 }, 'stormFrame'],
      ['stormLantern', 1, { fulgurite: 3, glass: 2, torch: 1 }, 'stormFrame'],
      ['loomPortal', 1, { stormBrick: 4, fulgurite: 3, stormFilament: 1 }, 'stormFrame', null, 'Voyaging'],
      ['stormNeedle', 1, { stormCord: 4, fulgurite: 4, iron: 2 }, 'stormFrame', null, 'Equipment'],
      ['stormweaveCoat', 1, { stormCord: 6, cloth: 3, iron: 2 }, 'stormFrame', null, 'Equipment'],
      ['loomWrit', 1, { loomReed: 1, loomComb: 1, loomSpool: 1, stormFilament: 1 }, 'stormFrame', null, 'Voyaging'],
      ['stormHarp', 1, { stormHeart: 1, brocadeTile: 4, stormCord: 2 }, 'stormFrame'],
      ['cloudRoll', 2, { ribbonRay: 1, grain: 2, frostPea: 1 }, 'rangeStove'],

      ['vaultChest', 1, { chest: 4, redwoodBoards: 12, iron: 8, copper: 4 }, 'artisans']
    ]
  };
});
