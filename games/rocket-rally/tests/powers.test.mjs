import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from '../vendor/three.module.min.js';
import { Rally, POWERS, STEP, powerStats } from '../js/game.mjs';
import { Effects } from '../js/effects.mjs';
import { createProps } from '../js/props.mjs';

const toy = (x, power) => ({ x, z: -55, active: true, type: power ? 'gift' : 'ball', power });

function rally(levels) {
  const game = new Rally('pier', levels);
  game.targets = [];
  game.ramps = [];
  return game;
}

function play(game, seconds, input) {
  const events = [];
  for (let i = 0; i < Math.round(seconds * 10); i++) events.push(...game.update(0.1, input));
  return events;
}

test('each upgrade increases duration and strength, and survives a fresh run', () => {
  for (const key of Object.keys(POWERS)) {
    const game = rally({ [key]: 2 });
    for (const level of [0, 1, 2]) {
      const stats = powerStats(key, level);
      assert.equal(stats.duration, POWERS[key].duration + level * 2);
      if (level) assert.notEqual(stats.description, powerStats(key, level - 1).description);
    }
    game.smash(toy(0, key));
    assert.equal(game.powers[key], powerStats(key, 2).duration);
    play(game, game.powers[key]);
    assert.equal(game.powers[key], 0);
    game.reset();
    assert.equal(game.powers[key], 0);
    assert.deepEqual(game.powerStats[key], powerStats(key, 2));
  }
});

test('invalid powers or levels cannot buy extra strength', () => {
  for (const key of ['__proto__', 'constructor', 'missing']) assert.throws(() => powerStats(key, 2));
  for (const level of [-1, 1.5, '2', null, Number.MAX_SAFE_INTEGER, Infinity]) {
    assert.deepEqual(powerStats('rocket', level), powerStats('rocket'));
  }
});

test('the original two upgrades increase speed, collection range, jump height and landing range', () => {
  const game = rally({ rocket: 2, magnet: 2, spring: 2 });
  game.smash(toy(0, 'rocket'));
  play(game, 2, { throttle: 1 });
  assert.equal(game.car.speed, 45);

  game.reset();
  game.targets = [toy(0, 'magnet'), toy(18), toy(19)];
  game.update(STEP);
  assert.equal(game.smashes, 2);
  play(game, 12);
  assert.equal(game.smashes, 2, 'a magnet cannot farm respawning toys');

  game.reset();
  game.targets = [toy(19), toy(21)];
  game.smash(toy(0, 'spring'));
  game.update(STEP, { jump: true });
  assert.ok(game.car.vy > 21);
  play(game, 2);
  assert.equal(game.smashes, 2);
});

test('gold multiplies smash combos and stackable waves collect gifts every two seconds', () => {
  const game = rally({ gold: 1, pulse: 2 });
  for (let i = 0; i < 7; i++) game.update(STEP);
  game.targets = [toy(0, 'gold'), toy(1, 'pulse'), toy(23), toy(24, 'rocket')];
  const events = game.update(STEP);
  assert.equal(events.find(e => e.type === 'pulse').radius, 23);
  assert.equal(game.score, 200 + 200 * 2 * 3 + 100 * 3 * 3);
  assert.equal(game.powers.rocket, 0);
  game.car.x = 2;
  play(game, 1.9);
  assert.equal(game.powers.rocket, 0);
  for (let i = 0; i < 11; i++) game.update(STEP);
  assert.equal(game.powers.rocket, 0);
  game.update(STEP);
  assert.ok(game.powers.rocket > 0);
  assert.equal(game.score, 200 + 200 * 2 * 3 + 100 * 3 * 3 + 200 * 4 * 3);
  assert.equal(play(game, 10).filter(e => e.type === 'pulse').length, 4);
  assert.equal(game.smashes, 4);
  assert.equal(game.powers.gold, 0);
  assert.equal(game.powers.pulse, 0);
  const previous = game.score;
  game.smash(toy(0));
  assert.equal(game.score - previous, 100);
});

test('every gift has a model and badge and waves can overlap a landing', () => {
  const group = new Group();
  const gifts = Object.keys(POWERS).map((key, i) => toy(i, key));
  const draw = createProps(group, gifts, []);
  draw(0);
  // One visible instance each for the box, its badge and its shadow.
  assert.equal(group.children.reduce((sum, mesh) => sum + mesh.count, 0), gifts.length * 3);

  const effects = new Effects(group);
  const game = rally();
  game.targets = gifts;
  const events = game.update(STEP);
  effects.update(0.1, game, [...events, { type: 'land', radius: 7, x: 0, z: -55 }]);
  assert.ok(effects.pulse.visible && effects.shock.visible);
  effects.update(0.6, game, []);
  assert.ok(!effects.pulse.visible && !effects.shock.visible);
});

test('later upgrades improve every power with bounded handling and whole points', () => {
  for (const [key, field, ceiling] of [
    ['rocket', 'speed', 57], ['spring', 'lift', 28], ['magnet', 'radius', 32],
    ['pulse', 'radius', 41], ['gold', 'multiplier', 8],
  ]) {
    let previous = powerStats(key, 2);
    for (const level of [3, 4, 10, 20, 50, 500, 100000]) {
      const next = powerStats(key, level);
      assert.ok(next.duration > previous.duration && next.duration < 39);
      assert.ok(next[field] > previous[field] && next[field] < ceiling);
      previous = next;
    }
  }
  const game = rally({ rocket: 10, magnet: 12, gold: 9 });
  game.smash(toy(0, 'gold'));
  game.smash(toy(0, 'rocket'));
  game.smash(toy(0, 'magnet'));
  game.targets = [toy(22)];
  play(game, 3, { throttle: 1 });
  assert.ok(game.car.speed > 45);
  assert.equal(game.smashes, 4);
  assert.ok(Number.isSafeInteger(game.score));
  assert.ok(game.powers.rocket > 12);
});
