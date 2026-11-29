// One-time catalog correction. Run on the deployment with node --env-file=.env scripts/repair-gpt-image-input-modalities.js
const mongoose = require('mongoose');
const logger = require('../utils/logger');
const { auditGptImageModelCards } = require('../services/gptImageModelCardAudit');

async function repair() {
  if (process.argv.length > 2 || !process.env.MONGOOSE_URL) throw new Error('Invalid configuration');
  await mongoose.connect(process.env.MONGOOSE_URL, {
    autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 5000,
  });
  const model = require('../models/ai_model_card');
  const updated = [];
  for (const api_model of ['gpt-image-2.5-sunburst', 'gpt-image-2.5-flare']) {
    const identity = { provider: 'OpenAI', api_model };
    const cards = await model.find(identity).select('_id').limit(2).maxTimeMS(5000).lean();
    if (cards.length !== 1) continue;
    const result = await model.updateOne({
      ...identity, _id: cards[0]._id, model_type: 'image', out_modalities: { $type: 'array', $all: ['image'] },
      in_modalities: { $type: 'array', $all: ['text'], $ne: 'image' },
    }, { $addToSet: { in_modalities: 'image' } }, { maxTimeMS: 5000, writeConcern: { w: 'majority' } });
    if (result.modifiedCount) updated.push(api_model);
  }
  const audit = await auditGptImageModelCards({ model });
  process.stdout.write(JSON.stringify({ updated, ...audit }, null, 2) + '\n');
  if (!audit.ok) process.exitCode = 1;
}

if (require.main === module) {
  repair().catch(() => {
    logger.error('GPT Image input modality repair failed; check database access and rerun the model-card audit', {
      category: 'openai_model_deprecation',
    });
    process.exitCode = 1;
  }).finally(() => mongoose.disconnect());
}
