const express = require('express');
const path = require('node:path');
const pug = require('pug');
const { once } = require('node:events');
const { createBellwardRouter } = require('../../../routes/bellward');
const { Company } = require('../../../services/bellward/company');
const { MemoryRepository } = require('../../helpers/bellwardRepository');
let company;
jest.mock('../../../utils/logger', () => ({ notice: jest.fn(), warning: jest.fn(), error: jest.fn() }));
let server, origin, user, session, grant;
const token = 'a'.repeat(43);
const body = { action: '', x: 0, z: 0 };
function post(data = body, headers = {}) {
  return fetch(origin + '/play', {
    method: 'POST',
    body: JSON.stringify(data),
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token, ...headers }
  });
}
beforeEach(async () => {
  company = new Company({ repository: new MemoryRepository() });
  const app = express();
  app.set('views', path.resolve(__dirname, '../../../views'));
  app.set('view engine', 'pug');
  app.use((req, res, next) => {
    req.isAuthenticated = () => !!user && !!session;
    req.user = user;
    req.session = session;
    next();
  });
  const roleModel = {
    findOne: async (query) =>
      query.type === 'user' && grant
        ? { permissions: Array.isArray(grant) ? grant : ['bellward.world.play'] }
        : null
  };
  app.use('/closed', createBellwardRouter({ roleModel, company, maintenance: true }));
  app.use('/bellward', createBellwardRouter({ roleModel, company }));
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = 'http://127.0.0.1:' + server.address().port + '/bellward';
});
afterEach(async () => {
  await company.shutdown();
  await new Promise((resolve) => {
    server.close(resolve);
  });
});
beforeEach(() => {
  user = { _id: 'private-account-id-01', name: 'Example', type_user: 'user' };
  session = { csrfToken: token };
  grant = false;
});

test.each(['user', 'family', 'admin'])(
  'maintenance keeps the game, catalog and assets closed for %s',
  async (type) => {
    user.type_user = type;
    const closed = origin.replace('bellward', 'closed');
    const response = await fetch(closed + '/?maintenance=false');
    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toContain('no-store');
    const html = await response.text();
    expect(html).toContain('UNDER MAINTENANCE');
    expect(html).not.toContain('js/play.js');
    expect(html).not.toContain(token);
    for (const asset of [
      'catalog',
      'admin',
      'admin/players',
      'admin/panel.js',
      'js/play.js',
      'css/world.css',
      'assets/courier.glb',
      'assets/sea-of-hours.svg',
      'vendor/three.module.min.js'
    ]) {
      const result = await fetch(closed + '/' + asset);
      expect(result.status).toBe(503);
      await result.text();
    }
    expect((await fetch(closed + '/play', { method: 'POST' })).status).toBe(503);
    expect((await fetch(closed + '/admin/level', { method: 'POST' })).status).toBe(503);
  }
);
test('a game in maintenance keeps its listing without a play invitation', () => {
  const listing = pug.renderFile('views/games.pug', {
    games: [{ name: 'Bellward', href: '/bellward/', maintenance: true }]
  });
  expect(listing).toContain('Maintenance');
  expect(listing).toContain('Bellward under maintenance');
  expect(listing).toContain('/bellward/');
  expect(listing).not.toContain('Play now');
});
test.each(['user', 'family', 'admin'])('private game with no-store for %s', async (type) => {
  user.type_user = type;
  const response = await fetch(origin);
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toContain('no-store');
  expect(await response.text()).toContain(token);
  const map = await fetch(origin + '/assets/sea-of-hours.svg');
  expect(map.status).toBe(200);
  expect(map.headers.get('cache-control')).toContain('no-store');
  expect(map.headers.get('content-type')).toMatch(/image\/svg\+xml/);
  expect(await map.text()).toContain('Sea of Hours');
});
test('anonymous, per-user grant, revocation and lost session', async () => {
  user.type_user = 'visitor';
  user._id = 'guest';
  expect((await post()).status).toBe(403);
  const chart = () => fetch(origin + '/assets/sea-of-hours.svg', { method: 'HEAD' });
  expect((await chart()).status).toBe(403);
  grant = true;
  expect((await post()).status).toBe(200);
  expect((await chart()).status).toBe(200);
  grant = false;
  expect((await post()).status).toBe(403);
  expect((await chart()).status).toBe(403);
  session = null;
  expect((await post()).status).toBe(401);
  user = null;
  expect((await fetch(origin)).status).toBe(401);
  expect((await fetch(origin + '/assets/sea-of-hours.svg')).status).toBe(401);
});
test('checks method, origin, token, size, schema, ownership and pacing', async () => {
  expect((await fetch(origin + '/play')).status).toBe(404);
  expect((await fetch(origin + '/play', { method: 'POST' })).status).toBe(403);
  expect((await post(body, { 'X-CSRF-Token': 'wrong' })).status).toBe(403);
  expect((await post(body, { Origin: 'https://example.invalid' })).status).toBe(403);
  expect((await post({ ...body, action: 'x'.repeat(1024) })).status).toBe(413);
  expect((await post({ ...body, userId: 'second' })).status).toBe(400);
  expect((await post({ ...body, action: 'use' })).status).toBe(200);
  expect((await post()).status).toBe(429);
  user._id = 'second';
  const result = await (await post()).json();
  expect(result.me.stage).toBe(0);
  expect(result.party.map((p) => p.id)).toContain(result.me.id);
  expect(JSON.stringify(result)).not.toContain('private-account-id-01');
});

test('loot choices require the same scope, CSRF, schema and a server-owned membership', async () => {
  user._id = 'stranger';
  const vote = { ...body, action: 'roll', drop: '00000000-0000-4000-8000-000000000001' };
  expect((await post(vote, { 'X-CSRF-Token': '' })).status).toBe(403);
  expect((await post({ ...body, action: 'pass' })).status).toBe(400);
  expect((await post({ ...vote, roll: 100 })).status).toBe(400);
  expect((await post({ ...vote, player: 1 })).status).toBe(400);
  const unknown = await post(vote);
  expect(unknown.status).toBe(404);
  expect(await unknown.text()).not.toContain(vote.drop);
  const stranger = await (await post()).json();
  expect(stranger.loot).toEqual({ open: [], results: [] });
  user.type_user = 'visitor';
  expect((await post({ ...vote, action: 'pass' })).status).toBe(403);
});

test('trading requires the same session, authority, origin and server-issued offer', async () => {
  user._id = 'shopper';
  const sale = {
    ...body,
    action: 'sell',
    merchant: 'Nim',
    item: 'Tonic',
    amount: 1,
    ticket: '00000000-0000-4000-8000-000000000001'
  };
  expect((await post(sale, { 'X-CSRF-Token': '' })).status).toBe(403);
  expect((await post(sale, { Origin: 'https://example.invalid' })).status).toBe(403);
  expect((await post({ ...sale, price: 600 })).status).toBe(400);
  const result = await post(sale);
  expect((await result.json()).me).toMatchObject({ marks: 0, bag: { Tonic: 1 } });
  user.type_user = 'visitor';
  expect((await post(sale)).status).toBe(403);
  session = null;
  expect((await post(sale)).status).toBe(401);
});

test('the playtest invitation is for the same signed-in principals as the game', async () => {
  const policy = require('../../../services/bellward/policy');
  const req = { isAuthenticated: () => !!session, user };
  const role = { findOne: async () => null };
  const game = await policy.listing(req, role);
  expect(game).toMatchObject({ href: '/bellward/', maintenance: false });
  const html = pug.renderFile('views/games.pug', { games: [game] });
  expect(html).toContain('Playtest · 1–8 players');
  expect(html).toContain('Play Bellward');
  user.type_user = 'visitor';
  expect(await policy.listing(req, role)).toBeNull();
  user.type_user = 'admin';
  session = null;
  expect(await policy.listing(req, role)).toBeNull();
  for (const suffix of [
    '',
    '/catalog',
    '/js/training.js',
    '/assets/courier.glb',
    '/vendor/three.module.min.js'
  ]) {
    expect((await fetch(origin + suffix)).status).toBe(401);
  }
});

test('an incomplete account cannot enter, claim a seat or read assets via a role bundle', async () => {
  const { listing } = require('../../../services/bellward/policy');
  const req = { user, isAuthenticated: () => true };
  user.type_user = 'admin';
  delete user._id;
  expect(await listing(req, {})).toBeNull();
  expect((await post()).status).toBe(401);
  expect((await fetch(origin + '/assets/courier.glb')).status).toBe(401);
  user._id = 'incomplete';
  user.name = ' ';
  expect(await listing(req, {})).toBeNull();
  expect((await post()).status).toBe(403);
  expect((await fetch(origin + '/catalog')).status).toBe(403);
});

test('loadouts and storage enforce CSRF and private character scope even on the shared server', async () => {
  user._id = 'kit-owner';
  const command = { ...body, action: 'equip', slot: 'weapon', item: 'Knife' };
  const recover = { ...body, action: 'recoverRoom', item: 'ore', amount: 1 };
  for (const input of [
    command,
    recover,
    { ...body, action: 'rename', name: 'Moss' },
    { ...body, action: 'ether' },
    { ...body, action: 'bind', set: 1, slot: 3, key: 'skill' }
  ]) {
    expect((await post(input, { 'X-CSRF-Token': '' })).status).toBe(403);
    expect((await post({ ...input, userId: 'kit-owner' })).status).toBe(400);
  }
  const owner = await (await post(command)).json();
  expect(owner.me.kit.outfit.weapon).toBe('Knife');
  user._id = 'kit-visitor';
  const other = await (await post(recover)).json();
  expect(other.me.kit.outfit.weapon).toBe('TrainingSabre');
  expect(other.me).not.toHaveProperty('storage');
  expect(other.party.find((a) => a.id === owner.me.id)).not.toHaveProperty('kit');
  expect(other.looks.find((a) => a.id === owner.me.id).weapon).toBe('Dirk');
  expect(JSON.stringify(other)).not.toContain('kit-owner');
});

function promote(change, headers = {}) {
  return fetch(origin + '/admin/level', {
    method: 'POST',
    body: JSON.stringify(change),
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token, ...headers }
  });
}

test.each(['family', 'user'])(
  'a %s play grant alone cannot list, inspect or manage the playtest',
  async (type) => {
    const { listing } = require('../../../services/bellward/policy');
    user.type_user = type;
    const game = await listing({ isAuthenticated: () => true, user }, {});
    expect(pug.renderFile('views/games.pug', { games: [game] })).not.toContain('/bellward/admin');
    for (const suffix of ['', '/players', '/panel.js', '/panel.css']) {
      const response = await fetch(origin + '/admin' + suffix);
      expect(response.status).toBe(403);
      expect(response.headers.get('cache-control')).toContain('private, no-store');
      expect(await response.text()).not.toContain(token);
    }
    expect((await promote({ payload: '*'.repeat(2048) })).status).toBe(403);
    session = null;
    expect((await fetch(origin + '/admin/players')).status).toBe(401);
    expect((await promote({})).status).toBe(401);
  }
);

test('the private admin desk can raise an active courier but cannot join, forge stats or bypass revocation', async () => {
  const { listing } = require('../../../services/bellward/policy');
  user._id = 'hidden-playtester-key';
  const { me } = await (await post()).json();
  expect(me).not.toHaveProperty('visit');
  user = { _id: 'admin-key', name: 'Manager', type_user: 'admin' };
  const game = await listing({ isAuthenticated: () => true, user }, {});
  expect(pug.renderFile('views/games.pug', { games: [game] })).toContain('href="/bellward/admin"');
  const desk = await fetch(origin + '/admin');
  expect(desk.headers.get('cache-control')).toContain('no-store');
  const html = await desk.text();
  expect(html).toContain(token);
  expect(html).toContain('Saved couriers');
  expect(html).not.toContain('canvas');
  expect(html).not.toContain('googletagmanager');
  const read = async () => {
    const res = await fetch(origin + '/admin/players');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('no-store');
    const state = await res.json();
    expect(JSON.stringify(state)).not.toContain('hidden-playtester-key');
    return state.players.find((p) => p.id === me.id);
  };
  const p = await read();
  expect(p).toMatchObject({ job: 'Bulwark', level: 1, xp: 0, next: 240, hp: 78, mp: 30, power: 7 });
  for (const field of ['bag', 'kit', 'x', 'z', 'survey', 'stage', 'returnTo', 'storage'])
    expect(p).not.toHaveProperty(field);
  const request = { visit: p.visit, job: p.job, from: p.level, to: 7 };
  expect((await fetch(origin + '/admin/level')).status).toBe(404);
  for (const headers of [{ 'X-CSRF-Token': '' }, { Origin: 'https://example.invalid' }]) {
    expect((await promote(request, headers)).status).toBe(403);
  }
  expect((await promote({ ...request, data: 'x'.repeat(1100) })).status).toBe(413);
  expect((await promote(request, { 'Content-Type': 'text/plain' })).status).toBe(400);
  for (const bad of [
    [],
    {},
    { ...request, xp: 17 },
    { ...request, userId: 'hidden-playtester-key' },
    { ...request, visit: 1 },
    { ...request, visit: undefined },
    { ...request, job: '__proto__' },
    { ...request, from: '1' },
    { ...request, to: 11 },
    { ...request, to: 0 },
    { ...request, to: 1 },
    { ...request, to: true },
    { ...request, to: 3.1 },
    { ...request, to: '7' }
  ])
    expect((await promote(bad)).status).toBe(400);
  expect((await promote({ ...request, visit: '00000000-0000-4000-8000-000000000001' })).status).toBe(404);
  expect((await promote({ ...request, job: 'Cinder' })).status).toBe(409);
  expect(await read()).toEqual(p);
  const response = await promote(request);
  expect(response.status).toBe(200);
  const state = await response.json();
  expect(state.cap).toBe(10);
  expect(state.players.find((player) => player.id === p.id)).toMatchObject({
    xp: 5300,
    level: 7,
    maxHp: 138,
    hp: 138,
    mp: 54,
    power: 13,
    defense: 1
  });
  expect((await promote(request)).status).toBe(404);
  user.type_user = 'user';
  expect((await promote(request)).status).toBe(403);
  expect((await fetch(origin + '/admin/players')).status).toBe(403);
  user._id = 'hidden-playtester-key';
  const active = await (await post()).json();
  expect(active.me).toMatchObject({ level: 7, stage: 0, marks: 0, cooldowns: { lampguard: 0 } });
  expect(active.party.some((other) => other.id > me.id)).toBe(false);
});

test('both semantic grants are required and assignments are rechecked on each request', async () => {
  const { PLAY, MANAGE } = require('../../../services/bellward/policy');
  user.type_user = 'visitor';
  for (const [permissions, status] of [
    [[MANAGE], 403],
    [[PLAY], 403],
    [[PLAY, MANAGE], 200],
    [[], 403]
  ]) {
    grant = permissions;
    expect((await fetch(origin + '/admin/players')).status).toBe(status);
  }
});

function manage(action, data, headers = {}) {
  return fetch(origin + '/admin/' + action, {
    method: 'POST',
    body: JSON.stringify(data),
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token, ...headers }
  });
}

test.each(['item', 'marks', 'reset', 'maintenance'])(
  '%s is an authenticated, capability-scoped POST with strict CSRF and JSON limits',
  async (action) => {
    for (const role of ['user', 'family']) {
      user.type_user = role;
      expect((await manage(action, {})).status).toBe(403);
    }
    user.type_user = 'admin';
    expect((await fetch(origin + '/admin/' + action)).status).toBe(404);
    expect((await manage(action, {}, { 'X-CSRF-Token': '' })).status).toBe(403);
    expect((await manage(action, {}, { Origin: 'https://example.invalid' })).status).toBe(403);
    expect((await manage(action, { data: 'x'.repeat(1100) })).status).toBe(413);
    expect((await manage(action, { userId: user._id })).status).toBe(400);
    session = null;
    expect((await manage(action, {})).status).toBe(401);
  }
);

test('per-user playtest access alone cannot restart a courier or close the world', async () => {
  const { PLAY, MANAGE, MAINTAIN, RESET } = require('../../../services/bellward/policy');
  user.type_user = 'visitor';
  grant = [PLAY, MANAGE];
  expect((await fetch(origin + '/admin/players')).status).toBe(200);
  expect((await manage('reset', {})).status).toBe(403);
  expect((await manage('maintenance', { paused: true })).status).toBe(403);
  grant = [PLAY, MANAGE, RESET, MAINTAIN];
  expect((await manage('reset', {})).status).toBe(400);
  expect((await manage('maintenance', { paused: 'yes' })).status).toBe(400);
  grant = false;
  expect((await manage('marks', {})).status).toBe(403);
});

test('edits reject forgeries, duplicates and invalid quantities, including when the owner is online', async () => {
  user._id = 'friend';
  const friend = (await (await post()).json()).me;
  user._id = 'test-courier';
  user.type_user = 'admin';
  expect((await post({ ...body, action: 'use' })).status).toBe(200);
  const read = async () =>
    (await (await fetch(origin + '/admin/players')).json()).players.find((p) => p.self);
  const initial = await read();
  expect(initial).toMatchObject({ marks: 12, online: true });
  const target = ({ visit, job, level: from }) => ({ visit, job, from });
  const who = target(initial);
  for (const [action, params] of [
    ['item', { item: '__proto__', amount: 1 }],
    ['item', { item: 'Knife', amount: 1 }],
    ['item', { item: 'Coat', amount: 2 }],
    ['item', { item: 'reed', amount: 241 }],
    ['item', { item: 'ore', amount: -1 }],
    ['item', { item: 'ore', amount: '1' }],
    ['marks', { amount: 0 }],
    ['marks', { amount: 0.5 }],
    ['marks', { amount: 1000001 }],
    ['marks', { amount: 1, owner: 'second' }],
    ['reset', { confirm: false }],
    ['reset', { confirm: true, id: 2 }]
  ])
    expect((await manage(action, { ...who, ...params })).status).toBe(400);
  expect((await post({ ...body, action: 'reset', confirm: true })).status).toBe(400);
  expect(await read()).toEqual(initial);
  const results = await Promise.all([1, 2].map(() => manage('marks', { ...who, amount: 300 })));
  expect(results.map((r) => r.status).sort()).toEqual([200, 404]);
  expect((await read()).marks).toBe(312);
  const item = { ...target(await read()), item: 'Coat', amount: 1 };
  expect((await manage('item', item)).status).toBe(200);
  expect((await manage('item', item)).status).toBe(404);
  expect((await manage('item', { ...item, ...target(await read()) })).status).toBe(409);
  const reset = { ...target(await read()), confirm: true };
  expect((await manage('reset', reset)).status).toBe(200);
  expect((await manage('reset', reset)).status).toBe(404);
  const after = await (await fetch(origin + '/admin/players')).json();
  expect(after.players.find((p) => p.self)).toMatchObject({ marks: 0, online: true, id: initial.id });
  expect(after.players.find((p) => p.id === friend.id)).toMatchObject({ marks: 0, online: true, level: 1 });
});

test('runtime maintenance closes admission and assets, leaves the desk reachable and invalidates suspended tabs', async () => {
  const { listing } = require('../../../services/bellward/policy');
  user.type_user = 'admin';
  expect((await post()).status).toBe(200);
  const { epoch } = await (await fetch(origin + '/catalog')).json();
  for (const bad of [{ paused: 1 }, { paused: true, userId: 'other' }, [], null])
    expect((await manage('maintenance', bad)).status).toBe(400);
  const paused = await (await manage('maintenance', { paused: true })).json();
  expect(paused.paused).toBe(true);
  expect(paused.savedAt).toBeGreaterThan(0);
  expect(paused.players.every((p) => !p.online)).toBe(true);
  const card = await listing({ user, isAuthenticated: () => true }, {}, company);
  expect(card).toMatchObject({ maintenance: true, adminUrl: '/bellward/admin' });
  expect(pug.renderFile('views/games.pug', { games: [card] })).toContain('/bellward/admin');
  for (const suffix of [
    '/',
    '/catalog',
    '/assets/sea-of-hours.svg',
    '/js/play.js',
    '/vendor/three.module.min.js'
  ])
    expect((await fetch(origin + suffix)).status).toBe(503);
  for (const suffix of ['', '/players', '/panel.js', '/panel.css'])
    expect((await fetch(origin + '/admin' + suffix)).status).toBe(200);
  user.type_user = 'user';
  const refusal = await post();
  expect(refusal.status).toBe(503);
  expect(refusal.headers.get('X-Bellward-Maintenance')).toBe('1');
  expect((await manage('maintenance', { paused: false })).status).toBe(403);
  user.type_user = 'admin';
  const resumed = await (await manage('maintenance', { paused: false })).json();
  expect(resumed.paused).toBe(false);
  expect((await post(body, { 'X-Bellward-Epoch': epoch })).status).toBe(503);
  const current = await (await fetch(origin + '/catalog')).json();
  const joined = await (await post(body, { 'X-Bellward-Epoch': current.epoch })).json();
  expect(joined.party).toHaveLength(1);
  expect(joined.me.bag).toEqual({ Tonic: 1 });
});

const download = () => fetch(origin + '/admin/backup');
function upload(zip, revision, headers = {}) {
  return fetch(origin + '/admin/restore', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/zip',
      'X-CSRF-Token': token,
      'If-Match': '"' + revision + '"',
      ...headers
    },
    body: zip
  });
}

test('world export and restore independently require play, manage, maintain and the transfer grant', async () => {
  const { PLAY, MANAGE, MAINTAIN, EXPORT, RESTORE } = require('../../../services/bellward/policy');
  user.type_user = 'admin';
  const { revision } = await (await manage('maintenance', { paused: true })).json();
  const { zip } = await company.backup();
  for (const role of ['user', 'family', 'visitor']) {
    user.type_user = role;
    expect((await download()).status).toBe(403);
    expect((await upload(zip, revision)).status).toBe(403);
  }
  const required = [PLAY, MANAGE, MAINTAIN];
  for (const cap of required) {
    grant = [...required.filter((name) => name !== cap), EXPORT, RESTORE];
    expect((await download()).status).toBe(403);
    expect((await upload(zip, revision)).status).toBe(403);
  }
  grant = required;
  const panel = async () => (await fetch(origin + '/admin')).text();
  expect(await panel()).not.toContain('id="backups"');
  grant = [...required, EXPORT];
  expect(await panel()).not.toContain('id="archive"');
  expect((await download()).status).toBe(200);
  expect((await upload(zip, revision)).status).toBe(403);
  grant = [...required, RESTORE];
  expect(await panel()).not.toContain('id="download"');
  expect((await download()).status).toBe(403);
  expect((await upload(zip, revision)).status).toBe(200);
  grant = false;
  expect((await upload(zip, revision + 1)).status).toBe(403);
  user.type_user = 'admin';
  origin = origin.replace('bellward', 'closed');
  expect((await download()).status).toBe(503);
  expect((await upload(zip, revision + 1)).status).toBe(503);
  session = null;
  expect((await download()).status).toBe(401);
  expect((await upload(zip, revision)).status).toBe(401);
});

test('only maintenance can download the private ZIP or replace the current save and reopen is separate', async () => {
  user.type_user = 'admin';
  await post({ ...body, action: 'use' });
  expect((await download()).status).toBe(409);
  expect((await upload(Buffer.from('zip'), 1)).status).toBe(409);
  expect((await fetch(origin + '/admin/restore')).status).toBe(404);
  const { revision, players } = await (await manage('maintenance', { paused: true })).json();
  const saved = company.repository.row.payload;
  const res = await download();
  expect(res.status).toBe(200);
  expect(res.headers.get('cache-control')).toContain('private, no-store');
  expect(res.headers.get('content-type')).toBe('application/zip');
  expect(res.headers.get('content-disposition')).toMatch(
    /^attachment; filename="?bellward-[0-9TZ-]+\.zip"?$/
  );
  const zip = Buffer.from(await res.arrayBuffer());
  expect(zip.includes(Buffer.from(saved))).toBe(true);
  expect(zip.includes(Buffer.from(token))).toBe(false);
  const { visit, job, level: from } = players[0];
  const { revision: current } = await (await promote({ visit, job, from, to: 10 })).json();
  expect((await upload(zip, revision)).status).toBe(409);
  const restored = await upload(zip, current);
  expect(restored.status).toBe(200);
  expect(restored.headers.get('cache-control')).toContain('no-store');
  const state = await restored.json();
  expect(JSON.stringify(state)).not.toContain(user._id);
  expect(state).toMatchObject({ paused: true, revision: current + 1, players: [{ level: 1, marks: 12 }] });
  expect(company.repository.row.payload).toBe(saved);
  expect((await post()).status).toBe(503);
  await manage('maintenance', { paused: false });
  expect((await download()).status).toBe(409);
  expect((await upload(zip, current + 2)).status).toBe(409);
});

test('restore requires CSRF, origin, a current revision and a bounded uncompressed ZIP body', async () => {
  const { MAX_ZIP } = require('../../../services/bellward/backup');
  user.type_user = 'admin';
  const { revision } = await (await manage('maintenance', { paused: true })).json();
  const { zip } = await company.backup();
  const row = company.repository.row;
  for (const [headers, status] of [
    [{ 'X-CSRF-Token': '' }, 403],
    [{ Origin: 'https://example.invalid' }, 403],
    [{ 'Content-Type': 'application/json' }, 415],
    [{ 'Content-Encoding': 'gzip' }, 415],
    [{ 'If-Match': '*' }, 400],
    [{ 'If-Match': '"9007199254740992"' }, 400]
  ])
    expect((await upload(zip, revision, headers)).status).toBe(status);
  expect((await upload(Buffer.alloc(MAX_ZIP + 1), revision)).status).toBe(413);
  expect((await upload(Buffer.from('not an archive'), revision)).status).toBe(400);
  expect(company.repository.row).toBe(row);
  expect((await upload(zip, revision)).status).toBe(200);
});

test('a transfer in progress excludes others and the per-principal rate limit covers both directions', async () => {
  user.type_user = 'admin';
  const { revision } = await (await manage('maintenance', { paused: true })).json();
  const { zip } = await company.backup();
  let finish, started;
  const pending = new Promise((resolve) => {
    finish = resolve;
  });
  const locked = new Promise((resolve) => {
    started = resolve;
  });
  jest.spyOn(company, 'backup').mockImplementationOnce(() => {
    started();
    return pending;
  });
  const first = download();
  await locked;
  try {
    expect((await upload(zip, revision)).status).toBe(409);
  } finally {
    finish({ status: 200, zip, savedAt: Date.now() });
    await first;
  }
  for (let i = 0; i < 10; i++) expect((await download()).status).toBe(200);
  expect((await upload(zip, revision)).status).toBe(429);
  user._id = 'another-admin';
  expect((await download()).status).toBe(200);
  expect(company.revision).toBe(revision);
});

test.each(['reopen', 'revoke'])('a mid-upload change (%s) prevents replacement', async (action) => {
  const { PLAY, MANAGE, MAINTAIN, RESTORE } = require('../../../services/bellward/policy');
  user.type_user = 'visitor';
  grant = [PLAY, MANAGE, MAINTAIN, RESTORE];
  const { revision } = await (await manage('maintenance', { paused: true })).json();
  const { zip } = await company.backup();
  const status = company.status.bind(company);
  const ready = Promise.withResolvers();
  jest.spyOn(company, 'status').mockImplementationOnce(async () => {
    const state = await status();
    ready.resolve();
    return state;
  });
  const stream = new TransformStream();
  const writer = stream.writable.getWriter();
  const response = fetch(origin + '/admin/restore', {
    method: 'POST',
    headers: { 'Content-Type': 'application/zip', 'X-CSRF-Token': token, 'If-Match': '"' + revision + '"' },
    body: stream.readable,
    duplex: 'half'
  });
  try {
    await writer.write(zip.subarray(0, 100));
    await ready.promise;
    if (action === 'reopen') await manage('maintenance', { paused: false });
    else grant = [PLAY, MANAGE, MAINTAIN];
    const row = company.repository.row;
    await writer.write(zip.subarray(100));
    await writer.close();
    expect((await response).status).toBe(action === 'reopen' ? 409 : 403);
    expect(company.repository.row).toBe(row);
  } finally {
    await writer.abort();
  }
});
