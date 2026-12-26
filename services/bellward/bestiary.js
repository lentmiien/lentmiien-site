// Author encounters by species, never by the level or size of the party.
// Each anchor is [level, HP, strike]. Keep the teaching fights distinct.
// The later anchors are exercised offline before opening their job levels.
const anchors = [
  [1, 30, 4],
  [2, 54, 7],
  [3, 70, 10],
  [4, 96, 12],
  [5, 116, 14],
  [6, 144, 16],
  [7, 174, 18],
  [8, 207, 20],
  [12, 303, 26],
  [20, 455, 38],
  [30, 670, 52],
  [40, 920, 68]
];

function vitals(level, { boss = false, health = 0, force = 0 } = {}) {
  const i = anchors.findIndex(([at]) => at >= level);
  if (!Number.isInteger(level) || level < 1 || i < 0) throw new RangeError('Unknown encounter level');
  const [end, hp, power] = anchors[i];
  const [start, low, weak] = anchors[i - 1] || anchors[i];
  const t = end === start ? 1 : (level - start) / (end - start);
  return {
    level,
    boss,
    hp: Math.round((low + (hp - low) * t + health) * (boss ? 1.25 : 1)),
    power: Math.round((weak + (power - weak) * t + force) * (boss ? 1.15 : 1))
  };
}

module.exports = { vitals };
