jest.mock('../../utils/logger', () => ({ warning: jest.fn() }));
const logger = require('../../utils/logger');
const { createInference } = require('../../services/workHubInference');

const model = 'qwen4:35b-a3b-q4_K_M';
const fallback = 'qwen4-gsq:35b-a3b-iq3-xxs-r9700';
const card = {
  id: model, provider: 'ollama', upstream_model: 'qwen4:35b-a3b-r9700',
  limits: { max_context_tokens: 425984, max_output_tokens: 32768, max_prompt_chars: 2500000 },
};
const fallbackCard = { ...card, id: fallback, upstream_model: fallback };
const success = { data: { message: { content: 'visible', thinking: 'private' }, done_reason: 'stop' } };
const catalog = { data: { models: [card, fallbackCard] } };

test.each([
  'https://example.com', 'http://10.0.0.1.evil.test', 'http://172.32.0.5', 'https://8.8.8.8',
  'ftp://127.0.0.1', 'http://127.0.0.1/forward', 'http://user:pass@127.0.0.1:8080',
  'http://192.168.0.20/?proxy=true', 'no origin',
])('rejects nonlocal or ambiguous Gateway origin %s', url => {
  expect(() => createInference({ WORK_HUB_GATEWAY_URL: url })).toThrow('invalid_gateway');
});

test.each([
  { WORK_HUB_MODEL: 'venice/gpt' }, { WORK_HUB_FALLBACK_MODEL: 'llm:cloud' },
  { WORK_HUB_SIMILARITY_THRESHOLD: '1.1' }, { WORK_HUB_SIMILARITY_THRESHOLD: 'NaN' },
])('refuses unsafe settings %o', env => {
  expect(() => createInference(env)).toThrow('invalid_model_or_threshold');
});

test.each([
  [], [card, card], [{ ...card, provider: 'runpod' }], [{ ...card, provider: 'venice' }],
  [{ ...card, upstream_model: 'qwen:cloud' }], [{ ...card, upstream_model: 'venice/model' }],
])('requires an unambiguous local Ollama catalog entry before disclosing text', async (...models) => {
  const request = jest.fn().mockResolvedValue({ data: { models } });
  await expect(createInference({}, { request }).chat('system', 'secret')).rejects.toThrow('local_catalog_entry_required');
  expect(request).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(request.mock.calls)).not.toContain('secret');
});

test('rechecks placement on context overflow and retries exactly once with the requested fallback', async () => {
  const request = jest.fn().mockResolvedValueOnce(catalog).mockRejectedValueOnce({
    response: { status: 400, data: { detail: 'context_length_exceeded: secret' } },
  }).mockResolvedValueOnce(catalog).mockResolvedValueOnce(success);
  const ai = createInference({ WORK_HUB_GATEWAY_URL: 'http://10.0.0.2:8080' }, { request });
  await expect(ai.chat('system', 'secret')).resolves.toBe('visible');
  const calls = request.mock.calls.map(([c]) => c);
  expect(calls.map(c => c.url)).toEqual(['/llm/models', '/llm/chat', '/llm/models', '/llm/chat']);
  for (const c of calls) {
    expect(c).toMatchObject({ baseURL: 'http://10.0.0.2:8080', proxy: false, maxRedirects: 0 });
    expect(c.timeout).toBeGreaterThan(0);
    expect(c.maxContentLength).toBeLessThanOrEqual(4194304);
  }
  expect(calls[1].data).toMatchObject({ model, stream: false, max_tokens: 8192 });
  expect(calls[3].data).toEqual({ ...calls[1].data, model: fallback });
  expect(JSON.stringify(logger.warning.mock.calls)).not.toContain('secret');
});

test('never retries an unrelated outage or reveals its payload', async () => {
  const request = jest.fn().mockResolvedValueOnce(catalog).mockRejectedValueOnce(new Error('secret'));
  await expect(createInference({}, { request }).chat('private', 'secret')).rejects.toThrow(/^gateway_unavailable$/);
  expect(request).toHaveBeenCalledTimes(2);
});

test('context fallback cannot disclose text to a remote model', async () => {
  const request = jest.fn().mockResolvedValueOnce(catalog).mockRejectedValueOnce({ response: { status: 413 } })
    .mockResolvedValueOnce({ data: { models: [{ ...fallbackCard, provider: 'openai' }] } });
  await expect(createInference({}, { request }).chat('system', 'secret')).rejects.toThrow('local_catalog_entry_required');
  expect(request).toHaveBeenCalledTimes(3);
});

test('embeddings include every document chunk, have unit length and use the same local-only transport', async () => {
  const embeddingModel = 'nomic-ai/nomic-embed-text-v2-moe';
  const request = jest.fn().mockResolvedValue({ data: { model: embeddingModel, dim: 2, vectors: [[3, 0], [0, 5]] } });
  const ai = createInference({ AI_GATEWAY_BASE_URL: 'http://localhost:8080' }, { request });
  const result = await ai.embed('document');
  expect(result.embeddingModel).toBe(embeddingModel);
  expect(result.embedding[0]).toBeCloseTo(Math.SQRT1_2);
  expect(result.embedding[1]).toBeCloseTo(Math.SQRT1_2);
  expect(request).toHaveBeenCalledWith(expect.objectContaining({
    baseURL: 'http://127.0.0.1:8080', proxy: false, maxRedirects: 0, url: '/embed/nomic',
    data: { texts: ['document'], auto_chunk: true, task: 'document', include_text: false },
  }));
  request.mockResolvedValue({ data: { model: embeddingModel, dim: 2, vectors: [[3, 0], [1]] } });
  await expect(ai.embed('document')).rejects.toThrow('invalid_embedding');
});

test.each([
  [{ error: 'private details' }, 'generation_error'],
  [{ done_reason: 'length', message: { content: 'partial' } }, 'generation_truncated'],
  [{ message: { content: 'partial', tool_calls: [{ name: 'private' }] } }, 'generation_tool_calls'],
  [{ message: { content: {} } }, 'generation_invalid_content'],
  [{ message: { content: '  ' } }, 'generation_empty'],
  [{ message: { content: 'x'.repeat(64001) } }, 'generation_oversized'],
])('rejects unusable generation with a fixed diagnostic (case %#)', async (data, reason) => {
  const request = jest.fn().mockResolvedValueOnce(catalog).mockResolvedValueOnce({ data });
  await expect(createInference({}, { request }).chat('system', 'private')).rejects.toMatchObject({ message: reason });
  expect(request).toHaveBeenCalledTimes(2);
});

test('an inquiry can cancel an in-flight local generation without a fallback', async () => {
  const controller = new AbortController();
  const request = jest.fn().mockResolvedValueOnce(catalog).mockImplementationOnce(async ({ signal }) => {
    controller.abort(new Error('search_stopped'));
    expect(signal.aborted).toBe(true);
    throw new Error('private provider failure');
  });
  await expect(createInference({}, { request }).chat('system', 'question', { signal: controller.signal }))
    .rejects.toThrow('search_stopped');
  expect(request).toHaveBeenCalledTimes(2);
});

test('Radiance remains selectable while running and uses its schema protocol without model fallback', async () => {
  const id = 'qwen4-35b-a3b-radiance';
  const radiance = { ...card, id, upstream_model: id, provider: 'radiance', gpu_service: 'radiance', installed: false };
  const request = jest.fn().mockResolvedValueOnce({ data: { models: [radiance] } }).mockResolvedValueOnce(success);
  const { forHub } = require('../../services/workHubInference');
  const ai = forHub(createInference({}, { request }), id);
  const format = { type: 'object' };
  await expect(ai.chat('system', 'prompt', { format })).resolves.toBe('visible');
  expect(request.mock.calls[1][0].data).toMatchObject({ model: id, response_format: { json_schema: { schema: format } } });
  request.mockResolvedValueOnce({ data: { models: [radiance] } }).mockRejectedValueOnce({ response: { status: 413 } });
  await expect(ai.chat('system', 'prompt')).rejects.toThrow('context_limit');
  expect(request).toHaveBeenCalledTimes(4);
});

test('OpenAI selections require active text cards and use private, bounded Responses calls', async () => {
  const Card = require('../../models/ai_model_card');
  const { forHub } = require('../../services/workHubInference');
  const find = jest.spyOn(Card, 'find');
  const rows = [{ api_model: 'gpt-test', deprecation_date: null }];
  const query = { limit: () => query, maxTimeMS: () => query, lean: async () => rows };
  find.mockReturnValue(query);
  const request = jest.fn().mockResolvedValue({ data: { status: 'completed', output: [
    { type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text: 'visible' }] },
  ] } });
  try {
    const ai = forHub(createInference({ OPENAI_API_KEY: 'fixture' }, { request }), 'openai/gpt-test');
    const format = { type: 'object' };
    await expect(ai.chat('system', 'secret', { format })).resolves.toBe('visible');
    expect(request).toHaveBeenCalledWith(expect.objectContaining({
      url: 'https://api.openai.com/v1/responses', maxRedirects: 0,
      data: expect.objectContaining({ model: 'gpt-test', store: false, max_output_tokens: 8192,
        text: { format: { type: 'json_schema', name: 'work_hub', strict: true, schema: format } } }),
    }));
    rows[0].deprecation_date = new Date(0);
    await expect(ai.chat('system', 'secret')).rejects.toThrow('openai_generation_failed');
    expect(request).toHaveBeenCalledTimes(1);
  } finally {
    find.mockRestore();
  }
});
