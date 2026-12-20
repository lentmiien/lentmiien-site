import test from 'node:test';
import assert from 'node:assert/strict';
import { Rally, POWERS, STEP } from '../js/game.mjs';
import { STAGES } from '../js/stages.mjs';
import { RunRecords } from '../js/records.mjs';
import { Progress, availableStars, SAVE_KEY } from '../js/progress.mjs';

function memory(text) {
  return () => ({
    getItem(key) {
      assert.equal(key, SAVE_KEY);
      return text;
    },
    setItem(key, value) {
      assert.equal(key, SAVE_KEY);
      text = value;
    },
  });
}

test('rolling records cross clock boundaries and can peak at different times', () => {
  const records = new RunRecords(120);
  const add = (seconds, points, stars) => records.update(seconds * 120, points, stars);
  add(1, 6000, 0);
  add(170, 5000, 1);
  add(181, 3000, 2);
  assert.equal(records.points, 8000);
  assert.equal(records.bestPoints, 11000);
  assert.equal(records.bestStars, 3);
  add(349, 1000, 1);
  assert.equal(records.bestStars, 4);
  add(550, 0, 0);
  assert.equal(records.points, 0);
  assert.equal(records.stars, 0);
  assert.equal(records.awards.length, 0);
  assert.equal(records.bestPoints, 11000);
  assert.equal(records.bestStars, 4);
});

test('every stage supports endless runs, all powers and exact rolling totals', () => {
  const layouts = new Set();
  for (const stage of STAGES) {
    const game = new Rally(stage.id);
    layouts.add(JSON.stringify(game.ramps));
    for (const key of Object.keys(POWERS)) assert.ok(game.targets.some(t => t.power === key));
    for (let i = 0; i < 100; i++) game.update(0.1, { throttle: 1 });
    const { score, stars } = game;
    assert.ok(score > 0);
    assert.equal(game.records.bestPoints, score);
    for (let i = 0; i < 1800; i++) game.update(0.1, { throttle: 1 });
    assert.equal(game.elapsed, 190);
    assert.equal(game.records.points, game.score - score);
    assert.equal(game.records.stars, game.stars - stars);
    assert.ok(game.records.bestPoints >= game.records.points);
    assert.ok(game.records.bestStars >= game.records.stars);
    assert.ok(game.records.awards.length <= 180 / STEP);
    game.reset();
    assert.equal(game.records.bestStars, 0);
    assert.equal(game.records.bestPoints, 0);
  }
  assert.equal(layouts.size, STAGES.length);
});

test('checkpoints and reloads retain separate stage records, totals and purchases', () => {
  const storage = memory();
  const paints = ['blue', 'red'];
  const progress = new Progress(paints, storage);
  assert.equal(progress.choose('stage', 'frost'), false);
  assert.equal(progress.choose('car', 'truck'), false);
  assert.equal(progress.upgrade('rocket'), false);
  progress.start();
  const game = { stage: 'pier', score: 20000, stars: 3, records: { bestPoints: 20000, bestStars: 3 } };
  progress.checkpoint(game);
  progress.checkpoint(game);
  assert.deepEqual(progress.unlocked().map(item => item.id), ['truck']);
  game.score = 100000;
  game.stars = 7;
  game.records = { bestPoints: 80000, bestStars: 4 };
  progress.checkpoint(game);
  assert.ok(progress.choose('car', 'truck'));
  assert.ok(progress.choose('stage', 'frost'));
  assert.ok(progress.choose('paint', 'red'));
  assert.ok(progress.upgrade('rocket'));
  assert.ok(progress.upgrade('rocket'));
  assert.equal(progress.upgrade('rocket'), false);
  assert.equal(progress.upgrade('gold'), false);
  assert.equal(progress.upgrade('__proto__'), false);
  const reload = new Progress(paints, storage);
  assert.deepEqual(reload.data, progress.data);
  assert.equal(availableStars(reload.data), 0);
  reload.start();
  reload.checkpoint({ stage: 'frost', score: 400, stars: 0, records: { bestPoints: 400, bestStars: 0 } });
  assert.equal(reload.data.points, 100400);
  assert.equal(reload.data.stars, 7);
  assert.equal(reload.data.runs, 2);
  assert.deepEqual(reload.data.records.pier, { points: 80000, stars: 4 });
  assert.deepEqual(reload.data.records.frost, { points: 400, stars: 0 });
});

test('untrusted saves cannot inject options, overspend or load invalid numbers', () => {
  const invalid = { points: '500000', stars: -1, runs: 1e30, stage: 'cosmos', car: 'truck',
    paint: '<script>', levels: { gold: 5, rocket: 1 }, records: { pier: { stars: 'x', points: -3 } } };
  for (const text of ['{', 'null', JSON.stringify(invalid), JSON.stringify({ points: 1, extra: 'x'.repeat(4100) })]) {
    assert.deepEqual(new Progress(['blue'], memory(text)).data, new Progress(['blue'], memory()).data);
  }
});

test('blocked or full browser storage still allows play and upgrades in memory', () => {
  const fail = () => { throw new Error('blocked'); };
  for (const storage of [fail, () => ({ getItem: () => null, setItem: fail })]) {
    const progress = new Progress(['blue'], storage);
    progress.start();
    progress.checkpoint({ stage: 'pier', score: 1000, stars: 2, records: { bestPoints: 1000, bestStars: 2 } });
    assert.ok(progress.upgrade('gold'));
    assert.equal(progress.data.levels.gold, 1);
    assert.equal(progress.persistent, false);
  }
});
