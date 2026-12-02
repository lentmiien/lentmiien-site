const { randomUUID } = require('node:crypto');
const models = require('../../models/hardware_watch');
const { Report, Settings } = models;
const logger = require('../../utils/logger');
const { isDatabaseReady } = require('../../middleware/databaseReadiness');
const { initialize } = require('./settings');
const { createGateway } = require('./gateway');
const { InvalidAnalysis } = require('./analysis');
const { pollSources } = require('./ingestion');
const { publishReports } = require('./catalog');
const { deliverAlerts, queueAlert, generateDueDigest } = require('./history');
const { WATCH, DAY } = require('./definitions');

const MINUTE = 60000;
async function initializeStorage() {
  await Promise.all(Object.values(models).map(async model => {
    await model.createCollection();
    await model.createIndexes();
  }));
}

async function processNext(signal, { gateway, now = () => new Date(), log = logger }) {
  const at = now();
  const recovery = await Report.updateMany({ state: 'processing', leaseUntil: { $lte: at } },
    { $set: { state: 'queued', nextTryAt: at }, $unset: { leaseToken: 1, leaseUntil: 1 } });
  if (recovery.modifiedCount) log.warning('Hardware Watch recovered interrupted analysis', { category: 'hardware_watch' });
  if (await Report.exists({ state: 'processing' })) return false;
  const leaseToken = randomUUID();
  let report;
  // Allow for readiness probes, cold reservation startup and a full model call.
  try {
    report = await Report.findOneAndUpdate({ state: 'queued', nextTryAt: { $lte: at } },
      { $set: { state: 'processing', leaseToken, leaseUntil: new Date(+at + 7 * MINUTE) } },
      { sort: { discoveredAt: 1, _id: 1 }, returnDocument: 'after' }).lean();
  } catch (error) {
    if (error.code === 11000) return false; // Another worker owns the unique processing slot.
    throw error;
  }
  if (!report) return false;
  const finish = fields => Report.updateOne({ _id: report._id, state: 'processing', leaseToken },
    { $set: fields, $unset: { leaseToken: 1, leaseUntil: 1 } });
  let availability;
  try { availability = await gateway.availability(signal); }
  catch { availability = { state: 'unavailable', reason: 'GPU check failed' }; }
  const { state, reason } = availability;
  const previous = await Settings.findByIdAndUpdate(WATCH, { $set: { gpuState: state, gpuReason: reason, gpuCheckedAt: now() } },
    { projection: { gpuState: 1 } }).lean();
  if (state !== 'idle' || signal.aborted) {
    if (state === 'unavailable' && previous?.gpuState !== state && !signal.aborted) {
      log.warning('Hardware Watch cannot verify GPU availability; check Gateway telemetry and container state', { category: 'hardware_watch', metadata: { reason } });
    }
    await finish({ state: 'queued', waitReason: state });
    return false;
  }

  let items;
  try {
    items = await gateway.analyze(report, signal);
  } catch (error) {
    const status = error.response?.status;
    const busy = status === 409 || status === 429;
    const invalid = error instanceof InvalidAnalysis || [400, 404, 422].includes(status);
    const attempts = report.attempts + (invalid ? 1 : 0);
    const failed = attempts >= 3;
    const reason = busy ? 'busy' : invalid ? 'invalid_extraction' : 'gateway_unavailable';
    await finish({ state: failed ? 'failed' : 'queued', waitReason: reason, attempts,
      nextTryAt: new Date(+now() + (busy ? 1 : 15) * MINUTE),
      ...(failed ? { expiresAt: new Date(+now() + 90 * DAY), excerpt: '' } : {}) });
    if (!busy && !signal.aborted && (report.waitReason !== reason || failed)) {
      log[failed ? 'error' : 'warning']('Hardware Watch inference failed; check model availability and structured output', {
        category: 'hardware_watch', metadata: { reportId: report._id, reason, status, failed },
      });
    }
    return false;
  }
  await finish({ items, state: items.length ? 'analyzed' : 'ignored', waitReason: null, completedAt: now(),
    ...(items.length ? {} : { expiresAt: new Date(+now() + 90 * DAY), excerpt: '' }) });
  return true;
}

async function processBatch(signal, { gateway, log }) {
  const reserved = gateway.startBatch();
  const deadline = Date.now() + 5 * MINUTE;
  let count = 0;
  while (count < 5 && Date.now() < deadline && !signal.aborted) {
    if (!await processNext(signal, { gateway: reserved, log })) break;
    count++;
  }
  return count;
}

function createWorker({ gateway = createGateway(), ready = isDatabaseReady, log = logger } = {}) {
  let controller;
  let timer;
  const failures = new Set();
  async function step(name, operation, signal) {
    try {
      const result = await operation();
      failures.delete(name);
      return result;
    } catch (error) {
      if (!signal.aborted && !failures.has(name)) {
        failures.add(name);
        log.error('Hardware Watch worker step failed; check database availability and indexes', {
          category: 'hardware_watch', metadata: { step: name, errorName: error.name, dbCode: Number.isInteger(error.code) ? error.code : null },
        });
      }
      return false;
    }
  }
  function start() {
    if (controller || process.env.HARDWARE_WATCH_ENABLED === 'false') return;
    controller = new AbortController();
    const { signal } = controller;
    let initialized = false;
    async function tick() {
      let progress = false;
      if (ready() && !signal.aborted) {
        if (!initialized) initialized = await step('initialize', async () => {
          await initializeStorage();
          await initialize();
          return true;
        }, signal);
        if (initialized && !signal.aborted) {
          await step('feeds', () => pollSources(signal), signal);
          if (!signal.aborted) progress = await step('analysis', () => processBatch(signal, { gateway, log }), signal);
          if (!signal.aborted) await step('catalogue', () => publishReports({ signal, queueAlert }), signal);
          if (!signal.aborted) await step('notifications', () => deliverAlerts(signal), signal);
          if (!signal.aborted) await step('digest', () => generateDueDigest(), signal);
        }
      }
      if (!signal.aborted) {
        timer = setTimeout(tick, progress ? 20000 : MINUTE);
        timer.unref();
      }
    }
    timer = setTimeout(tick, 0);
    timer.unref();
  }
  function stop() {
    controller?.abort();
    controller = null;
    clearTimeout(timer);
  }
  return { start, stop };
}
module.exports = { createWorker, initializeStorage, processNext, processBatch };
