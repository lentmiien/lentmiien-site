const mongoose = require('mongoose');

// A unique, immutable account ID also bounds each owner to one notebook.
const schema = new mongoose.Schema({
  _id: { type: mongoose.Schema.Types.ObjectId, required: true },
  attachmentDirectory: { type: String, select: false },
  version: { type: Number, required: true, enum: [1] },
  revision: { type: Number, required: true, min: 1 },
  capsule: { type: String, required: true },
  iv: { type: String, required: true },
  ciphertext: { type: String, required: true },
}, { collection: 'secretvaults', versionKey: false, strict: 'throw' });

module.exports = mongoose.model('SecretVault', schema);
