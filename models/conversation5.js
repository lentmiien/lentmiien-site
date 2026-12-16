const mongoose = require('mongoose');

const Conversation5 = new mongoose.Schema({
  workHubId: { type: mongoose.Schema.Types.ObjectId, index: true, select: false },
  title: { type: String, required: true, max: 255 },
  summary: { type: String },
  category: { type: String, required: true, max: 100, index: true },
  tags: [{ type: String, max: 100 }],

  messages: [{ type: String, required: true, max: 100 }],
  lastCleanupAt: { type: Date, index: true },

  // Optional submission guards used only by the Miien adapter.
  miienBusyUntil: Date,
  miienRequestIds: { type: [String], default: undefined },

  metadata: {
    contextPrompt: { type: String, default: "" },
    model: { type: String, default: "gpt-5.5" },
    maxMessages: { type: Number, default: 999 },
    startMessageId: { type: String, default: null, max: 100 },
    maxAudioMessages: { type: Number, default: 3 },
    tools: [{ type: String, max: 100 }],
    reasoning: { type: String, enum: ["none", "minimal", "low", "medium", "high", "xhigh", "max"], default: "medium" },
    mode: { type: String, enum: ["standard", "pro"], default: "standard" },
    verbosity: { type: String, enum: ["low", "medium", "high"], default: "medium" },
    outputFormat: { type: String, enum: ["text", "json"], default: "text" },
  },

  members: [{ type: String, required: true, max: 100 }],
}, { timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' } });

Conversation5.index({ category: 1, updatedAt: 1 });
Conversation5.index({ lastCleanupAt: 1, updatedAt: 1 });
Conversation5.index({ messages: 1 });
// Legacy shallow copies can share message IDs. Only one may publish them,
// even if two people link the copies concurrently. Empty chats have no IDs.
Conversation5.index({ messages: 1 }, {
  name: 'work_hub_unique_messages',
  unique: true,
  partialFilterExpression: { workHubId: { $type: 'objectId' }, 'messages.0': { $exists: true } },
});

Conversation5.pre('validate', function setInitialCleanupDate() {
  if (this.isNew && !this.lastCleanupAt) {
    const createdAt = this.createdAt instanceof Date ? this.createdAt : new Date();
    if (!this.createdAt) this.createdAt = createdAt;
    this.lastCleanupAt = createdAt;
  }
});

module.exports = mongoose.model('conversation5', Conversation5);
