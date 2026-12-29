const mockRecord = jest.fn().mockResolvedValue(undefined);
jest.mock('axios', () => jest.fn());
jest.mock('../../utils/logger', () => ({
  notice: jest.fn(), warning: jest.fn(), error: jest.fn(), debug: jest.fn(),
}));
jest.mock('../../utils/apiDebugLogger', () => ({ createApiDebugLogger: () => mockRecord }));
jest.mock('../../services/trainingDataService', () => jest.fn(() => ({
  listGroupsWithStats: async () => { throw new Error('PRIVATE database message'); },
})));

const axios = require('axios');
const logger = require('../../utils/logger');
const admin = require('../../controllers/qwen3LoraAdminController');
const quantized = require('../../controllers/qwen3QloraAdminController');
const user = require('../../controllers/qwen3LoraController');

async function invoke(handler, params = {}, body = {}) {
  const req = { method: 'POST', originalUrl: '/PRIVATE?x=PRIVATE', user: { name: 'PRIVATE' },
    ip: '192.0.2.57', connection: { remoteAddress: 'PRIVATE' }, params, body };
  const res = {
    status: jest.fn().mockReturnThis(), json: jest.fn(), send: jest.fn(),
    render: jest.fn((_view, _data, cb) => cb(null, 'fallback')),
  };
  await handler(req, res);
  await new Promise(resolve => setImmediate(resolve));
  return res;
}

afterEach(() => {
  const logs = JSON.stringify([mockRecord.mock.calls, ...Object.values(logger).map(fn => fn.mock.calls)]);
  expect(logs).not.toMatch(/PRIVATE|192\.0\.2\.57|https?:\/\/|originalUrl|remoteAddress/);
});

test('container actions log outcome without request identity, URLs or Gateway response fields', async () => {
  const data = { service: 'PRIVATE', result: { paths: ['PRIVATE'] } };
  axios.mockResolvedValueOnce({ status: 200, headers: { 'x-provider': 'PRIVATE' }, data });
  const res = await invoke(admin.containerAction, { action: 'start' }, { wait: false });
  expect(res.json).toHaveBeenCalledWith(data);
  expect(logger.notice.mock.calls.map(([, options]) => options.metadata)).toEqual([
    { action: 'start', outcome: 'requested', wait: false }, { action: 'start', outcome: 'completed' },
  ]);
  expect(mockRecord).toHaveBeenCalledWith(expect.objectContaining({
    functionName: 'qwen3_lora_container_start', responseBody: expect.objectContaining({ status: 200 }),
  }));
});

test('container failures preserve bounded diagnostics and keep provider messages out of both log sinks', async () => {
  axios.mockRejectedValueOnce(Object.assign(new Error('PRIVATE error'), {
    response: { status: 503, data: { detail: 'PRIVATE detail' } }, code: 'ECONNRESET',
  }));
  const res = await invoke(admin.containerAction, { action: 'stop' });
  expect(res.status).toHaveBeenCalledWith(503);
  expect(logger.warning).toHaveBeenCalledWith('Qwen3 LoRA container action failed', {
    category: 'qwen3_lora_admin', metadata: { action: 'stop', outcome: 'failed', status: 503, code: 'ECONNRESET' },
  });
});

test('invalid actions cannot inject arbitrary log values', async () => {
  const res = await invoke(admin.containerAction, { action: 'PRIVATE' });
  expect(axios).not.toHaveBeenCalled();
  expect(res.status).toHaveBeenCalledWith(400);
  expect(logger.warning.mock.calls[0][1].metadata).toMatchObject({ action: 'unsupported', status: 400 });
});

test.each([['LoRA', admin], ['QLoRA', quantized]])('%s protects IDs, prompts, parameters, errors and stack traces', async (_label, controller) => {
  axios.mockRejectedValueOnce(Object.assign(new Error('PRIVATE error'), { code: 'PRIVATE' }));
  await invoke(controller.getTrainingJob, { jobId: 'PRIVATE' });
  axios.mockResolvedValueOnce({ status: 200, data: { job_id: 'PRIVATE', status: 'PRIVATE' } });
  await invoke(controller.createTrainingJob, {}, {
    dataset_id: 'PRIVATE', adapter_name: 'PRIVATE', params: { target_modules: ['PRIVATE'] },
  });
  axios.mockResolvedValueOnce({ status: 200, data: { content: 'PRIVATE', usage: { prompt_tokens: 'PRIVATE' } } });
  await invoke(controller.generate, {}, { prompt: 'PRIVATE' });
  expect(mockRecord).toHaveBeenCalledTimes(3);
  await invoke(controller.render);
  expect(logger.error).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({
    metadata: expect.objectContaining({ route: 'render' }),
  }));
});

test('partial dashboard and user state failures do not log provider text', async () => {
  axios.mockRejectedValue(Object.assign(new Error('PRIVATE'), { code: 'PRIVATE' }));
  for (const controller of [admin, quantized, user]) {
    const res = await invoke(controller.state);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ errors: expect.any(Object) }));
  }
  expect(logger.warning).toHaveBeenCalled();
});
