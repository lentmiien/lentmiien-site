'use strict';

const express = require('express');
const NewsItem = require('../models/news_item');
const { createRequireCapabilities } = require('../middleware/requireCapabilities');
const { createSessionCsrf } = require('../middleware/sessionCsrf');
const { hasCapabilities } = require('../utils/authorization');
const { MANAGE, DELETE, BUNDLES } = require('../utils/newsPolicy');
const { validSlug, listArticles } = require('../services/newsListing');
const { publishArticle, validateArticle } = require('../services/newsPublishing');
const { CHAT_TOOL_CAPABILITIES, CHAT_TOOL_ROLE_CAPABILITY_BUNDLES } = require('../utils/chatToolAuthorizationPolicy');
const logger = require('../utils/logger');

const router = express.Router();
const csrf = createSessionCsrf();
const policy = { roleModel: require('../models/role'), roleCapabilityBundles: BUNDLES };
const publishPolicy = { roleModel: policy.roleModel, roleCapabilityBundles: CHAT_TOOL_ROLE_CAPABILITY_BUNDLES };
const publishCapabilities = [CHAT_TOOL_CAPABILITIES.newsPublish];
const requirePublish = createRequireCapabilities({ ...publishPolicy, capabilities: publishCapabilities });
const requireCapability = capability => createRequireCapabilities({ ...policy, capabilities: [capability] });

router.use((req, res, next) => {
  res.set({ 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' });
  res.locals.gtag = false;
  if (!req.isAuthenticated?.() || !req.user?._id) return res.sendStatus(401);
  next();
});
router.use(requireCapability(MANAGE), csrf.issueToken);
router.param('slug', (req, res, next, slug) => validSlug(slug) ? next() : res.sendStatus(404));

router.get('/', async (req, res) => {
  const { status = 'scheduled', cursor } = req.query;
  if (!['scheduled', 'published'].includes(status) || (cursor !== undefined && !validSlug(cursor))) {
    return res.sendStatus(400);
  }
  const scheduled = status === 'scheduled';
  const now = new Date();
  const page = await listArticles(scheduled ? { $gt: now } : { $lte: now }, { cursor, ascending: scheduled });
  if (!page) return res.sendStatus(404);
  const canPublish = await hasCapabilities(req.user, publishCapabilities, publishPolicy);
  res.render('news/admin', { pageTitle: 'Manage news', status, scheduled, canPublish, ...page });
});

function createForm(res, article, problem) {
  return res.render('news/edit', { pageTitle: 'New article', creating: true, article, problem });
}

router.get('/new', requirePublish, (_req, res) => createForm(res, { section: 'News' }));

router.get('/:slug/edit', async (req, res) => {
  const article = await NewsItem.findById(req.params.slug).lean();
  if (!article) return res.sendStatus(404);
  const canDelete = await hasCapabilities(req.user, [DELETE], policy);
  res.render('news/edit', { pageTitle: 'Edit news', article, scheduled: article.publishedAt > new Date(), canDelete });
});

function validForm(body, keys) {
  return body && Object.keys(body).every(key => keys.includes(key) && typeof body[key] === 'string');
}

function parseUtc(value) {
  const match = /^(\d{4}-\d\d-\d\dT\d\d:\d\d)(?::(\d\d)(?:\.(\d{1,3}))?)?$/.exec(value);
  if (!match) return null;
  const iso = match[1] + ':' + (match[2] || '00') + '.' + (match[3] || '').padEnd(3, '0') + 'Z';
  const time = new Date(iso);
  return Number.isFinite(time.getTime()) && time.toISOString() === iso ? time : null;
}

const textFields = ['title', 'section', 'summary'];
const mediaKeys = ['image', 'thumbnail', 'imageAlt', 'audio', 'narrationCredit'];
const editKeys = [...textFields, ...mediaKeys, '_csrf', 'paragraphs', 'publishedAt'];

function parseArticle(body) {
  if (!textFields.every(key => body[key]?.trim()) || !body.paragraphs?.trim() || body.paragraphs.length > 501000) {
    return { problem: 'Complete the title, section, summary and article text.' };
  }
  const fields = Object.fromEntries(textFields.map(key => [key, body[key].trim()]));
  fields.paragraphs = body.paragraphs.replace(/\r\n?/g, '\n').trim().split(/\n[ \t]*\n+/).map(p => p.trim()).filter(Boolean);
  if (fields.paragraphs.length > 100) return { problem: 'Use up to 100 paragraphs.' };
  for (const key of mediaKeys) {
    if (body[key]?.trim()) fields[key] = body[key].trim();
  }
  if (fields.image) {
    if (!fields.imageAlt) return { problem: 'Add a description for the cover.' };
    fields.thumbnail ||= fields.image;
  } else if (fields.thumbnail || fields.imageAlt) {
    return { problem: 'Enter the cover filename or clear the thumbnail and description.' };
  }
  if (fields.narrationCredit && !fields.audio) return { problem: 'Enter the recording filename or clear its credit.' };
  return { fields };
}

async function saveArticle(req, res) {
  const { body } = req;
  const creating = req.params.slug === undefined;
  if (!validForm(body, creating ? [...editKeys, 'slug'] : editKeys)) return res.sendStatus(400);
  const slug = creating ? body.slug : req.params.slug;
  const rescheduling = !creating && body.publishedAt !== undefined;
  function reject(message, status = 400) {
    res.status(status);
    if (creating) return createForm(res, body, message);
    if (status === 409) return res.send(message);
    return res.render('news/edit', {
      pageTitle: 'Edit news', article: { ...body, _id: slug }, scheduled: rescheduling, problem: message
    });
  }
  if (!validSlug(slug) || slug === 'archive') return reject('Choose a valid URL other than archive.');
  const { fields, problem } = parseArticle(body);
  if (problem) return reject(problem);
  const now = new Date();
  const publishedAt = (body.publishedAt || rescheduling) ? parseUtc(body.publishedAt) : now;
  if (!publishedAt) return reject('Enter a valid UTC publication time.');
  const duplicate = () => reject('That URL is already in use. Choose a different one.', 409);
  try {
    if (creating) {
      const result = await publishArticle({ ...fields, slug, publishedAt });
      if (result.upsertedCount !== 1) return duplicate();
      return res.redirect(303, '/admin/news/' + slug + '/edit');
    }

    // Validate the entire form, including cross-field artwork rules, before the atomic update.
    await validateArticle({ ...fields, slug, publishedAt });
    const unset = Object.fromEntries(mediaKeys.filter(key => !fields[key]).map(key => [key, 1]));
    if (rescheduling) fields.publishedAt = publishedAt;
    // A scheduled article may have gone live while the editor was open.
    const currentTime = new Date();
    const filter = { _id: slug, publishedAt: rescheduling ? { $gt: currentTime } : { $lte: currentTime } };
    const result = await NewsItem.updateOne(filter, { $set: fields, $unset: unset });
    if (!result.matchedCount) return reject('Publication status changed or article removed. Reload before editing.', 409);
    return res.redirect(303, '/admin/news?status=' + (publishedAt > currentTime ? 'scheduled' : 'published'));
  } catch (error) {
    if (creating && error.code === 11000) return duplicate();
    if (['ENOENT', 'INVALID_NEWS_MEDIA'].includes(error.code)) return reject('Check that the media files exist in /news-media/.');
    if (error.name === 'ValidationError') return reject('Check field lengths, paragraph count and media filenames.');
    throw error;
  }
}

router.post('/', requirePublish, csrf.requireToken, saveArticle);
router.post('/:slug', csrf.requireToken, saveArticle);

router.post('/:slug/delete', requireCapability(DELETE), csrf.requireToken, async (req, res) => {
  if (!validForm(req.body, ['_csrf', 'confirm']) || req.body.confirm !== 'delete') return res.sendStatus(400);
  const removed = await NewsItem.findOneAndDelete({ _id: req.params.slug }).lean();
  if (!removed) return res.sendStatus(404);
  res.redirect(303, '/admin/news?status=' + (removed.publishedAt > new Date() ? 'scheduled' : 'published'));
});

router.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  logger.error('News administration operation failed', {
    category: 'news', metadata: { method: req.method, errorName: error.name }
  });
  res.sendStatus(503);
});

module.exports = router;
