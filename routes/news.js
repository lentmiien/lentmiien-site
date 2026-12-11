'use strict';

const express = require('express');
const NewsItem = require('../models/news_item');
const router = express.Router();
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const validSlug = value => typeof value === 'string' && value.length <= 100 && slugPattern.test(value);
const pageSize = 20;

router.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});

router.get('/', async (req, res) => {
  const publishedAt = { $lte: new Date() };
  const filter = { publishedAt };
  if (req.query.before !== undefined) {
    if (!validSlug(req.query.before)) return res.sendStatus(400);
    const cursor = await NewsItem.findOne({ _id: req.query.before, publishedAt }, 'publishedAt').lean();
    if (!cursor) return res.sendStatus(404);
    filter.$or = [{ publishedAt: { $lt: cursor.publishedAt } },
      { publishedAt: cursor.publishedAt, _id: { $lt: cursor._id } }];
  }
  const rows = await NewsItem.find(filter, 'title section thumbnail publishedAt summary')
    .sort({ publishedAt: -1, _id: -1 }).limit(pageSize + 1).lean();
  res.render('news/index', { pageTitle: 'News', articles: rows.slice(0, pageSize),
    older: rows.length > pageSize && rows[pageSize - 1]._id });
});

router.get('/:slug', async (req, res) => {
  if (!validSlug(req.params.slug)) return res.sendStatus(404);
  const article = await NewsItem.findOne({ _id: req.params.slug, publishedAt: { $lte: new Date() } }).lean();
  if (!article) return res.sendStatus(404);
  res.render('news/article', { pageTitle: article.title, article });
});

module.exports = router;
