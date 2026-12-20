import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { GOALS, POWERS, RADIUS, Rally, STEP } from '../js/game.mjs';
import { createCar, setPaint, updateCar } from '../js/car.mjs';

const drive = (game, seconds, input = {}, fps = 30) => {
  const events = [];
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    events.push(...game.update(1 / fps, input));
  }
  return events;
};

test('the opening drive teaches smashing, boosting, jumping and bouncing without a penalty', () => {
  const game = new Rally();
  const events = drive(game, 7, { throttle: 1 });
  assert.deepEqual(events.slice(0, 3).map(e => e.type), ['smash', 'smash', 'power']);
  assert.equal(events[0].points, 100);
  assert.equal(events[1].points, 400);
  assert.equal(events[2].power, 'rocket');
  assert.deepEqual(events.filter(e => ['jump', 'land', 'star', 'bounce'].includes(e.type))
    .map(e => e.type), ['jump', 'land', 'star', 'bounce']);
  assert.ok(game.powers.rocket > 0 && game.powers.magnet > 0);
  assert.equal(game.score, events.reduce((sum, e) => sum + (e.points || 0), 500));
  assert.equal(game.bestCombo, 5);
  assert.ok(game.car.z < RADIUS - 10 && game.car.speed > 30);
});

test('each gift lasts for its advertised time and powers stack independently', () => {
  const game = new Rally();
  for (const key in POWERS) {
    const t = game.targets.find(t => t.power === key);
    game.smash(t);
    assert.equal(game.powers[key], POWERS[key].duration);
  }
  drive(game, 8.1);
  assert.equal(game.powers.rocket, 0);
  assert.ok(game.powers.magnet > 0 && game.powers.spring > 0);
  drive(game, 4);
  assert.equal(game.powers.magnet, 0);
  assert.ok(game.powers.spring > 0);
  drive(game, 2);
  assert.equal(game.powers.spring, 0);
});

test('toys cannot be farmed while parked and return once the car has moved away', () => {
  const game = new Rally();
  const target = game.targets[0];
  Object.assign(game.car, { x: target.x, z: target.z });
  drive(game, 11);
  assert.equal(game.smashes, 1);
  assert.equal(game.score, 100);
  assert.equal(game.combo, 0);
  assert.equal(target.active, false);
  game.car.z = -60;
  game.update(STEP);
  assert.equal(target.active, true);
});

test('a magnet reaches more toys than the normal bumper', () => {
  const game = new Rally();
  game.targets = [5, 13, 15].map(x => ({ active: true, x, z: -55, type: 'ball' }));
  game.update(STEP);
  assert.equal(game.smashes, 0);
  game.powers.magnet = 1;
  game.update(STEP);
  assert.equal(game.smashes, 2);
  assert.equal(game.score, 300);
});

test('jump is edge triggered and a spring increases airtime and landing range', () => {
  const runs = [0, 5].map(spring => {
    const game = new Rally();
    game.targets = [{ x: 10, z: -55, type: 'ball', active: true }];
    game.powers.spring = spring;
    drive(game, 3, { jump: true });
    assert.equal(game.jumps, 1);
    assert.equal(game.car.y, 0);
    return game;
  });
  assert.ok(runs[1].car.airTime > runs[0].car.airTime);
  assert.equal(runs[0].smashes, 0);
  assert.equal(runs[1].smashes, 1);
});

test('all ramp run-ups lead to a deck, flight, then landing', () => {
  const game = new Rally();
  for (const r of game.ramps) {
    game.reset();
    Object.assign(game.car, {
      x: r.x - 15 * Math.sin(r.heading), z: r.z - 15 * Math.cos(r.heading), heading: r.heading,
    });
    let deck = false;
    let peak = 0;
    for (let frame = 0; frame < 300 && !game.jumps; frame++) {
      game.update(1 / 60, { throttle: 1 });
      if (game.car.ramp === r) deck = true;
      peak = Math.max(peak, game.car.y);
    }
    assert.ok(deck && peak > r.height + 3);
    assert.equal(game.jumps, 1);
    assert.equal(game.car.y, 0);
  }
});

test('stopping on a ramp after a side entry does not cause repeated launches', () => {
  const game = new Rally();
  const ramp = game.ramps[0];
  game.car.z = ramp.z + ramp.length / 2;
  drive(game, 6);
  assert.equal(game.jumps, 1);
  assert.equal(game.car.ramp, ramp);
  assert.equal(game.car.y, ramp.height / 2);
});

test('turning, reversing and a jump give the same result at different frame rates', () => {
  const results = [30, 60, 144].map(fps => {
    const game = new Rally();
    drive(game, 1, { steer: 1 }, fps);
    assert.ok(game.car.heading < 0);
    drive(game, 2, { throttle: -1 }, fps);
    assert.ok(game.car.speed < 0);
    drive(game, 2, { throttle: 1, jump: true, steer: -1 }, fps);
    return game.car;
  });
  assert.deepEqual(results[1], results[0]);
  assert.deepEqual(results[2], results[0]);
});

test('all five goals are achievable, the rainbow persists, and a new run resets everything', () => {
  const game = new Rally();
  const first = game.goal;
  const events = drive(game, 45, { throttle: 1 });
  assert.equal(game.stars, GOALS.length);
  assert.equal(game.rainbow, true);
  assert.deepEqual(events.filter(e => e.type === 'power').map(e => e.power).slice(0, 3),
    ['rocket', 'magnet', 'spring']);
  assert.equal(game.goal, first);
  const score = game.score;
  drive(game, 8, { throttle: 1, steer: 1 });
  assert.ok(game.score >= score && game.rainbow);
  game.reset();
  assert.deepEqual(game, new Rally());
});

test('invalid inputs and long frame delays are bounded', () => {
  const game = new Rally();
  for (const dt of [0, -1, Infinity, NaN]) game.update(dt, { throttle: 1 });
  assert.equal(game.elapsed, 0);
  game.update(1e9, { steer: NaN, throttle: Infinity, jump: 'yes' });
  assert.ok(game.elapsed <= 0.101);
  assert.equal(game.car.speed, 0);
  assert.equal(game.car.heading, 0);
  assert.equal(game.car.y, 0);
  for (let i = 0; i < 800; i++) {
    game.update(0.1, { throttle: i % 80 < 50 ? 999 : -999, steer: i % 150 < 40 ? 999 : 0 });
    assert.ok(Math.hypot(game.car.x, game.car.z) < RADIUS);
    assert.ok(Math.abs(game.car.steer) <= 1);
    assert.ok(game.car.speed >= -14 && game.car.speed <= 39);
  }
});

test('the selected paint persists when rocket engines, springs and magnet attach and detach', () => {
  const car = createCar();
  const { pods, flames, body, shocks, magnet } = car.userData.rally;
  const atr = body.geometry.attributes.color;
  const paint = atr.array.slice();
  assert.equal(pods.visible, false);
  setPaint(car, '#ff3658');
  assert.notDeepEqual(atr.array, paint);
  const red = atr.array.slice();
  updateCar(car, { boost: true, spring: true, magnet: true, time: 1 });
  assert.ok(pods.visible && flames.visible && shocks.visible && magnet.visible);
  assert.ok(pods.parent === body && flames.parent === pods);
  const length = flames.scale.z;
  updateCar(car, { boost: true, time: 1.05 });
  assert.notEqual(flames.scale.z, length);
  updateCar(car, { time: 2 });
  assert.ok(!pods.visible && !magnet.visible && !shocks.visible);
  assert.deepEqual(atr.array, red);
});

test('the static game has unique element IDs, local assets and isolated saves and no remote requests', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const [, path] of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
    assert.doesNotMatch(path, /:|^\/|\.\./);
    assert.ok(readFileSync(new URL('../' + path, import.meta.url)).length > 0);
  }
  const dir = new URL('../js/', import.meta.url);
  for (const f of readdirSync(dir)) {
    const code = readFileSync(new URL(f, dir), 'utf8');
    if (f !== 'progress.mjs') assert.doesNotMatch(code, /localStorage/);
    assert.doesNotMatch(code, /\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|sessionStorage|document\.cookie|innerHTML|eval\(/);
  }
});
