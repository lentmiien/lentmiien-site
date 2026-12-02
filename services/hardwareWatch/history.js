const { Alert, Digest, Settings, Report } = require('../../models/hardware_watch');
const { sendPushoverNotification } = require('../../utils/pushover');
const logger = require('../../utils/logger');
const { WATCH, DAY } = require('./definitions');

function matches(rules, item, at) {
  return Boolean(rules?.enabled && item.publishedAt && item.publishedAt <= at && +at - item.publishedAt <= 7 * DAY
    && item.score >= rules.minScore && rules.stages.includes(item.stage) && rules.types.includes(item.type)
    && (rules.minMemoryGB == null || (item.memoryGB != null && item.memoryGB >= rules.minMemoryGB)));
}
async function queueAlert(item, report, at, product) {
  const { rules } = await Settings.findById(WATCH, 'rules').lean();
  const memory = product?.evidence?.memoryGB;
  const confirmedMemory = memory && !['rumored', 'leaked'].includes(memory.stage);
  const event = { productKey: item.key, name: item.manufacturer + ' ' + item.name, type: item.type,
    stage: item.stage, score: item.score, memoryGB: confirmedMemory ? product.specs.memoryGB : item.specs.memoryGB, publishedAt: report.publishedAt,
    summary: item.summary, url: report.url };
  if (!matches(rules, event, at)) return;
  await Alert.updateOne({ _id: item.key + ':' + item.stage }, { $setOnInsert: {
    ...event, state: 'pending', rules, createdAt: at,
  } }, { upsert: true });
}
async function deliverAlerts(signal, { notify = sendPushoverNotification, now = () => new Date(), log = logger } = {}) {
  const recovered = await Alert.updateMany({ state: 'sending', attemptedAt: { $lt: new Date(+now() - 5 * 60000) } },
    { $set: { state: 'unconfirmed' } });
  if (recovered.modifiedCount) log.warning('Hardware Watch found interrupted Pushover deliveries; review alert history', { category: 'hardware_watch' });
  for (let count = 0; count < 8; count++) {
    signal.throwIfAborted();
    const event = await Alert.findOneAndUpdate({ state: 'pending' }, { $set: { state: 'sending', attemptedAt: now() } },
      { sort: { createdAt: 1 }, returnDocument: 'after' }).lean();
    if (!event) return;
    const { rules } = await Settings.findById(WATCH, 'rules').lean();
    let state = 'suppressed';
    if (matches(rules, event, now())) {
      signal.throwIfAborted();
      try {
        await notify({ title: ('Hardware Watch · ' + event.name).slice(0, 200),
          message: (event.stage + ' · Relevance ' + event.score + '/100\n' + event.summary + '\n' + event.url).slice(0, 1024) });
        state = 'sent';
      } catch (error) {
        // Pushover has no idempotency key. An ambiguous transport outcome must not be resent.
        const status = error.response?.status;
        state = (status >= 400 && status < 500) || error.message?.startsWith('Pushover is not configured')
          || error.message === 'Pushover rejected the notification' ? 'failed' : 'unconfirmed';
        log.error('Hardware Watch Pushover delivery failed; check configuration and alert history', {
          category: 'hardware_watch', metadata: { alertId: event._id, state, status },
        });
      }
    }
    await Alert.updateOne({ _id: event._id, state: 'sending' }, { $set: { state, sentAt: state === 'sent' ? now() : null } });
  }
}

async function generateDueDigest(at = new Date()) {
  const settings = await Settings.findOne({ _id: WATCH, nextDigestAt: { $lte: at } }, 'nextDigestAt').lean();
  if (!settings) return;
  const end = settings.nextDigestAt;
  const start = new Date(+end - 7 * DAY);
  const filter = { state: 'complete', completedAt: { $gte: start, $lt: end } };
  const [reportCount, [products], previous] = await Promise.all([
    Report.countDocuments(filter),
    Report.aggregate([
      { $match: filter }, { $unwind: '$items' }, { $sort: { 'items.score': -1, publishedAt: -1, _id: 1 } },
      { $group: { _id: '$items.key', item: { $first: '$items' }, sourceName: { $first: '$sourceName' },
        url: { $first: '$url' }, reportCount: { $sum: 1 } } },
      { $facet: {
        total: [{ $count: 'count' }],
        categories: [{ $group: { _id: '$item.type', count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } }],
        highlights: [{ $sort: { 'item.score': -1, reportCount: -1, _id: 1 } }, { $limit: 12 }],
      } },
    ]).option({ maxTimeMS: 20000 }),
    Digest.findById(new Date(+start - 7 * DAY).toISOString().slice(0, 10), 'productCount').lean(),
  ]);
  const highlights = products.highlights.map(({ _id, item, sourceName, url, reportCount }) => ({
    productKey: _id, name: item.manufacturer + ' ' + item.name, stage: item.stage, score: item.score,
    summary: item.summary, sourceName, url, reportCount,
  }));
  await Digest.updateOne({ _id: start.toISOString().slice(0, 10) }, { $setOnInsert: {
    start, end, reportCount, productCount: products.total[0]?.count || 0, previousProductCount: previous?.productCount ?? null,
    categories: products.categories.map(row => ({ name: row._id, count: row.count })), highlights,
  } }, { upsert: true });
  await Settings.updateOne({ _id: WATCH, nextDigestAt: end }, { $set: { nextDigestAt: new Date(+end + 7 * DAY) } });
}
module.exports = { matches, queueAlert, deliverAlerts, generateDueDigest };
