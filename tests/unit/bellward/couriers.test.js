const { World } = require('../../../services/bellward/world');

const idle = { x: 0, z: 0, action: '' };
let world, a, b, now;
beforeEach(() => {
  world = new World({ roll: () => 25 });
  now = 10000;
  for (const key of ['a', 'b']) world.play(key, idle, now);
  [a, b] = world.party;
});

function act(action, data = {}, key = 'a') {
  const result = world.play(key, { ...idle, action, ...data }, (now += 125));
  expect(result.status).toBe(200);
  return result.state;
}

function visit(zone, id) {
  const site = world.sites[zone].find((s) => s.name === id || s.id === id);
  Object.assign(a, { zone, x: site.x, z: site.z });
  return act('use').me;
}

test('only the owner can rename at home, as often as desired, without changing the courier number', () => {
  const original = a.id;
  expect(act('rename', { name: 'Tansy' }).me.alias).toBeUndefined();
  expect(visit('city', 'Your room').zone).toBe('room');
  for (const name of ['Ciel', 'Ma\u0301ire D’Arcy', '海の風', 'ウミ・リラ', '楓', "Al'Vel", 'Bram-2', 'Sela']) {
    const { me } = act('rename', { name });
    expect(me.alias).toBe(name.normalize('NFC'));
    expect(me.id).toBe(original);
  }
  const distant = act('', {}, 'b');
  expect(distant.party[0]).toEqual({ id: a.id, job: 'Bulwark', level: 1, zone: 'room', hp: 78, alias: 'Sela' });
  expect(distant.looks).toHaveLength(1);
  expect(b.alias).toBeUndefined();
  act('leave');
  const nearby = act('', {}, 'b');
  expect(nearby.party[0]).toMatchObject({ alias: 'Sela', maxHp: 78, hp: 78, maxMp: 30, mp: 30 });
  expect(nearby.party[0]).not.toHaveProperty('visit');
  expect(nearby.party[0]).not.toHaveProperty('xp');
  expect(act('rename', { name: 'Elsa' }).me.alias).toBe('Sela');
  expect(world.play('a', idle, now + 9000).state.me.alias).toBe('Sela');
  expect(new World().play('a', idle, now + 9000).state.me.alias).toBeUndefined();
});

test.each([
  null,
  true,
  45,
  [],
  {},
  '',
  ' ',
  'a'.repeat(17),
  '#2',
  '1Luke',
  '<a>',
  'One  Two',
  'A-',
  'J\u202en',
  'a\u200b',
  'J\ufe0f',
  'A\u0000li',
  'Ella\n',
  'X\tY'
])('invalid name %j never changes the alias or uses the play command budget', (name) => {
  visit('city', 'Your room');
  act('rename', { name: 'Moss' });
  expect(world.play('a', { ...idle, action: 'rename', name }, now + 125)).toEqual({ status: 400 });
  expect(act('').me.alias).toBe('Moss');
});

test('Miri needs two fresh cuts in the Downs and two carried reeds for each payment', () => {
  visit('downs', 'fold-pond');
  a.bag.reed = 9;
  expect(visit('city', 'Miri').errands.reeds).toBe(0);
  expect(visit('city', 'Miri').marks).toBe(0);
  expect(visit('wood', 'near-brook').errands.reeds).toBe(0);
  expect(visit('downs', 'brook').errands.reeds).toBe(1);
  expect(visit('downs', 'brook').errands.reeds).toBe(1); // regrowing
  expect(visit('downs', 'high-ford').errands.reeds).toBe(2);
  a.bag.reed = 1;
  expect(visit('city', 'Miri')).toMatchObject({ bag: { reed: 1 }, marks: 0, errands: { reeds: 2 } });
  a.bag.reed++;
  expect(visit('city', 'Miri')).toMatchObject({ bag: { reed: 0 }, marks: 4 });
  expect(a.errands.reeds).toBeUndefined();
  expect(act('', {}, 'b').party[0]).not.toHaveProperty('errands');
  expect(visit('city', 'Miri').errands.reeds).toBe(0);
  expect(visit('city', 'Miri').marks).toBe(4);
  visit('downs', 'salt-bank');
  visit('downs', 'spring');
  expect(visit('city', 'Miri').marks).toBe(8);
  expect(a.errands.reeds).toBeUndefined();
  expect(a.stage).toBe(0);
});

test('the Rise supplies silk and hides but never counts as Anet’s trail or Sela’s pasture', () => {
  a.stage = 1;
  visit('wood', 'Anet');
  for (const name of ['Tuft hare', 'Hush moth']) {
    const foe = world.foes.rise.find((e) => e.name === name);
    Object.assign(a, { zone: 'rise', x: foe.x, z: foe.z });
    world.hit(a, foe, foe.hp, now, 'attack');
  }
  expect(a.bag).toMatchObject({ silk: 1, hide: 1 });
  expect(a.errands.moth).toBe('hunting');
  expect(a.hares).toBe(0);
});

test('Anet counts a nearby hunt once after each acceptance, without taking the loot from a friend', () => {
  const defeat = (index, distance) => {
    const foe = world.foes.wood[index];
    expect(foe.name).toBe('Hush moth');
    Object.assign(b, { zone: 'wood', x: foe.x, z: foe.z });
    Object.assign(a, { zone: 'wood', x: foe.x + distance, z: foe.z });
    world.hit(b, foe, foe.hp, now, 'attack');
  };
  defeat(0, 2);
  expect(a.errands).toBeUndefined();
  expect(visit('wood', 'Anet').errands.moth).toBe('hunting');
  defeat(1, 12.1);
  expect(visit('wood', 'Anet').marks).toBe(0);
  defeat(2, 12);
  expect(a.errands.moth).toBe('return');
  expect(b.errands).toBeUndefined();
  expect(visit('wood', 'Anet').marks).toBe(3);
  expect(a.errands.moth).toBeUndefined();
  expect(a.bag.silk).toBeUndefined();
  expect(visit('wood', 'Anet').errands.moth).toBe('hunting');
  expect(visit('wood', 'Anet').marks).toBe(3);
  defeat(4, 1);
  expect(visit('wood', 'Anet').marks).toBe(6);
  expect(world.snapshot(b, now).loot.open).toHaveLength(3);
});
