const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');
const logger = require('../utils/logger');
const { Hub } = require('../models/work_hub');
const { midnight, processDay, tokyoDay } = require('../services/workHubNightly');
const { createInference, NightlyError } = require('../services/workHubInference');

const MINUTE = 60000;
const INTERVAL = 15 * MINUTE;

function diagnostics(error, start) {
  // Upstream and Mongo errors can contain the complete private input.
  const metadata = { reason: error instanceof NightlyError ? error.message : 'processing_failed' };
  if (start) metadata.day = tokyoDay(start);
  if (error instanceof NightlyError && error.stage) metadata.stage = error.stage;
  return { category: 'work_hub', metadata };
}

function boundedInference(ai, deadline) {
  let calls = 0;
  function check() {
    if (++calls > 512 || Date.now() >= deadline) throw new NightlyError('inference_budget');
  }
  return {
    threshold: ai.threshold,
    chat(...args) { check(); return ai.chat(...args); },
    embed(...args) { check(); return ai.embed(...args); },
  };
}

async function catchUp(ai, now = new Date()) {
  // Allow five minutes after midnight for in-flight writes. Keep the cursor
  // on the first unprocessed day until all of that day's artifacts are saved.
  const through = midnight(new Date(+now - 5 * MINUTE));
  const deadline = Date.now() + 90 * MINUTE;
  for (let i = 0; i < 32 && Date.now() < deadline; i++) {
    const leaseToken = randomUUID();
    const leaseUntil = new Date(Date.now() + 150 * MINUTE);
    const hub = await Hub.findOneAndUpdate({
      createdAt: { $lt: through },
      $and: [
        { $or: [{ processedThrough: null }, { processedThrough: { $lt: through } }] },
        { $or: [{ leaseUntil: null }, { leaseUntil: { $lte: new Date() } }] },
      ],
    }, { $set: { leaseToken, leaseUntil } }, {
      returnDocument: 'after', timestamps: false, sort: { processedThrough: 1, _id: 1 },
    });
    if (!hub) break;
    const claim = { _id: hub._id, leaseToken };
    const start = hub.processedThrough || midnight(hub.createdAt);
    try {
      const processedThrough = await processDay(hub, start, boundedInference(ai, deadline));
      const result = await Hub.updateOne(claim,
        { $set: { processedThrough }, $unset: { leaseToken: 1, leaseUntil: 1, failedDay: 1 } }, { timestamps: false });
      if (!result.matchedCount) throw new NightlyError('lease_lost');
    } catch (error) {
      logger.error('Work hub daily processing failed. Check local inference and database availability. The day will retry.', diagnostics(error, start));
      await Hub.updateOne(claim, {
        $set: { leaseUntil: new Date(Date.now() + 30 * MINUTE), failedDay: start }, $unset: { leaseToken: 1 },
      }, { timestamps: false });
      continue;
    }
    if (+hub.failedDay === +start) {
      logger.notice('Work hub daily processing recovered', { category: 'work_hub', metadata: { day: tokyoDay(start) } });
    }
  }
}

function scheduleWorkHubNightly() {
  let ai;
  try {
    ai = createInference();
  } catch (error) {
    logger.error('Work hub processing disabled. Check local Gateway address, model IDs and similarity threshold.', diagnostics(error));
    return;
  }
  let running = false;
  async function tick() {
    if (running || mongoose.connection.readyState !== 1) return;
    running = true;
    try {
      await catchUp(ai);
    } catch (error) {
      logger.error('Work hub scheduler failed to update daily checkpoints. Check MongoDB.', diagnostics(error));
    } finally {
      running = false;
    }
  }
  void tick();
  const handle = setInterval(tick, INTERVAL);
  handle.unref();
  return handle;
}

module.exports = scheduleWorkHubNightly;
module.exports.catchUp = catchUp;
