const axios = require('axios');
const { Session } = require('../../models/local_ai');
const { Gateway: BatchGateway } = require('../localAi/gateway');
const { inspectComfyUiState } = require('../../utils/comfyUiState');
const { MODEL } = require('./definitions');
const { messagesFor, responseFormat, parseAnalysis } = require('./analysis');

function gpuState(snapshot) {
  const { scheduler, reservation, now } = snapshot || {};
  if (typeof scheduler?.running !== 'boolean' || typeof scheduler.closed !== 'boolean'
    || !Object.hasOwn(scheduler, 'active') || !Number.isInteger(scheduler.queue_depth) || scheduler.queue_depth < 0
    || typeof reservation?.active !== 'boolean' || typeof scheduler.reservation?.dispatch_paused !== 'boolean'
    || !Number.isInteger(reservation.blocked_queue_depth) || reservation.blocked_queue_depth < 0
    || now?.available !== true || !Number.isFinite(now.gpu_busy_percent)
    || now.gpu_busy_percent < 0 || now.gpu_busy_percent > 100) return 'unavailable';
  if (!scheduler.running || scheduler.closed) return 'unavailable';
  if (scheduler.active !== null || scheduler.queue_depth || reservation.active || reservation.blocked_queue_depth
    || scheduler.reservation.dispatch_paused || scheduler.reservation.service != null || now.gpu_busy_percent > 0
    || now.vram_free_bytes === 0) return 'busy';
  return 'idle';
}

function createGateway({ client = axios, baseUrl = process.env.AI_GATEWAY_BASE_URL || require('../../utils/llmGatewayBaseUrl'),
  sessions = Session, batch = new BatchGateway() } = {}) {
  // One fixed origin for both the admission probe and inference.
  function endpoint(path) {
    const origin = new URL(baseUrl);
    if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password
      || origin.search || origin.hash || origin.pathname !== '/') throw new Error('Invalid Gateway origin');
    return new URL(path, origin).href;
  }
  const options = { maxRedirects: 0, proxy: false, maxContentLength: 256 * 1024, maxBodyLength: 32000 };
  async function availability(signal) {
    if (await sessions.exists({ activeSlot: 1 })) return 'busy';
    // When the site's durable batch integration is active, also honor its host
    // attribution, training and external-client checks before foreground chat.
    if (batch?.getConfig().enabled && batch.configured()) {
      const proof = await batch.readiness();
      if (proof?.healthy !== true || typeof proof.idle_proven !== 'boolean') return 'unavailable';
      if (!proof.idle_proven) return 'busy';
    }
    const deadline = AbortSignal.any([signal, AbortSignal.timeout(8000)]);
    const config = { ...options, signal: deadline, timeout: 8000 };
    const containers = await client.get(endpoint('/containers'), config);
    const comfy = inspectComfyUiState(containers.data);
    if (comfy.reason) return 'unavailable';
    if (!comfy.stopped) return 'busy';
    const snapshot = await client.get(endpoint('/gpu'), config);
    return gpuState(snapshot.data);
  }
  async function analyze(report, signal) {
    const deadline = AbortSignal.any([signal, AbortSignal.timeout(180000)]);
    const response = await client.post(endpoint('/llm/chat'), {
      model: MODEL, messages: messagesFor(report), stream: false, think: 'none',
      context_tokens: 8192, max_tokens: 2600, temperature: 0, response_format: responseFormat,
    }, { ...options, signal: deadline, timeout: 180000 });
    const message = response.data?.message || response.data?.choices?.[0]?.message;
    return parseAnalysis(message?.content);
  }
  return { availability, analyze };
}
module.exports = { createGateway, gpuState };
