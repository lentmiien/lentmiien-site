const logger = require('./logger');

// Provider error messages can echo prompts, URLs and training data.
function failureMetadata(error) {
  const status = error?.response?.status ?? error?.statusCode;
  const code = error?.code;
  return {
    status: Number.isInteger(status) && status >= 100 && status <= 599 ? status : null,
    code: ['ECONNABORTED', 'ETIMEDOUT', 'ESOCKETTIMEDOUT', 'ECONNREFUSED', 'ENOTFOUND', 'ECONNRESET',
      'EAI_AGAIN', 'ERR_BAD_REQUEST', 'ERR_BAD_RESPONSE', 'ERR_CANCELED'].includes(code) ? code : null,
  };
}

const counts = ['rowCount', 'skippedCount', 'size', 'messageCount', 'targetCount', 'successCount', 'failedCount',
  'promptTokens', 'completionTokens', 'totalTokens', 'toolCallCount', 'idleTimeoutSec'];
const flags = ['wait', 'active', 'formatReady', 'overwriteAdapter', 'enableThinking', 'hasReasoning', 'hasTools', 'hasResponseFormat'];

function createQwenLogger(category) {
  return (level, message, fields = {}) => {
    const metadata = fields.error ? failureMetadata(fields.error) : {};
    // route is the controller's fixed routeGuard label, never a request URL.
    if (fields.route) metadata.route = fields.route;
    if (fields.action !== undefined) {
      metadata.action = ['start', 'stop', 'restart'].includes(fields.action) ? fields.action : 'unsupported';
    }
    if (['requested', 'completed', 'failed'].includes(fields.outcome)) metadata.outcome = fields.outcome;
    if (['running', 'healthy', 'started', 'up', 'stopped', 'exited', 'paused', 'restarting'].includes(fields.containerState)) {
      metadata.containerState = fields.containerState;
    }
    for (const key of counts) {
      if (Number.isSafeInteger(fields[key]) && fields[key] >= 0) metadata[key] = fields[key];
    }
    for (const key of flags) {
      if (typeof fields[key] === 'boolean') metadata[key] = fields[key];
    }
    logger[level](message, { category, metadata });
  };
}

module.exports = { createQwenLogger, failureMetadata };
