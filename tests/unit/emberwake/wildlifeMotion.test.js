let WildlifeMotion;
beforeAll(async () => {
  ({ WildlifeMotion } = await import('../../../multiplayer/emberwake/js/wildlife-motion.mjs'));
});

function coast(waterAt) {
  const world = {
    chunks: new Map([['near', true]]),
    chunkKey: () => 'near',
    inBounds: () => true,
    waterAt,
    mapColumn: () => ({ h: 13 }),
    solid: () => false,
    revision: 0
  };
  let seed = 9;
  const motion = new WildlifeMotion(world, 12, () => (seed = seed * 16807 % 2147483647) / 2147483647);
  const player = Object.freeze({ x: 0, y: 13, z: 0, yaw: 0 });
  const active = () => motion.slots.filter(a => a.active);
  function run(frames, visible = () => true) {
    for (let i = 0; i < frames; i++) motion.update(0.05, player, visible);
  }
  return { world, motion, player, active, run };
}

test('a fixed pool moves across a coastline without fish on land or insects over water', () => {
  const { motion, active, run } = coast(x => x < 0);
  const seen = new Set();
  let moved = false;
  for (let n = 0; n < 300; n++) {
    const before = active().map(a => ({ a, x: a.x }));
    run(1);
    for (const a of active()) {
      seen.add(a.kind);
      if (a.kind === 'fish' && (a.x >= 0 || a.y >= 11.9)) throw Error('Fish outside water');
      if (a.kind === 'butterfly' && (a.x < 0 || a.y < 14)) throw Error('Butterfly outside dry ground');
    }
    moved ||= before.some(({ a, x }) => a.active && a.x !== x);
  }
  expect(seen).toEqual(new Set(['gull', 'fish', 'butterfly']));
  expect(moved).toBe(true);
  expect(motion.slots).toHaveLength(6);
});

test('approaching the camera fades the same moving fish out and back in', () => {
  const { motion, player, active, run } = coast(() => true);
  run(50);
  const fish = active().find(a => a.kind === 'fish');
  const { size, age, x, z } = fish;
  function approach(distance) {
    motion.update(0, player, () => true, { x: fish.x + distance, y: fish.y, z: fish.z });
    return fish.opacity;
  }
  expect(approach(3)).toBe(1);
  expect(approach(1.875)).toBeCloseTo(0.5);
  for (let i = 0; i < 40; i++) {
    motion.update(0.05, player, () => false, { x: fish.x, y: fish.y, z: fish.z });
    expect(fish.opacity).toBe(0);
    expect(fish.active).toBe(true);
  }
  expect(fish.age).toBeCloseTo(age + 2);
  expect([fish.x, fish.z]).not.toEqual([x, z]);
  expect(approach(1.875)).toBeCloseTo(0.5);
  expect(approach(3)).toBe(1);
  expect(fish.size).toBe(size);
});

test('animals retire out of sight, respawn elsewhere and clear immediately on travel', () => {
  const { motion, active, run, player } = coast(() => true);
  run(30);
  const fish = active().find(a => a.kind === 'fish');
  const start = fish.x;
  run(31, () => false);
  expect(fish.active).toBe(false);
  run(30);
  expect(fish.active).toBe(true);
  expect(fish.x).not.toBe(start);
  motion.update(0.05, { ...player, x: 500 }, () => true);
  expect(active().every(a => Math.abs(a.x - 500) < 34)).toBe(true);
});

test('terrain edits invalidate the habitat and unloaded chunks are never generated', () => {
  const { world, active, run } = coast(() => true);
  run(40);
  expect(active().some(a => a.kind === 'fish')).toBe(true);
  world.waterAt = () => false;
  world.revision++;
  run(1);
  expect(active().some(a => a.kind === 'fish')).toBe(false);
  run(40);
  expect(active().some(a => a.kind === 'butterfly')).toBe(true);
  world.solid = () => true;
  run(1);
  expect(active()).toHaveLength(0);
  world.chunks.clear();
  world.solid = jest.fn();
  world.mapColumn = jest.fn();
  run(50);
  expect(world.solid).not.toHaveBeenCalled();
  expect(world.mapColumn).not.toHaveBeenCalled();
});
