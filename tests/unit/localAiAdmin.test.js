jest.mock('dotenv', () => ({ config: jest.fn() }));
jest.mock('mongoose', () => ({ connect: jest.fn(), disconnect: jest.fn() }));
jest.mock('../../models/role', () => ({ updateOne: jest.fn() }));
jest.mock('../../models/useraccount', () => ({ findById: jest.fn(), find: jest.fn() }));
jest.mock('../../models/codex_turn', () => ({ find: jest.fn(), findById: jest.fn(), updateOne: jest.fn() }));
jest.mock('../../services/localAi', () => ({ service: { initialize: jest.fn(), reconcileCapacity: jest.fn(), principal: jest.fn(), gateway: { request: jest.fn() } } }));
jest.mock('../../utils/logger', () => ({ notice: jest.fn(), error: jest.fn() }));
const { service } = require('../../services/localAi');
const Turn = require('../../models/codex_turn');
const { main, reportFailure } = require('../../scripts/local-ai-admin');
const User = require('../../models/useraccount');
const mongoose = require('mongoose');
const logger = require('../../utils/logger');
describe('trusted initialize-by-name', () => {
  const adminId = 'a'.repeat(24);
  let query;
  beforeEach(() => {
    jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
    jest.spyOn(process.stderr, 'write').mockImplementation(() => true);
    query = { collation: jest.fn().mockReturnThis(), select: jest.fn().mockReturnThis(), limit: jest.fn().mockReturnThis(), lean: jest.fn().mockResolvedValue([{ _id: adminId }]) };
    User.find.mockReturnValue(query);
    service.principal.mockResolvedValue({ _id: adminId, name: 'Example Admin', type_user: 'admin' });
  });
  afterEach(() => {
    service.principal.mockReset();
    jest.restoreAllMocks();
  });
  test('resolves an exact unique login and checks the existing capability before migration', async () => {
    await main(['initialize-by-name', 'Example Admin']);
    expect(User.find).toHaveBeenCalledWith({ name: 'Example Admin' });
    expect(query.collation).toHaveBeenCalledWith({ locale: 'simple' });
    expect(query.select).toHaveBeenCalledWith('_id');
    expect(query.limit).toHaveBeenCalledWith(2);
    expect(service.principal).toHaveBeenCalledWith(adminId, null, 'local_ai.scheduler.manage');
    expect(service.principal.mock.invocationCallOrder[0]).toBeLessThan(service.initialize.mock.invocationCallOrder[0]);
    expect(service.initialize.mock.invocationCallOrder[0]).toBeLessThan(service.reconcileCapacity.mock.invocationCallOrder[0]);
    expect(service.reconcileCapacity).toHaveBeenCalledTimes(1);
    expect(service.gateway.request).not.toHaveBeenCalled();
    expect(process.stdout.write).toHaveBeenCalledWith('Local AI indexes ready; safe terminal admission slots reconciled; all history retained.\n');
    expect(JSON.stringify(logger.notice.mock.calls)).not.toContain('Example Admin');
  });
  test.each([undefined, '', '   ', 'a'.repeat(101), 'line\nbreak', { $ne: null }])('rejects invalid input before connecting (%p)', async name => {
    await expect(main(['initialize-by-name', name])).rejects.toMatchObject({ code: 'invalid_admin_name' });
    expect(mongoose.connect).not.toHaveBeenCalled();
    expect(service.initialize).not.toHaveBeenCalled();
  });
  test('rejects extra arguments', async () => {
    await expect(main(['initialize-by-name', 'Example Admin', 'extra'])).rejects.toMatchObject({ code: 'invalid_admin_name' });
    expect(mongoose.connect).not.toHaveBeenCalled();
  });
  test.each([{ users: [] }, { users: [{ _id: adminId }, { _id: 'b'.repeat(24) }] }])('rejects absent or ambiguous names without migration ($users)', async ({ users }) => {
    query.lean.mockResolvedValue(users);
    await expect(main(['initialize-by-name', 'Example Admin'])).rejects.toMatchObject({ code: 'admin_name_not_unique' });
    expect(service.principal).not.toHaveBeenCalled();
    expect(service.initialize).not.toHaveBeenCalled();
  });
  test.each(['user', 'family', undefined])('rejects non-admins even if granted scheduler capability (%p)', async type => {
    service.principal.mockResolvedValue({ name: 'Example Admin', type_user: type });
    await expect(main(['initialize-by-name', 'Example Admin'])).rejects.toMatchObject({ code: 'validated_admin_required' });
    expect(service.initialize).not.toHaveBeenCalled();
  });
  test('rejects a renamed principal between lookup and authorization', async () => {
    service.principal.mockResolvedValue({ name: 'Changed', type_user: 'admin' });
    await expect(main(['initialize-by-name', 'Example Admin'])).rejects.toMatchObject({ code: 'validated_admin_required' });
    expect(service.initialize).not.toHaveBeenCalled();
  });
  test('does not bypass the principal capability check', async () => {
    service.principal.mockRejectedValueOnce(Object.assign(new Error('denied'), { code: 'forbidden' }));
    await expect(main(['initialize-by-name', 'Example Admin'])).rejects.toMatchObject({ code: 'forbidden' });
    expect(service.initialize).not.toHaveBeenCalled();
    expect(service.reconcileCapacity).not.toHaveBeenCalled();
  });
  test.each(['mongodb://user:secret@host/private', 'secret_in_a_valid_looking_code', 11000, undefined, 'forbidden'])('prints and logs only allowlisted error codes (%p)', code => {
    const previousExitCode = process.exitCode;
    try {
      reportFailure(Object.assign(new Error('private account and connection details'), { code }));
      const expected = code === 'forbidden' ? 'forbidden' : 'administration_failed';
      expect(process.stderr.write).toHaveBeenCalledWith(`${expected}\n`);
      expect(logger.error).toHaveBeenCalledWith('Local AI administration failed', { category: 'local_ai', metadata: { code: expected } });
      expect(process.exitCode).toBe(1);
    } finally { process.exitCode = previousExitCode; }
  });
});
describe('read-only Codex inspection', () => {
  const turnId = 'aaaa1111-2222-4333-8444-555555555555';
  const id = 'codex_bbbb1111-2222-4333-8444-555555555555';
  const args = ['inspect-activity', 'a'.repeat(24), turnId.slice(0, 8), id.slice(0, 14)];
  const remote = { id, coordinator_id: 'worker', generation: 1, status: 'active', body: 'PRIVATE' };
  const row = { _id: turnId, prompt: 'PRIVATE', batchActivity: { id, coordinatorId: 'worker', generation: 1,
    state: 'needs_review', process: { pid: 42, host: 'PRIVATE', remote: true } } };
  let query;
  beforeEach(() => {
    jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
    query = { select: jest.fn().mockReturnThis(), maxTimeMS: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(), lean: jest.fn().mockResolvedValue([row]) };
    Turn.find.mockReturnValue(query);
    service.gateway.request.mockResolvedValue({ activities: [remote] });
  });
  afterEach(() => {
    jest.restoreAllMocks();
    expect(Turn.updateOne).not.toHaveBeenCalled();
    expect(service.initialize).not.toHaveBeenCalled();
    expect(service.gateway.request.mock.calls.every(([method]) => method === 'GET')).toBe(true);
  });
  test('resolves a unique pair with matching ownership without granting termination proof', async () => {
    await main(args);
    expect(mongoose.connect.mock.lastCall[1]).toMatchObject({ autoCreate: false, autoIndex: false });
    expect(service.principal).toHaveBeenCalledWith(args[1], null, 'local_ai.scheduler.manage');
    expect(Turn.find).toHaveBeenCalledWith({ _id: /^aaaa1111-/ });
    expect(query.limit).toHaveBeenCalledWith(2);
    expect(query.maxTimeMS).toHaveBeenCalledWith(2000);
    expect(service.gateway.request).toHaveBeenCalledWith('GET', '/batch/activities');
    expect(JSON.parse(process.stdout.write.mock.lastCall[0])).toEqual({ turnId, activityId: id, generation: 1,
      localState: 'needs_review', gatewayState: 'active', terminationProven: false, pid: 42, processGroup: null, remoteTransport: true });
  });
  test('can verify a fully released pair using both full IDs', async () => {
    query.lean.mockResolvedValue([{ ...row, batchActivity: { ...row.batchActivity, state: 'released', terminationProven: true } }]);
    service.gateway.request.mockResolvedValue({ activities: [{ ...remote, status: 'released' }] });
    await main([...args.slice(0, 2), turnId, id]);
    expect(Turn.find).toHaveBeenCalledWith({ _id: turnId });
    expect(JSON.parse(process.stdout.write.mock.lastCall[0])).toMatchObject({
      localState: 'released', gatewayState: 'released', terminationProven: true });
  });
  test('rejects malformed selectors and missing manage capability before looking up a turn', async () => {
    await expect(main([...args.slice(0, 2), 'aa.*', args[3]])).rejects.toMatchObject({ code: 'invalid_activity_selector' });
    await expect(main([...args, 'extra'])).rejects.toMatchObject({ code: 'invalid_activity_selector' });
    service.principal.mockRejectedValueOnce(Object.assign(new Error(), { code: 'forbidden' }));
    await expect(main(args)).rejects.toMatchObject({ code: 'forbidden' });
    expect(Turn.find).not.toHaveBeenCalled();
    expect(service.gateway.request).not.toHaveBeenCalled();
  });
  test('ambiguous prefixes or wrong paired activity never reach the Gateway', async () => {
    query.lean.mockResolvedValueOnce([row, row]);
    await expect(main(args)).rejects.toMatchObject({ code: 'activity_turn_ambiguous' });
    await expect(main([...args.slice(0, 3), 'codex_cccc1111'])).rejects.toMatchObject({ code: 'activity_owner_conflict' });
    expect(service.gateway.request).not.toHaveBeenCalled();
  });
  test.each([
    [[], 'activity_missing_do_not_assume_released'], [[remote, remote], 'activity_owner_conflict'],
    [[{ ...remote, generation: 2 }], 'activity_owner_conflict'],
    [[{ ...remote, coordinator_id: 'other' }], 'activity_owner_conflict'],
  ])('cannot certify missing or conflicting Gateway state %#', async (activities, code) => {
    service.gateway.request.mockResolvedValue({ activities });
    await expect(main(args)).rejects.toMatchObject({ code });
    expect(process.stdout.write).not.toHaveBeenCalled();
  });
});
describe('operator Codex activity recovery', () => {
  beforeEach(() => {
    jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
    Turn.findById.mockReturnValue({ lean: async () => ({ batchActivity: { id: 'codex_test', coordinatorId: 'old', generation: 1 } }) });
    Turn.updateOne.mockResolvedValue({ matchedCount: 1 });
  });
  afterEach(() => jest.restoreAllMocks());
  test('initialize reconciles safe admission releases after provisioning indexes and authorization', async () => {
    await main(['initialize', 'admin']);
    expect(service.initialize).toHaveBeenCalledTimes(1);
    expect(service.principal).toHaveBeenCalledWith('admin', null, 'local_ai.scheduler.manage');
    expect(service.reconcileCapacity).toHaveBeenCalledTimes(1);
    expect(service.initialize.mock.invocationCallOrder[0]).toBeLessThan(service.reconcileCapacity.mock.invocationCallOrder[0]);
    expect(service.principal.mock.invocationCallOrder[0]).toBeLessThan(service.reconcileCapacity.mock.invocationCallOrder[0]);
  });
  test('never recovers or releases merely because a heartbeat is stale', async () => {
    await expect(main(['reconcile-activity', 'admin', 'turn'])).rejects.toMatchObject({ code: 'operator_must_prove_old_coordinator_and_entire_agent_tree_terminated' });
    expect(service.gateway.request).not.toHaveBeenCalled();
  });
  test('lost recovery response is reconciled by current generation, not another ownership guess', async () => {
    const args = ['reconcile-activity', 'admin', 'turn', '--old-coordinator-and-agent-terminated', 'CONFIRMED'];
    service.gateway.request.mockResolvedValueOnce({ activities: [{ id: 'codex_test', coordinator_id: 'old', generation: 1, status: 'active' }] }).mockRejectedValueOnce(new Error('lost reply'));
    await expect(main(args)).rejects.toThrow('lost reply');
    service.gateway.request.mockResolvedValueOnce({ activities: [{ id: 'codex_test', coordinator_id: 'reconcile_codex_test', generation: 2, status: 'active' }] }).mockResolvedValueOnce({ status: 'released' });
    await main(args);
    expect(service.gateway.request.mock.calls.filter(call => call[1].endsWith('/recover'))).toHaveLength(1);
    expect(service.gateway.request).toHaveBeenLastCalledWith('POST', '/batch/activities/codex_test/release', { coordinator_id: 'reconcile_codex_test', generation: 2, agent_terminated: true });
    expect(Turn.updateOne).toHaveBeenLastCalledWith(expect.objectContaining({ _id: 'turn',
      'batchActivity.id': 'codex_test', 'batchActivity.coordinatorId': 'reconcile_codex_test', 'batchActivity.generation': 2 }),
    { $set: expect.objectContaining({ 'batchActivity.state': 'released', 'batchActivity.terminationProven': true }) }, expect.any(Object));
  });
  test.each([
    ['foreign', 1, 'active'], ['old', 2, 'active'], ['foreign', 1, 'released'],
    ['reconcile_codex_test', 3, 'active'], ['old', 1, 'unknown'],
  ])('refuses an unexpected listed owner, generation or status (%s, %i, %s)', async (coordinator_id, generation, status) => {
    service.gateway.request.mockResolvedValueOnce({ activities: [{ id: 'codex_test', coordinator_id, generation, status }] });
    await expect(main(['reconcile-activity', 'admin', 'turn', '--old-coordinator-and-agent-terminated', 'CONFIRMED']))
      .rejects.toMatchObject({ code: 'activity_owner_conflict' });
    expect(service.gateway.request).toHaveBeenCalledTimes(1);
    expect(Turn.updateOne).not.toHaveBeenCalled();
  });
  test('missing remote activity is not proof of release', async () => {
    service.gateway.request.mockResolvedValueOnce({ activities: [] });
    await expect(main(['reconcile-activity', 'admin', 'turn', '--old-coordinator-and-agent-terminated', 'CONFIRMED'])).rejects.toMatchObject({ code: 'activity_missing_do_not_assume_released' });
    expect(service.gateway.request).toHaveBeenCalledTimes(1);
  });
  test('rechecks the transferred generation and requires a matching proof write before release', async () => {
    const old = { id: 'codex_test', coordinator_id: 'old', generation: 1, status: 'active' };
    const recovered = { ...old, coordinator_id: 'reconcile_codex_test', generation: 2 };
    const args = ['reconcile-activity', 'admin', 'turn', '--old-coordinator-and-agent-terminated', 'CONFIRMED'];
    service.gateway.request.mockResolvedValueOnce({ activities: [old] }).mockResolvedValueOnce(recovered)
      .mockResolvedValueOnce({ activities: [recovered] });
    Turn.updateOne.mockResolvedValueOnce({ matchedCount: 0 });
    await expect(main(args)).rejects.toMatchObject({ code: 'activity_owner_conflict' });
    expect(service.gateway.request.mock.calls.map(call => call[1])).toEqual([
      '/batch/activities', '/batch/activities/codex_test/recover', '/batch/activities',
    ]);
    expect(Turn.updateOne).toHaveBeenCalledWith({
      _id: 'turn', 'batchActivity.id': old.id, 'batchActivity.coordinatorId': 'old', 'batchActivity.generation': 1,
    }, { $set: { 'batchActivity.coordinatorId': recovered.coordinator_id, 'batchActivity.generation': 2,
      'batchActivity.terminationProven': true, 'batchActivity.state': 'release_pending' } }, expect.any(Object));
  });
  test('reconciles an already released activity without sending a Gateway mutation', async () => {
    service.gateway.request.mockResolvedValueOnce({ activities: [{ id: 'codex_test',
      coordinator_id: 'reconcile_codex_test', generation: 2, status: 'released' }] });
    await main(['reconcile-activity', 'admin', 'turn', '--old-coordinator-and-agent-terminated', 'CONFIRMED']);
    expect(service.gateway.request).toHaveBeenCalledTimes(1);
    expect(Turn.updateOne).toHaveBeenCalledWith(expect.objectContaining({ 'batchActivity.coordinatorId': 'old', 'batchActivity.generation': 1 }),
      { $set: { 'batchActivity.coordinatorId': 'reconcile_codex_test', 'batchActivity.generation': 2,
        'batchActivity.terminationProven': true, 'batchActivity.state': 'released' } }, expect.any(Object));
  });
});
