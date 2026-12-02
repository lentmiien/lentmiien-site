const { Product, Report } = require('../../models/hardware_watch');
const { STAGES, SPECS } = require('./definitions');

function preferred(candidate, current) {
  return !current || candidate.rank > current.rank || (candidate.rank === current.rank
    && (+candidate.at > +current.at || (+candidate.at === +current.at && candidate.reportId > current.reportId)));
}
function mergeProduct(previous, item, report) {
  const stage = STAGES.indexOf(item.stage);
  const seen = report.publishedAt && report.publishedAt <= report.discoveredAt ? report.publishedAt : report.discoveredAt;
  // Separate speculation from confirmed evidence before considering publisher and recency.
  const rank = Math.min(stage, 2) * 10 + (report.sourceKind === 'official' ? 5 : 0) + Math.max(stage - 2, 0);
  const citation = { rank, at: seen, reportId: report._id, url: report.url, stage: item.stage, sourceName: report.sourceName };
  const evidence = { ...previous?.evidence };
  const specs = { ...previous?.specs };
  const headline = preferred(citation, evidence.overview);
  if (headline) evidence.overview = citation;
  for (const key of Object.keys(SPECS)) {
    if (item.specs[key] != null && preferred(citation, evidence[key])) {
      specs[key] = item.specs[key];
      evidence[key] = citation;
    }
  }
  const description = headline ? item : previous;
  return {
    manufacturer: description.manufacturer, name: description.name, type: description.type,
    summary: description.summary, score: description.score,
    stage: stage >= STAGES.indexOf(previous?.stage) ? item.stage : previous.stage,
    specs, evidence, firstSeenAt: new Date(Math.min(previous?.firstSeenAt ?? seen, seen)),
    lastSeenAt: new Date(Math.max(previous?.lastSeenAt ?? seen, seen)), revision: (previous?.revision || 0) + 1,
  };
}
async function recordProduct(item, report) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const previous = await Product.findById(item.key).lean();
    const product = mergeProduct(previous, item, report);
    if (previous) {
      const result = await Product.updateOne({ _id: item.key, revision: previous.revision }, { $set: product });
      if (result.matchedCount) return product;
    } else {
      try { await Product.create({ _id: item.key, ...product }); return product; }
      catch (error) { if (error.code !== 11000) throw error; }
    }
  }
  throw new Error('Concurrent hardware catalogue updates');
}

// A validated reply is checkpointed before publishing. Replaying this step cannot
// duplicate a product or an alert, even if the process exited between writes.
async function publishReports({ queueAlert, now = () => new Date(), signal }) {
  const reports = await Report.find({ state: 'analyzed' }).sort({ discoveredAt: 1 }).limit(12).lean();
  for (const report of reports) {
    for (const item of report.items) {
      signal.throwIfAborted();
      const product = await recordProduct(item, report);
      await queueAlert(item, report, now(), product);
    }
    await Report.updateOne({ _id: report._id, state: 'analyzed' },
      { $set: { state: 'complete', completedAt: now(), excerpt: '' } });
  }
}
module.exports = { mergeProduct, recordProduct, publishReports };
