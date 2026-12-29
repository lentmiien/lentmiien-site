const axios = require('axios');
const FormData = require('form-data');
const logger = require('../utils/logger');
const { failureMetadata } = require('../utils/qwenLogging');
const { createApiDebugLogger } = require('../utils/apiDebugLogger');

const DEFAULT_GATEWAY_BASE_URL = process.env.AI_GATEWAY_BASE_URL || 'http://192.168.0.20:8080';
const DEFAULT_INFO_TIMEOUT_MS = readPositiveInteger(process.env.QWEN3_LORA_INFO_TIMEOUT_MS, 10000);
const DEFAULT_ACTION_TIMEOUT_MS = readPositiveInteger(process.env.QWEN3_LORA_ACTION_TIMEOUT_MS, 120000);
const DEFAULT_UPLOAD_TIMEOUT_MS = readPositiveInteger(process.env.QWEN3_LORA_UPLOAD_TIMEOUT_MS, 120000);
const DEFAULT_GENERATE_TIMEOUT_MS = readPositiveInteger(process.env.QWEN3_LORA_GENERATE_TIMEOUT_MS, 10 * 60 * 1000);
const SERVICE_PREFIX = '/qwen3-lora';
const JS_FILE_NAME = 'services/qwen3LoraGatewayService.js';
const recordApiDebugLog = createApiDebugLogger(JS_FILE_NAME);

function readPositiveInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function joinUrl(base, path) {
  const normalizedBase = String(base || '').replace(/\/+$/, '');
  const normalizedPath = String(path || '').startsWith('/') ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}

function extractDetail(data) {
  if (!data) return '';
  if (typeof data === 'string') return data.slice(0, 300);
  if (typeof data.detail === 'string') return data.detail;
  if (Array.isArray(data.detail)) {
    return data.detail
      .map((entry) => entry?.msg || entry?.message || JSON.stringify(entry))
      .join('; ')
      .slice(0, 300);
  }
  if (typeof data.error === 'string') return data.error;
  try {
    return JSON.stringify(data).slice(0, 300);
  } catch {
    return '';
  }
}

function buildGatewayErrorMessage(
  error,
  fallback = 'Qwen3 LoRA request failed.',
  gatewayBaseUrl = DEFAULT_GATEWAY_BASE_URL,
) {
  if (error?.response) {
    const detail = extractDetail(error.response.data);
    return `Gateway returned ${error.response.status}${detail ? `: ${detail}` : ''}`;
  }
  if (error?.code === 'ECONNREFUSED' || error?.code === 'ENOTFOUND') {
    return `Unable to reach the AI Gateway at ${gatewayBaseUrl}.`;
  }
  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT' || error?.code === 'ESOCKETTIMEDOUT') {
    return 'The AI Gateway request timed out.';
  }
  return error?.message || fallback;
}

class Qwen3LoraGatewayService {
  constructor({
    gatewayBaseUrl = DEFAULT_GATEWAY_BASE_URL,
    infoTimeoutMs = DEFAULT_INFO_TIMEOUT_MS,
    actionTimeoutMs = DEFAULT_ACTION_TIMEOUT_MS,
    uploadTimeoutMs = DEFAULT_UPLOAD_TIMEOUT_MS,
    generateTimeoutMs = DEFAULT_GENERATE_TIMEOUT_MS,
    downloadTimeoutMs = actionTimeoutMs,
    servicePrefix = SERVICE_PREFIX,
    serviceLabel = 'Qwen3 LoRA',
    logCategory = 'qwen3_lora_gateway',
    functionPrefix = 'qwen3_lora',
    dashboardContainerPath = '/container',
    apiDebugFileName = JS_FILE_NAME,
  } = {}) {
    this.gatewayBaseUrl = gatewayBaseUrl;
    this.infoTimeoutMs = infoTimeoutMs;
    this.actionTimeoutMs = actionTimeoutMs;
    this.uploadTimeoutMs = uploadTimeoutMs;
    this.generateTimeoutMs = generateTimeoutMs;
    this.downloadTimeoutMs = downloadTimeoutMs;
    this.servicePrefix = servicePrefix;
    this.serviceLabel = serviceLabel;
    this.logCategory = logCategory;
    this.functionPrefix = functionPrefix;
    this.dashboardContainerPath = dashboardContainerPath;
    this.recordApiDebugLog = apiDebugFileName === JS_FILE_NAME
      ? recordApiDebugLog
      : createApiDebugLogger(apiDebugFileName);
  }

  servicePath(path = '') {
    const suffix = String(path || '');
    if (!suffix) {
      return this.servicePrefix;
    }
    return `${this.servicePrefix}${suffix.startsWith('/') ? suffix : `/${suffix}`}`;
  }

  url(path) {
    return joinUrl(this.gatewayBaseUrl, path);
  }

  gatewayErrorMessage(error, fallback = `${this.serviceLabel} request failed.`) {
    return buildGatewayErrorMessage(error, fallback, this.gatewayBaseUrl);
  }

  async request({
    method = 'get',
    path,
    data,
    params,
    headers,
    timeout,
    functionName,
    debugLog = true,
    logFailure = true,
  }) {
    const requestUrl = this.url(path);
    const startedAt = Date.now();
    const category = this.logCategory;
    const operation = { method: method.toUpperCase(), functionName };
    logger.debug(`${this.serviceLabel} gateway request started`, {
      category, metadata: { ...operation, timeout: timeout || this.infoTimeoutMs },
    });

    // Both log sinks get the same bounded diagnostics. Paths may contain user
    // identifiers, and even error bodies or headers can contain private text.
    const recordOutcome = (outcome, diagnostics) => {
      const metadata = { ...operation, durationMs: Date.now() - startedAt, ...diagnostics };
      if (debugLog) {
        this.recordApiDebugLog({
          functionName, requestUrl: this.servicePrefix, responseBody: { outcome, ...metadata },
        })?.catch(() => logger.warning(`${this.serviceLabel} API debug logging failed`, { category }));
      }
      if (outcome === 'completed') logger.debug(`${this.serviceLabel} gateway request completed`, { category, metadata });
      else if (logFailure) logger.warning(`${this.serviceLabel} gateway request failed`, { category, metadata });
    };

    try {
      const response = await axios({
        method,
        url: requestUrl,
        data,
        params,
        headers,
        timeout: timeout || this.infoTimeoutMs,
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
      });

      recordOutcome('completed', { status: Number.isInteger(response.status) ? response.status : null });
      return response.data;
    } catch (error) {
      recordOutcome('failed', failureMetadata(error));
      throw error;
    }
  }

  async getService(path) {
    return this.request({
      method: 'get',
      path: this.servicePath(path),
      timeout: this.infoTimeoutMs,
      functionName: `${this.functionPrefix}_get_${['/container', '/health', '/adapters'].includes(path) ? path.slice(1) : 'service'}`,
    });
  }

  async getDashboardState() {
    const endpoints = {
      container: {
        path: this.dashboardContainerPath
          ? this.servicePath(this.dashboardContainerPath)
          : this.servicePath(),
        functionName: `${this.functionPrefix}_container_state`,
      },
      health: { path: this.servicePath('/health'), functionName: `${this.functionPrefix}_health` },
      datasets: { path: this.servicePath('/datasets'), functionName: `${this.functionPrefix}_datasets` },
      jobs: { path: this.servicePath('/train/jobs'), functionName: `${this.functionPrefix}_jobs` },
      adapters: { path: this.servicePath('/adapters'), functionName: `${this.functionPrefix}_adapters` },
      limits: { path: '/limits', functionName: `${this.functionPrefix}_limits` },
    };

    const readEndpoint = async (key, endpoint) => {
      try {
        const data = await this.request({
          method: 'get',
          path: endpoint.path,
          timeout: this.infoTimeoutMs,
          functionName: endpoint.functionName,
          logFailure: false,
        });
        return [key, data, null];
      } catch (error) {
        return [key, null, this.gatewayErrorMessage(error), {
          endpoint: key, path: endpoint.path,
          ...failureMetadata(error),
        }];
      }
    };
    const requests = Object.fromEntries(Object.entries(endpoints).map(([key, endpoint]) => [key, readEndpoint(key, endpoint)]));
    // /model can acquire runtime resources. Check CPU-side job metadata first so
    // active-training refreshes do not compete with the training process.
    const [, jobData] = await requests.jobs;
    const jobs = Array.isArray(jobData) ? jobData : Array.isArray(jobData?.jobs) ? jobData.jobs : null;
    const activeStates = ['accepted', 'pending', 'queued', 'running', 'starting'];
    const terminalStates = ['succeeded', 'completed', 'failed', 'cancelled', 'canceled', 'interrupted'];
    const states = jobs?.map(job => typeof job?.status === 'string' ? job.status.toLowerCase() : 'unknown');
    const trainingActive = states?.some(status => activeStates.includes(status));
    const trainingIdle = states?.every(status => terminalStates.includes(status));
    const modelPolling = { deferred: !trainingIdle,
      reason: trainingActive ? 'training_active' : trainingIdle ? null : 'training_state_unavailable' };
    requests.model = trainingIdle
      ? readEndpoint('model', { path: this.servicePath('/model'), functionName: `${this.functionPrefix}_model` })
      : Promise.resolve(['model', null, null]);
    const results = await Promise.all(Object.values(requests));
    if (!trainingActive && !trainingIdle && !results.find(([key]) => key === 'jobs')[2]) {
      results.push(['jobs', jobData, 'Training status is unavailable.', {
        endpoint: 'jobs', path: this.servicePath('/train/jobs'), status: null, code: 'INVALID_TRAINING_STATE',
      }]);
    }

    const state = {
      baseUrl: this.gatewayBaseUrl,
      servicePrefix: this.servicePrefix,
      fetchedAt: new Date().toISOString(),
      errors: {},
      modelPolling,
    };

    results.forEach(([key, data, error]) => {
      state[key] = data;
      if (error) {
        state.errors[key] = error;
      }
    });

    const errorKeys = Object.keys(state.errors);
    if (errorKeys.length) {
      logger.warning(`${this.serviceLabel} dashboard state loaded with endpoint errors`, {
        category: this.logCategory,
        metadata: {
          failedEndpoints: errorKeys,
          failures: results.filter(result => result[3]).map(result => result[3]),
        },
      });
    } else {
      logger.debug(`${this.serviceLabel} dashboard state loaded`, {
        category: this.logCategory,
      });
    }

    return state;
  }

  async containerAction(action, { wait = true } = {}) {
    const allowed = new Set(['start', 'stop', 'restart']);
    if (!allowed.has(action)) {
      const error = new Error('Unsupported container action.');
      error.statusCode = 400;
      throw error;
    }

    const body = action === 'stop' ? {} : { wait: wait !== false };
    return this.request({
      method: 'post',
      path: this.servicePath(`/container/${action}`),
      data: body,
      timeout: this.actionTimeoutMs,
      functionName: `${this.functionPrefix}_container_${action}`,
    });
  }

  async downloadModel() {
    return this.request({
      method: 'post',
      path: this.servicePath('/model/download'),
      data: {},
      timeout: this.downloadTimeoutMs,
      functionName: `${this.functionPrefix}_model_download`,
    });
  }

  async unloadModel() {
    return this.request({
      method: 'post',
      path: this.servicePath('/model/unload'),
      data: {},
      timeout: this.actionTimeoutMs,
      functionName: `${this.functionPrefix}_model_unload`,
    });
  }

  async uploadDataset({ file, name }) {
    if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
      const error = new Error('CSV file is required.');
      error.statusCode = 400;
      throw error;
    }

    const formData = new FormData();
    formData.append('file', file.buffer, {
      filename: file.originalname || 'dataset.csv',
      contentType: file.mimetype || 'text/csv',
    });
    if (typeof name === 'string' && name.trim()) {
      formData.append('name', name.trim());
    }

    return this.request({
      method: 'post',
      path: this.servicePath('/datasets/upload'),
      data: formData,
      headers: formData.getHeaders(),
      timeout: this.uploadTimeoutMs,
      functionName: `${this.functionPrefix}_dataset_upload`,
    });
  }

  async deleteDataset(datasetId) {
    return this.request({
      method: 'delete',
      path: this.servicePath(`/datasets/${encodeURIComponent(datasetId)}`),
      timeout: this.actionTimeoutMs,
      functionName: `${this.functionPrefix}_dataset_delete`,
    });
  }

  async createTrainingJob(payload) {
    return this.request({
      method: 'post',
      path: this.servicePath('/train/jobs'),
      data: payload,
      timeout: this.actionTimeoutMs,
      functionName: `${this.functionPrefix}_train_job_create`,
    });
  }

  async getTrainingJob(jobId) {
    return this.request({
      method: 'get',
      path: this.servicePath(`/train/jobs/${encodeURIComponent(jobId)}`),
      timeout: this.infoTimeoutMs,
      functionName: `${this.functionPrefix}_train_job_get`,
    });
  }

  async generate(payload, options = {}) {
    return this.request({
      method: 'post',
      path: this.servicePath('/generate'),
      data: payload,
      timeout: this.generateTimeoutMs,
      functionName: `${this.functionPrefix}_generate`,
      debugLog: options.debugLog !== false,
    });
  }

  async compareGenerations({ targets, payload }) {
    const results = [];

    for (const target of targets) {
      const startedAt = Date.now();
      const adapterName = target.adapter_name || null;
      const label = target.label || adapterName || 'Base model';
      try {
        const data = await this.generate({
          ...payload,
          adapter_name: adapterName,
        });
        results.push({
          ok: true,
          label,
          adapter_name: adapterName,
          duration_ms: Date.now() - startedAt,
          data,
        });
      } catch (error) {
        results.push({
          ok: false,
          label,
          adapter_name: adapterName,
          duration_ms: Date.now() - startedAt,
          status: error?.response?.status || error?.statusCode || 502,
          error: this.gatewayErrorMessage(error),
          detail: error?.response?.data || null,
        });
      }
    }

    return {
      started_at: new Date().toISOString(),
      results,
      finished_at: new Date().toISOString(),
    };
  }
}

module.exports = Qwen3LoraGatewayService;
module.exports.buildGatewayErrorMessage = buildGatewayErrorMessage;
module.exports.DEFAULT_GATEWAY_BASE_URL = DEFAULT_GATEWAY_BASE_URL;
module.exports.SERVICE_PREFIX = SERVICE_PREFIX;
