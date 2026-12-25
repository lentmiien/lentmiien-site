const { World } = require('../../../services/bellward/world');
const { jobs, shortcuts } = require('../../../services/bellward/catalog');

let world, player, time;
const idle = { x: 0, z: 0, action: '' };
const trainer = { zone: 'city', x: -6, z: 2 };

function play(action, data = {}) {
  const result = world.play('a', { ...idle, action, ...data }, (time += 125));
  expect(result.status).toBe(200);
  return result.state.me;
}

beforeEach(() => {
  world = new World();
  time = 10000;
  play('');
  player = world.characters.get('a');
});

test.each([
  { action: 'equip', slot: '__proto__', item: 'Sabre' },
  { action: 'equip', slot: 'body', item: 4 },
  { action: 'equip', slot: 'body', item: '__proto__' },
  { action: 'equip', slot: 'body', item: 'Coat', job: 'Bulwark' },
  { action: 'use', item: 'ore' },
  { action: 'leave', room: 4 },
  { action: 'store', amount: 0, item: 'Tonic' },
  { action: 'store', item: 'Knife', amount: 1 },
  { action: 'withdraw', item: 'Tonic', amount: -1 },
  { action: 'withdraw', item: 'Tonic', amount: 1.5 },
  { action: 'withdraw', item: 'ore', amount: 241 },
  { action: 'recoverPack', amount: 1, item: 'ore', seconds: 86400 },
  { action: 'recoverRoom', item: 'ore', amount: NaN },
  { action: 'discard', item: 'Sabre' },
  { action: 'branch', first: 2 },
  { action: 'branch', first: false },
  { action: 'selectSet', set: 3 },
  { action: 'resetSet', set: '0' },
  { action: 'bind', set: -1, slot: 1, key: 'skill' },
  { action: 'bind', set: 0, slot: 10, key: 'tonic' },
  { action: 'bind', set: 0, slot: 1, key: ['tonic'] },
  { action: 'bind', set: 0, slot: 1, key: 'store' },
  { action: 'bind', set: 0, slot: 0.1, key: 'map' },
  { action: 'bind', set: 0, slot: 1, key: 'constructor' },
  { action: 'shelter', first: 0 },
  { action: 'bellRush', target: 'city--12' },
  { action: 'equip', slot: 'charm', item: 'Horn', owner: 'a' },
  { action: 'shelter', cooldown: 0 },
  { action: 'skill', damage: 1000 },
  { action: 'skill', level: 5 },
  { action: 'skill', mp: 0 },
  { action: 'skill', element: 'Fire' },
  { action: 'ether', amount: 99 },
  { action: 'rename', name: 'Iris', owner: 'a' },
  { action: 'rename', name: 'Iris', visit: 'a' },
  { action: 'use', errands: { reeds: 2 } },
  { action: 'raise', level: 7 }
])('rejects invalid command %j before joining or changing any character', (data) => {
  expect(world.play('other', { ...idle, ...data }, time + 125)).toEqual({ status: 400 });
  expect(world.characters.size).toBe(1);
  expect(player.bag).toEqual({ Tonic: 1 });
});

test('there are three independent sets of ten keys for each job, with a reset for the chosen set only', () => {
  const { kit } = play('');
  expect(kit.sets).toHaveLength(3);
  const base = JSON.parse(JSON.stringify(kit.sets));
  const keys = Object.keys(shortcuts).slice(0, 10);
  for (const [slot, key] of keys.entries()) play('bind', { set: 2, slot, key });
  const selected = play('selectSet', { set: 2 }).kit;
  expect(selected.index).toBe(2);
  expect(selected.sets).toEqual([base[0], base[1], keys]);
  Object.assign(player, trainer);
  for (const job of Object.keys(jobs).slice(1)) {
    const other = play(job).kit;
    expect(other.index).toBe(0);
    expect(other.sets.every((s) => s.length === 10)).toBe(true);
    play('bind', { set: 0, slot: 1, key: '' });
  }
  expect(play('Bulwark').kit.sets[2]).toEqual(keys);
  expect(play('bind', { set: 0, slot: 9, key: 'skill' }).kit.sets[0][9]).toBe('skill');
  const reset = play('resetSet', { set: 2 }).kit;
  expect(reset.sets[2]).toEqual(base[2]);
  expect(reset.sets[0][9]).toBe('skill');
  expect(play('Cantor').kit.sets[0][1]).toBe('');
});

test('job and level gate both shortcuts and direct actions. Path changes are local to Orrin', () => {
  const bind = { set: 0, slot: 9, key: 'shelter' };
  expect(play('branch', { first: 1 }).kit.first).toBe(0);
  expect(play('bind', bind).message).toMatch(/locked/);
  expect(play('shelter').effects.guard).toBe(0);
  player.xp.Bulwark = 640;
  expect(play('bind', bind).kit.sets[0][9]).toBe('shelter');
  expect(play('shelter').effects.guard).toBe(4);
  play('selectSet', { set: 2 });
  expect(play('shelter').message).toMatch(/recharging/);
  Object.assign(player, trainer);
  play('Cinder');
  player.xp.Cinder = 2400;
  expect(play('shelter').message).toMatch(/locked/);
  expect(play('bind', bind).message).toMatch(/locked/);
  expect(play('Bulwark').cooldowns.shelter).toBeGreaterThan(0);
  expect(play('branch', { first: 1 }).kit.sets[0][9]).toBe('');
  expect(play('shelter').message).toMatch(/locked/);
  expect(play('bind', { ...bind, key: 'bellRush' }).kit.sets[0][9]).toBe('bellRush');
  player.xp.Bulwark = 2400;
  expect(play('branch', { first: 0 }).kit.sets[0][9]).toBe('bellRush');
});

test('selecting another foe while engaged changes the attack, the same one toggles and a stale ID cannot redirect it', () => {
  const [a, b] = world.foes.downs;
  Object.assign(player, { zone: 'downs', x: 0, z: 58 });
  Object.assign(a, { x: 1, z: 60, wait: Infinity });
  Object.assign(b, { x: -1, z: 60, wait: Infinity });
  expect(play('attack', { target: a.key }).target).toBe(a.id);
  expect(play('attack', { target: b.key }).target).toBe(b.id);
  expect(play('attack', { target: 'downs-1-0' }).target).toBe(b.id);
  expect(play('attack', { target: b.key }).target).toBeNull();
});
