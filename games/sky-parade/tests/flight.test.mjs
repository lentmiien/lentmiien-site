import test from 'node:test';
import assert from 'node:assert/strict';
import { createCourse } from '../js/courses.mjs';
import { Flight, STEP, SILVER, GOLD, RINGS } from '../js/flight.mjs';
import { profile, STAGES, POWERS } from '../js/progress.mjs';

function takeoff(stage = 'cove', prefs = {}) {
  const data = profile({ points: 150000, stars: 5000, stage, ...prefs });
  return new Flight(createCourse(stage).length, data);
}

function finish(flight, control = () => ({}), hz = 30) {
  const events = [];
  for (let i = 0; i < hz * 105 && !flight.finished; i++) {
    flight.advance(1 / hz, control(flight));
    events.push(...flight.events);
  }
  assert.equal(flight.finished, true);
  assert.equal(flight.distance, flight.length);
  assert.equal(events.filter(e => e.type === 'finish').length, 1);
  return events;
}

for (const { id } of STAGES) {
  test(id + ' has a smooth closed route with safe altitude even at full downward input', () => {
    const course = createCourse(id);
    assert.ok(course.length > 1800 && course.length < 2100);
    assert.ok(course.route(1).equals(course.route(0)));
    for (let i = 0; i < course.length; i += 3) {
      const frame = course.frame(i);
      assert.ok(frame.center.y > 26);
      assert.ok(frame.forward.dot(course.frame(i + 3).forward) > 0.93);
      assert.ok(Math.abs(frame.right.dot(frame.forward)) < 1e-6);
    }
  });

  test(id + ' flies through every hoop hands-free and leaves the gems for the pilot', () => {
    const flight = takeoff(id);
    const events = finish(flight);
    assert.equal(flight.hoops, RINGS);
    assert.equal(flight.medal, 1);
    assert.equal(flight.gems, 0);
    assert.ok(flight.stars >= 50 && flight.pops >= 15);
    assert.ok(flight.score >= 15000);
    assert.ok(flight.time > 70 && flight.time < 90);
    for (const key of Object.keys(POWERS)) assert.equal(events.filter(e => e.type === key).length, 2);
    const expected = events.reduce((total, e) => total + (e.earned ?? 0), 1000);
    flight.advance(0.1, { spin: true });
    assert.equal(flight.score, expected);
    assert.deepEqual(flight.events, []);
  });

  test(id + ' accepts single taps on the first frame of every prompt, including when boost expires', () => {
    for (const hz of [7, 30, 120]) {
      const flight = takeoff(id);
      let previous;
      finish(flight, f => {
        const jewel = f.gemInReach;
        const tap = jewel && jewel !== previous;
        previous = jewel;
        return {
          x: tap ? Math.sign(jewel.x) : 0,
          y: tap && !jewel.x ? Math.sign(jewel.y) : 0,
          spin: f.spinReady,
        };
      }, hz);
      assert.equal(flight.gems, 127);
      assert.equal(flight.spins, RINGS);
      assert.equal(flight.medal, 3);
      assert.ok(flight.pops > 40);
    }
  });
}

test('holding a spin does not repeat it, and silver and gold have inclusive thresholds', () => {
  const held = takeoff();
  assert.equal(finish(held, () => ({ spin: true })).filter(e => e.type === 'spin').length, 1);
  for (const n of [SILVER - 1, SILVER, GOLD - 1, GOLD]) {
    const game = takeoff();
    finish(game, f => ({ spin: f.spinReady && f.spins < n }));
    assert.equal(game.spins, n);
    assert.equal(game.medal, n < SILVER ? 1 : n < GOLD ? 2 : 3);
  }
});

test('no crashes, retries or negative rewards even if all rings are missed', () => {
  const flight = takeoff();
  finish(flight, () => ({ x: 1, y: 1 }));
  assert.equal(flight.hoops, 0);
  assert.equal(flight.medal, 1);
  assert.ok(flight.score >= 1000);
});

test('steering away cancels gem assistance and releasing the controls recentres the plane', () => {
  const flight = takeoff();
  for (let i = 0; i < 600 && !flight.gemInReach; i++) flight.advance(STEP);
  flight.advance(STEP, { x: 1 });
  assert.equal(flight.aim, flight.nextGem);
  for (let i = 0; i < 45; i++) flight.advance(STEP, { x: -1 });
  assert.equal(flight.aim, null);
  assert.ok(flight.x < -10);
  for (let i = 0; i < 110; i++) flight.advance(STEP);
  assert.ok(Math.abs(flight.x) < 0.1);
  assert.equal(flight.gems, 0);
});

test('powers extend by two seconds per upgrade and magnet cannot collect jewels', () => {
  const flight = takeoff('cove', { levels: { magnet: 5, boost: 1, double: 2 } });
  for (const [kind, power] of Object.entries(POWERS)) {
    flight.collect(flight.items.find(i => i.kind === kind));
    assert.equal(flight.powers[kind], power.duration + flight.levels[kind] * 2);
  }
  const jewel = flight.nextGem;
  flight.distance = jewel.d - 2;
  flight.advance(0.15);
  assert.equal(jewel.hit, false);
  assert.equal(flight.gems, 0);
  assert.equal(flight.events.find(e => e.type === 'balloon').earned, 350);
  for (let i = 0; i < 600; i++) flight.advance(STEP);
  assert.equal(flight.powers.boost, 0);
  assert.ok(flight.powers.magnet > 0 && flight.powers.double > 0);
});

test('saves replace found gems with stars on subsequent flights', () => {
  const f = takeoff('cove', { records: { cove: { gems: 5 } } });
  assert.equal(f.jewels.length, 5);
  assert.deepEqual(f.items.filter(i => i.bit && i.kind === 'star').map(i => i.bit), [1, 4]);
  assert.equal(f.gems, 5);
});

test('time and flight inputs remain bounded and invalid steps never score', () => {
  const f = takeoff();
  for (const t of [NaN, Infinity, -100, '123']) f.advance(t, { spin: true });
  assert.equal(f.time, 0);
  assert.equal(f.score, 0);
  f.advance(500, { x: Infinity, y: NaN });
  assert.equal(f.x, 0);
  assert.equal(f.y, 0);
  assert.ok(f.time <= 0.15);
  for (let i = 0; i < 600; i++) {
    f.advance(STEP, { x: 9e20, y: -8000 });
    assert.ok(f.x <= 13 && f.y >= -10);
  }
});
