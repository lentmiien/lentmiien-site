const mongoose = require('mongoose');
const { randomUUID } = require('node:crypto');
const models = require('../../models/hardware_watch');
const { Settings, Product, Alert, Report, Digest } = models;
const settings = require('../../services/hardwareWatch/settings');
const { parseFeed } = require('../../services/hardwareWatch/feeds');
const { WATCH, DAY, POLL_MS, defaultRules, SPECS } = require('../../services/hardwareWatch/definitions');
const { InvalidAnalysis, parseAnalysis } = require('../../services/hardwareWatch/analysis');
const { createWorker, initializeStorage, processNext, processBatch } = require('../../services/hardwareWatch/worker');
const { pollSources, ingestArticles } = require('../../services/hardwareWatch/ingestion');
const { publishReports } = require('../../services/hardwareWatch/catalog');
const { queueAlert, deliverAlerts, generateDueDigest } = require('../../services/hardwareWatch/history');
const dashboard = require('../../services/hardwareWatch/dashboard');

// Only create/drop a unique fixture database on an explicitly supplied loopback test server.
const uri = process.env.HARDWARE_WATCH_TEST_MONGO_URI;
if (uri && !/^mongodb:\/\/127\.0\.0\.1:\d+\/hardware_watch_test$/.test(uri)) throw new Error('Invalid Hardware Watch test MongoDB URI');
const suite = uri ? describe : describe.skip;
suite('Hardware Watch on disposable MongoDB', () => {
  const at = new Date('2026-11-08T12:00:00Z');
  const now = () => new Date(at);
  const signal = new AbortController().signal;
  const log = { warning: jest.fn(), error: jest.fn() };
  const specs = Object.fromEntries(Object.keys(SPECS).map(key => [key, null]));
  const makeItems = (report, stage = 'announced') => parseAnalysis(JSON.stringify({ items: [{
    name: report.sourceKind === 'official' ? 'GeForce RTX Fixture' : 'RTX Fixture', manufacturer: 'NVIDIA',
    type: 'GPU', stage, score: 96, summary: 'Synthetic announcement.', specs: { ...specs,
      memoryGB: report.sourceKind === 'official' ? 96 : 80, powerW: report.sourceKind === 'news' ? 250 : null },
  }] }));
  const rules = { ...defaultRules(), enabled: true };
  const source = { name: 'Synthetic news', kind: 'news', url: 'https://press.example.com/rss', enabled: true };
  const article = (suffix, date = at) => parseFeed('<rss><channel><item><title>Fixture GPU</title><link>https://press.example.com/' + suffix
    + '</link><pubDate>' + date.toUTCString() + '</pubDate></item></channel></rss>', source.url);
  beforeAll(async () => {
    await mongoose.connect(uri, { dbName: 'hardware_watch_test_' + randomUUID().replaceAll('-', ''), serverSelectionTimeoutMS: 3000 });
    await initializeStorage();
  });
  afterAll(async () => {
    try { if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase(); }
    finally { await mongoose.disconnect(); }
  });
  beforeEach(async () => {
    jest.clearAllMocks();
    await Promise.all(Object.values(models).map(model => model.deleteMany({})));
    await settings.initialize(at);
  });
  test('source edits, removal and restart preserve the 12-hour budget, deduplication, validators and backoff', async () => {
    const original = await settings.readSettings();
    expect(original.sources).toHaveLength(13);
    await Settings.updateOne({ _id: WATCH }, { $set: { sources: [] } });
    await settings.addSource(source);
    await expect(settings.addSource(source)).rejects.toMatchObject({ status: 409 });
    const rows = article('first');
    let time = +at;
    const clock = () => new Date(time);
    const fetch = jest.fn().mockResolvedValueOnce({ articles: rows, etag: '"tag"', modified: null })
      .mockResolvedValueOnce({ unchanged: true }).mockRejectedValue(new Error('fixture failure'));
    const poll = () => pollSources(signal, { fetch, now: clock, log });
    await Promise.all([poll(), poll()]);
    expect(fetch).toHaveBeenCalledTimes(1);
    await settings.initialize(at);
    time += POLL_MS - 1;
    await poll();
    expect(fetch).toHaveBeenCalledTimes(1);
    time++;
    await poll();
    expect(fetch.mock.calls[1][0]).toMatchObject({ etag: '"tag"' });
    const saved = (await settings.readSettings()).sources[0];
    await settings.editSource(String(saved._id), { ...source, name: 'New name', url: 'https://other.example.com/feed' });
    expect((await settings.readSettings()).sources[0]).toMatchObject({ etag: null, checkedAt: null });
    for (let index = 0; index < 3; index++) { time += POLL_MS; await poll(); }
    expect(fetch).toHaveBeenCalledTimes(4); // Second failure backed off through the following scan.
    await settings.removeSource(String(saved._id));
    await settings.initialize(at);
    expect((await settings.readSettings()).sources).toEqual([]);
    expect(await Report.countDocuments()).toBe(1);
    await expect(settings.editSource(String(saved._id), source)).rejects.toMatchObject({ status: 404 });
  });
  test('durable jobs wait through busy/unknown GPU and crash recovery, then merge reports and deduplicate alerts and weekly digests', async () => {
    await settings.saveRules(rules);
    await ingestArticles(article('one'), source, at);
    const official = { ...source, name: 'Official newsroom', kind: 'official' };
    await ingestArticles(article('two'), official, at);
    await ingestArticles(article('one'), official, at);
    const busy = { availability: jest.fn().mockResolvedValueOnce({ state: 'busy', reason: 'GPU reserved' }).mockRejectedValueOnce(new Error('offline')), analyze: jest.fn() };
    await processNext(signal, { gateway: busy, now, log });
    expect(await settings.readSettings()).toMatchObject({ gpuState: 'busy', gpuReason: 'GPU reserved' });
    await processNext(signal, { gateway: busy, now, log });
    expect(await settings.readSettings()).toMatchObject({ gpuState: 'unavailable', gpuReason: 'GPU check failed' });
    expect(busy.analyze).not.toHaveBeenCalled();
    expect(await Report.countDocuments({ state: 'queued', attempts: 0, expiresAt: null })).toBe(2);
    await Report.updateOne({ state: 'queued' }, { $set: { state: 'processing', leaseToken: 'lost', leaseUntil: new Date(+at - 1) } });
    const gateway = { availability: jest.fn().mockResolvedValue({ state: 'idle', reason: null }), analyze: jest.fn(async row => makeItems(row)) };
    await Promise.all([processNext(signal, { gateway, now, log }), processNext(signal, { gateway, now, log })]);
    await processNext(signal, { gateway, now, log });
    expect(gateway.analyze).toHaveBeenCalledTimes(2);
    expect(await settings.readSettings()).toMatchObject({ gpuState: 'idle', gpuReason: null });
    expect(await Report.countDocuments({ state: 'analyzed' })).toBe(2);
    const publish = () => publishReports({ signal, queueAlert, now });
    await publish();
    const product = await Product.findOne().lean();
    expect(await Product.countDocuments()).toBe(1);
    expect(product).toMatchObject({ specs: { memoryGB: 96, powerW: 250 }, evidence: { memoryGB: { sourceName: 'Official newsroom' } } });
    expect((await dashboard.productDetail(product._id, 1)).history.rows).toHaveLength(2);
    expect((await dashboard.catalogue(dashboard.catalogFilter({ q: 'NVIDIA RTX', type: 'GPU' }))).rows).toHaveLength(1);
    const pending = await Alert.findOne().lean();
    expect(pending.state).toBe('pending');
    // Simulate losing the final publication update after the product and alert were saved.
    await Report.updateOne({ state: 'complete' }, { $set: { state: 'analyzed' } });
    await publish();
    const notify = jest.fn().mockResolvedValue({});
    await Promise.all([deliverAlerts(signal, { notify, now, log }), deliverAlerts(signal, { notify, now, log })]);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(await Alert.countDocuments({ state: 'sent' })).toBe(1);
    await generateDueDigest(at);
    expect(await Digest.countDocuments()).toBe(0);
    const monday = new Date('2026-11-09T00:00:00Z');
    await generateDueDigest(monday);
    await generateDueDigest(monday);
    const digest = await Digest.findOne().lean();
    expect(digest).toMatchObject({ _id: '2026-11-02', reportCount: 2, productCount: 1,
      categories: [{ name: 'GPU', count: 1 }], highlights: [{ productKey: product._id, reportCount: 2 }] });
    await generateDueDigest(new Date(+monday + 7 * DAY));
    expect(await Digest.findById('2026-11-09').lean()).toMatchObject({ productCount: 0, previousProductCount: 1, reportCount: 0, highlights: [] });
    expect((await dashboard.overview()).productCount).toBe(1);
  });
  test('source and queue caps preserve existing queued work and defer outbound requests', async () => {
    const { MAX_SOURCES, QUEUE_LIMIT, FEED_ITEMS } = require('../../services/hardwareWatch/definitions');
    await Promise.all(Array.from({ length: MAX_SOURCES }, (_, i) => settings.addSource({ ...source, url: source.url + i })
      .catch(error => { if (error.status !== 409) throw error; })));
    expect((await settings.readSettings()).sources).toHaveLength(MAX_SOURCES);
    const count = QUEUE_LIMIT - FEED_ITEMS + 1;
    await Report.collection.insertMany(Array.from({ length: count }, (_, i) => ({ _id: 'queued-' + i, state: 'queued' })));
    const fetch = jest.fn();
    await pollSources(signal, { fetch, now, log });
    expect(fetch).not.toHaveBeenCalled();
    expect(await Report.countDocuments({ state: 'queued' })).toBe(count);
  });
  test('returning feed evidence retries a legacy empty extraction only once', async () => {
    const rows = article('retry');
    await ingestArticles(rows, source, at);
    await Report.updateOne({ _id: rows[0]._id }, { state: 'ignored', excerpt: '', expiresAt: at });
    await ingestArticles(rows, source, at);
    expect(await Report.findById(rows[0]._id).lean()).toMatchObject({ state: 'queued' });
    await processNext(signal, { gateway: { availability: async () => ({ state: 'idle', reason: null }), analyze: async () => [] }, now, log });
    await ingestArticles(rows, source, at);
    expect(await Report.findById(rows[0]._id).lean()).toMatchObject({ state: 'ignored', completedAt: at });
  });
  test('a batch checkpoints at most five reports, publishes matches and records empty extractions', async () => {
    for (let i = 0; i < 7; i++) await ingestArticles(article('batch' + i), source, at);
    const reserved = { availability: async () => ({ state: 'idle', reason: null }),
      analyze: jest.fn(async row => makeItems(row)).mockResolvedValueOnce([]) };
    const gateway = { startBatch: jest.fn(() => reserved) };
    expect(await processBatch(signal, { gateway, log })).toBe(5);
    expect(gateway.startBatch).toHaveBeenCalledTimes(1);
    expect(await Report.countDocuments({ state: 'queued' })).toBe(2);
    expect(await Report.countDocuments({ state: 'ignored', completedAt: { $ne: null } })).toBe(1);
    await publishReports({ signal, queueAlert, now: () => new Date() });
    expect(await Report.countDocuments({ state: 'complete' })).toBe(4);
    expect((await dashboard.overview()).productCount).toBe(1);
  });
  test('the normal worker entry point drains a saved job after startup and survives a second start', async () => {
    const original = process.env.HARDWARE_WATCH_ENABLED;
    process.env.HARDWARE_WATCH_ENABLED = 'true';
    // No outbound provider calls: scans are not due, and the injected model reads only the fixture.
    await Settings.updateOne({ _id: WATCH }, { $set: { nextPollAt: new Date(Date.now() + DAY), nextDigestAt: new Date(Date.now() + DAY) } });
    const gateway = { availability: jest.fn().mockResolvedValue({ state: 'idle', reason: null }), analyze: jest.fn(async r => makeItems(r)) };
    gateway.startBatch = () => gateway;
    const worker = createWorker({ gateway, ready: () => true, log });
    try {
      for (const id of ['on-start', 'after-restart']) {
        await ingestArticles(article(id), source, at);
        worker.start();
        worker.start();
        const deadline = Date.now() + 3500;
        while (Date.now() < deadline && !await Report.exists({ _id: article(id)[0]._id, state: 'complete' })) {
          await new Promise(resolve => setTimeout(resolve, 25));
        }
        expect(await Report.exists({ _id: article(id)[0]._id, state: 'complete' })).toBeTruthy();
        worker.stop();
      }
      expect(gateway.analyze).toHaveBeenCalledTimes(2);
      expect(await Product.countDocuments()).toBe(1);
      expect(await Alert.countDocuments()).toBe(0);
    } finally {
      worker.stop();
      if (original === undefined) delete process.env.HARDWARE_WATCH_ENABLED;
      else process.env.HARDWARE_WATCH_ENABLED = original;
    }
  });
  test('late busy responses preserve the job, invalid replies have bounded retries, and obsolete alert rules suppress delivery', async () => {
    await ingestArticles(article('bad'), source, at);
    let time = +at;
    const clock = () => new Date(time);
    const gateway = { availability: async () => ({ state: 'idle', reason: null }), analyze: jest.fn().mockRejectedValueOnce({ response: { status: 409 } })
      .mockRejectedValue(new InvalidAnalysis()) };
    await processNext(signal, { gateway, now: clock, log });
    expect(await Report.findOne().lean()).toMatchObject({ state: 'queued', attempts: 0 });
    for (let round = 0; round < 3; round++) {
      time += 16 * 60000;
      await processNext(signal, { gateway, now: clock, log });
    }
    expect(await Report.findOne().lean()).toMatchObject({ state: 'failed', attempts: 3 });
    const report = { ...article('bad')[0], sourceKind: 'news' };
    await settings.saveRules(rules);
    await queueAlert(makeItems(report)[0], report, at);
    await settings.saveRules(defaultRules());
    const notify = jest.fn();
    await deliverAlerts(signal, { notify, now, log });
    expect(notify).not.toHaveBeenCalled();
    expect(await Alert.findOne().lean()).toMatchObject({ state: 'suppressed' });
    await settings.saveRules(rules);
    const released = makeItems(report, 'released')[0];
    await queueAlert(released, report, at);
    notify.mockRejectedValue(new Error('connection lost'));
    await deliverAlerts(signal, { notify, now, log });
    await queueAlert(released, report, at);
    await deliverAlerts(signal, { notify, now, log });
    expect(notify).toHaveBeenCalledTimes(1);
    expect(await Alert.countDocuments({ state: 'unconfirmed' })).toBe(1);
  });
});
