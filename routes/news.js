'use strict';

const express = require('express');
const NewsItem = require('../models/news_item');
const { validSlug, newsDates, listArticles } = require('../services/newsListing');
const logger = require('../utils/logger');
const router = express.Router();

router.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});

router.get('/', async (req, res) => {
  // Old pagination links may point to articles that have since moved to the archive.
  if (req.query.before !== undefined) {
    if (!validSlug(req.query.before)) return res.sendStatus(400);
    return res.redirect('/news/archive');
  }
  const now = new Date();
  const { cutoff, yesterday } = newsDates(now);
  const { articles } = await listArticles({ $gte: cutoff, $lte: now }, { paginate: false });
  res.render('news/index', { pageTitle: 'News', articles, yesterday });
});

router.get('/archive', async (req, res) => {
  const { month, before } = req.query;
  if (month !== undefined && (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month))) {
    return res.sendStatus(400);
  }
  if (before !== undefined && !validSlug(before)) return res.sendStatus(400);
  const { cutoff } = newsDates(new Date());
  const months = await NewsItem.aggregate([
    { $match: { publishedAt: { $lt: cutoff } } },
    { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$publishedAt', timezone: 'UTC' } }, count: { $sum: 1 } } },
    { $sort: { _id: -1 } }
  ]).option({ maxTimeMS: 5000 });
  const selected = month ?? months[0]?._id;
  if (selected && !months.some(entry => entry._id === selected)) return res.sendStatus(404);
  let page = { articles: [] };
  if (selected) {
    const start = new Date(selected + '-01T00:00:00Z');
    const end = new Date(start);
    end.setUTCMonth(end.getUTCMonth() + 1);
    page = await listArticles({ $gte: start, $lt: end < cutoff ? end : cutoff }, { cursor: before });
    if (!page) return res.sendStatus(404);
  }
  res.render('news/index', { pageTitle: 'News archive', months, selected, ...page });
});

router.get('/:slug', async (req, res) => {
  if (!validSlug(req.params.slug)) return res.sendStatus(404);
  const now = new Date();
  const article = await NewsItem.findOne({ _id: req.params.slug, publishedAt: { $lte: now } }).lean();
  if (!article) return res.sendStatus(404);
  const { yesterday, cutoff } = newsDates(now);
  const backMonth = article.publishedAt < cutoff && article.publishedAt.toISOString().slice(0, 7);
  res.render('news/article', { pageTitle: article.title, article, yesterday, backMonth });
});

router.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  logger.error('Failed to load public news', { category: 'news', metadata: { errorName: error.name } });
  res.sendStatus(503);
});

module.exports = router;
