const jobs = require('./jobs');
const { equipment, recipes, slots } = require('./equipment');

const portraits = {
  lookAsh: 'Chestnut crop',
  lookCopper: 'Copper buns',
  lookBeard: 'Sandy beard',
  lookNight: 'Long black hair'
};

const creatures = {
  'Tuft hare': {
    level: 1,
    respawnSeconds: 35,
    sense: 'passive',
    notice: 0,
    space: 1.1,
    speed: 2.8,
    hp: 30,
    power: 4,
    xp: 12,
    loot: ['hide']
  },
  Copperback: {
    level: 2,
    respawnSeconds: 45,
    sense: 'sight',
    notice: 8,
    space: 1.58,
    speed: 3.1,
    hp: 54,
    power: 7,
    xp: 20,
    loot: ['ore']
  },
  'Hush moth': {
    level: 3,
    respawnSeconds: 55,
    sense: 'sound',
    notice: 6,
    space: 1.26,
    speed: 3.6,
    hp: 70,
    power: 10,
    xp: 30,
    loot: ['silk']
  },
  'Hollow Hart': {
    level: 5,
    respawnSeconds: 300,
    sense: 'territory',
    notice: 7,
    space: 1.96,
    speed: 4.4,
    hp: 145,
    power: 16,
    xp: 60,
    loot: ['antler'],
    pulse: { at: [80, 36], radius: 4, duration: 3000, power: 12 }
  }
};
const zones = require('./fields');

// Prices are per unit, from the courier's point of view. Common stock only.
const merchants = {
  Nim: { role: 'Apothecary', location: 'West stall, north of Orrin', stock: { Tonic: 6, reed: 3 } },
  Daro: { role: 'Materials', location: 'East stall, north of Vey', stock: { hide: 7, ore: 10 } },
  Kes: {
    role: 'Outfitter',
    location: 'South of Orrin, toward the inn',
    stock: { Sandals: 32, Boots: 48, Coat: 60 }
  }
};
const salePrices = {
  reed: 1,
  hide: 2,
  ore: 4,
  silk: 7,
  antler: 18,
  Tonic: 3,
  Coat: 8,
  Robe: 21,
  Buckler: 13,
  Lens: 15,
  Pick: 8,
  Quiver: 6,
  Grip: 12,
  Boots: 12,
  Sandals: 6,
  Horn: 35,
  ...Object.fromEntries(Object.values(jobs).map(({ weapon }) => [weapon, 15]))
};

const story = [
  [
    'Speak to Sela in Larkspire',
    'We rang for sunrise and nothing came out. Find two hares in the Downs. Their nests hum.'
  ],
  ['Defeat two tuft hares in Linnet Downs', 'Listen for the hum in their fur.'],
  [
    'Return to Sela',
    'These fibres sing my mother’s lullaby. Follow the sound north through the Downs. Free the note from the Hollow Hart.'
  ],
  ['Defeat the Hollow Hart in Stillwood', 'Take a coat and a friend. The wood is hungry.'],
  [
    'Bring the note to Sela',
    'It rang! But there was an answer from beneath the sea. Take my bell pin. We’ll need passage to Ossa.'
  ],
  ['Dawn restored · Ossa passage pending', 'Each morning the sea answers a little closer.']
];

// EXP, evidence and every battle drop use the same circle at defeat.
const rewardRadius = 12;
const levels = [0, 240, 640, 1300, 2400];
const capacity = { pack: 20, upgrade: 4, room: 240 };
const actionSets = 3;
const shortcuts = {
  tonic: 'Tonic',
  attack: 'Attack',
  use: 'Interact',
  target: 'Next foe',
  lock: 'Lock on',
  assess: 'Assess',
  loot: 'Loot',
  map: 'Map',
  journal: 'Journal',
  gear: 'Field kit',
  stats: 'Stats'
};
module.exports = {
  jobs,
  equipment,
  recipes,
  merchants,
  salePrices,
  slots,
  zones,
  creatures,
  story,
  portraits,
  rewardRadius,
  levels,
  capacity,
  actionSets,
  shortcuts
};
