/* Stable, append-only survey names and chart coordinates for the Wayfarer's Reach. */
(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./data.js') : root.EWData);
  if (typeof module === 'object') module.exports = api;
  else root.EWRealms = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D) {
  'use strict';

  const sunwake = typeof module === 'object' ? require('./sunwake.js') : window.EWSunwake;
  const limits = { extent: 544, warning: 440, danger: 487, border: 520 };
  const regions = [
    {
      id: 'reachFen',
      name: 'Lantern Fen',
      biome: 'Floodplain',
      landmark: 'The Lamplighters’ Causeway',
      x: -33,
      z: 90,
      color: '#83a765',
      surface: 'lichenTurf',
      species: {
        name: 'Fen shears',
        form: 'claws',
        colors: ['#436959', '#eac479'],
        speed: 2.4,
        health: 5,
        damage: 9,
        loot: { blueSalt: 1 }
      }
    },
    {
      id: 'reachCopper',
      name: 'Saffron Steps',
      biome: 'Ochre badlands',
      landmark: 'The Sun Escapement',
      x: 202,
      z: 109,
      color: '#cf8e54',
      surface: 'ochreLoam',
      species: {
        name: 'Kiln prowler',
        form: 'ears',
        colors: ['#b75838', '#f6c66e'],
        speed: 2.8,
        health: 7,
        damage: 13,
        loot: { sunOpal: 1 }
      }
    },
    {
      id: 'reachPines',
      name: 'Waxwood March',
      biome: 'Redwood canopy',
      landmark: 'The Needle Loom',
      x: -199,
      z: -113,
      color: '#507a66',
      surface: 'lichenTurf',
      species: {
        name: 'Waxwood glider',
        form: 'wings',
        colors: ['#9a6549', '#b8d791'],
        speed: 3.2,
        health: 6,
        damage: 12,
        loot: { waxleaf: 2 }
      }
    },
    {
      id: 'reachCrown',
      name: 'Crown of Cinders',
      biome: 'Ash highlands',
      landmark: 'The Nine Kilns',
      x: 7,
      z: -238,
      color: '#8c7476',
      surface: 'hearthShale',
      species: {
        name: 'Cinder warden',
        form: 'claws',
        colors: ['#5d5060', '#e9a469'],
        speed: 2.4,
        health: 10,
        damage: 20,
        loot: { wardenHorn: 1 }
      }
    },
    {
      id: 'reachGlass',
      name: 'Saltglass Basin',
      biome: 'Mineral terraces',
      landmark: 'The Broken Orrery',
      x: 236,
      z: -153,
      color: '#80bcb9',
      surface: 'quillChalk',
      species: {
        name: 'Mirrorwing',
        form: 'wings',
        colors: ['#558c9e', '#ccd4f4'],
        speed: 3.1,
        health: 8,
        damage: 15,
        loot: { blueSalt: 2 }
      }
    }
  ].map((region) => ({ ...region, enemies: true, rx: 96, rz: 84 }));

  const names = { home: 'Emberwake Isles', reach: 'Wayfarer’s Reach', light: 'The Auroral Strand', dark: 'The Gloam Hollows',
    glass: 'The Hourglass Sea', loom: 'The Thunderloom', bloom: 'The Hanging Orchard', deep: 'The Pulse Reef',
    ash: 'The Apricot Caldera', frost: 'The Winter Archive', spire: 'The Brass Aerie', ink: 'The Inksea Labyrinth',
    cap: 'The Lanternwild', bone: 'The Porcelain Expanse',
    ruin: 'The Devourer’s Orbit', treasury: 'The Dawn Vault', hollow: 'The Prism Hollows',
    arena: 'The Sunfall Colosseum', hub: 'The Orrery of Ruin', delta: 'The Singing Delta' };
  const portalKeys = { home: 'portal', reach: 'echoPortal', light: 'lightPortal', dark: 'darkPortal', glass: 'glassPortal', loom: 'loomPortal',
    bloom: 'bloomPortal', deep: 'deepPortal', ash: 'ashPortal', frost: 'frostPortal', spire: 'spirePortal', ink: 'inkPortal',
    cap: 'capPortal', bone: 'bonePortal', delta: 'deltaPortal', hollow: 'hollowPortal' };
  const expeditionLimits = { extent: 352, warning: 279, danger: 308, border: 334 };
  const frontiers = {
    glass: { origin: 'light', key: 'glassKey', keyFinds: ['dawnSpindle', 'dawnWeight'], writ: 'glassWrit',
      wardFinds: ['glassScute', 'glassEye', 'glassTooth'], arena: { x: 26, z: -145, radius: 36 } },
    loom: { origin: 'dark', key: 'loomKey', keyFinds: ['duskShuttle', 'duskBobbin'], writ: 'loomWrit',
      wardFinds: ['loomReed', 'loomComb', 'loomSpool'], arena: { x: -35, z: -150, radius: 36 } }
  };
  const solstice = {
    ash: { origin: 'bloom', key: 'ashKey', keyFinds: ['ashBow', 'ashBit'], writ: 'ashWrit',
      wardFinds: ['ashHorn', 'ashBellows', 'ashBrand'], arena: { x: 0, z: -145, radius: 36 } },
    frost: { origin: 'deep', key: 'frostKey', keyFinds: ['frostBow', 'frostBit'], writ: 'frostWrit',
      wardFinds: ['frostQuill', 'frostMap', 'frostSeal'], arena: { x: 0, z: -145, radius: 36 } }
  };
  const gallery = { x: 0, z: 0, name: 'The Gallery of Echoes' };
  const afterglow = {
    spire: { origin: 'ash', key: 'spireKey', keyFinds: ['spireBow', 'spireBit'], writ: 'spireWrit', vault: gallery,
      wardFinds: ['spireReed', 'spireVane', 'spireBell'], arena: { x: 0, z: -145, radius: 42 } },
    ink: { origin: 'frost', key: 'inkKey', keyFinds: ['inkBow', 'inkBit'], writ: 'inkWrit', vault: gallery,
      wardFinds: ['inkPen', 'inkScroll', 'inkStamp'], arena: { x: 0, z: -145, radius: 42 } }
  };
  const understory = {
    cap: { origin: 'spire', heights: [41, 45, 55, 36, 48], key: 'capKey', keyFinds: ['capBow', 'capBit'], writ: 'capWrit',
      wardFinds: ['capDrop', 'capWing', 'capVeil'], arena: { x: 0, z: -145, radius: 42 } },
    bone: { origin: 'ink', tunnels: [[1, 3], [0, 2], [2, 4]], key: 'boneKey', keyFinds: ['boneBow', 'boneBit'], writ: 'boneWrit',
      wardFinds: ['boneTooth', 'boneDisc', 'bonePearl'], arena: { x: 0, z: -145, radius: 42 } }
  };
  const wardRoutes = { ...frontiers, ...solstice, ...afterglow, ...understory };
  const vault = { x: 0, z: 0, name: 'The Treasury of Rain' };
  const highwater = {
    bloom: { origin: 'glass', key: 'bloomKey', vault, trial: [
      { x: 0, z: 128, name: 'The Honey Bud' },
      { x: 128, z: 128, name: 'The Thorn Bud' },
      { x: -128, z: 0, name: 'The Crown Bud' }
    ] },
    deep: { origin: 'loom', key: 'deepKey', vault, trial: [
      { x: -72, z: 91, name: 'The Murmur' },
      { x: 66, z: 44, name: 'The Overtone' },
      { x: -51, z: -60, name: 'The Undertow' }
    ] }
  };
  const areas = ['delta', ...Object.keys(D.orrery.routes)];
  const circuit = ['arena', 'hub', ...areas];
  const courts = { arena: { x: 0, z: 0, radius: 31 }, delta: { x: 0, z: -144, radius: 39 } };
  const immutable = realm => ['arena', 'hub', 'ruin', 'treasury'].includes(realm);
  function isOrreryLandmark(realm, x, z) {
    const route = D.orrery.routes[realm];
    return !!route && route.sites.some(([, u, v]) => (Math.floor(x) - u) ** 2 + (Math.floor(z) - v) ** 2 <= 16 ** 2);
  }
  function isProtectedSite(realm, x, z, includeCourt = true) {
    if (includeCourt && realm === 'hollow')
      return Math.hypot(x, z) >= D.descent.bedrockRadius || D.descent.seams.some(([u, v]) => (x - u) ** 2 + (z - v) ** 2 <= 9);
    if (includeCourt && immutable(realm)) return true;
    if (areas.includes(realm)) {
      const court = courts[realm];
      // Protect the jumps, glides and floors for later visitors. Hunting
      // is still possible here, just as on the guardian court.
      return includeCourt && (Math.hypot(x - court.x, z - court.z) <= court.radius + 5 || isOrreryLandmark(realm, x, z));
    }
    const course = highwater[realm] || afterglow[realm] || understory[realm];
    if (!course) return false;
    // Keep the guardian floor and the approach to its lock intact, even
    // after the first victory. The court itself offers no sanctuary.
    const arena = course.arena;
    if (includeCourt && arena && Math.hypot(x - arena.x, z - arena.z) <= arena.radius + 6) return true;
    return !!course.vault && Math.hypot(x - course.vault.x, z - course.vault.z) <= 17 ||
      !!course.trial?.some(site => Math.hypot(x - site.x, z - site.z) <= 5);
  }
  function inArena(realm, x, z) {
    const arena = courts[realm] || wardRoutes[realm]?.arena;
    return !!arena && Math.hypot(x - arena.x - .5, z - arena.z - .5) <= arena.radius;
  }
  function district(id, name, biome, landmark, x, z, surface, species) {
    return { id, name, biome, landmark, x, z, rx: 100, rz: 92, enemies: true, surface,
      color: D.items[surface].color, species };
  }
  const districts = {
    home: D.islands, reach: regions,
    ruin: [
      district('devourer', 'The Maw', 'Starlit basalt', 'The Devourer', 0, 0, 'voidRock',
        { name: 'The Devourer', form: 'devourer', colors: ['#342049', '#ff4162', '#100a22', '#ffd775', '#693389'],
          guardian: true, final: true, speed: 0, health: 42000, damage: 1100, loot: {} }),
      { ...district('sunEater', 'Outer orbit', 'Prism track', 'The Sun Eater', D.descent.track, 0, 'voidTile',
        { name: 'Sun Eater', form: 'sunEater', colors: ['#225278', '#65ffeb'], sentinel: true,
          scale: 1.9, speed: 9.5, health: 1500, damage: 0, loot: {} }), count: 1 },
      { ...district('cinders', 'Inner orbit', 'Ash', 'Cinder flock', 0, -9, 'voidGround',
        { name: 'Cinder imp', form: 'imp', colors: ['#a53c58', '#ffa459'], summon: true,
          speed: 4.5, health: 325, damage: 170, loot: {} }), count: D.descent.limit }
    ],
    treasury: [{ id: 'dawnVault', name: 'Dawn Vault', biome: 'Gold', landmark: 'The Solar Reliquary',
      x: 0, z: 0, rx: 20, rz: 20, color: '#ffb75c', surface: 'voidTile' }],
    hollow: D.descent.seams.map(([x, z], i) => ({
      ...district('gallery' + i, 'Gallery ' + (i + 1), 'Basalt', 'Prismatic geode', x, z, 'hollowFloor',
        { name: i % 2 ? 'Basalt crab' : 'Prism bat', form: i % 2 ? 'basaltCrab' : 'prismBat',
          colors: i % 2 ? ['#70486c', '#ff9f50'] : ['#404371', '#72ffde'],
          speed: 3.5, health: 95, damage: 24, loot: { crystal: 1 } }),
      posts: [[x - 7, 21, z + 4], [x + 7, 21, z - 4]], count: 2
    })),
    arena: [{ id: 'sunfall', name: 'Sunfall', biome: 'Golden sand', landmark: 'The fighting ground',
      x: 0, z: 0, rx: 70, rz: 70, color: '#ffc762', surface: 'sandstone' }],
    hub: [{ id: 'orrery', name: 'The Red Eye', biome: 'Astral marble', landmark: 'The Devourer',
      x: 0, z: 0, rx: 70, rz: 70, color: '#cc88ff', surface: 'starMarble' }],
    delta: [
      district('deltaStrings', 'Ruby Narrows', 'Rosewood groves', 'The drowned harp', -84, 79, 'luteWood',
        { name: 'Harp thrush', form: 'wings', colors: ['#b3345b', '#ffc469'], speed: 4.5, health: 450, damage: 180, loot: { luteWood: 4, chord: 1 } }),
      district('deltaPipes', 'The Flutes', 'Reed beds', 'The wind organ', 96, 35, 'reedGold',
        { name: 'Reed weevil', form: 'mite', colors: ['#405f6c', '#ffac41'], speed: 4, health: 520, damage: 206, loot: { reedGold: 6, chord: 1 } }),
      district('deltaBass', 'The Low Choir', 'Basalt pipes', 'The hollow drum', -80, -65, 'organStone',
        { name: 'Drum beetle', form: 'mite', colors: ['#4b245e', '#92ffe5'], speed: 3.8, health: 650, damage: 225, loot: { chord: 3 } }),
      district('deltaCourt', 'The Silent Stage', 'Black amphitheatre', 'The final aria', 0, -144, 'starMarble',
        { name: 'Vesper, the Choir Serpent', area: 'delta', form: 'serpent', colors: ['#80397c', '#ffcb66'], speed: 4,
          health: 16400, damage: 760, loot: { ariaHeart: 1, chord: 18 }, guardian: true, timedShield: true })
    ],
    light: [
      district('strandSpires', 'Sundial Field', 'Chalk prairie', 'The Broken Heliostat', -101, 96,
        'aureoleTurf', { name: 'Giltwing', form: 'wings', colors: ['#e1bb70', '#fff2c2'], speed: 3.7,
          health: 17, damage: 22, loot: { lumenShard: 1 } }),
      district('strandMirrors', 'Sea of Mirrors', 'Pearl terraces', 'The Split Lens', 119, 29,
        'chalkPearl', { name: 'Glassback lynx', form: 'ears', colors: ['#b69774', '#d0edec'], speed: 3.4,
          health: 20, damage: 24, loot: { chalkPearl: 2 } }),
      district('strandMeridian', 'High Meridian', 'Sunstone heights', 'The Meridian Crown', -16, -144,
        'sunstone', { name: 'The Meridian Stag', form: 'antlers', colors: ['#bd8351', '#ffe29b'], speed: 2.9,
          health: 560, damage: 30, loot: { sunAntler: 1, lumenShard: 4 }, guardian: true })
    ],
    dark: [
      district('gloamReeds', 'The Veiled Mere', 'Luminous marsh', 'The Choir Pipes', 90, 105,
        'duskMoss', { name: 'Mire shear', form: 'claws', colors: ['#397c81', '#afd9cd'], speed: 3.4,
          health: 19, damage: 23, loot: { duskMoss: 2 } }),
      district('gloamTeeth', 'The Violet Teeth', 'Basalt karst', 'The Fossil Choir', -107, 29,
        'violetTuff', { name: 'Vesper bat', form: 'wings', colors: ['#847498', '#c7a2d7'], speed: 3.9,
          health: 16, damage: 25, loot: { umberShard: 1 } }),
      district('gloamBelfry', 'The Sunken Belfry', 'Nightstone basin', 'The Last Toll', 42, -131,
        'nightstone', { name: 'The Hollow Bell', form: 'bell', colors: ['#6b5978', '#a7cbd0'], speed: 2.4,
          health: 660, damage: 36, loot: { bellClapper: 1, umberShard: 4 }, guardian: true })
    ],
    glass: [
      district('glassMolt', 'The Molting Shore', 'Salt treads', 'The Shell Midden', -108, 108, 'saltCrust',
        { name: 'Brine fiddler', form: 'claws', colors: ['#c99168', '#feedd1'], speed: 3.2, health: 38, damage: 27, loot: { brineCrystal: 2 } }),
      district('glassPupil', 'Needle Narrows', 'Fulgurated dunes', 'The Needle Eye', 124, 53, 'amberDune',
        { name: 'Needlewing', form: 'wings', colors: ['#ab652f', '#7dcac2'], speed: 4.2, health: 32, damage: 29, loot: { fossilGlass: 3 } }),
      district('glassJaw', 'Saurian Stair', 'Glass fossil beds', 'The Leviathan Jaw', -139, -64, 'fossilGlass',
        { name: 'Ammonite grazer', form: 'claws', colors: ['#599d93', '#f7ce82'], speed: 2.7, health: 50, damage: 34, loot: { brineCrystal: 3 } }),
      district('glassGyre', 'The Last Turn', 'Salt amphitheatre', 'The Stillpoint', 26, -145, 'saltCrust',
        { name: 'The Epoch Scarab', form: 'scarab', colors: ['#366863', '#ffd478'], speed: 3.2,
          health: 1600, damage: 74, loot: { glassHeart: 1, brineCrystal: 8 }, guardian: true })
    ],
    loom: [
      district('loomReeds', 'The Wind Combs', 'Stormgrass ridges', 'The Aeolian Reeds', 103, 108, 'stormTurf',
        { name: 'Shuttle kite', form: 'wings', colors: ['#457482', '#e9bcdc'], speed: 4.1, health: 36, damage: 28, loot: { fulgurite: 2 } }),
      district('loomSelvedge', 'The Selvedge', 'Chalk escarpment', 'The Sky Trellis', -130, 43, 'cloudChalk',
        { name: 'Ridge runner', form: 'ears', colors: ['#72799d', '#ede0b5'], speed: 3.8, health: 42, damage: 33, loot: { stormSlate: 3 } }),
      district('loomSpindle', 'The Spindle Fells', 'Braided ravines', 'The Broken Bobbin', 130, -71, 'stormSlate',
        { name: 'Thunder moth', form: 'wings', colors: ['#535a94', '#acd8e3'], speed: 3.7, health: 46, damage: 30, loot: { fulgurite: 3 } }),
      district('loomEye', 'Eye of the Loom', 'Lightning court', 'The Quiet Hem', -35, -150, 'cloudChalk',
        { name: 'The Tempest Ray', form: 'manta', colors: ['#45456b', '#c1e9f5'], speed: 3.5,
          health: 1750, damage: 78, loot: { stormHeart: 1, fulgurite: 8 }, guardian: true })
    ],
    bloom: [
      district('bloomNectar', 'The Honey Stairs', 'Suspended orchards', 'The Honey Bud', 0, 128, 'orchardTurf',
        { name: 'Orchid mantis', form: 'claws', colors: ['#df6972', '#fff4ce'], speed: 4.5, health: 82, damage: 43, loot: { nectar: 2 } }),
      district('bloomThorn', 'Rosehip Rise', 'Briar forest', 'The Thorn Bud', 128, 128, 'roseBark',
        { name: 'Pollen thief', form: 'wings', colors: ['#a85039', '#ffd96a'], speed: 4.9, health: 75, damage: 49, loot: { roseBark: 4, nectar: 1 } }),
      district('bloomCrown', 'The Sunlit Crown', 'Golden orchard', 'The Crown Bud', -128, 0, 'orchardTurf',
        { name: 'Briar fox', form: 'ears', colors: ['#a53659', '#ffa98d'], speed: 4.7, health: 88, damage: 48, loot: { nectar: 3 } }),
      district('bloomFan', 'The Burning Bough', 'Cloud prairie', 'The Fan of Fire', 0, -128, 'orchardTurf',
        { name: 'The Cinder Peacock', form: 'phoenix', colors: ['#ce456a', '#ffda74'], speed: 4.2,
          health: 2400, damage: 88, loot: { bloomHeart: 1, nectar: 12 }, guardian: true })
    ],
    deep: [
      district('deepMurmur', 'Blue Grotto', 'Spore pools', 'The Murmur', -72, 91, 'mycelium',
        { name: 'Lantern shrimp', form: 'claws', colors: ['#086866', '#64f6bc'], speed: 4.3, health: 90, damage: 46, loot: { nightOpal: 2 } }),
      district('deepVoice', 'The Velvet Forest', 'Mushroom canopy', 'The Overtone', 66, 44, 'inkStone',
        { name: 'Inkwell bat', form: 'wings', colors: ['#562577', '#bd83ef'], speed: 5.1, health: 79, damage: 52, loot: { inkStone: 4, nightOpal: 1 } }),
      district('deepTow', 'The Trembling Strand', 'Opal beds', 'The Undertow', -51, -60, 'mycelium',
        { name: 'Opal crawler', form: 'claws', colors: ['#436697', '#83fff0'], speed: 4.4, health: 96, damage: 48, loot: { nightOpal: 3 } }),
      district('deepCathedral', 'The Hollow Nave', 'Blackstone amphitheatre', 'The Coral Organ', 0, -157, 'inkStone',
        { name: 'The Cathedral Nautilus', form: 'nautilus', colors: ['#7351a4', '#52f0d1'], speed: 3.9,
          health: 2700, damage: 94, loot: { deepHeart: 1, nightOpal: 12 }, guardian: true })
    ],
    ash: [
      district('ashPotters', 'Potters’ Row', 'Ochre foothills', 'The Bottle Kiln', -94, 108, 'fireClay',
        { name: 'Clay burrower', form: 'claws', colors: ['#a73832', '#f6baa2'], speed: 4.6, health: 118, damage: 56, loot: { fireClay: 4 } }),
      district('ashFlue', 'Flue Fields', 'Candle grove', 'The Eight Chimneys', 117, 48, 'redPumice',
        { name: 'Coal bat', form: 'wings', colors: ['#503139', '#fc8545'], speed: 5.2, health: 103, damage: 53, loot: { fireRuby: 2 } }),
      district('ashPit', 'The Shattered Rim', 'Obsidian flows', 'The Hammerfall', -105, -64, 'coalGlass',
        { name: 'Flint jackal', form: 'ears', colors: ['#6c453f', '#efb054'], speed: 4.9, health: 130, damage: 58, loot: { coalGlass: 4, fireRuby: 1 } }),
      district('ashCourt', 'The Open Foundry', 'Volcanic apron', 'The Hearth of Noon', 0, -145, 'redPumice',
        { name: 'The Crucible Ram', form: 'ram', colors: ['#602d38', '#ffab39'], speed: 4.3,
          health: 3150, damage: 102, loot: { ramHeart: 1, fireRuby: 12 }, guardian: true })
    ],
    frost: [
      district('frostDesk', 'Firscript Wood', 'Snow forest', 'The Scriptorium', 87, 115, 'rimeSnow',
        { name: 'Ink hare', form: 'ears', colors: ['#485588', '#fbdafb'], speed: 5.3, health: 110, damage: 52, loot: { silverFir: 4 } }),
      district('frostKeel', 'The Stranded Fleet', 'Glacial tongue', 'The Icebound Ark', -129, 15, 'blueIce',
        { name: 'Ice shear', form: 'claws', colors: ['#5481bb', '#c7fffd'], speed: 4.7, health: 140, damage: 57, loot: { starQuartz: 2 } }),
      district('frostStacks', 'The Open Stacks', 'Snowdrifts', 'The Leaning Library', 100, -74, 'slateGneiss',
        { name: 'Folio moth', form: 'wings', colors: ['#5b4385', '#86e6ff'], speed: 5.1, health: 113, damage: 61, loot: { blueIce: 3, starQuartz: 1 } }),
      district('frostCourt', 'The Reading Room', 'Ice shelf', 'The Midnight Desk', 0, -145, 'blueIce',
        { name: 'The Midnight Owl', form: 'owl', colors: ['#484774', '#87faff'], speed: 4.4,
          health: 3400, damage: 108, loot: { owlHeart: 1, starQuartz: 12 }, guardian: true })
    ],
    cap: [
      district('capDawn', 'Dew Nursery', 'Moss bog', 'The Cradle', -72, 102, 'velvetMoss',
        { name: 'Lantern bat', form: 'wings', colors: ['#371f51', '#73ffcd'], speed: 5, health: 250, damage: 110, loot: { foxFire: 2 } }),
      district('capFlame', 'Firefly Market', 'Red canopy', 'The Parasol', 78, 88, 'capSkin',
        { name: 'Moss lynx', form: 'ears', colors: ['#267264', '#ff8e74'], speed: 5, health: 290, damage: 114, loot: { capSkin: 6 } }),
      district('capWedding', 'The Bridal Walk', 'Spore clouds', 'Wedding Bells', 0, 0, 'capGill',
        { name: 'Veil spider', form: 'claws', colors: ['#56377e', '#effda2'], speed: 5, health: 270, damage: 116, loot: { capGill: 4 } }),
      district('capCourt', 'Court of Sparks', 'Fairy ring', 'Queen’s Dance', 0, -145, 'velvetMoss',
        { name: 'Vela, Queen of Moths', form: 'moth', colors: ['#91345f', '#78ffca'], speed: 4,
          health: 10800, damage: 620, loot: { capHeart: 1, foxFire: 12 }, guardian: true, timedShield: true })
    ],
    bone: [
      district('boneJaw', 'The Grinning Gulf', 'Crackle flats', 'The Open Mouth', 66, 112, 'milkClay',
        { name: 'Glaze crab', form: 'claws', colors: ['#314a96', '#fff1ce'], speed: 5, health: 285, damage: 112, loot: { cinnabar: 2 } }),
      district('boneSpine', 'The Long Wake', 'Kiln hills', 'The Broken Back', -84, 58, 'kilnRock',
        { name: 'Potter fox', form: 'ears', colors: ['#ea6238', '#fff1ce'], speed: 5, health: 255, damage: 119, loot: { blueGlaze: 5 } }),
      district('boneShell', 'The Listening Pit', 'Shell beds', 'Sea’s End', 54, -12, 'blueGlaze',
        { name: 'Shard kite', form: 'wings', colors: ['#23356d', '#ffba38'], speed: 5, health: 265, damage: 116, loot: { whaleBone: 4 } }),
      district('boneCourt', 'The Last Kiln', 'Gilded porcelain', 'Whale Fall', 0, -145, 'boneTile',
        { name: 'Orro, the Kiln Whale', form: 'whale', colors: ['#26449b', '#ffb345'], speed: 4,
          health: 11600, damage: 650, loot: { boneHeart: 1, cinnabar: 12 }, guardian: true, timedShield: true })
    ],
    spire: [
      district('spireReeds', 'The Wind Organ', 'Amber pines', 'The Reed Tower', -96, 105, 'ochreTurf',
        { name: 'Pine marten', form: 'ears', colors: ['#af5624', '#ffe894'], speed: 5.4, health: 205, damage: 89, loot: { amberPine: 4 } }),
      district('spireVanes', 'Sunward Bluff', 'Cloud forest', 'The Weathercock', 110, 66, 'dawnChalk',
        { name: 'Whistling kite', form: 'wings', colors: ['#195162', '#ffae42'], speed: 5.5, health: 180, damage: 96, loot: { stormBrass: 2 } }),
      district('spireBells', 'The Belfry', 'Windstone cliffs', 'The Hour Bell', -96, -64, 'windstone',
        { name: 'Clapper crab', form: 'claws', colors: ['#634d43', '#efaa37'], speed: 4.9, health: 228, damage: 100, loot: { ochreTurf: 4, stormBrass: 1 } }),
      district('spireCourt', 'The Weather Eye', 'Mountain crown', 'The Eight Winds', 0, -145, 'ochreTurf',
        { name: 'The Tempest Roc', form: 'roc', colors: ['#265667', '#ffd55b'], speed: 4.2,
          health: 8400, damage: 510, loot: { spireHeart: 1, stormBrass: 12 }, guardian: true, timedShield: true })
    ],
    ink: [
      district('inkBrush', 'The Brush Garden', 'Reed terraces', 'The Lake Pavilion', 120, 72, 'reedLoam',
        { name: 'Inkwell spider', form: 'claws', colors: ['#382555', '#f49acf'], speed: 5.1, health: 192, damage: 93, loot: { indigoWood: 4 } }),
      district('inkReels', 'The Ribbon Channel', 'Inkstone levees', 'The House of Scrolls', -96, 24, 'inkSand',
        { name: 'Paper wasp', form: 'wings', colors: ['#eee8e8', '#7852a1'], speed: 5.8, health: 184, damage: 98, loot: { irisOpal: 2 } }),
      district('inkMint', 'The Counting House', 'Island arcades', 'The Seal Press', 80, -60, 'inkSlate',
        { name: 'Stencil hare', form: 'ears', colors: ['#585873', '#54dedd'], speed: 5.5, health: 212, damage: 104, loot: { reedLoam: 4, irisOpal: 1 } }),
      district('inkCourt', 'The Last Ripple', 'Slate terrace', 'The Black Pool', 0, -145, 'inkSlate',
        { name: 'The Inkheart Kraken', form: 'kraken', colors: ['#562859', '#46fce2'], speed: 4.2,
          health: 9000, damage: 530, loot: { inkHeart: 1, irisOpal: 12 }, guardian: true, timedShield: true })
    ]
  };
  for (const [id, route] of Object.entries(D.orrery.routes)) {
    names[id] = route.name;
    portalKeys[id] = id + 'Portal';
    courts[id] = { x: 0, z: -144, radius: 39 };
    const [name, form, health, damage] = route.beast;
    const [, stone, wood, leaf, gem] = route.colors;
    districts[id] = route.fauna.map(([animal, form, districtName], i) => {
      const [landmark, x, z] = route.sites[i];
      const material = [id + 'Leaf', id + 'Stem', route.fish[4]][i];
      const surface = [id + 'Ground', id + 'Rock', id + 'Leaf'][i];
      const [hide, trim] = [[wood, leaf], [stone, gem], [leaf, gem]][i];
      return district(id + 'Wild' + i, districtName, D.items[surface].name, landmark, x, z, surface,
        { name: animal, form, colors: [hide, trim, '#221d31', '#fff1d4'], speed: 3.6 + i * .45, health: 470 + i * 75,
          damage: 175 + i * 25, loot: { [id + 'Gem']: i + 1, [material]: i === 2 ? 1 : 3 } });
    });
    districts[id].push(district(id + 'Court', route.court, route.materials[5], name, 0, -144, id + 'Tile',
      { name, form, colors: [stone, gem, '#19162e', leaf, wood], speed: 4, health, damage,
        loot: { [id + 'Heart']: 1, [id + 'Gem']: 18 }, guardian: true, timedShield: true, area: id }));
  }
  // The ID is also the permanent route receipt. Locked entries are previews only.
  const challengers = [
    ['delta', 'Aurex, the Lion of Noon', 'lion', '#aa3829', '#ffcc51', 14800, 720],
    ['rime', 'The Rime Stag', 'stag', '#446294', '#93f7ff', 16100, 765],
    ['wisp', 'Queen of Wasps', 'wasp', '#84395b', '#fff068', 17500, 810],
    ['cairn', 'The Walking Cairn', 'golem', '#436459', '#b1ee9c', 19200, 850],
    ['silk', 'The Widow of Stars', 'spider', '#512d84', '#ff8acf', 20400, 900],
    ['gale', 'Tempest Jackal', 'jackal', '#235486', '#67fcfa', 21900, 960],
    ['rust', 'The Furnace Crab', 'crab', '#a03121', '#ff914b', 23000, 990],
    ['veil', 'The Blind Oracle', 'seer', '#413476', '#efb2ff', 24200, 1050],
    ['thorn', 'Briar Wyrm', 'wyrm', '#205746', '#ebfe78', 26100, 1100],
    ['void', 'The Crownless King', 'king', '#65213f', '#ff5771', 28000, 1200]
  ].map(([id, name, form, body, trim, health, damage]) => ({
    id, locked: !areas.includes(id), species: { name, form, colors: [body, trim], health, damage, guardian: true, timedShield: true, speed: 4 }
  }));
  const practice = Object.keys(districts).filter(key => !circuit.includes(key) && key !== 'ruin').flatMap(origin =>
    districts[origin].filter(d => d.species?.guardian).map(d => ({ id: origin, species: d.species, practice: true })));
  const roster = [...challengers, ...practice];
  function circuitSealed(gate, progress) {
    if (gate.id === 'vault') return !progress.vault;
    if (gate.id === 'devourer') return !challengers.every(({ id }) => progress.clears.includes(id));
    return !!(gate.future || gate.route && !progress.wins.includes(gate.id));
  }
  function opponent(id) {
    const entry = roster.find(e => e.id === id && !e.locked);
    if (!entry) return null;
    return { ...districts.arena[0], id: 'bout-' + id, enemies: true,
      species: { ...entry.species, arena: true, loot: {}, breachRealm: entry.practice ? id : null } };
  }
  function regionsFor(realm) { return districts[realm]; }
  const herald = { x: 0, y: 22, z: 36 };
  const heraldAt = (game, hit) => game.state.realm === 'arena' && D.events.figureAt(game, hit, [herald]);
  const stageLimits = { extent: 112, warning: 83, danger: 93, border: 104, reach: D.C.reach };
  function limitsFor(realm) {
    if (realm === 'hollow') return { extent: 208, warning: 200, danger: 202, border: 205, reach: D.C.reach };
    return immutable(realm) ? stageLimits : realm === 'home' ? D.C : realm === 'reach' ? limits : expeditionLimits;
  }

  // Anchors are kept away from existing treasure, spawn and home geography. The
  // checkpoint pins an alternative anchorage when an older crew built here.
  const gates = {
    ruin: [
      { id: 'landing', name: 'The Red Eye', x: 0, z: 36, destination: { realm: 'hub', gate: 'devourer' }, hint: 'Return to the Orrery.' },
      { id: 'vault', name: 'The Dawn Vault', x: -5, z: 36, destination: { realm: 'treasury', gate: 'landing' }, hint: 'Damage the Devourer during a winning hunt.' }
    ],
    treasury: [{ id: 'landing', name: 'The Solar Stair', x: 0, z: 13, destination: { realm: 'ruin', gate: 'vault' }, hint: 'Return to the entrance sanctuary.' }],
    hollow: [
      { id: 'landing', name: 'Sunwake Ascent', x: 0, z: 150, destination: { realm: 'home', gate: 'underworld' }, hint: 'Return to Sunwake Cay.' },
      { id: 'forgeDepths', name: 'The Molten Stair', x: -95, z: -143, future: true, hint: 'The western descent opens in a future voyage.' },
      { id: 'abyssDepths', name: 'The Glass Chasm', x: 95, z: -143, future: true, hint: 'The eastern descent opens in a future voyage.' }
    ],
    arena: [
      { id: 'cap', name: 'Chrysalis stair', x: -10, z: 47, destination: { realm: 'cap', gate: 'horizon' }, hint: 'Return to the Lanternwild.' },
      { id: 'bone', name: 'Ivory stair', x: 10, z: 47, destination: { realm: 'bone', gate: 'horizon' }, hint: 'Return to the Porcelain Expanse.' },
      { id: 'stars', name: 'The Star Road', x: 0, z: -39, destination: { realm: 'hub', gate: 'landing' }, hint: 'Visit the Orrery of Ruin.' }
    ],
    hub: [
      { id: 'landing', name: 'The Sun Road', x: 0, z: 54, destination: { realm: 'arena', gate: 'stars' }, hint: 'Return to the Colosseum.' },
      ...challengers.map(({ id, locked, species }, i) => {
        const angle = (i + .5) * Math.PI / 5;
        return { id, route: i + 1, angle, name: (i + 1) + ' · ' + (names[id] || species.name),
          x: Math.round(44 * Math.sin(angle)), z: Math.round(44 * Math.cos(angle)) || 0,
          future: locked, destination: locked ? undefined : { realm: id, gate: 'landing' },
          hint: locked ? 'This world is still sealed.' : 'Defeat ' + species.name + ' in the Colosseum.' };
      }),
      { id: 'devourer', name: 'The Devourer', x: 0, z: 0, destination: { realm: 'ruin', gate: 'landing' }, hint: 'Light all ten seals by clearing their worlds.' }
    ],
    delta: [{ id: 'landing', name: 'The Tuning Fork', x: 0, z: 165,
      destination: { realm: 'hub', gate: 'delta' }, hint: 'Return to the Orrery of Ruin.' }],
    home: [
      {
        id: 'departure',
        name: 'The Sundered Causeway',
        x: -257,
        z: 150,
        future: false,
        destination: { realm: 'reach', gate: 'landing' },
        hint: 'Off the southwest shore of Sunwake Cay. Touch the spiral keystone at the foot of the arch.'
      },
      sunwake.gate
    ],
    reach: [
      {
        id: 'landing',
        name: 'Crosswind Landing',
        x: -114,
        z: 205,
        future: false,
        destination: { realm: 'home', gate: 'departure' },
        hint: 'The golden keystone carries you home to the Sundered Causeway.'
      },
      {
        id: 'northDoor',
        name: 'The Hushed Aperture',
        x: -180,
        z: -295,
        future: false,
        destination: { realm: 'dark', gate: 'landing' },
        hint: 'The Equinox expedition key opens this northern crossing to the Gloam Hollows.'
      },
      {
        id: 'eastDoor',
        name: 'The Folded Hour',
        x: 331,
        z: 37,
        future: false,
        destination: { realm: 'light', gate: 'landing' },
        hint: 'The Equinox expedition key turns the two shadows toward the Auroral Strand.'
      }
    ],
    light: [
      { id: 'landing', name: 'First Light', x: -145, z: 137, future: false,
        destination: { realm: 'reach', gate: 'eastDoor' }, hint: 'Return to The Folded Hour in Wayfarer’s Reach.' },
      { id: 'horizon', name: 'The Daybreak Arch', x: -16, z: -160, future: false, guarded: true,
        destination: { realm: 'glass', gate: 'landing' }, hint: 'Defeat the Meridian Stag and turn the Hourglass key to cross the salt.' }
    ],
    dark: [
      { id: 'landing', name: 'Evening Watch', x: 141, z: 137, future: false,
        destination: { realm: 'reach', gate: 'northDoor' }, hint: 'Return to The Hushed Aperture in Wayfarer’s Reach.' },
      { id: 'horizon', name: 'The Midnight Arch', x: 42, z: -147, future: false, guarded: true,
        destination: { realm: 'loom', gate: 'landing' }, hint: 'Defeat the Hollow Bell and turn the Thunderloom key to follow the storm.' }
    ],
    glass: [
      { id: 'landing', name: 'Saltwake Quay', x: -130, z: 158, future: false,
        destination: { realm: 'light', gate: 'horizon' }, hint: 'The curtain of amber dust leads back to the Daybreak Arch.' },
      { id: 'horizon', name: 'The Unwound Hour', x: 26, z: -163, future: false, guarded: true,
        destination: { realm: 'bloom', gate: 'landing' }, hint: 'Beyond the Epoch Scarab, a stair of flowers rises to the Hanging Orchard.' }
    ],
    loom: [
      { id: 'landing', name: 'Shuttlefall', x: 124, z: 159, future: false,
        destination: { realm: 'dark', gate: 'horizon' }, hint: 'The midnight thread leads back to the Midnight Arch.' },
      { id: 'horizon', name: 'The Uncut Thread', x: -35, z: -168, future: false, guarded: true,
        destination: { realm: 'deep', gate: 'landing' }, hint: 'Beyond the Tempest Ray, a deep current sings beneath the Pulse Reef.' }
    ],
    bloom: [
      { id: 'landing', name: 'The Petal Slip', x: 0, z: 192, future: false,
        destination: { realm: 'glass', gate: 'horizon' }, hint: 'The petals drift back through the Unwound Hour.' },
      { id: 'horizon', name: 'The Summer Door', x: 0, z: -146, future: false, guarded: true,
        destination: { realm: 'ash', gate: 'landing' }, hint: 'The Summer key opens the way to the Apricot Caldera.' }
    ],
    deep: [
      { id: 'landing', name: 'The Tidal Porch', x: 0, z: 164, future: false,
        destination: { realm: 'loom', gate: 'horizon' }, hint: 'Ride the hum to the Uncut Thread.' },
      { id: 'horizon', name: 'The Soundless Door', x: 0, z: -176, future: false, guarded: true,
        destination: { realm: 'frost', gate: 'landing' }, hint: 'Turn the Soundless key to reach the Winter Archive.' }
    ],
    ash: [
      { id: 'landing', name: 'Candle Quay', x: 0, z: 170, future: false,
        destination: { realm: 'bloom', gate: 'horizon' }, hint: 'Ride the updraft back to the Summer Door.' },
      { id: 'horizon', name: 'The Smoke Door', x: 0, z: -163, future: false, guarded: true,
        destination: { realm: 'spire', gate: 'landing' }, hint: 'The Smoke key opens the way to the Brass Aerie.' }
    ],
    frost: [
      { id: 'landing', name: 'The Flyleaf', x: 0, z: 170, future: false,
        destination: { realm: 'deep', gate: 'horizon' }, hint: 'Return to the Soundless Door on Pulse Reef.' },
      { id: 'horizon', name: 'The Unwritten Door', x: 0, z: -163, future: false, guarded: true,
        destination: { realm: 'ink', gate: 'landing' }, hint: 'The Unwritten key reveals the Inksea Labyrinth.' }
    ],
    spire: [
      { id: 'landing', name: 'The Windlass', x: 0, z: 170, future: false,
        destination: { realm: 'ash', gate: 'horizon' }, hint: 'Follow the smoke back to the Apricot Caldera.' },
      { id: 'horizon', name: 'The Feather Door', x: 0, z: -172, future: false, guarded: true,
        destination: { realm: 'cap', gate: 'landing' }, hint: 'The Feather key leads to the Lanternwild.' }
    ],
    ink: [
      { id: 'landing', name: 'The First Stroke', x: 0, z: 170, future: false,
        destination: { realm: 'frost', gate: 'horizon' }, hint: 'Follow the ink trail to the Winter Archive.' },
      { id: 'horizon', name: 'The Lacquer Door', x: 0, z: -172, future: false, guarded: true,
        destination: { realm: 'bone', gate: 'landing' }, hint: 'The Lacquer key leads to the Porcelain Expanse.' }
    ],
    cap: [
      { id: 'landing', name: 'The Spore Gate', x: 0, z: 170, future: false,
        destination: { realm: 'spire', gate: 'horizon' }, hint: 'Return to the Brass Aerie.' },
      { id: 'horizon', name: 'The Chrysalis Door', x: 0, z: -172, future: false, guarded: true,
        destination: { realm: 'arena', gate: 'cap' }, hint: 'Enter the Sunfall Colosseum.' }
    ],
    bone: [
      { id: 'landing', name: 'The Potter’s Wheel', x: 0, z: 170, future: false,
        destination: { realm: 'ink', gate: 'horizon' }, hint: 'Return to the Inksea Labyrinth.' },
      { id: 'horizon', name: 'The Ivory Door', x: 0, z: -172, future: false, guarded: true,
        destination: { realm: 'arena', gate: 'bone' }, hint: 'Enter the Sunfall Colosseum.' }
    ]
  };
  const expeditionVaults = [
    { id: 'meridianPin', name: 'The Pilot’s Needle', gate: 'landing', dx: -1, dz: 0,
      hint: 'At Crosswind Landing, descend the notch in the west side of the plinth and look under its rim.' },
    { id: 'gloamLens', name: 'The Night Survey', gate: 'northDoor', dx: 0, dz: -1,
      hint: 'Behind the Hushed Aperture, the northern step conceals the surveyor’s last reading.' },
    { id: 'dawnLens', name: 'The First Hour', gate: 'eastDoor', dx: 1, dz: 0,
      hint: 'At the Folded Hour, follow the eastern rim down into the recess below the dial.' }
  ].map((vault) => {
    const gate = gates.reach.find(g => g.id === vault.gate);
    return { ...vault, x: gate.x + vault.dx * 3, z: gate.z + vault.dz * 3, loot: { [vault.id]: 1 } };
  });
  const expeditionFinds = expeditionVaults.map(v => v.id);
  const boundRelics = ['underworldKey', 'wayfinder', 'bloomKey', 'deepKey', ...D.legends, ...D.afterglowLegends, 'tideSeal', 'starSeal', 'rootSeal', 'reachKey', ...expeditionFinds, 'expeditionKey',
    ...Object.values(wardRoutes).flatMap(f => [...f.keyFinds, f.key, ...f.wardFinds, f.writ])];
  const caches = {
    ruin: [], hollow: [],
    treasury: [
      { id: 'solarKey', name: 'The Solar Reliquary', x: 0, z: -8, loot: { underworldKey: 1 }, hint: 'Under the rising sun.' },
      { id: 'dawnPearls', name: 'Dawn pearls', x: -9, z: 0, loot: { pearl: 30, crystal: 15 }, hint: 'The western niche.' },
      { id: 'dawnLight', name: 'First rays', x: 9, z: 0, loot: { gemheartLamp: 12, voidMeal: 16 }, hint: 'The eastern niche.' }
    ],
    arena: [], hub: [],
    delta: [
      { id: 'lostVerse', name: 'The Lost Verse', x: -84, z: 79, loot: { galeBronze: 6, chord: 10, lyreLamp: 4 },
        hint: 'West of the landing, dive between the two lowest strings of the red harp.' },
      { id: 'highNote', name: 'High Note', x: 96, z: 35, loot: { irisGlass: 6, tuningBow: 1 },
        hint: 'Climb the golden keys on the east bank. Look down the mouth of the tallest flute.' },
      { id: 'drumSkin', name: 'Behind the Beat', x: -80, z: -65, loot: { chorusStew: 8, starMarble: 40, chord: 16 },
        hint: 'Find the drum northwest of the crossroads. The loose seam faces the sunset.' },
      { id: 'rest', name: 'A Rest in the Score', x: 114, z: -97, loot: { deltaPortal: 2, scoreTile: 40, lyreLamp: 6 },
        hint: 'Follow the broken staff northeast. Look behind the last note from the east.' },
      { id: 'coda', name: 'The Coda', x: 0, z: 0, requires: ['lostVerse', 'highNote', 'drumSkin', 'rest'],
        loot: { pocketOrgan: 1, lyreLamp: 8, chord: 24 },
        hint: 'Recover the four scores, then follow the keyboard to the golden tuning fork at 0, 0.' }
    ],
    home: [
      {
        id: 'tideSeal',
        name: 'The Keel Bell',
        x: -374,
        z: 121,
        hint: 'Sail west from Sunwake’s Listening Shell, just south of the western islet. Dive between the two turquoise fins and follow the chalk stripe under the arch.',
        loot: { tideSeal: 1 }
      },
      {
        id: 'starSeal',
        name: 'The Stargazer’s Watch',
        x: 205,
        z: -308,
        hint: 'Off the southwest corner of Saffron Atoll, a tilted brass sight rises above the sea. Look behind its lower lens.',
        loot: { starSeal: 1 }
      },
      {
        id: 'rootSeal',
        name: 'The Drifting Orchard',
        x: -246,
        z: -291,
        hint: 'East of Mossbell’s southern shore, three driftwood spars cradle a small orchard. Dive under the orchard’s stern.',
        loot: { rootSeal: 1 }
      }
    ],
    reach: [
      {
        id: 'reachFenCache',
        name: 'The Last Lamplighter',
        x: -33,
        z: 90,
        hint: 'Look under the last lamp at the raised causeway.',
        loot: { blueSalt: 5, torch: 4 }
      },
      {
        id: 'reachCopperCache',
        name: 'The Noon Register',
        x: 202,
        z: 109,
        hint: 'Find the small service door under the teeth of the Sun Escapement.',
        loot: { sunOpal: 5, copper: 3 }
      },
      {
        id: 'reachPinesCache',
        name: 'The Weaver’s Lunch',
        x: -199,
        z: -113,
        hint: 'Follow the warp of the Needle Loom to the wooden gallery above the forest floor.',
        loot: { redwood: 8, waxleaf: 6 }
      },
      {
        id: 'reachCrownCache',
        name: 'The Kilnkeeper’s Ledger',
        x: 7,
        z: -238,
        hint: 'Beyond the Nine Kilns, the mine descends to a lamp beneath the oldest chimney.',
        cave: true,
        loot: { sunOpal: 8, iron: 4 }
      },
      {
        id: 'reachGlassCache',
        name: 'Atlas of Echoes',
        x: 236,
        z: -153,
        hint: 'Follow the pale seam beneath the Broken Orrery. In its deepest chamber a navigator left the original star chart.',
        cave: true,
        loot: { starChart: 1, blueSalt: 6 }
      },
      ...expeditionVaults
    ],
    light: [
      { id: 'strandHeliostat', name: 'The Clockmaker’s Tin', x: -96, z: 75,
        hint: 'In Sundial Field, look under the fractured dial, between its two gold uprights.', loot: { lumenShard: 4, copper: 3 } },
      { id: 'strandLens', name: 'The Glazier’s Measure', x: 127, z: 12,
        hint: 'Walk through the broken lens in the pearl terraces and look inside its base.', loot: { chalkPearl: 6, sunDisk: 4 } }
    ],
    dark: [
      { id: 'gloamPipes', name: 'The Chorister’s Box', x: 87, z: 82,
        hint: 'Listen at the stepped choir pipes. A sheltered box rests beneath the tallest pipe.', loot: { umberShard: 4, iron: 3 } },
      { id: 'gloamChoir', name: 'The Last Echo', x: -119, z: 13,
        hint: 'In the Violet Teeth, stand beneath the fossil ribs and inspect the altar.', loot: { duskMoss: 6, eclipseTile: 4 } }
    ],
    glass: [
      { id: 'glassScute', name: 'The First Molt', x: -108, z: 108,
        hint: 'At the Shell Midden, enter beneath the spiral from the south. The keeper hid a scute below the inner lip.', loot: { glassScute: 1 } },
      { id: 'glassEye', name: 'The Amber Pupil', x: 124, z: 53,
        hint: 'Follow the amber dunes east to a needle of glass. Take the narrow stair under its eye.', loot: { glassEye: 1 } },
      { id: 'glassTooth', name: 'The Last Molar', x: -139, z: -64,
        hint: 'At Saurian Stair, walk between the ribs of the beached leviathan. Its jaw shelters a coffer.', loot: { glassTooth: 1 } },
      { id: 'glassFoam', name: 'The Briner’s Pay', x: -151, z: 50, mine: true,
        hint: 'Find the twin green lamps between the Molting Shore and Saurian Stair. Follow the marked ramp east past the miners’ fossil cutting.', loot: { brineCrystal: 9, glassBricks: 12 } },
      { id: 'glassNoon', name: 'The Buried Noon', x: 87, z: -87, mine: true,
        hint: 'Northeast of the pans, two wick lamps mark a brine shaft. Pass its short side drift and search the paying seam.', loot: { fossilMosaic: 12, brineLamp: 2 } }
    ],
    loom: [
      { id: 'loomReed', name: 'The Singing Reed', x: 103, z: 108,
        hint: 'At the Wind Combs, follow the lowest singing pipe to the coffer among its roots.', loot: { loomReed: 1 } },
      { id: 'loomComb', name: 'The Weft Comb', x: -130, z: 43,
        hint: 'Head west across the ravines to the Sky Trellis. Descend the south stair beneath its crossbeam.', loot: { loomComb: 1 } },
      { id: 'loomSpool', name: 'The Widow’s Spool', x: 130, z: -71,
        hint: 'Find the Broken Bobbin in the Spindle Fells. Its hollow axle opens south.', loot: { loomSpool: 1 } },
      { id: 'loomGale', name: 'The Kitewright’s Wages', x: 200, z: 21,
        hint: 'From the Wind Combs walk east along the cliffs. The easternmost wind harp keeps the kitewright’s wages.', loot: { fulgurite: 9, stormBrick: 12 } },
      { id: 'loomHem', name: 'The Secret Hem', x: -152, z: -106,
        hint: 'Climb the northwestern chalk ridge. Slip under the little trellis at the loose end of its threads.', loot: { brocadeTile: 12, stormLantern: 2 } }
    ],
    bloom: [
      { id: 'bloomHive', name: 'The Absent Queen', x: 78, z: 140,
        hint: 'Halfway from Honey to Thorn, look southeast for a giant beehive striped with gold. The entrance is on the south.', loot: { nectar: 12, roseCake: 2 } },
      { id: 'bloomNest', name: 'A Bird’s Ransom', x: 116, z: 52,
        hint: 'North of the Thorn Bud, search the northwest lip of the next orchard for a nest with three opal eggs.', loot: { sunSilk: 3, blossomTile: 8 } },
      { id: 'bloomComb', name: 'Wax and Wane', x: -116, z: -116,
        hint: 'Southwest of the Burning Bough lies a low garden. Find the hollow hive in its southeast corner.', loot: { roseCake: 3, orchidLamp: 4 } }
    ],
    deep: [
      { id: 'deepPearl', name: 'The Open Oyster', x: -120, z: 57,
        hint: 'Northwest of the Murmur, two purple shells lie open at the foot of the giant caps. Slip under the upper lip.', loot: { lunarPearl: 3, kelpPie: 2 } },
      { id: 'deepLure', name: 'The Angler’s Lure', x: 121, z: -15,
        hint: 'Northeast of the Overtone, a great jaw gapes south. Walk past the fangs toward the lure.', loot: { nightOpal: 14, reefBrick: 12 } },
      { id: 'deepChime', name: 'The Little Bell', x: -99, z: -118,
        hint: 'Southwest of the Hollow Nave, look for the twin valves of a giant oyster. A coffer rests where its pearl once grew.', loot: { kelpPie: 3, orchidLamp: 4 } }
    ],
    ash: [
      { id: 'ashHorn', name: 'The Potter’s Call', x: -94, z: 108, loot: { ashHorn: 1 },
        hint: 'Northwest of Candle Quay, enter the round kiln through its southern firebox.' },
      { id: 'ashBellows', name: 'A Lost Breath', x: 117, z: 48, loot: { ashBellows: 1 },
        hint: 'East of the crater, take the stair between the eight flues into the stoke room.' },
      { id: 'ashBrand', name: 'The Maker’s Mark', x: -105, z: -64, loot: { ashBrand: 1 },
        hint: 'Northwest of the crater look for a giant hammer. Go up its south stair to the anvil.' },
      { id: 'ashEmbers', name: 'Fire in the Belly', x: 0, z: 0, loot: { fireRuby: 10, rubyLamp: 3 },
        hint: 'Find the vents at the heart of the crater. Follow the tile stripe down between them.' },
      { id: 'ashReliquary', name: 'The Last Firing', x: 139, z: -102, loot: { smokeBoards: 24, sunTile: 16 },
        hint: 'Far northeast of the chimneys stands a second, sunken kiln. Descend beneath its dome.' }
    ],
    frost: [
      { id: 'frostQuill', name: 'The First Word', x: 87, z: 115, loot: { frostQuill: 1 },
        hint: 'East of the Flyleaf, walk under the open book rising over the firs.' },
      { id: 'frostMap', name: 'Uncharted Waters', x: -129, z: 15, loot: { frostMap: 1 },
        hint: 'On the western glacier, board the ship from the south and descend into its hold.' },
      { id: 'frostSeal', name: 'The Final Impression', x: 100, z: -74, loot: { frostSeal: 1 },
        hint: 'Climb between the leaning book stacks on the northeastern bank. Search the upper gallery.' },
      { id: 'frostUnder', name: 'The Undertitle', x: 0, z: 0, loot: { starQuartz: 10, snowLamp: 3 },
        hint: 'Beneath the central ice arch a line of stars descends beneath the glacier.' },
      { id: 'frostAlmanac', name: 'The Winter Almanac', x: -143, z: -96, loot: { firBoards: 24, starTile: 16 },
        hint: 'North of the ark, an open book marks a buried reading room. Enter from the south.' }
    ],
    cap: [
      { id: 'capDrop', name: 'A Sip of Dawn', x: -72, z: 102, loot: { capDrop: 1, capDew: 2 },
        hint: 'Follow the left fork up from the Spore Gate. Look inside the cup on the west cap.' },
      { id: 'capWing', name: 'A Borrowed Flame', x: 78, z: 88, loot: { capWing: 1, capDew: 2 },
        hint: 'Take the right fork up to the market under a striped parasol.' },
      { id: 'capVeil', name: 'A Wedding in Rain', x: 0, z: 0, loot: { capVeil: 1, capDew: 2 },
        hint: 'Walk north from either canopy to the tall bridal arch where the two paths meet.' },
      { id: 'capSeed', name: 'The Sleeping Seed', x: -146, z: 48, loot: { capTile: 24, capLamp: 4 },
        hint: 'From the west cup follow the narrow spur out to a closed bud.' },
      { id: 'capNest', name: 'Midnight Picnic', x: 136, z: -26, loot: { foxFire: 12, capSkin: 24 },
        hint: 'North of the market a second parasol shelters a picnic high above the bog.' }
    ],
    bone: [
      { id: 'boneTooth', name: 'The First Bite', x: 66, z: 112, loot: { boneTooth: 1, boneDew: 2 },
        hint: 'At the southeastern jaws take the south stair. Turn east at the gold seam.' },
      { id: 'boneDisc', name: 'A Slipped Disc', x: -84, z: 58, loot: { boneDisc: 1, boneDew: 2 },
        hint: 'West of the road go under the long spine. Turn west at the bottom of the south stair.' },
      { id: 'bonePearl', name: 'Song in a Shell', x: 54, z: -12, loot: { bonePearl: 1, boneDew: 2 },
        hint: 'Beneath the giant shell northeast of centre take the south stair, then east.' },
      { id: 'boneHull', name: 'The Belly of the Ship', x: -151, z: -46, loot: { boneTile: 24, boneLamp: 4 },
        hint: 'Northwest beyond the spine, descend between the ribs, then turn west.' },
      { id: 'boneEye', name: 'The Lost Eye', x: 156, z: 38, loot: { cinnabar: 12, blueGlaze: 24 },
        hint: 'Find the second skull on the far eastern flats. Turn east below its teeth.' }
    ],
    spire: [
      { id: 'spireReed', name: 'The First Note', x: -96, z: 105, loot: { spireReed: 1 },
        hint: 'Take the west bridge from the Windlass. Climb the spiral stair to the tall organ pipes.' },
      { id: 'spireVane', name: 'Turning Point', x: 110, z: 66, loot: { spireVane: 1 },
        hint: 'Cross to the eastern bluff. Circle the tower to reach the golden weathercock.' },
      { id: 'spireBell', name: 'The Thirteenth Hour', x: -96, z: -64, loot: { spireBell: 1 },
        hint: 'Follow the western bridge north. Wind up the tallest stair to the lip of the bell.' },
      { id: 'spireLoft', name: 'Last Watch', x: 0, z: 85, loot: { stormBrass: 10, spireLamp: 3 },
        hint: 'On the centre span south of the Gallery, climb the little watchtower.' },
      { id: 'spireNest', name: 'The Empty Nest', x: 167, z: 25, loot: { pineBoards: 24, compassTile: 16 },
        hint: 'Glide northeast from the weathercock or climb the south slope of the lonely eastern crag.' }
    ],
    ink: [
      { id: 'inkPen', name: 'The Missing Nib', x: 120, z: 72, loot: { inkPen: 1 },
        hint: 'On the third canal southeast of the Gallery, swim to the west face of the Lake Pavilion. Follow the lamps.' },
      { id: 'inkScroll', name: 'The Blank Scroll', x: -96, z: 24, loot: { inkScroll: 1 },
        hint: 'Follow the third canal west. A pair of lamps below the House of Scrolls marks a passage east.' },
      { id: 'inkStamp', name: 'Counterfeit', x: 80, z: -60, loot: { inkStamp: 1 },
        hint: 'On the second canal northeast of the Gallery, look for twin lamps west of the Seal Press.' },
      { id: 'inkMirror', name: 'The Drowned Mirror', x: 55, z: 22, loot: { irisOpal: 10, inkLamp: 3 },
        hint: 'On the first canal southeast of the Gallery, swim east through the lit arch.' },
      { id: 'inkWhale', name: 'The Whale’s Signature', x: -150, z: -96, loot: { inkBoards: 24, nautilusTile: 16 },
        hint: 'On the fourth canal northwest of the Gallery, enter the westbound passage below the last pavilion.' }
    ]
  };
  const approaches = {
    sundial: 'From the south, climb north, turn east across the hand and head south to the tip.',
    bearDen: 'Enter between the sleeping bear’s front paws on the south side. Look behind the ice teeth.',
    bounce: 'Start on the low honeycomb in the west. Jump east up three tall steps. Release Jump to settle on each one.',
    aquifer: 'Dive under the layered roof. Follow the jade lamps north through the submerged arch.',
    loom: 'Start at the southwest foot of the loom. Follow the zigzag thread to the east end. Drop onto pink silk to return.',
    glide: 'Walk up the western ramp. Face east, run off the lip and hold Jump to glide to the red kite.',
    furnace: 'Enter through the south pipe. Follow the cool rivets to the back, avoiding the orange seams.',
    reflection: 'Two towers share a staircase. At the fork follow the violet lamps to the western mirror.',
    thicket: 'Slip between the roots in the east. Follow the trail of healing petals around the bud.',
    dive: 'Dive between the two pylons to the bottom of the pool.',
    stair: 'Climb from the west. Look just below the top step.',
    igloo: 'Find the low door facing north and search inside the dome.',
    burrow: 'Descend the trench from the south and follow the tunnel.',
    maze: 'Enter from the east. The gaps in the next two walls face north and west.',
    flower: 'Climb the broad leaves from the south to the centre of the flower.',
    helix: 'Follow the square spiral clockwise from the southwest corner.',
    bridge: 'Cross from the west and look under the eastern end of the span.'
  };
  for (const [id, route] of Object.entries(D.orrery.routes)) {
    gates[id] = [{ id: 'landing', name: route.name + ' landing', x: 0, z: 165,
      destination: { realm: 'hub', gate: id }, hint: 'Return to the Orrery of Ruin.' }];
    const prizes = [
      { [id + 'Gem']: 12, [id + 'Lamp']: 4 },
      { [id + 'Meal']: 8, [id + 'Tile']: 48 },
      { [id + 'Portal']: 2, [id + 'Gem']: 8 },
      { [id + 'Bow']: 1, [id + 'Lamp']: 8, [id + 'Gem']: 24 }
    ];
    caches[id] = route.sites.map(([name, x, z, structure], i) => ({
      id: id + 'Find' + i, x, z, name, structure, loot: prizes[i],
      hint: approaches[structure] || 'Find the other three treasures, then search beneath the great emblem.',
      ...(i === 3 ? { requires: [0, 1, 2].map(n => id + 'Find' + n) } : {})
    }));
  }
  // New key parts lie inside the old protected plinths, clear of existing edits.
  for (const { origin, keyFinds } of [...Object.values(solstice), ...Object.values(afterglow), ...Object.values(understory)]) {
    for (const [i, id] of keyFinds.entries()) {
      const gate = gates[origin][i], dx = i ? 1 : -1;
      const treasure = caches[origin][i];
      caches[origin].push({ id, name: D.items[id].name, gate: gate.id, x: gate.x + 3 * dx, z: gate.z, dx, dz: 0,
        requires: i ? [keyFinds[0], treasure.id] : [treasure.id], loot: { [id]: 1 },
        hint: 'Find ' + treasure.name + ' first. ' + (i ? 'After the crew wins, take the east' : 'Take the west') +
          ' stair under ' + gate.name + '.' });
    }
  }
  // Survey entrances and receipt IDs stay fixed across checkpoints. Each return trip
  // follows a field clue from the side room to a different part of the working.
  const surveys = {
    light: [
      { id: 'heliostatWorks', name: 'Heliostat Works', x: -159, z: 114,
        hint: 'Find the twin amber lamps west of Sundial Field. The loading ramp runs east.',
        side: 'Counterweight Store', vault: 'The Master Dial',
        sideHint: 'At the first fork take the short southern gallery. Search the benches where the weights were tended.',
        vaultHint: 'Return to the main descent. Beyond the dial hall, follow the gold stripe past the mineral cutting face.' },
      { id: 'pearlFoundry', name: 'Pearlglass Foundry', x: 61, z: 47,
        hint: 'Cross the inlet west of the Split Lens. Twin lamps on pearl pillars flank the slope.',
        side: 'Annealing Ledger', vault: 'The Lost Spectrum',
        sideHint: 'The little annealing room is reached by the southern fork above the main furnace.',
        vaultHint: 'In the deep mirror hall follow the northern branch. Bring the loupe to read the colour trapped in the glass.' },
      { id: 'saltAqueduct', name: 'The Dry Aqueduct', x: -186, z: -66,
        hint: 'Walk northwest of Sundial Field to the two survey lamps on the chalk shelf.',
        side: 'Sluice Keeper’s Roll', vault: 'The Last Water Clock',
        sideHint: 'Take the side channel below the entrance and look beyond the stone water line.',
        vaultHint: 'Follow the dry flume through the deep hall and across its divided channel. Inspect the clock with your loupe.' },
      { id: 'parallax', name: 'Parallax Observatory', x: 110, z: -116,
        hint: 'Search north of the Sea of Mirrors, east of High Meridian. Follow the paired survey lights underground.',
        side: 'The Lens Inventory', vault: 'The Parallax Ephemeris',
        sideHint: 'Follow the upper fork north before the main ramp doubles back beneath you.',
        vaultHint: 'Beyond the suspended lens, take the striped passage. The last chart combines all three earlier observations.' }
    ],
    dark: [
      { id: 'reedChoir', name: 'Reed Choir Works', x: 32, z: 123,
        hint: 'Walk west from the Veiled Mere to the two blue lamps above a descending tunnel.',
        side: 'Reed Cutter’s Ledger', vault: 'The First Chord',
        sideHint: 'Follow the short southern fork to the benches where the organ reeds were cut.',
        vaultHint: 'Return to the downward ramp. Pass the row of stone pipes and trace the violet stripe to the choir loft.' },
      { id: 'boneKiln', name: 'The Bone Kilns', x: -165, z: 47,
        hint: 'West of the Violet Teeth, two blue lamp posts mark the kiln descent.',
        side: 'The Clay Impression', vault: 'The Fired Canticle',
        sideHint: 'Before reaching the kilns branch south. The tally lies beyond the benches in the drying room.',
        vaultHint: 'Take the marked passage beyond the deep firing chamber. Sound the echo fork inside the reliquary.' },
      { id: 'siltEngine', name: 'Silt Engine House', x: -170, z: -105,
        hint: 'Find the paired lamps northwest of the Violet Teeth, below the broken volcanic rim.',
        side: 'The Pump Register', vault: 'The Low Harmonic',
        sideHint: 'The short side tunnel opens into the old valve room beside the settling trench.',
        vaultHint: 'Cross the narrow floor of the pump hall and follow the dark rails to the engine. Bring the echo fork.' },
      { id: 'nightArchive', name: 'The Night Archive', x: 125, z: -89,
        hint: 'Start east of the Sunken Belfry. Look for two lights on the slope above the northeastern marsh.',
        side: 'The Wax Catalogue', vault: 'The Unbroken Chorus',
        sideHint: 'Before the main passage turns south, follow the north fork to the cataloguing shelves.',
        vaultHint: 'Below the great resonator, the marked winding gallery leads to a score deciphered with all three earlier songs.' }
    ]
  };
  for (const [realm, list] of Object.entries(surveys)) {
    const tool = realm === 'light' ? 'facetLoupe' : 'echoFork';
    for (const [i, survey] of list.entries()) {
      survey.record = survey.id + 'Record';
      const sketch = survey.id + 'Sketch';
      caches[realm].push({
        id: sketch, survey: survey.id, name: survey.side, hint: survey.sideHint,
        loot: { [realm === 'light' ? 'chalkPearl' : 'violetTuff']: 4, torch: 3 }
      }, {
        id: survey.record, survey: survey.id, name: survey.vault, hint: survey.vaultHint,
        requires: [sketch, ...(i === 3 ? list.slice(0, 3).map(s => s.record) : [])],
        tool: i ? tool : null,
        loot: { [realm === 'light' ? 'lumenShard' : 'umberShard']: 3, [realm === 'light' ? 'sunDisk' : 'eclipseTile']: 4 }
      });
    }
  }
  // Both key fragments occupy existing protected gate foundations, including in upgraded worlds.
  for (const frontier of Object.values(frontiers)) {
    const realm = frontier.origin, light = realm === 'light';
    for (const [i, id] of frontier.keyFinds.entries()) {
      const gate = gates[realm][i];
      caches[realm].push({ id, name: D.items[id].name, gate: gate.id, x: gate.x, z: gate.z + 3, dx: 0, dz: 1,
        requires: i ? [frontier.keyFinds[0], surveys[realm][1].record] : [surveys[realm][0].record],
        hint: i ? 'Carry the first fragment and the ' + (light ? 'Lost Spectrum' : 'Fired Canticle') +
          ' reading into the defeated guardian’s precinct. Descend under the southern rim of its plinth.'
          : 'Record ' + (light ? 'the Master Dial' : 'the First Chord') +
            ' in the first survey. Return to the arrival arch and search beneath the southern stair.',
        loot: { [id]: 1 } });
    }
  }
  // Restoring each surface landmark gives the whole crew a permanent field station.
  const settings = { light: ['North', 'East', 'South', 'West'], dark: ['Low C', 'E-flat', 'G', 'High C'] };
  const fieldworks = {
    strandHeliostat: { name: 'Heliostat forge', stations: ['bench', 'forge'],
      stages: [{ sunstone: 18, redwoodBoards: 8 }, { iron: 4, lumenShard: 8, sunDisk: 4 }] },
    strandLens: { name: 'Glaziers’ mess', stations: ['campfire', 'rangeStove'],
      stages: [{ chalkPearl: 16, glass: 8 }, { dawnKoi: 3, lanternBean: 6, copper: 3 }] },
    gloamPipes: { name: 'Mere cookhouse', stations: ['campfire', 'rangeStove'],
      stages: [{ nightstone: 16, redwoodBoards: 8 }, { veilEel: 3, emberBeet: 6, iron: 3 }] },
    gloamChoir: { name: 'Resonance workshop', stations: ['bench', 'forge'],
      stages: [{ violetTuff: 18, rope: 6 }, { umberShard: 8, eclipseTile: 4, iron: 4 }] }
  };
  const cometFox = {
    name: 'Comet fox', form: 'comet', roamer: true, scale: 1.8, colors: ['#b43256', '#ffda6a'],
    speed: 32, health: 4200, damage: 118, loot: { cometHearth: 1 }
  };
  function habitatsFor(realm) {
    const districts = regionsFor(realm);
    if (realm === 'ash' || realm === 'frost') {
      return [...districts, { id: realm + 'Comet', x: 0, z: 12, species: cometFox, enemies: true, count: 1 }];
    }
    if (understory[realm]) {
      // The ordinary wildlife follows the land. These additional posts
      // follow the canopy or the passages instead of the ground below/above.
      const sites = caches[realm].filter(c => !c.gate);
      const posts = realm === 'cap'
        ? sites.map(({ x, z }, i) => [x, understory.cap.heights[i] + 1, z - 10])
        : understory.bone.tunnels.map(([a, b]) => [
          Math.round((sites[a].x + sites[b].x) / 2), 16, Math.round((sites[a].z + sites[b].z) / 2)
        ]);
      return [...districts, ...posts.map(([x, y, z], i) => ({
        ...districts[i % 3], x, z, id: realm + 'Trail' + i, posts: [[x, y, z]], count: 1
      }))];
    }
    if (afterglow[realm]) {
      const spire = realm === 'spire';
      const species = {
        name: spire ? 'Brass skimmer' : 'Quill skimmer', form: 'skimmer', roamer: true, scale: 1.95,
        colors: spire ? ['#5a3430', '#ffcc6d'] : ['#292848', '#ad7aff'],
        speed: 28, health: 6000, damage: 245, loot: { skimmerMobile: 1 }
      };
      return [...districts, { id: realm + 'Skimmer', x: 0, z: 12, species, enemies: true, count: 1 }];
    }
    if (realm !== 'light' && realm !== 'dark') return districts;
    const creatures = districts.filter(r => !r.species.guardian);
    const extra = surveys[realm].flatMap((survey, i) => {
      const district = creatures[i % creatures.length];
      return ['approach', 'depths'].map(layer => ({
        ...district, id: survey.id + '-' + layer, surveyId: survey.id, layer,
        x: survey.x, z: survey.z, count: layer === 'depths' ? 3 : 4
      }));
    });
    return [...districts, ...extra];
  }
  const sacredRadius = 8;
  function gateProtects(gate, x, z) {
    return (gate.x - x) ** 2 + (gate.z - z) ** 2 <= sacredRadius ** 2 ||
      gate.id === sunwake.gate.id && sunwake.approach(x, z);
  }
  // The four pinned offshore offsets predate the fixed island gate.
  const homeSites = [gates.home[0], ...caches.home];
  function homeGates(layout) {
    const [causeway, underworld] = gates.home;
    const [dx, dz] = layout?.[0] || [0, 0];
    return [{ ...causeway, x: causeway.x + dx, z: causeway.z + dz }, underworld];
  }
  // The existing fixed sites occupy small reserves that cannot host a new
  // salvage wreck, even when an active base sends it well past its first berth.
  const soundings = typeof module === 'object' ? require('./soundings.js') : window.EWSoundings;
  const oldReserves = soundings.sites(0, () => ({ h: 0 }));
  function openWater(x, z, preceding) {
    if (Math.hypot(x, z) >= D.C.warning - 24) return false;
    if (preceding.some((p) => Math.hypot(p.x - x, p.z - z) < 34)) return false;
    if (oldReserves.some((p) => Math.hypot(p.x - x, p.z - z) < 34)) return false;
    if (D.sky.sites.some((p) => Math.abs(x - p.x) < p.rx + 70 && Math.abs(z - p.z) < p.rz + 70))
      return false;
    if (D.islands.some((p) => Math.hypot((p.x - x) / (p.rx + 14), (p.z - z) / (p.rz + 14)) < 1.07))
      return false;
    return !D.islets.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 15);
  }
  function validHomeLayout(layout) {
    if (!Array.isArray(layout) || layout.length !== homeSites.length) return false;
    const occupied = [];
    return layout.every((pair, i) => {
      if (
        !Array.isArray(pair) ||
        pair.length !== 2 ||
        !pair.every((v) => Number.isInteger(v) && v % 24 === 0 && Math.abs(v) <= 1920)
      )
        return false;
      const x = homeSites[i].x + pair[0],
        z = homeSites[i].z + pair[1];
      if (!openWater(x, z, occupied)) return false;
      occupied.push({ x, z });
      return true;
    });
  }
  function editedFootprint(edits, radius) {
    // Only a few neighbouring buckets need checking per candidate, independent
    // of the total number of voxel edits in an established camp.
    const used = new Map();
    for (const [key, entries] of Object.entries(edits)) {
      const columns = new Set(entries.map(([index]) => index % 256));
      const [cx, cz] = key.split(',').map(Number);
      used.set(
        key,
        [...columns].map((n) => [cx * 16 + (n % 16), cz * 16 + Math.floor(n / 16)])
      );
    }
    return (x, z) => {
      for (let cx = Math.floor((x - radius) / 16); cx <= Math.floor((x + radius) / 16); cx++) {
        for (let cz = Math.floor((z - radius) / 16); cz <= Math.floor((z + radius) / 16); cz++) {
          if (used.get(cx + ',' + cz)?.some(([px, pz]) => Math.abs(px - x) <= radius && Math.abs(pz - z) <= radius))
            return true;
        }
      }
      return false;
    };
  }
  function homeLayout(edits = {}, bases = [], positions = []) {
    const obstructed = editedFootprint(edits, 10);
    const reserved = [];
    return homeSites.map((site) => {
      // Prefer the original anchorage, then contiguous rings out across the
      // existing chart. The four independently chosen offsets are persisted.
      for (let ring = 0; ring <= 80; ring++)
        for (let k = -ring; k <= ring; k++) {
          const offsets =
            ring === 0
              ? [[0, 0]]
              : [
                  [k, -ring],
                  [k, ring],
                  ...(Math.abs(k) < ring
                    ? [
                        [-ring, k],
                        [ring, k]
                      ]
                    : [])
                ];
          for (const [i, j] of offsets) {
            const dx = i * 24,
              dz = j * 24,
              x = site.x + dx,
              z = site.z + dz;
            if (
              !openWater(x, z, reserved) ||
              bases.some((p) => Math.hypot(p.x - x, p.z - z) < 85) ||
              positions.some(p => Math.hypot(p.x - x, p.z - z) < 12) ||
              obstructed(x, z)
            )
              continue;
            reserved.push({ x, z });
            return [dx, dz];
          }
        }
      throw new Error('No clear anchorage for the Wayfarer survey sites');
    });
  }
  // Open water inside the Sundial–Mossbell–Saffron triangle. A migrated world
  // can move the shoal away from existing camps without moving its survey sites.
  const eventRadius = 36;
  const berths = [];
  for (let dx = -120; dx <= 120; dx += 24) {
    for (let dz = -144; dz <= 144; dz += 24) berths.push([-104 + dx, -656 + dz]);
  }
  const distance = ([x, z]) => Math.hypot(x + 104, z + 656);
  berths.sort((a, b) => distance(a) - distance(b));
  function validEventSite(site, layout) {
    if (!Array.isArray(site) || site.length !== 2) return false;
    const [x, z] = site;
    return berths.some(([bx, bz]) => bx === x && bz === z) && homeSites.every((s, i) => {
      const [dx, dz] = layout?.[i] || [0, 0];
      return Math.hypot(x - s.x - dx, z - s.z - dz) > eventRadius + 24;
    });
  }
  function eventSite(edits = {}, bases = [], positions = [], layout) {
    const obstructed = editedFootprint(edits, eventRadius);
    for (const site of berths) {
      const [x, z] = site;
      const near = (p, r) => Math.hypot(p.x - x - .5, p.z - z - .5) <= eventRadius + r;
      if (validEventSite(site, layout) && !obstructed(x, z) &&
        !bases.some(p => near(p, soundings.baseRadius + 1)) && !positions.some(p => near(p, 2))) return [...site];
    }
    throw new Error('No clear anchorage for Starfall Shoal');
  }
  function homeClue(site, layout) {
    const index = homeSites.findIndex((s) => s.id === site.id);
    const [dx, dz] = layout?.[index] || [0, 0];
    if (!dx && !dz) return site.hint;
    return (
      site.hint +
      ' The surveyor moved this anchorage clear of a previous camp. Its chart coordinates are ' +
      (site.x + dx) +
      ', ' +
      (site.z + dz) +
      '.'
    );
  }
  return { sunwake, homeGates, gateProtects, areas, circuit, courts, immutable, herald, heraldAt, challengers, roster, circuitSealed, opponent, names, highwater, isOrreryLandmark, isProtectedSite, frontiers, solstice, afterglow, understory, wardRoutes, inArena, surveys, settings, habitatsFor, fieldworks, portalKeys, boundRelics, expeditionFinds, regionsFor, limitsFor, limits, regions, gates, caches, sacredRadius, homeLayout, validHomeLayout, homeClue, eventRadius, eventSite, validEventSite };
});
