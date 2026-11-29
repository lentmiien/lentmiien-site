const mongoose = require('mongoose');
const { randomUUID } = require('node:crypto');
const execFile = require('node:util').promisify(require('node:child_process').execFile);
const { MODEL_CONTRACTS } = require('../../services/gptImageModels');
const model = require('../../models/ai_model_card');

const uri = process.env.GPT_IMAGE_TEST_MONGO_URI;
(uri ? test : test.skip)('repair only the two unambiguous GPT Image cards and rerun the deployment audit', async () => {
  if (!/^mongodb:\/\/127\.0\.0\.1:\d+\/gpt_image_test$/.test(uri)) throw new Error('Disposable Mongo required');
  const fixture = uri + '_' + randomUUID().replaceAll('-', '');
  const db = await mongoose.createConnection(fixture).asPromise();
  const cards = db.collection(model.collection.name);
  const run = file => execFile(process.execPath, ['scripts/' + file + '.js'], {
    env: { ...process.env, MONGOOSE_URL: fixture }, timeout: 10000,
  });
  const repair = () => run('repair-gpt-image-input-modalities');
  const audit = () => run('check-gpt-image-model-cards');
  const sunburst = 'gpt-image-2.5-sunburst', flare = 'gpt-image-2.5-flare';
  try {
    const originals = Object.keys(MODEL_CONTRACTS).map(api_model => ({
      _id: new mongoose.Types.ObjectId(), provider: 'OpenAI', api_model, model_type: 'image',
      in_modalities: [sunburst, flare].includes(api_model) ? ['text'] : ['text', 'image'],
      out_modalities: ['image'], input_1m_token_cost: 17,
    }));
    const other = { ...originals.find(card => card.api_model === flare), _id: new mongoose.Types.ObjectId(), provider: 'Other' };
    await cards.insertMany([...originals, other]);
    await expect(audit()).rejects.toMatchObject({ code: 1 });
    const duplicate = await cards.insertOne({ ...other, provider: 'OpenAI', _id: new mongoose.Types.ObjectId() });
    await expect(repair()).rejects.toMatchObject({ code: 1, stdout: expect.stringContaining('duplicate_cards') });
    expect((await cards.findOne({ _id: duplicate.insertedId })).in_modalities).toEqual(['text']);
    expect((await cards.findOne({ _id: originals.find(card => card.api_model === flare)._id })).in_modalities).toEqual(['text']);
    await cards.deleteOne({ _id: duplicate.insertedId });
    expect(JSON.parse((await repair()).stdout).updated).toEqual([flare]);
    expect(JSON.parse((await repair()).stdout).updated).toEqual([]);
    expect(JSON.parse((await audit()).stdout).ok).toBe(true);
    for (const card of originals) {
      expect(await cards.findOne({ _id: card._id })).toEqual({ ...card, in_modalities: ['text', 'image'] });
    }
    expect(await cards.findOne({ _id: other._id })).toEqual(other);
  } finally {
    try { await db.dropDatabase(); } finally { await db.close(); }
  }
}, 30000);
