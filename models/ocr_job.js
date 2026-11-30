const { randomUUID } = require('crypto');
const mongoose = require('mongoose');

const { Schema } = mongoose;

const OverlayBoxSchema = new Schema({
  text: { type: String, trim: true, default: '' },
  startX: { type: Number, required: true },
  startY: { type: Number, required: true },
  endX: { type: Number, required: true },
  endY: { type: Number, required: true },
  leftPercent: { type: Number, required: true },
  topPercent: { type: Number, required: true },
  widthPercent: { type: Number, required: true },
  heightPercent: { type: Number, required: true },
  id: { type: String, required: true },
}, { _id: false });

const FileResultSchema = new Schema({
  rawText: { type: String, default: '' },
  rawResponse: { type: Schema.Types.Mixed, default: null },
  layoutText: { type: String, default: '' },
  layoutDirection: { type: String, default: 'horizontal' },
  overlayBoxes: { type: [OverlayBoxSchema], default: [] },
  imagePath: { type: String, default: null },
  originalOverlayBoxes: { type: [OverlayBoxSchema], default: [] },
  originalLayoutText: { type: String, default: '' },
  originalLayoutDirection: { type: String, default: null },
  model: { type: String, default: null },
  promptUsed: { type: String, default: null },
  segmentsCount: { type: Number, default: 0 },
  receivedAt: { type: Date, default: null },
}, { _id: false, minimize: false });

const FileSchema = new Schema({
  id: { type: String, required: true },
  originalname: { type: String, default: null },
  mimetype: { type: String, default: null },
  size: { type: Number, default: 0 },
  status: {
    type: String,
    enum: ['queued', 'processing', 'completed', 'failed'],
    default: 'queued',
  },
  error: { type: String, default: null },
  previewPath: { type: String, default: null },
  createdAt: { type: Date, default: Date.now },
  startedAt: { type: Date, default: null },
  completedAt: { type: Date, default: null },
  updatedAt: { type: Date, default: Date.now },
  embeddingStatus: {
    type: String,
    enum: ['pending', 'processing', 'completed', 'failed', 'not_applicable'],
    default: 'pending',
  },
  embeddingAttempts: { type: Number, default: 0 },
  embeddingRetryable: { type: Boolean, default: true },
  embeddingError: { type: String, default: null },
  embeddingUpdatedAt: { type: Date, default: null },
  embeddingNextAttemptAt: { type: Date, default: null },
  result: { type: FileResultSchema, default: null },
}, { _id: false });

const OcrJobSchema = new Schema({
  _id: { type: String, default: () => randomUUID() },
  model: { type: String, default: 'hunyuanocr' },
  fromPdf: { type: Boolean, default: false },
  options: { type: Schema.Types.Mixed, default: null },
  prompt: { type: String, default: '' },
  maxNewTokens: { type: Number, default: null },
  status: {
    type: String,
    enum: ['queued', 'processing', 'completed', 'failed'],
    default: 'queued',
  },
  error: { type: String, default: null },
  owner: {
    id: { type: String, default: null },
    name: { type: String, default: null },
  },
  files: { type: [FileSchema], default: [] },
  startedAt: { type: Date, default: null },
  completedAt: { type: Date, default: null },
}, {
  timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  versionKey: false,
  minimize: false,
});

OcrJobSchema.index({ createdAt: -1 });

module.exports = mongoose.model('ocr_job', OcrJobSchema);
