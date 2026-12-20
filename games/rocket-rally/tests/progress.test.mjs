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
  assert.deepEqual(reload.data.records.pier, { points: 80000, stars: 4, gems: 0, lap: 0 });
  assert.deepEqual(reload.data.records.frost, { points: 400, stars: 0, gems: 0, lap: 0 });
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

test('old saves keep their purchases, balance and records and can upgrade beyond level three', () => {
  const storage = memory(JSON.stringify({
    points: 600000, stars: 66, car: 'buggy', stage: 'cosmos', paint: 'red',
    levels: { rocket: 2, magnet: 2, spring: 2, gold: 2, pulse: 2 },
    records: { cosmos: { points: 42000, stars: 8 } },
  }));
  const progress = new Progress(['blue', 'red'], storage);
  assert.equal(progress.data.stage, 'cosmos');
  assert.equal(progress.data.car, 'buggy');
  assert.equal(progress.data.paint, 'red');
  assert.deepEqual(progress.data.records.cosmos, { points: 42000, stars: 8, gems: 0, lap: 0 });
  assert.equal(availableStars(progress.data), 31);
  assert.ok(progress.upgrade('magnet'));
  assert.equal(availableStars(progress.data), 20);
  assert.ok(progress.upgrade('magnet'));
  assert.equal(progress.upgrade('magnet'), false);
  const reload = new Progress(['blue', 'red'], storage);
  assert.equal(reload.data.levels.magnet, 4);
  assert.equal(reload.data.stars, 66);
  assert.equal(availableStars(reload.data), 0);
});

test('costs always increase and the wallet agrees with individual purchases', () => {
  const progress = new Progress(['red'], memory(JSON.stringify({ stars: 1000000 })));
  let last = 0;
  for (let level = 0; level < 100; level++) {
    const before = availableStars(progress.data);
    assert.ok(progress.upgrade('rocket'));
    const cost = before - availableStars(progress.data);
    assert.ok(cost > last);
    if (level < 5) assert.equal(cost, [2, 5, 11, 20, 32][level]);
    assert.equal(progress.data.levels.rocket, level + 1);
    last = cost;
  }
});

test('new cars and stages unlock at their exact lifetime thresholds without spending points', () => {
  for (const [kind, id, unlock] of [
    ['car', 'formula', 2000000], ['stage', 'blossom', 5000000],
    ['car', 'rescue', 12000000], ['stage', 'lava', 25000000],
    ['car', 'shark', 55000000], ['stage', 'castle', 100000000],
  ]) {
    const storage = memory(JSON.stringify({ points: unlock - 1, [kind]: id }));
    const progress = new Progress(['red'], storage);
    assert.notEqual(progress.data[kind], id);
    assert.equal(progress.choose(kind, id), false);
    progress.start();
    progress.checkpoint({ stage: 'pier', score: 1, stars: 0, records: { bestPoints: 1, bestStars: 0 } });
    assert.deepEqual(progress.unlocked().map(item => item.id), [id]);
    assert.ok(progress.choose(kind, id));
    const reload = new Progress(['red'], storage);
    assert.equal(reload.data[kind], id);
    assert.equal(reload.data.points, unlock);
  }
});

test('gem and medal progress merges across pauses, runs and tabs even without scoring', () => {
  const storage = memory();
  const progress = new Progress(['blue'], storage);
  const other = new Progress(['blue'], storage);
  for (const tab of [progress, other]) {
    tab.start();
    assert.equal(tab.choose('trail', 'berry'), false);
    assert.equal(tab.choose('trail', 'flame'), false);
  }
  const game = { stage: 'pier', score: 0, stars: 0, records: { bestPoints: 0, bestStars: 0 } };
  progress.checkpoint({ ...game, gems: 3, race: { best: 3702 } });
  other.checkpoint({ ...game, gems: 4, race: { best: 4708 } });
  other.checkpoint({ ...game, gems: 4, race: { best: 4708 } });
  assert.deepEqual(other.data.records.pier, { points: 0, stars: 0, lap: 3702, gems: 7 });
  assert.ok(other.choose('trail', 'flame'));
  assert.ok(other.choose('trail', 'berry'));
  assert.equal(other.choose('trail', 'sun'), false);
  const reload = new Progress(['blue'], storage);
  assert.equal(reload.data.trail, 'berry');
  assert.equal(reload.data.records.dunes.gems, 0);
  reload.start();
  reload.checkpoint({ ...game, gems: 7, race: { best: 2401 } });
  assert.equal(reload.data.records.pier.lap, 2401);
  assert.deepEqual(reload.unlocked(), []);
});

test('corrupt challenge fields, unknown trails and enormous upgrade levels are ignored', () => {
  const storage = memory(JSON.stringify({
    trail: 'nova', stars: 100, levels: { rocket: Number.MAX_SAFE_INTEGER, gold: 100, pulse: -1 },
    records: { pier: { lap: -500, gems: 128 }, dunes: { lap: '12', gems: -1 } },
  }));
  const progress = new Progress(['blue'], storage);
  assert.equal(progress.data.trail, 'rainbow');
  assert.equal(progress.choose('trail', '__proto__'), false);
  assert.equal(availableStars(progress.data), 100);
  for (const record of Object.values(progress.data.records)) {
    assert.equal(record.gems, 0);
    assert.equal(record.lap, 0);
  }
});
