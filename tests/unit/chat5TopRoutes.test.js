jest.mock('../../controllers/chat5controller', () => new Proxy({}, {
  get: (target, key) => {
    if (!target[key]) target[key] = jest.fn((req, res) => res.json({ user: req.user.name, analytics: res.locals.gtag }));
    return target[key];
  },
}));
jest.mock('../../controllers/chat5DocumentController', () => ({ uploadPdf: jest.fn(), getJob: jest.fn(), deleteJob: jest.fn() }));
jest.mock('../../controllers/chat5QuickSettingsController', () => ({ list: jest.fn(), create: jest.fn(), update: jest.fn(), remove: jest.fn() }));
jest.mock('../../controllers/trainingDataController', () => ({ createEntry: jest.fn(), deleteEntry: jest.fn() }));
jest.mock('../../models/work_hub', () => ({ Hub: { exists: jest.fn(), find: jest.fn() } }));
jest.mock('../../models/conversation5', () => ({ updateOne: jest.fn(), findOne: jest.fn() }));
jest.mock('../../models/role', () => ({ findOne: jest.fn() }));
jest.mock('../../utils/logger', () => ({ warning: jest.fn(), error: jest.fn() }));


jest.mock('../../models/useraccount', () => ({ findById: jest.fn() }));
const express = require('express');
const router = require('../../routes/chat5');
const User = require('../../models/useraccount');
const Role = require('../../models/role');
const controller = require('../../controllers/chat5controller');
let server, base, principal, authenticated;
const session = {};
const messageAction = `/chat5/chat/${'a'.repeat(24)}/messages/${'b'.repeat(24)}/remove`;

beforeEach(async () => {
  delete session.csrfToken;
  authenticated = true;
  principal = { _id: 'a'.repeat(24), name: 'validated-owner', type_user: 'admin' };
  User.findById.mockImplementation(() => ({ select: () => ({ lean: async () => principal }) }));
  Role.findOne.mockResolvedValue(null);
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.user = { _id: 'a'.repeat(24), name: 'stale-session-name', type_user: 'admin' };
    req.isAuthenticated = () => authenticated;
    req.session = session;
    res.render = (_view, locals) => res.json({ error: locals.message });
    next();
  });
  app.use('/chat5', router);
  await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
  base = `http://127.0.0.1:${server.address().port}/chat5/top`;
});
afterEach(async () => { await new Promise(resolve => server.close(resolve)); });

test.each(['anonymous', 'family', 'user', 'deleted'])('list rejects %s before reading conversations or cards', async role => {
  if (role === 'anonymous') authenticated = false;
  else if (role === 'deleted') principal = null;
  else principal.type_user = role;
  const response = await fetch(base);
  expect(response.status).toBe(role === 'anonymous' ? 401 : 403);
  expect(response.headers.get('cache-control')).toContain('no-store');
  expect(controller.view_chat5_top).not.toHaveBeenCalled();
});

test.each(['admin', 'family', 'user'])('list allows %s with read capability using refreshed identity', async role => {
  principal.type_user = role;
  if (role !== 'admin') Role.findOne.mockResolvedValue({ permissions: ['chat.conversation.read'] });
  const response = await fetch(`${base}?user=foreign`);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ user: 'validated-owner', analytics: false });
  expect(response.headers.get('cache-control')).toContain('no-store');
  expect(controller.view_chat5_top).toHaveBeenCalledTimes(1);
});

test.each(['anonymous', 'read-only', 'missing token', 'foreign origin', 'GET'])('denies message action for %s', async condition => {
  session.csrfToken = 'x'.repeat(43);
  if (condition === 'anonymous') authenticated = false;
  if (condition === 'read-only') {
    principal.type_user = 'user';
    Role.findOne.mockResolvedValue({ permissions: ['chat.conversation.read'] });
  }
  const headers = { Accept: 'application/json', 'X-CSRF-Token': session.csrfToken };
  if (condition === 'missing token') delete headers['X-CSRF-Token'];
  if (condition === 'foreign origin') headers.Origin = 'https://other.invalid';
  const response = await fetch(new URL(messageAction, base), { method: condition === 'GET' ? 'GET' : 'POST', headers });
  expect(response.status).toBe(condition === 'anonymous' ? 401 : condition === 'GET' ? 404 : 403);
  expect(controller.changeChatMessage).not.toHaveBeenCalled();
});

test.each(['admin', 'family', 'user'])('message action for authorized %s uses the refreshed identity and issued token', async role => {
  principal.type_user = role;
  Role.findOne.mockResolvedValue({ permissions: ['chat.conversation.read', 'chat.conversation.write'] });
  await fetch(new URL('/chat5/chat/NEW', base));
  expect(session.csrfToken).toHaveLength(43);
  const response = await fetch(new URL(messageAction, base), {
    method: 'POST', headers: { 'X-CSRF-Token': session.csrfToken },
  });
  expect(await response.json()).toEqual({ user: 'validated-owner', analytics: false });
  expect(response.headers.get('cache-control')).toContain('no-store');
});

describe('Chat5 work hubs', () => {
  const Conversation = require('../../models/conversation5');
  const { Hub } = require('../../models/work_hub');
  const { pageOptions, validatedHub } = require('../../middleware/chat5WorkHub');
  const { socketGuard } = require('../../middleware/chat5PrivateAccess');
  const chatId = 'c'.repeat(24);
  const primary = '1'.repeat(24);
  const secondary = '2'.repeat(24);
  const foreign = '3'.repeat(24);
  const route = () => new URL(`/chat5/chat/${chatId}/work-hub`, base);
  const request = (workHubId, previousId = '', extra = {}, token = session.csrfToken) => fetch(route(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token },
    body: JSON.stringify({ previousId, workHubId, ...extra }),
  });
  beforeEach(() => {
    principal.workHubIds = [primary, secondary];
    principal.primaryWorkHubId = primary;
    session.csrfToken = 'z'.repeat(43);
    Hub.exists.mockResolvedValue(true);
    Conversation.updateOne.mockResolvedValue({ matchedCount: 1 });
  });
  test('only a new conversation defaults to the primary hub, and members of a shared chat outside its hub get no controls', async () => {
    const hubs = [{ _id: primary, name: 'First' }, { _id: secondary, name: 'Second' }];
    Hub.find.mockReturnValue({ select: () => ({ sort: () => ({ lean: async () => hubs }) }) });
    expect(await pageOptions(principal, 'NEW', 'unsaved')).toEqual({ hubs, selected: primary });
    for (const hubId of [undefined, secondary, foreign]) {
      Conversation.findOne.mockReturnValue({ select: () => ({ lean: async () => ({ workHubId: hubId }) }) });
      expect(await pageOptions(principal, chatId, 'conversation5')).toEqual(
        hubId === foreign ? { shared: true } : { hubs, selected: hubId || '' }
      );
    }
    principal.workHubIds = [];
    expect(await pageOptions(principal, 'NEW', 'unsaved')).toBeNull();
    expect(await pageOptions(principal, chatId, 'conversation5')).toEqual({ shared: true });
  });
  test('switch and opt-out require current chat membership and the expected old link in the write', async () => {
    principal.type_user = 'user';
    Role.findOne.mockResolvedValue({ permissions: ['chat.conversation.read', 'chat.conversation.write'] });
    const response = await request(secondary, primary);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(await response.json()).toEqual({ workHubId: secondary });
    expect(Conversation.updateOne).toHaveBeenCalledWith(
      { _id: chatId, members: principal.name, workHubId: primary },
      { $set: { workHubId: expect.objectContaining({ toHexString: expect.any(Function) }) } }
    );
    expect(String(Conversation.updateOne.mock.calls[0][1].$set.workHubId)).toBe(secondary);
    expect((await request('', secondary)).status).toBe(200);
    expect(Conversation.updateOne.mock.calls[1][1]).toEqual({ $set: { workHubId: null } });
    Conversation.updateOne.mockResolvedValue({ matchedCount: 0 });
    expect((await request(primary)).status).toBe(404);
    Conversation.updateOne.mockRejectedValue({ code: 11000 });
    expect((await request(primary)).status).toBe(409);
  });
  test('rejects forged, malformed and foreign links before writing', async () => {
    expect((await fetch(route())).status).toBe(404);
    expect((await request(primary, '', {}, 'bad')).status).toBe(403);
    expect((await request({ $ne: '' })).status).toBe(400);
    expect((await request(primary + 'x')).status).toBe(400);
    expect((await request(primary, '', { members: ['other'] })).status).toBe(400);
    expect((await request(foreign)).status).toBe(404);
    expect((await request(primary, foreign)).status).toBe(404);
    principal.type_user = 'family';
    Role.findOne.mockResolvedValue({ permissions: ['chat.conversation.read'] });
    expect((await request(primary)).status).toBe(403);
    authenticated = false;
    expect((await request(primary)).status).toBe(401);
    expect(Conversation.updateOne).not.toHaveBeenCalled();
  });
  function guard() {
    principal.two_factor = { enabled: true, version: 'test' };
    const twoFactor = require('../../utils/twoFactorSession').verificationReceipt(principal);
    const socket = { request: { session: { twoFactor, csrfToken: session.csrfToken,
      cookie: { expires: new Date(Date.now() + 60000) }, passport: { user: principal._id } } },
    data: { userName: principal.name }, emit: jest.fn() };
    return socketGuard(socket);
  }
  test.each(['chat5-append', 'chat5-tts', 'chat5-uploadImage', 'chat5-batch', 'chat5_6-createConversation'])(
    '%s uses a fresh, validated primary or explicit selection only when creating', async event => {
      const check = guard();
      for (const [requested, expected] of [[undefined, primary], [secondary, secondary], ['', '']]) {
        const next = jest.fn();
        const payload = { conversation_id: 'NEW', csrfToken: session.csrfToken, workHubId: requested,
          settings: { workHubId: foreign }, properties: { workHubId: foreign } };
        await check([event, payload], next);
        expect(next).toHaveBeenCalled();
        expect(String(payload[validatedHub] || '')).toEqual(expected);
      }
    });
  test('new chat sockets reject invalid token, permissions, foreign and revoked hubs while preserving unassigned user flow', async () => {
    const next = jest.fn();
    const check = guard();
    const payload = { conversation_id: 'NEW', csrfToken: session.csrfToken };
    await check(['chat5-append', { ...payload, csrfToken: '' }], next);
    await check(['chat5-append', { ...payload, workHubId: foreign }], next);
    await check(['chat5-append', { ...payload, workHubId: { $ne: '' } }], next);
    principal.type_user = 'user';
    Role.findOne.mockResolvedValue({ permissions: ['chat.conversation.read'] });
    await check(['chat5-append', { ...payload }], next);
    principal.type_user = 'admin';
    principal.workHubIds = [];
    await check(['chat5-append', { ...payload, workHubId: primary }], next);
    expect(next).not.toHaveBeenCalled();
    await check(['chat5-append', { conversation_id: 'NEW' }], next);
    expect(next).toHaveBeenCalledTimes(1);
  });
});
