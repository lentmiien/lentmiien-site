const H = require('../../../multiplayer/emberwake/js/homestead');
const { beforeHighwater } = require('./legacy');
const { newPassage } = require('../../../multiplayer/emberwake/js/game');
const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const { Simulation } = require('../../../services/emberwake/simulation');
const State = require('../../../services/emberwake/state');
const { validAction } = require('../../../services/emberwake/protocol');

const sailor = 'a'.repeat(24);
const seed = 74021;
const DAY = 24 * 60 * 60 * 1000;

function scene(realm, save = State.initial(seed), clock = Date.now) {
  const sea = new Simulation(save, clock);
  const g = sea.connect(sailor);
  sea.enterRealm(g, realm);
  const habitat = g.world.regions.find(r => r.species.guardian);
  const gate = g.world.gates.find(site => site.guarded);
  const stand = (x, z, y = g.world.top(x, z) + .01) =>
    Object.assign(g.state.player, { x, y, z, yaw: 0, pitch: 0 });
  stand(habitat.x + .5, habitat.z + 10.5);
  const wildlife = seconds => {
    sea.time += seconds;
    for (const visitor of sea.online.values()) visitor.state.time = sea.time;
    sea.wildlife(.05);
    return g.encounters.actors.find(a => a.species.guardian);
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
  let now = Date.UTC(2026, 11, 8);
  const clock = () => now;
  let stage = scene(realm, State.initial(seed), clock);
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
  const deadline = now + DAY;
  expect(g.state.expedition.creatures[boss.id].recoveryAt).toBe(deadline);
  const wounded = g.state.expedition.creatures[boss.id].health;
  expect(wounded).toBe(boss.species.health - 10);

  // The fixture returns directly home, using the normal save codec and re-entry.
  sea.enterRealm(g, 'home');
  sea.time += 900;
  now += DAY / 2;
  stage = scene(realm, State.decode(sea.checkpoint()), clock);
  ({ g, sea, gate, boss, wildlife, stand } = stage);
  const record = g.state.expedition.creatures[boss.id];
  expect(record.health).toBe(wounded);
  expect(g.state.expedition.guardianDefeated).toBe(false);
  // Resolve the last hit as a full-pack sailor.
  record.health = 1;
  Object.assign(g.state.inventory, { stone: 12000, dirt: 11998 });
  shoot();
  expect(record.health).toBe(0);
  expect(record.recoveryAt).toBe(deadline);
  expect(g.state.expedition.guardianDefeated).toBe(true);
  expect(g.message).toMatch(/pack was full/);
  expect(g.state.inventory.sunAntler || g.state.inventory.bellClapper).toBeUndefined();
  expect(g.useCrossing(gate)).toBe(false);
  expect(g.state.realm).toBe(realm);

  sea.enterRealm(g, 'home');
  stage = scene(realm, State.decode(sea.checkpoint()), clock);
  ({ g, sea, gate, boss, wildlife, stand } = stage);
  lockedEdge();
  g.step({ forward: true }, .05);
  expect(g.state.player.z).toBeLessThan(edge);
  expect(g.isSanctuary(g.state.player.x, g.state.player.z)).toBe(true);
  stand(gate.x + .5, gate.z + 6.5);
  now = deadline - 1;
  wildlife(301);
  expect(boss.alive).toBe(false);
  now = deadline;
  wildlife(.05);
  expect(boss.alive).toBe(true);
  expect(g.state.expedition.creatures[boss.id].health).toBe(boss.species.health);
  expect(g.state.expedition.guardianDefeated).toBe(true);
  expect(boss.mark).toBeFalsy();
  expect(g.state.expedition.creatures[boss.id].recoveryAt).toBe(0);
  const health = g.state.player.health;
  shoot();
  wildlife(3);
  expect(g.state.expedition.creatures[boss.id]).toEqual({ health: boss.species.health, recoveryAt: 0 });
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

test('migration preserves ongoing wounds, awards a full wall-clock window, and restores once while offline', () => {
  const now = Date.UTC(2026, 11, 8);
  const voyage = new Simulation(State.initial(seed));
  const sailorA = voyage.connect(sailor), sailorB = voyage.connect('b'.repeat(24));
  sailorA.state.inventory.rivetedJack = 1;
  sailorA.equipArmor('rivetedJack');
  sailorB.state.inventory.reedBow = 1;
  const { world, shared } = voyage.realms.light;
  world.set(0, 54, 0, D.ids.chest);
  shared.placed['0,54,0'] = D.ids.chest;
  shared.harvests['chest:0,54,0'] = { lumenShard: 5 };
  const old = JSON.parse(voyage.checkpoint());
  beforeHighwater(old);
  old.version = 3;
  delete old.glass;
  delete old.loom;
  for (const sailor of old.crew) {
    delete sailor.data.quest.frontierOpen;
    delete sailor.data.quest.wards;
  }
  delete old.light.expedition.fieldworks;
  delete old.dark.expedition.fieldworks;
  const guardian = W.realms.regionsFor('light').find(r => r.species?.guardian);
  const id = guardian.id + ':0';
  old.light.expedition.creatures[id] = { health: 210, respawn: 0 };
  const bell = W.realms.regionsFor('dark').find(r => r.species?.guardian);
  const bellId = bell.id + ':0';
  old.dark.expedition.creatures[bellId] = { health: 0, respawn: old.time + 300 };
  old.dark.expedition.guardianDefeated = true;
  const raw = JSON.stringify(old);
  const migrated = State.decode(raw, now);
  expect(migrated.light.expedition.creatures[id]).toEqual({ health: 210, recoveryAt: now + DAY });
  expect(migrated.dark.expedition.creatures[bellId]).toEqual({ health: 0, recoveryAt: now + DAY });
  expect(migrated.crew).toEqual(old.crew.map(sailor => ({
    ...sailor, data: { ...sailor.data, difficulty: 'normal', reviveUntil: 0, eventProgress: null, homestead: H.fresh(), accessories: [null, null], quest: { ...sailor.data.quest, frontierOpen: [], wards: [], ...newPassage() } }
  })));
  expect(migrated.light.placed).toEqual(old.light.placed);
  expect(migrated.light.edits).toEqual(old.light.edits);
  expect(migrated.light.harvests).toEqual(old.light.harvests);
  expect(migrated.light.expedition.fieldworks).toEqual({});
  const saved = State.encode(migrated);
  const before = new Simulation(State.decode(saved), () => now + DAY - 1);
  expect(before.realms.light.shared.expedition.creatures[id].health).toBe(210);
  const after = new Simulation(State.decode(saved), () => now + DAY);
  expect(after.realms.light.shared.expedition.creatures[id]).toEqual({ health: guardian.species.health, recoveryAt: 0 });
  expect(after.realms.dark.shared.expedition.creatures[bellId]).toEqual({ health: bell.species.health, recoveryAt: 0 });
  expect(after.realms.dark.shared.expedition.guardianDefeated).toBe(true);
  const stage = scene('light', State.decode(after.checkpoint()), () => now + 2 * DAY);
  stage.g.state.inventory.reedBow = 1;
  stage.g.state.hotbar[0] = 'reedBow';
  stage.aimAtBoss();
  expect(stage.g.mine(.05)).toBe(true);
  expect(stage.g.state.expedition.creatures[id].recoveryAt).toBe(now + 3 * DAY);
  for (const recoveryAt of [0, -1, 'tomorrow', 1.5, Infinity]) {
    const altered = JSON.parse(saved);
    altered.light.expedition.creatures[id].recoveryAt = recoveryAt;
    expect(() => State.encode(altered)).toThrow();
  }
});

test.each(['light', 'dark'])('%s tracks a circling sailor early, then gives a fixed window to reverse direction', realm => {
  for (const reverse of [false, true]) {
    const { sea, g, boss, wildlife } = scene(realm);
    const p = g.state.player;
    // Sprint sideways from the first warning. After lock, continuing the
    // same strafe runs through the predicted impact; reversing escapes it.
    const originX = p.x;
    let locked;
    for (let tick = 1; tick <= 30; tick++) {
      p.x += tick > 8 && reverse ? -.35 : .35;
      wildlife(.05);
      if (tick === 8) {
        locked = [...boss.mark];
        expect(locked[0]).toBeGreaterThan(p.x + 3);
        expect(locked[0]).toBeLessThan(originX + 7);
      } else if (tick > 8 && boss.mark) expect(boss.mark).toEqual(locked);
    }
    expect(p.health).toBe(reverse ? 100 : 100 - boss.species.damage);
    const frame = sea.frame(g, sea.takeDelta(), 0);
    expect(frame.actors.find(a => a[0] === boss.id)[6]).toMatchObject({ landed: true, aim: locked });
    expect(boss.exposedUntil).toBeGreaterThan(g.state.time);
  }
});

test.each(['light', 'dark'])('%s alternates attack patterns and overlapping danger areas hit each crew member once', realm => {
  const Actors = require('../../../multiplayer/emberwake/js/actors');
  const { g, boss, wildlife } = scene(realm);
  wildlife(1.45);
  wildlife(2.25);
  const cast = boss.cast;
  expect(cast.double).toBe(true);
  const shapes = Actors.castShapes(cast);
  expect(shapes.length).toBe(realm === 'light' ? 4 : 3);
  for (const s of shapes) {
    expect(Actors.insideCast(boss, { x: s.x, z: s.z })).toBe(true);
  }
  const [x, y, z] = cast.aim;
  // Put two sailors in the overlapping center, one sheltered viewer and
  // one sailor in a clear patch beyond the attack.
  const followers = [[x, z, false], [x, z, true], [x + 30, z, false]].map(([px, pz, safe]) => ({
    state: { status: 'alive', player: { x: px, y, z: pz, health: 100 } },
    isSanctuary: () => safe, canFightGuardian: () => true, creatureDamage: jest.fn(), notify: jest.fn()
  }));
  g.state.time = cast.impactAt;
  g.sea.habitats.get(boss.island).guardianCast(boss, g, [g, ...followers]);
  expect(followers[0].creatureDamage).toHaveBeenCalledTimes(1);
  expect(followers[0].creatureDamage).toHaveBeenCalledWith(boss.species.damage);
  expect(followers[1].creatureDamage).not.toHaveBeenCalled();
  expect(followers[2].creatureDamage).not.toHaveBeenCalled();
});

test('a partner crossing the court sees the same cast without stealing its aim or canceling the impact', () => {
  const { sea, g, boss, wildlife } = scene('light');
  const other = sea.connect('b'.repeat(24));
  sea.enterRealm(other, 'light');
  Object.assign(other.state.player, { x: boss.x, y: boss.y, z: boss.z + 3 });
  const p = g.state.player;
  p.x += .3;
  wildlife(.05);
  expect(boss.mark[0]).toBeGreaterThan(p.x);
  expect(other.encounters.actors.find(a => a.id === boss.id)).toBe(boss);
  const delta = sea.takeDelta();
  const castFrom = sailor => sea.frame(sailor, delta, 0).actors.find(a => a[0] === boss.id)[6];
  expect(castFrom(g)).toEqual(castFrom(other));
  // Both leave acquisition range, but the already telegraphed strike finishes.
  other.state.player.z = p.z = boss.z + 51;
  wildlife(1.4);
  expect(boss.cast.landed).toBe(true);
  expect(other.state.player.health).toBe(100);
  expect(p.health).toBe(100);
});

test('overlapping surface habitats share actors among visitors and leave the individual weapon ray intact', () => {
  const { sea, g } = scene('light'), w = g.world;
  const peer = sea.connect('b'.repeat(24));
  sea.enterRealm(peer, 'light');
  const site = w.habitats.find(h => h.layer === 'approach');
  const y = w.surfaceHeight(site.x, site.z) + 1;
  for (const visitor of [g, peer]) Object.assign(visitor.state.player, { x: site.x, z: site.z, y });
  sea.wildlife(.05);
  expect(new Set(g.encounters.actors.map(a => a.island)).size).toBeGreaterThan(1);
  expect(new Set(g.encounters.actors.map(a => a.id)).size).toBe(g.encounters.actors.length);
  for (const a of g.encounters.actors) expect(peer.encounters.actors.find(other => other.id === a.id)).toBe(a);
  const actor = g.encounters.actors.find(a => a.alive && a.island === site.id);
  Object.assign(g.state.player, { x: actor.x, y: actor.y, z: actor.z + 2, yaw: 0, pitch: Math.atan2(-1.15, 2) });
  expect(g.encounters.target()).toBe(actor);
  sea.enterRealm(peer, 'dark');
  sea.wildlife(.05);
  expect(peer.encounters.actors.some(a => a.island === site.id)).toBe(false);
  expect(g.encounters.target()).toBe(actor);
});
