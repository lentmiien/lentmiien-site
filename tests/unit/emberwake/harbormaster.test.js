'use strict';
const express = require('express');
const http = require('node:http');
const path = require('node:path');
const { once } = require('node:events');
const State = require('../../../services/emberwake/state');
const { Simulation } = require('../../../services/emberwake/simulation');
const { Room } = require('../../../services/emberwake/room');
const { archive, readArchive, MAX_ZIP } = require('../../../services/emberwake/backup');
const { Repository, WORLD, problem } = require('../../../services/emberwake/repository');
const { createEmberwakeRouter } = require('../../../routes/emberwake');
const { PLAY, MANAGE, EXPORT, RESTORE } = require('../../../services/emberwake/policy');

jest.mock('../../../utils/logger', () => ({ warning: jest.fn(), error: jest.fn(), notice: jest.fn() }));
const user = 'b'.repeat(24), admin = 'a'.repeat(24), token = 'z'.repeat(43);
let raw, server, url, row, room, repository, grants;

beforeAll(async () => {
  const sea = new Simulation(State.initial(7));
  sea.connect(user).state.inventory.berry = 3;
  raw = sea.checkpoint();
  repository = {
    status: async () => ({ paused: row.paused }),
    snapshot: async () => ({ ...row }),
    saveIdle: jest.fn(async (payload, expected) => {
      if (row.revision !== expected.revision || row.writer || row.paused !== expected.paused) throw problem('WORLD_BUSY');
      row.payload = payload;
      return { savedAt: 1000, revision: ++row.revision };
    })
  };
  room = new Room({ repository, automatic: false });
  const app = express();
  app.set('views', path.resolve(__dirname, '../../../views'));
  app.set('view engine', 'pug');
  app.use((req, res, next) => {
    const role = req.get('Test-Role');
    req.isAuthenticated = () => !!role;
    if (role) req.user = { _id: admin, name: 'A', type_user: role };
    req.session = { csrfToken: token };
    next();
  });
  const roleModel = { findOne: async () => ({ permissions: grants }) };
  const userModel = { find: (query, fields) => {
    expect(query).toEqual({ _id: { $in: [user] } });
    expect(fields).toBe('name');
    return { lean: async () => [{ _id: user, name: '<script>alert(1)</script>' }] };
  } };
  app.use('/emberwake-online', createEmberwakeRouter({ room, roleModel, userModel }));
  server = http.createServer(app);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  url = 'http://127.0.0.1:' + server.address().port + '/emberwake-online/harbormaster';
});
afterAll(async () => {
  if (server) {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});
beforeEach(() => {
  row = { payload: raw, revision: 5, paused: true, writer: null, savedAt: new Date(1000) };
  grants = [];
  room.blocked = false;
});
function request(route = '', body, role = 'admin', headers = {}) {
  return fetch(url + route, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      ...(role && { 'Test-Role': role }), 'X-CSRF-Token': token,
      Accept: 'application/json', 'If-Match': '"5"',
      'Content-Type': Buffer.isBuffer(body) ? 'application/zip' : 'application/json', ...headers
    },
    body: Buffer.isBuffer(body) ? body : JSON.stringify(body)
  });
}
const change = { user, difficulty: 'easy' };

test.each([null, 'family', 'user', 'other'])('roster, difficulty, backup and restore deny %s', async role => {
  for (const [route, body] of [[''], ['/difficulty', change], ['/backup'], ['/restore', archive(raw)]]) {
    const res = await request(route, body, role);
    expect(res.status).toBe(role ? 403 : 401);
    expect(res.headers.get('cache-control')).toContain('no-store');
    expect(await res.text()).not.toContain(user);
  }
  expect(repository.saveIdle).not.toHaveBeenCalled();
});

test('explicit management grants do not confer export or restore and the roster is escaped', async () => {
  grants = [PLAY, MANAGE];
  const page = await request('', undefined, 'delegate');
  expect(page.status).toBe(200);
  const html = await page.text();
  expect(html).toContain('&lt;script&gt;');
  expect(html).toContain('Kingfisher');
  expect(html).not.toContain('downloadBackup');
  expect((await request('/backup', undefined, 'delegate')).status).toBe(403);
  grants.push(EXPORT);
  expect((await request('/backup', undefined, 'delegate')).status).toBe(200);
  expect((await request('/restore', archive(raw), 'delegate')).status).toBe(403);
  grants.push(RESTORE);
  expect((await request('/restore', archive(raw), 'delegate')).status).toBe(200);
});

test('mutations reject missing CSRF, foreign origin and GET', async () => {
  for (const [route, body] of [['/difficulty', change], ['/restore', archive(raw)]]) {
    expect((await request(route, body, 'admin', { 'X-CSRF-Token': '' })).status).toBe(403);
    expect((await request(route, body, 'admin', { Origin: 'https://outside.invalid' })).status).toBe(403);
    expect((await request(route)).status).toBe(404);
  }
  expect(repository.saveIdle).not.toHaveBeenCalled();
});

test('only an existing sailor and exact setting are accepted, including when the harbor is open', async () => {
  row.paused = false;
  for (const body of [{}, { ...change, user: {} }, { ...change, difficulty: 'hard' }, { ...change, inventory: {} }])
    expect((await request('/difficulty', body)).status).toBe(400);
  expect((await request('/difficulty', { ...change, user: admin })).status).toBe(404);
  expect(repository.saveIdle).not.toHaveBeenCalled();
  expect((await request('/difficulty', change)).status).toBe(200);
  const saved = State.decode(row.payload);
  expect(saved.crew[0].data.difficulty).toBe('easy');
  expect(saved.crew[0].data.inventory.berry).toBe(3);
  expect(row.paused).toBe(false);
});

test('backup tools require a durable pause without a writer or pending recovery', async () => {
  for (const mode of ['open', 'busy', 'blocked']) {
    row.paused = mode !== 'open';
    row.writer = mode === 'busy' ? 'rival' : null;
    room.blocked = mode === 'blocked';
    expect((await request('/backup')).status).toBe(409);
    expect((await request('/restore', archive(raw))).status).toBe(409);
  }
  expect(repository.saveIdle).not.toHaveBeenCalled();
});

test('download is a private ZIP. A stale page cannot replace a newer save and restore remains paused', async () => {
  const response = await request('/backup');
  expect(response.status).toBe(200);
  expect(response.headers.get('content-disposition')).toMatch(/^attachment;.*\.zip/);
  expect(response.headers.get('content-type')).toBe('application/zip');
  expect(response.headers.get('cache-control')).toContain('no-store');
  expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  const bytes = Buffer.from(await response.arrayBuffer());
  expect(readArchive(bytes, Date.now())).toBe(raw);
  await request('/difficulty', change);
  expect((await request('/restore', bytes)).status).toBe(409);
  expect(row.payload).not.toEqual(raw);
  expect((await request('/restore', bytes, 'admin', { 'If-Match': '"6"' })).status).toBe(200);
  expect(row).toMatchObject({ paused: true, payload: raw, revision: 7, writer: null });
});

test('malformed ZIPs, wrong type, compression, oversized requests and invalid checkpoints never write', async () => {
  const zip = archive(raw);
  const damaged = offset => {
    const copy = Buffer.from(zip);
    copy[offset] ^= 1;
    return copy;
  };
  const traversal = Buffer.from(zip);
  traversal.write('../', 30);
  const invalid = JSON.parse(raw);
  invalid.crew[0].data.inventory.berry = -2;
  for (const bytes of [traversal, damaged(0), damaged(8), damaged(64), damaged(zip.length - 12),
    zip.subarray(1), Buffer.concat([zip, zip]), archive('{}'), archive(JSON.stringify(invalid))]) {
    expect((await request('/restore', bytes)).status).toBe(400);
  }
  expect((await request('/restore', {})).status).toBe(415);
  expect((await request('/restore', Buffer.alloc(MAX_ZIP + 1))).status).toBe(413);
  expect(repository.saveIdle).not.toHaveBeenCalled();
  expect(row.payload).toBe(raw);
});

test('the database checks writer, pause, schema and revision in the replacement predicate', async () => {
  const model = { updateOne: jest.fn(async () => ({ modifiedCount: 0 })) };
  await expect(new Repository({ model }).saveIdle(raw, row)).rejects.toThrow('WORLD_BUSY');
  expect(model.updateOne).toHaveBeenCalledWith({
    _id: WORLD, schemaVersion: 1, revision: 5, writer: null, paused: true
  }, expect.objectContaining({ $inc: { revision: 1 } }), expect.objectContaining({ writeConcern: { w: 'majority' } }));
});

test('a damaged paused payload still permits recovery from an intact ZIP', async () => {
  row.payload = '{';
  const response = await request();
  expect(response.status).toBe(200);
  const html = await response.text();
  expect(html).toContain('unreadable');
  expect(html).not.toContain('downloadBackup');
  expect(html).toContain('restoreBackup');
  expect((await request('/restore', archive(raw))).status).toBe(200);
  expect(row.payload).toBe(raw);
  expect(row.paused).toBe(true);
});
