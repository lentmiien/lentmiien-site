const express = require('express');
const { rateLimit } = require('express-rate-limit');
const Role = require('../models/role');
const { createRequireCapabilities, PRIVATE_NO_STORE } = require('../middleware/requireCapabilities');
const { createSessionCsrf } = require('../middleware/sessionCsrf');
const { hasCapabilities } = require('../utils/authorization');
const { modelOptions } = require('../services/hardwareWatch/gateway');
const { MODEL, READ, MANAGE, ROLE_BUNDLES, STAGES, TYPES, SPECS, KINDS, MAX_SOURCES } = require('../services/hardwareWatch/definitions');
const settings = require('../services/hardwareWatch/settings');
const dashboard = require('../services/hardwareWatch/dashboard');
const { publicUrl } = require('../services/hardwareWatch/feeds');
const logger = require('../utils/logger');
const base = '/hardware-watch';
const notices = { model: 'Extraction model saved.', rules: 'Alert settings saved.', added: 'Source added.', updated: 'Source updated.', removed: 'Source removed.' };

function createHardwareWatchRouter({ roleModel = Role, store = settings, data = dashboard } = {}) {
  const router = express.Router();
  const policy = { roleModel, roleCapabilityBundles: ROLE_BUNDLES };
  const requireCap = capability => createRequireCapabilities({ capabilities: [capability], ...policy });
  const csrf = createSessionCsrf();
  router.use((req, res, next) => {
    res.set({ 'Cache-Control': PRIVATE_NO_STORE, 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow',
      'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" });
    res.locals.gtag = false;
    if (!req.isAuthenticated?.() || !req.user?._id) return res.status(401).send('Sign in to open Hardware Watch.');
    next();
  });
  router.use(requireCap(READ), csrf.issueToken);
  router.use(async (req, res, next) => {
    Object.assign(res.locals, {
      canManage: await hasCapabilities(req.user, [MANAGE], policy), base, STAGES, TYPES, SPECS, KINDS, MAX_SOURCES,
      workerEnabled: process.env.HARDWARE_WATCH_ENABLED !== 'false',
      articleUrl: url => publicUrl(url, { article: true }),
      date: value => value ? new Date(value).toISOString().slice(0, 10) : '—',
      time: value => value ? new Date(value).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : 'Awaiting first check',
    });
    next();
  });
  router.get('/', async (_req, res) => res.render('hardwareWatch/overview', { tab: 'Overview', ...await data.overview() }));
  router.get('/catalogue', async (req, res) => {
    const filters = dashboard.catalogFilter(req.query);
    const listing = await data.catalogue(filters);
    res.render('hardwareWatch/catalogue', { tab: 'Catalogue', listing, q: filters.q, selectedType: filters.type });
  });
  function pageOnly(req) {
    if (Object.keys(req.query).some(key => key !== 'page')) throw new settings.FormError('Invalid page filter.');
    return dashboard.pageNumber(req.query.page);
  }
  router.get('/catalogue/:key', async (req, res) => {
    res.render('hardwareWatch/product', { tab: 'Catalogue', ...await data.productDetail(req.params.key, pageOnly(req)) });
  });
  router.get('/alerts', async (req, res) => res.render('hardwareWatch/alerts', { tab: 'Alerts', listing: await data.alerts(pageOnly(req)) }));
  router.get('/digests', async (req, res) => res.render('hardwareWatch/digests', { tab: 'Digests', listing: await data.digests(pageOnly(req)) }));
  router.use('/settings', requireCap(MANAGE));
  router.get('/settings', async (req, res) => {
    const notice = typeof req.query.saved === 'string' && Object.hasOwn(notices, req.query.saved) ? notices[req.query.saved] : '';
    res.render('hardwareWatch/settings', { tab: 'Settings', settings: await store.readSettings(), notice,
      localModels: await modelOptions(), defaultModel: MODEL });
  });
  const writes = rateLimit({ windowMs: 60000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false });
  const form = [writes, express.urlencoded({ extended: false, limit: '8kb', parameterLimit: 32, inflate: false }), csrf.requireToken];
  const saved = (res, name, anchor) => res.redirect(303, base + '/settings?saved=' + name + '#' + anchor);
  router.post('/settings/model', ...form, async (req, res) => {
    settings.fields(req.body, ['llmModel']);
    const { llmModel } = req.body;
    if (typeof llmModel !== 'string' || llmModel.length > 182 || (llmModel && !(await modelOptions()).includes(llmModel))) {
      throw new settings.FormError('Choose an available local extraction model.');
    }
    await store.saveModel(llmModel);
    saved(res, 'model', 'model');
  });
  router.post('/settings/rules', ...form, async (req, res) => {
    await store.saveRules(settings.rulesInput(req.body));
    saved(res, 'rules', 'alert-settings');
  });
  router.post('/settings/sources', ...form, async (req, res) => {
    await store.addSource(settings.sourceInput(req.body));
    saved(res, 'added', 'sources');
  });
  router.post('/settings/sources/:id', ...form, async (req, res) => {
    settings.sourceId(req.params.id);
    await store.editSource(req.params.id, settings.sourceInput(req.body));
    saved(res, 'updated', 'sources');
  });
  router.post('/settings/sources/:id/remove', ...form, async (req, res) => {
    settings.sourceId(req.params.id);
    settings.fields(req.body, []);
    await store.removeSource(req.params.id);
    saved(res, 'removed', 'sources');
  });
  router.use((_req, res) => res.status(404).send('Hardware Watch page not found.'));
  router.use((error, _req, res, _next) => {
    const known = error instanceof settings.FormError;
    const status = known ? error.status : [400, 413, 415].includes(error.status) ? error.status : 503;
    if (status === 503) logger.error('Hardware Watch page operation failed; check MongoDB and service health', { category: 'hardware_watch' });
    res.status(status).render('hardwareWatch/error', { tab: '', base, message: known ? error.message
      : status === 503 ? 'Hardware Watch is temporarily unavailable.' : 'The submitted form could not be accepted.' });
  });
  return router;
}
module.exports = { createHardwareWatchRouter };
