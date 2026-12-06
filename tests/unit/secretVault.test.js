const express = require('express');
const path = require('path');
const fs = require('node:fs/promises');
const os = require('node:os');
const { randomUUID } = require('node:crypto');
const { once } = require('events');
const { createRouter } = require('../../routes/secretVault');

jest.mock('../../utils/logger', () => ({ error: jest.fn(), warning: jest.fn() }));
const logger = require('../../utils/logger');
const alice = 'a'.repeat(24);
const bob = 'b'.repeat(24);
const token = 'x'.repeat(43);
const payload = {
  version: 1, revision: 1, iv: Buffer.alloc(12).toString('base64'),
  capsule: Buffer.alloc(1088).toString('base64'), ciphertext: Buffer.alloc(20).toString('base64'),
};

describe('owner-scoped encrypted notebook', () => {
  let server, base, model, rows, attachmentRoot;
  const roleModel = { findOne: async query => query.name === 'reader' ? { permissions: ['vault.notes.read'] } : null };
  function request({ id = alice, role = 'user', route = '/data', body, headers, method } = {}) {
    return fetch(base + route, {
      method: method || (body ? 'PUT' : 'GET'),
      headers: { 'x-test-id': id, 'x-test-role': role, 'x-vault-owner': id, 'x-csrf-token': token, 'content-type': 'application/json', ...headers },
      body: body && JSON.stringify(body),
    });
  }
  beforeAll(async () => {
    attachmentRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'vault-files-'));
    rows = new Map();
    model = {
      findOne: jest.fn(({ _id }) => ({ lean: async () => rows.get(_id) || null })),
      create: jest.fn(async ({ _id, ...data }) => {
        if (rows.has(_id)) throw Object.assign(new Error(), { code: 11000 });
        rows.set(_id, data);
      }),
      updateOne: jest.fn(async ({ _id, revision }, { $set }) => {
        if (rows.get(_id)?.revision !== revision) return { matchedCount: 0 };
        rows.set(_id, $set);
        return { matchedCount: 1 };
      }),
    };
    const app = express();
    app.set('views', path.join(__dirname, '../../views'));
    app.set('view engine', 'pug');
    app.use((req, res, next) => {
      req.isAuthenticated = () => Boolean(req.get('x-test-id'));
      req.user = { _id: req.get('x-test-id'), name: req.get('x-test-role'), type_user: req.get('x-test-role') };
      req.session = { csrfToken: token };
      next();
    });
    app.use('/secret-vault', createRouter({ model, roleModel, attachmentRoot }));
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    base = 'http://127.0.0.1:' + server.address().port + '/secret-vault';
  });
  afterAll(async () => {
    await new Promise(resolve => server.close(resolve));
    await fs.rm(attachmentRoot, { recursive: true, force: true });
  });
  beforeEach(() => { rows.clear(); jest.clearAllMocks(); });

  test('all reads require authentication and the read capability', async () => {
    for (const route of ['/', '/data', '/help']) {
      expect((await request({ route, id: '' })).status).toBe(401);
      expect((await request({ route, role: 'other' })).status).toBe(403);
    }
    expect((await request({ role: 'reader' })).status).toBe(200);
    expect((await request({ role: 'reader', body: payload })).status).toBe(403);
    for (const role of ['admin', 'family', 'user']) {
      const response = await request({ role, route: '/' });
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toContain('no-store');
      expect(await response.text()).not.toContain('googletagmanager');
    }
  });

  test('creates once and replaces only the matching owner and revision', async () => {
    expect((await request({ body: payload })).status).toBe(204);
    expect((await request({ body: payload })).status).toBe(409);
    expect(await (await request()).json()).toEqual({ owner: alice, envelope: payload });
    expect(await (await request({ id: bob, role: 'admin', route: '/data?owner=' + alice })).json())
      .toEqual({ owner: bob, envelope: null });
    const next = { ...payload, revision: 2 };
    expect((await request({ id: bob, role: 'admin', body: next })).status).toBe(409);
    expect((await request({ body: next, headers: { 'x-vault-owner': bob } })).status).toBe(409);
    expect((await request({ body: next })).status).toBe(204);
    expect((await request({ body: next })).status).toBe(409);
    expect(rows.get(alice)).toEqual(next);
  });

  test('rejects bad CSRF, origin, owner, fields and oversized inputs before writing', async () => {
    for (const headers of [{ 'x-csrf-token': '' }, { 'x-csrf-token': 'z'.repeat(43) }, { origin: 'https://foreign.invalid' }]) {
      expect((await request({ body: payload, headers })).status).toBe(403);
    }
    expect((await request({ body: payload, id: 'invalid' })).status).toBe(401);
    for (const changes of [{ iv: '' }, { iv: {} }, { owner: bob }, { version: 2 }, { revision: 0 },
      { capsule: null }, { ciphertext: 'hello!' }, { ciphertext: Buffer.alloc(262161).toString('base64') }]) {
      expect((await request({ body: { ...payload, ...changes } })).status).toBe(400);
    }
    expect((await request({ body: { ...payload, ciphertext: 'x'.repeat(360000) } })).status).toBe(413);
    expect(model.create).not.toHaveBeenCalled();
    expect(model.updateOne).not.toHaveBeenCalled();
  });

  test('file commits require write access, CSRF, matching account and current revision', async () => {
    const fileId = randomUUID();
    const bytes = Buffer.alloc(32, 7);
    const upload = (revision, ids, headers = {}, file = false) => {
      const form = new FormData();
      form.append('ids', JSON.stringify(ids));
      form.append('envelope', JSON.stringify({ ...payload, revision: revision + 1 }));
      if (file) form.append('file', new Blob([bytes]), fileId);
      return fetch(base + '/files', { method: 'PUT', headers: {
        'x-test-id': alice, 'x-test-role': 'user', 'x-vault-owner': alice,
        'x-csrf-token': token, 'x-vault-revision': String(revision), ...headers,
      }, body: form });
    };
    rows.set(alice, payload);
    expect((await upload(1, [], { 'x-csrf-token': '' })).status).toBe(403);
    expect((await upload(1, [], { 'x-test-role': 'reader' })).status).toBe(403);
    expect((await upload(1, [], { 'x-vault-owner': bob })).status).toBe(409);
    expect((await upload(1, ['../outside'])).status).toBe(400);
    expect((await upload(1, [fileId], {}, true)).status).toBe(204);
    const route = '/files/' + fileId;
    expect((await request({ route, id: bob, role: 'admin' })).status).toBe(404);
    expect((await request({ route, id: '' })).status).toBe(401);
    expect((await upload(1, [])).status).toBe(409);
    expect((await upload(2, [randomUUID()])).status).toBe(409);
    expect(Buffer.from(await (await request({ route })).arrayBuffer())).toEqual(bytes);
    expect((await upload(2, [])).status).toBe(204);
    expect((await request({ route })).status).toBe(404);
    expect(await fs.readdir(path.join(attachmentRoot, alice))).toEqual([]);
  });

  test('throttles repeated access per account', async () => {
    const limited = 'c'.repeat(24);
    for (let i = 0; i < 60; i++) expect((await request({ id: limited })).status).toBe(200);
    expect((await request({ id: limited, body: payload })).status).toBe(429);
    expect((await request({ id: bob })).status).toBe(200);
    expect(model.create).not.toHaveBeenCalled();
  });

  test('database failures return generic responses without logging vault data', async () => {
    model.create.mockRejectedValueOnce(new Error('private diagnostic fixture'));
    const response = await request({ body: payload });
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain('fixture');
    expect(logger.error).toHaveBeenCalledWith('Secret vault operation failed', { category: 'secret-vault', metadata: { method: 'PUT' } });
  });
});
