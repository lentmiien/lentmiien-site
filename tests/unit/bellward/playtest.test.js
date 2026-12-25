const { World } = require('../../../services/bellward/world');
const { roster, raise } = require('../../../services/bellward/playtest');
const { levels } = require('../../../services/bellward/catalog');
const idle = { x: 0, z: 0, action: '' };
const start = 10000;

test('reads expire without another game tick and old links cannot affect a new visit or world', () => {
  const world = new World();
  expect(roster(world, start).players).toEqual([]);
  world.play('a', idle, start);
  const [player] = roster(world, start + 7999).players;
  const change = { visit: player.visit, job: player.job, from: 1, to: 6 };
  expect(roster(world, start + 8000).players).toEqual([]);
  expect(raise(world, change, start + 8000)).toBe(404);
  world.play('a', idle, start + 9000);
  const other = new World();
  other.play('b', idle, start + 9000);
  for (const live of [world, other]) {
    expect(raise(live, change, start + 9000)).toBe(404);
    expect(roster(live, start + 9000).players[0]).toMatchObject({ id: player.id, level: 1, xp: 0 });
  }
});

test('a promotion grants the exact job threshold with normal passive effects and no free refill or quest changes', () => {
  const world = new World();
  for (const owner of ['a', 'b']) world.play(owner, idle, start);
  const [a, b] = world.party;
  Object.assign(a, { alias: 'Wren', hp: 38, mp: 10, stage: 1, hares: 1 });
  a.xp.Cantor = 100;
  a.xp.Bulwark = 175;
  const { visit } = roster(world, start).players[0];
  const change = { visit, job: 'Bulwark', from: 1, to: 5 };
  a.job = 'Cantor';
  expect(raise(world, change, start)).toBe(409);
  a.job = 'Bulwark';
  expect(raise(world, change, start)).toBe(200);
  expect(a).toMatchObject({
    xp: { Bulwark: levels[4], Cantor: 100 },
    stage: 1,
    hares: 1,
    marks: 0,
    alias: 'Wren',
    hp: 82,
    mp: 26
  });
  expect(b.xp.Bulwark).toBe(0);
  expect(world.play('a', idle, start + 125).state.me).toMatchObject({
    level: 5,
    maxMp: 46,
    maxHp: 122,
    cooldowns: { shelter: 0, bellRush: 0 }
  });
  expect(raise(world, { ...change, to: 7 }, start + 125)).toBe(409);
  expect(raise(world, { ...change, from: 5, to: 3 }, start + 125)).toBe(400);
});

test('a full company stays playable while the desk raises one job and never claims a seat', () => {
  const world = new World();
  for (let i = 1; i <= 8; i++) world.play('owner' + i, idle, start);
  const players = roster(world, start).players;
  expect(players).toHaveLength(8);
  expect(new Set(players.map((p) => p.visit)).size).toBe(8);
  const last = players.at(-1);
  expect(raise(world, { visit: last.visit, job: last.job, from: last.level, to: 7 }, start + 125)).toBe(200);
  expect(world.play('ninth', idle, start + 250).status).toBe(409);
  const { party, me } = world.play('owner1', idle, start + 375).state;
  expect(me.level).toBe(1);
  expect(party.map((member) => member.level)).toEqual([1, 1, 1, 1, 1, 1, 1, 7]);
  expect(party.at(-1)).toMatchObject({ id: 8, hp: 138, maxHp: 138, mp: 54, maxMp: 54 });
  expect(world.characters.size).toBe(8);
  // Only owner1 sent another game command before the original visits expired.
  expect(roster(world, start + 8000).players.map((p) => p.id)).toEqual([1]);
});
