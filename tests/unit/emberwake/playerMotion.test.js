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
