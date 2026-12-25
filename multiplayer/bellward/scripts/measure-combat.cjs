// Offline tuning tool. Start in a legal position beside one creature and play
// normal inputs against the same world as the browser. No network or save data.
const assert = require('node:assert/strict');
const { World } = require('../../../services/bellward/world');
const { build, stats } = require('../../../services/bellward/inventory');
const { zones, jobs, creatures, levels } = require('../../../services/bellward/catalog');
const { free, clearLine, distance } = require('../js/field');

const idle = { action: '', x: 0, z: 0 };
const step = 125;
const party = ['Bulwark', 'Cantor', 'Kestrel', 'Dancer', 'Cinder', 'Gleaner', 'Bulwark', 'Kestrel'];

function trial(names, species, { level = 1, equipped = false, tonics = 1, ranged = false, evade = false } = {}) {
  const world = new World();
  const zone = Object.keys(world.foes).find((field) => world.foes[field].some((e) => e.name === species));
  const target = world.foes[zone].find((e) => e.name === species);
  for (const e of world.foes[zone]) if (e !== target) Object.assign(e, { hp: 0, respawn: Infinity });
  const team = names.map((job, i) => {
    const id = String(i);
    world.play(id, idle, 0);
    const p = world.characters.get(id);
    const at = ranged ? jobs[job].range - 0.35 : 2.16;
    const angle = (2 * Math.PI * i) / names.length;
    const x = target.x + at * Math.sin(angle),
      z = target.z + at * Math.cos(angle);
    assert.ok(
      free(zones[zone], x, z) && clearLine(zones[zone], target, { x, z }),
      job + ' needs a clear starting position'
    );
    Object.assign(p, { zone, x, z, job, bag: { Tonic: tonics } });
    if (equipped) {
      const body = jobs[job].categories.includes('Leather') ? 'Coat' : 'Robe';
      build(p).outfit = { weapon: jobs[job].weapon, body };
      p.bag[body] = 1;
      p.bag[jobs[job].weapon] = 1;
    }
    p.xp[job] = levels[level - 1];
    const full = world.snapshot(p, 0).me.maxHp;
    p.hp = full;
    p.mp = stats(p).mp;
    return { id, p, full };
  });
  let lastSeq = 0,
    received = 0,
    waves = 0;
  const power = creatures[species].power;
  for (let time = step; time <= 60000; time += step) {
    for (const { id, p, full } of team) {
      if (p.zone !== zone) continue;
      const heal = team.some((a) => a.p.zone === zone && a.p.hp <= a.full - 24);
      const d = distance(p, target);
      const inReach = d <= stats(p).range;
      const tolling = target.phase === 'toll';
      const ability =
        p.mp >= jobs[p.job].signature.mp &&
        (p.cooldowns[p.job + '/skill'] || 0) <= time &&
        (p.job === 'Cantor' ? target.focus && heal : !tolling && inReach);
      const tonic = p.bag.Tonic && (p.hp <= full - 35 || p.hp <= power);
      const act = ability ? 'skill' : tonic ? 'tonic' : p.target === null && inReach ? 'attack' : '';
      const input = { ...idle, action: act };
      if (evade && tolling && d < creatures[species].pulse.radius + 0.55) {
        input.x = (p.x - target.x) / d;
        input.z = (p.z - target.z) / d;
      }
      if (act === 'attack' || act === 'skill') input.target = target.key;
      const reply = world.play(id, input, time);
      assert.equal(reply.status, 200);
      for (const event of world.events) {
        if (event.seq > lastSeq && event.source === target.key) {
          if (event.action === 'attack') received++;
          if (event.action === 'wave') waves++;
        }
        lastSeq = Math.max(lastSeq, event.seq);
      }
      const lost = team.filter((a) => a.p.zone !== zone).length;
      if (target.hp <= 0 || lost === team.length) {
        const used = team.reduce((n, a) => n + tonics - a.p.bag.Tonic, 0);
        return { won: target.hp <= 0, seconds: (time - step) / 1000, blows: received, waves, lost, used };
      }
    }
  }
  throw new Error('Unresolved encounter ' + names.join(', ') + ' / ' + species);
}

function summary(r) {
  return [r.won ? 'win' : 'loss', r.seconds + 's', r.blows + ' / ' + r.waves, r.used, r.lost].join(' · ');
}
const hart = 'Hollow Hart';
const kit = { level: 3, equipped: true };
process.stdout.write('Each outcome gives result · seconds · strikes / wave hits · tonics spent · players down\n');
process.stdout.write(
  'Job | hare | copperback | moth | Hart | Hart evade | Hart with kit | Hart with kit evade | Hart with kit at range\n'
);
for (const job of Object.keys(jobs)) {
  const row = [job, ...['Tuft hare', 'Copperback', 'Hush moth', hart].map((name) => summary(trial([job], name)))];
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
