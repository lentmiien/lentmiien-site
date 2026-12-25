// The playtest desk reads the router's live World. It never calls play,
// refreshes a seat or exposes a key from the account-to-character map.
const { jobs, levels, zones } = require('./catalog');
const { uuid } = require('./commands');
const { level, stats, gainExperience } = require('./inventory');

function roster(world, now = Date.now()) {
  const players = world.active(now).map((p) => {
    const current = level(p);
    const { hp, mp, power, defense, range, potency, healing } = stats(p);
    return {
      visit: p.visit,
      id: p.id,
      alias: p.alias,
      area: zones[p.zone].name,
      job: p.job,
      level: current,
      xp: p.xp[p.job],
      next: levels[current],
      hp: p.hp,
      maxHp: hp,
      mp: p.mp,
      maxMp: mp,
      power,
      defense,
      range,
      potency,
      healing,
      fighting: world.inCombat(p)
    };
  });
  return { cap: levels.length, players };
}

const validLevel = (n) => Number.isInteger(n) && n > 0 && n <= levels.length;

function raise(world, input, now = Date.now()) {
  if (!input || Object.getPrototypeOf(input) !== Object.prototype || Object.keys(input).length !== 4) return 400;
  const { visit, job, from, to } = input;
  if (
    !uuid(visit) ||
    typeof job !== 'string' ||
    !Object.hasOwn(jobs, job) ||
    !validLevel(from) ||
    !validLevel(to) ||
    to <= from
  )
    return 400;

  // Visit changes even on a rejoin. A stale panel cannot touch the same
  // numbered courier in a new world or a different job chosen at Orrin.
  const player = world.active(now).find((p) => p.visit === visit);
  if (!player) return 404;
  if (player.job !== job || level(player) !== from) return 409;
  gainExperience(player, levels[to - 1] - player.xp[job]);
  player.message = 'Playtest · ' + job + ' raised to Lv. ' + to + ' · Check Skills';
  return 200;
}

module.exports = { roster, raise };
