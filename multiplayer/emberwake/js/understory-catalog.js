(function (root, factory) {
  if (typeof module === 'object') module.exports = factory();
  else root.EWUnderstoryCatalog = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  // Append only. The same pixels drive the plan, the server check and the miniature.
  const statues = [
    { name: 'Prospector’s pickaxe', reward: 'littlePick', color: '#ffd06a',
      palette: { S: 'stone', P: 'plank' },
      rows: ['.SSSSS.', 'SSSPSSS', 'S..P..S', '...P...', '...P...', '...P...'] },
    { name: 'The homebound sloop', reward: 'littleSloop', color: '#77e0eb',
      palette: { P: 'plank', S: 'sandstone', B: 'brick' },
      rows: ['....PBB..', '...SP....', '..SSP.S..', '.SSSP.SS.', '....P....', 'PPPPPPPPP', '.BBBBBBB.'] },
    { name: 'Lanterncap', reward: 'littleCap', color: '#ff846d',
      palette: { B: 'brick', S: 'sandstone', L: 'log' },
      rows: ['...BBB...', '..BSBBB..', '.BBBBSSB.', 'BSSBBBBBB', 'SSSSSSSSS', '...LLL...', '...LLL...', '..LLLLL..'] },
    { name: 'The sun moth', reward: 'littleMoth', color: '#cf94ff',
      palette: { C: 'copperTile', D: 'darkwood', S: 'sandstone' },
      rows: ['CC.D...D.CC', 'CSC.D.D.CSC', 'CSSCCDCCSSC', '.CCCDDDCCC.', '....DDD....', '..CCCDCCC..', '.CSCCDCCSC.', '.CC..D..CC.'] }
  ];
  for (const plan of statues) {
    plan.cells = [];
    plan.cost = {};
    plan.rows.forEach((row, i) => [...row].forEach((symbol, x) => {
      if (symbol === '.') return;
      const key = plan.palette[symbol];
      plan.cells.push({ x, y: plan.rows.length - i - 1, key });
      plan.cost[key] = (plan.cost[key] || 0) + 1;
    }));
  }

  const rock = { tier: 5, hardness: 2.6 };
  const lamp = { shape: 'beaconLamp', category: 'light', quality: 19 };
  const trophy = { category: 'art', quality: 48 };
  const routes = [['cap', 'Feather', 'Lanternwild', '#64efd2'], ['bone', 'Lacquer', 'Porcelain', '#ff9975']];
  return {
    firstBlock: 530, statues,
    blocks: [
      ['velvetMoss', 'Velvet moss', '#1b826d', { grain: 'sod' }],
      ['peatStone', 'Peatstone', '#44395b', { ...rock, grain: 'bedded' }],
      ['sporeOre', 'Foxfire seam', '#304751', { ...rock, grain: 'foxFire', drop: 'foxFire' }],
      ['capStem', 'Lantern stalk', '#efd7af', { grain: 'pipes' }],
      ['capSkin', 'Peppercap', '#ca3757', { grain: 'spots' }],
      ['capGill', 'Luminous gills', '#73ffdc', { grain: 'wildGills' }],
      ['capTile', 'Spore mosaic', '#226071', { grain: 'foxFire' }],
      ['capLamp', 'Firefly lantern', '#68ffca', { ...lamp, grain: 'wildGills', lightColor: '#68ffca' }],
      ['capPortal', 'Lanternwild portal', '#40c9a2', { shape: 'portal', grain: 'blossomPad' }],
      ['capTrophy', 'The queen’s parasol', '#ff6076', { ...trophy, shape: 'parasol' }],
      ['milkClay', 'Milk clay', '#ffe3ca', { grain: 'craze' }],
      ['kilnRock', 'Kilnstone', '#b7583e', { ...rock, grain: 'bedded' }],
      ['lacquerOre', 'Cinnabar pocket', '#774142', { ...rock, grain: 'cinnabar', drop: 'cinnabar' }],
      ['whaleBone', 'Whalebone', '#fff4cf', { grain: 'pipes' }],
      ['blueGlaze', 'Cobalt glaze', '#27458d', { grain: 'craze' }],
      ['boneTile', 'Kintsugi tile', '#35407d', { grain: 'goldCrack' }],
      ['boneLamp', 'Kiln lantern', '#ff8644', { ...lamp, grain: 'flare', lightColor: '#ff8644' }],
      ['bonePortal', 'Porcelain portal', '#f67338', { shape: 'portal', grain: 'hourglassPad' }],
      ['boneTrophy', 'The leviathan’s jaw', '#ffcf7b', { ...trophy, shape: 'jaw' }],
      ...statues.map(p => [p.reward, 'Miniature · ' + p.name, p.color, { shape: p.reward, category: 'art', quality: 25 }])
    ],
    items: [
      ['capDew', 'Firefly dew', '#72ffce'], ['boneDew', 'Kiln dew', '#ff8049'],
      ...routes.flatMap(([id, door, region, color]) => [
        [id + 'Bow', door + ' key bow', color], [id + 'Bit', door + ' key bit', color],
        [id + 'Key', door + ' key', color], [id + 'Writ', region + ' writ', color]
      ]),
      ['capDrop', 'Dewdrop prism', '#55ffec'], ['capWing', 'Firefly wing', '#ffcb62'], ['capVeil', 'Bride’s veil', '#ff9cb1'],
      ['boneTooth', 'Milk tooth', '#fff6bf'], ['boneDisc', 'Sun vertebra', '#ffaa4a'], ['bonePearl', 'Buried pearl', '#99bfff'],
      ['foxFire', 'Foxfire', '#84ffcc'], ['cinnabar', 'Cinnabar', '#ff5634'],
      ['capHeart', 'Royal ember', '#ff6588'], ['boneHeart', 'Leviathan ember', '#ffb856'],
      ['capSling', 'Firefly sling', '#65ffce', { weapon: 92, range: 32, swing: .62, breach: 'cap' }],
      ['boneLance', 'Harpoon cannon', '#ff8342', { weapon: 157, range: 34, swing: 1, breach: 'bone' }]
    ],
    recipes: [
      ['capKey', 1, { capBow: 1, capBit: 1, galeBronze: 2, stormBrass: 6 }, 'forge', null, 'Voyaging'],
      ['boneKey', 1, { boneBow: 1, boneBit: 1, irisGlass: 2, irisOpal: 6 }, 'forge', null, 'Voyaging'],
      ['capWrit', 1, { capDrop: 1, capWing: 1, capVeil: 1, foxFire: 4 }, 'bench', null, 'Voyaging'],
      ['boneWrit', 1, { boneTooth: 1, boneDisc: 1, bonePearl: 1, cinnabar: 4 }, 'bench', null, 'Voyaging'],
      ['capTile', 8, { peatStone: 4, capGill: 2, foxFire: 1 }, 'kiln'],
      ['boneTile', 8, { kilnRock: 4, milkClay: 2, cinnabar: 1 }, 'kiln'],
      ['capLamp', 2, { capSkin: 2, capGill: 2, glass: 1 }, 'artisans'],
      ['boneLamp', 2, { whaleBone: 2, cinnabar: 2, glass: 1 }, 'artisans'],
      ['capPortal', 1, { capTile: 6, foxFire: 3, galeBronze: 1 }, 'glassKiln', null, 'Voyaging'],
      ['bonePortal', 1, { boneTile: 6, cinnabar: 3, irisGlass: 1 }, 'stormFrame', null, 'Voyaging'],
      ['capSling', 1, { foxFire: 8, capStem: 5, galeBronze: 3 }, 'glassKiln', null, 'Equipment'],
      ['boneLance', 1, { cinnabar: 8, whaleBone: 5, irisGlass: 3 }, 'stormFrame', null, 'Equipment'],
      ['capTrophy', 1, { capHeart: 1, capSkin: 6, capTile: 3 }, 'artisans'],
      ['boneTrophy', 1, { boneHeart: 1, whaleBone: 6, boneTile: 3 }, 'artisans']
    ]
  };
});
