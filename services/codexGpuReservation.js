const axios = require('axios');

const {
  buildAiGatewayReservationRequest,
  normalizeAiGatewayReservation,
} = require('../utils/aiGatewayReservation');

const DEFAULT_AI_GATEWAY_BASE_URL = 'http://192.168.0.20:8080';
const RESERVATION_PATH = '/gpu/reservation';
const OLLAMA_MINIMUM_IDLE_TIMEOUT_SEC = 6 * 60 * 60;
const DEFAULT_REQUEST_TIMEOUT_MS = 630000;

function positiveInteger(value, fallback) {
  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

function normalizeBaseUrl(value) {
  const baseUrl = String(value || DEFAULT_AI_GATEWAY_BASE_URL).trim();
  return (baseUrl || DEFAULT_AI_GATEWAY_BASE_URL).replace(/\/+$/, '');
}

function getCodexGpuReservationConfig(overrides = {}) {
  const common = {
    baseUrl: normalizeBaseUrl(overrides.baseUrl ?? process.env.AI_GATEWAY_BASE_URL),
    adminToken: String(overrides.adminToken ?? process.env.LLM_ADMIN_TOKEN ?? '').trim(),
  };
  if (['vllm', 'radiance'].includes(overrides.provider)) {
    return {
      ...common,
      containerId: overrides.provider,
      idleTimeoutSec: 1800,
      requestTimeoutMs: positiveInteger(overrides.requestTimeoutMs, DEFAULT_REQUEST_TIMEOUT_MS),
    };
  }

  const configuredIdleTimeout = positiveInteger(
    overrides.idleTimeoutSec ?? process.env.CODEX_OLLAMA_RESERVATION_SECONDS,
    OLLAMA_MINIMUM_IDLE_TIMEOUT_SEC,
  );
  return {
    ...common,
    containerId: String(
      overrides.containerId ?? process.env.CODEX_OLLAMA_RESERVATION_CONTAINER ?? 'ollama',
    ).trim() || 'ollama',
    idleTimeoutSec: Math.max(OLLAMA_MINIMUM_IDLE_TIMEOUT_SEC, configuredIdleTimeout),
    requestTimeoutMs: positiveInteger(
      overrides.requestTimeoutMs ?? process.env.CODEX_OLLAMA_RESERVATION_TIMEOUT_MS,
      DEFAULT_REQUEST_TIMEOUT_MS,
    ),
  };
}

class CodexGpuReservation {
  constructor(options = {}) {
    this.httpClient = options.httpClient || axios;
    this.configOverrides = options;
    this.held = false;
    this.reservation = null;
    this.reservePromise = null;
    this.releasePromise = null;
  }

  getConfig() {
    return getCodexGpuReservationConfig(this.configOverrides);
  }

  getStatus() {
    const config = this.getConfig();
    return {
      held: this.held,
      service: this.reservation?.service || config.containerId,
      reservationId: this.reservation?.id || '',
      idleTimeoutSec: config.idleTimeoutSec,
    };
  }

  buildHeaders() {
    const { adminToken } = this.getConfig();
    return adminToken ? { 'X-Admin-Token': adminToken } : {};
  }

  async reserve() {
    if (this.releasePromise) await this.releasePromise;
    if (this.reservePromise) {
      return this.reservePromise;
    }
    this.reservePromise = this.ensureReserved().finally(() => {
      this.reservePromise = null;
    });
    return this.reservePromise;
  }

  async ensureReserved() {
    if (!this.held) {
      return this.reserveNow();
    }

    const config = this.getConfig();
    const response = await this.httpClient.get(
      `${config.baseUrl}${RESERVATION_PATH}`,
      { timeout: config.requestTimeoutMs },
    );
    const reservation = normalizeAiGatewayReservation(response.data);
    if (reservation?.active === true) {
      if (reservation.service && reservation.service !== config.containerId) {
        this.held = false;
        this.reservation = null;
        throw new Error(`The AI Gateway reservation changed to ${reservation.service}.`);
      }
      this.reservation = reservation;
      return reservation;
    }

    this.held = false;
    this.reservation = reservation;
    return this.reserveNow();
  }

  async reserveNow() {
    const config = this.getConfig();
    const body = buildAiGatewayReservationRequest({
      container_id: config.containerId,
      idle_timeout_sec: config.idleTimeoutSec,
      wait: true,
    });
    const response = await this.httpClient.post(
      `${config.baseUrl}${RESERVATION_PATH}`,
      body,
      {
        timeout: config.requestTimeoutMs,
        headers: this.buildHeaders(),
      },
    );
    const reservation = normalizeAiGatewayReservation(response.data);
    if (!reservation || reservation.active !== true) {
      throw new Error(`The AI Gateway did not confirm an active GPU reservation for ${config.containerId}.`);
    }
    if (reservation.service && reservation.service !== config.containerId) {
      throw new Error(`The AI Gateway reserved ${reservation.service} instead of ${config.containerId}.`);
    }
    this.held = true;
    this.reservation = reservation;
    return reservation;
  }

  async release() {
    if (!this.held) {
      return { released: false, initiated: false, reservation: this.reservation };
    }
    if (this.releasePromise) {
      const result = await this.releasePromise;
      return { ...result, initiated: false };
    }
    const releasePromise = this.releaseNow().finally(() => {
      this.releasePromise = null;
    });
    this.releasePromise = releasePromise;
    const result = await releasePromise;
    return { ...result, initiated: true };
  }

  async releaseNow() {
    const config = this.getConfig();
    const response = await this.httpClient.delete(
      `${config.baseUrl}${RESERVATION_PATH}`,
      {
        timeout: config.requestTimeoutMs,
        headers: this.buildHeaders(),
      },
    );
    const reservation = normalizeAiGatewayReservation(response.data);
    if (reservation && reservation.active === true) {
      throw new Error('The AI Gateway still reports an active GPU reservation after release.');
    }
    this.held = false;
    this.reservation = reservation;
    return { released: true, reservation };
  }
}

module.exports = CodexGpuReservation;
module.exports.DEFAULT_REQUEST_TIMEOUT_MS = DEFAULT_REQUEST_TIMEOUT_MS;
module.exports.OLLAMA_MINIMUM_IDLE_TIMEOUT_SEC = OLLAMA_MINIMUM_IDLE_TIMEOUT_SEC;
module.exports.getCodexGpuReservationConfig = getCodexGpuReservationConfig;
