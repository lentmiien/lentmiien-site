const veniceGateway = require('../services/veniceGateway');
const { AIModelCards, Chat4Model, Conversation4Model, Conversation5Model, Chat4KnowledgeModel, FileMetaModel, Chat3TemplateModel, Chat5QuickSettingModel, ChatPersonalityModel, ChatResponseTypeModel } = require('../database');
const utils = require('../utils/utils');
const Role = require('../models/role');
const { hasCapabilities } = require('../utils/authorization');
const { WRITE, MIIEN_ROLE_CAPABILITY_BUNDLES } = require('../utils/miienAuthorizationPolicy');
const openai = require('../utils/ChatGPT');
const anthropic = require('../utils/anthropic');
const logger = require('../utils/logger');
const { modelIdFor, buildConversationList, buildConversationFilters } = require('../services/chat5ConversationListService');
const { renderMessagesHtml, renderMessageHtml } = require('../utils/chat5Markdown');
const { hasDatePassed, parseOptionalDateOnly, toDateOnlyString } = require('../utils/dateOnly');
const {
  AIModelCardInputError,
  CONTEXT_TYPES,
  MODEL_TYPES,
  MODALITIES,
  buildModelCardsRedirect,
  parseModelCardInput,
  parseTokenLimits,
} = require('../services/aiModelCardManagementService');

// Instantiate the services
const MessageService = require('../services/messageService');
const ConversationService = require('../services/conversationService');
const chatHub = require('../middleware/chat5WorkHub');
const KnowledgeService = require('../services/knowledgeService');
const TemplateService = require('../services/templateService');
const TtsService = require('../services/ttsService');
const ToolManagerService = require('../services/toolManagerService');
const TrainingDataService = require('../services/trainingDataService');
const { invalidateChatModelCache, listAvailableChatModels } = require('../services/chat5ModelCatalogService');
const { invalidateBatchModelCache } = require('../services/batchService');
const { Chat5QuickSettingService, serializeQuickSetting } = require('../services/chat5QuickSettingService');
const messageService = new MessageService(Chat4Model, FileMetaModel);
const knowledgeService = new KnowledgeService(Chat4KnowledgeModel);
const conversationService = new ConversationService(Conversation4Model, messageService, knowledgeService);
const templateService = new TemplateService(Chat3TemplateModel);
const ttsService = new TtsService();
const toolManagerService = new ToolManagerService();
const trainingDataService = new TrainingDataService();
const quickSettingService = new Chat5QuickSettingService(Chat5QuickSettingModel);
const CHAT5_INITIAL_MESSAGE_LIMIT = 25;
const CHAT5_MESSAGE_BATCH_SIZE = 25;

function toPositiveInt(value, fallback) {
  const parsed = parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function getChat5InitialMessageLimit(conversation) {
  const configuredMaxMessages = toPositiveInt(conversation && conversation.metadata && conversation.metadata.maxMessages, CHAT5_INITIAL_MESSAGE_LIMIT);
  return Math.min(CHAT5_INITIAL_MESSAGE_LIMIT, configuredMaxMessages);
}

function buildMessageWindow({ conversation, source, initialStart, initialEnd, initialLimit }) {
  const allMessageIds = conversation && Array.isArray(conversation.messages)
    ? conversation.messages.map((id) => id.toString())
    : [];
  return {
    batchSize: CHAT5_MESSAGE_BATCH_SIZE,
    initialLimit,
    total: allMessageIds.length,
    loadedStart: initialStart,
    loadedEnd: initialEnd,
    hasMoreOlder: source === 'conversation5' && initialStart > 0,
    source,
  };
}

async function loadInitialChat5Messages(conversation) {
  const allMessageIds = conversation && Array.isArray(conversation.messages)
    ? conversation.messages.map((id) => id.toString())
    : [];
  const initialLimit = getChat5InitialMessageLimit(conversation);
  const initialStart = Math.max(0, allMessageIds.length - initialLimit);
  const initialIds = allMessageIds.slice(initialStart);
  const messages = initialIds.length > 0
    ? await messageService.loadMessagesInNewFormat(initialIds, true)
    : [];
  renderMessagesHtml(messages);
  return {
    messages,
    messageWindow: buildMessageWindow({
      conversation,
      source: 'conversation5',
      initialStart,
      initialEnd: allMessageIds.length,
      initialLimit,
    }),
  };
}

function slugify(value, fallbackPrefix = 'preset') {
  if (typeof value !== 'string') {
    return `${fallbackPrefix}-${Date.now()}`;
  }
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized.length > 0 ? normalized : `${fallbackPrefix}-${Date.now()}`;
}

async function ensureUniqueSlug(Model, baseValue, fallbackPrefix) {
  const base = (baseValue && baseValue.length > 0) ? baseValue : slugify('', fallbackPrefix);
  let candidate = base;
  let attempt = 1;
  while (await Model.exists({ slug: candidate })) {
    candidate = `${base}-${attempt++}`;
  }
  return candidate;
}

function parseSortOrder(value, fallback = 0) {
  const parsed = parseInt(value, 10);
  if (Number.isNaN(parsed)) return fallback;
  return parsed;
}

function parseActiveFlag(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    return ['true', '1', 'yes', 'on'].includes(normalized);
  }
  if (typeof value === 'number') {
    return value === 1;
  }
  return false;
}

async function loadTtsVoicesSafe() {
  try {
    return await ttsService.getVoices();
  } catch (error) {
    logger.warning('Unable to refresh TTS voices for chat5', {
      category: 'chat5_tts',
      metadata: { message: error?.message || error },
    });
    return ttsService.getCachedVoices();
  }
}

function extractVisibleText(message) {
  if (!message || typeof message !== 'object' || !message.content) return '';
  const { text, transcript, revisedPrompt, toolOutput } = message.content;
  const candidates = [text, transcript, revisedPrompt, toolOutput];
  for (const entry of candidates) {
    if (typeof entry === 'string' && entry.trim().length > 0) {
      return entry.trim();
    }
  }
  return '';
}

exports.index = async (req, res) => {
  // Load available OpenAI models
  const models = await AIModelCards.find();
  const availableOpenAI = openai.GetOpenAIModels().map(d => d.model);
  const availableAnthropic = anthropic.GetAnthropicModels().map(d => d.model);
  const usable_models = models.filter(d => (
    (d.provider === "OpenAI" && availableOpenAI.indexOf(d.api_model) >= 0) || 
    (d.provider === "Anthropic" && availableAnthropic.indexOf(d.api_model) >= 0) || 
    d.provider === "Google" || 
    d.provider === "Groq" || 
    (d.provider === "Local" && process.env.DISABLE_LOCAL != "TRUE")) && d.model_type === "chat");
  // Open conversation
  let conversationId = null;
  if (req.query.id && req.query.id.length > 0) {
    conversationId = req.query.id;
  }
  res.render("chat5", {models: usable_models, conversationId});
};

exports.ai_model_cards = async (req, res) => {
  const storedModels = (await AIModelCards.find()).sort((a,b) => {
    if (a.model_type < b.model_type) return -1;
    if (a.model_type > b.model_type) return 1;
    if (a.output_1m_token_cost > b.output_1m_token_cost) return -1;
    if (a.output_1m_token_cost < b.output_1m_token_cost) return 1;
    if (a.input_1m_token_cost > b.input_1m_token_cost) return -1;
    if (a.input_1m_token_cost < b.input_1m_token_cost) return 1;
    if (a.model_name < b.model_name) return -1;
    if (a.model_name > b.model_name) return 1;
    return 0;
  });
  const models = storedModels.map((model) => {
    const card = typeof model.toObject === 'function' ? model.toObject() : model;
    const deprecationDateInput = toDateOnlyString(card.deprecation_date);
    const deprecationDateHasPassed = hasDatePassed(card.deprecation_date);
    return {
      ...card,
      deprecation_date_input: deprecationDateInput,
      deprecation_date_has_passed: deprecationDateHasPassed,
      deprecation_status: deprecationDateHasPassed ? 'deprecated' : (deprecationDateInput ? 'scheduled' : 'active'),
    };
  });
  const formDefaults = {
    model_name: '',
    provider: '',
    api_model: '',
    input_1m_token_cost: '',
    output_1m_token_cost: '',
    model_type: 'chat',
    in_modalities: [],
    out_modalities: [],
    max_tokens: '',
    max_out_tokens: '',
    deprecation_date_input: '',
    batch_use: false,
    context_type: 'none',
  };
  const defaultProviders = ['OpenAI', 'Anthropic', 'Google', 'Groq', 'Local', 'Venice'];
  const providerOptions = [...new Set([...defaultProviders, ...models.map((model) => model.provider).filter(Boolean)])];
  let editingModel = null;

  if (typeof req.query.edit === 'string' && req.query.edit.trim()) {
    editingModel = models.find((model) => String(model._id) === req.query.edit.trim()) || null;
  }

  if (editingModel) {
    Object.assign(formDefaults, editingModel);
  } else {
    if (typeof req.query.model === 'string' && req.query.model.trim().length > 0) {
      formDefaults.model_name = req.query.model.trim();
      formDefaults.api_model = req.query.model.trim();
    }
    if (typeof req.query.provider === 'string') {
      const provider = req.query.provider.trim();
      const matchedProvider = providerOptions.find((value) => value.toLowerCase() === provider.toLowerCase());
      if (matchedProvider) {
        formDefaults.provider = matchedProvider;
      }
    }
  }

  const errorMessages = {
    'invalid-deprecation-date': 'Enter a valid scheduled deprecation date.',
    'invalid-model-card': 'Review the model fields and enter valid values before saving.',
    'invalid-gpt-image-card': 'For GPT Image, select the image model type, both text and image inputs, and image output.',
    'invalid-token-limits': 'Both token limits must be positive whole numbers.',
    'model-not-found': 'The AI model card could not be found.',
    'save-failed': 'The AI model card could not be saved.',
    'update-failed': 'The AI model card could not be updated.',
  };
  const savedMessages = {
    added: 'Model card saved.',
    updated: 'Model card updated.',
    tokens: 'Token limits updated.',
    deprecation: 'Scheduled deprecation date updated.',
    deleted: 'Model card deleted.',
  };
  let pageError = typeof req.query.error === 'string' ? errorMessages[req.query.error] : '';
  if (!pageError && req.query.edit && !editingModel) {
    pageError = errorMessages['model-not-found'];
  }
  const pageSuccess = typeof req.query.saved === 'string' ? savedMessages[req.query.saved] : '';
  const filterOptions = {
    providers: [...new Set(models.map((model) => model.provider).filter(Boolean))].sort(),
    types: [...new Set(models.map((model) => model.model_type).filter(Boolean))].sort(),
    inputModalities: [...new Set(models.flatMap((model) => model.in_modalities || []))].sort(),
    outputModalities: [...new Set(models.flatMap((model) => model.out_modalities || []))].sort(),
  };
  res.render('ai_model_cards', {
    models,
    formDefaults,
    editingModel,
    providerOptions,
    modelTypes: MODEL_TYPES,
    modalities: MODALITIES,
    contextTypes: CONTEXT_TYPES,
    filterOptions,
    pageError,
    pageSuccess,
  });
};

exports.add_model_card = async (req, res) => {
  try {
    const data = {
      ...parseModelCardInput(req.body),
      added_date: new Date(),
    };

    // Preserve the existing add-form behavior: matching provider + API model replaces the card.
    const existing = await AIModelCards.find({provider: data.provider, api_model: data.api_model});
    if (existing.length === 1) {
      Object.assign(existing[0], data);
      await existing[0].save();
    } else {
      await new AIModelCards(data).save();
    }

    invalidateChatModelCache();
    invalidateBatchModelCache();
    return res.redirect(buildModelCardsRedirect(req.body?.return_to, { saved: 'added', clearEdit: true }));
  } catch (error) {
    if (!(error instanceof AIModelCardInputError)) {
      logger.error('Failed to save AI model card', { error: error.message });
    }
    const errorCode = error instanceof AIModelCardInputError ? error.code : 'save-failed';
    return res.redirect(buildModelCardsRedirect(req.body?.return_to, { error: errorCode, clearEdit: true }));
  }
};

exports.update_model_card = async (req, res) => {
  try {
    const data = parseModelCardInput(req.body);
    const model = await AIModelCards.findById(req.params.id);
    if (!model) {
      return res.redirect(buildModelCardsRedirect(req.body?.return_to, { error: 'model-not-found', clearEdit: true }));
    }
    Object.assign(model, data);
    await model.save();
    invalidateChatModelCache();
    invalidateBatchModelCache();
    return res.redirect(buildModelCardsRedirect(req.body?.return_to, { saved: 'updated', clearEdit: true }));
  } catch (error) {
    if (!(error instanceof AIModelCardInputError)) {
      logger.error('Failed to update AI model card', {
        error: error.message,
        metadata: { id: req.params.id },
      });
    }
    const errorCode = error instanceof AIModelCardInputError ? error.code : 'update-failed';
    return res.redirect(buildModelCardsRedirect(req.body?.return_to, { error: errorCode, clearEdit: false }));
  }
};

exports.update_model_card_tokens = async (req, res) => {
  try {
    const tokenLimits = parseTokenLimits(req.body);
    const model = await AIModelCards.findById(req.params.id);
    if (!model) {
      return res.redirect(buildModelCardsRedirect(req.body?.return_to, { error: 'model-not-found' }));
    }
    Object.assign(model, tokenLimits);
    await model.save();
    invalidateChatModelCache();
    invalidateBatchModelCache();
    return res.redirect(buildModelCardsRedirect(req.body?.return_to, { saved: 'tokens' }));
  } catch (error) {
    if (!(error instanceof AIModelCardInputError)) {
      logger.error('Failed to update AI model card token limits', {
        error: error.message,
        metadata: { id: req.params.id },
      });
    }
    const errorCode = error instanceof AIModelCardInputError ? 'invalid-token-limits' : 'update-failed';
    return res.redirect(buildModelCardsRedirect(req.body?.return_to, { error: errorCode }));
  }
};

exports.update_model_card_deprecation_date = async (req, res) => {
  let deprecationDate;
  try {
    deprecationDate = parseOptionalDateOnly(req.body.deprecation_date);
  } catch (error) {
    return res.redirect(buildModelCardsRedirect(req.body?.return_to, { error: 'invalid-deprecation-date' }));
  }

  try {
    const model = await AIModelCards.findById(req.params.id);
    if (!model) {
      return res.redirect(buildModelCardsRedirect(req.body?.return_to, { error: 'model-not-found' }));
    }
    model.deprecation_date = deprecationDate;
    await model.save();
    invalidateBatchModelCache();
    return res.redirect(buildModelCardsRedirect(req.body?.return_to, { saved: 'deprecation' }));
  } catch (error) {
    logger.error('Failed to update AI model card deprecation date', {
      error: error.message,
      metadata: { id: req.params.id },
    });
    return res.redirect(buildModelCardsRedirect(req.body?.return_to, { error: 'update-failed' }));
  }
};

exports.delete_model_card = async (req, res) => {
  try {
    await AIModelCards.findByIdAndDelete(req.params.id);
    invalidateChatModelCache();
    invalidateBatchModelCache();
    return res.redirect(buildModelCardsRedirect(req.body?.return_to, { saved: 'deleted', clearEdit: true }));
  } catch (error) {
    logger.error('Failed to delete AI model card', {
      error: error.message,
      metadata: { id: req.params.id },
    });
    return res.redirect(buildModelCardsRedirect(req.body?.return_to, { error: 'update-failed', clearEdit: true }));
  }
};

exports.viewDraftingPresets = async (req, res) => {
  const [personalities, responseTypes] = await Promise.all([
    ChatPersonalityModel.find().sort({ sortOrder: 1, name: 1 }).lean(),
    ChatResponseTypeModel.find().sort({ sortOrder: 1, label: 1 }).lean(),
  ]);
  res.render('chat5_drafting_presets', { personalities, responseTypes });
};

exports.savePersonalityPreset = async (req, res) => {
  try {
    const { id, name, description, instructions } = req.body;
    const sortOrder = parseSortOrder(req.body.sort_order);
    const isActive = parseActiveFlag(req.body.is_active);
    const trimmedName = typeof name === 'string' ? name.trim() : '';
    const trimmedInstructions = typeof instructions === 'string' ? instructions.trim() : '';
    if (!trimmedName || !trimmedInstructions) {
      return res.redirect('/chat5/drafting-presets?error=missing-fields');
    }

    if (id) {
      const doc = await ChatPersonalityModel.findById(id);
      if (!doc) {
        return res.redirect('/chat5/drafting-presets?error=not-found');
      }
      doc.name = trimmedName;
      doc.description = typeof description === 'string' ? description.trim() : '';
      doc.instructions = trimmedInstructions;
      doc.sortOrder = sortOrder;
      doc.isActive = isActive;
      await doc.save();
    } else {
      const baseSlug = slugify(trimmedName, 'personality');
      const slug = await ensureUniqueSlug(ChatPersonalityModel, baseSlug, 'personality');
      await ChatPersonalityModel.create({
        name: trimmedName,
        slug,
        description: typeof description === 'string' ? description.trim() : '',
        instructions: trimmedInstructions,
        sortOrder,
        isActive,
      });
    }
    return res.redirect('/chat5/drafting-presets?success=personality');
  } catch (error) {
    logger.error('Failed to save chat personality', { error: error.message });
    return res.redirect('/chat5/drafting-presets?error=server');
  }
};

exports.deletePersonalityPreset = async (req, res) => {
  try {
    await ChatPersonalityModel.findByIdAndDelete(req.params.id);
    return res.redirect('/chat5/drafting-presets?success=personality-deleted');
  } catch (error) {
    logger.error('Failed to delete chat personality', { error: error.message });
    return res.redirect('/chat5/drafting-presets?error=server');
  }
};

exports.saveResponseTypePreset = async (req, res) => {
  try {
    const { id, label, description, instructions } = req.body;
    const sortOrder = parseSortOrder(req.body.sort_order);
    const isActive = parseActiveFlag(req.body.is_active);
    const trimmedLabel = typeof label === 'string' ? label.trim() : '';
    const trimmedInstructions = typeof instructions === 'string' ? instructions.trim() : '';
    if (!trimmedLabel || !trimmedInstructions) {
      return res.redirect('/chat5/drafting-presets?error=missing-fields');
    }

    if (id) {
      const doc = await ChatResponseTypeModel.findById(id);
      if (!doc) {
        return res.redirect('/chat5/drafting-presets?error=not-found');
      }
      doc.label = trimmedLabel;
      doc.description = typeof description === 'string' ? description.trim() : '';
      doc.instructions = trimmedInstructions;
      doc.sortOrder = sortOrder;
      doc.isActive = isActive;
      await doc.save();
    } else {
      const baseSlug = slugify(trimmedLabel, 'response');
      const slug = await ensureUniqueSlug(ChatResponseTypeModel, baseSlug, 'response');
      await ChatResponseTypeModel.create({
        label: trimmedLabel,
        slug,
        description: typeof description === 'string' ? description.trim() : '',
        instructions: trimmedInstructions,
        sortOrder,
        isActive,
      });
    }
    return res.redirect('/chat5/drafting-presets?success=response-type');
  } catch (error) {
    logger.error('Failed to save chat response type', { error: error.message });
    return res.redirect('/chat5/drafting-presets?error=server');
  }
};

exports.deleteResponseTypePreset = async (req, res) => {
  try {
    await ChatResponseTypeModel.findByIdAndDelete(req.params.id);
    return res.redirect('/chat5/drafting-presets?success=response-type-deleted');
  } catch (error) {
    logger.error('Failed to delete chat response type', { error: error.message });
    return res.redirect('/chat5/drafting-presets?error=server');
  }
};

exports.story_mode = async (req, res) => {
  // Load a chat in "story" mode
  // 1. Fetch message history
  // 2. Extract last image in conversation and use as cover image
  // 3. Extract all audio in conversation and store in an array
  // 4. Display page to user (Cover image + "Chapter#1-n" for each audio file)
  const messages = await conversationService.getMessagesForConversation(req.params.id);
  let image = null;
  const audio = [];
  for (const m of messages) {
    if (m.images && m.images.length > 0 && !image) {
      image = m.images[m.images.length-1].filename;
    }
    if (m.sound && m.sound.length > 0) {
      audio.unshift(m.sound);
    }
  }
  res.render('story_mode', {image, audio});
};

exports.edit_message = async (req, res) => {
  const messageId = req.params.id;
  const message = await messageService.getMessageById(messageId);
  res.render('edit_message', {messageId, message});
};

exports.update_message = async (req, res) => {
  // Save uploaded images
  // Update message with id
  const messageId = req.params.id;
  const category = req.body.category;
  const tags = req.body.tags.split(", ").join(",").split(",");
  const prompt = req.body.prompt;
  const response = req.body.response;
  const images = req.body.images.length > 0 ? req.body.images.split(", ").join(",").split(",") : [];
  const sound = req.body.sound;
  const usage_settings = [];
  const keys = Object.keys(req.body);
  for (const key of keys) {
    if (key.indexOf(".") >= 0 && images.indexOf(key) >= 0) {
      usage_settings.push({
        filename: key,
        use_type: parseInt(req.body[key]),
      });
    }
  }
  const image_paths = [];
  for (let i = 0; i < req.files.length; i++) {
    image_paths.push(req.files[i].destination + req.files[i].filename);
  }

  await messageService.updateMessage(messageId, category, tags, prompt, response, images, sound, usage_settings, image_paths);

  res.redirect(`/chat5/edit_message/${messageId}`);
};

exports.view_chat5_top = async (req, res, next) => {
  try {
    const user_id = req.user.name;

    // Get both new and old conversations, and sort from new to old
    const conversations = await conversationService.listUserConversations(user_id);
    conversations.sort((a, b) => {
      if (a.updatedAt > b.updatedAt) return -1;
      if (a.updatedAt < b.updatedAt) return 1;
      return 0;
    });

    // Generate category list, sorted on average date of last 5 entries per category
    const categoryMap = new Map();
    for (const item of conversations) {
      const cat = item.category;
      if (!categoryMap.has(cat)) {
        categoryMap.set(cat, []);
      }
      const arr = categoryMap.get(cat);
      // Only keep up to 5 newest items
      if (arr.length < 5) {
        arr.push(item);
      }
    }
    const categoryAverages = [];
    for (const [category, catItems] of categoryMap.entries()) {
      // Make sure updatedAt is treated as a Date (or a timestamp)
      const times = catItems.map((item) => new Date(item.updatedAt).getTime());
      const avg = times.reduce((acc, t) => acc + t, 0) / times.length;
      categoryAverages.push({ category, avgUpdatedAt: avg });
    }

    // Sort categories by average updatedAt descending (most recently updated categories first)
    categoryAverages.sort((a, b) => b.avgUpdatedAt - a.avgUpdatedAt);

    // Final result: just the sorted unique categories
    const sortedCategories = categoryAverages.map((e) => e.category);

    // Fetch pending requests
    const pending_conversation_ids = await conversationService.fetchPending();

    // Include deprecated cards: the generation catalog deliberately omits them.
    let modelCards = [];
    let modelCardsUnavailable = false;
    const modelIds = [...new Set(conversations.map(modelIdFor).filter(Boolean))];
    if (modelIds.length) {
      try {
        modelCards = await AIModelCards.find({ api_model: { $in: modelIds } })
          .select('model_name provider api_model model_type in_modalities out_modalities max_tokens max_out_tokens deprecation_date')
          .lean();
      } catch (error) {
        modelCardsUnavailable = true;
        logger.warning('Failed to load model cards for Chat5 conversation list', {
          category: 'chat5', metadata: { errorName: error?.name || 'Error' },
        });
      }
    }
    if (modelIds.some(veniceGateway.isVeniceModel)) {
      modelCards = modelCards.filter(card => !veniceGateway.isVeniceModel(card.api_model))
        .concat(await veniceGateway.listCards());
    }
    const listedConversations = buildConversationList(conversations, modelCards, pending_conversation_ids);
    res.render('chat5_top', {
      conversations: listedConversations,
      filters: buildConversationFilters(listedConversations, sortedCategories),
      modelCardsUnavailable,
    });
  } catch (error) {
    logger.error('Failed to load Chat5 conversation list', {
      category: 'chat5', metadata: { errorName: error?.name || 'Error' },
    });
    return next(error);
  }
};

const DEFAULT_CONVERSATION = {
  _id: "NEW",
  title: "NEW",
  summary: "New conversation",
  category: "Chat5",
  tags: ["chat5"],
  messages: [],
  metadata: {
    contextPrompt: "",
    model: "gpt-6-astra",
    maxMessages: 999,
    startMessageId: null,
    maxAudioMessages: 3,
    tools: [],
    reasoning: "medium",
    mode: "standard",
    verbosity: "high",
    outputFormat: "text",
  },
  members: [],
};

exports.view_chat5 = async (req, res) => {
  const id = req.params.id;

  let conversation = undefined;
  let messages = [];
  let conversationSource = 'conversation5';
  let messageWindow = buildMessageWindow({
    conversation: DEFAULT_CONVERSATION,
    source: 'unsaved',
    initialStart: 0,
    initialEnd: 0,
    initialLimit: CHAT5_INITIAL_MESSAGE_LIMIT,
  });

  if (id === "NEW") {
    conversation = {
      ...DEFAULT_CONVERSATION,
      members: [req.user.name],
    };
    messages = [];
    conversationSource = 'unsaved';
  } else {
    const conversation5 = await Conversation5Model.findById(id);
    if (conversation5) {
      conversation = conversation5;
      conversationSource = 'conversation5';
      const initial = await loadInitialChat5Messages(conversation5);
      messages = initial.messages;
      messageWindow = initial.messageWindow;
    } else {
      const data = await conversationService.loadConversation(id);
      conversation = data.conv;
      messages = data.msg;
      conversationSource = data.source || 'conversation5';
      renderMessagesHtml(messages);
      messageWindow = buildMessageWindow({
        conversation,
        source: conversationSource,
        initialStart: 0,
        initialEnd: Array.isArray(messages) ? messages.length : 0,
        initialLimit: CHAT5_INITIAL_MESSAGE_LIMIT,
      });
    }
  }

  const trainingEntriesPromise = id !== 'NEW' && conversationSource === 'conversation5'
    ? trainingDataService.listEntriesForConversation(id)
    : Promise.resolve([]);
  const [templates, personalities, responseTypes, availableTools, trainingGroups, trainingEntries, quickSettings, models, canEditChatMessages] = await Promise.all([
    templateService.getTemplates(),
    ChatPersonalityModel.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }),
    ChatResponseTypeModel.find({ isActive: true }).sort({ sortOrder: 1, label: 1 }),
    toolManagerService.getAvailableTools(),
    trainingDataService.listGroupsWithStats({ includeInactive: false }),
    trainingEntriesPromise,
    quickSettingService.listForUser(req.user.name),
    listAvailableChatModels(),
    hasCapabilities(req.user, [WRITE], { roleModel: Role, roleCapabilityBundles: MIIEN_ROLE_CAPABILITY_BUNDLES }),
  ]);
  const ttsVoices = await loadTtsVoicesSafe();
  res.render("chat5_chat", {
    workHub: await chatHub.pageOptions(req.user, id, conversationSource),
    conversation: conversation || DEFAULT_CONVERSATION,
    canEditChatMessages,
    uploadOwnerId: String(req.user._id),
    uploadMediaEnabled: require('../services/localAi/gateway').config().media,
    messages,
    chat_models: models,
    templates,
    personalities,
    responseTypes,
    availableTools,
    conversationSource,
    messageWindow,
    ttsVoices,
    trainingGroups,
    trainingEntries,
    quickSettingOptions: quickSettings.map((setting) => serializeQuickSetting(setting, templates)),
    currentUser: req.user.name,
    trainingStatus: {
      success: req.query.training_success || '',
      error: req.query.training_error || '',
    },
  });
};

exports.view_chat5_voice = async (req, res) => {
  const id = req.params.id;

  let conversation = undefined;
  let messages = [];
  let conversationSource = 'conversation5';

  if (id === 'NEW') {
    conversation = null;
    conversationSource = 'unsaved';
  } else {
    const data = await conversationService.loadConversation(id);
    conversation = data.conv;
    messages = data.msg;
    conversationSource = data.source || 'conversation5';
  }

  const formattedMessages = Array.isArray(messages) ? messages.map((m) => {
    const msg = typeof m?.toObject === 'function' ? m.toObject({ depopulate: true }) : m;
    renderMessageHtml(msg);
    if (msg && msg._id && typeof msg._id !== 'string') {
      msg._id = msg._id.toString();
    }
    return msg;
  }) : [];

  const visibleMessages = formattedMessages.filter((m) => m && !m.hideFromBot && m.contentType !== 'audio' && extractVisibleText(m).length > 0);
  const recentMessages = visibleMessages.slice(-2);

  const conversationPayload = conversation
    ? (typeof conversation.toObject === 'function' ? conversation.toObject({ depopulate: true }) : conversation)
    : { ...DEFAULT_CONVERSATION, metadata: { ...DEFAULT_CONVERSATION.metadata } };
  if (conversationPayload._id && typeof conversationPayload._id !== 'string') {
    conversationPayload._id = conversationPayload._id.toString();
  }
  if (!conversationPayload.metadata) {
    conversationPayload.metadata = { ...DEFAULT_CONVERSATION.metadata };
  } else {
    conversationPayload.metadata = { ...DEFAULT_CONVERSATION.metadata, ...conversationPayload.metadata };
  }

  const models = await listAvailableChatModels();
  const ttsVoices = await loadTtsVoicesSafe();

  res.render('chat5_voice', {
    workHub: await chatHub.pageOptions(req.user, id, conversationSource),
    conversation: conversationPayload,
    messages: recentMessages,
    chat_models: models,
    conversationSource,
    ttsVoices,
  });
};

exports.post_chat5 = async (req, res) => {
  let id = req.params.id;
  const user_id = req.user.name;

  // If new conversation
  if (id === "NEW") {
    const c = await conversationService.createNewConversation(user_id, undefined, undefined, req[chatHub.validatedHub]);
    id = c._id.toString();
  }

  // Update settings
  const conv = await Conversation5Model.findById(id);
  const tools = utils.normalizeInputToArrayOfStrings(req.body.tools);
  conv.metadata.tools = tools;
  if (req.body.model && req.body.model.length > 0) {
    conv.metadata.model = req.body.model;
  }
  await conv.save();

  // Post to conversation
  await conversationService.postToConversationNew({
    conversationId: id,
    userId: user_id,
    messageContent: {
      text: req.body.prompt,
      image: null,
      audio: null,
      tts: null,
      transcript: null,
      revisedPrompt: null,
      imageQuality: null,
      toolOutput: null,
    },
    messageType: "text",
    generateAI: req.body.generate_ai && req.body.generate_ai === "on" ? true : false,
  });

  return res.redirect(303, `/chat5/chat/${id}`);
};

exports.changeChatMessage = async (req, res) => {
  const { id, messageId, action } = req.params;
  if (![id, messageId].every(value => /^[a-f0-9]{24}$/.test(value))
    || !['start', 'hide', 'show', 'remove'].includes(action)
    || Object.keys(req.query).length || Object.keys(req.body || {}).length) {
    return res.status(400).json({ error: 'Invalid message action.' });
  }
  try {
    const changed = await conversationService.changeChatMessage(id, req.user.name, messageId, action);
    if (!changed) return res.status(404).json({ error: 'Message not found in this conversation.' });

    const io = req.app.get('io');
    const room = io.to(io.conversationRoom(id));
    const payload = { conversationId: id, messageId, action };
    if (action === 'remove') room.emit('chat5-messages-removed', { conversationId: id, removedIds: [messageId] });
    else if (action === 'hide') room.emit('chat5-message-hidden', payload);
    else room.emit('chat5-message-changed', payload);
    return res.json(payload);
  } catch (error) {
    logger.error('Failed to apply Chat5 message action', {
      category: 'chat5', metadata: { action, errorName: error?.name || 'Error' },
    });
    return res.status(503).json({ error: 'Could not confirm the message change. Reload to check its current state.' });
  }
};
