const mongoose = require('mongoose');
const { STAGES, TYPES, KINDS, SPECS, ACTIVE_REPORT_STATES } = require('../services/hardwareWatch/definitions');
const { Schema } = mongoose;
const embedded = fields => new Schema(fields, { _id: false });
function model(name, schema) {
  schema.set('autoCreate', false);
  schema.set('autoIndex', false);
  schema.set('bufferCommands', false);
  return mongoose.models[name] || mongoose.model(name, schema, name);
}

const rules = embedded({
  enabled: Boolean, minScore: Number, minMemoryGB: Number, stages: [String], types: [String],
});
const settings = new Schema({
  llmModel: { type: String, maxlength: 207 },
  _id: String,
  sources: [{ name: String, url: String, kind: { type: String, enum: KINDS }, enabled: Boolean,
    checkedAt: Date, lastSuccessAt: Date, nextTryAt: Date, failures: Number, outcome: String,
    validatorUrl: String, etag: String, modified: String }],
  rules, nextPollAt: Date, lastPollAt: Date, nextDigestAt: Date,
});
const specs = embedded(Object.fromEntries(Object.entries(SPECS)
  .map(([key, [, unit]]) => [key, { type: unit ? Number : String, default: null }])));
const item = embedded({
  key: String, manufacturer: String, name: String, type: { type: String, enum: TYPES },
  stage: { type: String, enum: STAGES }, score: Number, summary: String, specs,
});
const report = new Schema({
  _id: String, url: String, title: String, excerpt: String, publishedAt: Date, discoveredAt: Date,
  sourceName: String, sourceKind: String, publishers: [String],
  state: { type: String, enum: [...ACTIVE_REPORT_STATES, 'complete', 'ignored', 'failed', 'needs_review'] },
  nextTryAt: Date, leaseUntil: Date, leaseToken: String, attempts: { type: Number, default: 0 },
  gatewayJob: { select: false, type: embedded({ origin: String, target: String, priority: Number, scope: String, contentType: String,
    key: String, body: String, retentionMs: Number, replayUntil: Date, id: String }) },
  waitReason: String, items: [item], completedAt: Date, expiresAt: Date,
});
report.index({ state: 1, nextTryAt: 1, discoveredAt: 1 });
report.index({ state: 1 }, { unique: true, partialFilterExpression: { state: 'processing' } });
report.index({ 'items.key': 1, publishedAt: -1 });
report.index({ state: 1, completedAt: -1 });
report.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const evidence = embedded({ rank: Number, at: Date, reportId: String, url: String, stage: String, sourceName: String });
const product = new Schema({
  _id: String, manufacturer: String, name: String, type: String, stage: String,
  summary: String, score: Number, specs, evidence: { type: Map, of: evidence },
  firstSeenAt: Date, lastSeenAt: Date, revision: Number,
});
product.index({ lastSeenAt: -1, _id: 1 });
product.index({ type: 1, lastSeenAt: -1 });

const alert = new Schema({
  _id: String, productKey: String, name: String, stage: String, score: Number, type: String,
  memoryGB: Number, publishedAt: Date, summary: String, url: String, rules,
  state: { type: String, enum: ['pending', 'sending', 'sent', 'failed', 'unconfirmed', 'suppressed'] },
  createdAt: Date, attemptedAt: Date, sentAt: Date,
});
alert.index({ state: 1, createdAt: 1 });
alert.index({ createdAt: -1 });
const digest = new Schema({
  _id: String, start: Date, end: Date, productCount: Number, previousProductCount: Number, reportCount: Number,
  highlights: [embedded({ productKey: String, name: String, stage: String, score: Number,
    summary: String, sourceName: String, url: String, reportCount: Number })],
  categories: [embedded({ name: String, count: Number })],
});

module.exports = {
  Settings: model('hardware_watch_settings', settings), Report: model('hardware_watch_reports', report),
  Product: model('hardware_watch_products', product), Alert: model('hardware_watch_alerts', alert),
  Digest: model('hardware_watch_digests', digest),
};
