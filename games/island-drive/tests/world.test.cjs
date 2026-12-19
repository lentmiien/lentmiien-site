const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const W = require('../js/world.js');
const { Simulation, CARS, RADIUS, sweptCircle } = require('../js/simulation.js');
const world = W.createWorld();
const flat = (onRoad = true, obstacles = []) => ({
  ...world,
  obstacles,
  height: () => 20,
  roadAt: () => ({ edge: onRoad ? -8 : 10, name: 'Test road' }),
  spawn: { x: 0, z: 0, heading: 0 },
});
function drive(sim, seconds, input, dt = 1 / 60) {
  for (let i = 0; i < Math.round(seconds / dt); i++) sim.update(dt, input);
}

test('substantial authored world with distinct districts and many town crossroads', () => {
  assert.equal(world.roads.length, 15);
  assert.ok(world.obstacles.filter((o) => o.type === 'building').length >= 60);
  assert.ok(world.obstacles.filter((o) => o.type === 'tree').length > 450);
  assert.equal(world.landmarks.length, 5);
  const length = world.segments.reduce((n, s) => n + Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z), 0);
  assert.ok(length > 10000);
  assert.ok(world.height(340, -290) > 120);
});
test('deterministic world placement and asset reproduction seed', () =>
  assert.deepEqual(W.createWorld().obstacles, world.obstacles));
test('every solid visual footprint clears every road and intersection by at least four metres', () => {
  for (const o of world.obstacles)
    for (const s of world.segments)
      assert.ok(
        W.project(o.x, o.z, s.a, s.b).distance - s.width / 2 >= o.radius + 4 - 1e-8,
        `${o.type} at ${o.x},${o.z}`
      );
});
test('solid decorations never intersect each other', () => {
  for (let i = 0; i < world.obstacles.length; i++)
    for (let j = i + 1; j < world.obstacles.length; j++) {
      const a = world.obstacles[i],
        b = world.obstacles[j];
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= a.radius + b.radius + 2 - 1e-8);
    }
});
test('spatial road lookup agrees with exhaustive geometry near all drivable surfaces', () => {
  for (const s of world.segments)
    for (const offset of [-12, 0, 12]) {
      const x = (s.a.x + s.b.x) / 2 + offset,
        z = (s.a.z + s.b.z) / 2;
      assert.ok(Math.abs(world.roadAt(x, z).edge - world.roadAt(x, z, true).edge) < 1e-8);
    }
});
test('all roads connect, have no unconnected dead ends, and cross at matching terrain heights', () => {
  const adjacent = world.roads.map(() => new Set());
  for (let i = 0; i < world.roads.length; i++)
    for (let j = i + 1; j < world.roads.length; j++) {
      const b = world.segments.filter((s) => s.roadId === j),
        a = world.segments.filter((s) => s.roadId === i);
      if (
        a.some((s) =>
          b.some(
            (t) =>
              [s.a, s.b].some((p) => W.project(p.x, p.z, t.a, t.b).distance < 0.1) ||
              [t.a, t.b].some((p) => W.project(p.x, p.z, s.a, s.b).distance < 0.1)
          )
        )
      ) {
        adjacent[i].add(j);
        adjacent[j].add(i);
      }
    }
  const seen = new Set([0]);
  const queue = [0];
  while (queue.length)
    for (const n of adjacent[queue.shift()])
      if (!seen.has(n)) {
        seen.add(n);
        queue.push(n);
      }
  assert.equal(seen.size, world.roads.length);
  world.roads.forEach((r, i) => {
    for (const p of [r.points[0], r.points.at(-1)]) {
      if (Math.hypot(r.points[0].x - r.points.at(-1).x, r.points[0].z - r.points.at(-1).z) < 0.1)
        continue;
      assert.ok(
        world.segments.some((s) => s.roadId !== i && W.project(p.x, p.z, s.a, s.b).distance < 0.1),
        r.name
      );
    }
  });
});
test('road widths remain dry and grades are passable across dense samples', () => {
  let maxGrade = 0,
    maxCross = 0;
  for (const s of world.segments) {
    const dx = s.b.x - s.a.x,
      dz = s.b.z - s.a.z,
      len = Math.hypot(dx, dz);
    for (let d = 0; d < len; d += 2) {
      const x = s.a.x + (dx * d) / len,
        z = s.a.z + (dz * d) / len;
      const y = world.height(x, z);
      assert.ok(y > 10);
      maxGrade = Math.max(maxGrade, Math.abs(world.height(x + dx / len, z + dz / len) - y));
      const nx = ((-dz / len) * s.width) / 2,
        nz = ((dx / len) * s.width) / 2;
      for (const sign of [-1, 1]) assert.ok(world.height(x + nx * sign, z + nz * sign) > 8);
      maxCross = Math.max(
        maxCross,
        Math.abs(world.height(x + nx, z + nz) - world.height(x - nx, z - nz)) / s.width
      );
    }
  }
  assert.ok(maxGrade < 0.22, `grade ${maxGrade}`);
  assert.ok(maxCross < 0.25, `cross slope ${maxCross}`);
});
test('road texture shares exact terrain triangles: no independent elevated road mesh', () => {
  const rng = W.random(8);
  for (let i = 0; i < 1000; i++) {
    const gx = Math.floor((rng() * 2000 - 1000) / W.STEP) * W.STEP,
      gz = Math.floor((rng() * 2000 - 1000) / W.STEP) * W.STEP,
      u = rng(),
      v = rng();
    const a = W.rawHeight(gx, gz),
      b = W.rawHeight(gx + 10, gz),
      c = W.rawHeight(gx, gz + 10),
      d = W.rawHeight(gx + 10, gz + 10);
    const expected =
      u + v <= 1 ? a * (1 - u - v) + b * u + c * v : d * (u + v - 1) + c * (1 - u) + b * (1 - v);
    assert.ok(Math.abs(world.height(gx + u * 10, gz + v * 10) - expected) < 1e-9);
  }
  const svg = fs.readFileSync(path.join(__dirname, '../assets/images/terrain.svg'), 'utf8');
  for (const r of world.roads)
    assert.ok(svg.includes(`M${r.points.map((p) => `${p.x},${p.z}`).join(' L')}`));
});
test('checkpoint candidates are reachable clear road centres on dry terrain', () => {
  assert.ok(world.sites.length > 50);
  for (const p of world.sites) {
    assert.ok(world.roadAt(p.x, p.z).edge <= -6.9);
    assert.ok(world.height(p.x, p.z) > 8);
    assert.ok(
      world.obstacles.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > o.radius + RADIUS + 3)
    );
  }
});
test('random checkpoints relocate to distant distinct reachable sites', () => {
  const a = new Simulation(world, 7),
    b = new Simulation(world, 99);
  assert.notDeepEqual(a.checkpoints, b.checkpoints);
  for (let j = 0; j < 100; j++) {
    const old = a.checkpoints[0];
    a.state.x = old.x;
    a.state.z = old.z;
    a.update(1 / 60, {});
    assert.notEqual(a.checkpoints[0], old);
    assert.ok(Math.hypot(a.checkpoints[0].x - old.x, a.checkpoints[0].z - old.z) > 220);
    for (let i = 0; i < 4; i++)
      for (let k = i + 1; k < 4; k++)
        assert.ok(
          Math.hypot(
            a.checkpoints[i].x - a.checkpoints[k].x,
            a.checkpoints[i].z - a.checkpoints[k].z
          ) > 170
        );
  }
  assert.equal(a.state.collected, 100);
});
test('checkpoint collection gives no score, acceleration, grip, resource or speed benefit', () => {
  const a = new Simulation(flat(), 3),
    b = new Simulation(flat(), 3);
  a.checkpoints[0] = { x: 0, z: 0 };
  b.checkpoints = b.checkpoints.map((p) => ({ ...p, x: 10000, z: 10000 }));
  drive(a, 1, { throttle: 1 });
  drive(b, 1, { throttle: 1 });
  assert.equal(a.state.collected, 1);
  assert.equal(b.state.collected, 0);
  assert.equal(a.quality, b.quality);
  assert.equal(a.state.speed, b.state.speed);
  assert.equal(a.state.distance, b.state.distance);
  assert.deepEqual(a.car, b.car);
});
test('quality is understandable, distance-based, bounded and unaffected by idling', () => {
  const s = new Simulation(flat());
  s.state.distance = 100;
  s.state.roadDistance = 80;
  s.state.collisions = 2;
  assert.equal(s.quality, 70);
  drive(s, 20, {});
  assert.equal(s.quality, 70);
  s.state.collisions = 200;
  assert.equal(s.quality, 0);
});
test('road distance rewards accurate driving while off-road travel reduces the percentage', () => {
  const s = new Simulation(flat());
  drive(s, 3, { throttle: 1 });
  assert.equal(s.quality, 100);
  s.world = flat(false);
  drive(s, 3, { throttle: 1 });
  assert.ok(s.quality < 65);
  assert.ok(s.state.speed <= s.car.offroad);
});
test('all four cars accelerate and the Prism GT sits between Meridian and Comet at speed', () => {
  const sims = CARS.map((c) => {
    const s = new Simulation(flat());
    s.restart(c.id, false);
    drive(s, 12, { throttle: 1 });
    return s;
  });
  assert.ok(sims[2].state.speed > sims[1].state.speed + 15);
  assert.ok(sims[1].state.speed > sims[0].state.speed + 14);
  const prism = sims.find((s) => s.car.id === 'prism');
  assert.ok(prism.state.speed > sims[1].state.speed && prism.state.speed < sims[2].state.speed);
  for (const s of sims) drive(s, 1, { throttle: 1, steer: 1 });
  assert.ok(Math.abs(sims[0].state.heading) > Math.abs(sims[1].state.heading));
  assert.ok(Math.abs(sims[1].state.heading) > Math.abs(sims[2].state.heading));
  assert.ok(sims[2].state.skid > 0);
});
test('easy defaults to lower speeds and stronger grip on both surfaces for every car', () => {
  for (const car of CARS) {
    for (const asphalt of [true, false]) {
      const sim = new Simulation(flat(asphalt));
      sim.restart(car.id);
      assert.equal(sim.easy, true);
      sim.state.vx = 5;
      sim.update(0.1, { throttle: 1 });
      const slip = sim.state.vx;
      drive(sim, 9, { throttle: 1 });
      const cap = asphalt ? car.top : car.offroad;
      assert.equal(sim.state.speed, cap * 0.85);
      sim.restart(car.id, false);
      assert.equal(sim.car, car);
      sim.state.vx = 5;
      sim.update(0.1, { throttle: 1 });
      assert.ok(slip < sim.state.vx);
      drive(sim, 9, { throttle: 1 });
      assert.equal(sim.state.speed, cap);
    }
  }
});

test('road assist gently corrects drift in either direction and yields to steering', () => {
  for (const heading of [0, Math.PI]) {
    const sim = new Simulation(world);
    const start = { x: -455, z: 220, heading };
    sim.moveCar(start);
    drive(sim, 3, { throttle: 1 });
    assert.ok(Math.abs(sim.state.x + 460) < 2);
    assert.ok(sim.state.onRoad);
    sim.moveCar(start);
    drive(sim, 1, { throttle: 1, steer: heading ? 0.1 : -0.1 });
    assert.ok(sim.state.x > start.x);
    sim.restart('rover', false);
    sim.moveCar(start);
    drive(sim, 3, { throttle: 1 });
    assert.equal(sim.state.heading, heading);
  }
});

test('assist leaves reversing, grass and perpendicular crossings alone', () => {
  const sim = new Simulation(world);
  for (const [x, z, heading, throttle] of [
    [-455, 220, 0, -1],
    [-451, 220, 0, 1],
    [-455, 280, 0, 1],
  ]) {
    sim.moveCar({ x, z, heading });
    drive(sim, 1, { throttle });
    assert.equal(sim.state.heading, heading);
  }
});

test('easy halves collision damage including breakables and reports the actual loss', () => {
  const sim = new Simulation(world);
  for (const type of ['rock', 'tree', 'crate']) {
    const hit = (easy) => {
      sim.restart('tourer', easy);
      sim.impact({ type }, 0, 1, 21, type !== 'rock');
      assert.equal(sim.state.collisions, 1);
      assert.equal(sim.drainEvents()[0].damage, sim.state.damage);
      return sim.state.damage;
    };
    assert.equal(hit(true), hit(false) / 2);
  }
  sim.restart();
  assert.equal(sim.easy, false);
  sim.restart('rover', 'invalid');
  assert.equal(sim.easy, true);
});

test('fixed steps produce equivalent handling at 30, 60 and 144 frames per second', () => {
  const states = [30, 60, 144].map((fps) => {
    const s = new Simulation(flat());
    drive(s, 4, { throttle: 1, steer: 0.3 }, 1 / fps);
    return s.state;
  });
  for (const key of ['x', 'z', 'heading', 'speed', 'distance', 'elapsed'])
    assert.ok(Math.abs(states[0][key] - states[2][key]) < 1e-8, key);
});
test('brake stops before reverse, reverse backs out, and handbrake does not reverse', () => {
  const s = new Simulation(flat());
  drive(s, 3, { throttle: 1 });
  drive(s, 2, { brake: true });
  assert.ok(Math.abs(s.state.speed) < 0.1);
  drive(s, 2, { throttle: -1 });
  assert.ok(s.state.speed < 0);
  assert.equal(s.state.ended, false);
});
test('continuous swept collision detects thin obstacles even across a long high-speed segment', () => {
  assert.ok(sweptCircle(0, 0, 100, 0, 50, 0, 1) < 0.5);
  assert.equal(sweptCircle(0, 0, 100, 0, 50, 5, 1), null);
  const s = new Simulation(flat(true, [{ x: 0, z: 25, radius: 1, type: 'rock' }]));
  s.restart('sport');
  s.state.speed = 57;
  s.state.vz = 57;
  drive(s, 1, { throttle: 1 });
  assert.ok(s.state.z < 25 - 1 - RADIUS);
  assert.equal(s.state.collisions, 1);
  assert.equal(s.state.ended, false);
});
test('sustained collision does not create per-frame penalty explosions', () => {
  const s = new Simulation(flat(true, [{ x: 0, z: 10, radius: 1, type: 'rock' }]));
  drive(s, 15, { throttle: 1 });
  assert.equal(s.state.collisions, 1);
  assert.equal(s.quality, 95);
  assert.equal(s.state.ended, false);
});
test('recovering then hitting again counts a separate collision', () => {
  const s = new Simulation(flat(true, [{ x: 0, z: 10, radius: 1, type: 'rock' }]));
  drive(s, 5, { throttle: 1 });
  drive(s, 2, { throttle: -1 });
  drive(s, 5, { throttle: 1 });
  assert.equal(s.state.collisions, 2);
});
test('water stops a car even with no damage, while low quality and elapsed time do not', () => {
  const s = new Simulation(flat(false));
  s.state.collisions = 10000;
  s.state.elapsed = 100000;
  drive(s, 10, { throttle: 1 });
  assert.equal(s.state.ended, false);
  assert.equal(s.quality, 0);
  s.world = { ...s.world, height: () => -0.2 };
  s.update(1 / 60, {});
  assert.equal(s.state.ended, true);
  const time = s.state.elapsed;
  drive(s, 2, { throttle: 1 });
  assert.equal(s.state.elapsed, time);
  assert.equal(s.drainEvents().filter((e) => e.type === 'water').length, 1);
});
test('pause freezes all session state and drops pending simulation time', () => {
  const s = new Simulation(flat());
  drive(s, 1, { throttle: 1 });
  s.pause(true);
  const before = { ...s.state };
  drive(s, 20, { throttle: 1 });
  assert.deepEqual(s.state, before);
  s.pause(false);
  s.update(1 / 60, {});
  assert.ok(s.state.elapsed < before.elapsed + 0.02);
});
test('restart resets every session metric, input-derived motion and event state', () => {
  const s = new Simulation(flat());
  s.restart('sport');
  drive(s, 2, { throttle: 1, steer: 1 });
  Object.assign(s.state, { collisions: 5, collected: 8, ended: true, paused: true });
  s.events.push({ type: 'water' });
  s.restart();
  assert.equal(s.car.id, 'sport');
  for (const key of [
    'speed',
    'vx',
    'vz',
    'steer',
    'elapsed',
    'distance',
    'roadDistance',
    'collisions',
    'collected',
    'topSpeed',
    'skid',
  ])
    assert.equal(s.state[key], 0, key);
  assert.equal(s.state.ended, false);
  assert.equal(s.state.paused, false);
  assert.equal(s.checkpoints.length, 4);
  assert.equal(s.events.length, 0);
  assert.equal(s.quality, 100);
  assert.equal(s.state.x, s.world.spawn.x);
});
test('invalid car and non-finite or excessive timing/control input are bounded', () => {
  const s = new Simulation(flat());
  s.restart('<script>');
  assert.equal(s.car.id, 'rover');
  for (const n of [NaN, Infinity, -1, 0]) s.update(n, { throttle: Infinity, steer: NaN });
  assert.equal(s.state.elapsed, 0);
  s.update(9999, { throttle: 1e10, steer: -1e10 });
  assert.ok(s.state.elapsed <= 0.101);
  assert.ok(Number.isFinite(s.state.x));
  assert.ok(Math.abs(s.state.steer) <= 1);
});
test('runtime is local-only, has no account/storage access or unsafe content insertion', () => {
  const files = [
    'boot.js',
    'world.js',
    'simulation.js',
    'renderer.mjs',
    'stunts.mjs',
    'navigation.js',
  ];
  const code = files
    .map((f) => fs.readFileSync(path.join(__dirname, '../js', f), 'utf8'))
    .join('\n');
  assert.doesNotMatch(
    code,
    /https?:\/\/|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|document\.cookie|innerHTML|eval\s*\(/
  );
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  assert.doesNotMatch(html, /on(?:click|load|error)=|<script[^>]*>[^<\s]/);
  for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g))
    assert.ok(!match[1].startsWith('/') && !match[1].includes('://'));
});
test('local art, speech, theme and licensed dependency are present', () => {
  for (const f of [
    'terrain.png',
    'island-map.svg',
    'coast-poster.svg',
    'rover.svg',
    'prism.webp',
    'tourer.svg',
    'sport.svg',
  ])
    assert.ok(fs.statSync(path.join(__dirname, '../assets/images', f)).size > 100);
  const wav = fs.readFileSync(path.join(__dirname, '../assets/audio/welcome.wav'));
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
  assert.ok(wav.length === 390700);
  assert.match(
    fs.readFileSync(path.join(__dirname, '../vendor/THREE-LICENSE.txt'), 'utf8'),
    /MIT License/
  );
});

const navigation = require('../js/navigation.js');
test('routes pass through road centres to every marker and scenic stop', () => {
  const map = navigation.network(world);
  for (const point of [...world.sites, ...world.stops]) {
    const route = map.directions(world.spawn, point);
    assert.ok(navigation.distance(route.points.at(-1), point) < 0.001);
    let metres = 0;
    for (let i = 1; i < route.points.length; i++) {
      const a = route.points[i - 1],
        b = route.points[i];
      metres += navigation.distance(a, b);
      assert.ok(world.roadAt((a.x + b.x) / 2, (a.z + b.z) / 2).distance < 0.001);
    }
    assert.ok(Math.abs(route.length - metres) < 0.001);
  }
});
test('guidance uses crossroads and recalculates after missing a turn or leaving the road', () => {
  const map = navigation.network(world);
  const corner = world.sites.find((p) => p.x === -340 && p.z === 280);
  const route = map.directions(world.spawn, corner);
  assert.equal(route.action, 'Right');
  assert.equal(route.metres, 45);
  assert.equal(route.length, 165);
  assert.equal(map.directions({ ...world.spawn, z: 250 }, corner).action, 'Turn around');
  assert.equal(map.directions({ ...world.spawn, x: -430 }, corner).action, 'Rejoin road');
});
test('scenic stops are on dry asphalt and visits count once until restart', () => {
  const sim = new Simulation(world);
  for (const stop of world.stops) {
    assert.ok(world.roadAt(stop.x, stop.z).edge <= -6.9 && world.height(stop.x, stop.z) > 0);
    Object.assign(sim.state, { x: stop.x, z: stop.z });
    sim.update(0.1);
    assert.equal(sim.drainEvents().filter((e) => e.type === 'visit').length, 1);
  }
  assert.equal(sim.visited.size, 5);
  assert.equal(sim.quality, 100);
  sim.restart();
  assert.equal(sim.visited.size, 0);
});
test('clean distance records milestones once and keeps the best through grass and impacts', () => {
  const sim = new Simulation(flat());
  sim.restart('rover', false);
  drive(sim, 26, { throttle: 1 });
  assert.deepEqual(
    sim
      .drainEvents()
      .filter((e) => e.type === 'clean')
      .map((e) => e.metres),
    [250, 500]
  );
  const best = sim.state.clean;
  sim.world = flat(false);
  drive(sim, 1, { brake: true });
  assert.equal(sim.state.clean, 0);
  assert.equal(sim.state.bestClean, best);
  sim.world = flat(true, [{ x: 0, z: sim.state.z + 12, radius: 1 }]);
  drive(sim, 3, { throttle: 1 });
  assert.equal(sim.state.collisions, 1);
  assert.ok(sim.state.clean < 1);
  assert.equal(sim.state.bestClean, best);
  sim.restart();
  assert.equal(sim.state.bestClean, 0);
});
test('brake lamps respond to slowing with reverse or the brake and clear on release', () => {
  const sim = new Simulation(flat());
  drive(sim, 2, { throttle: 1 });
  assert.equal(sim.state.braking, false);
  sim.update(0.05, { throttle: -1 });
  assert.equal(sim.state.braking, true);
  sim.update(0.05, {});
  assert.equal(sim.state.braking, false);
  sim.update(0.05, { brake: true });
  assert.equal(sim.state.braking, true);
});

test('every car carries speed onto grass and eases down to at least 90% of road speed', () => {
  for (const car of CARS) {
    const sim = new Simulation(flat(false));
    sim.restart(car.id, false);
    Object.assign(sim.state, { speed: car.top, vz: car.top });
    sim.update(1 / 60, { throttle: 1 });
    assert.ok(sim.state.speed >= car.top - 0.06);
    drive(sim, 2, { throttle: 1 });
    assert.equal(sim.state.speed, car.offroad);
    assert.ok(car.offroad >= car.top * 0.9 && car.offroad < car.top);
  }
});

test('seven ramp decks and their clear corridors stay dry and away from solid objects', () => {
  assert.equal(world.ramps.length, 7);
  assert.ok(
    world.obstacles.filter((o) => ['bale', 'drum', 'crate'].includes(o.type)).length >= 500
  );
  for (const ramp of world.ramps) {
    const a = W.rampPoint(ramp, -100),
      b = W.rampPoint(ramp, 240);
    for (const o of world.obstacles) assert.ok(W.project(o.x, o.z, a, b).distance >= o.radius + 10);
    for (let t = -100; t <= 240; t++) {
      for (const side of [-8, 0, 8]) {
        const { x, z } = W.rampPoint(ramp, t, side);
        assert.ok(world.height(x, z) > 2);
        if (t >= 0 && t <= ramp.length) {
          assert.ok(world.roadAt(x, z, true).edge > 4);
          assert.ok(Math.abs(W.rampOffset(ramp, x, z) - (t * ramp.rise) / ramp.length) < 1e-9);
        }
      }
    }
  }
});

for (const easy of [true, false]) {
  test(`${easy ? 'Easy' : 'Normal'}: all 28 car and ramp pairs launch, fly and land without impact or loss of control`, () => {
    for (const car of CARS) {
      const sim = new Simulation(world);
      sim.restart(car.id, easy);
      for (const [index, ramp] of world.ramps.entries()) {
        assert.equal(sim.lineUp(), ramp);
        let peak = 0;
        for (let frame = 0; frame < 140 && sim.state.jumps === index; frame++) {
          sim.update(0.1, { throttle: 1 });
          const s = sim.state;
          if (s.airborne) peak = Math.max(peak, s.y - world.height(s.x, s.z));
          if (s.ramp)
            assert.ok(Math.abs(s.y - world.height(s.x, s.z) - W.rampOffset(ramp, s.x, s.z)) < 1e-8);
        }
        const s = sim.state;
        assert.equal(s.jumps, index + 1);
        assert.ok(peak > 5 && s.jumpDistance > (easy ? 25 : 30) && s.bestJump >= s.jumpDistance);
        assert.equal(s.collisions, 0);
        assert.equal(s.y, world.height(s.x, s.z));
        assert.equal(sim.drainEvents().filter((e) => e.type === 'landing').length, 1);
      }
      assert.equal(sim.lineUp(), world.ramps[0]);
    }
  });
}

test('flight preserves launch momentum, pauses cleanly and is frame-rate independent', () => {
  const results = [];
  for (const fps of [30, 60, 144]) {
    const sim = new Simulation(world);
    sim.restart('prism');
    sim.lineUp();
    drive(sim, 5.5, { throttle: 1 }, 1 / fps);
    assert.ok(sim.state.airborne);
    const before = { ...sim.state };
    sim.pause(true);
    sim.update(0.1);
    assert.deepEqual(sim.state, { ...before, paused: true });
    sim.pause(false);
    drive(sim, 0.5, { brake: true, steer: 1 }, 1 / fps);
    assert.equal(sim.state.vz, before.vz);
    assert.equal(sim.state.heading, before.heading);
    drive(sim, 3, {}, 1 / fps);
    results.push(sim.state.bestJump);
  }
  assert.ok(results[0] > 90);
  assert.equal(new Set(results).size, 1);
});

test('approaching the back of a ramp stops the car and never launches it', () => {
  const sim = new Simulation(world);
  const r = world.ramps[0];
  sim.moveCar({ ...W.rampPoint(r, r.length + 10), heading: 0 });
  drive(sim, 3, { throttle: 1 });
  assert.equal(sim.state.collisions, 1);
  assert.ok(sim.state.z < r.z - r.length);
  assert.equal(sim.state.jumps, 0);
  assert.equal(sim.state.ramp, null);
});

test('a glancing or low speed contact causes less damage than a direct high speed crash', () => {
  const damage = (speed, x) => {
    const sim = new Simulation(flat(true, [{ type: 'rock', radius: 1, x, z: 8 }]));
    sim.restart('sport');
    Object.assign(sim.state, { speed, vz: speed });
    drive(sim, 1, { throttle: 1 });
    assert.equal(sim.state.collisions, 1);
    return sim.state.damage;
  };
  const hard = damage(50, 0);
  assert.ok(hard > damage(50, 3.6));
  assert.ok(hard > damage(12, 0));
});

test('trees, lamps and stock break once, slow the car, and cease blocking travel', () => {
  for (const type of ['tree', 'lamp', 'crate', 'drum', 'bale']) {
    const obj = { type, radius: 2, x: 0, y: 20, z: 10, scale: 1 };
    const sim = new Simulation(flat(true, [obj]));
    sim.restart('sport');
    Object.assign(sim.state, { speed: 40, vz: 40 });
    drive(sim, 0.2, { throttle: 1 });
    assert.ok(sim.broken.has(obj));
    assert.ok(sim.state.speed < 40 && sim.state.speed > 0);
    assert.ok(sim.state.damage > 0);
    sim.moveCar(sim.world.spawn);
    drive(sim, 2, { throttle: 1 });
    assert.ok(sim.state.z > 10);
    assert.equal(sim.state.collisions, 1);
    assert.equal(sim.quality, 95);
  }
});

test('a wreck freezes once, respawn preserves the session and restart repairs the island', () => {
  const obj = { type: 'crate', radius: 1, x: 0, y: 20, z: 8 };
  const sim = new Simulation(flat(true, [obj]));
  sim.restart('sport');
  const markers = sim.checkpoints.slice();
  sim.visited.add(world.stops[0]);
  Object.assign(sim.state, { speed: 43, vz: 43, damage: 95, jumps: 3, bestJump: 75, collected: 4 });
  drive(sim, 1, { throttle: 1 });
  assert.ok(sim.state.ended);
  assert.equal(sim.state.damage, 100);
  const before = { ...sim.state };
  drive(sim, 1, { throttle: 1 });
  assert.deepEqual(sim.state, before);
  assert.deepEqual(
    sim.drainEvents().map((e) => e.type),
    ['collision', 'wreck']
  );
  sim.respawn();
  const s = sim.state;
  assert.equal(s.damage, 0);
  assert.equal(s.respawns, 1);
  assert.ok(!s.ended && !s.airborne && s.speed === 0 && sim.broken.has(obj));
  assert.deepEqual(sim.checkpoints, markers);
  assert.ok(sim.visited.has(world.stops[0]));
  for (const k of ['jumps', 'bestJump', 'collisions', 'collected', 'elapsed', 'distance'])
    assert.equal(s[k], before[k]);
  sim.restart();
  assert.equal(sim.broken.size, 0);
  assert.equal(sim.visited.size, 0);
  for (const k of ['jumps', 'bestJump', 'damage', 'respawns']) assert.equal(sim.state[k], 0);
});

test('water recovery places the replacement on the nearest dry road and retains damage to the island', () => {
  for (let angle = 0; angle < Math.PI * 2; angle += 0.25) {
    const sim = new Simulation(world);
    sim.moveCar({ x: 1200 * Math.cos(angle), z: 1200 * Math.sin(angle), heading: angle });
    sim.broken.add(world.obstacles.find((o) => o.type === 'lamp'));
    sim.state.damage = 75;
    sim.update(0.1);
    assert.ok(sim.state.ended);
    const road = world.roadAt(sim.state.x, sim.state.z, true);
    sim.respawn();
    const s = sim.state;
    assert.ok(s.onRoad && !s.ended && s.y > 0 && s.damage === 0);
    assert.equal(s.x, road.x);
    assert.equal(s.z, road.z);
    assert.equal(sim.broken.size, 1);
    assert.ok(world.obstacles.every((o) => Math.hypot(s.x - o.x, s.z - o.z) > o.radius + RADIUS));
  }
});

test('returning from a different contact cannot bypass the penalty cooldown', () => {
  const sim = new Simulation(world);
  sim.restart('rover', false);
  const [a, b] = world.obstacles;
  for (let i = 0; i < 120; i++) {
    sim.impact(i % 2 ? a : b, 0, 1, 9, false);
    sim.state.elapsed += 1 / 120;
  }
  assert.equal(sim.state.collisions, 2);
  assert.equal(sim.state.damage, 18);
});

for (const easy of [true, false]) {
  test(`${easy ? 'Easy' : 'Normal'}: accelerating straight from the harbour reaches the first jump with every car`, () => {
    for (const c of CARS) {
      const sim = new Simulation(world);
      sim.restart(c.id, easy);
      for (let i = 0; i < 180 && !sim.state.jumps; i++) sim.update(0.1, { throttle: 1 });
      assert.equal(sim.state.jumps, 1);
      assert.equal(sim.state.collisions, 0);
      assert.ok(sim.state.bestJump > (easy ? 25 : 30));
    }
  });
}
