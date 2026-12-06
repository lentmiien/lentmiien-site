const express = require('express');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { rateLimit } = require('express-rate-limit');
const Vault = require('../models/secretVault');
const Role = require('../models/role');
const { READ, WRITE, BUNDLES } = require('../utils/secretVaultPolicy');
const { createRequireCapabilities } = require('../middleware/requireCapabilities');
const { createSessionCsrf, PRIVATE_NO_STORE } = require('../middleware/sessionCsrf');
const { resolvePolicy, navigationFor, GROUPS } = require('../services/accountSurfacePolicy');
const { registerAttachments, storageRoot } = require('../services/secretVault/attachments');
const logger = require('../utils/logger');

const MAX_BYTES = 256 * 1024 + 16;
const fields = ['version', 'revision', 'capsule', 'iv', 'ciphertext'];

function isBinary(value, min, max = min) {
  if (typeof value !== 'string' || value.length > 4 * Math.ceil(max / 3)) return false;
  const bytes = Buffer.from(value, 'base64');
  return bytes.length >= min && bytes.length <= max && bytes.toString('base64') === value;
}

function validEnvelope(body) {
  return body && Object.keys(body).length === fields.length && fields.every(k => Object.hasOwn(body, k))
    && body.version === 1 && Number.isSafeInteger(body.revision) && body.revision > 0
    && isBinary(body.iv, 12) && isBinary(body.capsule, 1088) && isBinary(body.ciphertext, 18, MAX_BYTES);
}

function createRouter({ model = Vault, roleModel = Role, attachmentRoot = storageRoot } = {}) {
  const router = express.Router();
  const csrf = createSessionCsrf();
  const policy = { roleModel, roleCapabilityBundles: BUNDLES };
  const requireCap = cap => createRequireCapabilities({ ...policy, capabilities: [cap] });

  router.use((req, res, next) => {
    const nonce = randomBytes(18).toString('base64');
    res.locals.nonce = nonce;
    res.locals.gtag = false;
    res.set({
      'Cache-Control': PRIVATE_NO_STORE,
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}' 'strict-dynamic'; connect-src 'self'; img-src 'self'; style-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`,
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Content-Type-Options': 'nosniff',
    });
    if (!req.isAuthenticated?.() || !/^[a-f0-9]{24}$/i.test(String(req.user?._id))) {
      return res.status(401).send('Sign in to access your Secret vault.');
    }
    next();
  });
  router.use(requireCap(READ));
  const assets = { index: false, redirect: false, cacheControl: false };
  router.use('/assets/mlkem', express.static(path.dirname(require.resolve('mlkem')), assets));
  router.use('/assets', express.static(path.join(__dirname, '../services/secretVault/browser'), assets));
  router.get(['/', '/help'], async (req, res, next) => {
    const account = await resolvePolicy(req.user, roleModel);
    Object.assign(res.locals, {
      loggedIn: true, permissions: account.capabilities, navigationGroups: GROUPS,
      accountNavigation: navigationFor(account, req.user.navbar_settings || req.user.mypage_icon_settings),
    });
    next();
  });
  router.get('/help', (req, res) => res.render('secret_vault_help'));
  router.get('/', csrf.issueToken, (req, res) => {
    res.render('secret_vault', { owner: String(req.user._id), writable: res.locals.permissions.includes(WRITE) });
  });
  router.use(['/files', '/data'], rateLimit({
    windowMs: 60000, limit: 60, keyGenerator: req => String(req.user._id), legacyHeaders: false,
  }));
  registerAttachments(router, {
    model, requireWrite: requireCap(WRITE), csrf, validEnvelope, root: attachmentRoot,
  });
  router.get('/data', async (req, res) => {
    const envelope = await model.findOne({ _id: req.user._id }, { _id: 0, attachmentDirectory: 0 }).lean();
    res.json({ owner: String(req.user._id), envelope });
  });
  router.put('/data', requireCap(WRITE), csrf.requireToken, express.json({ limit: '350kb', inflate: false }), async (req, res) => {
    if (req.get('x-vault-owner') !== String(req.user._id)) return res.sendStatus(409);
    if (!req.is('application/json') || !validEnvelope(req.body)) return res.sendStatus(400);
    const owner = req.user._id;
    const envelope = req.body;
    if (envelope.revision === 1) {
      try {
        await model.create({ _id: owner, ...envelope });
      } catch (error) {
        if (error.code === 11000) return res.sendStatus(409);
        throw error;
      }
    } else {
      const result = await model.updateOne({ _id: owner, revision: envelope.revision - 1, attachmentDirectory: null }, { $set: envelope });
      if (!result.matchedCount) return res.sendStatus(409);
    }
    res.sendStatus(204);
  });
  router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.type === 'entity.parse.failed') return res.sendStatus(400);
    if (error.type === 'entity.too.large') return res.sendStatus(413);
    if (error.status === 415) return res.sendStatus(415);
    logger.error('Secret vault operation failed', { category: 'secret-vault', metadata: { method: req.method } });
    res.status(503).send('Vault temporarily unavailable.');
  });
  return router;
}

module.exports = { createRouter };
