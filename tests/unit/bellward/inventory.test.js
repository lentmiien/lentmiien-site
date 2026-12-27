const { World } = require('../../../services/bellward/world');
const { equipment, jobs, recipes, zones, medicines } = require('../../../services/bellward/catalog');
const { stats, full, rules, award } = require('../../../services/bellward/inventory');

let world, p, friend, now;
const idle = { x: 0, z: 0, action: '' };
const day = 24 * 60 * 60 * 1000;
const position = (who, zone, at) => Object.assign(who, { zone, x: at.x, z: at.z });
const inn = zones.city.sites.find((s) => s.kind === 'inn');

function act(action = '', data = {}, who = 'a', ms = 125) {
  const response = world.play(who, { ...idle, action, ...data }, (now += ms));
  expect(response.status).toBe(200);
  return response.state;
}
const wear = (slot, item) => act('equip', { slot, item }).me;
const move = (action, item, amount = 1) => act(action, { item, amount }).me;
const standAt = (name) =>
  position(
    p,
    'city',
    zones.city.sites.find((site) => site.name === name)
  );

function room(who = p) {
  position(who, 'city', inn);
  const state = act('use', {}, who === p ? 'a' : 'b');
  expect(state.me.zone).toBe('room');
  return state;
}

beforeEach(() => {
  world = new World({ draw: (min) => min, roll: () => 25 });
  now = 10000;
  act();
  act('', {}, 'b');
  [p, friend] = world.characters.values();
});

test.each(['down', 'quill', 'wax', 'Ether'])('a full pack can recover, store and withdraw %s at home', (item) => {
  p.bag = { hide: 20 };
  p.storage = { ore: 240 };
  expect(award(p, item, now)).toBe('extra');
  expect(move('recoverPack', item).bag[item]).toBeUndefined();
  expect(room(friend).me.extra).toBeUndefined();
  expect(room().me.extra.rows[0].item).toBe(item);
  act('discard', { item: 'hide' });
  expect(move('recoverPack', item).bag[item]).toBe(1);
  expect(move('store', item).bag[item]).toBe(1);
  // Make room for one ore in the pack to open one storage space.
  act('discard', { item: 'hide' });
  move('withdraw', 'ore');
  expect(move('store', item).storage[item]).toBe(1);
  expect(move('withdraw', item).bag[item]).toBe(1);
  expect(act('discard', { item }).me.bag[item]).toBe(0);
});

test('all recipes yield a named piece or consumable, all jobs have legal training kit and baseline options', () => {
  for (const [id, cost] of Object.entries(recipes)) {
    expect(Object.values(cost).every((n) => Number.isInteger(n) && n > 0)).toBe(true);
    if (!Object.values(medicines).some((m) => m.item === id)) expect(equipment[id]).toHaveProperty('category');
  }
  for (const job of Object.keys(jobs)) {
    const { outfit } = rules.training(job);
    for (const id of [outfit.weapon, 'Knife', 'Linen', 'Sandals', 'Horn', 'BellPin'])
      expect(rules.restriction(job, outfit, id)).toBe('');
  }
  for (const id of Object.keys(equipment)) {
    expect(Object.keys(jobs).some((job) => !rules.restriction(job, rules.training(job).outfit, id))).toBe(true);
  }
});

test('crafting never equips, and held gear, body and off-hand give the selected stats and appearance', () => {
  standAt('Vey');
  Object.assign(p.bag, { hide: 3, reed: 2, ore: 4 });
  for (const recipe of ['Coat', 'Sabre', 'Buckler']) {
    const { me, looks } = act(recipe);
    expect(me.bag[recipe]).toBe(1);
    expect(looks[0]).toMatchObject({ weapon: 'Sabre', tempered: false, body: undefined, offhand: undefined });
    expect(stats(p)).toMatchObject({ power: 7, defense: 0 });
  }
  wear('weapon', 'Sabre');
  wear('body', 'Coat');
  wear('offhand', 'Buckler');
  expect(stats(p)).toMatchObject({ power: 10, defense: 5 });
  expect(act('', {}, 'b').looks[0]).toMatchObject({
    weapon: 'Sabre',
    tempered: true,
    body: 'Coat',
    offhand: 'Buckler'
  });
  const next = wear('weapon', 'Knife');
  expect(next.reach).toBe(2.75);
  expect(stats(p)).toMatchObject({ power: 5, defense: 5, hp: 84 });
  expect(next.hp).toBeLessThanOrEqual(78);
  expect(act().looks[0]).toMatchObject({ weapon: 'Dirk', tempered: false, body: 'Coat' });
  expect(wear('weapon', '').kit.outfit.weapon).toBe('TrainingSabre');
  wear('body', '');
  expect(stats(p).defense).toBe(2);
});

test('all five slots influence real combat, no free heal or gear change under attack', () => {
  Object.assign(p.bag, { Boots: 1, Sabre: 1, Coat: 1, Horn: 1 });
  wear('body', 'Coat');
  wear('weapon', 'Sabre');
  wear('offhand', 'Primer');
  wear('charm', 'Horn');
  p.regen = Infinity;
  p.hp = 50;
  expect(wear('feet', 'Boots')).toMatchObject({ hp: 50, maxHp: 86 });
  expect(wear('feet', '').hp).toBe(50);
  wear('feet', 'Boots');
  p.hp = 40;
  expect(act('tonic').me.hp).toBe(78);
  const hare = world.foes.downs[0];
  position(p, 'downs', { x: hare.x, z: hare.z + 2 });
  hare.wait = Infinity;
  act('attack', { target: hare.key });
  act('', {}, 'a', 250);
  expect(hare.hp).toBe(18);
  expect(p.hp).toBe(77);
  expect(wear('body', '').message).toMatch(/Leave combat/);
  p.target = null;
  expect(wear('weapon', '').kit.outfit.weapon).toBe('Sabre');
});

test('slot, ownership, category, job-specific picks and paired weapons are enforced per job', () => {
  expect(wear('weapon', 'Sabre').kit.outfit.weapon).toBe('TrainingSabre');
  expect(wear('charm', 'BellPin').kit.outfit.charm).toBeUndefined();
  p.pin = true;
  expect(wear('charm', 'BellPin').maxHp).toBe(86);
  expect(wear('feet', 'Knife').kit.outfit.feet).toBeUndefined();
  Object.assign(p.bag, { Pick: 1, Bow: 1, Quiver: 1, Sabre: 1 });
  expect(wear('weapon', 'Bow').message).toMatch(/cannot use/);
  wear('weapon', 'Sabre');
  standAt('Orrin');
  act('Cinder');
  expect(wear('offhand', 'Pick').message).toMatch(/Cantor only/);
  act('Cantor');
  expect(wear('offhand', 'Pick').kit.outfit.offhand).toBe('Pick');
  act('Kestrel');
  expect(wear('offhand', 'Primer').message).toMatch(/one-handed/);
  expect(wear('offhand', 'Quiver').reach).toBe(11);
  expect(wear('weapon', 'Knife').kit.outfit).toEqual({ weapon: 'Knife' });
  expect(wear('offhand', 'Quiver').message).toMatch(/Requires/);
  wear('offhand', 'Primer');
  expect(wear('weapon', '').kit.outfit).toEqual({ weapon: 'TrainingBow' });
  expect(act('Bulwark').me.kit.outfit).toEqual({ weapon: 'Sabre', charm: 'BellPin' });
  expect(act('Cantor').me.kit.outfit.offhand).toBe('Pick');
});

test('gathering respects regrowth and delivers to the first available space, including temporary storage', () => {
  p.bag = { reed: 20 };
  const site = zones.downs.sites.find((s) => s.kind === 'node');
  position(p, 'downs', site);
  expect(act('use').me.message).toMatch(/reed sent to room/);
  expect(p.storage.reed).toBe(1);
  expect(act('use').me.message).toMatch(/Regrowing/);
  p.storage.reed = 240;
  const delivery = act('use', {}, 'a', 12000).me;
  expect(delivery.message).toContain('room extra space');
  expect(delivery.extra).toMatchObject({ total: 1, seconds: 86400 });
  expect(rules.count(p.bag)).toBe(20);
  expect(p.storage.reed).toBe(240);
  standAt('Vey');
  act('Tonic');
  expect(full(p)).toBe(false);
  position(p, 'downs', site);
  expect(act('use', {}, 'a', 12000).me.message).toBe('+1 reed');
  expect(rules.count(p.bag)).toBe(20);
});

test('Pell and Toll expand full bags once and their rewards fit after the upgrade', () => {
  p.bag = { reed: 19, silk: 1, Tonic: 0 };
  p.thread = 'active';
  position(p, 'downs', world.people.downs[0]);
  expect(act('use').me.message).toContain('+4 pack');
  act('use');
  expect(p.bag.Tonic).toBe(2);
  expect(p.marks).toBe(24);
  expect(rules.packLimit(p)).toBe(24);
  p.bag.reed += 3;
  p.survey = { heard: ['weir', 'salt', 'fen'], returned: false };
  standAt('Toll');
  expect(act('use').me.message).toContain('+4 pack');
  act('use');
  expect(rules.packLimit(p)).toBe(28);
  expect(p.marks).toBe(56);
  expect(rules.count(p.bag)).toBe(25);
});

test('private rooms share no coordinates, models, events, healing, buffs or storage', () => {
  p.bag.hide = 6;
  expect(move('store', 'hide').message).toMatch(/Enter/);
  expect(act('leave').me.zone).toBe('city');
  room();
  move('store', 'hide', 4);
  friend.hp = 8;
  friend.regen = Infinity;
  room(friend);
  friend.hp = 8;
  p.job = 'Cantor';
  p.hp = 15;
  act('skill');
  expect(friend.hp).toBe(8);
  p.job = 'Bulwark';
  p.xp.Bulwark = 640;
  act('shelter', {}, 'a', 1250);
  const other = act('', {}, 'b');
  expect(other.party[0]).toEqual({ id: p.id, job: 'Bulwark', zone: 'room', hp: p.hp, level: 3 });
  expect(other.looks.map((a) => a.id)).toEqual([friend.id]);
  expect(other.events).toEqual([]);
  expect(other.me.effects.guard).toBe(0);
  expect(other.me.storage).toEqual({});
  expect(act('withdraw', { item: 'hide', amount: 1 }, 'b').me.bag.hide).toBeUndefined();
  expect(p.storage.hide).toBe(4);
  expect(act('leave').me).toMatchObject({ zone: 'city', x: inn.x, z: inn.z });
  expect(act().me.storage).toBeUndefined();
  expect(move('withdraw', 'hide').bag.hide).toBe(2);
  room();
  expect(move('withdraw', 'hide', 2).bag.hide).toBe(4);
  position(
    p,
    'room',
    zones.room.sites.find((s) => s.kind === 'exit')
  );
  expect(act('use').me.zone).toBe('city');
});

test('transfers are atomic and putting away gear clears inactive outfits and prevents duplicate crafts', () => {
  p.bag.Sabre = 1;
  wear('weapon', 'Sabre');
  room();
  expect(move('store', 'Sabre').message).toMatch(/Unequip/);
  expect(move('store', 'Tonic', 2).message).toMatch(/unavailable/);
  expect(p.bag.Tonic).toBe(1);
  act('leave');
  standAt('Orrin');
  act('Kestrel');
  room();
  expect(move('store', 'Sabre').storage.Sabre).toBe(1);
  expect(act('leave').me.storedGear).toEqual(['Sabre']);
  const peer = act('', {}, 'b');
  expect(peer.me.storedGear).toBeUndefined();
  expect(JSON.stringify(peer)).not.toContain('storedGear');
  standAt('Orrin');
  expect(act('Bulwark').me.kit.outfit.weapon).toBe('TrainingSabre');
  standAt('Vey');
  Object.assign(p.bag, { hide: 1, ore: 2 });
  expect(act('Sabre').me.message).toMatch(/Already crafted/);
  expect(p.bag.ore).toBe(2);
  room();
  p.bag.reed = 16;
  expect(move('withdraw', 'Sabre').message).toMatch(/Pack is full/);
  expect(p.storage.Sabre).toBe(1);
  p.storage.silk = 239;
  expect(move('store', 'hide').message).toMatch(/storage is full/);
  expect(p.bag.hide).toBe(1);
});

test('overflow follows solo and shared awards, without giving other members capacity information', () => {
  p.bag.reed = 19;
  world.loot.add('ore', 'Copperback', [p], now);
  expect(p.storage.ore).toBe(1);
  p.storage.ore = 240;
  const enemy = world.foes.downs[0];
  position(p, 'downs', enemy);
  world.hit(p, enemy, 30, now, 'attack');
  expect(p.message).toContain('room extra space');
  expect(act().me.extra).toMatchObject({ total: 1, seconds: 86400 });
  expect(act().me.extra.rows).toBeUndefined();
  const dropped = now;
  world.loot.add('ore', 'Copperback', [p, friend], dropped);
  const status = act('', {}, 'a', 65000);
  expect(status.loot.results[0]).toMatchObject({ winner: p.id, delivery: 'extra' });
  expect(act('', {}, 'b').loot.results[0]).not.toHaveProperty('delivery');
  expect(move('recoverPack', 'hide').message).toMatch(/Enter/);
  expect(room().me.extra.rows).toEqual([
    { item: 'hide', count: 1, seconds: 86335 },
    { item: 'ore', count: 1, seconds: 86395 }
  ]);
  expect(move('recoverPack', 'hide').message).toMatch(/Pack is full/);
  expect(move('recoverRoom', 'ore').message).toMatch(/storage is full/);
  act('discard', { item: 'reed' });
  expect(move('recoverPack', 'hide').bag.hide).toBe(1);
  act('discard', { item: 'reed' });
  move('withdraw', 'ore');
  expect(move('recoverRoom', 'ore').storage.ore).toBe(240);
  expect(act().me.extra).toBeUndefined();
  expect(move('recoverRoom', 'ore').message).toMatch(/storage is full/);
});

test('extra space recovers the oldest items first and expires each at its own 24-hour boundary', () => {
  room();
  p.bag.reed = 19;
  p.storage.hide = 240;
  const start = now;
  for (const offset of [0, 500, 1500]) award(p, 'hide', start + offset);
  act('discard', { item: 'reed' }, 'a', 1600);
  expect(move('recoverPack', 'hide').extra.total).toBe(2);
  const before = act('', {}, 'a', start + day + 375 - now).me;
  expect(before.extra).toEqual({ total: 2, seconds: 1, rows: [{ item: 'hide', count: 2, seconds: 1 }] });
  expect(act().me.extra.total).toBe(1);
  expect(act('discard', { item: 'reed' }).me.expired).toBe(1);
  const response = act('recoverPack', { item: 'hide', amount: 1 }, 'a', start + day + 1500 - now).me;
  expect(response.expired).toBe(2);
  expect(response.extra).toBeUndefined();
  expect(response.bag.hide).toBe(1);
  expect(response.message).toMatch(/no longer/);
});

test('a sleeping world uses the actual loot deadline for extra space and prunes offline storage', () => {
  p.bag.reed = 19;
  p.storage.hide = 240;
  world.loot.add('ore', 'Copperback', [p, friend], now);
  act('', {}, 'b', day + 60000);
  expect(p.extra).toBeUndefined();
  expect(act().me.expired).toBe(1);
  expect(p.storage).toEqual({ hide: 240 });
  expect(p.bag.ore).toBeUndefined();
});

test('a large stack keeps its remaining deadlines through partial expiry and bulk recovery', () => {
  room();
  p.bag = { reed: 20 };
  p.storage = { hide: 240 };
  const start = now;
  for (let i = 0; i < 140; i++) award(p, 'ore', start + i * 12000);
  // An older catch-up tick might arrive after the latest settlement.
  award(p, 'ore', start - 1000);
  const first = act('', {}, 'a', day + 69 * 12000).me;
  expect(first.expired).toBe(71);
  expect(first.extra.rows).toEqual([{ item: 'ore', count: 70, seconds: 12 }]);
  for (let i = 0; i < 5; i++) act('discard', { item: 'reed' });
  const saved = move('recoverPack', 'ore', 5);
  expect(saved.bag.ore).toBe(5);
  expect(saved.extra.rows[0].seconds).toBe(72);
  expect(act('', {}, 'a', day).me.expired).toBe(136);
  expect(p.extra).toBeUndefined();
  expect(p.bag.ore).toBe(5);
});
