// Offline balance probe. Run with Node in a fresh process. The actual server
// never loads this script and only offers the levels in the live catalog.
const assert = require('node:assert/strict');
const { trial, party } = require('./measure-combat.cjs');
const { jobs, creatures, levels } = require('../../../services/bellward/catalog');
const { thresholds } = require('../../../services/bellward/progression');
const { vitals } = require('../../../services/bellward/bestiary');

const roster = Object.keys(jobs);
function compare(species, level, options = {}) {
  const config = { level, tonics: 0, actions: 'all', ...options };
  const solo = roster.map((job) => trial([job], species, { ...config, ranged: true }));
  const wins = solo.filter((r) => r.won).length;
  const duo = trial(party.slice(0, 2), species, config);
  const result = (r) => (r.won ? 'win ' + Math.ceil(r.seconds) + 's' : 'loss');
  process.stdout.write(
    [
      species,
      level,
      creatures[species].level,
      config.equipped || 'issued',
      config.evade ? 'dodge' : 'hold',
      config.actions,
      ...solo.map(result),
      wins + '/6',
      result(duo) + ' / ' + duo.lost
    ].join(' | ') + '\n'
  );
  return { wins, duo };
}
process.stdout.write(
  ['Enemy', 'Job', 'Foe', 'Gear', 'Ring', 'Arts', ...roster, 'Solo wins', 'Bulwark + Cantor / KOs'].join(' | ') +
    '\n'
);
for (const [species, foe] of Object.entries(creatures)) {
  if (foe.boss) continue;
  if (foe.level > levels.length) {
    const { duo } = compare(species, levels.length, { equipped: 'rookfast' });
    assert.ok(duo.won && !duo.lost);
    continue;
  }
  for (const level of new Set([foe.level, Math.min(levels.length, foe.level + 1)])) {
    const { wins } = compare(species, level);
    assert.ok(wins >= 4, 'Most jobs should have a route through ' + species + ' at level ' + level);
  }
}
for (const species of ['Hollow Hart', 'Old Bellwether']) {
  const level = Math.min(levels.length, creatures[species].level);
  const { wins } = compare(species, level);
  const equipped = 'full';
  compare(species, level, { equipped });
  const trained = compare(species, level, { equipped, evade: true });
  assert.ok(trained.wins >= wins && trained.duo.won && !trained.duo.lost);
}

for (const evade of [false, true]) {
  const { duo, wins } = compare('The White Bough', 10, { equipped: 'rookfast', evade });
  assert.ok(wins < 3, 'The nest boss should challenge a solo courier');
  if (evade) assert.ok(duo.won && !duo.lost);
}

// Count clean wins separately from victories with a casualty. Use the
// catalog order once per distinct pairing to keep opening turns reproducible.
function pairs(level, evade, tonics) {
  const intact = [];
  let wins = 0;
  for (const [i, first] of roster.entries()) {
    for (const second of roster.slice(i + 1)) {
      const result = trial([first, second], 'The White Bough', {
        level,
        evade,
        equipped: 'rookfast',
        actions: 'all',
        tonics
      });
      if (!result.won) continue;
      wins++;
      if (!result.lost) intact.push(first + '/' + second);
    }
  }
  const row = [
    'Bough pairs · Lv ' + level + (evade ? ' dodge' : ' hold'),
    tonics + ' tonics each',
    wins + ' wins',
    intact.length + ' intact',
    intact.join(', ') || '—'
  ];
  process.stdout.write(row.join(' · ') + '\n');
  return intact.length;
}
for (const level of [8, 9, 10]) {
  for (const tonics of [0, 6]) {
    const hold = pairs(level, false, tonics);
    const dodge = pairs(level, true, tonics);
    assert.ok(dodge > hold, 'Dodging the bells should protect more pairs');
    if (level === 8) assert.ok(dodge < 8, 'The nest should challenge most early pairs');
    if (level === 10) assert.ok(dodge >= 10, 'Most prepared pairs should be able to win');
  }
}

// Keep the approach, sightlines, timing, skill list and equipment fixed.
// Only extend EXP thresholds and change the training opponent's vitals in
// this process. Also try a hardy specimen and an unassisted auto-attack.
const cap = levels.length;
// Swap exactly one profile at a time, even when an assertion fails.
function forecast(species, level, stats, options = {}) {
  const live = creatures[species];
  try {
    creatures[species] = { ...live, ...stats };
    return compare(species, level, { equipped: 'full', ...options });
  } finally {
    creatures[species] = live;
  }
}
const specimen = 'Sedge crab';
try {
  levels.push(...thresholds(40).slice(cap));
  for (const level of [16, 20, 24, 32, 36, 40]) {
    for (const gap of [2, 1, 0]) {
      const base = vitals(level - gap);
      // At one level below, also vary the terrain, speed and element.
      // Use the same HP and strike so a hardier species cannot skew the curve.
      const targets = gap === 1 ? Object.keys(creatures).filter((name) => !creatures[name].boss) : [specimen];
      for (const species of targets) {
        const { wins, duo } = forecast(species, level, base);
        assert.ok(duo.won && !duo.lost, 'Bulwark and Cantor should stay standing');
        if (gap && level <= 24) assert.ok(wins >= 4, 'Most trained jobs can solo a lower mid-level foe');
        if (gap === 1 && level >= 36) assert.ok(wins > 0 && wins <= 3, 'Late solo wins should depend on matchup');
      }
      if (gap === 1) {
        forecast(specimen, level, base, { actions: 'none' });
        process.stdout.write('Hardy · ');
        forecast(specimen, level, vitals(base.level, { health: Math.round(base.hp * 0.12), force: 2 }));
        // Keep the crab's HP fixed to separate gear progression from incoming damage.
        if (level >= 32) {
          forecast(specimen, level, base, { equipped: 'rookfast' });
          for (const equipped of ['full', 'rookfast']) {
            process.stdout.write('85% strike · ');
            forecast(specimen, level, { ...base, power: Math.round(base.power * 0.85) }, { equipped });
          }
        }
      }
    }
  }
} finally {
  levels.length = cap;
}
