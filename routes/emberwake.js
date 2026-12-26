const path = require('node:path');
const express = require('express');
const { createRequireCapabilities, PRIVATE_NO_STORE } = require('../middleware/requireCapabilities');
const { createSessionCsrf } = require('../middleware/sessionCsrf');
const { hasCapabilities } = require('../utils/authorization');
const { rateLimit } = require('express-rate-limit');
const { DIFFICULTIES, plain } = require('../services/emberwake/state');
const { MAX_ZIP } = require('../services/emberwake/backup');
const { PLAY, MANAGE, EXPORT, RESTORE, BUNDLES } = require('../services/emberwake/policy');
const logger = require('../utils/logger');

function createEmberwakeRouter({
  room = require('../services/emberwake'),
  userModel = require('../models/useraccount'),
  roleModel = require('../models/role')
} = {}) {
  const router = express.Router(),
    csrf = createSessionCsrf();
  const requireCap = cap =>
    createRequireCapabilities({ capabilities: [cap], roleModel, roleCapabilityBundles: BUNDLES });
  const client = path.join(__dirname, '../multiplayer/emberwake');
  router.use((req, res, next) => {
    res.set({
      'Cache-Control': PRIVATE_NO_STORE,
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Content-Type-Options': 'nosniff'
    });
    res.locals.gtag = false;
    if (!req.isAuthenticated?.() || !req.user?._id)
      return res.status(401).render('accessDenied', {
        title: 'Sign in to sail',
        message: 'Sign in to your site account to play Emberwake Together.',
        user: null
      });
    next();
  });
  router.use(requireCap(PLAY));
  router.use((req, res, next) => {
    res.locals.loggedIn = true;
    next();
  });
  for (const dir of ['assets', 'vendor', 'js', 'css'])
    router.use(
      '/' + dir,
      express.static(path.join(client, dir), {
        index: false,
        redirect: false,
        dotfiles: 'deny',
        cacheControl: false
      })
    );
  const state = async (_req, res, next) => {
    try {
      res.locals.harbor = await room.status();
      next();
    } catch (error) {
      logger.warning('Emberwake harbor status unavailable', {
        category: 'emberwake.persistence',
        metadata: { errorName: error.name }
      });
      res.status(503).send('The harbor checkpoint is unavailable. Try again shortly.');
    }
  };
  router.get('/', csrf.issueToken, state, async (req, res, next) => {
    try {
      res.render('emberwake/game', {
        canManage: await hasCapabilities(req.user, [MANAGE], { roleModel, roleCapabilityBundles: BUNDLES })
      });
    } catch (error) {
      next(error);
    }
  });
  router.get('/status', state, (_req, res) => res.json(res.locals.harbor));
  const adminLimit = rateLimit({
    windowMs: 60000, limit: 90, keyGenerator: req => String(req.user._id),
    standardHeaders: 'draft-8', legacyHeaders: false
  });
  router.use(['/harbormaster', '/maintenance'], requireCap(MANAGE), adminLimit);
  const audit = (req, operation, revision) => logger.notice('Emberwake administration completed', {
    category: 'emberwake.maintenance', metadata: { operation, revision, principalId: String(req.user._id) }
  });
  function failed(res, operation, error) {
    if (error.code === 'UNKNOWN_SAILOR') return res.status(404).json({ error: 'Sailor not found.' });
    if (error.code === 'INVALID_BACKUP')
      return res.status(400).json({ error: 'Invalid backup. Use an unmodified Emberwake ZIP.' });
    if (error.code === 'WORLD_BUSY')
      return res.status(409).json({ error: 'The checkpoint is busy or has changed. Refresh the harbor before retrying.' });
    if (error.code === 'PAUSE_REQUIRED')
      return res.status(409).json({ error: 'Refresh the harbor and confirm the paused checkpoint before continuing.' });
    logger.error('Emberwake administration could not be confirmed', {
      category: 'emberwake.maintenance', metadata: { operation, errorName: error.name }
    });
    return res.status(503).json({ error: 'Could not confirm the checkpoint. Refresh the harbor before retrying.' });
  }
  router.get('/harbormaster', csrf.issueToken, async (req, res) => {
    try {
      const harbor = await room.adminStatus();
      const ids = harbor.crew.map(r => r.user);
      const accounts = ids.length
        ? await userModel.find({ _id: { $in: ids } }, 'name', { maxTimeMS: 3000 }).lean() : [];
      const names = new Map(accounts.map(u => [String(u._id), u.name]));
      for (const sailor of harbor.crew) sailor.name = names.get(sailor.user) || 'Former account';
      const allowed = cap => hasCapabilities(req.user, [cap], { roleModel, roleCapabilityBundles: BUNDLES });
      res.render('emberwake/maintenance', {
        harbor, harborClass: 'harbor-admin',
        canExport: await allowed(EXPORT), canRestore: await allowed(RESTORE), maxZip: MAX_ZIP
      });
    } catch (error) {
      return failed(res, 'roster', error);
    }
  });
  router.post('/harbormaster/difficulty', csrf.requireToken, express.json({ limit: '1kb' }), async (req, res) => {
    const body = req.body;
    if (!plain(body) || Object.keys(body).length !== 2 || typeof body.user !== 'string' ||
        !/^[a-f0-9]{24}$/.test(body.user) || !DIFFICULTIES.includes(body.difficulty))
      return res.status(400).json({ error: 'Choose a sailor and a valid difficulty.' });
    try {
      const result = await room.setDifficulty(body.user, body.difficulty);
      audit(req, 'difficulty', result.revision);
      res.json(result);
    } catch (error) {
      return failed(res, 'difficulty', error);
    }
  });

  let transferring = false;
  const transfer = async (_req, res, next) => {
    if (transferring) return res.status(409).json({ error: 'Another backup transfer is in progress.' });
    transferring = true;
    res.once('close', () => { transferring = false; });
    try {
      const status = await room.status();
      if (!status.paused || status.blocked || status.online)
        return res.status(409).json({ error: 'Pause and save before transferring backups.' });
      next();
    } catch (error) {
      return failed(res, 'backup status', error);
    }
  };
  router.get('/harbormaster/backup', requireCap(EXPORT), transfer, async (req, res) => {
    try {
      const { zip, revision } = await room.backup();
      audit(req, 'export', revision);
      res.attachment('emberwake-' + new Date().toISOString().replace(/[:.]/g, '-') + '.zip')
        .type('application/zip').send(zip);
    } catch (error) {
      return failed(res, 'export', error);
    }
  });
  router.post('/harbormaster/restore', requireCap(RESTORE), csrf.requireToken, transfer,
    express.raw({ type: 'application/zip', limit: MAX_ZIP, inflate: false }), async (req, res) => {
      if (!req.is('application/zip')) return res.status(415).json({ error: 'Select an Emberwake ZIP.' });
      const match = /^"([0-9]{1,15})"$/.exec(req.get('If-Match'));
      if (!match) return res.status(400).json({ error: 'Refresh the page to confirm the checkpoint.' });
      try {
        const result = await room.restore(req.body, Number(match[1]));
        audit(req, 'restore', result.revision);
        res.json(result);
      } catch (error) {
        return failed(res, 'restore', error);
      }
    });
  router.post(
    '/maintenance',
    express.json({ limit: '1kb' }),
    csrf.requireToken,
    async (req, res) => {
      const body = req.body;
      if (
        !body ||
        Object.getPrototypeOf(body) !== Object.prototype ||
        Object.keys(body).length !== 1 ||
        typeof body.paused !== 'boolean'
      )
        return res.status(400).json({ error: 'Choose pause or resume.' });
      try {
        return res.json(await room.maintenance(body.paused));
      } catch (error) {
        logger.error('Emberwake maintenance change could not be confirmed', {
          category: 'emberwake.maintenance',
          metadata: { operation: body.paused ? 'pause' : 'resume', cause: error.code || error.name }
        });
        return res
          .status(503)
          .json({
            error:
              'The maintenance change could not be confirmed. Check the database and retry before stopping the server.'
          });
      }
    }
  );
  router.use((error, _req, res, next) => {
    if (![400, 413, 415].includes(error.status)) return next(error);
    res.status(error.status).json({ error: 'Invalid or oversized harbor request.' });
  });
  return router;
}
module.exports = { createEmberwakeRouter };
