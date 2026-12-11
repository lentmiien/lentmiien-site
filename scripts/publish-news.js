'use strict';
require('dotenv').config({ quiet: true });
const fs = require('node:fs/promises');
const mongoose = require('mongoose');
const { publishArticle } = require('../services/newsPublishing');
const logger = require('../utils/logger');

async function main() {
  if (process.argv.length !== 3) throw new Error('Usage: node scripts/publish-news.js <article.json>');
  const article = JSON.parse(await fs.readFile(process.argv[2], 'utf8'));
  try {
    await mongoose.connect(process.env.MONGOOSE_URL, { serverSelectionTimeoutMS: 5000 });
    await publishArticle(article);
    process.stdout.write('News item available at /news/' + article.slug + '\n');
  } finally {
    await mongoose.disconnect();
  }
}
main().catch(error => {
  logger.error('News import failed. Check the database, article fields and media files.', {
    category: 'news', metadata: { errorName: error.name }
  });
  process.exitCode = 1;
});
