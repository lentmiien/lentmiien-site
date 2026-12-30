/* Deterministic engine checks for settlement previews, conquest and production. */
const assert = require('node:assert/strict');
global.window = {};
for (const name of ['data', 'mapgen', 'game', 'ai']) require('../js/' + name);
const { Civ } = window;
function setup() {
  const S = Civ.newGame({ size: 24, aiCount: 1, seed: 777 });
  for (const t of S.tiles) Object.assign(t, { terrain: 'grassland', resource: null });
  return S.civs;
}

{
  const [p] = setup();
  const [u, warrior] = p.units;
  assert.equal(Civ.foundCity(u), false);
  assert.equal(Civ.foundCity(warrior), false);
  Object.assign(u, { x: 0, y: 0 });
  assert.deepEqual(Civ.citySite(0, 0), { f: 9, p: 5, g: 0, resources: [] });
  Object.assign(Civ.tileAt(0, 1), { terrain: 'ocean', resource: 'fish' });
  Civ.tileAt(0, 0).resource = 'gold';
  Civ.tileAt(1, 1).resource = 'sheep';
  Civ.tileAt(1, 0).resource = 'sheep';
  Civ.tileAt(2, 0).resource = 'wheat';
  p.techs.writing = true;
  Civ.claimWonder('pyramid', p);
  const site = Civ.citySite(0, 0);
  assert.deepEqual(site.resources.map(r => r.name), ['Gold', 'Sheep', 'Fish', 'Sheep']);
  assert.equal(Civ.foundCity(u), true);
  assert.equal(Civ.unitById(u.id), null);
  assert.deepEqual(Civ.cityYields(p.cities[1]), { f: 13, p: 8, g: 2, s: 2 });
}

{
  const [p, other] = setup();
  const city = other.cities[0];
  const [settler, attacker] = p.units;
  for (const u of p.units) Object.assign(u, { x: city.x - 1, y: city.y });
  other.units.length = 0;
  const key = city.x + ',' + city.y;
  assert(!Civ.reachable(settler).has(key));
  assert(!Civ.moveUnit(settler, city.x, city.y));
  assert(Civ.reachable(attacker).has(key));
  assert(Civ.moveUnit(attacker, city.x, city.y));
  assert.equal(city.civ, p);
  assert.equal(Civ.state.winner, 'victory');
}

{
  const [p, other] = setup();
  const city = other.cities[0];
  const attacker = p.units[1];
  Object.assign(attacker, { x: city.x - 1, y: city.y, type: 'rocket' });
  city.buildings.castle = true;
  const defender = other.units[1];
  Civ.doCombat(attacker, defender);
  assert.equal(defender.hp, 27);
  Civ.doCombat(attacker, defender);
  assert.equal(city.civ, other, 'remaining garrison prevents capture');
}

{
  const [p, other] = setup();
  const c = p.cities[0];
  const water = Civ.tileAt(c.x + 1, c.y);
  assert.equal(Civ.launchTile(c), null);
  water.terrain = 'ocean';
  c.queue = 'unit:ship';
  c.progress = 40;
  const enemy = other.units[0];
  Object.assign(enemy, { x: c.x + 1, y: c.y });
  Civ.processCiv(p);
  assert.equal(c.queue, 'unit:ship');
  assert.equal(c.progress, 40, 'blocked harbor preserves investment');
  other.units.shift();
  Civ.processCiv(p);
  const ship = p.units.at(-1);
  assert.equal(ship.type, 'ship');
  assert.equal(Civ.tileAt(ship.x, ship.y), water);
  assert(Civ.board(p.units[0], ship));
  Civ.disbandUnit(ship);
  assert.equal(p.units.length, 2, 'disbanding a transport removes its passenger');
  c.buildings.hospital = true;
  p.units[0].hp = p.units[1].hp = 30;
  p.units[1].x--;
  Civ.endTurn();
  assert.deepEqual(p.units.map(u => u.hp), [60, 40]);
}
console.log('Settlement, combat, production and healing passed');
