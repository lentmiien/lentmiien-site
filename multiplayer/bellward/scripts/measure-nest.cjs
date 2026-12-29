// From the east mouth onwards the clock, patrols, two sets of normal
// commands, loot and respawns all use the live rules.
const assert = require('node:assert/strict');
const { strength } = require('../../../services/bellward/status');
const { World } = require('../../../services/bellward/world');
const { build, stats, rules } = require('../../../services/bellward/inventory');
const { levels, zones, jobs } = require('../../../services/bellward/catalog');
const { distance, clearLine, free } = require('../js/field');

function prepare(world, job, sweep) {
  world.play(job, { action: '', x: 0, z: 0 }, 0);
  const p = world.characters.get(job);
  Object.assign(p, {
    job,
    zone: 'nest',
    x: 26,
    z: 0,
    hunt: 'bough',
    bag: { Tonic: 6, Ether: sweep ? 5 : 3 }
  });
  p.xp[job] = levels.at(-1);
  const outfit = (build(p).outfit = {
    weapon: 'Rook' + jobs[job].weapon,
    body: jobs[job].categories.includes('Leather') ? 'Brigandine' : 'Surcoat',
    offhand: { Bulwark: 'Buckler', Kestrel: 'Quiver', Cantor: 'Pick' }[job],
    feet: 'Gaiters',
    charm: sweep ? 'Whorl' : 'Clasp'
  });
  for (const item of Object.values(outfit)) {
    assert.equal(rules.restriction(job, outfit, item), '');
    p.bag[item] = 1;
  }
  assert.ok(rules.count(p.bag) <= rules.packLimit(p));
  Object.assign(p, { hp: stats(p).hp, mp: stats(p).mp });
}

// Walk around the two pairs of boulders when changing lanes.
function walk(p, target, move) {
  if (move) {
    const heading = Math.atan2(move * (target.x - p.x), move * (target.z - p.z));
    for (const turn of [0, 0.5, -0.5, 1, -1, 1.55, -1.55, 2, -2]) {
      const x = Math.sin(heading + turn),
        z = Math.cos(heading + turn);
      if (free(zones.nest, p.x + x, p.z + z, 0.47)) return { x, z };
    }
  }
  return { x: 0, z: 0 };
}

function command(p, party, target, now, ready) {
  const d = distance(p, target);
  const { range, hp } = stats(p);
  const evade = target.phase === 'toll' && d < 6.1;
  // Close together instead of shooting from maximum range.
  const move = evade ? -1 : d > Math.min(8, range - 0.3) ? 1 : 0;
  const input = { ...walk(p, target, move), action: '' };
  if (!ready) return input;
  if (!(p.cooldowns.tonic > now) && p.hp < hp - 40 && p.bag.Tonic) input.action = 'tonic';
  else if (p.mp < 12 && p.bag.Ether) input.action = 'ether';
  else if (!evade && clearLine(zones.nest, p, target)) {
    if (p.recast <= now && target.phase !== 'toll' && d <= range) {
      for (const art of rules.abilities(p.job, build(p).first)) {
        if (p.cooldowns[p.job + '/' + art.id] > now || p.mp < art.mp) continue;
        // The shield pair saves MP for the stag with cheap taunts and targeted healing.
        if (p.job === 'Bulwark' && target.name !== 'The White Bough' && !['skill', 'bellRush'].includes(art.id))
          continue;
        if (p.job === 'Cantor' && party[0].job === 'Bulwark' && !art.heal) continue;
        if (target.hp <= 15 && !art.heal) continue; // Finish with a free swing.
        if (art.support && art.haste && strength(p, 'haste', now)) continue;
        // Save restorative attacks for injuries, so the Cantor has MP left for returning patrols.
        if (art.heal && party.every((a) => a.hp >= stats(a).hp - art.heal)) continue;
        input.action = art.id;
        break;
      }
    }
    if (!input.action && d < 22 && p.target !== target.id) input.action = 'attack';
    if (input.action) input.target = target.key;
  }
  return input;
}

function expedition(leader, { interval = 125, log = () => {} } = {}) {
  const world = new World();
  // Limit each courier's button presses independently. Movement and server
  // updates continue between decisions, as when holding a direction.
  const nextAction = new Map();
  // One pair takes every post once. The faster pair then doubles back
  // to clear the returning patrols before the next sentry wakes.
  const sweep = leader === 'Kestrel';
  for (const job of [leader, 'Cantor']) prepare(world, job, sweep);
  const enemies = world.foes.nest,
    [front, back] = world.party;
  const order = sweep ? [0, 2, 4, 7, 8, 9, 10, 6, 3, 5, 1] : [0, 1, 2, 4, 5, 3, 6, 7, 8, 9, 10];
  const defeated = new Set();
  let target,
    kills = 0;
  for (let now = 125; now <= 210000; now += 125) {
    const awake = enemies.find((e) => e.hp && e.focus);
    if (!target?.hp || (!target.focus && awake)) {
      target =
        awake ||
        enemies[order.find((i) => !defeated.has(i))] ||
        enemies.filter((e) => e.hp).sort((a, b) => distance(front, a) - distance(front, b))[0];
    }
    for (const p of world.party) {
      const input = command(p, world.party, target, now, now >= (nextAction.get(p) || 0));
      if (input.action) nextAction.set(p, now + interval);
      assert.equal(world.play(p.job, input, now).status, 200);
      assert.equal(p.zone, 'nest', p.job + ' fell at ' + now / 1000 + ' s fighting ' + target.name);
      if (!target.hp) break;
    }
    if (!target.hp) {
      defeated.add(target.id);
      kills++;
      const living = enemies.filter((e) => e.hp).length;
      log(now / 1000, target.id, target.name, living, front.hp, back.hp);
      if (defeated.size === enemies.length && (!sweep || !living)) {
        assert.equal(front.hunt, 'return');
        assert.equal(back.hunt, 'return');
        return {
          leader,
          interval,
          seconds: now / 1000,
          cleared: defeated.size,
          kills,
          living,
          tonics: 12 - front.bag.Tonic - back.bag.Tonic,
          ethers: (sweep ? 10 : 6) - front.bag.Ether - back.bag.Ether
        };
      }
    }
  }
  throw Error(
    leader +
      ' and Cantor timed out after 210 s, ' +
      kills +
      ' kills and ' +
      defeated.size +
      ' distinct spawns. Still fighting ' +
      target.name +
      ' at ' +
      [target.x, target.z]
  );
}
module.exports = { expedition };
if (require.main === module) {
  const interval = Number(process.argv.find((arg) => arg.startsWith('--interval='))?.split('=')[1] ?? 125);
  assert.ok(
    Number.isSafeInteger(interval) && interval >= 125 && interval % 125 === 0,
    'Pass --interval=ms in positive multiples of 125.'
  );
  const log = (...line) => process.stdout.write(line.join(' · ') + '\n');
  for (const leader of ['Bulwark', 'Kestrel']) {
    process.stdout.write(JSON.stringify(expedition(leader, { interval, log })) + '\n');
  }
}
