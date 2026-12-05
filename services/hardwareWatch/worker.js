const { setTimeout: sleep } = require('node:timers/promises');
const models = require('../../models/hardware_watch');
const logger = require('../../utils/logger');
const { isDatabaseReady } = require('../../middleware/databaseReadiness');
const { initialize } = require('./settings');
const { createGateway } = require('./gateway');
const { submitReports, collectReports, POLL_INTERVAL } = require('./jobs');
const { pollSources } = require('./ingestion');
const { publishReports } = require('./catalog');
const { deliverAlerts, queueAlert, generateDueDigest } = require('./history');

const MINUTE = 60000;
async function initializeStorage() {
  await Promise.all(Object.values(models).map(async model => {
    await model.createCollection();
    await model.createIndexes();
  }));
}

function createWorker({ gateway = createGateway(), ready = isDatabaseReady, log = logger } = {}) {
  let controller;
  let running;
  const failures = new Set();

  async function step(name, operation, signal) {
    try {
      const value = await operation();
      failures.delete(name);
      return value;
    } catch (error) {
      if (!signal.aborted && !failures.has(name)) {
        failures.add(name);
        log.error('Hardware Watch worker step failed; check database availability and indexes', {
          category: 'hardware_watch', metadata: { step: name, errorName: error.name, dbCode: Number.isInteger(error.code) ? error.code : null },
        });
      }
    }
  }

  async function run(signal) {
    const wait = ms => sleep(ms, undefined, { signal, ref: false }).catch(error => {
      if (!signal.aborted) throw error;
    });
    while (!signal.aborted) {
      if (ready() && await step('initialize', async () => {
        await initializeStorage();
        await initialize();
        return true;
      }, signal)) break;
      await wait(MINUTE);
    }
    async function repeat(interval, action) {
      while (!signal.aborted) {
        const delay = ready() ? await action() : MINUTE;
        await wait(delay || interval);
      }
    }
    // Feed timeouts and Gateway intake backpressure must not delay collection of retained results.
    await Promise.all([
      repeat(POLL_INTERVAL, () => step('submit', () => submitReports(signal, { gateway, log }), signal)),
      repeat(POLL_INTERVAL, async () => {
        const delay = await step('collect', () => collectReports(signal, { gateway, log }), signal);
        if (!signal.aborted) await step('catalogue', () => publishReports({ signal, queueAlert }), signal);
        return delay;
      }),
      repeat(MINUTE, async () => {
        await step('feeds', () => pollSources(signal), signal);
        if (!signal.aborted) await step('notifications', () => deliverAlerts(signal), signal);
        if (!signal.aborted) await step('digest', () => generateDueDigest(), signal);
      }),
    ]);
  }

  function start() {
    if (controller || process.env.HARDWARE_WATCH_ENABLED === 'false') return;
    controller = new AbortController();
    const { signal } = controller;
    running = run(signal).catch(() => {
      if (!signal.aborted) log.error('Hardware Watch worker stopped unexpectedly', { category: 'hardware_watch' });
    });
  }
  function stop() {
    controller?.abort();
    controller = null;
    return running;
  }
  return { start, stop };
}

module.exports = { createWorker, initializeStorage };
