let PlayerMotion;
beforeAll(async () => {
  ({ PlayerMotion } = await import('../../../multiplayer/emberwake/js/player-motion.mjs'));
});

test.each([30, 60, 144])('steady walking at %i Hz covers even distances between renders', hz => {
  const motion = new PlayerMotion(), player = { yaw: 1, pitch: -0.2 };
  let tick = 0;
  for (let frame = 0; frame < hz * 3; frame++) {
    const now = frame * 1000 / hz;
    while (tick * 100 <= now) {
      motion.receive({ x: 4.7 * tick / 10, y: 12, z: 0 }, tick / 10, tick * 100);
      tick++;
    }
    const previous = player.x;
    motion.sample(player, now);
    if (now > 300) expect(player.x - previous).toBeCloseTo(4.7 / hz, 7);
  }
  expect([player.yaw, player.pitch]).toEqual([1, -0.2]);
});

test('uneven arrivals preserve forward progress and stop at the last confirmed position', () => {
  const motion = new PlayerMotion(), player = {};
  let tick = 0, x = 0;
  for (let now = 0; now <= 2500; now += 10) {
    while (tick <= 20 && now >= tick * 100 + (tick % 2) * 20) {
      motion.receive({ x: tick * 0.5, y: 7, z: 42 }, tick / 10, now);
      tick++;
    }
    motion.sample(player, now);
    if (now > 300 && now < 2000) {
      expect(player.x - x).toBeGreaterThan(0.047);
      expect(player.x - x).toBeLessThan(0.053);
    }
    x = player.x;
  }
  expect(x).toBe(10);
});

test('large relocations, explicit short trips and stale streams start a fresh camera path', () => {
  const motion = new PlayerMotion(), player = {};
  for (const [time, now, x, reset] of [[0,0,1,false], [.1,100,800,false], [.2,200,802,true], [.3,1500,803,false]]) {
    motion.receive({x,y:6,z:2}, time, now, reset);
    motion.sample(player, now);
    expect(player).toEqual({x,y:6,z:2});
  }
});

// Drive the real 20 Hz collider, send every other pose, and compare the
// replayed path used by interactions to the height seen through the camera.
function runSlope(block, hz) {
  const { Game } = require('../../../multiplayer/emberwake/js/game');
  const { ids } = require('../../../multiplayer/emberwake/js/data');
  const game = new Game(), motion = new PlayerMotion(), replay = {};
  const p = game.state.player;
  Object.assign(p, { x: 100.5, y: 60.01, z: 0.5, yaw: 0 });
  game.paused = false;
  game.grounded = true;
  const sprint = block === 'ridge';
  for (let z = 0; z < 17; z++) {
    game.world.set(100, 59, z, ids.sand);
    if (sprint) {
      // Repeatedly clip the edge of raised ground, then drop back down.
      if (z % 4 === 2) game.world.set(100, 60, z, ids.sand);
    } else if (z >= 2) game.world.set(100, 58 + z, z, ids[block]);
  }

  let tick = 0, raw = p.y, eye = p.y, peakSpeed = 0, rawDrop = 0, eyeDrop = 0;
  for (let frame = 0; frame < 2 * hz; frame++) {
    const now = frame * 1000 / hz;
    while (tick * 50 <= now) {
      if (tick) game.step({ back: true, sprint }, 0.05);
      if (tick % 2 === 0) motion.receive(p, tick / 20, tick * 50);
      tick++;
    }
    const offset = motion.sample(replay, now);
    const height = replay.y + offset;
    peakSpeed = Math.max(peakSpeed, Math.abs(height - eye) * hz);
    rawDrop += Math.max(0, raw - replay.y);
    eyeDrop += Math.max(0, eye - height);
    raw = replay.y;
    eye = height;
  }
  return { peakSpeed, rawDrop, eyeDrop, eye };
}

test.each([30, 60, 144])('camera softens full blocks, stair treads and ridge crossings at %i Hz', hz => {
  const climb = runSlope('sand', hz);
  expect(climb.eye).toBeGreaterThan(66);
  expect(climb.peakSpeed).toBeLessThan(7);
  for (const block of ['stair', 'ridge']) {
    const { peakSpeed, rawDrop, eyeDrop } = runSlope(block, hz);
    expect(rawDrop).toBeGreaterThan(1.5);
    expect(eyeDrop).toBeLessThan(rawDrop * (block === 'stair' ? 0.2 : 0.7));
    expect(peakSpeed).toBeLessThan(6);
  }
});

test('step easing leaves the interaction pose intact, settles at rest and clears on travel', () => {
  const motion = new PlayerMotion(), player = {};
  motion.receive({ x: 0, y: 10, z: 0 }, 0, 0);
  motion.receive({ x: 0.5, y: 11, z: 0 }, 0.1, 100);
  expect(motion.sample(player, 175)).toBeLessThan(0);
  expect(player).toEqual({ x: 0.25, y: 10.5, z: 0 });
  for (let now = 185; now <= 925; now += 10) motion.sample(player, now);
  expect(motion.sample(player, 935)).toBeCloseTo(0, 3);
  expect(player.y).toBe(11);

  motion.receive({ x: 1, y: 11, z: 0 }, 1, 1000);
  motion.receive({ x: 1.5, y: 12, z: 0 }, 1.1, 1100);
  expect(motion.sample(player, 1175)).toBeLessThan(0);
  motion.receive({ x: 2, y: 10, z: 0 }, 1.2, 1200, true);
  expect(motion.sample(player, 1200)).toBe(0);
  expect(player.y).toBe(10);
});

test('a running jump and a fall on their own keep the original camera path', () => {
  const motion = new PlayerMotion(), player = {};
  for (const [tick, y] of [10, 10.6, 11, 11.2, 11.2, 11, 10.6, 10, 9.2, 8.2].entries()) {
    motion.receive({ x: tick * 0.7, y, z: 0 }, tick / 10, tick * 100);
    for (let frame = 0; frame < 6; frame++) {
      expect(motion.sample(player, tick * 100 + frame * 1000 / 60)).toBe(0);
    }
  }
});
