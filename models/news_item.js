'use strict';

const mongoose = require('mongoose');

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const imagePattern = /^[a-z0-9][a-z0-9_-]*\.(?:webp|png|jpe?g)$/;
const schema = new mongoose.Schema({
  _id: { type: String, match: slugPattern, maxlength: 100, required: true },
  title: { type: String, required: true, maxlength: 180 },
  section: { type: String, required: true, maxlength: 60 },
  publishedAt: { type: Date, required: true },
  summary: { type: String, required: true, maxlength: 600 },
  paragraphs: {
    type: [{ type: String, required: true, maxlength: 5000 }],
    validate: p => p.length > 0 && p.length <= 100
  },
  image: { type: String, required: true, match: imagePattern },
  thumbnail: { type: String, required: true, match: imagePattern },
  imageAlt: { type: String, required: true, maxlength: 400 },
  narrationCredit: { type: String, maxlength: 200 },
  audio: { type: String, match: /^[a-z0-9][a-z0-9_-]*\.mp3$/ }
}, { collection: 'news_items', strict: 'throw', versionKey: false });
schema.index({ publishedAt: -1, _id: -1 });

module.exports = mongoose.model('NewsItem', schema);
