const { Company } = require('../../../services/bellward/company');
const { MAX_ZIP, backup, readBackup } = require('../../../services/bellward/backup');
const { levels } = require('../../../services/bellward/catalog');
const { MemoryRepository } = require('../../helpers/bellwardRepository');
const { archive: foreignZip } = require('../../../services/emberwake/backup');

const idle = { x: 0, z: 0, action: '' };
let repository, company, now, log;
const open = () => new Company({ repository, now: () => now, log });
const target = ({ visit, job, level: from }) => ({ visit, job, from });
const owner = 'test-one';

beforeEach(async () => {
  now = 100000;
  repository = new MemoryRepository();
  log = { error: jest.fn(), notice: jest.fn() };
  company = open();
  await company.play(owner, { ...idle, action: 'use' });
  await company.play('test-two', idle);
});
afterEach(() => company.shutdown());

test('paused ZIP restores both owners, level ten bindings, deadlines, damage and a pending lot across restart', async () => {
  const { characters, loot, party, foes } = company.world;
  const p = characters.get(owner);
  p.xp.Bulwark = levels.at(-1);
  p.training.Bulwark.sets[1][9] = 'citadel';
  Object.assign(p, {
    alias: '星のミラ',
    home: 'rookfast',
    storage: { Ether: 2 },
    hp: 41,
    hunt: 'rime',
    cooldowns: { 'Bulwark/citadel': now + 9000 },
    offer: { ticket: 'transient-ticket' }
  });
  Object.assign(foes.downs[0], { hp: 11, healAt: now + 30000 });
  Object.assign(foes.downs[1], { hp: 0, respawn: now + 60000 });
  loot.add('hide', 'Tuft hare', party, now);
  const [id] = loot.open.keys();
  loot.choose(p, id, 'roll', now);
  const roll = loot.open.get(id).members.get(p);
  const paused = await company.maintenance(owner, true);
  const { zip, savedAt } = await company.backup();
  const { payload, epoch } = repository.row;
  expect(savedAt).toBe(now);
  expect(zip.subarray(0, 4).toString('hex')).toBe('504b0304');
  expect(zip.includes(Buffer.from('bellward.json'))).toBe(true);
  expect(readBackup(zip, now).payload).toBe(payload);
  for (const key of [epoch, 'transient-ticket', p.visit, paused.players[0].visit])
    expect(zip.includes(Buffer.from(key))).toBe(false);
  const reset = await company.change(owner, 'reset', { ...target(paused.players[0]), confirm: true });
  expect(reset.state.players[0].level).toBe(1);
  expect((await company.restore(owner, zip, paused.revision)).status).toBe(409);
  expect(repository.row.payload).not.toBe(payload);
  now += 1000;
  const { state } = await company.restore(owner, zip, reset.state.revision);
  expect(repository.row).toMatchObject({
    paused: true,
    payload,
    savedAt: now,
    leaseUntil: 0,
    revision: reset.state.revision + 1
  });
  expect(repository.row.epoch).not.toBe(epoch);
  expect(state.players[0]).toMatchObject({ self: true, online: false, alias: p.alias, level: 10, hp: 41 });
  expect(state.players[1]).toMatchObject({ self: false, online: false, level: 1 });
  expect(state.players[1].visit).not.toBe(reset.state.players[1].visit);
  expect(JSON.stringify(state)).not.toContain(owner);
  expect((await company.backup()).zip.equals(zip)).toBe(true);
  await company.shutdown();
  company = open();
  expect((await company.play(owner, idle)).closed).toBe(true);
  expect(company.world.foes.downs[0]).toMatchObject({ hp: 11, healAt: 130000 });
  expect(company.world.foes.downs[1]).toMatchObject({ hp: 0, respawn: 160000 });
  expect(company.world.characters.get(owner)).toMatchObject({
    storage: { Ether: 2 },
    hunt: 'rime',
    stage: 1
  });
  await company.maintenance(owner, false);
  expect((await company.play(owner, idle, epoch)).closed).toBe(true);
  const restored = (await company.play(owner, idle)).state;
  expect(restored.me).toMatchObject({ home: 'rookfast', cooldowns: { citadel: 8 } });
  expect(restored.me.kit.sets[1][9]).toBe('citadel');
  expect(restored.loot.open[0]).toMatchObject({
    id,
    seconds: 59,
    choices: [
      { id: 1, roll },
      { id: 2, roll: null }
    ]
  });
  now = 161000;
  expect((await company.play('test-two', idle)).state.loot.results[0]).toMatchObject({
    id,
    winner: 1,
    score: roll
  });
  expect((await company.play(owner, idle)).state.me.bag.hide).toBe(1);
});

test('only one transfer can replace a revision and both operations bypass stale maintenance state', async () => {
  expect((await company.backup()).status).toBe(409);
  const { revision } = await company.maintenance(owner, true);
  const { zip } = await company.backup();
  const same = () => company.restore(owner, zip, revision);
  expect((await Promise.all([same(), same()])).map((r) => r.status)).toEqual([200, 409]);
  const second = open();
  try {
    await second.maintenance(owner, false);
    const row = repository.row;
    expect((await company.backup()).status).toBe(409);
    expect((await company.restore(owner, zip, row.revision)).status).toBe(409);
    expect(repository.row).toBe(row);
  } finally {
    await second.shutdown();
  }
});

test('tampered or foreign ZIPs and malformed saves are rejected without affecting the paused company', async () => {
  const { revision, players } = await company.maintenance(owner, true);
  const { zip } = await company.backup();
  const row = repository.row;
  const altered = (offset) => {
    const copy = Buffer.from(zip);
    copy[offset] ^= 1;
    return copy;
  };
  const wrong = (mutate) => {
    const data = JSON.parse(row.payload);
    mutate(data, data.characters[0][1]);
    return backup(JSON.stringify(data));
  };
  for (const invalid of [
    null,
    Buffer.alloc(0),
    Buffer.alloc(MAX_ZIP + 1),
    Buffer.from(row.payload),
    foreignZip(row.payload),
    zip.subarray(0, -1),
    Buffer.concat([zip, zip]),
    altered(8),
    altered(30),
    altered(120),
    altered(zip.length - 1),
    backup('['.repeat(24) + ']'.repeat(24)),
    backup(' ' + row.payload),
    backup(row.payload.replace('"serial":', '"serial":0,"serial":')),
    backup('[' + '[],'.repeat(131072) + '0]'),
    wrong((d) => {
      d.serial = Number.MAX_SAFE_INTEGER;
    }),
    wrong((d) => {
      d.spawns[0][3] = 9999999999;
    }),
    wrong((d, p) => {
      delete p.home;
    }),
    wrong((d) => d.spawns.pop()),
    wrong((d) => d.characters.push(d.characters[0])),
    wrong((d) => d.characters[0].push('unexpected')),
    wrong((d, p) => {
      p.home = 'wood';
    }),
    wrong((d, p) => {
      p.x = -9999;
    }),
    wrong((d, p) => {
      p.training.Bulwark.sets[1][0] = 'citadel';
    }),
    wrong((d, p) => {
      p.hunt = 'invalid';
    }),
    wrong((d, p) => {
      p.bag = { gold: 2 };
    }),
    wrong((d) => {
      d.writer = 'fake';
    })
  ]) {
    expect((await company.restore(owner, invalid, revision)).status).toBe(400);
    expect(repository.row).toBe(row);
  }
  expect((await company.players(owner)).players).toEqual(players);
  expect(log.error).not.toHaveBeenCalled();
  expect((await company.restore(owner, zip, revision)).status).toBe(200);
});

test.each([false, true])(
  'storage failure with write committed=%s closes the queue until the winner is reloaded',
  async (committed) => {
    const { players } = await company.maintenance(owner, true);
    const { zip } = await company.backup();
    const { state } = await company.change(owner, 'marks', { ...target(players[0]), amount: 33 });
    const write = repository.save.bind(repository);
    jest.spyOn(repository, 'save').mockImplementationOnce(async (input) => {
      if (committed) await write(input);
      throw new Error('Storage interrupted');
    });
    await expect(company.restore(owner, zip, state.revision)).rejects.toMatchObject({ status: 503 });
    await expect(company.players(owner)).rejects.toMatchObject({ status: 503 });
    expect(log.error).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(log.error.mock.calls)).not.toContain(owner);
    now += 3001;
    expect((await company.players(owner)).players[0].marks).toBe(committed ? 12 : 45);
    expect(repository.row.paused).toBe(true);
    expect(repository.save).toHaveBeenCalledTimes(1);
  }
);
