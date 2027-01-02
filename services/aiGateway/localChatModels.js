const axios = require('axios');
const logger = require('../../utils/logger');

function localModel(id) {
  return typeof id === 'string' && /^[a-z0-9][a-z0-9_.-]{0,100}(:[a-z0-9_.-]{1,80})?$/i.test(id)
    && !/(?:^|[-:.])cloud(?:$|[-:.])/i.test(id);
}

function localPlacement({ provider, gpu_service: gpu }) {
  // These two on-premises services use the OpenAI wire protocol.
  if (provider === 'openai') return ['inkling', 'fast_llm'].includes(gpu);
  return ['ollama', 'vllm', 'radiance'].includes(provider) && (!gpu || gpu === provider);
}

function localCards(catalog) {
  if (!Array.isArray(catalog?.models)) throw new Error('invalid_catalog');
  // Only Ollama reports installed tags reliably. Radiance can report false while serving requests.
  const counts = new Map();
  for (const card of catalog.models) counts.set(card?.id, (counts.get(card?.id) || 0) + 1);
  return catalog.models.filter(card => localModel(card?.id) && counts.get(card.id) === 1 &&
    localModel(card.upstream_model) && localPlacement(card) && (card.provider !== 'ollama' || card.installed !== false) &&
    card.active !== false && card.enabled !== false &&
    ['max_prompt_chars', 'max_context_tokens', 'max_output_tokens'].every(key =>
      Number.isSafeInteger(card.limits?.[key]) && card.limits[key] > 0));
}

async function fetchLocalCards(baseURL, client = axios, signal) {
  const deadline = AbortSignal.timeout(5000);
  const response = await client.request({
    baseURL, url: '/llm/models', method: 'GET', timeout: 5000, maxRedirects: 0, proxy: false,
    signal: signal ? AbortSignal.any([deadline, signal]) : deadline, maxContentLength: 4 * 1024 * 1024,
  });
  return localCards(response.data);
}

async function localOptions(baseURL, compatible = () => true) {
  try {
    return (await fetchLocalCards(baseURL)).filter(compatible).map(card => card.id).sort();
  } catch {
    logger.warning('Could not list local chat models. Check the Gateway catalog.', { category: 'ai_gateway' });
    return [];
  }
}

function chatOptions(card, schema, name) {
  const think = /^qwen4[-:]/i.test(card.id) || card.id.startsWith('gpt-oss:') ? 'low'
    : card.provider === 'vllm' ? 'none' : false;
  if (!schema) return { think };
  return card.provider === 'ollama' ? { think, format: schema }
    : { think, response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } } };
}

module.exports = { localModel, localCards, localOptions, fetchLocalCards, chatOptions };
