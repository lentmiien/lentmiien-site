const express = require('express');
const multer = require('multer');
const { randomUUID } = require('crypto');
const { rateLimit } = require('express-rate-limit');
const Role = require('../models/role');
const logger = require('../utils/logger');
const { hasCapabilities } = require('../utils/authorization');
const { createRequireCapabilities } = require('../middleware/requireCapabilities');
const { createSessionCsrf, PRIVATE_NO_STORE } = require('../middleware/sessionCsrf');
const { READ, INTAKE, REVIEW, RESUME, MANAGE_TAGS, BUNDLES, MAX_BATCH, MAX_FILE, MAX_PAGES, PAGE_SIZE, validId, VaultError } = require('../services/documentVault/policy');
const repo = require('../services/documentVault/repository');
const queue = require('../services/documentVault/worker');
const workflow = require('../services/documentVault/workflow');
const { reviewFields, physicalLocation, archiveFilters } = require('../services/documentVault/content');

const { readSelectedPages, PdfSelectionError } = require('../services/pdfHandoff');
const recommendations = require('../public/js/document-vault-recommendations');
const suggestVaultStorage = require('../public/js/document-vault-storage');
const specialTags = require('../services/documentVault/specialTags');
const duplicates = require('../services/documentVault/duplicates');

const base = '/document-vault';
const mutationForm = express.urlencoded({ extended: false, limit: '420kb', parameterLimit: 36 });
const smallForm = express.urlencoded({ extended: false, limit: '2kb', parameterLimit: 4 });
const uploadForm = multer({ storage: multer.memoryStorage(), defParamCharset: 'utf8', limits: {
  files: MAX_PAGES, fileSize: MAX_FILE + 1, fields: 102, fieldSize: 100, fieldNameSize: 40, parts: MAX_PAGES + 103,
} }).array('scans', MAX_PAGES);

function allowFields(body, keys) {
  if (!body || Object.keys(body).some(key => !keys.includes(key) && key !== '_csrf')) throw new VaultError(422, 'Invalid form fields.');
}
function integer(value) {
  if (typeof value !== 'string' || !/^\d{1,9}$/.test(value)) throw new VaultError(422, 'Invalid form version or page number.');
  return Number(value);
}
function stateLabel(row) {
  if (row.state === 'group') return row.summaryState === 'failed' ? 'Group description failed' : 'Awaiting group description';
  if (row.state === 'failed') return row.failedStage === 'ocr' ? 'OCR failed' : 'Classification failed';
  if (row.state === 'ocr') return 'Awaiting OCR';
  if (row.state === 'chat') return 'Awaiting classification';
  if (row.summaryState === 'failed') return 'Group description failed';
  if (row.state === 'stored') return 'Filed';
  if (row.state === 'review') return 'Ready for review';
  return 'Awaiting group description';
}
const noticeText = {
  uploaded: 'Upload received. Your pages are in the queue.',
  queued: 'Added to the work queue.',
  filed: 'Review saved.',
  resumed: 'Processing resumed.',
  location: 'Storage location updated.',
};

function createRouter({ repository = repo, queueService = queue, roleModel = Role } = {}) {
  const router = express.Router();
  const csrf = createSessionCsrf();
  const auth = { roleModel, roleCapabilityBundles: BUNDLES };
  const requireCap = cap => createRequireCapabilities({ capabilities: [cap], ...auth });
  const admitting = new Set();
  const throttle = limit => rateLimit({ windowMs: 60000, limit, keyGenerator: req => String(req.user._id), standardHeaders: 'draft-8', legacyHeaders: false });
  router.use((req, res, next) => {
    res.set({ 'Cache-Control': PRIVATE_NO_STORE, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow' });
    res.locals.gtag = false;
    if (!req.isAuthenticated?.() || !validId(String(req.user?._id))) return res.status(401).send('Sign in to open the Document vault.');
    next();
  });
  router.use(requireCap(READ), csrf.issueToken);
  router.use(async (req, res, next) => {
    const [intake, review, resume, manageTags] = await Promise.all([INTAKE, REVIEW, RESUME, MANAGE_TAGS].map(cap => hasCapabilities(req.user, [cap], auth)));
    Object.assign(res.locals, { base, intake, review, resume, manageTags, stateLabel, notice: Object.hasOwn(noticeText, req.query.notice) ? noticeText[req.query.notice] : null });
    next();
  });
  function listing(section) {
    return async (req, res) => {
      const q = req.query.q ?? '';
      const offset = integer(req.query.offset ?? '0');
      if (offset > 100000 || typeof q !== 'string' || q.length > 160) throw new VaultError(422, 'Use a shorter search or a valid page number.');
      const filters = section === 'archive' ? archiveFilters(req.query) : {};
      const [data, status] = await Promise.all([
        repository.list(section, req.user._id, { q: q.trim(), offset, filters }),
        section === 'queue' ? queueService.state() : null,
      ]);
      return res.render('document_vault/list', { section, q, filters, offset, pageSize: PAGE_SIZE, ...data,
        pauseReason: status?.pauseReason, queueVersion: status?.version, activeGroup: String(status?.active?.groupId || ''),
        activePage: String(status?.active?.pageId || ''), activeKind: status?.active?.kind,
      });
    };
  }
  router.get('/', listing('archive'));
  router.get('/queue', requireCap(REVIEW), listing('queue'));
  router.get('/review', requireCap(REVIEW), listing('review'));
  router.get('/review/next', requireCap(REVIEW), async (req, res) => {
    const { rows } = await repository.list('review', req.user._id);
    res.redirect(rows[0] ? base + '/pages/' + rows[0]._id : base + '/review' + (req.query.notice === 'filed' ? '?notice=filed' : ''));
  });
  router.get('/upload', requireCap(INTAKE), async (req, res) => res.render('document_vault/upload', {
    section: 'upload', uploadKey: randomUUID(), accounts: await repository.directory(), userId: String(req.user._id),
  }));
  const pdfForm = express.urlencoded({ extended: false, limit: '8kb', parameterLimit: 120 });
  router.post(['/upload', '/upload/from-pdf'], requireCap(INTAKE), pdfForm, csrf.requireToken, throttle(12), async (req, res) => {
    const fromPdf = req.path.toLowerCase().replace(/\/$/, '') === '/upload/from-pdf';
    if (!fromPdf) {
      if (!req.is('multipart/form-data')) throw new VaultError(415, 'Choose a PDF or image scans to upload.');
      const size = Number(req.get('content-length'));
      if (!Number.isSafeInteger(size) || size < 1) throw new VaultError(411, 'Send the batch with its content length.');
      if (size > MAX_BATCH + 64 * 1024) throw new VaultError(413, 'The batch exceeds 32 MiB.');
    }
    const actor = String(req.user._id);
    if (admitting.has(actor) || admitting.size >= 2) throw new VaultError(429, 'Another upload is being received. Try again shortly.');
    admitting.add(actor);
    try {
      if (fromPdf) {
        allowFields(req.body, ['ownerId', 'viewerIds', 'uploadKey', 'pages', 'jobId']);
        req.files = await readSelectedPages(req.body, req.user.name, { maxPages: MAX_PAGES, maxFile: MAX_FILE, maxBatch: MAX_BATCH });
      } else {
        await new Promise((resolve, reject) => uploadForm(req, res, error => error ? reject(error) : resolve()));
        allowFields(req.body, ['ownerId', 'viewerIds', 'uploadKey']);
      }
      const viewers = req.body.viewerIds || [];
      await repository.upload(actor, req.body.ownerId, Array.isArray(viewers) ? viewers : [viewers], req.files, req.body.uploadKey);
      res.status(201).json({ location: base + (res.locals.review ? '/queue' : '/') + '?notice=uploaded',
        ...(fromPdf ? { nextUploadKey: randomUUID() } : {}),
      });
    } finally {
      admitting.delete(actor);
    }
  });
  router.use('/special-tags', requireCap(MANAGE_TAGS), throttle(60));
  router.get('/special-tags', async (_req, res) => {
    const catalog = await specialTags.catalog();
    res.render('document_vault/special_tags', { section: 'special-tags', ...catalog, today: specialTags.today(),
      preset: specialTags.invoicePreset, fieldLabels: specialTags.requiredFieldLabels });
  });
  const tagForm = express.urlencoded({ extended: false, limit: '16kb', parameterLimit: 12 });
  router.post(['/special-tags', '/special-tags/:id'], tagForm, csrf.requireToken, async (req, res) => {
    const id = req.params.id;
    if (id && !validId(id)) throw new VaultError(404, 'Special tag period not found.');
    allowFields(req.body, ['revision', 'end', 'keywords', 'requiredFields', 'yearLabel', 'folderId', 'groupLabel', ...(id ? [] : ['label', 'start'])]);
    const { yearLabel, folderId, groupLabel } = req.body;
    if (req.body.keywords !== undefined && (typeof req.body.keywords !== 'string' || req.body.keywords.length > 1100)) {
      throw new VaultError(422, 'Enter up to 16 keywords, one per line and at most 60 characters each.');
    }
    const keywords = req.body.keywords?.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    await specialTags.saveEntry(id, { ...req.body, keywords, storage: { yearLabel, folderId, groupLabel } }, integer(req.body.revision));
    res.redirect(303, base + '/special-tags');
  });
  router.get('/pages/:id', async (req, res) => {
    const detail = await repository.detail(req.params.id, req.user._id, res.locals.review);
    let periods;
    let catalogRevision;
    if (res.locals.review && detail.manage && !detail.locked && detail.page.state === 'review') {
      const catalog = await specialTags.catalog();
      catalogRevision = catalog.revision;
      periods = specialTags.reviewPeriods(catalog.entries, detail.uploaded, detail.previousTags);
      const ocr = recommendations.normalize(detail.page.ocrText);
      const transcript = recommendations.normalize(detail.page.englishText);
      for (const entry of periods.active) {
        entry.ocrMatch = recommendations.match(entry.keywords, ocr);
        entry.transcriptMatch = recommendations.match(entry.keywords, transcript);
      }
    }
    res.render('document_vault/page', { ...detail, periods, catalogRevision, suggestVaultStorage, tagKey: specialTags.tagKey, recommendationMessage: recommendations.message, section: detail.filed ? 'archive' : detail.page.state === 'review' ? 'review' : 'queue' });
  });
  router.get('/pages/:id/original-pdf', async (req, res) => {
    const pdf = await repository.originalPdf(req.params.id, req.user._id);
    res.attachment(pdf.filename).type('application/pdf').send(pdf.bytes);
  });
  router.get(['/pages/:id/image', '/pages/:id/preview'], async (req, res) => {
    const scan = await repository.image(req.params.id, req.user._id, req.path.endsWith('/preview'));
    res.set({ 'Content-Type': scan.mime, 'Content-Disposition': 'inline; filename="scan.' + scan.mime.split('/')[1] + '"', 'Content-Security-Policy': "default-src 'none'; sandbox" });
    res.send(scan.bytes);
  });

  const pageThrottle = throttle(60);
  // A filed page's readers may correct its storage labels. Other page edits require review and management access.
  router.post('/pages/:id/location', pageThrottle, mutationForm, csrf.requireToken, async (req, res) => {
    allowFields(req.body, ['revision', 'yearLabel', 'folderId', 'groupLabel']);
    const physical = physicalLocation({ ...req.body, decision: 'keep' });
    const { id } = req.params;
    const revision = integer(req.body.revision);
    await repository.mutate(repository.pageScope(id, req.user._id), group => {
      workflow.editLocation(group, group.pages.id(id), revision, physical);
    });
    res.redirect(303, base + '/pages/' + req.params.id + '?notice=location');
  });

  router.use('/duplicates', requireCap(REVIEW), pageThrottle);
  router.get('/duplicates', async (req, res) => {
    const offset = integer(req.query.offset ?? '0');
    if (offset > 100000) throw new VaultError(422, 'Invalid page number.');
    const data = await duplicates.listing(req.user._id, offset);
    res.render('document_vault/duplicates', { section: 'duplicates', ...data, offset, pageSize: PAGE_SIZE, threshold: duplicates.THRESHOLD });
  });
  router.get('/duplicates/:id', async (req, res) => {
    const { group, page, match } = await duplicates.comparison(req.params.id, req.user._id);
    res.render('document_vault/comparison', { section: 'duplicates', page, match, locked: workflow.filingLocked(group, page) });
  });
  router.post('/duplicates/:id', smallForm, csrf.requireToken, async (req, res) => {
    allowFields(req.body, ['revision', 'match', 'outcome']);
    await duplicates.decide(req.params.id, req.user._id, req.body);
    res.redirect(303, base + '/duplicates');
  });

  router.use('/pages/:id', requireCap(REVIEW), pageThrottle);
  async function changePage(req, change) {
    const { id } = req.params;
    const actor = req.user._id;
    return repository.mutate(repository.pageScope(id, actor, true), group => change(group, group.pages.id(id), actor));
  }
  router.post('/pages/:id/review', mutationForm, csrf.requireToken, async (req, res) => {
    allowFields(req.body, ['revision', 'title', 'englishText', 'tags', 'specialTags', 'catalogRevision', 'description', 'documentDate', 'totalAmount', 'currency', 'decision', 'yearLabel', 'folderId', 'groupLabel', 'groupDescription', 'groupRevision']);
    const catalog = await specialTags.catalog();
    if (String(catalog.revision) !== req.body.catalogRevision) throw new VaultError(409, 'Special tags have changed. Reload this page.');
    const summaryEdit = req.body.groupDescription
      ? { text: req.body.groupDescription, revision: integer(req.body.groupRevision) } : null;
    const saved = await changePage(req, (group, page, actor) => {
      const periods = specialTags.reviewPeriods(catalog.entries, group.createdAt || group._id.getTimestamp(), page.beforeRedo?.tags);
      workflow.reviewPage(group, page, actor, integer(req.body.revision), reviewFields(req.body, periods), summaryEdit);
    });
    try { await duplicates.check(saved, saved.pages.id(req.params.id)); }
    catch (error) {
      logger.warning('Document vault review saved; duplicate check deferred to worker recovery', {
        category: 'document_vault', metadata: { errorName: error.name },
      });
    }
    res.redirect(303, base + '/review/next?notice=filed');
  });
  router.post('/pages/:id/redo', smallForm, csrf.requireToken, async (req, res) => {
    allowFields(req.body, ['revision', 'mode']);
    await changePage(req, (group, page, actor) => workflow.redoPage(group, page, actor, integer(req.body.revision), req.body.mode));
    res.redirect(303, base + '/queue?notice=queued');
  });
  router.post('/pages/:id/redo-group', smallForm, csrf.requireToken, async (req, res) => {
    allowFields(req.body, ['revision']);
    await changePage(req, (group, _page, actor) => workflow.redoGroup(group, actor, integer(req.body.revision)));
    res.redirect(303, base + '/queue?notice=queued');
  });
  router.post('/queue/resume', requireCap(RESUME), smallForm, csrf.requireToken, async (req, res) => {
    allowFields(req.body, ['verified', 'version']);
    if (req.body.verified !== 'yes') throw new VaultError(422, 'Verify the OCR and local Chat5 services before resuming.');
    await queueService.resume(integer(req.body.version));
    res.redirect(303, base + '/queue?notice=resumed');
  });
  router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    let status = error instanceof VaultError ? error.status : 503;
    let message = error instanceof VaultError ? error.message : 'Document vault is temporarily unavailable.';
    if (error instanceof PdfSelectionError) {
      status = 422;
      message = error.message;
    }
    if (error instanceof multer.MulterError || error.type === 'entity.too.large' || error.type === 'parameters.too.many') {
      status = 413;
      message = 'Upload one PDF or up to 12 scans, 8 MiB per file and 32 MiB per batch. Check the number and size of form fields.';
    }
    if (status >= 500) logger.error('Document vault request failed; check storage and database availability', {
      category: 'document_vault', metadata: { operation: req.route?.path || 'vault', errorName: error.name },
    });
    if (req.path.startsWith('/upload') && req.method === 'POST') return res.status(status).json({ error: message });
    res.status(status).render('document_vault/error', { section: '', message });
  });
  return router;
}
module.exports = { createRouter };
