const express = require('express');
const path = require('node:path');
const { createRequireCapabilities, PRIVATE_NO_STORE } = require('../middleware/requireCapabilities');
const { createSessionCsrf } = require('../middleware/sessionCsrf');
const logger = require('../utils/logger');
const { PLAY, MANAGE, RESET, MAINTAIN, BUNDLES, MAINTENANCE } = require('../services/bellward/policy');
const { Company } = require('../services/bellward/company');
const { hasCapabilities } = require('../utils/authorization');
const catalog = require('../services/bellward/catalog');

function createBellwardRouter({
  maintenance = MAINTENANCE,
  roleModel = require('../models/role'),
  company = new Company()
} = {}) {
  const router = express.Router();
  router.use((req, res, next) => {
    res.set({
      'Cache-Control': PRIVATE_NO_STORE,
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin'
    });
    res.locals.gtag = false;
    if (!req.isAuthenticated?.() || !req.user?._id) return res.sendStatus(401);
    res.locals.loggedIn = true;
    next();
  });
  const policy = { roleCapabilityBundles: BUNDLES, roleModel };
  const requireCap = (cap) => createRequireCapabilities({ capabilities: [cap], ...policy });
  router.use(requireCap(PLAY));
  const closed = (_req, res) => res.set('X-Bellward-Maintenance', '1').sendStatus(503);
  const notice = (_req, res) => res.status(503).render('bellward', { maintenance: true });
  if (maintenance) {
    router.get('/', notice);
    router.use(closed);
    return router;
  }

  const csrf = createSessionCsrf();
  const command = express.json({ limit: '1kb', inflate: false });
  const owner = (req) => String(req.user._id);
  const assets = (game, folder) =>
    express.static(path.join(__dirname, '../multiplayer', game, folder), {
      index: false,
      redirect: false,
      cacheControl: false
    });
  router.use('/admin', requireCap(MANAGE));
  router.get('/admin', csrf.issueToken, async (req, res) =>
    res.render('bellwardAdmin', {
      canReset: await hasCapabilities(req.user, [RESET], policy),
      canMaintain: await hasCapabilities(req.user, [MAINTAIN], policy)
    })
  );
  router.get('/admin/players', async (req, res) => res.json(await company.players(owner(req))));
  for (const action of ['level', 'marks', 'item', 'reset']) {
    const extra = action === 'reset' ? [requireCap(RESET)] : [];
    router.post('/admin/' + action, ...extra, csrf.requireToken, command, async (req, res) => {
      const { status, state } = await company.change(owner(req), action, req.body);
      if (!state) return res.sendStatus(status);
      res.json(state);
    });
  }
  router.post('/admin/maintenance', requireCap(MAINTAIN), csrf.requireToken, command, async (req, res) => {
    const body = req.body;
    if (
      !body ||
      Object.getPrototypeOf(body) !== Object.prototype ||
      Object.keys(body).length !== 1 ||
      typeof body.paused !== 'boolean'
    )
      return res.sendStatus(400);
    res.json(await company.maintenance(owner(req), body.paused));
  });
  router.use('/admin', assets('bellward', 'admin'));

  // The runtime gate covers the page, catalog and every protected game asset.
  // Play rechecks inside the same queue as pause, resume and admin changes.
  router.use(async (req, res, next) => {
    const { paused, epoch } = await company.status();
    if (paused) return req.path === '/' ? notice(req, res) : closed(req, res);
    res.locals.epoch = epoch;
    next();
  });
  router.get('/', csrf.issueToken, (_req, res) => res.render('bellward', { maintenance: false }));
  router.get('/catalog', (_req, res) => res.json({ ...catalog, epoch: res.locals.epoch }));
  for (const folder of ['js', 'css', 'assets', 'vendor']) {
    router.use('/' + folder, assets(folder === 'vendor' ? 'emberwake' : 'bellward', folder));
  }
  router.post('/play', csrf.requireToken, command, async (req, res) => {
    const result = await company.play(owner(req), req.body, req.get('X-Bellward-Epoch') ?? 'open');
    if (result.closed) return closed(req, res);
    if (!result.state) return res.sendStatus(result.status);
    res.json(result.state);
  });
  router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if ([400, 413, 415, 503].includes(error.status)) return res.sendStatus(error.status);
    logger.error('Bellward request failed', {
      category: 'bellward.world',
      metadata: { errorName: error.name }
    });
    res.sendStatus(500);
  });
  return router;
}

module.exports = { createBellwardRouter };
