import test from 'node:test';
import assert from 'node:assert/strict';
import { Progress, SAVE_KEY, profile, balance, gems, choices, COSTS } from '../js/progress.mjs';

function memory(initial) {
  let value = initial;
  return () => ({
    getItem(key) {
      assert.equal(key, SAVE_KEY);
      return value;
    },
    setItem(key, text) {
      assert.equal(key, SAVE_KEY);
      assert.ok(text.length < 4096);
      value = text;
    },
  });
}

test('a paused, resumed and finished flight credits rewards exactly once', () => {
  const store = memory();
  const p = new Progress(store);
  p.begin();
  const run = { score: 11000, stars: 28, gems: 3, spins: 2, finished: false };
  p.record(run);
  p.record(run);
  assert.equal(p.data.flights, 0);
  assert.equal(p.data.points, 11000);
  Object.assign(run, { score: 19123, stars: 55, gems: 7, spins: 10, medal: 3, finished: true });
  p.record(run);
  p.record(run);
  assert.deepEqual(p.prizes().map(item => item.id), ['bee', 'pop', 'sun']);
  assert.equal(p.data.stars, 55);
  assert.equal(p.data.flights, 1);
  assert.deepEqual(new Progress(store).data, p.data);
  p.begin();
  p.record({ score: 3456, stars: 1, gems: 8, spins: 1, medal: 1, finished: true });
  assert.equal(p.data.points, 22579);
  assert.equal(p.data.flights, 2);
  assert.deepEqual(p.data.records.cove, { best: 19123, medal: 3, spins: 10, gems: 15 });
});

test('each island has independent records and collecting all medals and gems unlocks trails', () => {
  const data = profile({ points: 120000, plane: 'comet', stage: 'frost', trail: 'rainbow',
    records: { cove: { medal: 3, gems: 127 }, candy: { medal: 3, gems: 127 },
      frost: { medal: 3, gems: 127, best: 33450 } } });
  assert.equal(data.stage, 'frost');
  assert.equal(data.plane, 'comet');
  assert.equal(data.trail, 'rainbow');
  assert.equal(gems(data), 21);
  assert.equal(data.records.cove.best, 0);
  assert.equal(data.records.frost.best, 33450);
  assert.equal(profile({ ...data, trail: 'nova' }).trail, 'nova');
  assert.equal(choices(data).length, 12);
});

test('the shop never overspends or reduces earned stars and enforces the level cap', () => {
  const total = COSTS.reduce((sum, n) => sum + n, 0);
  const store = memory(JSON.stringify({ stars: total }));
  const p = new Progress(store);
  let left = total;
  for (const cost of COSTS) {
    assert.ok(p.upgrade('double'));
    left -= cost;
    assert.equal(balance(new Progress(store).data), left);
  }
  assert.equal(p.data.stars, total);
  assert.equal(p.upgrade('magnet'), false);
  p.data.stars += total;
  assert.equal(p.upgrade('double'), false);
  for (const key of ['toString', '__proto__', 'rocket']) assert.equal(p.upgrade(key), false);
});

test('unknown options, locked content and untrusted fields are discarded', () => {
  const forged = profile({
    plane: 'bee', stage: 'frost', trail: 'nova', paint: 'url(https://invalid.example)',
    points: 1e98, flights: 0.5, stars: -1, sound: 'false',
    levels: { magnet: 1, boost: 9, double: -1 },
    records: { cove: { gems: 128, best: 235, medal: 4, spins: 20 }, frost: { gems: 127 } },
  });
  assert.deepEqual(forged, profile());
  const p = profile({ points: 14999, plane: 'bee', stars: 20, levels: { double: 1, boost: 1 } });
  assert.equal(p.plane, 'puff');
  assert.equal(balance(p), 0);
  assert.equal(p.levels.double, 0);
});

test('malformed, oversized, disabled and full storage leave the game playable', () => {
  for (const text of ['{', 'null', ' '.repeat(4096) + '{"stars":900}']) {
    assert.deepEqual(new Progress(memory(text)).data, profile());
  }
  const denied = () => { throw new Error('Disabled'); };
  for (const store of [denied, () => ({ getItem: () => null, setItem: denied })]) {
    const p = new Progress(store);
    p.begin();
    p.record({ score: 1300, stars: 30, gems: 0, spins: 0 });
    assert.ok(p.upgrade('boost'));
    assert.equal(balance(p.data), 10);
    assert.equal(p.persistent, false);
  }
});
