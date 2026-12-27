const jobs = require('./jobs');

const slots = {
  weapon: 'Weapon',
  offhand: 'Off hand',
  body: 'Body',
  feet: 'Feet',
  charm: 'Charm'
};

function piece(name, slot, category, stats, rules = {}) {
  return { name, slot, category, stats, ...rules };
}

const equipment = {
  Knife: piece(
    'Wayfarer knife',
    'weapon',
    'Knives',
    { hp: 6, power: -1 },
    {
      issued: true,
      model: 'Dirk',
      reach: 2.75
    }
  ),
  Primer: piece('Field primer', 'offhand', 'Guides', { healing: 3 }, { issued: true }),
  Linen: piece('Linen wrap', 'body', 'Cloth', { hp: 4 }, { issued: true }),
  Coat: piece('Hide coat', 'body', 'Leather', { defense: 3 }),
  Robe: piece('Silk robe', 'body', 'Cloth', { defense: 1, potency: 2 }),
  Buckler: piece('Brass buckler', 'offhand', 'Shields', { defense: 2, power: -1 }),
  Lens: piece('Glass focus', 'offhand', 'Focuses', { potency: 2 }),
  Pick: piece('Song pick', 'offhand', 'Focuses', { healing: 5 }, { job: 'Cantor' }),
  Quiver: piece('Reed quiver', 'offhand', 'Quivers', { range: 1 }, { requires: 'Bow' }),
  Grip: piece('Wrapped grip', 'offhand', 'Grips', { power: 1 }, { requires: 'Spear' }),
  Boots: piece('Fell boots', 'feet', 'Footwear', { hp: 8 }),
  Sandals: piece('Marsh sandals', 'feet', 'Footwear', { regen: 1 }),
  Gaiters: piece('Felt gaiters', 'feet', 'Footwear', { defense: 1, regen: 1, resistance: 15 }),
  Wick: piece('Riverlight charm', 'charm', 'Charms', { potency: 3, healing: 3 }),
  Horn: piece('Carved antler', 'charm', 'Charms', { power: 1 }),
  Brogues: piece('Plume brogues', 'feet', 'Footwear', { mp: 8, hp: 4 }),
  Clasp: piece('Shell clasp', 'charm', 'Charms', { defense: 2, hp: 4, resistance: 15 }),
  Whorl: piece('Shepherd’s whorl', 'charm', 'Charms', { power: 2, healing: 3 }),
  BellPin: piece('Sela’s bell pin', 'charm', 'Charms', { hp: 8 }, { quest: true })
};

const recipes = {
  Tonic: { reed: 2 },
  Ether: { reed: 1, ore: 1 },
  Bitterleaf: { reed: 2, ore: 1 },
  Coat: { hide: 2, reed: 1 },
  Robe: { silk: 2, reed: 1 },
  Buckler: { ore: 2, reed: 1 },
  Lens: { ore: 1, silk: 1 },
  Pick: { ore: 1, reed: 1 },
  Quiver: { hide: 1, reed: 2 },
  Grip: { hide: 1, silk: 1 },
  Boots: { hide: 2, ore: 1 },
  Sandals: { reed: 2, hide: 1 },
  Gaiters: { down: 2, hide: 1 },
  Wick: { wax: 1, quill: 1, silk: 1 },
  Brogues: { plume: 1, fleece: 1, hide: 1 },
  Clasp: { shell: 1, fleece: 1, ore: 1 },
  Whorl: { curl: 1, plume: 1, silk: 1 },
  Horn: { antler: 1, silk: 1 }
};

equipment.Brigandine = piece(
  'Watch brigandine',
  'body',
  'Leather',
  { defense: 6, hp: 16 },
  { forge: 'rookfast' }
);
equipment.Surcoat = piece(
  'Swift surcoat',
  'body',
  'Cloth',
  { defense: 4, potency: 4, healing: 3 },
  { forge: 'rookfast' }
);
equipment.Diadem = piece(
  'Ivory diadem',
  'charm',
  'Charms',
  { power: 3, potency: 3, hp: 12 },
  { forge: 'rookfast' }
);
recipes.Brigandine = { shell: 2, fleece: 1, ore: 3 };
recipes.Surcoat = { silk: 2, wax: 1, fleece: 2 };
recipes.Diadem = { ivory: 1, antler: 1, silk: 1 };

const weaponTypes = {
  Sabre: 'Sabres',
  Chime: 'Chimes',
  Bow: 'Bows',
  Wand: 'Wands',
  Dirk: 'Knives',
  Spear: 'Spears'
};
for (const [job, { weapon, range }] of Object.entries(jobs)) {
  const category = weaponTypes[weapon];
  const rules = { model: weapon, reach: range, twoHands: ['Bow', 'Spear'].includes(weapon) };
  equipment['Training' + weapon] = piece(
    'Training ' + weapon.toLowerCase(),
    'weapon',
    category,
    {},
    { ...rules, issued: true, job }
  );
  equipment[weapon] = piece(
    'Tempered ' + weapon.toLowerCase(),
    'weapon',
    category,
    { power: 4 },
    { ...rules, tempered: true }
  );
  equipment['Rook' + weapon] = piece(
    'Rooksteel ' + weapon.toLowerCase(),
    'weapon',
    category,
    { power: 8, potency: 2 },
    { ...rules, tempered: true, forge: 'rookfast' }
  );
  recipes['Rook' + weapon] = { ore: 3, shell: 1, wax: 1, silk: 1 };
  recipes[weapon] = { ore: 2, hide: 1 };
}

module.exports = { equipment, recipes, slots };
