const { randomUUID } = require('node:crypto');
const { Report, Settings } = require('../../models/hardware_watch');
const { JobQueueError } = require('../aiGateway/jobQueue');
const logger = require('../../utils/logger');
const { InvalidAnalysis } = require('./analysis');
const { DAY, WATCH } = require('./definitions');

const POLL_INTERVAL = 5000;
const LEASE_MS = 60000;
const RETRY_MS = 30000;
const PAGE_SIZE = 32;
const DURABLE = { writeConcern: { w: 'majority', j: true } };

function owner(report) {
  return { _id: report._id, leaseToken: report.leaseToken };
}

function finish(report, fields, unset = {}) {
  return Report.updateOne(owner(report), { $set: fields, $unset: { leaseToken: 1, ...unset } }, DURABLE);
}

async function review(report, reason, { now, log }) {
  const result = await finish(report, { state: 'needs_review', waitReason: reason, expiresAt: new Date(+now() + 90 * DAY) });
  if (result.matchedCount) log.error('Review the Hardware Watch report before repeating an uncertain Gateway job', {
    category: 'hardware_watch', metadata: { reportId: report._id, reason },
  });
}

async function extractionFailed(report, reason, httpStatus, { now, log }) {
  const attempts = (report.attempts || 0) + 1;
  const failed = attempts >= 3;
  const at = now();
  const result = await finish(report, { attempts, waitReason: reason, state: failed ? 'failed' : 'queued',
    nextTryAt: new Date(+at + 15 * 60000), ...(failed ? { expiresAt: new Date(+at + 90 * DAY), excerpt: '' } : {}) },
  { gatewayJob: 1 });
  if (result.matchedCount && (failed || report.waitReason !== reason)) {
    log[failed ? 'error' : 'warning']('Hardware Watch extraction failed; check the Gateway model and structured output', {
      category: 'hardware_watch', metadata: { reportId: report._id, reason, httpStatus, attempts },
    });
  }
}

async function defer(report, error, { now, log }, unset) {
  const full = error.status === 429;
  const wait = Math.max(full ? POLL_INTERVAL : RETRY_MS, error.retryAfterMs);
  const reason = full ? 'gateway_capacity' : error.reason;
  const result = await finish(report, { waitReason: reason, nextTryAt: new Date(+now() + wait) }, unset);
  if (result.matchedCount && !full && report.waitReason !== reason) {
    log.warning('Hardware Watch Gateway request deferred; check queue connectivity and configuration', {
      category: 'hardware_watch', metadata: { reportId: report._id, reason, httpStatus: error.status },
    });
  }
  // Faults specific to a saved destination or result leave other due receipts collectable.
  if (!['gateway_destination_changed', 'job_result_unavailable', 'invalid_job_result'].includes(error.reason)) return wait;
}

async function submit(report, signal, context) {
  const { gateway, now } = context;
  let job = report.gatewayJob;
  const replay = Boolean(job?.replayUntil);
  try {
    if (!replay) {
      if (!job) {
        const settings = await Settings.findById(WATCH, 'llmModel').lean();
        job = await gateway.prepare(report, signal, settings?.llmModel);
      }
      // The Gateway forgets both the result and the retry key after retention.
      // Count from the earliest possible acceptance when a response may have been lost.
      job.replayUntil = new Date(+now() + job.retentionMs - Math.min(15000, job.retentionMs / 10));
      const saved = await Report.updateOne(owner(report), { $set: { gatewayJob: job } }, DURABLE);
      if (!saved.matchedCount) return;
    }
    if (+job.replayUntil <= +now()) return review(report, 'submission_window_elapsed', context);
    const receipt = await gateway.submit(job, signal);
    const { origin, target, priority, scope } = job;
    const pending = ['queued', 'running'].includes(receipt.status);
    await finish(report, { state: receipt.status === 'running' ? 'gateway_running' : 'gateway_queued',
      gatewayJob: { origin, target, priority, scope, id: receipt.id }, waitReason: null,
      nextTryAt: new Date(+now() + (pending ? Math.max(POLL_INTERVAL, receipt.retryAfterMs) : 0)) });
  } catch (error) {
    if (!(error instanceof JobQueueError)) throw error;
    if (error.reason === 'invalid_job_reference') return review(report, error.reason, context);
    if (error.reason === 'job_submission_rejected' && error.status === 409) return review(report, 'idempotency_conflict', context);
    if (error.reason === 'job_input_too_large' || (error.reason === 'job_submission_rejected' && [400, 413, 415, 422].includes(error.status))) {
      if (replay) return review(report, 'submission_replay_rejected', context);
      return extractionFailed(report, error.reason, error.status, context);
    }
    // A first POST rejected at intake for capacity never entered the queue. Retain its
    // exact key and bytes. A later rejection cannot resolve a previously lost response.
    return defer(report, error, context, !replay && error.status === 429 ? { 'gatewayJob.replayUntil': 1 } : {});
  }
}

async function collect(report, signal, context) {
  const { gateway, now } = context;
  let result;
  try {
    result = await gateway.poll(report.gatewayJob, signal);
  } catch (error) {
    if (error instanceof InvalidAnalysis) {
      return extractionFailed(report, 'invalid_extraction', error.status, context);
    }
    if (!(error instanceof JobQueueError)) throw error;
    if (['receipt_missing', 'invalid_job_receipt', 'invalid_job_reference'].includes(error.reason)) return review(report, error.reason, context);
    return defer(report, error, context);
  }
  if (result.status === 'queued' || result.status === 'running') {
    await finish(report, { state: 'gateway_' + result.status, waitReason: null,
      nextTryAt: new Date(+now() + Math.max(POLL_INTERVAL, result.retryAfterMs)) });
  } else if (result.status === 'interrupted') {
    await review(report, 'gateway_interrupted', context);
  } else if (result.status === 'failed') {
    await extractionFailed(report, 'gateway_job_failed', result.httpStatus, context);
  } else {
    const at = now();
    const { items } = result;
    await finish(report, { items, state: items.length ? 'analyzed' : 'ignored', waitReason: null, completedAt: at,
      ...(items.length ? {} : { expiresAt: new Date(+at + 90 * DAY), excerpt: '' }) }, { gatewayJob: 1 });
  }
}

// A lease covers one short HTTP exchange. Waiting for inference never holds a Site slot.
async function processDue(signal, context, { states, claimState, operation }) {
  // Recover an uncollected submission receipt before consuming capacity with fresh work.
  const sort = { ...(claimState ? { state: -1 } : {}), nextTryAt: 1, discoveredAt: 1, _id: 1 };
  for (let count = 0; count < PAGE_SIZE && !signal.aborted; count++) {
    const at = context.now();
    const fields = { leaseToken: randomUUID(), nextTryAt: new Date(+at + LEASE_MS) };
    if (claimState) fields.state = claimState;
    const report = await Report.findOneAndUpdate({ state: { $in: states }, nextTryAt: { $lte: at } },
      { $set: fields }, { sort, returnDocument: 'after' }).select('+gatewayJob').lean();
    if (!report) return POLL_INTERVAL;
    const backoff = await operation(report, signal, context);
    if (backoff) return backoff;
  }
  return 100; // Yield between pages while there is more due work.
}

async function submitReports(signal, { gateway, now = () => new Date(), log = logger }) {
  // Recover pre-migration synchronous claims only after their old worker lease ends.
  const recovered = await Report.updateMany({ state: 'processing', leaseUntil: { $lte: now() } },
    { $set: { state: 'queued', nextTryAt: now() }, $unset: { leaseUntil: 1, leaseToken: 1 } });
  if (recovered.modifiedCount) log.warning('Hardware Watch recovered expired synchronous analysis claims', {
    category: 'hardware_watch', metadata: { count: recovered.modifiedCount },
  });
  return processDue(signal, { gateway, now, log }, { states: ['queued', 'submitting'], claimState: 'submitting', operation: submit });
}

function collectReports(signal, { gateway, now = () => new Date(), log = logger }) {
  return processDue(signal, { gateway, now, log }, { states: ['gateway_queued', 'gateway_running'], operation: collect });
}

module.exports = { submitReports, collectReports, POLL_INTERVAL };
