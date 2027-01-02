const User = require('../models/useraccount');
const { USE, allowed, HubError } = require('../services/workHubAccess');
const { ask, preview } = require('../services/workHubInquiry');
const { NightlyError } = require('../services/workHubInference');
const logger = require('../utils/logger');

const running = new Set();

async function checkAccess(req) {
  const session = await new Promise((resolve, reject) => {
    req.sessionStore.get(req.sessionID, (error, stored) => error ? reject(error) : resolve(stored));
  });
  if (String(session?.passport?.user) !== String(req.user._id) ||
      (session.cookie?.expires && new Date(session.cookie.expires) <= new Date())) {
    throw new HubError(401, 'Session expired. Sign in and ask again.');
  }
  const user = await User.findOne({ _id: req.user._id, workHubIds: req.hub._id })
    .select('_id name type_user').maxTimeMS(5000).lean();
  if (!await allowed(user, USE)) throw new HubError();
}

async function streamInquiry(req, res, question) {
  if (res.destroyed) return;
  const owner = String(req.user._id);
  if (running.has(owner) || running.size >= 2) {
    throw new HubError(429, 'A search is already running. Please try again shortly.');
  }
  running.add(owner);
  const abort = new AbortController();
  const { signal } = abort;
  const disconnect = () => abort.abort();
  res.once('close', disconnect);
  const timeout = setTimeout(() => abort.abort(new NightlyError('inquiry_timeout')), 60 * 60 * 1000);
  let stage = 'start';
  let checking = false;
  const heartbeat = setInterval(async () => {
    if (checking || signal.aborted) return;
    checking = true;
    try {
      await checkAccess(req);
      if (!signal.aborted && !res.writableEnded && !res.writableNeedDrain) res.write('\n');
    } catch (error) {
      abort.abort(error);
    } finally {
      checking = false;
    }
  }, 15000);
  try {
    res.set({ 'Content-Type': 'application/x-ndjson; charset=utf-8', 'X-Accel-Buffering': 'no', 'X-Content-Type-Options': 'nosniff' });
    const hubId = req.hub._id;
    const progress = event => {
      stage = event.stage;
      if (!res.writableNeedDrain) res.write(JSON.stringify(event) + '\n');
    };
    const { answer, sources } = await ask({ hubId, question, signal, progress, llmModel: req.hub.llmModel });
    signal.throwIfAborted();
    await checkAccess(req);
    signal.throwIfAborted();
    const pair = preview(hubId, req.user._id, question, answer);
    res.end(JSON.stringify({ stage: 'done', pair, sources }) + '\n');
  } catch (error) {
    if (res.destroyed) return;
    if (signal.aborted) error = signal.reason;
    if (!(error instanceof HubError)) {
      const reason = error instanceof NightlyError ? error.message : 'processing_failed';
      logger.error('Work hub inquiry failed. Check inference and database availability.', {
        category: 'work_hub', metadata: { stage, reason },
      });
      const message = ['context_limit', 'answer_too_long'].includes(reason)
        ? 'The evidence or answer is too long. Try a more specific question.'
        : reason === 'inquiry_timeout' ? 'The search reached its one-hour limit.'
          : 'Could not complete the search. Please try again.';
      error = new HubError(503, message);
    }
    if (!res.headersSent) throw error;
    res.end(JSON.stringify({ stage: 'error', error: error.message }) + '\n');
  } finally {
    clearInterval(heartbeat);
    clearTimeout(timeout);
    res.off('close', disconnect);
    running.delete(owner);
  }
}

module.exports = { streamInquiry };
