const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const { Game } = require('../../../multiplayer/emberwake/js/game');
const { Simulation } = require('../../../services/emberwake/simulation');
const State = require('../../../services/emberwake/state');
const { validAction } = require('../../../services/emberwake/protocol');

test('water depth and realm weight the catch while silverfin stays available on every chart', () => {
  const { catchFish } = D.provisions;
  for (const [realm, specialty] of Object.entries({
    reach: 'saltglassPerch', light: 'dawnKoi', dark: 'veilEel', glass: 'brineChar', loom: 'ribbonRay',
    bloom: 'petalFin', deep: 'reefSkate', ash: 'coalBream', frost: 'glassSmelt',
    spire: 'giltSailfin', ink: 'inkPuffer'
  })) {
    expect(catchFish(realm, 3, .1)).toBe('fish');
    expect(catchFish(realm, 3, .5)).toBe('lagoonDarter');
    expect(catchFish(realm, 8, .5)).toBe('bluewaterBonito');
    expect(catchFish(realm, 8, .95)).toBe(specialty);
    expect(D.items[specialty].food).toBeGreaterThan(0);
  }
  expect(catchFish('home', 3, .95)).toBe('lagoonDarter');
  expect(catchFish('home', 8, .95)).toBe('bluewaterBonito');
});

test('a finished cast awards the rolled species and fourth-catch pearl atomically', () => {
  const game = new Game();
  const s = game.state;
  Object.assign(s.player, { x: 650, z: 100, y: D.C.sea + .01 });
  s.inventory = { rod: 1 };
  s.hotbar[0] = 'rod';
  s.stats.fish = 3;
  game.paused = false;
  const roll = jest.spyOn(Math, 'random').mockReturnValue(.95);
  try {
    expect(game.interact()).toBe(true);
    expect(game.fishing).toBe(6);
    expect(game.fishAt.depth).toBeGreaterThanOrEqual(6);
    for (let i = 0; i < 122; i++) game.step({}, .05);
    expect(s.inventory).toEqual({ rod: 1, bluewaterBonito: 1, pearl: 1 });
    expect(s.stats.fish).toBe(4);

    s.stats.fish = 7;
    s.inventory = { rod: 1, log: 12000, stone: 11998 };
    expect(game.interact()).toBe(true);
    game.fishing = .05;
    game.step({}, .05);
    expect(s.inventory).toEqual({ rod: 1, log: 12000, stone: 11998 });
    expect(s.stats.fish).toBe(7);
  } finally {
    roll.mockRestore();
  }
});

test.each(D.provisions.wildSeeds)('%s can be gathered, planted, saved, watered and harvested for more seed', seed => {
  const sea = new Simulation(State.initial(74621));
  const g = sea.connect('a'.repeat(24));
  const s = g.state;
  const type = D.items[seed].crop;
  const crop = D.provisions.crops[type];
  const x = Array.from({ length: 100 }, (_, n) => 100 + n).find(n => g.wildSeedAt(n, 0) === seed);
  const k = x + ',60,0';
  const hit = { x, y: 60, z: 0, id: D.ids.berryBush };
  g.target = () => hit;
  expect(g.interact()).toBe(true);
  expect(s.inventory[seed]).toBe(1);
  expect(s.inventory.seed).toBe(1);
  s.hotbar[0] = seed;
  s.placed[k] = hit.id = D.ids.farmland;
  sea.world.set(x, 60, 0, hit.id);
  expect(g.interact()).toBe(true);
  expect(s.inventory[seed]).toBeUndefined();
  expect(s.inventory.seed).toBe(1);
  expect(s.crops[k]).toEqual({ type, ready: crop.seconds, watered: false });
  expect(State.decode(sea.checkpoint()).crops[k]).toEqual(s.crops[k]);

  s.inventory.wateringCan = 1;
  s.hotbar[0] = 'wateringCan';
  expect(g.interact()).toBe(true);
  expect(s.crops[k]).toEqual({ type, ready: crop.seconds - 40, watered: true });
  s.time = crop.seconds;
  const before = { ...s.inventory };
  s.inventory = { log: 12000, stone: 12000 };
  expect(g.interact()).toBe(false);
  expect(s.crops[k].type).toBe(type);
  s.inventory = before;
  expect(g.interact()).toBe(true);
  expect(s.inventory[type]).toBe(3);
  expect(s.inventory[seed]).toBe(2);
  expect(s.crops[k]).toBeUndefined();
});

test.each([['emberLeaf', 'pepperSeed'], ['frostNeedles', 'mintSeed']])(
  'natural %s can yield %s, re-placing the block cannot multiply seed', (leaf, seed) => {
    const g = new Game();
    const x = Array.from({ length: 20 }, (_, n) => 100 + n).find(n => W.hash(n, 0, g.world.seed + 60) % 3 === 0);
    g.target = () => ({ x, y: 60, z: 0, id: D.ids[leaf] });
    g.world.set(x, 60, 0, D.ids[leaf]);
    expect(g.mine(1)).toBe(true);
    expect(g.state.inventory[leaf]).toBe(1);
    expect(g.state.inventory[seed]).toBe(1);
    g.world.set(x, 60, 0, D.ids[leaf]);
    g.state.placed[x + ',60,0'] = D.ids[leaf];
    expect(g.mine(1)).toBe(true);
    expect(g.state.inventory[seed]).toBe(1);
  }
);

test('saved crops reject forged types, timelines and harvest contents', () => {
  const sea = new Simulation(State.initial(74621));
  const bed = '101,60,0';
  sea.world.set(101, 60, 0, D.ids.farmland);
  sea.shared.placed[bed] = D.ids.farmland;
  sea.shared.crops[bed] = { type: 'tideMint', ready: 75, watered: false };
  const save = State.decode(sea.checkpoint());
  for (const patch of [{ type: 'constructor' }, { type: ['tideMint'] }, { ready: 100 }, { amount: 4000 }]) {
    const crop = { ...save.crops[bed], ...patch };
    expect(() => State.validate({ ...save, crops: { [bed]: crop } })).toThrow();
  }
});

test('ripe produce stays within one quarter bed and is absent on sprouts', () => {
  for (const [type, crop] of Object.entries(D.provisions.crops)) {
    const ripe = D.provisions.plantParts(type, true);
    expect(D.provisions.plantParts(type, false).some(part => part[6] === crop.color)).toBe(false);
    expect(ripe.some(part => part[6] === crop.color)).toBe(true);
    for (const [x, y, z, width, height, depth] of ripe) {
      expect(Math.abs(x) + width / 2).toBeLessThanOrEqual(.25);
      expect(Math.abs(z) + depth / 2).toBeLessThanOrEqual(.25);
      expect(y - height / 2).toBeGreaterThanOrEqual(0);
    }
  }
});

test('only the pennant owner can gather the ripe peppers and the bed pays once', () => {
  const sea = new Simulation(State.initial(74621));
  const owner = sea.connect('a'.repeat(24)), visitor = sea.connect('b'.repeat(24));
  owner.state.base = '100,60,0';
  const bed = '101,60,0';
  sea.world.set(101, 60, 0, D.ids.farmland);
  owner.state.placed[bed] = D.ids.farmland;
  owner.state.crops[bed] = { type: 'sparkPepper', ready: 0, watered: true };
  for (const g of [owner, visitor]) {
    Object.assign(g.state.player, { x: 101.5, y: 60.01, z: 2.5, yaw: 0, pitch: -.6 });
    expect(g.target().id).toBe(D.ids.farmland);
  }
  expect(validAction({ op: 'use', crop: 'sparkPepper', ready: 0 })).toBe(false);
  expect(sea.action(visitor, { op: 'use' }).ok).toBe(false);
  expect(visitor.state.inventory.sparkPepper).toBeUndefined();
  expect(sea.action(owner, { op: 'use' }).ok).toBe(true);
  expect(owner.state.inventory.sparkPepper).toBe(3);
  expect(sea.action(owner, { op: 'use' }).ok).toBe(false);
  expect(owner.state.inventory.sparkPepper).toBe(3);
  expect(visitor.state.crops[bed]).toBeUndefined();
});

test.each(D.provisions.recipes)('%s needs its station and produces edible servings', (meal, count, cost, station) => {
  const game = new Game();
  const { player } = game.state;
  const k = [player.x, player.y, player.z].map(Math.floor).join(',');
  for (const ingredient of Object.keys(cost)) expect(D.items[ingredient]).toBeDefined();
  game.state.inventory = { ...cost };
  expect(game.craft(meal)).toBe(false);
  expect(game.state.inventory).toEqual(cost);
  game.state.placed[k] = D.ids[station];
  game.nearbyStations = null;
  expect(game.craft(meal)).toBe(true);
  expect(game.state.inventory).toEqual({ [meal]: count });
  player.food = 0;
  expect(game.eat(meal)).toBe(true);
  expect(player.food).toBe(D.items[meal].food);
  expect(game.state.buff).toBe(D.items[meal].buff || 0);
  expect(game.state.buff).toBeLessThanOrEqual(320);
});

test('Cedar chest All transfers respect current stock, stack, pack and chest capacity', () => {
  const g = new Game();
  const s = g.state;
  const k = '200,60,4';
  const stock = 'chest:' + k;
  Object.assign(s.player, { x: 200, y: 61, z: 4 });
  s.placed[k] = D.ids.chest;
  s.inventory = { log: 8000, stone: 11999 };
  s.harvests[stock] = { stone: 400 };
  for (const amount of [1, 10, 100, 1000, 'all']) {
    expect(validAction({ op: 'transfer', item: 'log', count: amount, deposit: true })).toBe(true);
    expect(g.transfer(k, 'log', amount, true)).toBe(true);
  }
  expect(s.harvests[stock]).toEqual({ log: 3600, stone: 400 });
  expect(s.inventory.log).toBe(4400);
  expect(g.transfer(k, 'log', 'all', true)).toBe(false);
  expect(g.transfer(k, 'stone', 'all', false)).toBe(true);
  expect(s.inventory.stone).toBe(12000);
  expect(s.harvests[stock].stone).toBe(399);
  s.inventory.fiber = 7598;
  expect(g.transfer(k, 'log', 'all', false)).toBe(true);
  expect(s.inventory.log).toBe(4402);
  expect(s.harvests[stock].log).toBe(3598);
  expect(g.transfer(k, 'log', 'all', false)).toBe(false);
  for (const amount of ['1000', 'ALL', null, 0, -1, 12001])
    expect(validAction({ op: 'transfer', item: 'log', count: amount, deposit: false })).toBe(false);
});
