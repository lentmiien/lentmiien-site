const express = require('express');
const multer = require('multer');
const path = require('node:path');
const fs = require('node:fs/promises');
const { randomBytes, randomUUID } = require('node:crypto');
const { rateLimit } = require('express-rate-limit');
const models = require('../models/jsonVault');
const Role = require('../models/role');
const policy = require('../utils/jsonVaultPolicy');
const { exact, check, fieldName, names, uuid, validateRecord } = require('../services/jsonVault/validation');
const { createRequireCapabilities } = require('../middleware/requireCapabilities');
const { createSessionCsrf, PRIVATE_NO_STORE } = require('../middleware/sessionCsrf');
const { resolvePolicy, navigationFor, GROUPS } = require('../services/accountSurfacePolicy');
const logger = require('../utils/logger');

async function removeDirectory(dir) {
  try { await fs.rm(dir, { recursive: true, force: true }); }
  catch { logger.warning('Could not remove JSON vault file directory', { category: 'json-vault' }); }
}
function createRouter({ Field = models.Field, Preset = models.Preset, Record = models.Record,
  roleModel = Role, root = policy.root } = {}) {
  const router = express.Router();
  const csrf = createSessionCsrf();
  const cap = c => createRequireCapabilities({ capabilities: [c], roleModel, roleCapabilityBundles: policy.BUNDLES });
  router.use((req, res, next) => {
    const nonce = randomBytes(18).toString('base64');
    Object.assign(res.locals, { nonce, gtag: false });
    res.set({ 'Cache-Control': PRIVATE_NO_STORE, 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex',
      'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}' 'strict-dynamic'; worker-src 'self'; connect-src 'self'; img-src 'self'; style-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` });
    if (!req.isAuthenticated?.() || !/^[a-f0-9]{24}$/i.test(String(req.user?._id))) return res.sendStatus(401);
    next();
  });
  router.use(cap(policy.READ));
  const assets = { index: false, redirect: false, cacheControl: false };
  router.use('/assets/mlkem', express.static(path.dirname(require.resolve('mlkem')), assets));
  router.get('/assets/crypto.mjs', (req, res) => res.sendFile(path.resolve(__dirname, '../services/secretVault/browser/crypto.mjs'), assets));
  router.get('/assets/vault.css', (req, res) => res.sendFile(path.resolve(__dirname, '../services/secretVault/browser/vault.css'), assets));
  router.use('/assets', express.static(path.resolve(__dirname, '../services/jsonVault/browser'), assets));
  router.get('/', csrf.issueToken, async (req, res) => {
    const account = await resolvePolicy(req.user, roleModel);
    res.render('secret_json_vault', { vaultStyles: '/secret-json-vault/assets/vault.css', owner: String(req.user._id), writable: account.capabilities.includes(policy.WRITE),
      loggedIn: true, permissions: account.capabilities, navigationGroups: GROUPS,
      accountNavigation: navigationFor(account, req.user.navbar_settings || req.user.mypage_icon_settings) });
  });
  router.use('/api', rateLimit({ windowMs: 60000, limit: 100, keyGenerator: req => String(req.user._id), legacyHeaders: false }));
  const small = express.json({ limit: '8kb', inflate: false });
  const write = [cap(policy.WRITE), csrf.requireToken];
  router.get('/api/catalog', async (req, res) => {
    const [fields, presets] = await Promise.all([Field.find({}, '-slot').sort('_id').limit(512).lean(),
      Preset.find({}, '-slot').sort('_id').limit(512).lean()]);
    res.json({ fields, presets });
  });
  async function addDefinition(model, data, res) {
    // Catalogs are append-only. The unique slot bounds simultaneous inserts.
    const slot = await model.countDocuments();
    check(slot < 512, 409);
    await model.create({ ...data, slot });
    res.sendStatus(201);
  }
  router.post('/api/fields', ...write, small, async (req, res) => {
    const b = req.body;
    check(exact(b, ['name','encrypted','kind']) && fieldName(b.name) &&
      typeof b.encrypted === 'boolean' && ['json','file'].includes(b.kind));
    await addDefinition(Field, { _id: b.name, encrypted: b.encrypted, kind: b.kind }, res);
  });
  router.post('/api/presets', ...write, small, async (req, res) => {
    const b = req.body;
    check(exact(b, ['name','fields']) && typeof b.name === 'string' && b.name.trim() === b.name &&
      b.name.length > 0 && b.name.length <= 64 && names(b.fields));
    check(await Field.countDocuments({ _id: { $in: b.fields } }) === b.fields.length);
    await addDefinition(Preset, { _id: b.name, fields: b.fields }, res);
  });
  router.post('/api/search', csrf.requireToken, small, async (req, res) => {
    const b = req.body;
    check(exact(b, ['field','value','after']) && (b.after === null || uuid(b.after)));
    const filter = b.after ? { _id: { $gt: b.after } } : {};
    if (b.field !== null) {
      check(fieldName(b.field) && (b.value === null || ['string','number','boolean'].includes(typeof b.value)));
      check(await Field.exists({ _id: b.field, kind: 'json', encrypted: false }));
      filter['visible.' + b.field] = { $eq: b.value, $exists: true };
    }
    const rows = await Record.find(filter, '_id fields createdAt').sort('_id').limit(31).maxTimeMS(3000).lean();
    res.json({ rows: rows.slice(0, 30), after: rows.length > 30 ? rows[29]._id : null });
  });
  router.get('/api/records/:id', async (req, res) => {
    check(uuid(req.params.id));
    const record = await Record.findById(req.params.id, '-directory -files -slot').lean();
    check(record, 404);
    res.json(record);
  });
  const upload = multer({ storage: multer.memoryStorage(),
    limits: { fields: 1, files: 2, parts: 4, fieldSize: 512 * 1024, fileSize: 8 * 1024 * 1024 + 17, fieldNameSize: 48 } }).any();
  const active = new Set();
  router.post('/api/records', ...write, async (req, res) => {
    const owner = String(req.user._id);
    check(req.is('multipart/form-data'), 415);
    const length = Number(req.get('content-length'));
    check(Number.isSafeInteger(length) && length > 0, 411);
    check(length <= 17 * 1024 * 1024, 413);
    check(!active.has(owner) && active.size < 4, 429);
    active.add(owner);
    let dir, committing = false;
    try {
      const occupied = new Set(await Record.find({ author: req.user._id }).distinct('slot'));
      check(occupied.size < 256, 409);
      let slot = 0;
      while (occupied.has(slot)) slot++;
      await new Promise((resolve, reject) => upload(req, res, err => err ? reject(err) : resolve()));
      check(exact(req.body, ['record']));
      let b;
      try { b = JSON.parse(req.body.record); } catch { check(false); }
      check(names(b?.fields));
      const defs = await Field.find({ _id: { $in: b.fields } }).lean();
      validateRecord(b, defs, req.files);
      const files = [];
      let directory;
      if (req.files.length) {
        await fs.mkdir(root, { recursive: true, mode: 0o700 });
        check(await fs.realpath(root) === root, 503);
        directory = randomUUID();
        dir = path.join(root, directory);
        await fs.mkdir(dir, { mode: 0o700 });
        for (const f of req.files) {
          const id = randomUUID();
          await fs.writeFile(path.join(dir, id), f.buffer, { mode: 0o600, flag: 'wx' });
          files.push({ field: f.fieldname, id });
        }
      }
      committing = true;
      await Record.create({ _id: b.id, author: req.user._id, slot, fields: b.fields, visible: b.visible, sealed: b.sealed, files, directory });
      res.status(201).json({ id: b.id });
    } catch (err) {
      if (dir && (!committing || err.code === 11000)) await removeDirectory(dir);
      throw err;
    } finally { active.delete(owner); }
  });
  router.get('/api/records/:id/files/:field', async (req, res) => {
    check(uuid(req.params.id) && fieldName(req.params.field));
    const row = await Record.findById(req.params.id, 'directory files').lean();
    const file = row?.files.find(f => f.field === req.params.field);
    check(file && uuid(row.directory) && uuid(file.id), 404);
    const absolute = path.join(root, row.directory, file.id);
    check(await fs.realpath(absolute) === absolute, 503);
    res.type('application/octet-stream').set('Content-Disposition', 'attachment');
    res.sendFile(absolute, { cacheControl: false });
  });
  router.delete('/api/records/:id', ...write, async (req, res) => {
    check(uuid(req.params.id));
    const row = await Record.findOneAndDelete({ _id: req.params.id, author: req.user._id }).lean();
    check(row, 404);
    if (uuid(row.directory) && await fs.realpath(root) === root) await removeDirectory(path.join(root, row.directory));
    res.sendStatus(204);
  });
  router.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    let status = err.vaultStatus || (err instanceof multer.MulterError ? 413 : err.code === 11000 ? 409 : err.status);
    if (![400,403,404,409,411,413,415,429].includes(status)) {
      logger.error('JSON vault operation failed', { category: 'json-vault', metadata: { method: req.method } });
      status = 503;
    }
    res.sendStatus(status);
  });
  return router;
}
module.exports = { createRouter };
