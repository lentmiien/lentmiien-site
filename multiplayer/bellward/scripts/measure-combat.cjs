// Offline tuning tool. Start in a legal position beside one creature and play
// normal inputs against the same world as the browser. No network or save data.
const assert = require('node:assert/strict');
const { strength } = require('../../../services/bellward/status');
const { respawnEnemy } = require('../../../services/bellward/actors');
const { World } = require('../../../services/bellward/world');
const { build, stats, rules } = require('../../../services/bellward/inventory');
const { zones, jobs, creatures, levels } = require('../../../services/bellward/catalog');
const { free, clearLine, distance } = require('../js/field');

const idle = { action: '', x: 0, z: 0 };
const step = 125;
const party = ['Bulwark', 'Cantor', 'Kestrel', 'Dancer', 'Cinder', 'Gleaner', 'Bulwark', 'Kestrel'];

// Additional comparisons use normal cooldowns and attack range for each
// learned art. Save healing for an injury and do not cast into a braced foe.
function technique(p, target, arts, team, time, inReach) {
  if (p.recast > time) return '';
  const engaged = target.focus !== null;
  for (const art of arts) {
    if (p.mp < art.mp || (p.cooldowns[p.job + '/' + art.id] || 0) > time) continue;
    if (!art.support && (!inReach || target.phase === 'toll')) continue;
    if (art.refrain && !engaged) continue;
    if (
      art.heal &&
      !team.some((a) => a.p.zone === p.zone && a.full - a.p.hp >= art.heal && distance(a.p, p) <= art.radius)
    )
      continue;
    if (art.support && !engaged) continue;
    if (
      art.support &&
      art.guard &&
      strength(p, 'guard', time) >= art.guard
    )
      continue;
    return art.id;
  }
  return '';
}
function trial(
  names,
  species,
  { level = 1, equipped = false, tonics = 1, ranged = false, evade = false, actions = 'signature' } = {}
) {
  const world = new World();
  const matches = (e) => e.name === species || e.rare?.name === species;
  const zone = Object.keys(world.foes).find((field) => world.foes[field].some(matches));
  const slot = world.foes[zone].find(matches);
  if (slot.rare?.name === species) {
    slot.nextRare = true;
    world.foes[zone][slot.id] = respawnEnemy(zone, slot, 0);
  }
  const target = world.foes[zone][slot.id];
  for (const e of world.foes[zone]) if (e !== target) Object.assign(e, { hp: 0, respawn: Infinity });
  const team = names.map((job, i) => {
    const id = String(i);
    world.play(id, idle, 0);
    const p = world.characters.get(id);
    const at = ranged ? jobs[job].range - 0.35 : 2.16;
    // Rotate around the spawn if cover blocks the ranged opening.
    let start;
    for (let turn = 0; turn < 16; turn++) {
      const angle = 2 * Math.PI * (i / names.length + turn / 16);
      const x = target.x + at * Math.sin(angle),
        z = target.z + at * Math.cos(angle);
      if (free(zones[zone], x, z) && clearLine(zones[zone], target, { x, z })) {
        start = { x, z };
        break;
      }
    }
    assert.ok(start, job + ' needs a clear starting position');
    Object.assign(p, { zone, ...start, job, bag: { Tonic: tonics } });
    if (equipped) {
      const rook = equipped === 'rookfast';
      const body = jobs[job].categories.includes('Leather')
        ? rook
          ? 'Brigandine'
          : 'Coat'
        : rook
          ? 'Surcoat'
          : 'Robe';
      const weapon = (rook ? 'Rook' : '') + jobs[job].weapon;
      build(p).outfit = { weapon, body };
      p.bag[body] = 1;
      p.bag[weapon] = 1;
      if (equipped === 'full' || rook) {
        const extra = { feet: 'Boots', charm: 'Clasp' };
        const second = {
          Bulwark: 'Buckler',
          Cantor: 'Pick',
          Cinder: 'Lens',
          Gleaner: 'Grip',
          Kestrel: 'Quiver'
        }[job];
        if (second) extra.offhand = second;
        for (const [slot, item] of Object.entries(extra)) {
          assert.equal(rules.restriction(job, build(p).outfit, item), '');
          build(p).outfit[slot] = item;
          p.bag[item] = 1;
        }
      }
    }
    assert.ok(Number.isInteger(levels[level - 1]), 'Unconfigured job level ' + level);
    p.xp[job] = levels[level - 1];
    const full = world.snapshot(p, 0).me.maxHp;
    p.hp = full;
    p.mp = stats(p).mp;
    return { id, p, full, arts: rules.abilities(job, 0).filter((art) => art.at <= level) };
  });
  let lastSeq = 0,
    used = 0,
    received = 0,
    waves = 0;
  const power = creatures[species].power;
  for (let time = step; time <= 60000; time += step) {
    for (const { id, p, full, arts } of team) {
      if (p.zone !== zone) continue;
      const heal = team.some((a) => a.p.zone === zone && a.p.hp <= a.full - 24);
      const d = distance(p, target);
      const inReach = d <= stats(p).range;
      const tolling = target.phase === 'toll';
      const ability =
        p.mp >= jobs[p.job].signature.mp &&
        (p.cooldowns[p.job + '/skill'] || 0) <= time &&
        (p.job === 'Cantor' ? target.focus && heal : !tolling && inReach);
      const tonic = !(p.cooldowns.tonic > time) && p.bag.Tonic && (p.hp <= full - 35 || p.hp <= power);
      const art =
        actions === 'all'
          ? technique(p, target, arts, team, time, inReach)
          : actions === 'signature' && ability
            ? 'skill'
            : '';
      const act = art || (tonic ? 'tonic' : p.target === null && inReach ? 'attack' : '');
      const input = { ...idle, action: act };
      if (evade && tolling && d < creatures[species].pulse.radius + 0.55) {
        input.x = (p.x - target.x) / d;
        input.z = (p.z - target.z) / d;
      } else if (evade && !tolling && !inReach) {
        // Close back to weapon range after a pulse, even if a root or
        // someone else's taunt keeps the boss on the far side of the ring.
        input.x = (target.x - p.x) / d;
        input.z = (target.z - p.z) / d;
      }
      if (act === 'attack' || art) input.target = target.key;
      const reply = world.play(id, input, time);
      assert.equal(reply.status, 200);
      for (const event of world.events) {
        // A successful hunt can also put a new tonic in the bag.
        if (event.seq > lastSeq && event.action === 'drink' && event.skill === 'tonic') used++;
        if (event.seq > lastSeq && event.source === target.key) {
          if (event.action === 'attack') received++;
          if (event.action === 'wave') waves++;
        }
        lastSeq = Math.max(lastSeq, event.seq);
      }
      const lost = team.filter((a) => a.p.zone !== zone).length;
      if (target.hp <= 0 || lost === team.length) {
        return { won: target.hp <= 0, seconds: (time - step) / 1000, blows: received, waves, lost, used };
      }
    }
  }
  throw new Error('Unresolved encounter ' + names.join(', ') + ' / ' + species);
}

function summary(r) {
  return [r.won ? 'win' : 'loss', r.seconds + 's', r.blows + ' / ' + r.waves, r.used, r.lost].join(' · ');
}
if (require.main === module) {
  const hart = 'Hollow Hart';
  const kit = { level: 3, equipped: true };
  process.stdout.write(
    'Each outcome gives result · seconds · strikes / wave hits · tonics spent · players down\n'
  );
  process.stdout.write(
    'Job | hare | copperback | moth | Hart | Hart evade | Hart with kit | Hart with kit evade | Hart with kit at range\n'
  );
  for (const job of Object.keys(jobs)) {
    const row = [
      job,
      ...['Tuft hare', 'Copperback', 'Hush moth', hart].map((name) => summary(trial([job], name)))
    ];
    for (const config of [{ evade: true }, kit, { ...kit, evade: true }, { ...kit, ranged: true }])
      row.push(summary(trial([job], hart, config)));
    process.stdout.write(row.join(' | ') + '\n');
  }
  process.stdout.write('\nCompany | Hart | Hart with kit | Hart with kit evade\n');
  for (let n = 1; n <= party.length; n++) {
    const team = party.slice(0, n);
    const row = [
      team.join(', '),
      ...[{}, kit, { ...kit, evade: true }].map((config) => summary(trial(team, hart, config)))
    ];
    process.stdout.write(row.join(' | ') + '\n');
  }

  process.stdout.write('\nCompany | Salt hen at 3 | Mill kite at 5 | Wax eel at 6 (equipped, signatures only)\n');
  for (const team of [...Object.keys(jobs).map((job) => [job]), party.slice(0, 2), party]) {
    const row = [team.join(', ')];
    for (const [species, level] of [
      ['Salt hen', 3],
      ['Mill kite', 5],
      ['Wax eel', 6]
    ]) {
      row.push(summary(trial(team, species, { level, equipped: true })));
    }
    process.stdout.write(row.join(' | ') + '\n');
  }
}

module.exports = { trial, party };
