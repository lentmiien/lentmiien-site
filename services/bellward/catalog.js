const jobs = require('./jobs');
const { vitals } = require('./bestiary');
const { thresholds } = require('./progression');
const { equipment, recipes, slots } = require('./equipment');

const portraits = {
  lookAsh: 'Chestnut crop',
  lookCopper: 'Copper buns',
  lookBeard: 'Sandy beard',
  lookNight: 'Long black hair',
  lookEmber: 'Ember lynx',
  lookDusk: 'Dusk lynx'
};

// Each attack element has an advantage over the next. An enemy's affinity
// sets the size of its strength and weakness, in percent.
const elements = {
  Fire: 'Ice',
  Ice: 'Wind',
  Wind: 'Earth',
  Earth: 'Lightning',
  Lightning: 'Water',
  Water: 'Fire'
};

// Independent chances per defeat, in whole percentages.
const drop = (item, chance) => ({ item, chance });
const creatures = {
  'Tuft hare': {
    roam: 1.2,
    ...vitals(1),
    respawnSeconds: 60,
    sense: 'passive',
    notice: 0,
    space: 1.1,
    speed: 2.8,
    element: 'Earth',
    affinity: 5,
    loot: [drop('hide', 95), drop('Tonic', 8)]
  },
  Copperback: {
    roam: 2.6,
    ...vitals(2),
    respawnSeconds: 60,
    sense: 'sight',
    notice: 8,
    space: 1.58,
    speed: 3.1,
    element: 'Fire',
    affinity: 6,
    loot: [drop('ore', 85), drop('hide', 10)]
  },
  'Hush moth': {
    roam: 1.1,
    ...vitals(3),
    respawnSeconds: 60,
    sense: 'sound',
    notice: 6,
    space: 1.26,
    speed: 3.6,
    element: 'Ice',
    affinity: 8,
    loot: [drop('silk', 100), drop('Ether', 6)]
  },
  'Salt hen': {
    roam: 1.5,
    ...vitals(4),
    respawnSeconds: 60,
    sense: 'passive',
    notice: 0,
    space: 1.2,
    speed: 3.3,
    element: 'Earth',
    affinity: 8,
    loot: [drop('down', 90), drop('reed', 12)]
  },
  'Mill kite': {
    roam: 2.4,
    ...vitals(6, { health: 28, force: 2 }),
    respawnSeconds: 60,
    sense: 'sight',
    notice: 10,
    space: 1.7,
    speed: 4.7,
    element: 'Wind',
    affinity: 12,
    loot: [drop('quill', 85), drop('down', 12)]
  },
  'Wax eel': {
    questDrop: { id: 'oil', zone: 'mere', item: 'Lamp oil' },
    roam: 1.8,
    ...vitals(7, { health: 38, force: 3 }),
    respawnSeconds: 65,
    sense: 'sound',
    notice: 9,
    space: 1.5,
    speed: 4.1,
    element: 'Water',
    affinity: 15,
    loot: [drop('wax', 90), drop('Ether', 8)]
  },
  'Sedge crab': {
    questDrop: { id: 'float', zone: 'rush', item: 'Net float' },
    ...vitals(7),
    roam: 1.7,
    respawnSeconds: 60,
    sense: 'sound',
    notice: 7,
    space: 1.48,
    speed: 3.5,
    element: 'Water',
    affinity: 14,
    loot: [drop('shell', 90), drop('ore', 10)]
  },
  'Tor ram': {
    ailment: { id: 'attackDown', magnitude: 4, seconds: 8, recast: 14 },
    ...vitals(6),
    roam: 2,
    respawnSeconds: 60,
    sense: 'sight',
    notice: 9,
    space: 1.68,
    speed: 4.2,
    element: 'Earth',
    affinity: 11,
    loot: [drop('fleece', 85), drop('Bitterleaf', 8)]
  },
  Giltwing: {
    ...vitals(5),
    roam: 1.55,
    respawnSeconds: 60,
    sense: 'passive',
    notice: 0,
    space: 1.22,
    speed: 3.7,
    element: 'Fire',
    affinity: 9,
    loot: [drop('plume', 85), drop('down', 10)]
  },
  'Old Bellwether': {
    ...vitals(8, { boss: true }),
    roam: 2.2,
    respawnSeconds: 150,
    sense: 'territory',
    notice: 8,
    space: 2,
    speed: 4.6,
    element: 'Wind',
    affinity: 15,
    loot: [drop('curl', 100), drop('fleece', 30), drop('Bitterleaf', 12)],
    pulse: { at: [157, 58], radius: 5, duration: 2800, power: 28 }
  },
  'Hollow Hart': {
    roam: 2.3,
    ...vitals(5, { boss: true }),
    respawnSeconds: 300,
    sense: 'territory',
    notice: 7,
    space: 1.96,
    speed: 4.4,
    element: 'Lightning',
    affinity: 10,
    loot: [drop('antler', 100), drop('Ether', 15)],
    pulse: { at: [80, 36], radius: 4, duration: 3000, power: 12 }
  }
};
// The west trail teaches the two senses before both patrols overlap inside.
for (const [name, base, rank, loot] of [
  ['Rime moth', 'Hush moth', 8, [drop('silk', 90), drop('Ether', 10)]],
  ['Ironback', 'Copperback', 8, [drop('ore', 90), drop('Bitterleaf', 8)]],
  ['Shroud moth', 'Hush moth', 10, [drop('silk', 90), drop('wax', 25)]],
  ['Cinderback', 'Copperback', 10, [drop('shell', 90), drop('ore', 25)]],
  ['Briar hind', 'Hollow Hart', 11, [drop('antler', 85), drop('fleece', 25)]]
]) {
  const { sense, element, space } = creatures[base];
  creatures[name] = {
    ...vitals(rank),
    sense,
    element,
    space: space * 1.12,
    affinity: 15,
    loot,
    roam: 1.55,
    notice: sense === 'territory' ? 6 : 8,
    speed: 4.7,
    respawnSeconds: 60
  };
}
creatures['The White Bough'] = {
  ...vitals(12, { boss: true, health: 248, force: 1 }),
  sense: 'territory',
  element: 'Lightning',
  affinity: 15,
  space: 2.14,
  roam: 1.6,
  notice: 8,
  speed: 5,
  respawnSeconds: 300,
  loot: [drop('ivory', 100), drop('antler', 35), drop('Ether', 15)],
  rally: 14,
  waveStatus: { id: 'attackDown', magnitude: 4, seconds: 8 },
  armor: 10,
  rootLimit: 1,
  fury: [1750, 1500, 1250, 1000],
  pulse: { at: [480, 280, 100], radius: 5.5, duration: 3000, power: 66 }
};
creatures['Mooncrest hare'] = {
  ...creatures['Tuft hare'],
  ailment: { id: 'attackDown', magnitude: 3, seconds: 6, recast: 12 },
  ...vitals(3),
  rare: true,
  loot: [drop('hide', 100), drop('Bitterleaf', 35), drop('silk', 20)]
};
creatures['Lantern moth'] = {
  ...creatures['Hush moth'],
  ...vitals(6),
  ailment: { id: 'poison', magnitude: 3, seconds: 8, recast: 14 },
  rare: true,
  loot: [drop('silk', 100), drop('wax', 35), drop('quill', 20)]
};
creatures['Rime moth'].ailment = { id: 'poison', magnitude: 3, seconds: 8, recast: 14 };
creatures['Shroud moth'].ailment = { id: 'poison', magnitude: 4, seconds: 8, recast: 14 };
const zones = require('./fields');

// Prices are per unit, from the courier's point of view. Common stock only.
const merchants = {
  Lio: {
    zone: 'rookfast',
    role: 'Chandler',
    location: 'West arcade',
    stock: { Tonic: 6, Ether: 8, Bitterleaf: 10, wax: 38 }
  },
  Fara: {
    zone: 'rookfast',
    role: 'Draper',
    location: 'West arcade',
    stock: { fleece: 25, silk: 18, hide: 7 }
  },
  Meret: {
    zone: 'rookfast',
    role: 'Ironmonger',
    location: 'Forge lane',
    stock: { ore: 10, Buckler: 44, Boots: 48 }
  },
  Nim: {
    role: 'Apothecary',
    location: 'West stall, north of Orrin',
    stock: { Tonic: 6, Ether: 8, Bitterleaf: 10, reed: 3 }
  },
  Daro: { role: 'Materials', location: 'East stall, north of Vey', stock: { hide: 7, ore: 10 } },
  Kes: {
    role: 'Outfitter',
    location: 'South of Orrin, toward the inn',
    stock: { Sandals: 32, Boots: 48, Coat: 60 }
  }
};
const salePrices = {
  ivory: 60,
  Brigandine: 58,
  Surcoat: 52,
  Diadem: 94,
  ...Object.fromEntries(Object.values(jobs).map(({ weapon }) => ['Rook' + weapon, 57])),
  reed: 1,
  hide: 2,
  ore: 4,
  silk: 7,
  antler: 18,
  down: 6,
  quill: 12,
  wax: 15,
  shell: 13,
  fleece: 10,
  plume: 8,
  curl: 29,
  Brogues: 24,
  Clasp: 32,
  Whorl: 51,
  Gaiters: 22,
  Wick: 39,
  Tonic: 3,
  Ether: 6,
  Bitterleaf: 8,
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
    'These fibres sing my mother’s lullaby. Follow the sound north across the Downs and Oakfold Rise. Free the note from the Hollow Hart.'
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
const levels = thresholds(10);
// Each calling earns the courier techniques on its own EXP track.
const techniques = [
  {
    id: 'updraft',
    name: 'Updraft',
    at: 6,
    mp: 8,
    element: 'Wind',
    seconds: 18,
    cue: 'attack',
    damage: 24,
    chainSeconds: 6,
    effect: 'Leave a 6s opening for a friend to trigger Resonance.'
  },
  {
    id: 'lampguard',
    name: 'Lampguard',
    at: 7,
    mp: 14,
    seconds: 32,
    cue: 'guard',
    support: true,
    heal: 14,
    radius: 6,
    guard: 5,
    duration: 4,
    effect: 'Heal allies within 6 m for 14 HP and guard against 5 damage per hit for 4s.'
  }
];
const capacity = { pack: 20, upgrade: 4, room: 240 };
const actionSets = 3;
const medicines = {
  bitterleaf: {
    item: 'Bitterleaf',
    status: { id: 'ward', magnitude: 25, seconds: 120 },
    effect: 'Adds 25% status resistance for 120s'
  },
  tonic: {
    item: 'Tonic',
    stat: 'hp',
    amount: 35,
    recast: 15,
    effect: 'Restores 35 HP plus healing. Drinking in combat starts a 15s cooldown.'
  },
  ether: { item: 'Ether', stat: 'mp', amount: 24, effect: 'Restores 24 MP' }
};
const shortcuts = {
  bitterleaf: 'Bitterleaf',
  ether: 'Ether',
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
  elements,
  medicines,
  story,
  portraits,
  rewardRadius,
  levels,
  techniques,
  capacity,
  actionSets,
  shortcuts
};
