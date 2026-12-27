const { World } = require('../../../services/bellward/world');
const { merchants, salePrices, recipes, creatures, zones } = require('../../../services/bellward/catalog');
const { build } = require('../../../services/bellward/inventory');

let world, now, p;
const idle = { action: '', x: 0, z: 0 };
function play(action = '', options = {}, who = 'a') {
  const result = world.play(who, { ...idle, action, ...options }, (now += 125));
  expect(result.status).toBe(200);
  return result.state.me;
}
function near(name, who = p) {
  const { x, z } = zones.city.sites.find((site) => site.name === name);
  Object.assign(who, { zone: 'city', x, z });
}
function order(merchant = 'Nim', item = 'Tonic', amount = 1) {
  near(merchant);
  const { trade } = play();
  return { merchant, item, amount, ticket: trade.ticket };
}
beforeEach(() => {
  world = new World({ roll: () => 25 });
  now = 10000;
  play();
  p = world.characters.get('a');
});

test('all common drops and crafted goods have resale value, and no purchase or recipe loop mints marks', () => {
  const stock = Object.assign({}, ...Object.values(merchants).map((m) => m.stock));
  for (const { loot } of Object.values(creatures)) {
    for (const { item: id } of loot) expect(salePrices[id]).toBeGreaterThan(0);
  }
  for (const [id, cost] of Object.entries(stock)) expect(salePrices[id]).toBeLessThan(cost);
  for (const [id, cost] of Object.entries(recipes)) {
    const value = (table) => Object.entries(cost).reduce((total, [key, n]) => total + n * table[key], 0);
    expect(salePrices[id]).toBeGreaterThan(value(salePrices));
    if (Object.keys(cost).every((key) => stock[key])) expect(salePrices[id]).toBeLessThan(value(stock));
  }
});

test('Sela pays on accepting and returning each milestone once. Wildlife offers loot only', () => {
  expect(p.marks).toBe(0);
  expect(play('use').marks).toBe(12);
  expect(play('use').marks).toBe(12);
  const hare = world.foes.downs[0];
  Object.assign(p, { zone: 'downs', x: hare.x, z: hare.z, hares: 1 });
  world.hit(p, hare, hare.hp, now, 'attack');
  expect(p).toMatchObject({ marks: 12, stage: 2, bag: { hide: 1 } });
  near('Sela');
  expect(play('use').marks).toBe(36);
  expect(play('use').marks).toBe(36);
  p.stage = 4;
  expect(play('use').marks).toBe(96);
  expect(play('use').marks).toBe(96);
});

test('trade tickets are private, owner-specific, single-use and expire on leaving a stall', () => {
  play('use');
  const purchase = order();
  play('use', {}, 'b');
  const b = world.characters.get('b');
  near('Nim', b);
  const state = world.play('b', idle, (now += 125)).state;
  expect(JSON.stringify(state)).not.toContain(purchase.ticket);
  for (const member of [...state.party, ...state.looks]) {
    expect(member).not.toHaveProperty('marks');
    expect(member).not.toHaveProperty('trade');
  }
  expect(play('buy', purchase, 'b').marks).toBe(12);
  expect(play('buy', purchase)).toMatchObject({ marks: 6, bag: { Tonic: 2 } });
  expect(play('buy', purchase)).toMatchObject({ marks: 6, bag: { Tonic: 2 } });
  const old = order();
  near('Sela');
  expect(play('buy', old).marks).toBe(6);
  near('Nim');
  expect(play('buy', old).marks).toBe(6);
  expect(b.bag.Tonic).toBe(1);
});

test('buy in bulk, craft at Vey, sell to another stall and keep other stock intact', () => {
  play('use');
  expect(play('buy', order('Nim', 'reed', 4))).toMatchObject({ marks: 0, bag: { reed: 4 } });
  near('Vey');
  play('Tonic');
  play('Tonic');
  expect(play('sell', order('Daro', 'Tonic', 2))).toMatchObject({ marks: 6, bag: { Tonic: 1, reed: 0 } });
  p.bag.hide = 2;
  p.bag.reed = 1;
  near('Vey');
  play('Coat');
  expect(play('sell', order('Kes', 'Coat'))).toMatchObject({ marks: 14, bag: { Coat: 0 } });
});

test('unknown stock, insufficient funds, full pack, duplicates and missing quantities never debit or deliver', () => {
  expect(play('buy', order()).marks).toBe(0);
  p.marks = 200;
  play('buy', order('Nim', 'hide'));
  play('buy', { ...order(), merchant: 'Daro', item: 'ore' });
  play('sell', order('Daro', 'Tonic', 2));
  play('buy', order('Kes', 'Boots', 2));
  p.storage.Boots = 1;
  play('buy', order('Kes', 'Boots'));
  play('sell', order('Kes', 'Boots'));
  p.bag.hide = 18;
  play('buy', order('Nim', 'reed', 2));
  expect(p).toMatchObject({ marks: 200, storage: { Boots: 1 } });
  expect(p.bag).toEqual({ Tonic: 1, hide: 18 });
  expect(play('buy', order('Kes', 'Coat')).marks).toBe(140);
  p.bag.hide = 0;
  expect(play('buy', order('Kes', 'Coat')).marks).toBe(140);
  expect(p.bag.Coat).toBe(1);
});

test('a piece equipped in another job stays protected until removed', () => {
  p.bag.Boots = 1;
  build(p).outfit.feet = 'Boots';
  near('Orrin');
  play('Cinder');
  const sell = order('Daro', 'Boots');
  expect(play().trade.worn.Boots).toEqual(['Bulwark']);
  expect(play('sell', sell).marks).toBe(0);
  near('Orrin');
  play('Bulwark');
  play('equip', { slot: 'feet', item: '' });
  expect(play('sell', order('Nim', 'Boots')).marks).toBe(12);
});

test.each([
  { item: '__proto__' },
  { merchant: 'constructor' },
  { item: 'BellPin' },
  { item: 'Knife' },
  { item: 'TrainingBow' },
  { ticket: '' },
  { amount: 0 },
  { amount: 1.2 },
  { amount: 29 },
  { amount: '1' },
  { price: 1 },
  { owner: 'b' },
  { marks: 20 }
])('rejects forged orders %j', (data) => {
  const result = world.play('a', { ...idle, action: 'sell', ...order(), ...data }, (now += 125));
  expect(result.status).toBe(400);
  expect(p.bag.Tonic).toBe(1);
  expect(p.marks).toBe(0);
});
