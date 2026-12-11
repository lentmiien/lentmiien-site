'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const NewsItem = require('../models/news_item');

async function publishArticle({ slug, ...fields }) {
  const article = new NewsItem({ ...fields, _id: slug });
  await article.validate();
  const media = [article.image, article.thumbnail, article.audio].filter(Boolean);
  await Promise.all(media.map(file => fs.access(path.join(__dirname, '../public/news-media', file))));
  // The slug is the Mongo primary key. Replaying the release preserves editorial changes.
  await NewsItem.updateOne({ _id: slug }, { $setOnInsert: article.toObject() }, { upsert: true });
}

module.exports = { publishArticle };
