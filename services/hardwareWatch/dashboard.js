const { Product, Report, Alert, Digest } = require('../../models/hardware_watch');
const { readSettings, FormError } = require('./settings');
const { TYPES, ACTIVE_REPORT_STATES } = require('./definitions');

const productColumns = 'manufacturer name type stage score specs lastSeenAt';
function pageNumber(value) {
  if (value === undefined) return 1;
  if (typeof value !== 'string' || !/^[1-9]\d{0,4}$/.test(value)) throw new FormError('Invalid page number.');
  return Number(value);
}
async function paginate(query, page, size = 20) {
  const rows = await query.skip((page - 1) * size).limit(size + 1).maxTimeMS(5000).lean();
  return { rows: rows.slice(0, size), page, more: rows.length > size };
}
async function overview() {
  const [settings, productCount, counts, recent, digest, alert, lastAnalysis] = await Promise.all([
    readSettings(), Product.countDocuments(), Report.aggregate([
      { $match: { state: { $in: [...ACTIVE_REPORT_STATES, 'failed', 'needs_review'] } } },
      { $group: { _id: '$state', count: { $sum: 1 } } },
    ]), Product.find({}, productColumns).sort({ lastSeenAt: -1, _id: 1 }).limit(6).lean(),
    Digest.findOne().sort({ _id: -1 }).lean(), Alert.findOne().sort({ createdAt: -1 }).lean(),
    Report.findOne({ state: { $in: ['ignored', 'analyzed', 'complete'] }, completedAt: { $ne: null } },
      'title state completedAt').sort({ completedAt: -1 }).lean(),
  ]);
  const byState = Object.fromEntries(counts.map(row => [row._id, row.count]));
  const queueCount = ACTIVE_REPORT_STATES.reduce((sum, state) => sum + (byState[state] || 0), 0);
  return { settings, productCount, queueCount, byState, recent, digest, alert, lastAnalysis };
}
function catalogFilter(query) {
  if (Object.keys(query).some(key => !['q', 'type', 'page'].includes(key))) throw new FormError('Invalid catalogue filter.');
  const q = query.q ?? '';
  const type = query.type ?? '';
  if (typeof q !== 'string' || q.length > 64 || (type !== '' && !TYPES.includes(type))) throw new FormError('Invalid catalogue filter.');
  const tokens = q.trim().split(/\s+/).filter(Boolean).map(token => new RegExp(RegExp.escape(token), 'i'));
  const filter = type ? { type } : {};
  if (tokens.length) filter.$and = tokens.map(token => ({ $or: [{ name: token }, { manufacturer: token }] }));
  return { q: q.trim(), type, filter, page: pageNumber(query.page) };
}
async function catalogue({ filter, page }) {
  return paginate(Product.find(filter, productColumns).sort({ lastSeenAt: -1, _id: 1 }), page);
}
async function productDetail(key, page) {
  if (!/^[a-f0-9]{64}$/.test(key)) throw new FormError('Hardware not found.', 404);
  const product = await Product.findById(key).lean();
  if (!product) throw new FormError('Hardware not found.', 404);
  const history = await paginate(Report.find({ 'items.key': key, state: 'complete' }, {
    title: 1, url: 1, sourceName: 1, publishers: 1, publishedAt: 1, discoveredAt: 1,
    items: { $elemMatch: { key } },
  }).sort({ publishedAt: -1, _id: 1 }), page);
  return { product, history };
}
const alerts = page => paginate(Alert.find().sort({ createdAt: -1, _id: 1 }), page);
const digests = page => paginate(Digest.find().sort({ _id: -1 }), page, 4);
module.exports = { overview, catalogFilter, catalogue, productDetail, pageNumber, alerts, digests };
