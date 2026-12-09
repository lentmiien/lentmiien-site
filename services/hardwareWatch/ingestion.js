const { Settings, Report } = require('../../models/hardware_watch');
const logger = require('../../utils/logger');
const { safeErrorCode } = require('../connectivityProbe');
const { fetchFeed, FeedError } = require('./feeds');
const { WATCH, POLL_MS, DAY, QUEUE_LIMIT, FEED_ITEMS, ACTIVE_REPORT_STATES } = require('./definitions');

async function ingestArticles(articles, source, at) {
  if (!articles.length) return;
  const writes = articles.map(({ relevant, ...article }) => ({ updateOne: {
    filter: { _id: article._id }, upsert: true, update: { $setOnInsert: {
      ...article, excerpt: relevant ? article.excerpt : '', state: relevant ? 'queued' : 'ignored',
      discoveredAt: at, nextTryAt: at, attempts: 0, publishers: [source.name],
      sourceName: source.name, sourceKind: source.kind,
      ...(relevant ? {} : { expiresAt: new Date(+at + 90 * DAY) }),
    } },
  } }));
  // Older empty extractions discarded the excerpt. Recover it from the feed
  // when the same relevant article reappears, then retry the revised prompt once.
  for (const article of articles.filter(row => row.relevant)) {
    writes.push({ updateOne: {
      filter: { _id: article._id, state: 'ignored', completedAt: null },
      update: { $set: { state: 'queued', title: article.title, excerpt: article.excerpt,
        nextTryAt: at, attempts: 0 }, $unset: { expiresAt: 1 } },
    } });
  }
  await Report.bulkWrite(writes);
  await Report.updateMany({ _id: { $in: articles.map(article => article._id) }, 'publishers.31': { $exists: false } },
    { $addToSet: { publishers: source.name } });
}

async function pollSources(signal, { fetch = fetchFeed, now = () => new Date(), log = logger } = {}) {
  const at = now();
  const settings = await Settings.findOneAndUpdate({ _id: WATCH, nextPollAt: { $lte: at } },
    { $set: { lastPollAt: at, nextPollAt: new Date(+at + POLL_MS) } }).lean();
  if (!settings) return;
  const due = settings.sources.filter(s => s.enabled && (!s.nextTryAt || s.nextTryAt <= at))
    .sort((a, b) => (a.checkedAt || 0) - (b.checkedAt || 0));
  for (const source of due) {
    signal.throwIfAborted();
    const backlog = await Report.countDocuments({ state: { $in: ACTIVE_REPORT_STATES } }).limit(QUEUE_LIMIT);
    if (backlog > QUEUE_LIMIT - FEED_ITEMS) {
      log.warning('Hardware Watch deferred feed polling until the analysis queue drains', { category: 'hardware_watch', metadata: { backlog } });
      break;
    }
    const current = { _id: WATCH, sources: { $elemMatch: { _id: source._id, url: source.url, enabled: true } } };
    if (!await Settings.exists(current)) continue;
    let result;
    let health = { checkedAt: at };
    try {
      result = await fetch(source, { signal });
    } catch (error) {
      signal.throwIfAborted();
      const failures = (source.failures || 0) + 1;
      const outcome = error instanceof FeedError ? error.message : safeErrorCode(error);
      Object.assign(health, { outcome, failures, nextTryAt: new Date(+at + Math.min(4 * DAY, POLL_MS * 2 ** Math.min(3, failures - 1))) });
      log.warning('Hardware Watch feed check failed; review its URL and source health', {
        category: 'hardware_watch', metadata: { sourceId: String(source._id), outcome, failures },
      });
    }
    if (result) {
      signal.throwIfAborted();
      if (!await Settings.exists(current)) continue;
      if (!result.unchanged) await ingestArticles(result.articles, source, at);
      Object.assign(health, { outcome: result.unchanged ? 'unchanged' : 'ok',
        lastSuccessAt: at, failures: 0, nextTryAt: null });
      if (!result.unchanged) Object.assign(health, { validatorUrl: result.validatorUrl, etag: result.etag, modified: result.modified });
    }
    const update = Object.fromEntries(Object.entries(health).map(([key, value]) => ['sources.$.' + key, value]));
    const saved = await Settings.updateOne(current, { $set: update });
    if (result && source.failures > 0 && saved.modifiedCount === 1) {
      log.notice('Hardware Watch feed polling recovered', {
        category: 'hardware_watch', metadata: { sourceId: String(source._id), previousFailures: source.failures, outcome: health.outcome },
      });
    }
  }
}
module.exports = { pollSources, ingestArticles };
