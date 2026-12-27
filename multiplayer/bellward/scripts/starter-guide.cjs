// Generate the values that players can check in the kit from the same
// definitions as the server. The design book covers future content separately.
const { readFileSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const catalog = require('../../../services/bellward/catalog');
const rules = require('../js/training')(catalog);
const { statusGlyphs } = require('../js/actions.js');
const { jobs, equipment, slots, recipes, creatures, levels, shortcuts, actionSets } = catalog;

const lines = [
  '# Starter reference',
  '',
  '[How to play](../README.md) · [Job design](callings.md) · [Combat](battle.md) · [Inventory](craft.md)',
  '',
  'This page follows the playable catalog. Run `node multiplayer/bellward/scripts/starter-guide.cjs` to refresh the tables and [status icons](status-icons.svg).',
  ''
];

function table(columns, rows) {
  const row = (parts) => '| ' + parts.join(' | ') + ' |';
  lines.push(row(columns), row(columns.map(() => '---')), ...rows.map(row), '');
}

const attributes = {
  hp: 'HP',
  mp: 'MP',
  power: 'attack',
  defense: 'defense',
  range: 'm reach',
  healing: 'healing',
  potency: 'potency',
  resistance: 'status resistance',
  regen: 'field recovery'
};
function stats(values) {
  return Object.entries(values)
    .map(([id, n]) => (n > 0 ? '+' : '') + n + (id === 'resistance' ? '% ' : ' ') + attributes[id])
    .join(', ');
}

const all = Object.entries(jobs);
lines.push(
  '## Jobs and equipment categories',
  '',
  'Values are for level one with the issued weapon. Each level adds 8 HP, 4 MP and 1 attack before passives. Other weapons replace the starting reach. Equipment bonuses and learned traits then add to these values.',
  ''
);
table(
  ['Job', 'Starts with', 'HP', 'MP', 'Attack', 'Reach', 'Allowed categories'],
  all.map(([name, job]) => [
    name,
    job.weapon,
    job.hp,
    job.mp,
    job.power,
    job.range + ' m',
    job.categories.join(', ')
  ])
);

lines.push(
  '## Skills',
  '',
  'Basic attacks are free. A successful ability spends MP once per use, even when several friends or enemies are affected. Outside combat, recover 2 MP every two seconds, or 8 in town or at home. Every job earns one skill per level. Passives take effect immediately. Assign an active skill to a key in Skills or Actions. Branches are shown in the default order. Train the other one first at Orrin or Captain Ren to switch the levels at which they unlock.',
  ''
);
function unlocks(name) {
  const skills = [...rules.abilities(name, 0), ...rules.passives(name, 0)].sort((a, b) => a.at - b.at);
  if (skills.length !== levels.length || skills.some((skill, index) => skill.at !== index + 1))
    throw new Error(name + ' needs one skill per job level');
  return skills;
}

const labels = ['Signature', 'First passive', 'First active', 'Second passive', 'Second active'];
table(
  ['Level', 'Total EXP', 'EXP since last level', 'Unlock'],
  unlocks(all[0][0]).map((skill, i) => [
    skill.at,
    levels[i],
    levels[i] - (levels[i - 1] || 0),
    labels[i] ||
      catalog.techniques.find((a) => a.at === skill.at)?.name ||
      (skill.stats ? 'Job passive' : 'Job combat skill')
  ])
);
for (const [name] of all) {
  const paths = rules.tree(name, 0);
  lines.push('### ' + name, '');
  table(
    ['Level', 'Path', 'Skill', 'MP', 'Base damage', 'Recast', 'Effect'],
    unlocks(name).map((skill) => {
      const branch = paths.find((b) => b.passiveAt === skill.at || b.activeAt === skill.at);
      const path = skill.at === 1 ? 'Signature' : catalog.techniques.includes(skill) ? 'Courier' : 'Mastery';
      return [
        skill.at,
        branch?.name || path,
        skill.name,
        skill.mp || '—',
        skill.damage ? skill.damage + ' ' + (skill.element || 'neutral') : '—',
        skill.seconds ? skill.seconds + ' s' : '—',
        skill.stats ? 'Passive · ' + stats(skill.stats) : skill.effect
      ];
    })
  );
}

lines.push(
  '## Action sets',
  '',
  'Initial bindings in key order. Assign a learned action in any slot. Restore defaults affects only the displayed set.',
  ''
);
table(
  ['Set', ...'1234567890'],
  Array.from({ length: actionSets }, (_, i) => [
    i + 1,
    ...rules.freshSet('Bulwark', i).map((id) => (id === 'skill' ? 'Signature' : shortcuts[id] || 'Empty'))
  ])
);

lines.push(
  '## Gear and crafting',
  '',
  'Issued gear and keepsakes take no space. Crafting consumes only carried ingredients at Vey or Senn. Only Senn in Rookfast works rooksteel and ivory. Put on the result in Gear. A bow or spear occupies both hands and accepts only its matching accessory.',
  ''
);
const ingredients = (id) =>
  Object.entries(recipes[id])
    .map(([item, n]) => n + ' ' + item)
    .join(' + ');
for (const [slot, title] of Object.entries(slots)) {
  lines.push('### ' + title, '');
  table(
    ['Item', 'Category', 'Effects', 'Conditions', 'Source'],
    Object.entries(equipment)
      .filter(([, item]) => item.slot === slot)
      .map(([id, item]) => [
        item.name,
        item.category,
        [item.reach && item.reach + ' m', stats(item.stats)].filter(Boolean).join(', '),
        [
          item.job && item.job + ' only',
          item.requires && 'Requires ' + item.requires,
          item.twoHands && 'Two hands'
        ]
          .filter(Boolean)
          .join(', ') || '—',
        item.issued ? 'Issued' : item.quest ? 'Sela' : (item.forge ? 'Senn only · ' : '') + ingredients(id)
      ])
  );
}
lines.push('### Drinks', '');
table(
  ['Item', 'At either forge', 'Nim charges', 'Sell for', 'Use'],
  Object.values(catalog.medicines).map(({ item, effect }) => [
    item,
    ingredients(item),
    catalog.merchants.Nim.stock[item] + ' marks',
    catalog.salePrices[item] + ' marks',
    effect
  ])
);

lines.push(
  '## Field rewards',
  '',
  'The server rolls each item independently for the whole group. Quest evidence is personal and guaranteed. For starred animals the time below is the wait for the ordinary animal to return. See [rare sightings](../README.md#rare-sightings) and [timed effects](battle.md#timed-effects).',
  '',
  'Use G for drop chances and hazards before a pull. Each creature takes extra damage from the element to its left in the cycle and resists the next. All other damage, including regular attacks, stays neutral. A gap of four levels in your favour stops unprovoked attacks.',
  '',
  Object.keys(catalog.elements).concat(Object.keys(catalog.elements)[0]).join(' → '),
  ''
);
table(
  ['Enemy', 'Level', 'HP', 'Strike', 'Sense', 'Affinity', 'Weak to', 'Resists', 'Drops', 'Respawn'],
  Object.entries(creatures).map(([name, foe]) => {
    const { weak, resists } = rules.matchup(foe);
    return [
      name + (foe.boss ? ' · Boss' : foe.rare ? ' · ★ Rare' : ''),
      foe.level,
      foe.hp,
      foe.power,
      foe.sense,
      foe.element,
      weak + ' +' + foe.affinity + '%',
      resists + ' −' + foe.affinity + '%',
      foe.loot.map(({ item, chance }) => item + ' ' + chance + '%').join(', ') +
        (foe.questDrop
          ? ' · ' + foe.questDrop.item + ' 100% for the request in ' + catalog.zones[foe.questDrop.zone].name
          : ''),
      foe.respawnSeconds + ' s'
    ];
  })
);

lines.push(
  '## EXP per courier',
  '',
  'Compare the enemy to the highest active job in the [reward circle](battle.md#sharing-a-field) of ' +
    catalog.rewardRadius +
    ' m at defeat. Each extra member adds 20% of the base before division. Round each share once. The table includes future level differences.',
  ''
);
table(
  ['Enemy relative to company', 'Base', 'Solo', 'Pair', 'Four', 'Eight'],
  [-4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8].map((gap) => [
    gap === -4 ? '−4 or lower' : gap === 8 ? '+8 or higher' : gap > 0 ? '+' + gap : gap || 'Even',
    rules.baseExp(5 + gap, 5),
    ...[1, 2, 4, 8].map((n) => rules.share(5 + gap, 5, n))
  ])
);

// Keep the icon reference in sync with the field and action bars.
function iconSheet() {
  const parts = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 910 308" font-family="system-ui, sans-serif">',
    '<title>Bellward status icons</title>',
    '<rect width="910" height="308" rx="12" fill="#171A20"/>'
  ];
  const benefits = ['guard', 'haste', 'attackUp', 'ward', 'defenseUp', 'regeneration', 'bitterleaf'];
  const labels = { ward: 'Resistance', bitterleaf: 'Bitterleaf' };
  function row(y, title, ids) {
    parts.push(
      '<text x="22" y="' + y + '" font-size="17" font-weight="600" fill="#FFC247">' + title + '</text>'
    );
    ids.forEach((id, i) => {
      const words = id.replace(/[A-Z]/g, (c) => ' ' + c.toLowerCase());
      const label = labels[id] || words[0].toUpperCase() + words.slice(1);
      const tone = benefits.includes(id) ? '#19E3E3' : '#FF7E79';
      const path = statusGlyphs[id];
      if (!path) throw new Error('Missing status glyph ' + id);
      parts.push(
        `<g id="${id}" transform="translate(${77 + i * 126} ${y + 52})">`,
        `<rect x="-28" y="-28" width="56" height="56" rx="9" fill="${tone}" fill-opacity=".09"/>`,
        `<path transform="scale(1.5) translate(-12 -12)" fill="none" stroke="${tone}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="${path}"/>`,
        `<text y="53" font-size="15" text-anchor="middle" fill="#E8ECF2">${label}</text></g>`
      );
    });
  }
  row(31, 'Active effects and medicine', ['guard', 'haste', 'attackUp', 'attackDown', 'poison', 'ward', 'bitterleaf']);
  parts.push('<path d="M22 155H888" stroke="#2B313C"/>');
  row(182, 'Available for future effects', ['defenseUp', 'defenseDown', 'regeneration', 'slow', 'silence', 'root', 'blind']);
  return parts.concat('</svg>', '').join('\n');
}

function publish(file, source) {
  const destination = resolve(__dirname, '../../../documentation/bellward/design', file);
  if (process.argv.includes('--check')) {
    if (readFileSync(destination, 'utf8').replaceAll('\r\n', '\n') !== source) {
      throw new Error('Refresh ' + file + ' with node multiplayer/bellward/scripts/starter-guide.cjs');
    }
  } else writeFileSync(destination, source);
}

publish('starter-guide.md', lines.join('\n'));
publish('status-icons.svg', iconSheet());
