'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const NewsSeed = require('../models/news_seed');
const NewsItem = require('../models/news_item');

const mediaRoot = path.resolve(__dirname, '../public/news-media');

async function validateArticle({ slug, ...fields }) {
  const article = new NewsItem({ ...fields, _id: slug });
  await article.validate();
  const media = [article.image, article.thumbnail, article.audio].filter(Boolean);
  if (media.length) {
    const root = await fs.realpath(mediaRoot);
    await Promise.all([...new Set(media)].map(async file => {
      const target = path.join(mediaRoot, file);
      if (!(await fs.lstat(target)).isFile() || path.dirname(await fs.realpath(target)) !== root) {
        throw Object.assign(new Error('Invalid news media file'), { code: 'INVALID_NEWS_MEDIA' });
      }
    }));
  }
  return article;
}

async function publishArticle(record) {
  const article = await validateArticle(record);
  const slug = article._id;
  // The slug is the Mongo primary key. Replaying the release preserves editorial changes.
  return NewsItem.updateOne({ _id: slug }, { $setOnInsert: article.toObject() }, { upsert: true });
}

async function seedArticle(record) {
  const filter = { _id: record.slug };
  if (await NewsSeed.exists(filter)) return;
  await publishArticle(record);
  await NewsSeed.updateOne(filter, { $setOnInsert: { installedAt: new Date() } }, { upsert: true });
}

module.exports = { mediaRoot, validateArticle, publishArticle, seedArticle };
