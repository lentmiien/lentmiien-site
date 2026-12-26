const fs = require('node:fs');
const path = require('node:path');
const D = require('../../../multiplayer/emberwake/js/data');
const R = require('../../../multiplayer/emberwake/js/realm-content');
const G = require('../../../multiplayer/emberwake/js/game');
const { shapes } = require('../../../multiplayer/emberwake/js/mesher');
const pack = require('../../../multiplayer/emberwake/js/afterglow-catalog');
const { legendArt } = require('../../../multiplayer/emberwake/scripts/legend-art.cjs');
const State = require('../../../services/emberwake/state');
const { highwater } = require('./lateVoyage');

test.each([
  ['Afterglow', pack], ['Understory', require('../../../multiplayer/emberwake/js/understory-catalog')]
])('%s appends permanent tiles past the reserved bank and all recipes require the right station', (_, catalog) => {
  expect(D.ids.ochreTurf).toBe(D.eventCatalog.nextBlock);
  expect(D.ids.skimmerMobile).toBe(529);
  for (const [id] of catalog.blocks) {
    const item = D.items[id];
    expect(State.carry(id)).toBe(true);
    if (!item.shape) continue;
    for (const [x, y, z, X, Y, Z, tile] of shapes[item.shape]) {
      expect(x >= 0 && x < X && X <= 1 && y >= 0 && y < Y && Y <= 1 && z >= 0 && z < Z && Z <= 1).toBe(true);
      expect(D.ids[tile || id]).toBeGreaterThan(0);
    }
  }
  const g = new G.Game();
  Object.assign(g.state.player, { x: 50, y: 70, z: 50 });
  for (const [id, count, cost, station] of catalog.recipes) {
    g.state.inventory = { ...cost };
    g.state.placed = {};
    g.nearbyStations = null;
    expect(g.craft(id)).toBe(false);
    expect(g.state.inventory).toEqual(cost);
    for (const key of Object.keys(cost)) expect(D.items[key]).toBeDefined();
    g.state.placed['50,70,49'] = D.ids[station];
    g.nearbyStations = null;
    expect(g.craft(id)).toBe(true);
    expect(g.state.inventory).toEqual({ [id]: count });
  }
});

test('only an owned Solstice pick can mine all hard strata, built from materials on the previous charts', () => {
  const g = new G.Game();
  const earned = { rubySteel: 2, polarSilver: 2, silverFir: 2, charLog: 2 };
  Object.assign(g.state.player, { x: 20.5, y: 70, z: 22.5, yaw: 0, pitch: -.5 });
  g.state.placed['20,70,23'] = D.ids.forge;
  g.state.inventory = { ...earned };
  expect(g.craft('solsticePick')).toBe(true);
  expect(g.state.inventory).toEqual({ solsticePick: 1 });
  const rock = ['dawnChalk', 'windstone', 'brassOre', 'inkSand', 'inkSlate', 'inkOre',
    'peatStone', 'sporeOre', 'kilnRock', 'lacquerOre'];
  for (const id of rock) {
    const item = D.items[id];
    expect(item.tier).toBe(D.items.ironPick.tool + 1);
    expect(item.hardness).toBeGreaterThan(D.items.magmaOre.hardness);
    expect(g.world.set(20, 70, 20, item.block)).toBe(true);
    g.state.inventory = { ironPick: 1 };
    for (const pick of ['ironPick', 'solsticePick']) {
      g.state.hotbar[0] = pick;
      expect(g.mine(10)).toBe(false);
      expect(g.message).toContain(D.items.solsticePick.name);
    }
    expect(g.world.get(20, 70, 20)).toBe(item.block);
    g.give({ solsticePick: 1 });
    expect(g.mine(.5)).toBe(false);
    expect(g.mine(.5)).toBe(true);
    expect(g.world.get(20, 70, 20)).toBe(0);
    expect(g.state.inventory[item.drop || id]).toBe(1);
  }
});

test('the seven gallery pieces have distinct shipped illustrations and stats, with only a plinth grant', () => {
  const items = D.afterglowLegends.map(id => D.items[id]);
  expect(items).toHaveLength(7);
  expect(items.filter(item => item.weapon)).toHaveLength(1);
  expect(items.filter(item => item.armor)).toHaveLength(1);
  expect(new Set(items.filter(item => item.accessory).map(item => item.effect)).size).toBe(5);
  const art = new Set();
  for (const item of items) {
    const id = item.key;
    expect(item.lore).toBeTruthy();
    expect(State.carry(id)).toBe(true);
    expect(G.offerings[id]).toEqual({ flag: id, cost: { capDew: 1, boneDew: 1 } });
    expect(D.recipes.some(r => r.out === id)).toBe(false);
    expect(R.boundRelics).toContain(id);
    const svg = fs.readFileSync(path.join(__dirname, '../../../multiplayer/emberwake/assets/icons', id + '.svg'), 'utf8');
    expect(svg).toContain('width="512" height="512"');
    expect(svg).toContain(legendArt(id));
    art.add(legendArt(id));
  }
  expect(art.size).toBe(7);
});

test.each([
  ['spire', 26, 158, 'giltSailfin', 'sailfinPie'],
  ['ink', 12, 87, 'inkPuffer', 'inkChowder']
])('%s has a natural fishing bank, a contest species and a checkpoint-safe meal', (realm, x, z, fish, meal) => {
  const g = highwater();
  const { sea, state: s } = g;
  // Stage progression up to the arrival so the catch can pass the owner's chart checks.
  const { origin } = R.afterglow[realm];
  const { world, shared } = sea.realms[origin];
  shared.expedition.creatures[world.regions.at(-1).id + ':0'] = { health: 0, recoveryAt: sea.now() + 86400000 };
  shared.expedition.guardianDefeated = true;
  s.quest.frontierOpen.push(origin, realm);
  s.quest.wards.push(origin);
  for (const source of [R.solstice[origin].origin, origin]) s.quest.finds.push(...R.caches[source].map(c => c.id));
  sea.enterRealm(g, realm);
  Object.assign(s.player, { x: x + .5, y: g.world.top(x, z) + .01, z: z + .5, yaw: 0, pitch: 0 });
  s.inventory.rod = 1;
  s.hotbar[0] = 'rod';
  expect(g.interact()).toBe(true);
  expect(g.fishAt.depth).toBeGreaterThan(0);
  const random = jest.spyOn(Math, 'random').mockReturnValue(.999999);
  try {
    for (let i = 0; i < 122; ++i) g.step({}, .05);
  } finally {
    random.mockRestore();
  }
  expect(s.inventory[fish]).toBe(1);
  const [min, max] = D.provisions.lengths[fish];
  expect(s.homestead.catches[fish]).toBe(max);
  expect(sea.derby.current().today[fish].mm).toBe(max);
  s.player.health = 20;
  g.give({ [meal]: 1 });
  expect(g.eat(meal)).toBe(true);
  const save = State.decode(sea.checkpoint());
  expect(save.crew[0].data.player.health).toBe(20 + D.items[meal].healing);
  save.crew[0].data.homestead.catches[fish] = min - 1;
  expect(() => State.validate(save)).toThrow('Invalid Emberwake checkpoint');
});
