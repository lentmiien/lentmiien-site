'use strict';

const mongoose = require('mongoose');

// Keep installation history independent of deletable article content.
const schema = new mongoose.Schema({
  _id: String,
  installedAt: { type: Date, required: true }
}, { collection: 'news_seeds', versionKey: false });

module.exports = mongoose.model('NewsSeed', schema);
