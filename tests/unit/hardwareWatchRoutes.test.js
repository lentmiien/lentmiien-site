const express = require('express');
const path = require('node:path');
const { createHardwareWatchRouter } = require('../../routes/hardwareWatch');
const { READ, MANAGE, defaultRules } = require('../../services/hardwareWatch/definitions');
const { resolvePolicy, navigationFor } = require('../../services/accountSurfacePolicy');

const roleModel = { findOne: jest.fn() };
jest.mock('../../services/hardwareWatch/gateway', () => ({ modelOptions: async () => ['qwen4-35b-a3b-radiance'] }));
const store = { saveModel: jest.fn(), readSettings: jest.fn(), addSource: jest.fn(), editSource: jest.fn(), removeSource: jest.fn(), saveRules: jest.fn() };
const data = { overview: jest.fn(), catalogue: jest.fn(), productDetail: jest.fn(), digests: jest.fn(), alerts: jest.fn() };
const token = 'a'.repeat(43);
const sourceId = 'b'.repeat(24);
const productKey = 'c'.repeat(64);
const settings = { sources: [{ _id: sourceId, name: '<script>test</script>', url: 'https://example.com/rss', kind: 'news',
  enabled: true, failures: 1, outcome: 'http_403' }], rules: defaultRules(), nextDigestAt: new Date('2026-12-07') };
const product = { _id: productKey, name: 'GPU <mark>', manufacturer: 'Example', type: 'GPU', stage: 'announced', score: 95,
  specs: { memoryGB: 64 }, summary: 'A sample model.' };
const history = { rows: [], page: 1, more: true };
let user, authenticated, base, server;

beforeAll(async () => {
  const app = express();
  app.set('views', path.join(__dirname, '../../views')).set('view engine', 'pug');
  app.use((req, _res, next) => {
    req.user = user;
    req.isAuthenticated = () => authenticated;
    req.session = { csrfToken: token };
    next();
  });
  app.use('/hardware-watch', createHardwareWatchRouter({ roleModel, store, data }));
  await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
  base = 'http://127.0.0.1:' + server.address().port + '/hardware-watch';
});
afterAll(async () => {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
});
beforeEach(() => {
  jest.clearAllMocks();
  user = { _id: sourceId, name: 'fixture', type_user: 'admin' };
  authenticated = true;
  roleModel.findOne.mockResolvedValue(null);
  store.readSettings.mockResolvedValue(settings);
  data.overview.mockResolvedValue({ settings, byState: { queued: 1, gateway_queued: 2, gateway_running: 1, needs_review: 1 },
    lastAnalysis: { state: 'ignored', title: 'A broad market outlook' }, recent: [product], productCount: 1, queueCount: 4, digest: null, alert: null });
  data.catalogue.mockResolvedValue({ rows: [product], page: 1, more: true });
  data.productDetail.mockResolvedValue({ product, history });
  data.digests.mockResolvedValue(history);
  data.alerts.mockResolvedValue(history);
});
function post(pathname, body, headers = {}) {
  return fetch(base + pathname, { method: 'POST', body: new URLSearchParams(body), headers, redirect: 'manual' });
}
const feed = { name: 'Fixture', url: 'https://feed.example.com/rss', kind: 'news', enabled: 'on', _csrf: token };
test('private authorized pages render escaped output, accessible settings forms and working pagination', async () => {
  for (const [url, label] of [['', 'Hardware overview'], ['/catalogue?q=GPU', 'GPU &lt;mark&gt;'],
    ['/catalogue/' + productKey, 'Specifications'], ['/alerts', 'Alert history'], ['/digests', 'Weekly digests'],
    ['/settings', '&lt;script&gt;test&lt;/script&gt;']]) {
    const response = await fetch(base + url);
    const html = await response.text();
    expect(response.status).toBe(200);
    expect(html).toContain(label);
    expect(html).toContain('/css/color-theme.css');
    expect(html).not.toContain('googletagmanager');
    expect(response.headers.get('cache-control')).toContain('private, no-store');
    if (url === '') {
      expect(html).toContain('Awaiting submission · 1');
      expect(html).toContain('Gateway queued · 2');
      expect(html).toContain('Gateway running · 1');
      expect(html).toContain('Gateway outcomes needing review · 1');
      expect(html).not.toContain('Last GPU check');
      expect(html).toContain('No qualifying hardware · A broad market outlook');
    }
    if (url.startsWith('/catalogue?q=')) expect(html).toContain('q=GPU&amp;type=&amp;page=2');
    if (url === '/settings') expect(html).toContain(token);
  }
  expect(store.saveRules).not.toHaveBeenCalled();
});
test('untrusted report text stays escaped and unsafe stored article links render as text', async () => {
  data.alerts.mockResolvedValue({ rows: [{ productKey, name: 'Example', stage: 'announced', score: 99, rules: defaultRules(),
    summary: '<img src=x onerror=bad()>', url: 'javascript:alert(1)', state: 'pending' }], page: 1, more: false });
  const response = await fetch(base + '/alerts');
  const html = await response.text();
  expect(response.status).toBe(200);
  expect(html).toContain('&lt;img src=x onerror=bad()&gt;');
  expect(html).not.toContain('href="javascript:');
});
test('anonymous requests and missing role capabilities deny before lookup or mutation', async () => {
  authenticated = false;
  expect((await fetch(base)).status).toBe(401);
  authenticated = true;
  for (const role of ['family', 'user']) {
    user.type_user = role;
    expect((await fetch(base)).status).toBe(403);
    expect((await post('/settings/sources', feed)).status).toBe(403);
  }
  expect(data.overview).not.toHaveBeenCalled();
  expect(store.addSource).not.toHaveBeenCalled();
});
test('read-only explicit grants see catalogue and navigation, while source changes require a second grant', async () => {
  user.type_user = 'user';
  roleModel.findOne.mockResolvedValue({ permissions: [READ] });
  expect((await fetch(base)).status).toBe(200);
  expect((await fetch(base + '/settings')).status).toBe(403);
  expect((await post('/settings/sources', feed)).status).toBe(403);
  const navigation = navigationFor(await resolvePolicy(user, roleModel));
  expect(navigation.some(row => row.href === '/hardware-watch')).toBe(true);
  roleModel.findOne.mockResolvedValue({ permissions: [READ, MANAGE] });
  const response = await post('/settings/sources', feed);
  expect(response.status).toBe(303);
  expect(response.headers.get('location')).toBe('/hardware-watch/settings?saved=added#sources');
  expect(store.addSource).toHaveBeenCalledWith({ name: feed.name, url: feed.url, enabled: true, kind: 'news' });
});
test('all browser mutations are POST-only, CSRF-protected and validate their entire input', async () => {
  const routes = ['/settings/sources', '/settings/sources/' + sourceId, '/settings/sources/' + sourceId + '/remove', '/settings/rules', '/settings/model'];
  for (const url of routes) {
    expect((await fetch(base + url)).status).toBe(404);
    expect((await post(url, {})).status).toBe(403);
  }
  expect((await post(routes[0], { ...feed, _csrf: 'bad' })).status).toBe(403);
  expect((await post(routes[0], feed, { origin: 'https://other.example.com' })).status).toBe(403);
  expect((await post(routes[0], { ...feed, url: 'http://127.0.0.1' })).status).toBe(400);
  expect((await post(routes[0], { ...feed, role: 'admin' })).status).toBe(400);
  expect((await post(routes[0], { ...feed, name: 'x'.repeat(9000) })).status).toBe(413);
  expect((await post('/settings/sources/not-an-id', feed)).status).toBe(404);
  expect((await fetch(base + '/catalogue?page=0')).status).toBe(400);
  expect(store.addSource).not.toHaveBeenCalled();
  expect((await post(routes[1], feed)).status).toBe(303);
  expect((await post(routes[2], { _csrf: token })).status).toBe(303);
  expect((await post(routes[3], { minScore: '94', stages: 'announced', types: 'GPU', _csrf: token })).status).toBe(303);
  expect(store.saveRules).toHaveBeenCalledWith({ enabled: false, minScore: 94, minMemoryGB: null, stages: ['announced'], types: ['GPU'] });
});

test('only saves available local models and allows reset', async () => {
  const llmModel = 'qwen4-35b-a3b-radiance';
  store.readSettings.mockResolvedValue({ ...settings, llmModel });
  const html = await (await fetch(base + '/settings')).text();
  expect(html).toMatch(/value="qwen4-35b-a3b-radiance" selected/);
  const save = value => post('/settings/model', { llmModel: value, _csrf: token });
  expect((await save('openai/gpt-test')).status).toBe(400);
  expect((await save('x'.repeat(183))).status).toBe(400);
  expect(store.saveModel).not.toHaveBeenCalled();
  expect((await save(llmModel)).status).toBe(303);
  expect(store.saveModel).toHaveBeenCalledWith(llmModel);
  expect((await save('')).status).toBe(303);
});
