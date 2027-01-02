const mongoose = require('mongoose');
const { randomUUID } = require('node:crypto');
const models = require('../../models/hardware_watch');
const { Settings, Product, Alert, Report, Digest } = models;
const settings = require('../../services/hardwareWatch/settings');
const { parseFeed } = require('../../services/hardwareWatch/feeds');
const { WATCH, DAY, POLL_MS, defaultRules, SPECS } = require('../../services/hardwareWatch/definitions');
const { InvalidAnalysis, parseAnalysis } = require('../../services/hardwareWatch/analysis');
const { createWorker, initializeStorage } = require('../../services/hardwareWatch/worker');
const { submitReports, collectReports, POLL_INTERVAL } = require('../../services/hardwareWatch/jobs');
const { createGateway } = require('../../services/hardwareWatch/gateway');
const { JobQueueError } = require('../../services/aiGateway/jobQueue');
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
  const log = { warning: jest.fn(), error: jest.fn(), notice: jest.fn() };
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
  function gatewayFixture(extract = makeItems) {
    const records = new Map();
    return {
      prepare: jest.fn(async row => ({ origin: 'http://fixture.local', target: '/gateway/v1/jobs/llm/chat',
        priority: 3, scope: 'public', contentType: 'application/json', key: randomUUID(), body: JSON.stringify({ title: row.title, sourceKind: row.sourceKind }), retentionMs: DAY })),
      submit: jest.fn(async job => {
        const id = 'fixture-' + job.key;
        records.set(id, JSON.parse(job.body));
        return { id, status: 'queued', retryAfterMs: 1000 };
      }),
      poll: jest.fn(async job => ({ status: 'succeeded', items: extract(records.get(job.id)) })),
    };
  }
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
  const live = process.env.HARDWARE_WATCH_TEST_LIVE_GATEWAY === 'true' ? test : test.skip;
  live('live Gateway queues priority-3 articles, replays a receipt and returns catalogue and empty extractions', async () => {
    const rows = [
      { ...article('gpu')[0], title: 'Northlake Systems launches the AX72 inference accelerator',
        excerpt: 'Northlake Systems announced its AX72 PCIe accelerator today. AX72 has 72 GB of HBM3 memory for local AI inference.' },
      { ...article('outlook')[0], title: 'Monthly GPU industry hiring outlook', excerpt: 'Analysts expect hiring to grow. No products were mentioned.' },
    ];
    await ingestArticles(rows, source, at);
    if (process.env.HARDWARE_WATCH_TEST_MODEL) await settings.saveModel(process.env.HARDWARE_WATCH_TEST_MODEL);
    const gateway = createGateway();
    let verifiedReplay = false;
    const sender = { ...gateway, async submit(job, signal) {
      const first = await gateway.submit(job, signal);
      if (!verifiedReplay) {
        const replay = await gateway.submit(job, signal);
        expect(replay.id === first.id).toBe(true); // Keep bearer receipt IDs out of assertion output.
        verifiedReplay = true;
      }
      return first;
    } };
    await submitReports(signal, { gateway: sender, log });
    expect(verifiedReplay).toBe(true);
    expect(await Report.countDocuments({ state: { $in: ['gateway_queued', 'gateway_running'] }, 'gatewayJob.priority': 3 })).toBe(2);

    const collector = createGateway(); // A fresh client has only the receipts saved in Mongo.
    const deadline = Date.now() + 9 * 60000;
    while (Date.now() < deadline) {
      await collectReports(signal, { gateway: collector, log });
      await publishReports({ signal, queueAlert });
      if (await Report.countDocuments({ state: { $in: ['queued', 'submitting', 'gateway_queued', 'gateway_running'] } }) === 0) break;
      await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL));
    }
    expect((await Report.findById(rows[0]._id, 'state').lean()).state).toBe('complete');
    expect((await Report.findById(rows[1]._id, 'state').lean()).state).toBe('ignored');
    expect(await Product.countDocuments({ name: /AX72/i, 'specs.memoryGB': 72 })).toBe(1);
    expect(await Alert.countDocuments()).toBe(0);
  }, 10 * 60000);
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
    expect(log.notice).not.toHaveBeenCalled();
    fetch.mockResolvedValue({ articles: rows, validatorUrl: 'https://other.example.com/feed', etag: '"tag"' });
    time += POLL_MS;
    await poll();
    expect((await settings.readSettings()).sources[0]).toMatchObject({ failures: 0, outcome: 'ok', lastSuccessAt: clock() });
    time += POLL_MS;
    await poll();
    expect(log.notice.mock.calls).toEqual([['Hardware Watch feed polling recovered', {
      category: 'hardware_watch', metadata: { sourceId: String(saved._id), previousFailures: 2, outcome: 'ok' },
    }]]);
    await settings.removeSource(String(saved._id));
    await settings.initialize(at);
    expect((await settings.readSettings()).sources).toEqual([]);
    expect(await Report.countDocuments()).toBe(1);
    await expect(settings.editSource(String(saved._id), source)).rejects.toMatchObject({ status: 404 });
  });
  test('parallel workers submit once per report, recover old claims, merge results and deduplicate alerts and weekly digests', async () => {
    await settings.saveRules(rules);
    await ingestArticles(article('one'), source, at);
    const official = { ...source, name: 'Official newsroom', kind: 'official' };
    await ingestArticles(article('two'), official, at);
    await ingestArticles(article('one'), official, at);
    await Report.updateOne({ state: 'queued' }, { $set: { state: 'processing', leaseToken: 'lost', leaseUntil: new Date(+at - 1) } });
    const gateway = gatewayFixture();
    await Promise.all([submitReports(signal, { gateway, now, log }), submitReports(signal, { gateway, now, log })]);
    expect(await Report.countDocuments({ state: 'gateway_queued' })).toBe(2);
    expect((await Report.findOne().lean()).gatewayJob).toBeUndefined(); // Receipts are private worker data.
    const later = () => new Date(+at + POLL_INTERVAL);
    await Promise.all([collectReports(signal, { gateway, now: later, log }), collectReports(signal, { gateway, now: later, log })]);
    expect(gateway.submit).toHaveBeenCalledTimes(2);
    expect(gateway.poll).toHaveBeenCalledTimes(2);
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
    await Report.collection.insertMany(Array.from({ length: count }, (_, i) => ({ _id: 'queued-' + i,
      state: ['queued', 'submitting', 'gateway_queued', 'gateway_running'][i % 4] })));
    const fetch = jest.fn();
    await pollSources(signal, { fetch, now, log });
    expect(fetch).not.toHaveBeenCalled();
    expect(await Report.countDocuments()).toBe(count);
  });
  test('returning feed evidence retries a legacy empty extraction only once', async () => {
    const rows = article('retry');
    await ingestArticles(rows, source, at);
    await Report.updateOne({ _id: rows[0]._id }, { state: 'ignored', excerpt: '', expiresAt: at });
    await ingestArticles(rows, source, at);
    expect(await Report.findById(rows[0]._id).lean()).toMatchObject({ state: 'queued' });
    const gateway = gatewayFixture(() => []);
    await submitReports(signal, { gateway, now, log });
    const completedAt = new Date(+at + POLL_INTERVAL);
    await collectReports(signal, { gateway, now: () => completedAt, log });
    await ingestArticles(rows, source, at);
    expect(await Report.findById(rows[0]._id).lean()).toMatchObject({ state: 'ignored', completedAt });
  });
  test('submits the whole backlog before collection, honors polling delays and keeps long-running receipts', async () => {
    for (let i = 0; i < 7; i++) await ingestArticles(article('batch' + i), source, at);
    const gateway = gatewayFixture();
    gateway.poll.mockResolvedValueOnce({ status: 'running', retryAfterMs: 20000 }).mockResolvedValueOnce({ status: 'succeeded', items: [] });
    await submitReports(signal, { gateway, now, log });
    expect(gateway.submit).toHaveBeenCalledTimes(7);
    await collectReports(signal, { gateway, now, log });
    expect(gateway.poll).not.toHaveBeenCalled();
    await collectReports(signal, { gateway, now: () => new Date(+at + POLL_INTERVAL), log });
    expect(await Report.countDocuments({ state: 'gateway_running' })).toBe(1);
    expect(await Report.countDocuments({ state: 'ignored', completedAt: { $ne: null } })).toBe(1);
    await collectReports(signal, { gateway, now: () => new Date(+at + POLL_INTERVAL + 19999), log });
    expect(gateway.poll).toHaveBeenCalledTimes(7);
    await collectReports(signal, { gateway, now: () => new Date(+at + 2 * DAY), log });
    expect(gateway.submit).toHaveBeenCalledTimes(7);
    await publishReports({ signal, queueAlert, now });
    expect(await Report.countDocuments({ state: 'complete' })).toBe(6);
    expect((await dashboard.overview()).productCount).toBe(1);
  });
  test('the normal worker resumes a saved receipt after restart and publishes exactly once', async () => {
    const original = process.env.HARDWARE_WATCH_ENABLED;
    process.env.HARDWARE_WATCH_ENABLED = 'true';
    // No outbound provider calls: scans are not due, and the injected model reads only the fixture.
    await Settings.updateOne({ _id: WATCH }, { $set: { nextPollAt: new Date(Date.now() + DAY), nextDigestAt: new Date(Date.now() + DAY) } });
    const gateway = gatewayFixture();
    const worker = createWorker({ gateway, ready: () => true, log });
    try {
      await ingestArticles(article('restart'), source, at);
      for (const state of ['gateway_queued', 'complete']) {
        worker.start();
        worker.start();
        const deadline = Date.now() + 12000;
        while (Date.now() < deadline && !await Report.exists({ state })) {
          await new Promise(resolve => setTimeout(resolve, 50));
        }
        expect(await Report.exists({ state })).toBeTruthy();
        await worker.stop();
      }
      expect(gateway.submit).toHaveBeenCalledTimes(1);
      expect(gateway.poll).toHaveBeenCalledTimes(1);
      expect(await Product.countDocuments()).toBe(1);
      expect(await Alert.countDocuments()).toBe(0);
    } finally {
      await worker.stop();
      if (original === undefined) delete process.env.HARDWARE_WATCH_ENABLED;
      else process.env.HARDWARE_WATCH_ENABLED = original;
    }
  }, 30000);
  test('replays a lost submission receipt with the exact saved bytes and key across workers', async () => {
    await settings.saveModel('qwen4-35b-a3b-radiance');
    await ingestArticles(article('lost'), source, at);
    const gateway = gatewayFixture();
    const accept = gateway.submit.getMockImplementation();
    gateway.submit.mockImplementationOnce(async job => {
      await accept(job);
      throw new JobQueueError('gateway_unreachable');
    });
    await submitReports(signal, { gateway, now, log });
    expect(gateway.prepare.mock.calls[0][2]).toBe('qwen4-35b-a3b-radiance');
    await settings.saveModel('');
    const original = gateway.submit.mock.calls[0][0];
    const saved = await Report.findOne().select('+gatewayJob').lean();
    expect(saved).toMatchObject({ state: 'submitting', attempts: 0, gatewayJob: { key: original.key, body: original.body } });
    await Report.updateOne({ _id: saved._id }, { $set: { title: 'Changed after send' } });
    const later = () => new Date(+at + 60000);
    await submitReports(signal, { gateway, now: later, log });
    expect(gateway.prepare).toHaveBeenCalledTimes(1);
    expect(gateway.submit.mock.calls[1][0]).toMatchObject({ key: original.key, body: original.body, priority: 3, origin: original.origin });
    expect((await Report.findOne().select('+gatewayJob').lean()).gatewayJob).not.toHaveProperty('key');
    await collectReports(signal, { gateway, now: () => new Date(+at + 65000), log });
    expect(await Report.countDocuments({ state: 'analyzed', gatewayJob: null })).toBe(1);
  });
  test('a late poll response cannot put an already published report back into the queue', async () => {
    await ingestArticles(article('late-poll'), source, at);
    const gateway = gatewayFixture();
    await submitReports(signal, { gateway, now, log });
    let started, reply;
    const polling = new Promise(resolve => { started = resolve; });
    gateway.poll.mockImplementationOnce(() => new Promise(resolve => { reply = resolve; started(); }));
    const old = collectReports(signal, { gateway, now: () => new Date(+at + POLL_INTERVAL), log });
    await polling;
    try {
      await collectReports(signal, { gateway, now: () => new Date(+at + 2 * 60000), log });
      await publishReports({ signal, queueAlert, now });
    } finally {
      reply({ status: 'running', retryAfterMs: 1000 });
      await old;
    }
    expect(await Report.countDocuments({ state: 'complete', gatewayJob: null })).toBe(1);
    expect(gateway.submit).toHaveBeenCalledTimes(1);
  });
  test('a temporary error retrieving one result leaves its receipt intact and other results collectable', async () => {
    for (const suffix of ['one', 'two']) await ingestArticles(article(suffix), source, at);
    const gateway = gatewayFixture();
    await submitReports(signal, { gateway, now, log });
    gateway.poll.mockRejectedValueOnce(new JobQueueError('job_result_unavailable', { status: 503 }));
    await collectReports(signal, { gateway, now: () => new Date(+at + POLL_INTERVAL), log });
    expect(await Report.countDocuments({ state: 'analyzed' })).toBe(1);
    expect(await Report.countDocuments({ state: 'gateway_queued', 'gatewayJob.id': { $type: 'string' } })).toBe(1);
    await collectReports(signal, { gateway, now: () => new Date(+at + 60000), log });
    expect(await Report.countDocuments({ state: 'analyzed' })).toBe(2);
    expect(gateway.submit).toHaveBeenCalledTimes(2);
  });
  test.each(['lost_receipt', 'interrupted', 'expired', 'conflict'])('holds an uncertain %s outcome for review across restarts', async reason => {
    await ingestArticles(article(reason), source, at);
    const gateway = gatewayFixture();
    if (reason === 'expired') gateway.submit.mockRejectedValueOnce(new JobQueueError('gateway_unreachable'));
    if (reason === 'conflict') gateway.submit.mockRejectedValueOnce(new JobQueueError('job_submission_rejected', { status: 409 }));
    if (reason === 'interrupted') gateway.poll.mockResolvedValueOnce({ status: 'interrupted', httpStatus: 503 });
    if (reason === 'lost_receipt') gateway.poll.mockRejectedValueOnce(new JobQueueError('receipt_missing', { status: 404 }));
    await submitReports(signal, { gateway, now, log });
    const later = () => new Date(+at + 2 * DAY);
    await collectReports(signal, { gateway, now: later, log });
    await submitReports(signal, { gateway, now: later, log });
    expect(await Report.countDocuments({ state: 'needs_review' })).toBe(1);
    expect(gateway.submit).toHaveBeenCalledTimes(1);
    expect(log.error).toHaveBeenCalled();
  });
  test('intake backpressure preserves the request, invalid extractions have bounded retries, and obsolete alert rules suppress delivery', async () => {
    await ingestArticles(article('bad'), source, at);
    let time = +at;
    const clock = () => new Date(time);
    const gateway = gatewayFixture();
    gateway.submit.mockRejectedValueOnce(new JobQueueError('job_submission_rejected', { status: 429, headers: { 'retry-after': '65' } }));
    gateway.poll.mockRejectedValue(new InvalidAnalysis());
    expect(await submitReports(signal, { gateway, now: clock, log })).toBe(65000);
    const draft = (await Report.findOne().select('+gatewayJob').lean()).gatewayJob;
    expect(draft).not.toHaveProperty('replayUntil');
    expect(await Report.findOne().lean()).toMatchObject({ state: 'submitting', attempts: 0 });
    time += 2 * DAY; // A definite capacity rejection never started the receipt's retention window.
    for (let round = 0; round < 3; round++) {
      time += 16 * 60000;
      await submitReports(signal, { gateway, now: clock, log });
      time += POLL_INTERVAL;
      await collectReports(signal, { gateway, now: clock, log });
    }
    expect(gateway.submit.mock.calls[1][0].key).toBe(draft.key);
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
