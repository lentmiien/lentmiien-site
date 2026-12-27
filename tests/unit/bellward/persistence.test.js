const { Company, CHECKPOINT_MS } = require('../../../services/bellward/company');
const { World, inn } = require('../../../services/bellward/world');
const { encode, decode } = require('../../../services/bellward/checkpoint');
const { award } = require('../../../services/bellward/inventory');
const { zones } = require('../../../services/bellward/catalog');
const { MemoryRepository } = require('../../helpers/bellwardRepository');

const idle = { x: 0, z: 0, action: '' };
const start = 100000;
let repository, company, now, log;
const open = () => new Company({ repository, now: () => now, log });
const play = (owner, action = '', options) => company.play(owner, { ...idle, action, ...options });
const target = ({ visit, job, level: from }) => ({ visit, job, from });
const reopen = async () => {
  await company.shutdown();
  company = open();
};
beforeEach(() => {
  now = start;
  repository = new MemoryRepository();
  log = { error: jest.fn(), notice: jest.fn() };
  company = open();
});
afterEach(async () => {
  jest.useRealTimers();
  await company.shutdown();
});

test('a clean restart retains only durable owner data and an invalid position recovers at home', async () => {
  await play('one', 'use');
  await play('two');
  const p = company.world.characters.get('one');
  Object.assign(p, {
    alias: '森',
    look: 'lookNight',
    zone: 'room',
    x: 0,
    z: 1,
    hp: 41,
    mp: 13,
    marks: 123,
    bag: { Coat: 1 },
    storage: { Ether: 2 },
    pin: true,
    stage: 5,
    hares: 2,
    survey: { heard: ['fen'], returned: false },
    stair: 'done',
    mere: { oil: true, north: true, east: false, done: false },
    errands: { reeds: 1, moth: 'return' },
    net: 'raised',
    signal: 'rung',
    flock: 'hunting',
    thread: 'done',
    harvest: { 'downs/brook': now + 12000 },
    cooldowns: { 'Bulwark/skill': now + 9000 },
    offer: { ticket: 'private-ticket' },
    target: 1
  });
  p.xp.Kestrel = 125;
  p.xp.Bulwark = 240;
  p.training.Bulwark.outfit.body = 'Coat';
  p.training.Bulwark.index = 2;
  p.training.Bulwark.sets[2][1] = 'loot';
  const oldVisit = p.visit;
  await reopen();
  expect(repository.row.payload).not.toContain('private-ticket');
  expect(repository.row.payload).not.toContain(oldVisit);
  const desk = await company.players('one');
  expect(desk.players[0]).toMatchObject({ id: 1, online: false, self: true, marks: 123 });
  expect(desk.players[0].visit).not.toBe(oldVisit);
  expect(desk.players[1]).toMatchObject({ id: 2, online: false, self: false, marks: 0 });
  now += 1000;
  const { me, party } = (await play('one')).state;
  expect(party).toHaveLength(1);
  expect(me).toMatchObject({
    id: 1,
    alias: '森',
    look: p.look,
    zone: 'room',
    home: 'city',
    x: 0,
    z: 1,
    hp: 41,
    mp: 13,
    kit: p.training.Bulwark,
    target: null,
    storage: p.storage,
    xp: p.xp,
    stage: 5,
    hares: 2,
    pin: true,
    errands: p.errands,
    mere: p.mere,
    stair: 'done',
    thread: 'done',
    net: p.net,
    signal: p.signal,
    flock: p.flock,
    survey: p.survey,
    cooldowns: { skill: 8 }
  });
  const other = (await play('two')).state;
  expect(other.me).toMatchObject({ id: 2, marks: 0, stage: 0 });
  expect(other.party[0]).not.toHaveProperty('home');
  const moved = JSON.parse(repository.row.payload);
  moved.characters[0][1].x = 1e5;
  moved.characters[0][1].home = 'gone';
  const safe = decode(JSON.stringify(moved), now).characters.get('one');
  expect(safe).toMatchObject({ zone: 'room', home: 'city', x: 0, z: 0.95, marks: 123 });
});

test('only entering an inn updates the shared private room exit and defeat destination', () => {
  const door = { kind: 'inn', name: 'Your room', x: 0, z: 7 };
  zones.village = { ...zones.city, name: 'Second settlement', sites: [door] };
  try {
    let world = new World();
    const act = (action) => world.play('one', { ...idle, action }, (now += 125)).state.me;
    act('');
    const p = world.characters.get('one');
    const defeat = (who) => {
      Object.assign(who, { zone: 'downs', hp: 1, mp: 0, target: 0 });
      world.strike('downs', world.foes.downs[0], who, now);
    };
    defeat(p);
    expect(act('leave')).toMatchObject({ zone: 'city', x: inn('city').x, z: inn('city').z });
    Object.assign(p, { zone: 'village', x: 0, z: 1, storage: { hide: 4 }, marks: 30 });
    expect(act('use').home).toBe('city');
    p.z = door.z;
    expect(act('use')).toMatchObject({ zone: 'room', home: 'village', storage: { hide: 4 } });
    expect(act('leave')).toMatchObject({ zone: 'village', z: 7 });
    world = decode(encode(world), now);
    defeat(world.characters.get('one'));
    expect(act('')).toMatchObject({
      zone: 'room',
      home: 'village',
      hp: 78,
      mp: 30,
      marks: 30,
      target: null,
      storage: { hide: 4 }
    });
    expect(act('leave')).toMatchObject({ zone: 'village', x: 0, z: 7 });
    expect(world.play('one', { ...idle, action: 'leave', home: 'city' }, now + 125).status).toBe(400);
    expect(world.play('two', idle, now).state.me.home).toBe('city');
  } finally {
    delete zones.village;
  }
});

test('lost process after a kill or vote preserves original membership, timers and only one award', async () => {
  await play('a');
  await play('b');
  const world = company.world;
  const enemy = world.foes.downs[0];
  for (const p of world.party) Object.assign(p, { zone: 'downs', x: enemy.x, z: enemy.z });
  world.roll = () => 25;
  world.hit(world.party[0], enemy, 1000, now, 'attack');
  const [id] = world.loot.open.keys();
  now += 125;
  const vote = (await play('b', 'roll', { drop: id })).state.loot.open[0];
  expect(vote.choices[1].roll).toBeGreaterThan(0);
  // New runtime from the last acknowledged write, without a shutdown flush.
  company = open();
  now += 1000;
  const a = (await play('a', 'pass', { drop: id })).state;
  expect(a.loot.open[0].choices[1]).toEqual(vote.choices[1]);
  expect(a.me.xp.Bulwark).toBe(60);
  expect(a.enemies.some((e) => e.id === 0)).toBe(false);
  expect((await play('c', 'roll', { drop: id })).status).toBe(404);
  await reopen();
  now = start + 60000;
  expect((await play('c')).state.loot).toEqual({ open: [], results: [] });
  expect(company.world.foes.downs[0].key).toBe('downs-0-2');
  expect(company.world.characters.get('b').bag.hide).toBe(1);
  company = open();
  now += 1000;
  const b = (await play('b')).state;
  expect(b.loot.open).toEqual([]);
  expect(b.loot.results).toHaveLength(1);
  expect(b.loot.results[0]).toMatchObject({ id, winner: 2, score: vote.choices[1].roll });
  expect(b.me.bag.hide).toBe(1);
  expect((await play('a')).state.me.bag.hide).toBeUndefined();
});

test('extra space still expires per unit while maintenance is active', async () => {
  await play('a');
  const p = company.world.characters.get('a');
  Object.assign(p, { zone: 'room', bag: { hide: 20 }, storage: { reed: 240 } });
  award(p, 'ore', now);
  now += 3000;
  award(p, 'ore', now);
  const { epoch } = await company.status();
  const paused = await company.maintenance('admin', true);
  expect(paused.players[0].online).toBe(false);
  expect((await company.play('a', idle, epoch)).closed).toBe(true);
  await reopen();
  now = start + 86400000;
  expect((await company.status()).paused).toBe(true);
  expect((await play('a')).closed).toBe(true);
  await company.maintenance('admin', false);
  expect((await company.play('a', idle, epoch)).closed).toBe(true);
  expect((await play('a')).state.me).toMatchObject({ expired: 1, extra: { total: 1, seconds: 3 } });
});

test('offline gifts, level, reset and a friend’s loot survive reopening without reviving seats', async () => {
  await play('a', 'use');
  await play('b', 'use');
  const world = company.world;
  world.loot.add('hide', 'Tuft hare', world.party, now);
  const [id] = world.loot.open.keys();
  world.loot.choose(world.party[0], id, 'roll', now);
  await reopen();
  const modify = async (action, data) => {
    const { players } = await company.players('a');
    const result = await company.change('admin', action, { ...target(players[0]), ...data });
    expect(result.status).toBe(200);
    expect(result.state.players.every((p) => !p.online)).toBe(true);
  };
  await modify('level', { to: 5 });
  await modify('item', { item: 'ore', amount: 21 });
  await modify('marks', { amount: 30 });
  await reopen();
  expect((await company.players()).players[0]).toMatchObject({ level: 5, marks: 42 });
  expect(company.world.characters.get('a')).toMatchObject({ bag: { ore: 19 }, storage: { ore: 2 } });
  await modify('reset', { confirm: true });
  await reopen();
  now += 61000;
  expect((await play('b')).state.me).toMatchObject({ id: 2, stage: 1, marks: 12, bag: { hide: 1 } });
  const a = (await play('a')).state;
  expect(a.me).toMatchObject({ id: 1, zone: 'city', stage: 0, level: 1, marks: 0, hp: 78, mp: 30 });
  expect(a.me.bag).toEqual({ Tonic: 1 });
  expect(a.loot).toEqual({ open: [], results: [] });
});

test('movement coalesces and a trailing save covers the last step', async () => {
  jest.useFakeTimers();
  await play('a');
  for (let i = 1; i <= 10; i++) {
    now += 125;
    await play('a', '', { z: 1 });
  }
  expect(repository.row.revision).toBe(1);
  now += CHECKPOINT_MS;
  await jest.advanceTimersByTimeAsync(CHECKPOINT_MS);
  expect(repository.row.revision).toBe(2);
  expect(decode(repository.row.payload, now).characters.get('a').z).toBeGreaterThan(10);
});

test.each([false, true])(
  'no unconfirmed grant can leak to a concurrent read, lost acknowledgement = %s',
  async (committed) => {
    await play('a');
    const { players } = await company.players();
    const change = { ...target(players[0]), amount: 177 };
    const save = repository.save.bind(repository);
    jest.spyOn(repository, 'save').mockImplementationOnce(async (data) => {
      if (committed) await save(data);
      throw new Error('private details');
    });
    const results = await Promise.allSettled([company.change('admin', 'marks', change), company.players()]);
    expect(results.map((r) => r.reason.status)).toEqual([503, 503]);
    expect(JSON.stringify(log.error.mock.calls)).not.toContain('private details');
    now += 4000;
    expect((await play('a')).state.me.marks).toBe(committed ? 177 : 0);
    expect((await company.change('admin', 'marks', change)).status).toBe(404);
  }
);

test.each([
  (row) => {
    row.schemaVersion++;
  },
  (row) => {
    row.payload = '{';
  },
  (row, data, p) => {
    p.training.Bulwark.outfit.weapon = 'Coat';
  },
  (row, data, p) => {
    p.training.Bulwark.sets[0][0] = 'lampguard';
  },
  (row, data, p) => {
    p.marks = -1;
  },
  (row, data, p) => {
    p.bag = { ore: 21 };
  },
  (row, data, p) => {
    p.bag = { unknown: 1 };
  },
  (row, data, p) => {
    p.xp.Bulwark = 13701;
  },
  (row, data, p) => {
    p.job = 'constructor';
  },
  (row, data, p) => {
    p.alias = '<script>';
  },
  (row, data, p) => {
    p.errands = { reeds: 10 };
  },
  (row, data, p) => {
    p.last = start;
  },
  (row, data) => {
    data.characters.push(data.characters[0]);
  }
])('invalid checkpoint %# fails closed without a replacement', async (mutate) => {
  await play('a');
  await reopen();
  const row = repository.row;
  const raw = row.payload;
  const data = JSON.parse(raw);
  mutate(row, data, data.characters[0][1]);
  if (row.payload === raw) row.payload = JSON.stringify(data);
  const save = jest.spyOn(repository, 'save');
  await expect(play('a')).rejects.toMatchObject({ status: 503 });
  expect(log.error).toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
});

test('a failed pause never reports a successful save, and an acknowledged pause survives a new process', async () => {
  await play('a', 'use');
  const prior = repository.row;
  jest.spyOn(repository, 'save').mockRejectedValueOnce(new Error('Storage offline'));
  await expect(company.maintenance('admin', true)).rejects.toMatchObject({ status: 503 });
  await expect(play('b')).rejects.toMatchObject({ status: 503 });
  expect(repository.row).toBe(prior);
  expect(log.notice).not.toHaveBeenCalled();
  now += 4000;
  const saved = await company.maintenance('admin', true);
  expect(saved.paused).toBe(true);
  expect(saved.players).toHaveLength(1);
  await reopen();
  expect((await company.status()).paused).toBe(true);
  expect((await company.players()).players[0].marks).toBe(12);
});

test('a pause drains prior edits and fences later polls while a save is in flight', async () => {
  await play('a');
  const { players } = await company.players();
  const gift = company.change('admin', 'marks', { ...target(players[0]), amount: 42 });
  const closing = company.maintenance('admin', true);
  const late = play('b');
  expect((await gift).status).toBe(200);
  expect((await closing).players[0]).toMatchObject({ online: false, marks: 42 });
  expect((await late).closed).toBe(true);
  expect(repository.row.paused).toBe(true);
  expect(decode(repository.row.payload, now).characters.size).toBe(1);
});

test('the last known good save survives a simulation producing invalid data', async () => {
  await play('a');
  const prior = repository.row;
  company.world.characters.get('a').bag.ore = 2000;
  await expect(play('b')).rejects.toMatchObject({ status: 503 });
  expect(repository.row).toBe(prior);
  now += 4000;
  expect((await play('a')).state.me.bag).toEqual({ Tonic: 1 });
});
