const express = require('express');
const path = require('node:path');
const pug = require('pug');
const { once } = require('node:events');
const { createBellwardRouter } = require('../../../routes/bellward');
jest.mock('../../../utils/logger', () => ({ warning: jest.fn(), error: jest.fn() }));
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
beforeAll(async () => {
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
    findOne: async (query) => (query.type === 'user' && grant ? { permissions: ['bellward.world.play'] } : null)
  };
  app.use('/closed', createBellwardRouter({ roleModel, maintenance: true }));
  app.use('/bellward', createBellwardRouter({ roleModel }));
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = 'http://127.0.0.1:' + server.address().port + '/bellward';
});
afterAll(async () => {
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
      'js/play.js',
      'css/world.css',
      'assets/courier.glb',
      'vendor/three.module.min.js'
    ]) {
      const result = await fetch(closed + '/' + asset);
      expect(result.status).toBe(503);
      await result.text();
    }
    expect((await fetch(closed + '/play', { method: 'POST' })).status).toBe(503);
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
});
test('anonymous, per-user grant, revocation and lost session', async () => {
  user.type_user = 'visitor';
  user._id = 'guest';
  expect((await post()).status).toBe(403);
  grant = true;
  expect((await post()).status).toBe(200);
  grant = false;
  expect((await post()).status).toBe(403);
  session = null;
  expect((await post()).status).toBe(401);
  user = null;
  expect((await fetch(origin)).status).toBe(401);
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
  for (const suffix of ['', '/catalog', '/js/training.js', '/assets/courier.glb', '/vendor/three.module.min.js']) {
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
  for (const input of [command, recover, { ...body, action: 'bind', set: 1, slot: 3, key: 'skill' }]) {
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
