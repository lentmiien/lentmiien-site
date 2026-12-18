'use strict';

const MANAGE = 'news.article.manage';
const DELETE = 'news.article.delete';
const BUNDLES = { admin: [MANAGE, DELETE], family: [], user: [] };

module.exports = { MANAGE, DELETE, BUNDLES };
