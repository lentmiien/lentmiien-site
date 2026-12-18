'use strict';

const D = require('../../../multiplayer/emberwake/js/data');
const State = require('../../../services/emberwake/state');
const { Simulation } = require('../../../services/emberwake/simulation');

const first = 'a'.repeat(24), second = 'b'.repeat(24);
const start = Date.UTC(2026, 11, 8), week = 7 * 24 * 60 * 60 * 1000;

function hunt(realm, checkpoint = State.initial(74021), now = start) {
  const sea = new Simulation(checkpoint, () => now);
  const sailor = sea.connect(first), friend = sea.connect(second);
  for (const g of [sailor, friend]) sea.enterRealm(g, realm);
  const advance = (seconds = .05) => {
    sea.time += seconds;
    for (const g of sea.online.values()) g.state.time = sea.time;
    sea.wildlife(seconds);
  };
  advance(0);
  const fox = sailor.encounters.actors.find(a => a.species.roamer);
  const record = sailor.state.expedition.creatures[fox.id];
  function approach(...players) {
    for (const g of players) {
      Object.assign(g.state.player, { x: fox.x, y: g.world.top(fox.x, fox.z + 6) + .01, z: fox.z + 6, yaw: 0 });
      g.state.player.pitch = Math.atan2(fox.y + .9 - g.eye().y, 6);
      g.state.inventory.reedBow = 1;
      g.state.hotbar[0] = 'reedBow';
    }
  }
  function save() {
    for (const g of sea.online.values()) sea.enterRealm(g, 'home');
    return sea.checkpoint();
  }
  return { sea, sailor, friend, fox, record, advance, approach, save };
}

test.each(['ash', 'frost'])('%s has one shared Comet fox crossing the chart, clear of the ward and landing', realm => {
  const { sea, sailor, friend, fox, advance } = hunt(realm);
  const boss = sailor.world.regions.find(r => r.species.guardian);
  expect(fox.species.health).toBeGreaterThan(boss.species.health);
  expect(fox.species.damage).toBeGreaterThan(boss.species.damage);
  expect(friend.encounters.actors.filter(a => a.species.roamer)).toHaveLength(1);
  expect(friend.encounters.actors).toContain(fox);
  const xs = [], zs = [];
  let stops = 0, trespasses = 0;
  for (let i = 0; i < 1700; i++) {
    const { x, z } = fox;
    advance();
    if (fox.x === x && fox.z === z) stops++;
    if (sailor.world.arenaAt(x, z) || sailor.world.isSacred(x, z)) trespasses++;
    xs.push(x);
    zs.push(z);
  }
  expect(stops).toBe(0);
  expect(trespasses).toBe(0);
  expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(250);
  expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(180);
  sea.enterRealm(friend, realm === 'ash' ? 'frost' : 'ash');
  advance();
  expect(friend.encounters.actors.find(a => a.species.roamer).id).not.toBe(fox.id);
  expect(sea.frame(friend, sea.takeDelta(), 0).actors.some(([id]) => id === fox.id)).toBe(false);
});

test('the fox telegraphs three strikes across the entire crew, then outruns a sprint and ignores pursuit', () => {
  const { sailor, friend, fox, advance, approach } = hunt('ash');
  approach(sailor, friend);
  for (const g of [sailor, friend]) {
    g.state.inventory.abyssPlate = 1;
    g.equipArmor('abyssPlate');
    jest.spyOn(g, 'creatureDamage');
  }
  advance();
  expect(fox.winding).toBe(true);
  expect(sailor.message).toMatch(/1\/3/);
  expect(sailor.state.player.health).toBe(100);
  for (let strike = 1; strike <= 3; strike++) {
    for (let i = 0; i < 34 && fox.winding; i++) advance();
    expect(fox.winding).toBe(false);
    const { x, y, z } = fox;
    for (let i = 0; i < 29; i++) advance();
    expect(fox).toMatchObject({ x, y, z, winding: false });
    if (strike < 3) {
      for (let i = 0; i < 3 && !fox.winding; i++) advance();
      expect(fox.winding).toBe(true);
    }
  }
  const hits = () => [sailor, friend].reduce((sum, g) => sum + g.creatureDamage.mock.calls.length, 0);
  expect(hits()).toBe(3);
  expect(fox.winding).toBe(false);
  const { x, z } = fox;
  for (let i = 0; i < 20; i++) {
    approach(friend);
    advance();
  }
  expect(Math.hypot(x - fox.x, z - fox.z)).toBeGreaterThan(25);
  expect(hits()).toBe(3);
  expect(fox.winding).toBe(false);
});

test.each(['ash', 'frost'])('%s fox stays in reach for two counterattacks after a dodge', realm => {
  const { sailor, fox, record, advance, approach } = hunt(realm);
  approach(sailor);
  advance();
  expect(fox.winding).toBe(true);
  sailor.state.player.z += 4;
  for (let i = 0; i < 34 && fox.winding; i++) advance();
  expect(sailor.state.player.health).toBe(100);
  const { x, y, z } = fox;
  const p = sailor.state.player;
  p.yaw = Math.atan2(p.x - x, p.z - z);
  p.pitch = Math.atan2(y + .9 - sailor.eye().y, Math.hypot(x - p.x, z - p.z));
  for (let i = 0; i < 5; i++) advance();
  sailor.mine(.05);
  for (let i = 0; i < 23; i++) advance();
  sailor.mine(.05);
  expect(fox).toMatchObject({ x, y, z, winding: false });
  expect(record.health).toBe(fox.species.health - 2 * D.items.reedBow.weapon);
});

test('a dodge, a sanctuary and a realm change each prevent a telegraphed hit', () => {
  const { sea, sailor, fox, advance, approach } = hunt('ash');
  approach(sailor);
  for (const escape of [
    () => { sailor.state.player.z += 6; },
    () => { sailor.isSanctuary = () => true; },
    () => sea.enterRealm(sailor, 'home')
  ]) {
    for (let i = 0; i < 32 && !fox.winding; i++) advance();
    expect(fox.winding).toBe(true);
    escape();
    for (let i = 0; i < 34 && fox.winding; i++) advance();
    expect(fox.winding).toBe(false);
    expect(sailor.state.player.health).toBe(100);
    delete sailor.isSanctuary;
  }
});

test('cover blocks detection and damage on impact while nearby vents still scald the sailor until capped', () => {
  const { sea, sailor, fox, advance, approach } = hunt('ash');
  approach(sailor);
  const p = sailor.state.player, world = sailor.world;
  Object.assign(p, { x: .15, z: 18.5 });
  const wall = (x, z, id) => {
    for (let y = fox.y; y <= fox.y + 2; y++) world.set(x, y, z, id);
  };
  wall(0, 15, D.ids.stone);
  advance();
  expect(fox.winding).toBe(false);
  wall(0, 15, 0);
  advance();
  expect(fox.winding).toBe(true);
  wall(-1, 18, D.ids.stone);
  for (let i = 0; i < 34 && fox.winding; i++) advance();
  expect(fox.x).toBeLessThan(-1);
  expect(Math.hypot(fox.x - p.x, fox.z - p.z)).toBeLessThan(2);
  expect(p.health).toBe(100);

  const { x, y, z } = world.survey.vents[0];
  Object.assign(p, { x: x + .5, y: y + 1.01, z: z + .5 });
  sea.tick(.05, 1000);
  expect(p.health).toBeCloseTo(99.1);
  world.set(x, y + 1, z, D.ids.stone);
  p.y++;
  sea.tick(.05, 1050);
  expect(p.health).toBeGreaterThan(99.1);
});

test.each(['ash', 'frost'])('%s wounds, death and one contested hearth persist until seven real days from the first wound', realm => {
  const stage = hunt(realm);
  stage.approach(stage.sailor);
  expect(stage.sailor.encounters.target()).toBe(stage.fox);
  expect(stage.sailor.mine(.05)).toBe(true);
  const health = stage.fox.species.health;
  expect(stage.record).toEqual({ health: health - D.items.reedBow.weapon, recoveryAt: start + week });
  const wounded = stage.save();
  const { sailor, friend, fox, record, approach, save } = hunt(realm, State.decode(wounded), start + week - 1);
  expect(record).toEqual(stage.record);
  approach(sailor, friend);
  record.health = 1;
  Object.assign(sailor.state.inventory, { stone: 12000, dirt: 11998 });
  expect(sailor.mine(.05)).toBe(true);
  expect(sailor.message).toMatch(/pack full/i);
  expect(record.health).toBe(1);
  expect(friend.mine(.05)).toBe(true);
  expect(sailor.state.inventory.cometHearth).toBeUndefined();
  expect(friend.state.inventory.cometHearth).toBe(1);
  expect(fox.alive).toBe(false);
  expect(sailor.encounters.target()).toBeNull();
  expect(record).toEqual({ health: 0, recoveryAt: start + week });
  expect(sailor.state.expedition.guardianDefeated).toBe(false);
  const dead = save();
  expect(hunt(realm, State.decode(dead), start + week - 1).fox.alive).toBe(false);
  for (const raw of [wounded, dead]) {
    const recovered = hunt(realm, State.decode(raw), start + week);
    expect(recovered.record).toEqual({ health, recoveryAt: 0 });
    expect(recovered.fox.alive).toBe(true);
  }
  for (const patch of [{ health: health + 1 }, { health }, { recoveryAt: 0 }, { respawn: 1 }, { recoveryAt: -1 }]) {
    const broken = JSON.parse(dead);
    Object.assign(broken[realm].expedition.creatures[fox.id], patch);
    expect(() => State.encode(broken)).toThrow();
  }
});
