const { createJsonJobQueue, JobQueueError } = require('../aiGateway/jobQueue');
const { MODEL } = require('./definitions');
const { messagesFor, responseFormat, parseAnalysis } = require('./analysis');

const { localOptions, fetchLocalCards, chatOptions } = require('../aiGateway/localChatModels');

function gatewayUrl() {
  return process.env.AI_GATEWAY_BASE_URL || require('../../utils/llmGatewayBaseUrl');
}
function compatible(card) {
  return card.limits.max_context_tokens >= 8192 && card.limits.max_output_tokens >= 2600;
}
function modelOptions() {
  return localOptions(gatewayUrl(), compatible);
}

function createGateway({ client, baseUrl = gatewayUrl() } = {}) {
  const queue = createJsonJobQueue({ baseUrl, client, target: '/llm/chat', priority: 3 });
  async function prepare(report, signal, selection) {
    let options = { think: 'none', response_format: responseFormat };
    if (selection) {
      let cards;
      try {
        cards = await fetchLocalCards(baseUrl, client, signal);
      } catch {
        signal.throwIfAborted();
        throw new JobQueueError('model_catalog_unavailable');
      }
      const card = cards.find(entry => entry.id === selection && compatible(entry));
      if (!card) throw new JobQueueError('selected_model_unavailable');
      options = chatOptions(card, responseFormat.json_schema.schema, responseFormat.json_schema.name);
      if (card.provider === 'radiance') options.think = 'none';
    }
    return queue.prepare({
      model: selection || MODEL, messages: messagesFor(report), stream: false,
      context_tokens: 8192, max_tokens: 2600, temperature: 0, ...options,
    }, signal);
  }
  async function poll(job, signal) {
    const result = await queue.poll(job, signal);
    if (result.status !== 'succeeded') return { status: result.status, httpStatus: result.httpStatus, retryAfterMs: result.retryAfterMs };
    const message = result.data?.message || result.data?.choices?.[0]?.message;
    if (typeof message?.content !== 'string') throw new JobQueueError('invalid_job_result');
    return { status: result.status, items: parseAnalysis(message.content) };
  }
  return { prepare, submit: queue.submit, poll };
}

module.exports = { createGateway, modelOptions };
