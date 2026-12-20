import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from '../vendor/three.module.min.js';
import { Rally, POWERS, STEP } from '../js/game.mjs';
import { STAGES } from '../js/stages.mjs';
import { Markers } from '../js/markers.mjs';
import { Rainbow } from '../js/effects.mjs';
import {
  ALL_GEMS, COURSES, GEMS_PER_STAGE, TRAILS, gemCount, lapText, medal, trailProgress,
} from '../js/challenges.mjs';

test('all 49 gems require driving to distinct places, survive resets and disappear from play', () => {
  const markers = new Markers(new Group());
  for (const { id } of STAGES) {
    const game = new Rally(id);
    const { gems } = COURSES[id];
    assert.equal(gems.length, GEMS_PER_STAGE);
    markers.update(game, 0);
    assert.equal(markers.gems.count, GEMS_PER_STAGE);
    assert.equal(markers.current.visible, false);
    for (const [i, [x, z]] of gems.entries()) {
      game.smashNearby(300);
      assert.equal(gemCount(game.gems), i, 'smash powers cannot collect gems');
      assert.ok(Math.hypot(x, z) <= 136);
      Object.assign(game.car, { x, z });
      assert.ok(game.update(STEP).some(e => e.type === 'gem'));
      assert.equal(gemCount(game.gems), i + 1);
      assert.ok(!game.update(STEP).some(e => e.type === 'gem'));
      game.reset({}, { gems: game.gems });
      markers.update(game, 1);
      assert.equal(markers.gems.count, GEMS_PER_STAGE - i - 1);
    }
    assert.equal(game.gems, ALL_GEMS);
  }
});

test('Ring Run waits for movement, accepts only the next gate and leaves normal goals alone', () => {
  const game = new Rally();
  const markers = new Markers(new Group());
  game.reset({}, { ringRun: true });
  markers.update(game, 0);
  assert.ok(markers.current.visible && markers.next.visible);
  game.targets = [];
  game.ramps = [];
  for (let i = 0; i < 10; i++) game.update(0.1);
  assert.equal(game.race.time, 0);
  const [x, z] = game.race.gates[1];
  Object.assign(game.car, { x, z });
  game.update(0.1, { throttle: 1 });
  assert.equal(game.race.index, 0);
  assert.equal(game.race.time, 10);
  assert.equal(game.score, 0);
  assert.equal(game.progress, 0);
  game.reset();
  assert.equal(game.race, null);
});

test('each course allows gold laps through normal controls and keeps the faster time', () => {
  for (const { id } of STAGES) {
    const game = new Rally(id);
    const levels = Object.fromEntries(Object.keys(POWERS).map(key => [key, 7]));
    game.reset(levels, { ringRun: true });
    const race = game.race;
    const times = [];
    const events = [];
    // Steer at the current gate and ease off the gas for sharp turns.
    for (let frame = 0; frame < 2400 && times.length < 2; frame++) {
      const [x, z] = race.target;
      const angle = Math.atan2(x - game.car.x, z - game.car.z) - game.car.heading;
      const error = Math.atan2(Math.sin(angle), Math.cos(angle));
      const throttle = Math.abs(error) > 1.25 ? 0 : Math.abs(error) > 0.48 ? 0.48 : 1;
      events.push(...game.update(0.05, { throttle, steer: -3 * error }));
      if (times.length < race.laps) times.push(race.last);
    }
    assert.equal(race.laps, 2, id);
    assert.equal(race.best, Math.min(...times));
    assert.equal(medal(id, race.best), 3, id);
    assert.equal(events.filter(e => e.type === 'lap').length, 2);
    assert.equal(events.filter(e => e.type === 'gate').length, (race.gates.length - 1) * 2);
    assert.equal(game.records.bestPoints, game.score);
    assert.ok(game.score > 0);
  }
});

test('medal thresholds are inclusive and faster times count towards lower-tier prizes', () => {
  const records = {};
  assert.equal(lapText(6001), '1:00.01');
  for (const [id, { gold, silver }] of Object.entries(COURSES)) {
    assert.equal(medal(id, 0), 0);
    assert.equal(medal(id, gold * 100), 3);
    assert.equal(medal(id, gold * 100 + 1), 2);
    assert.equal(medal(id, silver * 100), 2);
    assert.equal(medal(id, silver * 100 + 1), 1);
    records[id] = { lap: gold * 100, gems: ALL_GEMS };
  }
  const ribbon = new Rainbow(new Group());
  for (const trail of TRAILS) {
    assert.equal(trailProgress(trail, records).unlocked, true);
    ribbon.setTrail(trail.id);
    assert.equal(ribbon.earned, trail.id !== 'rainbow');
  }
  records.castle = { lap: 0, gems: ALL_GEMS - 1 };
  assert.deepEqual(TRAILS.filter(t => !trailProgress(t, records).unlocked).map(t => t.id), ['nova', 'sun']);
});
