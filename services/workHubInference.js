const { isIPv4 } = require('node:net');
const axios = require('axios');
const logger = require('../utils/logger');

const { localModel, fetchLocalCards, chatOptions } = require('./aiGateway/localChatModels');
const { generateOpenAI } = require('./workHubOpenAI');
const LOCAL_IPV4 = /^(?:127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/;
const CHAT_TIMEOUT = 15 * 60 * 1000;

class NightlyError extends Error {}

function settings(env) {
  let url;
  try {
    url = new URL(env.WORK_HUB_GATEWAY_URL || env.OLLAMA_BASE_URL || env.AI_GATEWAY_BASE_URL || 'http://192.168.0.20:8080');
  } catch {
    throw new NightlyError('invalid_gateway');
  }
  if (url.hostname === 'localhost') url.hostname = '127.0.0.1';
  // Literal addresses only. A private-looking DNS name could resolve elsewhere.
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash ||
      !(url.hostname === '[::1]' || (isIPv4(url.hostname) && LOCAL_IPV4.test(url.hostname)))) {
    throw new NightlyError('invalid_gateway');
  }
  const model = env.WORK_HUB_MODEL || 'qwen4:35b-a3b-q4_K_M';
  const fallback = env.WORK_HUB_FALLBACK_MODEL || 'qwen4-gsq:35b-a3b-iq3-xxs-r9700';
  const threshold = Number(env.WORK_HUB_SIMILARITY_THRESHOLD || '0.72');
  if (!localModel(model) || !localModel(fallback) || !(threshold > 0 && threshold <= 1)) {
    throw new NightlyError('invalid_model_or_threshold');
  }
  return { baseURL: url.origin, model, fallback, threshold };
}

function unitVector(vector) {
  if (!Array.isArray(vector) || !vector.length || vector.length > 8192 || !vector.every(Number.isFinite)) {
    throw new NightlyError('invalid_embedding');
  }
  const norm = Math.hypot(...vector);
  if (!norm || !Number.isFinite(norm)) throw new NightlyError('invalid_embedding');
  return vector.map(value => value / norm);
}

function contextError(error) {
  const { status, data } = error.response || {};
  const detail = data?.detail || data?.error || data;
  const reason = typeof detail === 'string' ? detail : detail?.code || detail?.message;
  return status === 413 || (typeof reason === 'string' &&
    /(?:context|prompt|input).{0,48}(?:exceed|too.long|length|overflow|window|limit)|out.of.context|too.many.tokens/i.test(reason));
}

// Dedicated transport keeps private text out of the general API debug recorder,
// tools, background callbacks, shared search indexes and provider fallbacks.
function createInference(env = process.env, client = axios) {
  const { baseURL, model, fallback, threshold } = settings(env);

  async function request(path, timeout, data, signal) {
    const deadline = AbortSignal.timeout(timeout);
    try {
      const response = await client.request({
        method: data ? 'POST' : 'GET', baseURL, url: path, data,
        timeout, signal: signal ? AbortSignal.any([signal, deadline]) : deadline, proxy: false, maxRedirects: 0,
        maxBodyLength: 1024 * 1024, maxContentLength: 4 * 1024 * 1024,
      });
      return response.data;
    } catch (error) {
      signal?.throwIfAborted();
      if (path === '/llm/chat' && contextError(error)) throw new NightlyError('context_limit');
      throw new NightlyError(path === '/embed/nomic' ? 'embedding_unavailable' : 'gateway_unavailable');
    }
  }

  async function generate(id, messages, maxTokens, format, signal) {
    let cards;
    try {
      cards = await fetchLocalCards(baseURL, client, signal);
    } catch {
      signal?.throwIfAborted();
      throw new NightlyError('gateway_unavailable');
    }
    const card = cards.find(entry => entry.id === id);
    if (!card) throw new NightlyError('local_catalog_entry_required');
    const limits = card.limits;
    const max = Math.min(maxTokens, limits.max_output_tokens);
    // Reserve room for the entire output and role templates, even for inputs
    // that tokenize poorly. Ollama can otherwise silently drop older text.
    const bytes = messages.reduce((n, message) => n + Buffer.byteLength(message.content), 0);
    if (bytes > limits.max_prompt_chars || bytes + max + 1024 > limits.max_context_tokens) {
      throw new NightlyError('context_limit');
    }
    const data = await request('/llm/chat', CHAT_TIMEOUT, {
      model: id, messages, max_tokens: max, temperature: 0.2, stream: false,
      ...chatOptions(card, format, 'work_hub'),
    }, signal);
    if (data?.error && contextError({ response: { data } })) throw new NightlyError('context_limit');
    const result = data?.message?.content;
    // Never include provider-supplied reasons or partial text in diagnostics.
    if (data?.error) throw new NightlyError('generation_error');
    if (data?.done_reason === 'length') throw new NightlyError('generation_truncated');
    if (data?.message?.tool_calls?.length) throw new NightlyError('generation_tool_calls');
    return validated(result);
  }

  function validated(result) {
    if (typeof result !== 'string') throw new NightlyError('generation_invalid_content');
    if (result.length > 64000) throw new NightlyError('generation_oversized');
    if (!result.trim()) throw new NightlyError('generation_empty');
    return result.trim();
  }

  async function chat(system, prompt, { maxTokens = 8192, format, signal, selection } = {}) {
    const messages = [{ role: 'system', content: system }, { role: 'user', content: prompt }];
    if (selection?.startsWith('openai/')) {
      let result;
      try {
        result = await generateOpenAI({ selection, client, apiKey: env.OPENAI_API_KEY,
          messages, maxTokens, format, signal, timeout: CHAT_TIMEOUT });
      } catch (error) {
        signal?.throwIfAborted();
        throw new NightlyError(contextError(error) ? 'context_limit' : 'openai_generation_failed');
      }
      return validated(result);
    }
    if (selection) return generate(selection, messages, maxTokens, format, signal);
    try {
      return await generate(model, messages, maxTokens, format, signal);
    } catch (error) {
      if (error.message !== 'context_limit' || model === fallback) throw error;
      logger.warning('Work hub context exceeded the primary model limit. Retrying with the local fallback.', {
        category: 'work_hub',
      });
      return generate(fallback, messages, maxTokens, format, signal);
    }
  }

  // Compare documents symmetrically. Nomic's query mode truncates long
  // reports to 512 tokens even when auto_chunk is enabled.
  async function embed(text) {
    const data = await request('/embed/nomic', 120000, {
      texts: [text], task: 'document', auto_chunk: true, include_text: false,
    });
    const { model: name, vectors } = data || {};
    if (name !== 'nomic-ai/nomic-embed-text-v2-moe' ||
      !Array.isArray(vectors) || !vectors.length || vectors.length > 256) throw new NightlyError('invalid_embedding');
    const sum = unitVector(vectors[0]);
    if (sum.length !== data.dim) throw new NightlyError('invalid_embedding');
    for (const vector of vectors.slice(1)) {
      const chunk = unitVector(vector);
      if (chunk.length !== sum.length) throw new NightlyError('invalid_embedding');
      chunk.forEach((value, index) => { sum[index] += value; });
    }
    return { embedding: unitVector(sum), embeddingModel: name };
  }

  return { chat, embed, threshold };
}

// Bind once per question or claimed day. Never mutate the shared scheduler client.
function forHub(ai, selection) {
  if (!selection) return ai;
  return { ...ai, chat: (system, prompt, options) => ai.chat(system, prompt, { ...options, selection }) };
}

module.exports = { createInference, NightlyError, settings, forHub };
