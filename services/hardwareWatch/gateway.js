const axios = require('axios');
const { setTimeout: delay } = require('node:timers/promises');
const { Session } = require('../../models/local_ai');
const logger = require('../../utils/logger');
const { Gateway: BatchGateway } = require('../localAi/gateway');
const { getCodexGpuReservationConfig } = require('../codexGpuReservation');
const { inspectComfyUiState } = require('../../utils/comfyUiState');
const { MODEL } = require('./definitions');
const { messagesFor, responseFormat, parseAnalysis } = require('./analysis');

// Device-wide utilization includes the desktop. Use it as a fallback when
// the Gateway cannot attribute activity to individual GPU clients.
const BACKGROUND_UTILIZATION_LIMIT = 10;

function gpuState(snapshot, hostIdleProven = false, reservationId = null) {
  const { scheduler, reservation, now } = snapshot || {};
  if (typeof scheduler?.running !== 'boolean' || typeof scheduler.closed !== 'boolean'
    || !Object.hasOwn(scheduler, 'active') || !Number.isInteger(scheduler.queue_depth) || scheduler.queue_depth < 0
    || typeof reservation?.active !== 'boolean' || typeof scheduler.reservation?.dispatch_paused !== 'boolean'
    || !Number.isInteger(reservation.blocked_queue_depth) || reservation.blocked_queue_depth < 0
    || now?.available !== true || !Number.isFinite(now.gpu_busy_percent)
    || now.gpu_busy_percent < 0 || now.gpu_busy_percent > 100) {
    return { state: 'unavailable', reason: 'Incomplete Gateway telemetry' };
  }
  if (!scheduler.running || scheduler.closed) return { state: 'unavailable', reason: 'Gateway scheduler offline' };
  if (scheduler.active !== null) return { state: 'busy', reason: 'Gateway job active' };
  if (scheduler.queue_depth) return { state: 'busy', reason: 'Gateway jobs queued' };
  if (reservationId) {
    if (!reservation.active || reservation.id !== reservationId || reservation.service !== 'vllm'
      || reservation.phase !== 'active' || scheduler.reservation.service !== 'vllm'
      || reservation.blocked_queue_depth || scheduler.reservation.dispatch_paused) {
      return { state: 'busy', reason: 'GPU reservation changed or another job is waiting' };
    }
    return { state: 'idle', reason: null };
  }
  if (reservation.active || reservation.blocked_queue_depth || scheduler.reservation.dispatch_paused
    || scheduler.reservation.service != null) return { state: 'busy', reason: 'GPU reserved' };
  if (!hostIdleProven) {
    const recent = Array.isArray(snapshot.tail) ? snapshot.tail.slice(-5) : [];
    const recentLoad = [now, ...recent].find(sample => sample?.available === true
      && Number.isFinite(sample.gpu_busy_percent) && sample.gpu_busy_percent >= BACKGROUND_UTILIZATION_LIMIT);
    if (recentLoad) return { state: 'busy', reason: `Recent GPU utilization ${recentLoad.gpu_busy_percent}%` };
  }
  return { state: 'idle', reason: null };
}

// Batch activity covers an entire agent turn, including time spent off the GPU.
// Keep its ownership intact. Scheduled chat can proceed during a stale activity
// only with independent host evidence and a fresh low-utilization check.
async function checkBlockedHost(proof, batch, sameHost) {
  const blockers = Array.isArray(proof.blockers) ? proof.blockers : [];
  const other = blockers.find(code => code !== 'activity_session_unreleased');
  if (blockers.length !== 1 || blockers[0] !== 'activity_session_unreleased') {
    const code = typeof other === 'string' && /^[a-z0-9_:.-]{1,80}$/.test(other) ? other : null;
    return { state: 'busy', reason: code ? `Gateway reports ${code}` : 'Gateway host readiness blocked' };
  }
  if (!sameHost || proof.gpu_attribution?.source !== 'amdgpu_host_clients_fdinfo_docker') {
    return { state: 'unavailable', reason: 'Idle GPU clients unverified during batch activity' };
  }
  const { activities } = await batch.request('GET', '/batch/activities');
  if (!Array.isArray(activities) || !activities.every(a => a?.status === 'released'
    || (a?.status === 'active' && typeof a.heartbeat_stale === 'boolean'))
    || !activities.some(a => a.status === 'active')) {
    return { state: 'unavailable', reason: 'Batch activity status unverified' };
  }
  if (activities.some(a => a.status === 'active' && !a.heartbeat_stale)) {
    return { state: 'busy', reason: 'Batch activity has a current heartbeat' };
  }
  return null;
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
    if (await sessions.exists({ activeSlot: 1 })) return { state: 'busy', reason: 'Local AI batch session active' };
    let hostIdleProven = false;
    // When the site's durable batch integration is active, also honor its host
    // attribution, training and external-client checks before foreground chat.
    if (batch?.getConfig().enabled && batch.configured()) {
      const proof = await batch.readiness();
      if (proof?.healthy !== true || typeof proof.idle_proven !== 'boolean') {
        return { state: 'unavailable', reason: 'Gateway host readiness unavailable' };
      }
      const sameHost = endpoint('/') === new URL(batch.getConfig().origin).href;
      if (!proof.idle_proven) {
        const blocked = await checkBlockedHost(proof, batch, sameHost);
        if (blocked) return blocked;
      }
      hostIdleProven = proof.idle_proven && sameHost;
    }
    const deadline = AbortSignal.any([signal, AbortSignal.timeout(8000)]);
    const config = { ...options, signal: deadline, timeout: 8000 };
    const containers = await client.get(endpoint('/containers'), config);
    const comfy = inspectComfyUiState(containers.data);
    if (comfy.reason) return { state: 'unavailable', reason: 'ComfyUI state unknown' };
    if (!comfy.stopped) return { state: 'busy', reason: 'ComfyUI container active' };
    const snapshot = await client.get(endpoint('/gpu'), config);
    return gpuState(snapshot.data, hostIdleProven);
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
  let warnedAboutReservations = false;
  function startBatch() {
    let reservationId;
    let useSingleRequests = false;
    async function check(signal) {
      if (useSingleRequests) return availability(signal);
      if (!reservationId) {
        const available = await availability(signal);
        if (available.state !== 'idle') return available;
        let response;
        try {
          const admin = getCodexGpuReservationConfig({ provider: 'vllm' });
          const headers = admin.adminToken && endpoint('/') === new URL(admin.baseUrl).href
            ? { 'X-Admin-Token': admin.adminToken } : {};
          response = await client.post(endpoint('/gpu/reservation'), {
            container_id: 'vllm', wait: true, timeout_sec: 85, idle_timeout_sec: 8,
          }, { ...options, signal, timeout: 90000, headers });
        } catch (error) {
          if ([401, 403, 404, 405].includes(error.response?.status)) {
            useSingleRequests = true;
            if (!warnedAboutReservations) {
              warnedAboutReservations = true;
              logger.warning('Hardware Watch using individual GPU checks; verify the Gateway reservation endpoint and LLM_ADMIN_TOKEN', {
                category: 'hardware_watch', metadata: { status: error.response.status },
              });
            }
            return availability(signal);
          }
          if (error.response?.status === 409) return { state: 'busy', reason: 'Gateway reservation contested' };
          return { state: 'unavailable', reason: 'Could not reserve vLLM on the Gateway' };
        }
        const lease = response.data?.reservation;
        if (lease?.active !== true || lease.service !== 'vllm' || typeof lease.id !== 'string' || !lease.id) {
          return { state: 'unavailable', reason: 'Gateway did not confirm the vLLM reservation' };
        }
        reservationId = lease.id;
        warnedAboutReservations = false;
      }
      if (await sessions.exists({ activeSlot: 1 })) return { state: 'busy', reason: 'Local AI batch session active' };
      // A long chat can finish while the idle timer is briefly pausing dispatch.
      // Wait only for this reservation's cleanup, and yield immediately to a waiter.
      const deadline = AbortSignal.any([signal, AbortSignal.timeout(8000)]);
      for (let retry = 0; ; retry++) {
        const { data } = await client.get(endpoint('/gpu'), { ...options, signal: deadline, timeout: 8000 });
        const state = gpuState(data, false, reservationId);
        const scheduler = data?.scheduler;
        const settling = data?.reservation?.id === reservationId && scheduler?.queue_depth === 0
          && (scheduler.active?.phase === 'cleaning' || (scheduler.active === null && scheduler.reservation?.dispatch_paused));
        if (state.state !== 'busy' || !settling || retry >= 8) return state;
        await delay(200, undefined, { signal });
      }
    }
    // Gateway expires this specific ID after the final chat. The global DELETE
    // endpoint cannot condition release on ownership if another caller takes over.
    return { availability: check, analyze };
  }
  return { availability, analyze, startBatch };
}
module.exports = { createGateway, gpuState };
