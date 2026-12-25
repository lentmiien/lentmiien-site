const express = require('express');
const path = require('node:path');
const { createRequireCapabilities, PRIVATE_NO_STORE } = require('../middleware/requireCapabilities');
const { createSessionCsrf } = require('../middleware/sessionCsrf');
const logger = require('../utils/logger');
const { PLAY, BUNDLES, MAINTENANCE } = require('../services/bellward/policy');
const { World } = require('../services/bellward/world');
const catalog = require('../services/bellward/catalog');

function createBellwardRouter({ maintenance = MAINTENANCE, roleModel = require('../models/role') } = {}) {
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
  router.use(createRequireCapabilities({ capabilities: [PLAY], roleCapabilityBundles: BUNDLES, roleModel }));
  if (maintenance) {
    router.get('/', (_req, res) => res.status(503).render('bellward', { maintenance: true }));
    router.use((_req, res) => res.set('X-Bellward-Maintenance', '1').sendStatus(503));
    return router;
  }
  const world = new World();
  const csrf = createSessionCsrf();
  router.get('/', csrf.issueToken, (_req, res) => res.render('bellward', { maintenance: false }));
  router.get('/catalog', (_req, res) => res.json(catalog));
  for (const folder of ['js', 'css', 'assets', 'vendor']) {
    const game = folder === 'vendor' ? 'emberwake' : 'bellward';
    router.use(
      '/' + folder,
      express.static(path.join(__dirname, '../multiplayer', game, folder), {
        index: false,
        redirect: false,
        cacheControl: false
      })
    );
  }
  router.post('/play', csrf.requireToken, express.json({ limit: '1kb', inflate: false }), (req, res) => {
    const { status, state } = world.play(String(req.user._id), req.body);
    if (!state) return res.sendStatus(status);
    res.json(state);
  });
  router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if ([400, 413, 415].includes(error.status)) return res.sendStatus(error.status);
    logger.error('Bellward request failed', { category: 'bellward.world', metadata: { errorName: error.name } });
    res.sendStatus(500);
  });
  return router;
}

module.exports = { createBellwardRouter };
