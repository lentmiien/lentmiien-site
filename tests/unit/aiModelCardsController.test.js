jest.mock('../../database', () => {
  const AIModelCards = jest.fn().mockImplementation(function AIModelCard(payload) {
    Object.assign(this, payload);
    this.save = jest.fn().mockResolvedValue(this);
  });
  AIModelCards.find = jest.fn();
  AIModelCards.findById = jest.fn();
  AIModelCards.findByIdAndDelete = jest.fn();
  return {
    AIModelCards,
    Chat4Model: {},
    Conversation4Model: {},
    Conversation5Model: {},
    Chat4KnowledgeModel: {},
    FileMetaModel: {},
    Chat3TemplateModel: {},
    Chat5QuickSettingModel: {},
    ChatPersonalityModel: {},
    ChatResponseTypeModel: {},
  };
});

jest.mock('../../utils/ChatGPT', () => ({ GetOpenAIModels: jest.fn(() => []) }));
jest.mock('../../utils/anthropic', () => ({ GetAnthropicModels: jest.fn(() => []) }));
jest.mock('../../utils/logger', () => ({
  error: jest.fn(),
  warning: jest.fn(),
  notice: jest.fn(),
}));
jest.mock('../../utils/chat5Markdown', () => ({
  renderMessageHtml: jest.fn(),
  renderMessagesHtml: jest.fn(),
}));

jest.mock('../../services/messageService', () => jest.fn().mockImplementation(() => ({})));
jest.mock('../../services/conversationService', () => jest.fn().mockImplementation(() => ({})));
jest.mock('../../services/knowledgeService', () => jest.fn().mockImplementation(() => ({})));
jest.mock('../../services/templateService', () => jest.fn().mockImplementation(() => ({})));
jest.mock('../../services/ttsService', () => jest.fn().mockImplementation(() => ({})));
jest.mock('../../services/toolManagerService', () => jest.fn().mockImplementation(() => ({})));
jest.mock('../../services/trainingDataService', () => jest.fn().mockImplementation(() => ({})));
jest.mock('../../services/chat5ModelCatalogService', () => ({
  invalidateChatModelCache: jest.fn(),
  listAvailableChatModels: jest.fn(),
}));
jest.mock('../../services/batchService', () => ({
  invalidateBatchModelCache: jest.fn(),
}));
jest.mock('../../services/chat5QuickSettingService', () => ({
  Chat5QuickSettingService: jest.fn().mockImplementation(() => ({})),
  serializeQuickSetting: jest.fn(),
}));

const { AIModelCards } = require('../../database');
const { invalidateChatModelCache } = require('../../services/chat5ModelCatalogService');
const { invalidateBatchModelCache } = require('../../services/batchService');
const controller = require('../../controllers/chat5controller');

function validModelBody(overrides = {}) {
  return {
    model_name: 'Updated local model',
    provider: 'Local',
    api_model: 'local-model',
    input_1m_token_cost: '0',
    output_1m_token_cost: '0',
    model_type: 'chat',
    in_modalities: ['text'],
    out_modalities: ['text'],
    max_tokens: '65536',
    max_out_tokens: '16384',
    deprecation_date: '',
    context_type: 'system',
    return_to: '/chat5/ai_model_cards?filter_provider=Local&edit=model-1',
    ...overrides,
  };
}

function responseDouble() {
  return {
    redirect: jest.fn(),
    render: jest.fn(),
  };
}

describe('AI model card controller editing', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test.each(['add_model_card', 'update_model_card'])('%s rejects a text-only GPT Image card before any write', async method => {
    const body = validModelBody({ provider: ' OpenAI ', api_model: 'gpt-image-2.5-flare', model_type: 'image', out_modalities: 'image' });
    const res = responseDouble();
    await controller[method]({ params: { id: 'model-1' }, body }, res);
    expect(res.redirect).toHaveBeenCalledWith(expect.stringContaining('error=invalid-gpt-image-card'));
    expect(AIModelCards.find).not.toHaveBeenCalled();
    expect(AIModelCards.findById).not.toHaveBeenCalled();
    expect(AIModelCards).not.toHaveBeenCalled();
    expect(invalidateChatModelCache).not.toHaveBeenCalled();
  });

  test.each(['add', 'edit', 'replace'])('saves thinking flags through the %s form', async (operation) => {
    const model = { is_thinking: true, save: jest.fn().mockResolvedValue() };
    AIModelCards.find.mockResolvedValue(operation === 'replace' ? [model] : []);
    AIModelCards.findById.mockResolvedValue(model);
    const req = { params: { id: 'model-1' }, body: validModelBody({ is_thinking: 'false' }) };
    const res = responseDouble();

    await controller[operation === 'edit' ? 'update_model_card' : 'add_model_card'](req, res);

    if (operation === 'add') {
      expect(AIModelCards).toHaveBeenCalledWith(expect.objectContaining({ is_thinking: false }));
    } else {
      expect(model.is_thinking).toBe(false);
      expect(model.save).toHaveBeenCalledTimes(1);
    }
    expect(invalidateChatModelCache).toHaveBeenCalledTimes(1);
  });

  test.each([['', undefined], [undefined, true], ['true', true]])(
    'handles thinking edit %p without confusing unset and false', async (input, expected) => {
      const model = { is_thinking: true, save: jest.fn().mockResolvedValue() };
      AIModelCards.findById.mockResolvedValue(model);
      await controller.update_model_card({
        params: { id: 'model-1' }, body: validModelBody({ is_thinking: input }),
      }, responseDouble());
      expect(model.is_thinking).toBe(expected);
      expect(model.save).toHaveBeenCalledTimes(1);
    },
  );

  test('rejects malformed thinking metadata before accessing the database', async () => {
    const res = responseDouble();
    await controller.update_model_card({
      params: { id: 'model-1' }, body: validModelBody({ is_thinking: ['true', 'false'] }),
    }, res);
    expect(AIModelCards.findById).not.toHaveBeenCalled();
    expect(res.redirect).toHaveBeenCalledWith(expect.stringContaining('error=invalid-model-card'));
  });

  test('updates only token limits inline and returns to the active Local filter', async () => {
    const model = {
      max_tokens: 32768,
      max_out_tokens: 8192,
      save: jest.fn().mockResolvedValue(undefined),
    };
    AIModelCards.findById.mockResolvedValue(model);
    const req = {
      params: { id: 'model-1' },
      body: {
        max_tokens: '131072',
        max_out_tokens: '32768',
        return_to: '/chat5/ai_model_cards?filter_provider=Local',
      },
    };
    const res = responseDouble();

    await controller.update_model_card_tokens(req, res);

    expect(model.max_tokens).toBe(131072);
    expect(model.max_out_tokens).toBe(32768);
    expect(model.save).toHaveBeenCalledTimes(1);
    expect(invalidateChatModelCache).toHaveBeenCalledTimes(1);
    expect(invalidateBatchModelCache).toHaveBeenCalledTimes(1);
    expect(res.redirect).toHaveBeenCalledWith('/chat5/ai_model_cards?filter_provider=Local&saved=tokens');
  });

  test('rejects invalid inline limits before loading a model', async () => {
    const req = {
      params: { id: 'model-1' },
      body: {
        max_tokens: 'not-a-number',
        max_out_tokens: '8192',
        return_to: '/chat5/ai_model_cards?filter_provider=Local',
      },
    };
    const res = responseDouble();

    await controller.update_model_card_tokens(req, res);

    expect(AIModelCards.findById).not.toHaveBeenCalled();
    expect(res.redirect).toHaveBeenCalledWith('/chat5/ai_model_cards?filter_provider=Local&error=invalid-token-limits');
  });

  test('updates a complete card without replacing its original added date', async () => {
    const addedDate = new Date('2025-01-02T00:00:00.000Z');
    const model = {
      model_name: 'Old name',
      added_date: addedDate,
      save: jest.fn().mockResolvedValue(undefined),
    };
    AIModelCards.findById.mockResolvedValue(model);
    const req = { params: { id: 'model-1' }, body: validModelBody() };
    const res = responseDouble();

    await controller.update_model_card(req, res);

    expect(model).toEqual(expect.objectContaining({
      model_name: 'Updated local model',
      max_tokens: 65536,
      max_out_tokens: 16384,
      added_date: addedDate,
    }));
    expect(model.save).toHaveBeenCalledTimes(1);
    expect(invalidateChatModelCache).toHaveBeenCalledTimes(1);
    expect(invalidateBatchModelCache).toHaveBeenCalledTimes(1);
    expect(res.redirect).toHaveBeenCalledWith('/chat5/ai_model_cards?filter_provider=Local&saved=updated');
  });

  test('prefills full edit mode and exposes filter choices from stored cards', async () => {
    const storedModel = {
      _id: 'model-1',
      model_name: 'Local Qwen',
      provider: 'Local',
      api_model: 'qwen-local',
      input_1m_token_cost: 0,
      output_1m_token_cost: 0,
      model_type: 'chat',
      in_modalities: ['text', 'image'],
      out_modalities: ['text'],
      max_tokens: 32768,
      max_out_tokens: 8192,
      added_date: new Date('2026-08-01T00:00:00.000Z'),
      deprecation_date: null,
      batch_use: true,
      is_thinking: false,
      context_type: 'system',
    };
    AIModelCards.find.mockResolvedValue([storedModel]);
    const req = { query: { edit: 'model-1' } };
    const res = responseDouble();

    await controller.ai_model_cards(req, res);

    expect(res.render).toHaveBeenCalledWith('ai_model_cards', expect.objectContaining({
      providerOptions: expect.arrayContaining(['Venice']),
      editingModel: expect.objectContaining({ _id: 'model-1', model_name: 'Local Qwen' }),
      formDefaults: expect.objectContaining({ max_tokens: 32768, max_out_tokens: 8192, is_thinking: false }),
      filterOptions: expect.objectContaining({
        providers: ['Local'],
        types: ['chat'],
        inputModalities: ['image', 'text'],
      }),
    }));
  });
});
