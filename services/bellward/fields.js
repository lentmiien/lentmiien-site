const { inside, touches, pathX, distance, woodland } = require('../../multiplayer/bellward/js/field');

const npc = (name, x, z, line, route) => ({ name, x, z, line, kind: 'npc', route });
// Straight roads preserve compass heading. The normal points out of this field.
const road = (name, x, z, to, arrivalX, arrivalZ, halfWidth = 6) => ({
  name,
  x,
  z,
  to,
  arrivalX,
  arrivalZ,
  halfWidth,
  nx: Math.sign(x),
  nz: Math.sign(z),
  kind: 'trail'
});
const trail = (name, z, to, arrivalZ) => road(name, 0, z, to, 0, arrivalZ);
const span = (deckLength, ...args) => ({ ...road(...args), deckLength });
const closed = (name, x, z, reason, guard) => ({
  name,
  x,
  z,
  reason,
  guard,
  kind: 'trail',
  notice: guard ? guard + ' — ' + reason : reason + ' ' + name + ' is closed in this build.'
});
const node = (id, name, x, z) => ({ id, name, x, z, kind: 'node' });
const spawn = (name, x, z, angle = 0) => ({ name, x, z, angle });
const box = (kind, x, z, width, depth, height) => ({ kind, x, z, width, depth, height });
const round = (kind, x, z, radius, height) => ({ kind, x, z, radius, height });

const city = {
  name: 'Larkspire',
  settlement: true,
  description: 'The foundry court',
  outline: [
    [-6, -34],
    [6, -34],
    [12, -29],
    [22, -28],
    [28, -22],
    [29, -10],
    [33, -5],
    [33, 5],
    [24, 11],
    [22, 21],
    [12, 26],
    [-12, 26],
    [-24, 19],
    [-30, 6],
    [-30, -15],
    [-25, -25],
    [-13, -28]
  ],
  sites: [
    npc('Sela', 0.95, 2.65, 'The dawn bell has lost its voice.'),
    {
      ...npc('Orrin', -6, 2, 'Choose a calling in your field kit. Each remembers your training.'),
      trainer: true
    },
    {
      ...npc('Vey', 6, 2, 'Bring hides, ore and reeds. Open your field kit here to use my forge.'),
      forge: true
    },
    npc(
      'Nim',
      -2.4,
      -3,
      'Tonic for wounds, Ether for MP, Bitterleaf before a poisonous bite. Vey can brew all three.'
    ),
    npc('Daro', 2.95, -4, 'I weigh ore and hides. For silk, look under the pines on Oakfold Rise. Quietly.'),
    npc('Kes', -5.4, 7.5, 'Good boots will get you home. I’ll buy your handiwork if you’ve outgrown it.'),
    npc(
      'Miri',
      10,
      -12,
      'My sister writes from Ossa. Always blank pages since the bell went quiet. I can still see the old streets if I hold one to the light.',
      [
        [10, -12],
        [18, -12],
        [18, -7],
        [10, -7]
      ]
    ),
    npc(
      'Toll',
      -10,
      -11,
      'From Glassmere you can see the Seven Arches. They heard our bell in Rookfast. Now its shadow moves before it swings.',
      [
        [-10, -11],
        [-6, -13],
        [-6, -17],
        [-10, -14]
      ]
    ),
    { kind: 'inn', name: 'Your room', inn: 'Bell & Reed', directions: 'south of Sela', x: 3.4, z: 16.8 },
    trail('Linnet Downs', -34, 'downs', 68),
    closed('Ossa ferry', 32, 0, 'The quay is under repair.')
  ],
  spawns: [],
  solids: [
    box('hall', -11, 1, 7, 10, 6.2),
    box('forge', 11, 1, 7, 9, 4.8),
    box('furnace', 6.9, -1.73, 1.39, 2.32, 3.88),
    box('anvil', 6.8, 4.15, 1.18, 0.83, 1.04),
    box('arms', -7.03, -1.55, 0.99, 2.74, 1.94),
    box('cargo', -3.95, 12.1, 1.2, 2.63, 1.51),
    box('cargo', 4.95, 13, 1.1, 2.65, 1.51),
    box('cargo', 20.8, -8.69, 1.1, 2.65, 1.51),
    round('urn', -6.91, 4.91, 0.44, 1.28),
    round('urn', 6.1, 9.91, 0.44, 1.28),
    round('urn', -10.51, 9.4, 0.44, 1.28),
    round('urn', -12.1, 17.84, 0.44, 1.28),
    round('urn', 13.94, -16.91, 0.44, 1.28),
    round('urn', -15.66, -8.09, 0.44, 1.28),
    box('house', -9, 13, 9, 6, 5.8),
    box('house', 10, 14, 9, 7, 6.4),
    box('house', -20, -11, 7, 9, 7.8),
    box('house', -21, 5, 6, 8, 5.4),
    box('house', 21, 6, 7, 8, 6.2),
    box('house', 23, -14, 6, 9, 7.5),
    box('house', 13, -21, 10, 7, 6.6),
    box('house', 4, 21, 8, 6, 5.8),
    box('house', -16, -21, 7, 7, 5.6),
    box('house', -17, 16, 6, 6, 5.5),
    box('house', -6, 21, 10, 6, 7.2),
    round('tower', -8, -22, 3.25, 15),
    round('well', -4.5, -7.5, 1.1, 1.15),
    round('oak', 5.3, -10, 0.48, 9),
    round('oak', -16, 10, 0.42, 8),
    round('oak', -4, 11, 0.35, 7),
    round('oak', 18, -2, 0.45, 9),
    box('stall', -5, -3, 3.6, 1.8, 2.6),
    box('stall', 5.6, -4, 3.6, 1.8, 2.6)
  ]
};

const downs = {
  name: 'Linnet Downs',
  description: 'Pastures above the Weir',
  outline: [
    [-6, -76],
    [6, -76],
    [16, -70],
    [32, -68],
    [44, -57],
    [64, -49],
    [70, -22],
    [62, 0],
    [67, 18],
    [50, 40],
    [31, 45],
    [26, 61],
    [14, 64],
    [6, 74],
    [-6, 74],
    [-18, 65],
    [-36, 60],
    [-47, 46],
    [-61, 38],
    [-64, 17],
    [-71, 6],
    [-71, -4],
    [-64, -14],
    [-66, -40],
    [-55, -52],
    [-29, -61],
    [-16, -69]
  ],
  sites: [
    trail('Larkspire', 74, 'city', -28),
    trail('Oakfold Rise', -76, 'rise', 60),
    span(38, 'Salt Stair', -71, 0, 'stair', 54, 0, 2.8),
    npc('Pell', -5, 63, 'The hares tore the bell rope to line their nests. Take two hides to Vey.', [
      [-5, 63],
      [-7, 60],
      [-5, 56],
      [-6, 61]
    ]),
    node('fold-pond', 'reed', 6, 54),
    node('brook', 'reed', -20, 32),
    node('east-shelf', 'ore', 21, 31),
    node('old-fold', 'ore', -22, 3),
    node('salt-bank', 'reed', -54, 14),
    node('high-ford', 'reed', 16, -34),
    node('bend', 'ore', -12, -48),
    node('viewpoint', 'ore', 49, -15),
    node('spring', 'reed', 40, 1)
  ],
  spawns: [
    spawn('Tuft hare', 1.15, 59.8, 2.65),
    spawn('Tuft hare', -9, 47),
    spawn('Tuft hare', 11, 44, 2),
    spawn('Copperback', 18, 26, 0.7),
    spawn('Copperback', -24, 1, 2.1),
    spawn('Copperback', -15, -43, -0.6),
    spawn('Tuft hare', -15, 22),
    spawn('Tuft hare', -34, 35),
    spawn('Tuft hare', 8, 4),
    spawn('Copperback', 44, -12, 1.8),
    spawn('Copperback', 26, -45, 0.4),
    { ...spawn('Tuft hare', -38, -31), rare: { name: 'Mooncrest hare', chance: 10, interval: 3600 } },
    spawn('Tuft hare', -5, -30),
    spawn('Tuft hare', 23, -21),
    spawn('Tuft hare', -2, -62),
    spawn('Copperback', -51, -16, 0.3)
  ],
  solids: [
    box('rail', -9.3, 61, 0.24, 12, 1.12),
    box('rail', -13.3, 55, 8, 0.24, 1.12),
    box('rail', 8.6, 62, 0.24, 7, 1.12),
    box('rail', -24, 38, 15, 0.24, 1.12),
    box('rail', -31.5, 32, 0.24, 12, 1.12),
    box('rail', -22, 26, 8, 0.24, 1.12),
    round('oak', -14, 52, 0.46, 9.5),
    round('rock', -8, 53, 1.4, 1.6),
    round('rock', 12, 53, 1.6, 1.45),
    round('oak', 16, 51, 0.34, 7.7),
    round('oak', -13, 29, 0.37, 7.6),
    round('rock', 12, 19, 1.8, 1.5),
    round('oak', 24, 19, 0.44, 8.2),
    round('oak', -17, -15, 0.5, 10.2)
  ]
};

const wood = {
  name: 'Stillwood',
  description: 'The listening grove',
  outline: [
    [-9, -60],
    [9, -60],
    [20, -53],
    [38, -50],
    [45, -32],
    [51, -25],
    [42, -10],
    [49, 9],
    [36, 31],
    [23, 37],
    [16, 51],
    [6, 59],
    [-6, 59],
    [-17, 46],
    [-36, 40],
    [-46, 27],
    [-43, 8],
    [-54, -3],
    [-46, -20],
    [-48, -39],
    [-26, -49]
  ],
  sites: [
    trail('Oakfold Rise', 59, 'rise', -60),
    span(42, 'Glassmere', 0, -60, 'mere', 0, 49, 3.8),
    npc(
      'Anet',
      5,
      46,
      'Moths hear running feet. Walk quietly. When the Hart raises its antlers, step outside the gold ring.',
      [
        [5, 46],
        [7, 43],
        [6, 39],
        [5, 44]
      ]
    ),
    node('near-brook', 'reed', -9, 34),
    node('den', 'ore', 21, -21),
    node('roost', 'ore', 25, 17),
    node('far-brook', 'reed', -24, -14)
  ],
  spawns: [
    spawn('Hush moth', -11, 21),
    spawn('Hush moth', -15, 21),
    spawn('Hush moth', 18, -15),
    spawn('Hollow Hart', 0, -35),
    spawn('Hush moth', 11, 7),
    spawn('Hush moth', -19, -18),
    spawn('Hush moth', 26, 10),
    spawn('Hush moth', -29, -30),
    spawn('Hush moth', -7, -7),
    spawn('Hush moth', 31, -25),
    spawn('Tuft hare', -9, 40),
    spawn('Tuft hare', 22, 26)
  ],
  solids: [
    round('pine', -6, 46, 0.46, 12),
    round('pine', 11, 42, 0.45, 13),
    box('shelter', 9.3, 46.6, 3.82, 3.27, 2.79),
    round('snag', -6.91, -36.4, 0.41, 3.78),
    round('oak', -17, 26, 0.45, 10),
    round('rock', 7, 22, 1.5, 2.4),
    round('pine', -4, 13, 0.48, 12),
    round('pine', 5, -15, 0.45, 10),
    round('rock', -10, -16, 1.7, 2),
    round('rock', -8, -38, 1.6, 2.5)
  ]
};

// The last sheep pasture. The old fold opens east, onto the north road.
const rise = {
  name: 'Oakfold Rise',
  description: 'The last sheepfold',
  outline: [
    [-6, -66],
    [6, -66],
    [21, -57],
    [29, -44],
    [40, -35],
    [44, -18],
    [38, -2],
    [46, 17],
    [33, 42],
    [17, 54],
    [6, 66],
    [-6, 66],
    [-19, 57],
    [-36, 49],
    [-43, 28],
    [-37, 12],
    [-42, -8],
    [-35, -18],
    [-38, -32],
    [-29, -49],
    [-16, -56]
  ],
  sites: [
    trail('Linnet Downs', 66, 'downs', -70),
    trail('Stillwood', -66, 'wood', 53),
    npc(
      'Orla',
      -6,
      16,
      'I tied up the clapper when the moths came down from Stillwood. Walk under the pines and they’ll let you pass. Run and you’ll wake the lot.',
      [
        [-6, 16],
        [-6.1, 20.5],
        [-5.2, 18],
        [-6.2, 14]
      ]
    ),
    node('windfall', 'ore', 13, 40),
    node('cistern', 'reed', -12.7, 12.3),
    node('comb', 'ore', -24, -13),
    node('pine-spring', 'reed', 21, -31)
  ],
  spawns: [
    spawn('Tuft hare', -6, 46),
    spawn('Tuft hare', 9, 22),
    spawn('Tuft hare', -22, 30),
    spawn('Copperback', 21, 31, 0.9),
    spawn('Copperback', -26, 4, -0.8),
    spawn('Copperback', 27, 1, 2.1),
    spawn('Hush moth', 18, -14),
    spawn('Hush moth', -17, -21),
    spawn('Hush moth', -22, -37),
    spawn('Hush moth', 16, -43)
  ],
  solids: [
    box('rail', 8.2, 46, 0.24, 9.2, 1.12),
    box('rail', 13.2, 50.6, 10, 0.24, 1.12),
    box('fold', -12.7, 10, 10.2, 0.66, 1.11),
    box('fold', -12.7, 21, 10.2, 0.66, 1.11),
    box('fold', -17.5, 15.5, 0.66, 10.4, 1.11),
    box('fold', -7.9, 12.1, 0.66, 3.6, 1.11),
    box('fold', -7.9, 18.75, 0.66, 3.9, 1.11),
    round('bellpost', -7.9, 16.95, 0.2, 3.42),
    box('trough', -14.45, 12.2, 2.12, 0.96, 0.69),
    round('oak', -8.5, 56, 0.4, 8.7),
    round('oak', 9, 57.5, 0.42, 9.2),
    round('oak', 19, 47, 0.36, 7.5),
    round('oak', -11.5, 32, 0.47, 9.7),
    round('oak', -14.8, 18, 0.59, 12.2),
    round('oak', 7, 11, 0.49, 10.3),
    round('rock', 6, 9, 1.2, 1.3),
    round('oak', -8.8, -4, 0.46, 9.4),
    round('pine', 10, -9, 0.32, 9.7),
    round('oak', 7.8, -12, 0.4, 8.6),
    round('pine', -6.1, -28, 0.45, 11.7),
    round('oak', 6, -36, 0.38, 8),
    round('pine', -6.2, -49, 0.42, 13.2),
    round('pine', 8.2, -54, 0.43, 12.4),
    round('pine', -8.6, -59, 0.51, 13.7),
    round('oak', 10.2, -60, 0.39, 8.1)
  ]
};

const mechanism = (id, name, x, z) => ({ kind: 'mechanism', id, name, x, z });

const stair = {
  name: 'Salt Stair',
  description: 'The return wind · Lv. 4–6',
  outline: [
    [-56, -24],
    [-33, -37],
    [-8, -33],
    [8, -39],
    [32, -30],
    [45, -14],
    [60, -4],
    [60, 4],
    [48, 13],
    [41, 29],
    [18, 36],
    [-5, 32],
    [-22, 40],
    [-46, 31],
    [-59, 12]
  ],
  sites: [
    span(38, 'Linnet Downs', 60, 0, 'downs', -65, 0, 2.8),
    { ...npc('Iven', 46, -3, 'A gust blew my empty cradle uphill.'), id: 'rigger' },
    npc('Fen', 17, 22, 'Iven blames the wind. Stand by the weight. The draft comes out of the stone.'),
    mechanism('weight', 'Counterweight', 10, 24),
    mechanism('lift', 'Cradle lift', -48, -12),
    node('pan', 'ore', 27, -17),
    node('seam', 'ore', -34, 19),
    node('catchment', 'reed', -22, -24)
  ],
  spawns: [
    spawn('Salt hen', 32, 5, -1),
    spawn('Salt hen', 24, 17, 2),
    spawn('Salt hen', 12, -16),
    spawn('Salt hen', -11, 23),
    spawn('Salt hen', -36, -18),
    spawn('Mill kite', 9, -2, 1.6),
    spawn('Mill kite', -16, 5, 1),
    spawn('Mill kite', -32, -6, 2),
    spawn('Mill kite', -30, 16, 0.2)
  ],
  solids: [
    box('pan', 30, -7, 6, 8, 0.9),
    box('pan', 15, 13, 6, 8, 0.9),
    box('pan', -11, -16, 7, 7, 0.9),
    box('pan', -20, 11, 6, 5, 0.9),
    box('pan', -36, 5, 5, 8, 0.9),
    round('mill', 22, -8, 4, 12.7),
    round('mill', -2, 14, 4, 12.7),
    round('mill', -21, -14, 4, 12.7),
    { ...box('winch', 10, 25.6, 2.6, 1.3, 3.4), id: 'weight' },
    { ...box('cradle', -50, -12, 2.4, 3.6, 4.8), id: 'lift' },
    box('rail', 1, 22, 0.24, 7, 1.12),
    box('rail', -41, 8, 0.24, 10, 1.12),
    round('rock', 40, -8, 1.7, 2.2),
    round('rock', 34, 13, 1.4, 1.7),
    round('rock', 15, 6, 2, 2.1),
    round('rock', 4, -19, 1.6, 2),
    round('rock', -9, -7, 2.1, 2.6),
    round('rock', -17, 17, 1.6, 1.9),
    round('rock', -25, 2, 1.8, 2.3),
    round('rock', -40, -12, 1.5, 2),
    round('oak', -46, 16, 0.38, 7),
    round('oak', 20, 26, 0.42, 8)
  ]
};

const mere = {
  name: 'Glassmere',
  description: 'The lamp shore · Lv. 7',
  outline: [
    [-8, -57],
    [12, -57],
    [28, -44],
    [23, -29],
    [36, -15],
    [28, 6],
    [36, 17],
    [27, 37],
    [14, 43],
    [6, 55],
    [-6, 55],
    [-18, 43],
    [-34, 35],
    [-29, 15],
    [-41, -6],
    [-32, -24],
    [-36, -36],
    [-19, -44]
  ],
  sites: [
    span(42, 'Stillwood', 0, 55, 'wood', 0, -54, 3.8),
    trail('Rushbank', -57, 'rush', 38),
    { ...npc('Una', -4, 42, 'Father’s lamps have drifted from the river mouth.'), id: 'keeper' },
    npc(
      'Rill',
      -22,
      -28,
      'Una says the lamps drifted. I drove those piles myself. Look where the river runs now.'
    ),
    mechanism('east', 'East lamp', 28, 17),
    mechanism('north', 'North lamp', 3, -49),
    node('raft', 'reed', -23, 31),
    node('sound', 'reed', 26, -12),
    node('mouth', 'ore', 16, -35),
    node('bend-bank', 'reed', -31, -7)
  ],
  spawns: [
    spawn('Wax eel', 6, 25, 2.5),
    spawn('Wax eel', 19, 13, -1),
    spawn('Wax eel', -12, 6, 0.3),
    spawn('Wax eel', 7, -9),
    spawn('Wax eel', -6, -27, 1.1),
    spawn('Wax eel', 12, -40, -1.4),
    spawn('Hush moth', -20, 23),
    { ...spawn('Hush moth', -26, -10), rare: { name: 'Lantern moth', chance: 15, interval: 1800 } }
  ],
  solids: [
    { ...round('beacon', 29.2, 17, 0.44, 3.95), id: 'east' },
    { ...round('beacon', 3, -50, 0.44, 3.95), id: 'north' },
    round('pine', -9, 43, 0.44, 11),
    round('pine', 9, 38, 0.46, 12),
    round('pine', -14, 36, 0.39, 9),
    round('pine', -25, 20, 0.48, 14),
    round('pine', -21, 9, 0.4, 12),
    round('pine', -31, 0, 0.36, 10),
    round('pine', -25, -23, 0.46, 12),
    round('pine', -27, -32, 0.39, 11),
    round('pine', -14, -39, 0.4, 11),
    round('pine', -10, -44, 0.4, 9),
    round('rock', 13, 29, 1.7, 1.9),
    round('rock', -9, 17, 1.4, 2),
    round('rock', 11, 4, 1.9, 2.4),
    round('rock', -8, -12, 1.8, 2),
    round('rock', 12, -20, 1.5, 2.3),
    round('rock', 17, -23, 1.2, 1.4),
    round('rock', -15, -31, 2, 2.4),
    round('rock', 9, -50, 1.5, 2)
  ]
};

// The last bog pools drain into the Weir on the right. The old fishing
// walk leads up onto turf. A clear centre line lets a quiet party pass.
const rush = {
  name: 'Rushbank',
  description: 'The hanging nets · Lv. 6–7',
  outline: [
    [-10, -44],
    [9, -44],
    [23, -35],
    [36, -27],
    [30, -9],
    [38, 7],
    [31, 22],
    [14, 31],
    [8, 44],
    [-8, 44],
    [-22, 34],
    [-30, 22],
    [-39, 12],
    [-34, -8],
    [-37, -23],
    [-20, -29]
  ],
  sites: [
    trail('Glassmere', 44, 'mere', -51),
    trail('Brasswind Scar', -44, 'scar', 38),
    npc('Jori', -5, 28, 'The catch is swimming uphill. A crab took the float off my net.'),
    mechanism('net', 'Drawnet', 26, 6),
    node('backwater', 'reed', 18, 23),
    node('shallows', 'reed', 26, -21),
    node('slate', 'ore', -29, -20),
    node('inlet', 'reed', -30, 9)
  ],
  spawns: [
    spawn('Sedge crab', 15, 11, 2.6),
    spawn('Sedge crab', -17, -10, 0.2),
    spawn('Sedge crab', 12, -22, -0.6),
    spawn('Wax eel', -22, 16, 0.9),
    spawn('Wax eel', 24, -8, -1.6),
    spawn('Tor ram', -12, -28, -1.5)
  ],
  solids: [
    { ...box('net', 28, 6, 2.5, 7, 3.5), id: 'net' },
    box('rack', -10, 27, 1.8, 6, 2.9),
    box('rack', -14, 26, 1.8, 5, 2.7),
    round('pine', -9, 39, 0.39, 9),
    round('pine', -17, 33, 0.39, 11),
    round('pine', -21, 30, 0.42, 12),
    round('pine', -25, 6, 0.36, 10),
    round('oak', -27, -7, 0.4, 10),
    round('oak', -19, -20, 0.48, 8),
    round('oak', -8, -38, 0.42, 9),
    round('oak', 19, -30, 0.38, 8),
    round('rock', -11, 13, 1.3, 1.6),
    round('rock', 8, 20, 1.4, 1.8),
    round('rock', -30, 16, 2.2, 2.5),
    round('rock', -9, -3, 1.6, 2.3),
    round('rock', 18, -13, 1.8, 1.45),
    round('rock', -25, -16, 1.9, 2.6),
    round('rock', 15, -34, 1.5, 2),
    round('rock', -14, -35, 2, 1.9)
  ]
};

// The high shoulder west of the road belongs to the Bellwether. The east
// overlook and its signal rope are reachable without disturbing it.
const scar = {
  name: 'Brasswind Scar',
  description: 'The listening ridge · Lv. 5–8',
  outline: [
    [-9, -44],
    [9, -44],
    [19, -35],
    [36, -32],
    [31, -13],
    [41, -2],
    [39, 10],
    [21, 18],
    [25, 31],
    [9, 44],
    [-9, 44],
    [-14, 33],
    [-31, 30],
    [-36, 15],
    [-48, 4],
    [-45, -13],
    [-38, -24],
    [-18, -32]
  ],
  sites: [
    trail('Rushbank', 44, 'rush', -38),
    trail('Crownmead', -44, 'mead', 38),
    npc('Nessa', 5, 29, 'The watch hasn’t answered my signal in three days.'),
    mechanism('rope', 'Watch bell', 32, 1),
    node('chalk', 'ore', -27, 24),
    node('scarp', 'ore', -39, -11),
    node('cut', 'ore', 24, -25)
  ],
  spawns: [
    spawn('Tor ram', -16, 17, 1.9),
    spawn('Tor ram', 18, -12, 0.1),
    spawn('Tor ram', -15, -24, -1.8),
    spawn('Giltwing', 14, 20, 0.9),
    spawn('Giltwing', 12, -29, -1.7),
    spawn('Old Bellwether', -26, -4, 1.4)
  ],
  solids: [
    { ...box('bell', 32, -0.8, 3.7, 1.9, 5.9), id: 'rope' },
    box('wall', -11, 24, 10, 0.9, 1.2),
    box('wall', 12, 6, 0.95, 9, 1.25),
    box('wall', -10, -14, 0.95, 8, 1.1),
    round('oak', -9, 34, 0.42, 8),
    round('oak', 19, 28, 0.41, 9),
    round('oak', -26, 13, 0.45, 10),
    round('oak', -30, -19, 0.46, 11),
    round('oak', -21, -24, 0.48, 9),
    round('oak', 25, -20, 0.4, 8),
    round('rock', 13, 12, 2, 2.2),
    round('rock', 22, 10, 1.5, 2),
    round('rock', -11, 9, 1.9, 2.1),
    round('rock', -35, 6, 2.5, 3.6),
    round('rock', -42, -3, 2.1, 2.2),
    round('rock', -12, -4, 2.5, 3.2),
    round('rock', -37, -15, 1.8, 2.9),
    round('rock', -24, -22, 1.6, 1.9),
    round('rock', 26, -9, 2.3, 2.1),
    round('rock', 9, -20, 1.5, 1.7),
    round('rock', -10, -31, 1.3, 2.3),
    round('rock', 11, -36, 1.2, 1.6)
  ]
};

const mead = {
  name: 'Crownmead',
  description: 'The south gate of Rookfast · Lv. 4–6',
  outline: [
    [-10, -44],
    [10, -44],
    [14, -36],
    [32, -30],
    [34, -14],
    [45, -3],
    [41, 15],
    [22, 26],
    [9, 44],
    [-9, 44],
    [-21, 30],
    [-35, 26],
    [-30, 9],
    [-42, -2],
    [-37, -18],
    [-17, -31]
  ],
  sites: [
    trail('Brasswind Scar', 44, 'scar', -38),
    road('Rookfast', 0, -44, 'rookfast', 0, 35, 2),
    npc(
      'Guard Aven',
      1.15,
      -41.2,
      'The gate is open. Look left for the Swift & Crown, right for the castle.'
    ),
    npc('Hal', -8, -9, 'Eight bells on my flock. I counted nine coming off the Scar.'),
    npc(
      'Bess',
      12,
      -16,
      'They opened the gates at dawn. My bread was still warm when it reached the court.',
      [
        [12, -16],
        [9, -12],
        [9, -4],
        [12, -8]
      ]
    ),
    node('barrow', 'ore', -28, 20),
    node('ditch', 'reed', 31, -9),
    node('pool', 'reed', 36, 9)
  ],
  spawns: [
    spawn('Tor ram', -15, 26, -1.8),
    spawn('Giltwing', 16, 24, 2.2),
    spawn('Giltwing', -22, 5, 0.8),
    spawn('Giltwing', 28, 7, -1.8),
    spawn('Salt hen', -24, -13),
    spawn('Salt hen', 20, -8)
  ],
  solids: [
    box('gate', -23, -45.6, 41, 3, 10),
    box('gate', 23, -45.6, 41, 3, 10),
    round('tower', -7, -45, 4.3, 16),
    round('tower', 7, -45, 4.3, 16),
    box('stall', -13, -12, 5.6, 5, 4.5),
    box('stall', 17, -16, 6.5, 5, 4.5),
    box('wall', -17, -2, 13, 1, 1.1),
    box('wall', 11, 13, 1, 10, 1.1),
    box('wall', 24, 16, 10, 1, 1.1),
    box('wall', -12, 16, 1, 10, 1.2),
    round('oak', -10, 36, 0.36, 8),
    round('oak', 13, 30, 0.45, 9),
    round('oak', -26, 13, 0.43, 10),
    round('oak', 20, 10, 0.4, 7),
    round('oak', -29, -6, 0.51, 11),
    round('oak', 25, -18, 0.44, 10),
    round('oak', -18, -24, 0.44, 10),
    round('oak', -10, -25, 0.4, 8),
    round('rock', 22, 22, 1.6, 1.6),
    round('rock', -26, 24, 1.8, 2.2),
    round('rock', -30, -13, 1.6, 1.3),
    round('rock', 34, 3, 1.4, 1.2)
  ]
};

// Seeded solid cover is generated once. Leave the central path, patrols and interactions clear.
function populate(zone, id, count, seed) {
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const forest = id === 'wood';
  const extent = forest ? 60 : 75;
  const reserved = [...zone.sites, ...zone.spawns];
  for (let i = 0; i < 6000 && count > 0; i++) {
    const x = Math.round((random() * 2 - 1) * extent),
      z = Math.round((random() * 2 - 1) * extent);
    if (!inside(zone.outline, x, z) || Math.abs(x) < 4.5 || Math.abs(x - pathX(id, z)) < 3.6) continue;
    if (!forest && z > 44 && Math.abs(x) < 18) continue;
    if (Math.abs(x) < 8 && Math.abs(z) > (forest ? 49 : 65)) continue;
    if (reserved.some((s) => distance(s, { x, z }) < (s.name === 'Hollow Hart' ? 10 : 4.6))) continue;
    const cover = id === 'rise' ? woodland(z) : forest ? 1 : 0;
    if (zone.solids.some((o) => touches(o, x, z, 4.4 - 1.8 * cover))) continue;
    if (id === 'rise' && (random() > 0.19 + 0.81 * cover || (x > -20 && x < -4 && z > 6 && z < 25))) continue;
    const type = random();
    const tree = type > 0.52 - 0.33 * cover;
    const r = tree ? 0.25 + random() * 0.28 : 0.7 + random() * 1.37;
    const h = tree ? 5 + 4 * cover + random() * 5 : r * (0.72 + random() * 0.7);
    zone.solids.push(
      round(tree ? (type < 0.93 * cover ? 'pine' : 'oak') : 'rock', x, z, +r.toFixed(2), +h.toFixed(2))
    );
    count--;
  }
}
populate(downs, 'downs', 71, 843);
populate(wood, 'wood', 192, 346);
populate(rise, 'rise', 105, 9321);
// Keep the established patrols and sightlines. A few trees beyond the last
// outcrop frame the continuation of the lane through the next pasture.
downs.solids.push(
  round('oak', -8.5, -68, 0.41, 8.3),
  round('oak', 10.2, -69, 0.48, 10.1),
  round('oak', -17.3, -64.2, 0.46, 9.6),
  round('pine', -20, -62.4, 0.34, 10.8)
);

// The low end is for unloading. Keep the vane and the western road clear.
downs.sites.push(mechanism('landing', 'Cradle landing', -59, 5));
downs.solids.push({ ...box('landing', -56.7, 5.6, 2.4, 3.6, 4.8), id: 'landing' });

// Keep the interaction spot immediately in front of the solid brass post.
// These sites were surveyed after the seeded tree and boulder layout.
function vane(zone, id, name, x, z, dx, dz, clue, line) {
  zone.sites.push({ kind: 'vane', id, name, x, z, clue, line });
  zone.solids.push({ ...round('vane', x + dx, z + dz, 0.27, 2.25), id });
}
vane(
  downs,
  'salt',
  'Salt vane',
  -62,
  7,
  -1.2,
  -0.4,
  'West in the Downs, just south of the rope bridge.',
  'A high whistle. The sails across Salt Stair turn into the wind.'
);
vane(
  downs,
  'weir',
  'Weir vane',
  41,
  -7,
  1.15,
  -0.63,
  'East in the Downs, south of the copperback’s ore shelf.',
  'Two clear notes. A third travels under the water towards Rookfast.'
);
vane(
  wood,
  'fen',
  'Fen vane',
  -10,
  -49,
  0.5,
  -1.25,
  'Beyond the Hart, west of the causeway to Glassmere.',
  'A low echo. It sounds before the hammer touches brass.'
);

// Each owner gets a private copy of this floor plan. The inn door is an
// interaction and never an automatic road crossing.
const room = {
  name: 'Your room',
  description: 'Private lodgings',
  private: true,
  outline: [
    [-5.5, -6],
    [5.5, -6],
    [5.5, 6],
    [-5.5, 6]
  ],
  sites: [
    { kind: 'chest', name: 'Storage chest', x: 0, z: -3.8 },
    { kind: 'exit', name: 'Return outside', x: 0, z: 5 }
  ],
  solids: [
    box('wall', 0, -6, 11.4, 0.3, 5.8),
    box('wall', 0, 6, 11.4, 0.3, 5.8),
    box('door', 0, 5.69, 2.33, 0.52, 2.91),
    box('wall', -5.5, 0, 0.3, 12, 5.8),
    box('wall', 5.5, 0, 0.3, 12, 5.8),
    box('chest', 0, -5.05, 2.1, 1, 1.15),
    box('bed', -3.7, -3.8, 2.3, 3.3, 1.35),
    box('desk', 4.48, -2.8, 1.4, 3.18, 1.56),
    box('shelves', -4.84, 2.45, 0.85, 3.55, 3.12),
    box('hearth', 4.69, 2.8, 1.4, 2.55, 4.9)
  ],
  spawns: []
};

// The castle occupies the same twelve-sided curtain visible from Glassmere.
// Build collision along each curtain, including its projecting turrets.
const rookfast = {
  name: 'Rookfast',
  description: 'Swift Court and the west arcade',
  streets: [
    [
      [0, 41],
      [0, 21]
    ],
    [
      [10, 21],
      [10, 17]
    ],
    [
      [43, 21],
      [-27, 21],
      [-27, -26],
      [43, -26],
      [43, 21]
    ]
  ],
  settlement: true,
  outline: [
    [-52, -52],
    [46, -52],
    [46, 36],
    [3, 36],
    [3, 41],
    [-3, 41],
    [-3, 36],
    [-52, 36]
  ],
  sites: [
    road('Crownmead', 0, 41, 'mead', 0, -38, 2),
    {
      kind: 'inn',
      name: 'Your room',
      inn: 'Swift & Crown',
      directions: 'west of the south gate',
      x: -15,
      z: 24
    },
    { kind: 'door', name: 'Audience chamber', x: 10, z: 18, destination: 'court', landing: [0, 11] },
    npc(
      'Pip',
      -3.6,
      27,
      'Blue door for a bed. Follow the red paving east for the Regent. The forge is beyond the market.'
    ),
    npc('Wren', -19, 22, 'My brother keeps the Swift & Crown. Go in and you’ll wake here if you fall.'),
    npc('Lio', -31, 15, 'If you carry a flask each, you’ll both make it home.'),
    npc('Fara', -31, 3, 'I trade in fleece and spun silk. Ask Senn to fit you for a surcoat.'),
    npc('Meret', -31, -9, 'Rooksteel takes three weights of ore. Mind the sparks.'),
    {
      ...npc(
        'Senn',
        -30,
        -25,
        'Open Craft here for rooksteel and watch armour. Hunt crabs in Rushbank for shell.'
      ),
      forge: true
    },
    {
      ...npc(
        'Captain Ren',
        -11,
        -18,
        'Open Jobs to change your calling, or Skills to switch training paths. The watch needs every trade.',
        [
          [-11, -18],
          [-18, -18],
          [-18, -10],
          [-11, -10]
        ]
      ),
      trainer: true
    },
    npc(
      'Tavia',
      12,
      -32,
      'Every swift in the north orchard flew west this morning. The middle spire went quiet.'
    ),
    npc('Bellfounder', -15, -37, 'The first bell we cast is still down there, under the arches.'),
    npc(
      'Usher',
      24,
      22,
      'The Regent hears petitions through the brass doors. Speak to Marshal Io about the west trail.'
    ),
    npc('Orris', 41, -17, 'Seven arches, seven tolls. At low water you can hear an eighth.')
  ],
  spawns: [],
  solids: [
    box('parapet', -53, -8, 2, 90, 7),
    box('parapet', 47, -8, 2, 90, 1.3),
    box('parapet', -3, -53, 100, 2, 8),
    box('parapet', -48, 37, 11, 2, 7),
    box('parapet', 44.5, 37, 5, 2, 7),
    // The riverside lane passes under the first of the Seven Arches.
    box('pier', 47, 9, 5, 5.2, 6),
    box('pier', 35, 9, 5, 5.2, 6),
    box('gate', -23, 39.4, 41, 3, 10),
    box('gate', 23, 39.4, 41, 3, 10),
    round('tower', -7, 40, 4.3, 16),
    round('tower', 7, 40, 4.3, 16),
    { ...box('house', -15, 30, 11, 8, 7), inn: true },
    box('house', -29, 30, 9, 8, 5.6),
    box('house', 28, 31, 10, 7, 6.8),
    box('house', -44, 25, 9, 12, 7),
    box('house', -44, 10, 9, 10, 6),
    box('house', -44, -5, 9, 11, 8),
    box('forge', -40, -25, 10, 11, 6),
    box('house', -36, -44, 12, 8, 7),
    box('hall', -15, -45, 14, 9, 8),
    box('house', 6, -45, 10, 8, 6),
    box('house', 31, -45, 12, 8, 7),
    box('furnace', -28, -28, 1.48, 2.36, 5.84),
    box('anvil', -32, -23, 1.18, 0.83, 1.04),
    box('arms', -34, -25, 1, 2, 2),
    ...['flasks', 'cloth', 'iron'].map((wares, i) => ({
      ...box('stall', -33.5, 15 - i * 12, 1.88, 3.58, 2.8),
      wares
    })),
    round('well', -17, 6, 1.65, 3.8),
    round('well', 19, -31, 1.65, 3.8),
    ...[-25, -7, 3, 23, 35].map((x) => round('oak', x, -34, 0.46, 9)),
    round('oak', -23, 18, 0.45, 8),
    round('oak', -22, -5, 0.44, 9),
    round('oak', -6, 19, 0.41, 9),
    round('oak', 36, 26, 0.5, 10)
  ]
};
for (let i = 0; i < 12; i++) {
  const a = (i * Math.PI) / 6,
    b = ((i + 1) * Math.PI) / 6;
  const x = 16 + 24 * Math.sin(a),
    z = 16 * Math.cos(a);
  rookfast.solids.push(round('turret', x, z, 1.72, 17));
  for (let k = 1; k < 8; k++) {
    const t = k / 8;
    rookfast.solids.push(
      round('curtain', x + t * (16 + 24 * Math.sin(b) - x), z + t * (16 * Math.cos(b) - z), 1.17, 12)
    );
  }
}
const court = {
  name: 'Audience chamber',
  description: 'Rookfast · The hall of swifts',
  interior: true,
  outline: [
    [-13, -18],
    [13, -18],
    [13, 16],
    [-13, 16]
  ],
  sites: [
    { kind: 'door', name: 'Swift Court', x: 0, z: 14, destination: 'rookfast', landing: [10, 21] },
    npc(
      'Regent Elin',
      0,
      -12,
      'There should be a thousand swifts above us. Ask Tavia in the north orchard where they went.'
    ),
    npc('Marshal Io', -6, -6, 'I need a pair of steady hands on the west trail.'),
    npc(
      'Archivist Vale',
      6,
      -6,
      'The bellfounder west of the orchard denies making an eighth bell. Ask again.'
    ),
    npc(
      'Herald',
      4,
      6,
      'The Marshal takes petitions on the left. The Archivist keeps the rolls on the right.'
    )
  ],
  solids: [
    box('wall', 0, -18, 27, 0.6, 15),
    box('wall', 0, 16, 27, 0.6, 15),
    box('wall', -13, -1, 0.6, 34, 15),
    box('wall', 13, -1, 0.6, 34, 15),
    box('throne', 0, -15, 3, 2, 5),
    ...[-9, 9].flatMap((x) => [-13, -5, 3, 11].map((z) => round('column', x, z, 0.84, 14)))
  ],
  spawns: []
};

// Append after seeding to keep established patrols and saved positions intact.
wood.outline.splice(
  wood.outline.findIndex(([x]) => x === -54),
  1,
  [-54, 4],
  [-54, -4]
);
wood.solids = wood.solids.filter((o) => !(o.x < -28 && Math.abs(o.z) < 3.6));
for (const side of [-1, 1]) wood.solids.push(round('thorn', -51, side * 3.7, 0.44, 5.7));
wood.sites.push(road('Thornhush · Nest Lv. 10–12', -54, 0, 'nest', 26, 0, 2.6));
wood.spawns.push(spawn('Rime moth', -33, 0), spawn('Ironback', -44, 0, Math.PI / 2));
const nest = {
  name: 'Thornhush',
  description: 'Stillwood nest · Lv. 10–12',
  nest: true,
  outline: [
    [-34, -12],
    [-27, -22],
    [-8, -26],
    [14, -22],
    [27, -14],
    [32, -4],
    [32, 4],
    [24, 17],
    [7, 23],
    [-15, 24],
    [-32, 14]
  ],
  sites: [
    road('Stillwood', 32, 0, 'wood', -48, 0, 2.6),
    node('thorn', 'ore', -26, 10),
    node('pool', 'reed', 4, -19)
  ],
  spawns: [
    spawn('Cinderback', 14, 0, Math.PI / 2),
    spawn('Shroud moth', 16, -12),
    spawn('Shroud moth', 16, 12),
    spawn('Briar hind', 3, -9),
    spawn('Cinderback', 3, 9, Math.PI / 2),
    spawn('Shroud moth', -2, 0),
    spawn('Shroud moth', -10, -15),
    spawn('Cinderback', -11, 15, -1),
    spawn('Briar hind', -23, 12),
    spawn('Shroud moth', -22, -13),
    spawn('The White Bough', -21, 0, Math.PI / 2)
  ],
  solids: [
    ...[-1, 1].flatMap((side) => [
      round('thorn', 29, side * 3.7, 0.44, 5.7),
      ...Array.from({ length: 8 }, (_, i) =>
        round('briar', -30 + i * 0.32, side * (i + 1), 0.45, 3 + ((i * 7) % 6))
      ),
      round('pine', 25, side * 6, 0.5, 14),
      round('pine', 20, side * 8, 0.42, 11),
      round('rock', 9, side * 6, 1.4, 2.4),
      round('pine', 8, side * 8, 0.46, 12),
      round('pine', -6, side * 7, 0.65, 15),
      round('rock', -8, side * 8, 1.4, 2),
      round('pine', -29, side * 6, 0.6, 13),
      round('pine', -15, side * 19, 0.47, 13),
      round('pine', 10, side * 18, 0.4, 10),
      round('pine', -3, side * 18, 0.53, 14)
    ])
  ]
};
module.exports = { city, downs, wood, rise, stair, mere, rush, scar, mead, room, rookfast, court, nest };
