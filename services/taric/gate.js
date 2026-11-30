const fs = require('fs');
const path = require('path');
const { fail, object, string } = require('../../utils/taricContracts');
const { hash, sha, TEST_ADAPTER, TEMPLATE } = require('../../utils/taricProtocol');
const CODE_FILES = ['package-lock.json', 'utils/taricProtocol.js', 'utils/taricContracts.js', 'services/taricEvidenceService.js',
  'services/amiamiScraperService.js', 'models/amiami_item.js',
  'utils/taricDiagnostics.js', 'services/taric/warmSession.js', 'services/taric/gatewaySessions.js', 'services/taric/gatewayCapabilities.js', 'services/taric/amiamiBounded.js', 'services/taric/amiamiCurlChild.js', 'services/taric/gate.js', 'services/taric/transport.js', 'services/taric/importer.js',
  'services/taric/batches.js', 'services/taric/reprocess.js', 'services/taric/reprocessWorker.js', 'models/taric_reprocess.js', 'models/taric_review.js', 'services/taric/historyDomain.js', 'services/taric/service.js', 'services/taric/worker.js', 'services/taric/index.js',
  'services/taric/approvedCodes.js', 'models/taric_approved_code.js', 'routes/taricApprovedCodes.js',
  'routes/taric.js', 'routes/taricAdmin.js', 'utils/taricAuthorizationPolicy.js', 'models/taric_tool.js'];
function codeFingerprint() { return hash(CODE_FILES.map(f => [f, sha(fs.readFileSync(path.join(__dirname, '../..', f)))])); }
function configuration(settings, adapter, codeVersion) {
  const runtime = settings.runtime?.adapters?.find(a => a.name === adapter) || null;
  return { revision: settings.revision, adapter, runtime, codeVersion, template: TEMPLATE,
    catalog: settings.catalog, maxTokens: settings.maxTokens };
}
function benchmarkRunMode(run, benchmark) {
  // Old runs predate explicit modes; preserve their original execution rules.
  const mode = run.mode === undefined ? (benchmark.version === 0 ? 'diagnostic' : 'release') : run.mode;
  if (!['diagnostic', 'release'].includes(mode)) fail('INVALID_REQUEST');
  return mode;
}
function benchmarkConfiguration(settings, adapter, codeVersion, benchmark, mode) {
  if (mode !== 'diagnostic') return configuration(settings, adapter, codeVersion);
  return { revision: settings.revision, adapter, runtime: null, codeVersion, mode,
    template: TEMPLATE, maxTokens: settings.maxTokens,
    catalog: { source: 'benchmark-targets/non-authoritative', approved: false,
      benchmark: benchmark._id, codes: [...new Set(benchmark.cases.map(c => c.target))].sort() } };
}
function runtimeReady(runtime, now = Date.now()) {
  return Boolean(runtime?.verified === true && runtime.trustSource && runtime.deploymentRevision
    && runtime.baseRevision && runtime.tokenizerRevision && /^[a-f0-9]{64}$/.test(runtime.adapterSha256)
    && runtime.identity && Date.parse(runtime.validUntil) > now);
}
function selectWinner(settings, benchmark, runs, codeVersion, now = Date.now()) {
  if (!settings?.enabled || !benchmark || benchmark.state !== 'published' || !benchmark.releaseEligible
    || benchmark.version < 1 || benchmark.contaminated || !benchmark.review?.independent
    || !benchmark.cases?.length || benchmark._id !== settings.currentBenchmark
    || settings.catalog?.approved !== true || !settings.catalog.codes?.length) fail('RELEASE_CLOSED');
  const latest = new Map();
  for (const run of [...runs].sort((a, b) => (b.sequence || 0) - (a.sequence || 0) || new Date(b.createdAt) - new Date(a.createdAt) || b._id.localeCompare(a._id))) {
    if ((run.mode === undefined || run.mode === 'release') && run.benchmark === benchmark._id && !latest.has(run.adapter)) latest.set(run.adapter, run);
  }
  const qualified = [...latest.values()].filter(run => {
    const config = configuration(settings, run.adapter, codeVersion);
    return run.state === 'complete' && run.active === false && !run.cancelRequested && run.passed === true
      && run.actualCount === benchmark.cases.length && run.requestedCount === benchmark.cases.length
      && (run.resultCount ?? run.results?.length) === benchmark.cases.length && run.fingerprint === hash(config)
      && hash(run.policy) === hash(benchmark.policy) && runtimeReady(config.runtime, now)
      && run.identity === config.runtime.identity && run.score === run.exact / benchmark.cases.length
      && run.score >= benchmark.policy.minExact && run.invalid / benchmark.cases.length <= benchmark.policy.maxInvalid;
  });
  const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  qualified.sort((a, b) => b.score - a.score || compare(a.identity, b.identity) || compare(a.adapter, b.adapter));
  if (!qualified.length) fail('RELEASE_CLOSED');
  return qualified[0];
}
function testAdapterConfig(settings, error = 'CONFIG_NOT_READY') {
  const value = settings?.testAdapters === undefined ? { names: [TEST_ADAPTER], default: TEST_ADAPTER } : settings.testAdapters;
  object(value, ['names', 'default'], error);
  if (!Array.isArray(value.names) || !value.names.length || value.names.length > 20) fail(error);
  for (const name of value.names) string(name, 100, error, /^[A-Za-z0-9][A-Za-z0-9_.-]*$/);
  if (new Set(value.names).size !== value.names.length || !value.names.includes(value.default)) fail(error);
  return { names: [...value.names], default: value.default };
}
function testAdmission(settings, codeVersion) {
  if (!settings?.enabled || !settings.testCatalog?.codes?.length) fail('CONFIG_NOT_READY');
  const adapter = testAdapterConfig(settings).default;
  return { test: true, adapter, fingerprint: hash({ codeVersion, adapter, template: TEMPLATE,
    catalog: settings.testCatalog, maxTokens: settings.maxTokens, revision: settings.revision }),
    revision: settings.revision, benchmark: null, run: null, identity: null };
}
module.exports = { CODE_FILES, codeFingerprint, configuration, benchmarkRunMode, benchmarkConfiguration, runtimeReady, selectWinner, testAdapterConfig, testAdmission };
