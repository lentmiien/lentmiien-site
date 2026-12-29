/* Routes two through ten. Keep this order for the persistent voxel IDs.
   The landmark mosaics double as plans for the small camp trophies. */
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory();
  else root.EWOrreryCatalog = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const routes = {
    rime: {
      name: 'The Aurora Fjords', court: 'The Blue Hour', beast: ['Siv, the Icebreaker', 'walrus', 18100, 790],
      fauna: [
        ['Snowcap hare', 'snowHare', 'Calving Sound'],
        ['Aurora tern', 'tern', 'Pineglass Rise'],
        ['Glacier tick', 'iceTick', 'The Sleeping Shelf']
      ],
      sky: ['#99dceb', '#82f6be', '#1e2255', '#236092', '#46587c'],
      colors: ['#c5f2fa', '#38587c', '#52659b', '#74f7c5', '#58d7ff', '#678ac5'],
      materials: ['Windpack', 'Fjord slate', 'Ice pine', 'Aurora needles', 'Polar opal', 'Snowflake mosaic'],
      goods: ['Boreal dew', 'Icebreaker tusk', 'Northlight lamp', 'Sundog bow', 'Chilled char salad', 'The winter star'],
      fish: ['auroraChar', 'Aurora char', 260, 1050, 'tideMint'],
      sites: [
        ['The Calving Bell', -92, 87, 'dive'], ['Pineglass Stair', 111, 34, 'stair'],
        ['Sleeping Bear', -77, -62, 'bearDen'], ['North Star', 0, 6, 'star']
      ],
      rows: ['...G...', '.T.G.T.', '..TGT..', 'GGGOGGG', '..TGT..', '.T.G.T.', '...G...'],
      field: 'Sprint over Windpack to skate at double speed. The inlaid road edges slow you down.',
      story: 'Two long inlets split the snowfields. Follow the ice pines along the ridge between them. The winter star marks the last crossing.'
    },
    wisp: {
      name: 'The Amber Apiary', court: 'The Royal Comb', beast: ['Nelli, Keeper of Nectar', 'bear', 19200, 830],
      fauna: [
        ['Pollen kite', 'pollenKite', 'Clover Banks'],
        ['Wax grub', 'grub', 'The Daisy Beds'],
        ['Marmalade cub', 'cub', 'Pollen Hill']
      ],
      sky: ['#ffe5a1', '#ff9357', '#43204d', '#429a84', '#915133'],
      colors: ['#93b849', '#844431', '#c77629', '#ffca42', '#f9964b', '#fae398'],
      materials: ['Clover turf', 'Propolis shale', 'Cinnamon bark', 'Wild honeycomb', 'Queen amber', 'Wax parquet'],
      goods: ['Clover dew', 'Nectar pot', 'Beehive lantern', 'Honey sling', 'Honeyed barb', 'The royal bee'],
      fish: ['honeyBarb', 'Honey barb', 65, 275, 'honeySquash'],
      sites: [
        ['The Wax Cellar', 80, 109, 'burrow'], ['Worker’s Rest', -120, 12, 'flower'],
        ['Pollen Tower', 95, -70, 'bounce'], ['The Coronation', -24, -16, 'hive']
      ],
      rows: ['.GG.GG.', 'G..O..G', '.GTTTG.', '..OGO..', '..TTT..', '...O...', '...T...'],
      field: 'Jump from honeycomb to bounce high. Land on it to cushion your fall.',
      story: 'Great daisies grow above pools of green water. Look for the crowned bee west of the centre, where the queen once stored an entire summer.'
    },
    cairn: {
      name: 'The Strata Steps', court: 'The Fault Line', beast: ['Tor, the Mountain Drill', 'mole', 21000, 890],
      fauna: [
        ['Flint flea', 'flea', 'Redtooth Ridge'],
        ['Quarry pika', 'pika', 'The Ochre Pits'],
        ['Chalk vulture', 'vulture', 'The Dry Narrows']
      ],
      sky: ['#f7cf92', '#df7456', '#2a2841', '#488e80', '#814943'],
      colors: ['#d69c66', '#9a4934', '#553d36', '#7aa483', '#91ffbb', '#eac795'],
      materials: ['Mesa dust', 'Iron strata', 'Petrified cedar', 'Malachite fan', 'Fault jade', 'Chevron sandstone'],
      goods: ['Quarry dew', 'Diamond auger', 'Jade votive', 'Splitstone cannon', 'Mesa chowder', 'The balancing stones'],
      fish: ['jadeGar', 'Jade gar', 550, 2050, 'sunMaize'],
      sites: [
        ['The Broken Tooth', -107, 46, 'helix'], ['Delver’s Den', 87, 95, 'maze'],
        ['The Aquifer', 116, -65, 'aquifer'], ['Heart of the Mesa', -34, 0, 'dolmen']
      ],
      rows: ['..GG...', '.GGGG..', '...O...', '..TTTT.', '.TTTTT.', '...O...', 'GGGGGGG'],
      field: 'Fault jade seams here break twice as quickly and yield two gems with a Solstice pick.',
      story: 'Follow the flooded canyon between red terraces. The narrowest part of the western ridge supports a stack of stones balanced on jade.'
    },
    silk: {
      name: 'The Moonweft', court: 'The Last Stitch', beast: ['Lune, the Ribbon Dancer', 'crane', 22400, 930],
      fauna: [
        ['Bobbin mouse', 'bobbinMouse', 'The Eastern Loom'],
        ['Silkwind moth', 'silkMoth', 'Mulberry Court'],
        ['Satin mite', 'satinMite', 'The High Weave']
      ],
      sky: ['#caafe9', '#ee7cbe', '#211b49', '#625aae', '#674284'],
      colors: ['#7553a7', '#392450', '#643569', '#ff96c1', '#d9b6ff', '#ad78da'],
      materials: ['Velvet moss', 'Lunar schist', 'Mulberry wood', 'Spun silk', 'Moondrop', 'Brocade tile'],
      goods: ['Spindle dew', 'Dancer’s sash', 'Cocoon light', 'Gossamer bow', 'Silken rolls', 'The crescent'],
      fish: ['silkMinnow', 'Silk minnow', 48, 213, 'grain'],
      sites: [
        ['The Shuttle', 106, 48, 'bridge'], ['The Cocoon', -82, 95, 'igloo'],
        ['Silkworm’s Ladder', -114, -56, 'loom'], ['The Moon Gate', 22, -8, 'moon']
      ],
      rows: ['..GGG..', '.GG....', 'GG...O.', 'GT..OGO', 'GG...O.', '.GG...G', '..GGGG.'],
      field: 'Spun silk catches a fall from any height. Lay your own nets under tall builds.',
      story: 'Concentric canals ring the great loom. Walk the dry spokes past mulberries with hanging silk. Look for the crescent on the inner island.'
    },
    gale: {
      name: 'The Kite Reaches', court: 'Stormwatch', beast: ['Bront, the Thunderhead', 'bison', 23700, 980],
      fauna: [
        ['Pennant swift', 'swift', 'The Flying Mile'],
        ['Gust ferret', 'ferret', 'Ripstop Strait'],
        ['Sail louse', 'louse', 'The Lee Islands']
      ],
      sky: ['#8ddaf9', '#fb957e', '#142d53', '#1c8eae', '#325373'],
      colors: ['#65c5a3', '#2d576c', '#b08159', '#fe634f', '#6af5ff', '#f3ead0'],
      materials: ['Windswept grass', 'Gale bluestone', 'Kite bamboo', 'Scarlet ripstop', 'Bottled lightning', 'Cloud inlay'],
      goods: ['Tailwind dew', 'Storm horn', 'Runway lamp', 'Crosswind repeater', 'Wind-dried marlin', 'The festival kite'],
      fish: ['kiteMarlin', 'Kite marlin', 900, 2800, 'sparkPepper'],
      sites: [
        ['The Launch Ramp', 64, 93, 'glide'], ['The Torn Sail', -106, 18, 'bridge'],
        ['The Lost Spool', 99, -69, 'burrow'], ['High Flyer', 4, 24, 'kite']
      ],
      rows: ['...O...', '..GTG..', '.GTTTG.', 'GGGOGGG', '..GTG..', '...T...', '..O....'],
      field: 'Hold Jump while falling to glide on the wind, even without a Sail mantle.',
      story: 'Red sails show which way the wind blows across the long grass. Run along the raised spine of the islands to the diamond kite.'
    },
    rust: {
      name: 'The Oxide Works', court: 'The Pressure Vessel', beast: ['Kiln Nine, the Smelter', 'boiler', 25200, 1020],
      fauna: [
        ['Scrap tick', 'scrapTick', 'The Cooling Pond'],
        ['Copper bat', 'bat', 'The Valve Yards'],
        ['Slag hound', 'hound', 'Smokestack Row']
      ],
      sky: ['#e8ac76', '#ff513c', '#33182b', '#498b83', '#753337'],
      colors: ['#c35a31', '#47363d', '#854335', '#56aa9a', '#ff993f', '#a86242'],
      materials: ['Oxide gravel', 'Boiler plate', 'Rust pipe', 'Verdigris fins', 'Live clinker', 'Riveted flooring'],
      goods: ['Boiler dew', 'Pressure gauge', 'Furnace light', 'Rivet gun', 'Smoked catfish', 'The flywheel'],
      fish: ['rivetCat', 'Rivet catfish', 390, 1450, 'duskTomato'],
      sites: [
        ['The Intake', -85, 102, 'dive'], ['Valve Hall', 108, 23, 'furnace'],
        ['Smokestack Seven', -95, -80, 'helix'], ['The Engine Room', 0, -26, 'wheel']
      ],
      rows: ['..GTG..', '.G...G.', 'G..T..G', 'T.TOT.T', 'G..T..G', '.G...G.', '..GTG..'],
      field: 'Exposed clinker burns. Cover the glowing seam or mine it from one block away.',
      story: 'Cooling channels divide the foundry into rectangular yards. Pass the ranks of copper chimneys and look for the flywheel above the north channel.'
    },
    veil: {
      name: 'The Mirror Fens', court: 'The Still Pool', beast: ['Iria, the Second Sight', 'mask', 26700, 1080],
      fauna: [
        ['Hooded mink', 'mink', 'The Silver Maze'],
        ['Glass gnat', 'gnat', 'The West Mirror'],
        ['Mirror heron', 'heron', 'The Glass Flats']
      ],
      sky: ['#aca6cf', '#ed9fc4', '#151634', '#584786', '#514064'],
      colors: ['#566999', '#302944', '#564369', '#8fe1e8', '#ffb6ef', '#9b8bd4'],
      materials: ['Dream peat', 'Obsidian mirror', 'Dusk willow', 'Glass veil', 'Oracle pearl', 'Argent lattice'],
      goods: ['Trance dew', 'Porcelain eyelid', 'Seer’s lantern', 'Prism sling', 'Pearl broth', 'The waking eye'],
      fish: ['mirrorSole', 'Mirror sole', 170, 720, 'frostPea'],
      sites: [
        ['Blind Alley', 101, 80, 'maze'], ['The Reflection', -82, 48, 'dive'],
        ['False Horizon', 96, -86, 'reflection'], ['The Open Eye', -18, 12, 'eye']
      ],
      rows: ['...T...', '.T...T.', '..GGG..', 'GGTOTGG', '..GGG..', '.T...T.', '...T...'],
      field: 'Unclaimed coffers send up violet lights when you get close. Look for a reflection above the canopy.',
      story: 'Twin marshes reflect each other across the causeway. Glass leaves trail down to the water. Find the eye that faces the southern road.'
    },
    thorn: {
      name: 'The Briar Heart', court: 'The Seedbed', beast: ['Rosa, the Root Empress', 'bloomQueen', 28300, 1150],
      fauna: [
        ['Rose chafer', 'chafer', 'The First Petal'],
        ['Bramble hare', 'briarHare', 'The Root Garden'],
        ['Thornbill', 'thornbill', 'The Sleeping Hedge']
      ],
      sky: ['#c1e6a4', '#f97989', '#142441', '#247462', '#623147'],
      colors: ['#48845a', '#283e41', '#74364d', '#fc537c', '#e6fb69', '#aebf57'],
      materials: ['Briar lawn', 'Rootstone', 'Thorn cane', 'Wild rose', 'Sun seed', 'Leaf marquetry'],
      goods: ['Rose dew', 'Immortal bud', 'Firethorn lantern', 'Briar longbow', 'Rosefin stew', 'The first rose'],
      fish: ['roseFin', 'Rosefin tench', 290, 1190, 'lanternBean'],
      sites: [
        ['The Pollinator', -79, 113, 'flower'], ['Taproot', 120, 17, 'burrow'],
        ['Sleeping Seed', -98, -67, 'thicket'], ['The First Rose', 24, 8, 'rose']
      ],
      rows: ['..TTT..', '.TGTGT.', '.TGOGT.', '..TTT..', 'GG.G.GG', '.GGGGG.', '...G...'],
      field: 'Rest on a wild rose to recover Life quickly. You can replant its petals on this chart.',
      story: 'A five-petalled lake feeds the garden. Look between the tall thorn canes for a rose that never sheds its petals.'
    },
    void: {
      name: 'The Shattered Crown', court: 'The Last Throne', beast: ['Nadir, Keeper of Midnight', 'eclipse', 31000, 1210],
      fauna: [
        ['Comet tern', 'tern', 'The Astronomer’s Walk'],
        ['Onyx chafer', 'chafer', 'The Fallen Belfry'],
        ['Moon hare', 'briarHare', 'The Empty Palace']
      ],
      sky: ['#7263aa', '#e05388', '#181333', '#204678', '#3e204f'],
      colors: ['#605183', '#322944', '#a15b68', '#ea76cf', '#87f6f1', '#dfa464'],
      materials: ['Dusk moss', 'Orbit shale', 'Crownwood', 'Star blossom', 'Night prism', 'Coronation tile'],
      goods: ['Midnight dew', 'Heart of midnight', 'Umbra lantern', 'Umbra bow', 'Moonscale broth', 'The lost crown'],
      fish: ['moonScale', 'Moonscale ray', 320, 1430, 'lanternBean'],
      sites: [
        ['The Sundial', -83, 85, 'sundial'], ['The Bell', 106, 47, 'helix'],
        ['Hall of Orbits', -91, -56, 'maze'], ['The Empty Crown', 30, -22, 'crown']
      ],
      rows: ['T..T..T', 'GT.G.TG', 'GGGTGGG', '.GGOGG.', '.GGGGG.', '.TOTOT.', '.GGGGG.'],
      field: 'Follow the gold road north between the broken rings. The crown lights up when you stand on its stage.',
      story: 'A drowned observatory circles a vacant throne. Climb the sundial and the bell, then enter the palace from the east.'
    }
  };
  // A second use for dew. The crew can trade these like earlier crafted
  // accessories, so no sailor has to claim a finisher's drop to make one.
  const charms = {
    rime: ['Fjord runners', 'Sprint at 9 m/s on land and skate on Windpack anywhere', 'forge', { iron: 4, rimeLeaf: 6 }],
    wisp: ['Honey spoon', 'Gain 15 extra Life from each healing food', 'artisans', { honeySquash: 3, wispStem: 4 }],
    cairn: ['Quarry loupe', 'Extract one extra crystal from natural seams in the ten Orrery worlds', 'glassKiln', { glass: 6, cairnRock: 8 }],
    silk: ['Cocoon sash', 'Prevent fall damage and hold Jump to glide', 'artisans', { cloth: 4, silkLeaf: 8 }],
    gale: ['Kite tiller', 'Sail 25% faster within the chart’s warning line', 'stormFrame', { rope: 4, galeLeaf: 6 }],
    rust: ['Clockwork ratchet', 'Reduce weapon cooldowns by 15%', 'forge', { copper: 6, rustStem: 4 }],
    veil: ['Mirrorglass hook', 'Always catch the local specialty where one exists', 'glassKiln', { pearl: 3, veilRock: 5 }],
    void: ['Midnight dial', 'Restore 1 Life on each damaging strike against the Devourer', 'artisans', { copper: 3, voidStem: 4 }],
    thorn: ['Rose signet', 'Recover 2 Life per damaging strike on an exposed guardian', 'artisans', { roseBark: 4, thornLeaf: 6 }]
  };
  const blocks = [], items = [], recipes = [], trophies = [];
  for (const [id, route] of Object.entries(routes)) {
    const [ground, stone, wood, leaf, gem, tile] = route.colors;
    const [sod, rock, stem, crown, crystal, mosaic] = route.materials;
    const [dew, heart, lamp, bow, meal, trophy] = route.goods;
    const [fish, fishName, , , crop] = route.fish;
    const [day, dusk, night, water, storm] = route.sky;
    route.skies = { day, dusk, night, water, storm };
    const reward = id + 'Trophy', cells = [];
    const palette = { G: id + 'Tile', T: id + 'Leaf', O: id + 'Ore' };
    route.rows.forEach((row, y) => [...row].forEach((letter, x) => {
      if (palette[letter]) cells.push({ x, y: route.rows.length - y - 1, key: palette[letter] });
    }));
    trophies.push({ reward, rows: route.rows, cells });
    blocks.push(
      [id + 'Ground', sod, ground, { grain: 'sod' }],
      [id + 'Rock', rock, stone, { grain: 'bedded', tier: 5, hardness: 2.4 }],
      [id + 'Stem', stem, wood, { grain: id === 'rust' || id === 'gale' ? 'pipes' : 'wood' }],
      [id + 'Leaf', crown, leaf, { grain: id + 'Foliage' }],
      [id + 'Ore', crystal + ' seam', stone, { grain: 'inclusion', mineral: gem, tier: 5, hardness: 2.8, drop: id + 'Gem' }],
      [id + 'Tile', mosaic, tile, { grain: 'motif', rows: route.rows, inlay: stone }],
      [id + 'Lamp', lamp, gem, { shape: 'beaconLamp', lightColor: gem, grain: 'flare', category: 'light', quality: 24 }],
      [id + 'Portal', route.name.slice(4) + ' portal', leaf, { shape: 'portal', grain: 'sealPad', rows: route.rows, inlay: stone }],
      [reward, trophy, gem, { shape: reward, category: 'art', quality: 68 }]
    );
    const [weapon, swing, range] = {
      rime: [181, .81, 33], wisp: [113, .5, 26], cairn: [297, 1.3, 38], silk: [162, .68, 32],
      gale: [95, .4, 30], rust: [137, .55, 25], veil: [211, .85, 34], thorn: [264, 1.05, 39], void: [240, .88, 40]
    }[id];
    const [charm, effect, station, parts] = charms[id];
    items.push([id + 'Dew', dew, gem], [id + 'Gem', crystal, gem], [id + 'Heart', heart, leaf],
      [id + 'Bow', bow, leaf, { weapon, swing, range, breach: id }],
      [id + 'Charm', charm, gem, { accessory: id + 'Charm', effect }],
      [fish, fishName, gem, { food: 38 }], [id + 'Meal', meal, leaf, { food: 100, buff: 320, healing: 35 }]);
    recipes.push(
      [id + 'Tile', 12, { [id + 'Rock']: 4, [id + 'Ground']: 2, [id + 'Leaf']: 1 }, 'kiln'],
      [id + 'Lamp', 3, { [id + 'Gem']: 2, [id + 'Stem']: 2, glass: 1 }, 'artisans'],
      [id + 'Portal', 1, { [id + 'Tile']: 4, [id + 'Gem']: 2, [id + 'Leaf']: 3 }, 'glassKiln', null, 'Voyaging'],
      [id + 'Bow', 1, { [id + 'Gem']: 8, [id + 'Stem']: 4, [id + 'Leaf']: 6 }, 'forge', null, 'Equipment'],
      [id + 'Charm', 1, { [id + 'Dew']: 1, [id + 'Gem']: 6, ...parts }, station, null, 'Accessories'],
      [id + 'Meal', 4, { [fish]: 1, [crop]: 2 }, 'rangeStove'],
      [reward, 1, { [id + 'Heart']: 1, [id + 'Tile']: 6, [id + 'Dew']: 1 }, 'artisans']
    );
  }
  return { firstBlock: 566, blocks, items, recipes, trophies, routes };
});
