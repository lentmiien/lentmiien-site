const D = require('../../../multiplayer/emberwake/js/data');
const { castShapes, castWarning, insideCast } = require('../../../multiplayer/emberwake/js/actors');
const { Simulation } = require('../../../services/emberwake/simulation');
const State = require('../../../services/emberwake/state');

const lineup = [
  ['bloom', 'nectarBow', 'bloomHeart'],
  ['deep', 'tideHarp', 'deepHeart']
];

function encounter(realm) {
  const sea = new Simulation(State.initial(741092));
  const sailor = sea.connect('a'.repeat(24)), friend = sea.connect('b'.repeat(24));
  for (const g of [sailor, friend]) {
    sea.enterRealm(g, realm);
    const { x, z } = g.world.regions.find(r => r.species.guardian);
    Object.assign(g.state.player, {
      x: x + .5, z: z + 9.5, y: g.world.surfaceHeight(x, z + 9) + 1.01, yaw: 0, pitch: 0
    });
    g.state.quest.tuning[realm] = 2;
    g.state.inventory.firstLight = 1;
    g.state.hotbar[0] = 'firstLight';
  }
  const advance = time => {
    sea.time = sailor.state.time = friend.state.time = time;
    sea.wildlife(.05);
  };
  advance(0);
  const boss = sailor.encounters.actors.find(a => a.species.guardian);
  return { sailor, friend, advance, boss, record: sailor.state.expedition.creatures[boss.id] };
}

test.each(lineup)('%s guardian ignores a bystander during a partner’s fight, local and legendary weapons pierce its shell', (realm, weapon, trophy) => {
  const { sailor, friend, advance, boss, record } = encounter(realm);
  const hp = record.health;
  expect(hp).toBeGreaterThan(1750);
  expect(boss.mark).toBeFalsy();
  expect(friend.encounters.target()).toBe(boss);
  expect(friend.encounters.hit()).toBe(true);
  expect(friend.message).toMatch(/tune/i);
  expect(record.health).toBe(hp);

  sailor.state.quest.tuning[realm] = 3;
  advance(.05);
  expect(boss.mark).toBeTruthy();
  advance(boss.cast.impactAt);
  expect(sailor.state.player.health).toBe(100 - boss.species.damage);
  expect(friend.state.player.health).toBe(100);
  expect(friend.encounters.hit()).toBe(true);
  expect(record.health).toBe(hp);

  const strike = held => {
    const before = record.health;
    sailor.encounters.nextSwing = 0;
    sailor.state.inventory[held] = 1;
    sailor.state.hotbar[0] = held;
    expect(sailor.encounters.hit()).toBe(true);
    return before - record.health;
  };
  expect(strike('stormNeedle')).toBeLessThanOrEqual(Math.ceil(2 * D.items.stormNeedle.weapon / 3));
  expect(strike(weapon)).toBe(2 * D.items[weapon].weapon);
  expect(strike('firstLight')).toBe(128);
  sailor.state.inventory.thornBand = 1;
  expect(sailor.equipAccessory(0, 'thornBand')).toBe(true);
  expect([140, 141]).toContain(strike('firstLight'));
  record.health = 1;
  expect(strike(weapon)).toBe(1);
  expect(friend.state.expedition.guardianDefeated).toBe(true);
  expect(sailor.state.inventory[trophy]).toBe(1);
  expect(friend.state.inventory[trophy]).toBeUndefined();
});

test('a jump clears Brushfire but the rising tail has to be dodged sideways', () => {
  const { sailor, boss, advance } = encounter('bloom');
  sailor.state.quest.tuning.bloom = 3;
  advance(.05);
  const p = sailor.state.player;
  expect(castWarning(boss.cast)).toMatch(/jump/i);
  expect(insideCast(boss, p)).toBe(true);
  p.y += 1;
  expect(insideCast(boss, p)).toBe(false);
  advance(boss.cast.impactAt);
  p.y -= 1;
  advance(boss.nextCast + .01);
  expect(castWarning(boss.cast)).toMatch(/sideways/i);
  expect(castShapes(boss.cast)).toHaveLength(4);
  expect(insideCast(boss, { ...p, y: p.y + 1 })).toBe(true);
  p.x += 3;
  advance(boss.cast.impactAt);
  expect(p.health).toBe(100);
});

test('Nautilus danger bands leave safe gaps and the second cast opens an eye toward the shell', () => {
  const { sailor, boss, advance } = encounter('deep');
  sailor.state.quest.tuning.deep = 3;
  advance(.05);
  const p = sailor.state.player;
  expect(castWarning(boss.cast)).toMatch(/rings/i);
  expect(castShapes(boss.cast)).toHaveLength(4);
  for (const x of [0, 6, 13]) expect(insideCast(boss, { ...p, x: p.x + x })).toBe(true);
  for (const x of [4, 10, 16]) expect(insideCast(boss, { ...p, x: p.x + x })).toBe(false);
  p.x += 4;
  advance(boss.cast.impactAt);
  p.x -= 4;
  advance(boss.nextCast + .01);
  expect(castWarning(boss.cast)).toMatch(/clear eye/i);
  expect(insideCast(boss, p)).toBe(true);
  p.z -= 4;
  expect(insideCast(boss, p)).toBe(false);
  advance(boss.cast.impactAt);
  expect(p.health).toBe(100);
});
