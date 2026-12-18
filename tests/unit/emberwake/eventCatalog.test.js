const D = require('../../../multiplayer/emberwake/js/data');
const { Game, transferLimit } = require('../../../multiplayer/emberwake/js/game');
const { shapes } = require('../../../multiplayer/emberwake/js/mesher');

test('keepsakes have permanent IDs and only defined slots in the next 200 are usable', () => {
  expect(D.ids).toMatchObject({ cometHearth: 300, starcake: 301, hollyLantern: 302, winterCharm: 303, snowGlobe: 304 });
  expect(D.eventCatalog).toMatchObject({ firstTemporary: 305, temporaryCount: 200, nextBlock: 505 });
  const tokens = D.events.winter26.quests.flatMap(q => q.finds.map(f => f.item));
  expect(new Set(tokens).size).toBe(6);
  expect(D.blocks.slice(305, 505).filter(Boolean).map(b => b.key)).toEqual(tokens);
  const g = new Game();
  for (const key of tokens) {
    const item = D.items[key];
    expect(item).toMatchObject({ temporary: true, inventoryOnly: true });
    g.state.inventory[key] = 1;
    g.state.hotbar[g.state.selected] = key;
    expect(g.place()).toBe(false);
    expect(g.state.inventory[key]).toBe(1);
    expect(transferLimit(g.state.inventory, {}, key, true)).toBe(0);
    expect(g.world.set(20, 70, 20, item.block)).toBe(false);
  }
  for (const id of [301, 303, 311, 504]) expect(g.world.set(20, 70, 20, id)).toBe(false);
});

test('starcake heals up to the health cap, ordinary food still heals 15', () => {
  const g = new Game();
  const { player, inventory } = g.state;
  Object.assign(inventory, { starcake: 2, berry: 1 });
  Object.assign(player, { health: 10, food: 5 });
  expect(g.eat('starcake')).toBe(true);
  expect(player).toMatchObject({ health: 70, food: 90 });
  expect(g.state.buff).toBe(300);
  expect(g.eat('berry')).toBe(true);
  expect(player.health).toBe(85);
  expect(g.eat('starcake')).toBe(true);
  expect(player.health).toBe(100);
  expect(g.eat('starcake')).toBe(false);
});

test('only the equipped Wintertide charm speeds swimming and conserves food', () => {
  const g = new Game();
  const { player } = g.state;
  g.paused = false;
  g.state.inventory.winterCharm = 1;
  function swim() {
    Object.assign(player, { x: 100, y: D.C.sea - 1, z: 0, yaw: 0, food: 100 });
    g.step({ forward: true }, .05);
    return { distance: -player.z, food: 100 - player.food };
  }
  const plain = swim();
  expect(plain.distance).toBeCloseTo(.05 * 4.2, 6);
  expect(g.equipAccessory(1, 'winterCharm')).toBe(true);
  const equipped = swim();
  expect(equipped.distance).toBeCloseTo(1.25 * plain.distance, 6);
  expect(equipped.food).toBeCloseTo(.5 * plain.food, 8);
  expect(g.equipAccessory(1, null)).toBe(true);
  expect(swim()).toEqual(plain);
});

test.each(['hollyLantern', 'snowGlobe'])('%s is a placeable, reclaimable furnishing with permanent material tiles', key => {
  const item = D.items[key];
  for (const [x, y, z, X, Y, Z, tile] of shapes[item.shape]) {
    expect(x >= 0 && x < X && X <= 1 && y >= 0 && y < Y && Y <= 1 && z >= 0 && z < Z && Z <= 1).toBe(true);
    expect(D.ids[tile || key]).toBeLessThan(D.eventCatalog.firstTemporary);
  }
  const g = new Game();
  Object.assign(g.state.player, { x: 20.5, y: 70, z: 22.5, yaw: 0, pitch: -.5 });
  g.world.set(20, 70, 19, D.ids.stone);
  g.state.inventory[key] = 1;
  g.state.hotbar[g.state.selected] = key;
  expect(g.place()).toBe(true);
  expect(g.state.placed['20,70,20']).toBe(item.block);
  expect(g.mine(1)).toBe(true);
  expect(g.state.inventory[key]).toBe(1);
});
