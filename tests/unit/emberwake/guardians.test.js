const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const { Simulation } = require('../../../services/emberwake/simulation');
const State = require('../../../services/emberwake/state');
const { validAction } = require('../../../services/emberwake/protocol');

const sailor = 'a'.repeat(24);
const seed = 74021;

function scene(realm, save = State.initial(seed)) {
  const sea = new Simulation(save);
  const g = sea.connect(sailor);
  sea.enterRealm(g, realm);
  const habitat = g.world.regions.find(r => r.species.guardian);
  const gate = g.world.gates.find(site => site.guarded);
  const stand = (x, z, y = g.world.top(x, z) + .01) =>
    Object.assign(g.state.player, { x, y, z, yaw: 0, pitch: 0 });
  stand(habitat.x + .5, habitat.z + 10.5);
  const wildlife = seconds => {
    sea.time += seconds;
    g.state.time = sea.time;
    sea.wildlife(.05);
    return g.encounters.actors[0];
  };
  const boss = wildlife(0);
  function aimAtBoss() {
    const p = g.state.player;
    p.yaw = Math.atan2(p.x - boss.x, p.z - boss.z);
    p.pitch = Math.atan2(boss.y + 1.25 - g.eye().y, Math.hypot(p.x - boss.x, p.z - boss.z));
  }
  return { sea, g, gate, habitat, stand, wildlife, boss, aimAtBoss };
}

test.each(['light', 'dark'])('%s guardian telegraphs a ranged spell, reaches a blocked high perch and rewards a timely sidestep', realm => {
  const { g, boss, wildlife, aimAtBoss } = scene(realm);
  const p = g.state.player, record = g.state.expedition.creatures[boss.id];
  expect(record.health).toBeGreaterThanOrEqual(500);
  expect(boss.alive).toBe(true);
  // A sailor can see the wind-up, step aside and hit the weak point in its recovery.
  expect(boss.mark).toEqual([p.x, p.y, p.z]);
  p.x += 5;
  wildlife(1.4);
  expect(p.health).toBe(100);
  expect(boss.exposedUntil).toBeGreaterThan(g.state.time);
  g.state.inventory.reedBow = 1;
  g.state.hotbar[0] = 'reedBow';
  aimAtBoss();
  expect(g.encounters.target()).toBe(boss);
  expect(g.mine(.05)).toBe(true);
  expect(record.health).toBe(boss.species.health - D.items.reedBow.weapon * 2);

  // Climb above melee range and build a wall across the shot. A bow cannot
  // pass the wall, while the magical attack still originates at the marked land.
  p.y += 9;
  const wallZ = Math.floor((p.z + boss.z) / 2);
  for (let x = Math.floor(boss.x) - 6; x <= Math.ceil(p.x) + 2; x++)
    for (let y = Math.floor(boss.y); y < p.y + 2; y++) g.world.set(x, y, wallZ, D.ids.stone);
  aimAtBoss();
  expect(g.encounters.target()).toBeNull();
  wildlife(3.5);
  expect(boss.mark).toEqual([p.x, p.y, p.z]);
  wildlife(1.4);
  expect(p.health).toBe(100 - boss.species.damage);
});

test.each(['light', 'dark'])('%s wounds survive retreats and reloads, first defeat opens a permanent sanctuary even when the boss respawns', realm => {
  let stage = scene(realm);
  let { g, sea, gate, boss, wildlife, stand } = stage;
  const lockedEdge = () => stand(gate.x + .5, gate.z + 9.01);
  const shoot = () => {
    g.state.inventory.gloamArbalest = 1;
    g.state.hotbar[0] = 'gloamArbalest';
    stage.aimAtBoss();
    expect(g.mine(.05)).toBe(true);
  };
  lockedEdge();
  const edge = g.state.player.z;
  g.step({ forward: true }, .05);
  expect(g.state.player.z).toBe(edge);
  g.step({ forward: true }, .05);
  expect(g.message).toMatch(/guardian/i);
  shoot();
  const wounded = g.state.expedition.creatures[boss.id].health;
  expect(wounded).toBe(boss.species.health - 10);

  // The fixture returns directly home, using the normal save codec and re-entry.
  sea.enterRealm(g, 'home');
  sea.time += 900;
  stage = scene(realm, State.decode(sea.checkpoint()));
  ({ g, sea, gate, boss, wildlife, stand } = stage);
  const record = g.state.expedition.creatures[boss.id];
  expect(record.health).toBe(wounded);
  expect(g.state.expedition.guardianDefeated).toBe(false);
  // Resolve the last hit as a full-pack sailor.
  record.health = 1;
  Object.assign(g.state.inventory, { stone: 12000, dirt: 11998 });
  shoot();
  expect(record.health).toBe(0);
  expect(record.respawn).toBe(g.state.time + 300);
  expect(g.state.expedition.guardianDefeated).toBe(true);
  expect(g.message).toMatch(/pack was full/);
  expect(g.state.inventory.sunAntler || g.state.inventory.bellClapper).toBeUndefined();
  expect(g.useCrossing(gate)).toBe(false);
  expect(g.state.realm).toBe(realm);

  sea.enterRealm(g, 'home');
  stage = scene(realm, State.decode(sea.checkpoint()));
  ({ g, sea, gate, boss, wildlife, stand } = stage);
  lockedEdge();
  g.step({ forward: true }, .05);
  expect(g.state.player.z).toBeLessThan(edge);
  expect(g.isSanctuary(g.state.player.x, g.state.player.z)).toBe(true);
  stand(gate.x + .5, gate.z + 6.5);
  wildlife(301);
  expect(boss.alive).toBe(true);
  expect(g.state.expedition.creatures[boss.id].health).toBe(boss.species.health);
  expect(g.state.expedition.guardianDefeated).toBe(true);
  expect(boss.mark).toBeFalsy();
  const health = g.state.player.health;
  shoot();
  wildlife(3);
  expect(g.state.expedition.creatures[boss.id].health).toBe(boss.species.health - 10);
  expect(g.state.player.health).toBe(health);
  expect(boss.mark).toBeFalsy();
});

test('only owned armor can be equipped, reduces creature damage, and stays with its wearer through save and storage', () => {
  const sea = new Simulation(State.initial(seed));
  const a = sea.connect(sailor), b = sea.connect('b'.repeat(24));
  const equip = item => sea.action(a, { op: 'equip', item }).ok;
  expect(validAction({ op: 'equip', item: null })).toBe(true);
  expect(validAction({ op: 'equip', item: 'meridianCuirass' })).toBe(true);
  expect(validAction({ op: 'equip', item: 'wardPike' })).toBe(false);
  expect(validAction({ op: 'equip', item: '__proto__' })).toBe(false);
  expect(validAction({ op: 'equip', item: 'gloamHauberk', user: sailor })).toBe(false);
  expect(equip('meridianCuirass')).toBe(false);
  a.state.inventory.meridianCuirass = 1;
  expect(equip('meridianCuirass')).toBe(true);
  expect(a.creatureDamage(30)).toBe(20);
  expect(a.state.player.health).toBe(80);
  expect(b.state.armor).toBeNull();
  const { x, y, z } = a.state.player, k = W.key(Math.floor(x), Math.floor(y), Math.floor(z));
  a.accessibleChest = () => k;
  a.state.placed[k] = D.ids.chest;
  a.world.set(...W.decodeKey(k), D.ids.chest);
  a.openChest = k;
  expect(sea.action(a, { op: 'transfer', item: 'meridianCuirass', count: 1, deposit: true }).ok).toBe(false);
  const restored = new Simulation(State.decode(sea.checkpoint())).connect(sailor);
  expect(restored.state.armor).toBe('meridianCuirass');
  expect(equip(null)).toBe(true);
  expect(a.creatureDamage(30)).toBe(30);
  expect(sea.action(a, { op: 'transfer', item: 'meridianCuirass', count: 1, deposit: true }).ok).toBe(true);
  expect(equip('meridianCuirass')).toBe(false);
});
