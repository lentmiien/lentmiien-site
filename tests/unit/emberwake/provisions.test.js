const D = require('../../../multiplayer/emberwake/js/data');
const { Game } = require('../../../multiplayer/emberwake/js/game');
const { Simulation } = require('../../../services/emberwake/simulation');
const State = require('../../../services/emberwake/state');
const { validAction } = require('../../../services/emberwake/protocol');

test('water depth and realm weight the catch while silverfin stays available on every chart', () => {
  const { catchFish } = D.provisions;
  for (const [realm, specialty] of Object.entries({ reach: 'saltglassPerch', light: 'dawnKoi', dark: 'veilEel', glass: 'brineChar', loom: 'ribbonRay' })) {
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
