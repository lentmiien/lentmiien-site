// A solo itinerary using the normal input path. The only accelerated quantity is time.
const assert = require('node:assert/strict');
const { World } = require('../../../services/bellward/world');
const { encode, decode } = require('../../../services/bellward/checkpoint');
const { distance, clearLine } = require('../js/field');
const catalog = require('../../../services/bellward/catalog');
const { zones, levels } = catalog;
const rules = require('../js/training')(catalog);
const world = new World({ roll: () => 25 });
// Deliberately conservative. Camp near a single nest, rest between pulls,
// take both notes on the chin and walk quietly on the exposed shore.
let t = 0;
const timings = { recovery: 0, waitingForPrey: 0, fighting: 0 };
const trace = process.argv.includes('--trace');
const court = process.argv.includes('--court');
let p, foes, people;
const kills = {};
const log = (...args) =>
  process.stdout.write(
    [
      Math.floor(t / 1000) + 's',
      p.zone,
      p.x.toFixed(1),
      p.z.toFixed(1),
      p.hp + 'HP',
      p.mp + 'MP',
      p.xp[p.job] + 'xp',
      p.marks + ' marks',
      ...args
    ].join(' · ') + '\n'
  );
function tick(action = '', mods = {}) {
  assert.ok(t < (court ? 7200000 : 3600000), 'Route exceeded its simulated time budget');
  const result = world.play('scout', { action, x: 0, z: 0, ...mods }, (t += 125));
  assert.equal(result.status, 200);
  const prev = p;
  ({ me: p, enemies: foes, people } = result.state);
  if (prev && p.zone === 'room' && prev.zone !== 'room' && prev.zone !== 'rookfast' && prev.zone !== 'city')
    throw Error('Defeat on the road at ' + [prev.zone, prev.x, prev.z, prev.hp, prev.message]);
  if (prev && p.level !== prev.level) log('Level ' + p.level);
  if (trace && action && !['skill', 'updraft', 'bellRush', 'attack'].includes(action)) log(p.message);
}
function until(ready, step = () => tick(), limit = 70) {
  const end = t + limit * 1000;
  while (!ready()) {
    if (t >= end) throw Error('Stalled in ' + [p.zone, p.x, p.z] + ' ' + ready + ' ' + p.message);
    step();
  }
}
const go = (axis, to, walk = false) => {
  const diff = () => to - p[axis];
  until(
    () => Math.abs(diff()) < 0.12,
    () => tick('', { [axis]: Math.sign(diff()) * Math.min(1, Math.abs(diff()) / 0.75), walk }),
    70
  );
};
const x = (to, walk) => go('x', to, walk),
  z = (to, walk) => go('z', to, walk);
const cross = (zone, dir = -1, axis = 'z') =>
  until(
    () => p.zone === zone,
    () => tick('', { [axis]: dir })
  );
const use = () => tick('use');
function rest() {
  const start = t;
  until(() => p.hp === p.maxHp && p.mp >= 26 && !p.cooldowns.skill, undefined, 100);
  timings.recovery += t - start;
}
function waitForPrey(rule) {
  const start = t;
  until(() => foes.some(rule));
  timings.waitingForPrey += t - start;
}
const equip = (slot, item) => {
  tick('equip', { slot, item });
  assert.equal(p.kit.outfit[slot], item);
};
const trade = (action, item, amount) => {
  const { merchant, ticket } = p.trade;
  tick(action, { merchant, ticket, item, amount });
  assert.match(p.message, /Bought|Sold/);
};
function hunt(species) {
  const near = () => foes.filter((e) => e.name === species).sort((a, b) => distance(a, p) - distance(b, p))[0];
  const enemy = near();
  const arts = rules.abilities(p.job, p.kit.first);
  const { key: target } = enemy;
  const alive = () => foes.find((e) => e.key === target);
  const approach = () => {
    const e = alive();
    const d = distance(p, e);
    tick('', { x: (e.x - p.x) / d, z: (e.z - p.z) / d, walk: p.zone === 'mere' || p.zone === 'wood' });
  };
  until(() => distance(alive(), p) < p.reach - 0.1 && clearLine(zones[p.zone], p, alive()), approach, 9);
  const start = t;
  until(
    () => !alive(),
    () => {
      const e = alive();
      if (p.hp < 31 && p.bag.Tonic) return tick('tonic');
      if (e.pulse) return tick();
      if (distance(e, p) > p.reach) return approach();
      const art = ['skill', 'updraft', 'bellRush'].find(
        (id) => p.cooldowns[id] === 0 && p.mp >= arts.find((a) => a.id === id).mp
      );
      if (art) tick(art, { target });
      else if (p.target === null) tick('attack', { target });
      else tick();
    },
    35
  );
  kills[species] = (kills[species] ?? 0) + 1;
  timings.fighting += t - start;
  if (trace) log(species, (t - start) / 1000 + 's');
}
function pell() {
  z(60.3);
  x(-6.2);
  until(
    () =>
      distance(
        people.find((a) => a.name === 'Pell'),
        p
      ) < 2.9
  );
  use();
  x(0);
}
function toll() {
  z(-13.6);
  x(-7.5);
  until(
    () =>
      distance(
        people.find((a) => a.name === 'Toll'),
        p
      ) < 2.93
  );
  use();
  x(0);
}
// The brief pauses at each waypoint use real 125 ms input intervals.
// Nothing writes a position, ingredient, quest flag, health or job level.
function prepare() {
  tick();
  use();
  z(2);
  x(-5.5);
  tick('branch', { first: 1 });
  x(0);
  toll();
  cross('downs');
  pell();
  hunt('Tuft hare');
  x(6);
  z(54);
  use();
  z(46);
  x(11);
  hunt('Tuft hare');
  x(-9);
  hunt('Tuft hare');
  x(21);
  z(31);
  use();
  hunt('Copperback');
  x(0);
  z(60);
  waitForPrey((e) => e.id === 0);
  hunt('Tuft hare');
  x(0);
  cross('city', 1);
  z(2.5);
  use();
  x(5.5);
  tick('Coat');
  tick('Sabre');
  equip('body', 'Coat');
  equip('weapon', 'Sabre');
  x(0);
}

function saltStair() {
  cross('downs');
  z(13);
  x(39.3);
  z(-5.7);
  use();
  z(13);
  x(-60.6);
  z(7.5);
  use();
  z(0);
  cross('stair', -1, 'x');
  x(46);
  z(-2);
  use();
  x(35);
  z(5);
  while (p.level < 3) {
    rest();
    waitForPrey((e) => e.name === 'Salt hen' && distance(p, e) < 7);
    hunt('Salt hen');
    x(30);
    z(16);
    rest();
    waitForPrey((e) => e.name === 'Salt hen' && distance(p, e) < 10);
    hunt('Salt hen');
    x(30);
    z(5);
  }
  assert.ok(p.bag.down >= 2);
  rest();
  z(0);
  x(17);
  // Rest beyond the entire kite patrol, even if it returns mid-recovery.
  while (p.level < 5) {
    rest();
    waitForPrey((e) => e.name === 'Mill kite' && e.x > 0);
    hunt('Mill kite');
    z(0);
    x(24);
  }
  assert.ok(p.bag.quill >= 1);
  x(30);
  z(22);
  x(10);
  z(23.5);
  use();
  x(6);
  z(29);
  x(-45);
  z(24);
  x(-48);
  z(-12);
  use();
  use();
  assert.equal(p.zone, 'downs');
  z(13);
  x(0);
  cross('city', 1);
  z(2);
  x(5.5);
  tick('Gaiters');
  equip('feet', 'Gaiters');
  x(0);
  z(-3);
  x(-2.4);
  if (p.bag.down) trade('sell', 'down', p.bag.down);
  trade('sell', 'quill', p.bag.quill - 1);
  trade('buy', 'Tonic', 4);
  x(0);
}

function glassmere() {
  cross('downs');
  cross('rise');
  cross('wood');
  z(21);
  x(-9, true);
  hunt('Hush moth');
  x(-13, true);
  hunt('Hush moth');
  x(0, true);
  z(-2);
  z(-12, true);
  z(-31);
  hunt('Hollow Hart');
  assert.equal(p.stage, 4);
  x(0);
  z(-48);
  x(-9);
  use();
  x(0);
  cross('mere');
  z(42);
  x(-3);
  use();
  x(6);
  z(37);
  while (p.level < 7) {
    rest();
    waitForPrey((e) => e.name === 'Wax eel' && distance(p, e) < 15);
    hunt('Wax eel');
    if (p.level === 6 && !p.kit.sets[0].includes('updraft'))
      tick('bind', { slot: 8, set: 0, key: 'updraft' });
    z(37, true);
    x(6);
  }
  tick('bind', { slot: 9, set: 0, key: 'lampguard' });
  until(() => !p.cooldowns.lampguard && p.mp >= catalog.techniques.find((a) => a.id === 'lampguard').mp);
  tick('lampguard');
  assert.equal(p.effects.guard, 5);
  z(18, true);
  x(28, true);
  use();
  x(0, true);
  z(-49, true);
  x(2, true);
  use();
  x(0, true);
  z(42, true);
  x(-3);
  use();
  assert.ok(p.mere.done);
}
function backToVey() {
  // The Hart can be back before we return.
  x(0);
  cross('wood', 1);
  z(-42.6);
  x(9.25);
  z(-25.5);
  x(0);
  z(-12);
  z(-2, true);
  cross('rise', 1);
  cross('downs', 1);
  pell();
  cross('city', 1);
  toll();
  z(2.5);
  use();
  x(5.5);
  tick('Wick');
  equip('charm', 'Wick');
  assert.equal(p.stage, 5);
  assert.equal(p.thread, 'done');
  assert.ok(p.survey.returned);
  assert.equal(p.stair, 'done');
  assert.ok(p.mere.done);
  assert.equal(p.level, 7);
  assert.ok(p.xp.Bulwark >= levels[6] && p.xp.Bulwark < levels[6] + 150);
  assert.deepEqual(p.kit.sets[0].slice(8), ['updraft', 'lampguard']);
  log('both crafts equipped, all five requests complete');
}

// Optional second leg. Keep the same courier, bag, downtime and deadlines.
function throughGlassmere() {
  z(-25.5);
  x(9.25);
  z(-42.6);
  x(0);
  cross('mere');
  z(-47,true);
  cross('rush');
}

function gatherForSenn() {
  x(2);
  z(-4);
  trade('sell','wax',6);
  trade('sell','antler',1);
  trade('sell','hide',1);
  x(0);
  cross('downs');
  cross('rise');
  cross('wood');
  z(0);
  x(-23,true);
  for (let i=0;i<6;i++) {
    rest();
    waitForPrey(e=>e.name==='Rime moth');
    hunt('Rime moth');
    rest();
    hunt('Ironback');
    z(0,true);
    x(-23,true);
  }
  rest();
  hunt('Rime moth');
  z(0,true);
  x(0,true);
  throughGlassmere();
  z(28);
  x(-4);
  use();
  x(0);
  z(11);
  for (let i=0;i<3;i++) {
    rest();
    waitForPrey(e=>e.name==='Sedge crab' && e.z>0);
    hunt('Sedge crab');
    z(11);
    x(0);
  }
  assert.equal(p.bag.shell,3);
  z(6);
  x(25);
  use();
  x(0);
  z(28);
  x(-4);
  use();
  assert.equal(p.net,'done');
  x(0);
  cross('scar');
  z(29);
  x(4.5);
  use();
  x(0);
  z(0);
  x(27);
  z(1.35);
  x(31);
  use();
  x(27);
  z(0);
  x(0);
  cross('mead');
  z(-40);
  use();
  assert.equal(p.signal,'done');
  cross('rookfast');
  assert.equal(p.level,8);
}

function arcade() {
  z(21);
  x(-15);
  z(24);
  use();
  assert.equal(p.zone,'room');
  assert.equal(p.home,'rookfast');
  tick('leave');
  z(21);
  x(-27);
  z(15);
  x(-30);
  trade('sell','silk',6);
  x(-27);
  z(3);
  x(-30);
  trade('buy','fleece',1);
  x(-27);
  z(-9);
  x(-30);
  trade('buy','Buckler',1);
  equip('offhand','Buckler');
  x(-27);
  z(-25);
  x(-29);
  tick('RookSabre');
  tick('Brigandine');
  equip('weapon','RookSabre');
  equip('body','Brigandine');
  log('Rooksteel sabre and watch brigandine equipped');
  x(-27);
}

function audience() {
  z(21);
  x(10);
  z(18);
  use();
  assert.equal(p.zone,'court');
}

function courtErrands() {
  for (const report of [false,true]) {
    audience();
    z(-11);
    use();
    z(-6);
    x(6);
    use();
    if (!report) {
      x(-6);
      use();
      assert.equal(p.hunt,'sentries');
    }
    x(0);
    z(14);
    use();
    if (!report) {
      // Take the west circuit out, visit both witnesses, return under the arches.
      x(-27);
      z(-26);
      x(-15);
      z(-36);
      use();
      z(-26);
      x(12);
      z(-31);
      use();
      z(-26);
      x(43);
    }
  }
  assert.equal(p.swifts,'done');
  assert.equal(p.founder,'done');
  x(0);
}

function westWatch() {
  for (const zone of ['mead','scar','rush','mere']) cross(zone,1);
  z(44,true);
  cross('wood',1);
  z(-42.6);
  x(9.25);
  z(-25.5);
  x(0);
  z(0);
  x(-23,true);
  hunt('Rime moth');
  rest();
  hunt('Ironback');
  assert.equal(p.hunt,'report');
  z(0,true);
  cross('nest',-1,'x');

  // Stay on the lip of Thornhush. Withdraw north of the returning boar
  // and rest between the two pines by the entrance.
  while (p.level<10) {
    for(const species of ['Cinderback','Shroud moth']) {
      if(p.level===10)break;
      rest();
      waitForPrey(e=>e.name===species && e.x>10);
      if(species==='Shroud moth') {
        z(-5,true);
        x(16,true);
      }
      hunt(species);
      if(species==='Shroud moth') z(-4,true);
      x(25,true);
      z(0,true);
    }
  }
  rest();
  cross('wood',1,'x');
  x(0);
  throughGlassmere();
  cross('scar');
  cross('mead');
  cross('rookfast');
  audience();
  z(-6);
  x(-6);
  use();
  assert.equal(p.hunt,'invited');
  use();
  const saved=decode(encode(world),t).characters.get('scout');
  assert.equal(saved.hunt,'bough');
  assert.equal(saved.home,'rookfast');
  assert.equal(saved.xp.Bulwark,levels[9]);
  log('First hunt paid and White Bough commission accepted');
}

prepare();
saltStair();
glassmere();
backToVey();
if (court) {
  gatherForSenn();
  arcade();
  courtErrands();
  westWatch();
}
for (const [name, count] of Object.entries(kills)) process.stdout.write(name + ' × ' + count + '\n');
const other = t - Object.values(timings).reduce((sum, time) => sum + time, 0);
for (const [name, ms] of Object.entries({ ...timings, travelAndErrands: other, total: t }))
  process.stdout.write(name + ' · ' + (ms / 1000).toFixed(1) + ' s\n');
