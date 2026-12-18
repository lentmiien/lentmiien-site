'use strict';

const NewsItem = require('../models/news_item');

const pageSize = 20;
const validSlug = value => typeof value === 'string' && value.length <= 100
  && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);

function newsDates(now) {
  const cutoff = new Date(now.getTime() - 14 * 86400000);
  const yesterday = new Date(now);
  yesterday.setUTCHours(0, 0, 0, 0);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  return { cutoff, yesterday };
}

async function listArticles(publishedAt, { cursor, ascending = false, paginate = true } = {}) {
  const filter = { publishedAt };
  if (cursor !== undefined) {
    const anchor = await NewsItem.findOne({ _id: cursor, publishedAt }, 'publishedAt').lean();
    if (!anchor) return null;
    const comparison = ascending ? '$gt' : '$lt';
    filter.$or = [
      { publishedAt: { [comparison]: anchor.publishedAt } },
      { publishedAt: anchor.publishedAt, _id: { [comparison]: anchor._id } }
    ];
  }
  const order = ascending ? 1 : -1;
  const query = NewsItem.find(filter, 'title section thumbnail publishedAt summary')
    .sort({ publishedAt: order, _id: order }).maxTimeMS(5000);
  if (paginate) query.limit(pageSize + 1);
  const articles = await query.lean();
  const hasMore = paginate && articles.length > pageSize;
  if (hasMore) articles.pop();
  return { articles, nextCursor: hasMore && articles.at(-1)._id };
}

module.exports = { validSlug, newsDates, listArticles };
