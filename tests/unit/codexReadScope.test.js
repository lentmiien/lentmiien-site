jest.mock('../../utils/logger', () => ({ warning: jest.fn(), error: jest.fn() }));
jest.mock('../../services/appSettingsService', () => ({
  APP_SETTING_KEYS: require('../../services/data/defaultAppSettings').APP_SETTING_KEYS,
  appSettingsService: { getValue: async (key, fallback) => fallback || 'fixture-model' },
}));
const query = value => ({
  lean() { return this; }, exec: async () => value, sort() { return this; },
  limit() { return this; }, select() { return this; },
});
const models = {};
for (const name of ['session', 'turn', 'event', 'workspace', 'workspace_lock', 'execution_target', 'token_price', 'request_profile']) {
  models[name] = {
    find: jest.fn(() => query([])), findOne: jest.fn(() => query(null)), findById: jest.fn(() => query(null)),
    countDocuments: jest.fn(() => query(1)), create: jest.fn(async row => row),
    findOneAndUpdate: jest.fn(() => query(null)), deleteMany: jest.fn(() => query({})),
    collection: { indexes: async () => [], dropIndex: async () => {}, createIndex: async () => {} },
  };
  jest.doMock(`../../models/codex_${name}`, () => models[name]);
}
jest.doMock('../../models/runpod_pod', () => ({ find: () => query([]) }));
const role = { findOne: jest.fn(async () => null) };
jest.doMock('../../models/role', () => role);
const Hub = { find: jest.fn(), exists: jest.fn(async () => true) };
jest.doMock('../../models/work_hub', () => ({ Hub }));
const service = require('../../services/codexToolService');
const user = { _id: 'owner', name: 'Owner', type_user: 'user' };
const session = { _id: 'session', createdBy: { id: 'owner' }, workspaceId: 'workspace', targetId: 'target' };
beforeEach(() => {
  jest.clearAllMocks();
  role.findOne.mockResolvedValue(null);
  models.execution_target.findOne.mockReturnValue(query({ _id: 'target', type: 'local' }));
  models.session.findOne.mockImplementation(filter => query(filter['createdBy.id'] && filter['createdBy.id'] !== 'owner' ? null : session));
  models.session.findOneAndUpdate.mockImplementation(filter => query(filter['createdBy.id'] && filter['createdBy.id'] !== 'owner' ? null : session));
});
test.each(['user', 'family', 'admin'])('%s dashboard, queue, lists and statistics use the same declared owner scope', async type_user => {
  const principal = { ...user, type_user };
  await service.getDashboardState({ user: principal });
  await service.getQueueState({ user: principal });
  const scope = type_user === 'admin' ? {} : { 'createdBy.id': 'owner' };
  expect(models.turn.find).toHaveBeenCalledWith({ ...scope, status: 'running' });
  expect(models.turn.find).toHaveBeenCalledWith({ ...scope, status: 'queued' });
  expect(models.session.find).toHaveBeenCalledWith({ ...scope, status: { $ne: 'archived' } });
  for (const [filter] of [...models.turn.find.mock.calls, ...models.session.find.mock.calls]) {
    if (type_user === 'admin') expect(filter).not.toHaveProperty('createdBy.id');
    else expect(filter['createdBy.id']).toBe('owner');
  }
  expect(models.workspace_lock.find).toHaveBeenCalledTimes(type_user === 'admin' ? 1 : 0);
});
test('session detail is owner-scoped and filters child turns before serialization', async () => {
  await service.getSessionDetail('session', { user });
  expect(models.session.findOne).toHaveBeenCalledWith({ _id: 'session', 'createdBy.id': 'owner' });
  expect(models.turn.find).toHaveBeenCalledWith({ sessionId: 'session', 'createdBy.id': 'owner' });
});
test('foreign session reads, followups and archives fail with the same 404 before child access or mutation', async () => {
  const other = { ...user, _id: 'other' };
  await expect(service.getSessionDetail('session', { user: other })).rejects.toMatchObject({ statusCode: 404 });
  await expect(service.createFollowupTurn('session', { prompt: 'foreign' }, other)).rejects.toMatchObject({ statusCode: 404 });
  await expect(service.archiveSession('session', other)).rejects.toMatchObject({ statusCode: 404 });
  expect(models.turn.find).not.toHaveBeenCalled();
  expect(models.turn.create).not.toHaveBeenCalled();
});
test('admin can read and archive foreign sessions using capability-checked scope', async () => {
  const admin = { ...user, _id: 'admin', type_user: 'admin' };
  await service.getSessionDetail('session', { user: admin });
  await service.archiveSession('session', admin);
  expect(models.session.findOneAndUpdate).toHaveBeenCalledWith({ _id: 'session' },
    { $set: { status: 'archived', archivedAt: expect.any(Date) } }, { new: true });
});
test.each([undefined, { ...user, type_user: 'other' }])('missing principal/capability cannot query read surfaces', async principal => {
  for (const read of ['getDashboardState', 'getQueueState', 'listSessions', 'getDashboardStats']) {
    await expect(service[read]({ user: principal })).rejects.toMatchObject({ statusCode: 403 });
  }
  expect(models.turn.find).not.toHaveBeenCalled();
  expect(models.session.find).not.toHaveBeenCalled();
});
test('an explicit read grant stays owner-scoped and does not grant archiving', async () => {
  role.findOne.mockResolvedValue({ permissions: ['codex.session.read'] });
  const principal = { ...user, type_user: 'other' };
  await service.getSessionDetail('session', { user: principal });
  expect(models.session.findOne).toHaveBeenCalledWith({ _id: 'session', 'createdBy.id': 'owner' });
  await expect(service.archiveSession('session', principal)).rejects.toMatchObject({ statusCode: 403 });
  expect(models.session.findOneAndUpdate).not.toHaveBeenCalled();
});

describe('Codex work hub sharing', () => {
  const primary = 'a'.repeat(24);
  const secondary = 'b'.repeat(24);
  const foreign = 'c'.repeat(24);
  const member = { ...user, workHubIds: [primary, secondary], primaryWorkHubId: primary };
  const request = { workspaceId: 'workspace', prompt: 'Example request' };

  beforeEach(() => {
    models.workspace.findById.mockReturnValue(query({
      _id: 'workspace', enabled: true, rootPath: process.cwd(), pathStyle: 'posix', targetId: 'target',
    }));
    models.execution_target.findById.mockReturnValue(query({ _id: 'target', enabled: true, type: 'local' }));
    models.session.create.mockImplementation(async row => ({ ...row, _id: 'session', save: jest.fn() }));
    models.turn.create.mockImplementation(async row => ({ ...row, _id: 'turn' }));
    Hub.find.mockReturnValue({
      select() { return this; }, sort() { return this; },
      lean: async () => member.workHubIds.map(_id => ({ _id, name: 'Team' })),
    });
  });

  test.each([
    [member, undefined, primary],
    [member, secondary, secondary],
    [member, '', ''],
    [user, undefined, ''],
  ])('interactive creation resolves defaults and explicit choices, case %#', async (principal, workHubId, expected) => {
    await service.createSession({ ...request, workHubId }, principal, { interactive: true });
    expect(String(models.session.create.mock.calls[0][0].workHubId || '')).toBe(expected);
    expect(models.turn.create.mock.calls[0][0]).not.toHaveProperty('workHubId');
  });

  test('non-interactive requests cannot inherit a primary or set a hub through tool arguments', async () => {
    await service.createSession({ ...request, workHubId: primary, interactive: true }, member);
    expect(models.session.create.mock.calls[0][0]).not.toHaveProperty('workHubId');
  });

  test.each([[foreign, 404], [{ $ne: '' }, 400]])('invalid sharing input is denied before creation', async (workHubId, statusCode) => {
    await expect(service.createSession({ ...request, workHubId }, member, { interactive: true }))
      .rejects.toMatchObject({ statusCode });
    expect(models.session.create).not.toHaveBeenCalled();
  });

  test('only the creator sees selectable hubs, with no default applied to old sessions', async () => {
    expect((await service.getSessionDetail('session', { user: member })).workHub.selectedId).toBe('');
    models.session.findOne.mockReturnValueOnce(query({ ...session, workHubId: secondary }));
    expect((await service.getSessionDetail('session', { user: member })).workHub.selectedId).toBe(secondary);
    for (const principal of [user, { ...member, type_user: 'admin', _id: 'admin' }]) {
      models.session.findOne.mockReturnValueOnce(query({ ...session, workHubId: secondary }));
      const result = await service.getSessionDetail('session', { user: principal });
      expect(result).not.toHaveProperty('workHub');
      expect(result.workHubShared).toBe(true);
      expect(JSON.stringify(result)).not.toContain(secondary);
    }
  });

  test('relinking requires membership in both hubs, write capability, owner and matching previous link', async () => {
    const change = { previousId: primary, workHubId: secondary };
    for (const principal of [{ ...member, workHubIds: [secondary] }, { ...member, workHubIds: [primary] }]) {
      await expect(service.setSessionWorkHub('session', change, principal)).rejects.toMatchObject({ statusCode: 404 });
    }
    await expect(service.setSessionWorkHub('session', change, { ...member, type_user: 'other' }))
      .rejects.toMatchObject({ statusCode: 403 });
    await expect(service.setSessionWorkHub('session', { ...change, owner: 'owner' }, member))
      .rejects.toMatchObject({ statusCode: 400 });
    expect(models.session.findOneAndUpdate).not.toHaveBeenCalled();
    await expect(service.setSessionWorkHub('session', change, { ...member, type_user: 'admin', _id: 'admin' }))
      .rejects.toMatchObject({ statusCode: 404 });
    await expect(service.setSessionWorkHub('session', change, member)).resolves.toBe(secondary);
    expect(models.session.findOneAndUpdate).toHaveBeenLastCalledWith(
      { _id: 'session', 'createdBy.id': 'owner', workHubId: primary },
      { $set: { workHubId: expect.anything() } }, { new: true });
    await expect(service.setSessionWorkHub('session', { previousId: secondary, workHubId: '' }, member)).resolves.toBe('');
    expect(models.session.findOneAndUpdate).toHaveBeenLastCalledWith(
      { _id: 'session', 'createdBy.id': 'owner', workHubId: secondary }, { $set: { workHubId: null } }, { new: true });
  });

  test('session sharing route enforces CSRF and accepts a legacy unlinked session', async () => {
    const express = require('express');
    const app = express();
    const csrfToken = 'x'.repeat(43);
    app.use(express.json());
    app.use((req, res, next) => { req.user = member; req.session = { csrfToken }; next(); });
    app.use('/codex', require('../../routes/codex'));
    const server = app.listen(0, '127.0.0.1');
    try {
      await new Promise(resolve => server.once('listening', resolve));
      const url = `http://127.0.0.1:${server.address().port}/codex/api/sessions/session/work-hub`;
      const patch = token => fetch(url, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token },
        body: JSON.stringify({ workHubId: secondary, previousId: '' }),
      });
      expect((await patch('invalid')).status).toBe(403);
      expect(models.session.findOneAndUpdate).not.toHaveBeenCalled();
      const saved = await patch(csrfToken);
      expect(saved.headers.get('cache-control')).toContain('no-store');
      expect(await saved.json()).toEqual({ ok: true, workHubId: secondary });
      expect(models.session.findOneAndUpdate.mock.calls[0][0]).toEqual({ _id: 'session', 'createdBy.id': 'owner', workHubId: null });
    } finally {
      await new Promise(resolve => server.close(resolve));
    }
  });
});

test('profile creation, partial edits and turn resolution enforce the stored model and effort together', async () => {
  const admin = { ...user, type_user: 'admin' };
  const profile = { name: 'Long task', model: 'gpt-6.3-astra', reasoningEffort: 'persistent', enabled: true };
  await expect(service.createRequestProfile({ ...profile, model: '' }, admin)).rejects.toMatchObject({ statusCode: 400 });
  await expect(service.createRequestProfile(profile, admin)).resolves.toMatchObject(profile);
  const save = jest.fn();
  const stored = { ...profile, _id: 'long', save, markModified: jest.fn() };
  models.request_profile.findById.mockReturnValueOnce(query({ ...stored }));
  await expect(service.updateRequestProfile('long', { model: 'gpt-6.2-astra' }, admin)).rejects.toMatchObject({ statusCode: 400 });
  models.request_profile.findById.mockReturnValueOnce(query({ ...stored, model: 'gpt-6.2-astra', reasoningEffort: '' }));
  await expect(service.updateRequestProfile('long', { reasoningEffort: 'persistent' }, admin)).rejects.toMatchObject({ statusCode: 400 });
  expect(save).not.toHaveBeenCalled();
  models.request_profile.findById.mockReturnValueOnce(query({ ...stored, model: 'gpt-6.2-astra' }));
  await expect(service.resolveTurnRequestOptions({ requestProfileId: 'long', model: profile.model }))
    .rejects.toMatchObject({ statusCode: 400 });
  models.request_profile.findById.mockReturnValueOnce(query({ ...stored }));
  await expect(service.updateRequestProfile('long', { model: 'gpt-6.2-astra', reasoningEffort: 'high' }, admin))
    .resolves.toMatchObject({ model: 'gpt-6.2-astra', reasoningEffort: 'high' });
  expect(save).toHaveBeenCalledTimes(1);
});
