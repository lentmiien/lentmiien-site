const { World } = require('../../../services/bellward/world');
const { jobs, zones } = require('../../../services/bellward/catalog');

let world, now;
const idle = { x: 0, z: 0, action: '' };
const play = (id, action = '', x = 0, z = 0) => world.play(id, { action, x, z }, now).state;
function step(id = 'a', ...args) {
  now += 250;
  return play(id, ...args);
}
const actor = (id) => world.characters.get(id);
const place = (id, zone, x, z) => Object.assign(actor(id), { zone, x, z });
beforeEach(() => {
  world = new World({ roll: () => 25 });
  now = 10000;
  play('a');
});

test('eight simultaneous friends, no duplicate slots, stale departure and private return', () => {
  for (let i = 1; i < 8; i++) play(String(i));
  expect(world.play('ninth', idle, now).status).toBe(409);
  expect(world.play('a', idle, now).status).toBe(429);
  const { party } = step('a', 'use');
  expect(party).toHaveLength(8);
  expect(Object.keys(party[0])).toEqual(['id', 'job', 'zone', 'hp', 'level', 'x', 'z', 'mp', 'maxHp', 'maxMp']);
  now += 8000;
  expect(play('ninth').party).toHaveLength(1);
  expect(play('a').me.stage).toBe(1);
});

test('appearance stays with the player and is shared only in the same field', () => {
  const { me: b } = play('b');
  expect(b.look).toBe('lookCopper');
  const changed = step('a', 'lookNight');
  expect(changed.me.look).toBe('lookNight');
  expect(play('b').looks).toContainEqual(expect.objectContaining({ id: changed.me.id, look: 'lookNight' }));
  expect(step('a', 'lookBeard').me.look).toBe('lookNight');
  place('a', 'downs', 0, 60);
  now += 1000;
  expect(step('a', 'lookBeard').me.look).toBe('lookNight');
  const distant = play('b');
  expect(distant.looks.map((other) => other.look)).toEqual([b.look]);
  expect(distant.party.find((member) => member.id === changed.me.id)).toEqual({
    id: changed.me.id,
    job: changed.me.job,
    level: changed.me.level,
    zone: 'downs',
    hp: changed.me.hp
  });
});

test.each([
  null,
  {},
  [],
  { ...idle, x: Infinity },
  { ...idle, z: 2 },
  { ...idle, owner: 'a' },
  { ...idle, action: 'constructor' },
  { ...idle, action: 'lookOwner' },
  { ...idle, look: 'lookNight' },
  { ...idle, walk: 1 },
  { ...idle, target: 'downs-0-1' },
  { ...idle, action: 'attack', target: 'downs-0-1:1' },
  { ...idle, action: 'skill', target: 'downs-0-12345678910' },
  { ...idle, action: 'attack', target: 2 },
  { ...idle, rate: 1000 }
])('rejects invalid input %j', (body) => {
  expect(world.play('b', body, now).status).toBe(400);
  expect(actor('b')).toBeUndefined();
});

test('movement is bounded, respects obstacles and cannot enter unfinished zones', () => {
  place('a', 'city', 0, 5);
  const p = step('a', '', 1, 1).me;
  expect(Math.hypot(p.x, p.z - 5)).toBeCloseTo(1.5);
  place('a', 'city', 6, 0);
  for (let i = 0; i < 18; i++) step('a', '', 0, -1);
  expect(actor('a').z).toBeGreaterThan(-7);
  place('a', 'city', 32, 0);
  expect(step('a', 'use').me.message).toMatch(/closed/);
  expect(step('a', '', 1).me.x).toBeLessThan(33);
  for (const [zone, data] of Object.entries(zones)) {
    for (const trail of data.sites.filter((s) => s.kind === 'trail')) {
      place('a', zone, trail.x, trail.z);
      expect(step('a', 'use').me.zone).toBe(trail.to || zone);
    }
  }
});

test('shared kill credits only nearby characters, even when not attacking', () => {
  for (const id of ['b', 'c', 'd']) play(id);
  for (const id of ['a', 'b', 'c', 'd']) {
    now += 250;
    place(id, 'city', 0, 2);
    play(id, 'use');
  }
  const hare = world.foes.downs[0];
  hare.wait = now + 3000;
  place('a', 'downs', hare.x, hare.z + 1.8);
  place('b', 'downs', hare.x + 12, hare.z);
  place('c', 'downs', hare.x + 12.1, hare.z);
  place('d', 'city', hare.x, hare.z);
  step('a', 'skill');
  for (let i = 0; i < 8; i++) step();
  for (const id of ['a', 'b']) {
    expect(actor(id)).toMatchObject({ hares: 1, xp: { Bulwark: 60 } });
    expect(actor(id).bag).not.toHaveProperty('hide');
    expect(world.snapshot(actor(id), now).loot.open).toHaveLength(1);
  }
  for (const id of ['c', 'd']) expect(world.snapshot(actor(id), now).loot.open).toHaveLength(0);
  for (const id of ['c', 'd']) expect(actor(id)).toMatchObject({ hares: 0, xp: { Bulwark: 0 } });
});

test.each(['wood', 'rise'])(
  '%s hares pay normal EXP and loot without advancing the Downs investigation',
  (zone) => {
    step('a', 'use');
    const hare = world.foes[zone].find((enemy) => enemy.name === 'Tuft hare');
    hare.wait = Infinity;
    place('a', zone, hare.x, hare.z + 1.6);
    step('a', 'skill');
    for (let i = 0; i < 8; i++) step();
    expect(actor('a')).toMatchObject({ stage: 1, hares: 0, xp: { Bulwark: 100 }, bag: { hide: 1 } });
  }
);

test('different players can resonate, same ability cannot be spammed', () => {
  play('b');
  for (const id of ['a', 'b']) place(id, 'wood', 0, -35);
  step('a', 'skill');
  expect(play('b', 'skill').me.message).toMatch(/Resonance/);
  expect(step('b', 'skill').me.message).toMatch(/recharging/);
  expect(world.foes.wood[3].hp).toBe(83);
});

test('job levels persist separately, healing is local and change requires trainer', () => {
  expect(step('a', 'Cantor').me.job).toBe('Bulwark');
  place('a', 'city', -7, 2);
  actor('a').xp.Bulwark = 240;
  for (const job of Object.keys(jobs)) expect(step('a', job).me.job).toBe(job);
  expect(step('a', 'Cantor').me.level).toBe(1);
  play('b');
  place('b', 'city', -6, 2);
  actor('b').hp = 10;
  step('a', 'skill');
  expect(actor('b').hp).toBeGreaterThanOrEqual(34);
  expect(step('a', 'Bulwark').me.level).toBe(2);
});

test.each([3, 9])('Refrain heals within nine metres without pulling a peaceful target %i m away', (range) => {
  place('a', 'city', -6, 2);
  step('a', 'Cantor');
  play('b');
  play('c');
  place('a', 'downs', 1.15, 59.8 - range);
  for (const id of ['b', 'c']) {
    place(id, 'downs', actor('a').x + (id === 'b' ? 9 : 9.01), actor('a').z);
    actor(id).hp = 12;
    actor(id).regen = Infinity;
  }
  const hare = world.foes.downs[0];
  hare.wait = Infinity;
  const next = world.play('a', { ...idle, action: 'skill', target: hare.key }, now + 250).state;
  expect(next.me.target).toBeNull();
  expect(hare.focus).toBeNull();
  expect(actor('b').hp).toBe(36);
  expect(actor('c').hp).toBe(12);
  expect(next.events).toContainEqual(
    expect.objectContaining({ action: 'heal', target: actor('b').id, amount: 24 })
  );
});

test('solo opening through the Hart and one-time reward with crafted kit', () => {
  step('a', 'use');
  for (const hare of world.foes.downs.slice(0, 3)) {
    place('a', 'downs', hare.x, hare.z);
    step('a', 'attack');
    for (let i = 0; i < 31; i++) step();
  }
  expect(actor('a').stage).toBe(2);
  for (const [x, z] of [
    [6, 54],
    [21, 31],
    [-12, -48]
  ]) {
    place('a', 'downs', x, z);
    step('a', 'use');
    expect(step('a', 'use').me.message).toMatch(/Regrowing/);
  }
  expect(step('a', 'Coat').me.bag.Coat).toBeUndefined();
  place('a', 'city', 7, 2);
  expect(step('a', 'Coat').me.bag.Coat).toBe(1);
  expect(step('a', 'Sabre').me.bag).toMatchObject({ Sabre: 1, ore: 0, hide: 0, reed: 0 });
  expect(step('a', 'Tonic').me.bag.Tonic).toBe(1);
  expect(actor('a').training.Bulwark.outfit).toEqual({ weapon: 'TrainingSabre' });
  for (const [slot, item] of [
    ['body', 'Coat'],
    ['weapon', 'Sabre']
  ]) {
    const { me } = world.play('a', { ...idle, action: 'equip', slot, item }, (now += 250)).state;
    expect(me.kit.outfit[slot]).toBe(item);
  }
  place('a', 'city', 0, 2);
  expect(step('a', 'use').me.stage).toBe(3);
  place('a', 'wood', 0, -35);
  for (let i = 0; i < 84; i++) step('a', i % 36 === 0 ? 'skill' : i === 30 ? 'tonic' : '');
  expect(actor('a').stage).toBe(4);
  place('a', 'city', 0, 2);
  expect(step('a', 'use').me).toMatchObject({ stage: 5, pin: true });
  expect(step('a', 'use').me.stage).toBe(5);
});

test('a defeat returns the player home, and fallen enemies respawn', () => {
  place('a', 'wood', 0, -35);
  actor('a').hp = 1;
  step('a', 'attack');
  expect(step().me.zone).toBe('room');
  place('a', 'downs', 1.15, 60);
  step('a', 'skill');
  for (let i = 0; i < 16; i++) step();
  expect(world.foes.downs[0].hp).toBeLessThanOrEqual(0);
  now += 22000;
  expect(play('a').enemies).toHaveLength(zones.downs.spawns.length - 1);
  now += 40000;
  const refreshed = play('a');
  expect(refreshed.enemies).toHaveLength(zones.downs.spawns.length);
  expect(refreshed.enemies[0]).toMatchObject({ key: 'downs-0-2', hp: 30, phase: 'roam', focus: null });
  expect(
    world.play('a', { ...idle, action: 'attack', target: 'downs-0-1' }, now + 250).state.me.target
  ).toBeNull();
});

test('a clear north road leads to the pasture, rise and wood and back', () => {
  for (const [direction, destination] of [
    [-1, 'downs'],
    [-1, 'rise'],
    [-1, 'wood'],
    [1, 'rise'],
    [1, 'downs'],
    [1, 'city']
  ]) {
    const origin = actor('a').zone;
    for (let i = 0; i < 102 && actor('a').zone === origin; i++) step('a', '', 0, direction);
    expect(actor('a').zone).toBe(destination);
    expect(step().me.zone).toBe(destination);
  }
});

test('Pell accepts one moth silk once, and Flashfire hits clustered moths', () => {
  place('a', 'city', -7, 2);
  step('a', 'Cinder');
  place('a', 'downs', -5, 63);
  expect(step('a', 'use').me.thread).toBe('active');
  place('a', 'wood', -11, 21);
  const { events } = step('a', 'skill');
  const flash = events.find((e) => e.action === 'cast' && e.skill === 'skill');
  expect(flash).toBeDefined();
  expect(events).toContainEqual(
    expect.objectContaining({ action: 'splash', skill: 'skill', primary: flash.target, amount: 15 })
  );
  expect(world.foes.wood[1].hp).toBe(55);
  actor('a').bag.silk = 2;
  place('a', 'downs', -5, 63);
  expect(step('a', 'use').me.thread).toBe('done');
  expect(step('a', 'use').me.bag).toMatchObject({ silk: 1, Tonic: 3 });
});

test('all eight starting lanes have a clear path along the north road', () => {
  const owners = Array.from('abcdefgh');
  owners.slice(1).forEach((id) => play(id));
  for (let i = 0; i < 27; i++) {
    now += 250;
    for (const id of owners) play(id, '', 0, -1);
  }
  now += 250;
  const positions = new Set();
  for (const id of owners) {
    const { me } = play(id, 'use');
    expect(me.zone).toBe('downs');
    positions.add([me.x, me.z].join(','));
  }
  expect(positions.size).toBe(8);
});
