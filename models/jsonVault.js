const mongoose = require('mongoose');
const { Schema } = mongoose;
function catalog(name, fields) {
  return mongoose.model(name, new Schema({
    _id: String, slot: { type: Number, unique: true, required: true }, ...fields,
  }, { versionKey: false }));
}
const Field = catalog('JsonVaultField', { encrypted: Boolean, kind: String });
const Preset = catalog('JsonVaultPreset', { fields: [String] });
const recordSchema = new Schema({
  _id: String, author: Schema.Types.ObjectId, slot: { type: Number, required: true }, fields: [String], visible: Schema.Types.Mixed,
  sealed: Schema.Types.Mixed, files: [{ _id: false, field: String, id: String }], directory: String,
}, { versionKey: false, minimize: false, timestamps: true });
recordSchema.index({ author: 1, slot: 1 }, { unique: true });
recordSchema.index({ 'visible.$**': 1 });
const Record = mongoose.model('JsonVaultRecord', recordSchema);
module.exports = { Field, Preset, Record };
