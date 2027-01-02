const AiModelCard = require('../models/ai_model_card');
const { assertOpenAIModelActive } = require('../utils/openaiModelDeprecation');
const { toDateOnlyString, toLocalDateOnlyString } = require('../utils/dateOnly');
const logger = require('../utils/logger');

async function openAIOptions(model) {
  const today = toLocalDateOnlyString(new Date());
  try {
    const cards = await AiModelCard.find({
      ...(model && { api_model: model }),
      provider: 'OpenAI', model_type: 'chat', in_modalities: 'text', out_modalities: 'text',
    }, 'api_model deprecation_date').limit(500).maxTimeMS(5000).lean();
    const active = new Set();
    const retired = new Set();
    for (const { api_model: id, deprecation_date: end } of cards) {
      if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,199}$/i.test(id) ||
          /deep-research|audio|realtime|search-preview/i.test(id)) continue;
      if (end != null && toDateOnlyString(end) <= today) retired.add(id);
      else active.add(id);
    }
    return [...active].filter(id => !retired.has(id)).map(id => 'openai/' + id).sort();
  } catch {
    logger.warning('Could not list OpenAI chat models. Check model card access.', { category: 'work_hub' });
    return [];
  }
}

async function generateOpenAI({ selection, client, apiKey, messages, maxTokens, format, signal, timeout }) {
  const model = selection.slice('openai/'.length);
  if (!apiKey || !(await openAIOptions(model)).includes(selection)) throw new Error('unavailable_model');
  await assertOpenAIModelActive(model, 'responses.create');
  const deadline = AbortSignal.timeout(timeout);
  const { data } = await client.request({
    method: 'POST', url: 'https://api.openai.com/v1/responses',
    headers: { Authorization: 'Bearer ' + apiKey },
    timeout, signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
    proxy: false, maxRedirects: 0, maxBodyLength: 1024 * 1024, maxContentLength: 4 * 1024 * 1024,
    data: {
      model, store: false, input: messages, max_output_tokens: maxTokens,
      ...(format && { text: { format: { type: 'json_schema', name: 'work_hub', strict: true, schema: format } } }),
    },
  });
  if (data?.status !== 'completed' || data.error || !Array.isArray(data.output)) throw new Error('incomplete');
  const parts = data.output.filter(item => item.type !== 'reasoning');
  if (parts.length !== 1 || parts[0].type !== 'message' ||
      !parts[0].content.every(part => part.type === 'output_text' && typeof part.text === 'string')) throw new Error('invalid_output');
  return parts[0].content.map(part => part.text).join('');
}

module.exports = { openAIOptions, generateOpenAI };
