const http = require('node:http');
const { once } = require('node:events');
const EmbeddingApiService = require('../../services/embeddingApiService');

jest.mock('../../database', () => ({ VectorEmbedding: {}, VectorEmbeddingHighQuality: {} }));
jest.mock('../../utils/apiDebugLogger', () => ({ createApiDebugLogger: () => jest.fn() }));
jest.mock('../../utils/logger', () => ({ notice: jest.fn(), error: jest.fn() }));

let server, url;
beforeEach(async () => {
  server = http.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  url = 'http://127.0.0.1:' + server.address().port;
});
afterEach(async () => {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
});

test('a delayed embedding reply within budget retains its JSON and response headers', async () => {
  let request;
  server.on('request', async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    request = { method: req.method, path: req.url, body: JSON.parse(Buffer.concat(chunks)) };
    const timer = setTimeout(() => res.writeHead(200, { 'X-Test': 'ok' }).end('{"vectors":[[1]]}'), 60);
    res.on('close', () => clearTimeout(timer));
  });
  const service = new EmbeddingApiService({ apiBase: url, timeoutMs: 3000 });
  const reply = await service.fetchJson(service.baseUrl, {
    method: 'POST', body: '{"texts":["test"]}', headers: { 'Content-Type': 'application/json' },
  });
  expect(request).toEqual({ method: 'POST', path: '/embed/mpnet', body: { texts: ['test'] } });
  expect(reply).toMatchObject({ status: 200, data: { vectors: [[1]] }, responseHeaders: { 'x-test': 'ok' } });
});

test.each(['headers', 'body'])('the overall budget expires while waiting for %s', async phase => {
  server.on('request', (_req, res) => {
    if (phase === 'body') res.writeHead(200).write('{"vectors":');
  });
  const service = new EmbeddingApiService({ timeoutMs: 150 });
  await expect(service.fetchJson(url)).rejects.toMatchObject({ code: 'ETIMEOUT', responseBody: null });
});

test('HTTP errors retain the upstream status and parsed diagnostic body', async () => {
  server.on('request', (_req, res) => res.writeHead(503, { 'Retry-After': '30' }).end('{"error":"busy"}'));
  await expect(new EmbeddingApiService().fetchJson(url)).rejects.toMatchObject({
    status: 503, responseBody: { error: 'busy' }, responseHeaders: { 'retry-after': '30' },
  });
});

test('a reset reports its transport code without attaching the embedding request', async () => {
  server.on('request', req => req.socket.destroy());
  const service = new EmbeddingApiService();
  const request = { method: 'POST', body: '{"texts":["private fixture text"]}' };
  const error = await service.fetchJson(url, request).catch(cause => cause);
  expect(error).toMatchObject({ code: 'ECONNRESET', message: 'Embedding API transport failed.' });
  expect(error).not.toHaveProperty('config');
});
