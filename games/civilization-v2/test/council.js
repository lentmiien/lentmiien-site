// Deterministic checks of the real turn engine and council, without a DOM.
const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = {};
for (const name of ['data', 'mapgen', 'council', 'game', 'ai']) require('../js/' + name);
const { Civ } = window;
const { council } = Civ;

function start(approach = 'balanced') {
  const s = Civ.newGame({ size: 24, seed: 777, aiCount: 2, approach });
  for (const tile of s.tiles) Object.assign(tile, { terrain: 'grassland', resource: null });
  return s.civs;
}

function finishTech(p) {
  assert(Civ.availableTechs(p).some(t => t.id === p.currentTech), 'Only legal advances can start');
  p.sciProgress = Civ.TECH_BY_ID[p.currentTech].cost;
  Civ.processCiv(p);
  council.fill(p);
}

test('all preferences cover every technology in prerequisite order, with distinct openings', () => {
  const openings = new Set();
  for (const mode of Object.keys(council.styles)) {
    if (mode === 'manual') continue;
    const [p] = start(mode);
    assert.equal(p.currentTech, council.route(p)[0]);
    openings.add(council.route(p).slice(0, 3).join(','));
    assert.equal(council.route(p).length, Civ.TECHS.length);
    for (let n = 0; n < Civ.TECHS.length; n++) finishTech(p);
    assert.equal(p.currentTech, null);
    assert.equal(Object.keys(p.techs).length, Civ.TECHS.length);
    assert.deepEqual(council.preview(p), []);
  }
  assert.equal(openings.size, 5);
});

test('a distant goal visits only missing prerequisites, survives strategy changes, then releases', () => {
  const [p] = start('growth');
  p.sciProgress = 145;
  council.target(p, 'computers');
  const path = council.preview(p);
  assert.equal(path.at(-1), 'computers');
  assert(path.length > 3);
  assert.equal(new Set(path).size, path.length);
  council.configure(p, 'defense', 'trade');
  assert.equal(p.sciProgress, 145);
  assert.equal(p.currentTech, path[0]);
  for (const id of path) {
    assert.equal(p.currentTech, id);
    finishTech(p);
  }
  assert.equal(p.plan.goal, null);
  assert.equal(p.currentTech, council.route(p, 'defense')[0]);
  assert.equal(Object.keys(p.techs).length, path.length);
  council.target(p, 'computers');
  council.target(p, '__proto__');
  assert.equal(p.plan.goal, null);
});

test('manual mode waits, honors a single override and can release a goal without losing science', () => {
  const [p] = start('manual');
  const city = p.cities[0];
  Civ.endTurn();
  assert.equal(p.currentTech, null);
  assert.equal(city.queue, null);
  assert(p.sciProgress > 0);
  council.target(p, 'pottery');
  finishTech(p);
  assert(p.techs.pottery);
  assert.equal(p.currentTech, null);
  council.target(p, 'banking');
  const banked = p.sciProgress;
  council.target(p, null);
  assert.equal(p.currentTech, null);
  assert.equal(p.sciProgress, banked);
  council.configure(p, 'knowledge', 'defense');
  assert.equal(p.currentTech, 'writing');
  assert.equal(city.queue, 'building:wall');
  council.target(p, 'theology');
  p.sciProgress = Civ.TECH_BY_ID.theology.cost;
  Civ.endTurn();
  assert(p.techs.theology);
  assert.equal(p.currentTech, 'writing');
  assert.equal(p.plan.goal, null);
});

test('city orders keep invested shields, local priorities and an explicit manual stop', () => {
  const [p] = start('knowledge');
  const city = p.cities[0];
  assert.equal(city.queue, 'building:monument');
  city.progress = 11;
  council.configure(p, 'growth', 'defense');
  assert.equal(city.queue, 'building:wall');
  assert.equal(city.progress, 11);
  council.setFocus(city, 'growth');
  assert.equal(city.queue, 'building:farm');
  Civ.setQueue(city, 'unit:warrior');
  assert.equal(city.delegated, false);
  council.configure(p, 'trade', 'knowledge');
  assert.equal(city.queue, 'unit:warrior');
  assert.equal(city.progress, 11);
  const before = p.units.length;
  Civ.endTurn();
  assert.equal(p.units.length, before + 1);
  assert.equal(city.queue, 'building:farm');
  assert(city.delegated);
  council.setFocus(city, 'manual');
  city.progress = 25;
  Civ.endTurn();
  assert(city.buildings.farm);
  assert.equal(city.queue, null);
  council.setFocus(city, null);
  assert.equal(city.queue, 'building:monument');
});

test('new and captured cities inherit production, with limits on recruits and settlers', () => {
  const [p, other] = start('growth');
  const settler = p.units[0];
  settler.x -= 3;
  assert(Civ.foundCity(settler));
  const captured = other.cities[0];
  Civ.captureCity(captured, p);
  assert(captured.delegated);
  assert.equal(p.cities.filter(c => c.queue === 'unit:settler').length, 1);
  council.configure(p, 'manual', 'defense');
  council.target(p, null);
  for (let i = 0; i < 50; i++) {
    Civ.processCiv(p);
    council.fill(p);
  }
  assert.equal(p.units.length, 2 * p.cities.length);
  assert(p.cities.every(c => !c.queue));
  assert.deepEqual(Civ.state.wonders, {});
  council.target(p, 'writing');
  finishTech(p);
  assert(p.cities.every(c => c.queue === 'building:library'));
});

test('a full science bonus does not waste shields on more science buildings', () => {
  const [p] = start('manual');
  const city = p.cities[0];
  Object.assign(city.buildings, { library: true, academy: true, university: true });
  Object.assign(p.techs, { writing: true, philosophy: true });
  assert.equal(Civ.cityYields(city).s, city.pop + Civ.SCI_BONUS_CAP);
  council.setFocus(city, 'knowledge');
  assert.notEqual(city.queue, 'building:monument');
});

test('exploration crosses known ground, respects movement, and eventually stops', () => {
  const [p] = start();
  const [guard, scout] = p.units;
  guard.order = 'hold';
  const position = [guard.x, guard.y];
  Object.assign(scout, { type: 'spearman', mp: 1, order: 'explore' });
  const count = Object.keys(p.explored).length;
  for (let i = 0; i < 2; i++) {
    const reachable = Civ.reachable(scout);
    council.explore(p);
    assert(reachable.has(scout.x + ',' + scout.y));
    assert.equal(scout.order, 'explore');
    scout.mp = 1;
    scout.moved = false;
  }
  assert(Object.keys(p.explored).length > count);
  assert.deepEqual([guard.x, guard.y], position);
  for (const tile of Civ.state.tiles) p.explored[Civ.idx(tile.x, tile.y)] = true;
  council.explore(p);
  assert.equal(scout.order, null);
});

test('explorers cannot attack, capture, board or cut through blocked corners', () => {
  const [p, enemy] = start();
  const [, u, ship] = p.units;
  u.order = 'explore';
  const { x, y } = u;
  for (const tile of Civ.state.tiles) tile.terrain = 'ocean';
  for (const dx of [-1, 1]) Civ.tileAt(x + dx, y).terrain = 'grassland';
  Civ.tileAt(x + 1, y + 1).terrain = 'grassland';
  Object.assign(enemy.cities[0], { x: x - 1, y });
  Object.assign(enemy.units[0], { x: x + 1, y });
  Object.assign(ship, { type: 'ship', x, y: y + 1 });
  assert(Civ.reachable(u).has(ship.x + ',' + ship.y));
  council.explore(p);
  assert.deepEqual([u.x, u.y], [x, y]);
  assert.equal(enemy.units[0].hp, 100);
  assert.equal(enemy.cities[0].civ, enemy);
  assert(!p.atWar[enemy.id]);
  assert(!u.aboard);
  assert.equal(u.order, null);
});

test('settlement advice ranks legal visible sites by priority and never commits a move', () => {
  const [p] = start('growth');
  const u = p.units[0];
  Object.assign(u, { x: 4, y: 4 });
  for (let y = 2; y <= 6; y++) for (let x = 1; x <= 7; x++) p.explored[Civ.idx(x, y)] = true;
  const candidates = new Set(['2,4', '6,4']);
  Civ.tileAt(1, 4).resource = 'wheat';
  Civ.tileAt(7, 4).resource = 'gold';
  assert.equal(council.settlement(u, candidates).x, 2);
  council.configure(p, 'growth', 'trade');
  assert.equal(council.settlement(u, candidates).x, 6);
  delete p.explored[Civ.idx(7, 4)];
  assert.equal(council.settlement(u, candidates).x, 2);
  assert.deepEqual([u.x, u.y, p.cities.length], [4, 4, 1]);
  council.configure(p, 'growth', 'manual');
  assert.equal(council.settlement(u, candidates), null);
});
