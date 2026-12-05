const axios = require('axios');
const { randomUUID } = require('node:crypto');

const JOBS = '/gateway/v1/jobs';
const JSON_TYPE = 'application/json';
const BODY_LIMIT = 32 * 1024;
const JOB_ID = /^[A-Za-z0-9_-]{1,128}$/;
const RETRY_KEY = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const STATES = ['queued', 'running', 'succeeded', 'failed', 'interrupted'];

// Receipt URLs and idempotency keys are bearer secrets. Expose only a safe reason and status.
class JobQueueError extends Error {
  constructor(reason, response) {
    super(reason);
    this.reason = reason;
    this.status = response?.status;
    this.retryAfterMs = retryAfterMs(response);
  }
}

function retryAfterMs(response) {
  const seconds = Number(response?.headers?.['retry-after']);
  return Number.isSafeInteger(seconds) && seconds > 0 ? Math.min(seconds, 86400) * 1000 : 0;
}

// A fixed, server-selected target with JSON input/output and no upstream credentials.
function createJsonJobQueue({ baseUrl, target, priority, client = axios }) {
  let discovery;
  function origin() {
    let url;
    try { url = new URL(baseUrl); } catch { throw new JobQueueError('invalid_gateway_origin'); }
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password
      || url.pathname !== '/' || url.search || url.hash) throw new JobQueueError('invalid_gateway_origin');
    return url.origin;
  }

  async function request(path, signal, options = {}) {
    const url = origin() + path;
    try {
      return await client.request({ method: 'GET', url, ...options, maxRedirects: 0, proxy: false,
        timeout: 10000, signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
        maxContentLength: 256 * 1024, maxBodyLength: BODY_LIMIT, validateStatus: () => true });
    } catch {
      signal.throwIfAborted();
      throw new JobQueueError('gateway_unreachable');
    }
  }

  async function prepare(payload, signal) {
    if (!discovery || Date.now() >= discovery.refreshAt) {
      const response = await request(JOBS, signal);
      const info = response.data;
      if (response.status !== 200) throw new JobQueueError('queue_discovery_unavailable', response);
      if (!Array.isArray(info?.routes) || !info.routes.includes(target) || !Array.isArray(info.priorities)
        || !info.priorities.includes(priority) || !Number.isSafeInteger(info.result_retention_seconds)
        || info.result_retention_seconds <= 0 || !Number.isSafeInteger(info.input_limit_bytes)) {
        throw new JobQueueError('unsupported_job_queue');
      }
      discovery = { refreshAt: Date.now() + 300000, inputLimit: Math.min(BODY_LIMIT, info.input_limit_bytes),
        retentionMs: Math.min(86400, info.result_retention_seconds) * 1000 };
    }
    const body = JSON.stringify(payload);
    if (Buffer.byteLength(body) > discovery.inputLimit) throw new JobQueueError('job_input_too_large');
    return { origin: origin(), target: JOBS + target, priority, scope: 'public', contentType: JSON_TYPE, key: randomUUID(),
      body, retentionMs: discovery.retentionMs };
  }

  function checkDestination(job) {
    if (!job || job.scope !== 'public') throw new JobQueueError('invalid_job_reference');
    if (job.origin !== origin() || job.target !== JOBS + target) throw new JobQueueError('gateway_destination_changed');
  }

  function checkReceipt(data, job) {
    if (typeof data?.job_id !== 'string' || !JOB_ID.test(data.job_id) || (job.id && data.job_id !== job.id)
      || data.route !== target || data.priority !== job.priority || !STATES.includes(data.status)) {
      throw new JobQueueError('invalid_job_receipt');
    }
    const path = JOBS + '/' + data.job_id;
    // Accept canonical relative or absolute links only, and construct all reads locally.
    if (![path, job.origin + path].includes(data.status_url)
      || ![path + '/result', job.origin + path + '/result'].includes(data.result_url)) {
      throw new JobQueueError('invalid_job_receipt');
    }
  }

  async function submit(job, signal) {
    checkDestination(job);
    if (job.contentType !== JSON_TYPE || typeof job.body !== 'string' || !job.body || !RETRY_KEY.test(job.key)
      || job.priority !== priority) throw new JobQueueError('invalid_job_reference');
    const response = await request(job.target, signal, { method: 'POST', data: job.body,
      headers: { 'Content-Type': job.contentType, 'Idempotency-Key': job.key, 'X-Job-Priority': String(job.priority) } });
    if (![200, 202].includes(response.status)) throw new JobQueueError('job_submission_rejected', response);
    checkReceipt(response.data, job);
    return { id: response.data.job_id, status: response.data.status, retryAfterMs: retryAfterMs(response) };
  }

  async function poll(job, signal) {
    checkDestination(job);
    if (typeof job.id !== 'string' || !JOB_ID.test(job.id)) throw new JobQueueError('invalid_job_receipt');
    const path = JOBS + '/' + job.id;
    const response = await request(path, signal);
    if (response.status !== 200) throw new JobQueueError(response.status === 404 ? 'receipt_missing' : 'job_status_unavailable', response);
    const data = response.data;
    checkReceipt(data, job);
    if (data.status === 'queued' || data.status === 'running') {
      return { status: data.status, retryAfterMs: retryAfterMs(response) };
    }
    const result = await request(path + '/result', signal);
    // A terminal result carries the original upstream HTTP status, including service errors.
    if (result.status !== data.http_status) {
      if (result.status === 409) return { status: 'running', retryAfterMs: retryAfterMs(result) };
      throw new JobQueueError(result.status === 404 ? 'receipt_missing' : 'job_result_unavailable', result);
    }
    if (data.status === 'succeeded' && (result.status !== 200 || !/^application\/json(?:\s*;|$)/i.test(result.headers?.['content-type']))) {
      throw new JobQueueError('invalid_job_result');
    }
    return { status: data.status, httpStatus: result.status, data: result.data };
  }

  return { prepare, submit, poll };
}

module.exports = { createJsonJobQueue, JobQueueError };
