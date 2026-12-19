const fs = require('fs');
const path = require('path');
const { validatedHub } = require('../../middleware/chat5WorkHub');
const context = require('./chat5_5context');
const logger = require('../../utils/logger');
const AsrApiService = require('../../services/asrApiService');
const { createSafeUploadName } = require('../../utils/safeFilePath');
const {
  renderMarkdownSafe,
  renderMessageHtml,
  renderMessagesHtml,
} = require('../../utils/chat5Markdown');

const asrApiService = new AsrApiService();

module.exports = async function registerChat5_5Handlers({
  io,
  socket,
  userName,
  principal
}) {
  const {
    models: {
      Conversation5Model,
      ChatPersonalityModel,
      ChatResponseTypeModel,
    },
    services: {
      messageService,
      conversationService,
      templateService,
      batchService,
      ttsService
    },
    helpers: {
      ProcessUploadedImage
    },
    TEMP_DIR
  } = context;

  const roomForUser = io.userRoom;
  const roomForConversation = io.conversationRoom;

  function notifyMembers(user, members, event, payload, { excludeCurrentSocket = true } = {}) {
    const list = Array.isArray(members) ? [...members] : [];
    if (list.indexOf(user) === -1) list.push(user);
    const rooms = list.map(roomForUser);
    if (excludeCurrentSocket) {
      socket.to(rooms).emit(event, payload);
    } else {
      io.to(rooms).emit(event, payload);
    }
  }

  const HISTORY_DEFAULT_DAYS = 30;
  const HISTORY_DEFAULT_LIMIT = 100;
  const HISTORY_MAX_LIMIT = 500;
  const MESSAGE_BATCH_DEFAULT_LIMIT = 25;
  const MESSAGE_BATCH_MAX_LIMIT = 250;
  const VOICE_MAX_BYTES = 12 * 1024 * 1024;

  function ensureDate(value) {
    if (value === null || value === undefined || value === '') return null;
    if (value instanceof Date) {
      return Number.isNaN(value.getTime()) ? null : value;
    }
    if (typeof value === 'number') {
      const asDate = new Date(value);
      return Number.isNaN(asDate.getTime()) ? null : asDate;
    }
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) return null;
      const direct = new Date(trimmed);
      if (!Number.isNaN(direct.getTime())) return direct;
      const parts = trimmed.split('-').map(part => parseInt(part, 10));
      if (parts.length === 3 && parts.every(part => !Number.isNaN(part))) {
        const parsed = new Date(parts[0], parts[1] - 1, parts[2]);
        if (!Number.isNaN(parsed.getTime())) return parsed;
      }
    }
    return null;
  }

  function ensureISOString(value) {
    const d = ensureDate(value);
    return d ? d.toISOString() : null;
  }

  function formatAsYMD(value) {
    const d = ensureDate(value);
    if (!d) return null;
    const year = d.getFullYear();
    const month = `${d.getMonth() + 1}`.padStart(2, '0');
    const day = `${d.getDate()}`.padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function clampLimit(value) {
    if (value === null || value === undefined) return HISTORY_DEFAULT_LIMIT;
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) return HISTORY_DEFAULT_LIMIT;
    return Math.min(Math.floor(num), HISTORY_MAX_LIMIT);
  }

  function parseTagsValue(value) {
    if (Array.isArray(value)) {
      const cleaned = value.map(v => (typeof v === 'string' ? v.trim() : '')).filter(v => v.length > 0);
      return [...new Set(cleaned)];
    }
    if (typeof value === 'string') {
      const parts = value.split(',').map(part => part.trim()).filter(part => part.length > 0);
      return [...new Set(parts)];
    }
    return [];
  }

  function computeCategoryOrder(conversations) {
    const map = new Map();
    for (const conv of conversations) {
      const ts = typeof conv.updatedAtMs === 'number' ? conv.updatedAtMs : null;
      if (ts === null) continue;
      const category = conv.category && typeof conv.category === 'string' && conv.category.length > 0 ? conv.category : 'Uncategorized';
      if (!map.has(category)) {
        map.set(category, []);
      }
      const arr = map.get(category);
      if (arr.length < 5) {
        arr.push(ts);
      }
    }
    const entries = [];
    for (const [category, tsList] of map.entries()) {
      if (!tsList.length) continue;
      const avg = tsList.reduce((sum, ts) => sum + ts, 0) / tsList.length;
      entries.push({ category, avg });
    }
    entries.sort((a, b) => b.avg - a.avg);
    return entries.map(entry => entry.category);
  }

  function isPlainObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  function pushAdjustment(adjustments, field, message, severity = 'warning') {
    adjustments.push({ field, message, severity });
  }

  function normalizeStringOption(value, fallback, field, adjustments, { allowEmpty = false } = {}) {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed.length === 0 && !allowEmpty) {
        pushAdjustment(adjustments, field, `Empty string provided; using default (${fallback || 'empty string'}).`, 'info');
        return fallback;
      }
      return trimmed;
    }
    if (value === undefined) {
      pushAdjustment(adjustments, field, `Missing value; using default (${fallback || 'empty string'}).`, 'info');
      return fallback;
    }
    if (value === null) {
      pushAdjustment(adjustments, field, `Null provided; using default (${fallback || 'empty string'}).`, 'warning');
      return fallback;
    }
    pushAdjustment(adjustments, field, `Unsupported type "${typeof value}"; using default (${fallback || 'empty string'}).`, 'warning');
    return fallback;
  }

  function normalizePositiveIntOption(value, fallback, field, adjustments) {
    if (value === undefined || value === null || value === '') {
      pushAdjustment(adjustments, field, `Missing value; using default (${fallback}).`, 'info');
      return fallback;
    }
    const parsed = parseInt(value, 10);
    if (Number.isNaN(parsed) || parsed <= 0) {
      pushAdjustment(adjustments, field, `Invalid number "${value}"; using default (${fallback}).`, 'warning');
      return fallback;
    }
    return parsed;
  }

  function normalizeArrayOfStringsOption(value, field, adjustments) {
    if (value === undefined) return [];
    let list = [];
    if (Array.isArray(value)) {
      list = value;
    } else if (typeof value === 'string') {
      list = value.split(/[,\\s]+/);
      pushAdjustment(adjustments, field, 'Converted string input to list by splitting on commas/whitespace.', 'info');
    } else {
      pushAdjustment(adjustments, field, `Unsupported type "${typeof value}"; defaulting to empty array.`, 'warning');
      return [];
    }
    const cleaned = list
      .map(entry => (typeof entry === 'string' ? entry.trim() : ''))
      .filter(entry => entry.length > 0);
    if (cleaned.length < list.length) {
      pushAdjustment(adjustments, field, 'Removed blank or invalid entries.', 'warning');
    }
    return [...new Set(cleaned)];
  }

  function respondWithError(baseEvent, message, { ack, details, adjustments, code, promptSaved, conversationId } = {}) {
    const payload = { ok: false, message };
    if (details) payload.details = details;
    if (code) payload.code = code;
    if (promptSaved !== undefined) payload.promptSaved = promptSaved;
    if (conversationId) payload.conversationId = conversationId;
    if (adjustments && adjustments.length > 0) payload.adjustments = adjustments;
    if (typeof ack === 'function') {
      ack(payload);
    } else if (baseEvent) {
      socket.emit(`${baseEvent}:error`, payload);
    } else {
      socket.emit('chat5-error', payload);
    }
  }

  function emitAdjustments(baseEvent, adjustments, extra = {}) {
    if (!baseEvent || !Array.isArray(adjustments) || adjustments.length === 0) return;
    socket.emit(`${baseEvent}:adjustments`, { adjustments, ...extra });
  }

  function sanitizeChatSettings(rawSettings, adjustments) {
    let settings = rawSettings;
    if (!isPlainObject(settings)) {
      pushAdjustment(adjustments, 'settings', 'Settings missing or not an object; using defaults.', 'warning');
      settings = {};
    }
    const maxMessages = normalizePositiveIntOption(settings.maxMessages, 999, 'settings.maxMessages', adjustments);
    const contextPrompt = normalizeStringOption(settings.context, '', 'settings.context', adjustments, { allowEmpty: true });
    const model = normalizeStringOption(settings.model, 'gpt-5.6-luna', 'settings.model', adjustments);
    const reasoning = normalizeStringOption(settings.reasoning, 'medium', 'settings.reasoning', adjustments);
    let mode = normalizeStringOption(settings.mode, 'standard', 'settings.mode', adjustments);
    if (mode !== 'standard' && mode !== 'pro') {
      pushAdjustment(adjustments, 'settings.mode', `Unsupported reasoning mode "${mode}"; using standard.`, 'warning');
      mode = 'standard';
    }
    const verbosity = normalizeStringOption(settings.verbosity, 'medium', 'settings.verbosity', adjustments);
    const outputFormat = normalizeStringOption(settings.outputFormat, 'text', 'settings.outputFormat', adjustments);
    const title = normalizeStringOption(settings.title, 'NEW', 'settings.title', adjustments);
    const category = normalizeStringOption(settings.category, 'Chat5', 'settings.category', adjustments);
    let tags = normalizeArrayOfStringsOption(settings.tags, 'settings.tags', adjustments);
    if (tags.length === 0) {
      tags = ['chat5'];
      pushAdjustment(adjustments, 'settings.tags', 'Tags missing; defaulted to ["chat5"].', 'info');
    }
    let members = normalizeArrayOfStringsOption(settings.members, 'settings.members', adjustments);
    if (members.length === 0) {
      pushAdjustment(adjustments, 'settings.members', 'Members missing; defaulted to requester.', 'info');
    }
    const tools = normalizeArrayOfStringsOption(settings.tools, 'settings.tools', adjustments);

    return {
      settingParams: {
        contextPrompt,
        model,
        maxMessages,
        maxAudioMessages: 3,
        tools,
        reasoning,
        mode,
        verbosity,
        outputFormat,
      },
      conversationParams: {
        title,
        category,
        tags,
        members,
      },
    };
  }

  function normalizeBooleanOption(value, defaultValue, field, adjustments) {
    if (value === undefined) {
      pushAdjustment(adjustments, field, `Missing value; using default (${defaultValue}).`, 'info');
      return defaultValue;
    }
    if (value === null) {
      pushAdjustment(adjustments, field, `Null provided; using default (${defaultValue}).`, 'warning');
      return defaultValue;
    }
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
      if (['false', '0', 'no', 'off'].includes(normalized)) return false;
      pushAdjustment(adjustments, field, `Unrecognised string "${value}"; using default (${defaultValue}).`, 'warning');
      return defaultValue;
    }
    if (typeof value === 'number') {
      if (value === 1) return true;
      if (value === 0) return false;
    }
    pushAdjustment(adjustments, field, `Unsupported value type "${typeof value}"; using default (${defaultValue}).`, 'warning');
    return defaultValue;
  }

  function normalizeLimitOption(value, adjustments) {
    if (value === undefined) {
      pushAdjustment(adjustments, 'limit', `Missing limit; using default (${HISTORY_DEFAULT_LIMIT}).`, 'info');
      return HISTORY_DEFAULT_LIMIT;
    }
    if (value === null || value === '') {
      pushAdjustment(adjustments, 'limit', `Empty limit; using default (${HISTORY_DEFAULT_LIMIT}).`, 'warning');
      return HISTORY_DEFAULT_LIMIT;
    }
    const numeric = Number(value);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      pushAdjustment(adjustments, 'limit', `Invalid limit "${value}"; using default (${HISTORY_DEFAULT_LIMIT}).`, 'warning');
      return HISTORY_DEFAULT_LIMIT;
    }
    if (numeric > HISTORY_MAX_LIMIT) {
      pushAdjustment(adjustments, 'limit', `Limit ${numeric} exceeds max ${HISTORY_MAX_LIMIT}; capping value.`, 'warning');
    }
    return clampLimit(numeric);
  }

  function normalizeMessageBatchLimit(value, adjustments) {
    if (value === undefined || value === null || value === '') {
      return MESSAGE_BATCH_DEFAULT_LIMIT;
    }
    const numeric = Number(value);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      pushAdjustment(adjustments, 'limit', `Invalid message batch limit "${value}"; using default (${MESSAGE_BATCH_DEFAULT_LIMIT}).`, 'warning');
      return MESSAGE_BATCH_DEFAULT_LIMIT;
    }
    if (numeric > MESSAGE_BATCH_MAX_LIMIT) {
      pushAdjustment(adjustments, 'limit', `Message batch limit ${numeric} exceeds max ${MESSAGE_BATCH_MAX_LIMIT}; capping value.`, 'warning');
    }
    return Math.min(Math.floor(numeric), MESSAGE_BATCH_MAX_LIMIT);
  }

  function normalizeMessageIndex(value, fallback, max, field, adjustments) {
    if (value === undefined || value === null || value === '') {
      return fallback;
    }
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) {
      pushAdjustment(adjustments, field, `Invalid index "${value}"; using ${fallback}.`, 'warning');
      return fallback;
    }
    return Math.max(0, Math.min(Math.floor(numeric), max));
  }

  function serializeChat5Message(message) {
    if (!message) return null;
    const output = typeof message.toObject === 'function'
      ? message.toObject({ depopulate: true })
      : JSON.parse(JSON.stringify(message));
    if (output._id && typeof output._id !== 'string') {
      output._id = output._id.toString();
    }
    if (output.timestamp instanceof Date) {
      output.timestamp = output.timestamp.toISOString();
    }
    if (!Array.isArray(output.tags)) {
      output.tags = [];
    }
    if (!output.content || typeof output.content !== 'object') {
      output.content = {};
    }
    return renderMessageHtml(output);
  }

  function normalizeConversationIds(value, adjustments) {
    if (value === undefined) {
      pushAdjustment(adjustments, 'conversationIds', 'No conversationIds provided; using full search.', 'info');
      return [];
    }
    let list = [];
    if (Array.isArray(value)) {
      list = value;
    } else if (typeof value === 'string') {
      list = value.split(/[,\\s]+/);
      pushAdjustment(adjustments, 'conversationIds', 'Parsed conversationIds from string input.', 'info');
    } else {
      pushAdjustment(adjustments, 'conversationIds', `Unsupported conversationIds type "${typeof value}"; ignoring filter.`, 'warning');
      return [];
    }
    const cleaned = [];
    for (const entry of list) {
      if (entry === null || entry === undefined) continue;
      const trimmed = entry.toString().trim();
      if (trimmed.length === 0) continue;
      cleaned.push(trimmed);
    }
    if (cleaned.length === 0 && list.length > 0) {
      pushAdjustment(adjustments, 'conversationIds', 'Conversation ID filter contained only empty values; ignoring filter.', 'warning');
    }
    if (cleaned.length < list.length) {
      pushAdjustment(adjustments, 'conversationIds', 'Some conversation IDs were blank or invalid and have been removed.', 'warning');
    }
    return [...new Set(cleaned)];
  }

  ///////////////////////////////////
  //----- Conversation rooms ------//
  // Join/Leave conversation room  //
  socket.on('chat5-joinConversation', async (raw) => {
    const eventName = 'chat5-joinConversation';
    const adjustments = [];
    try {
      if (!isPlainObject(raw)) {
        respondWithError(eventName, 'Invalid payload for joinConversation.');
        return;
      }
      const conversationId = normalizeStringOption(raw.conversationId, '', 'conversationId', adjustments);
      if (!conversationId) {
        respondWithError(eventName, 'Conversation ID is required to join.', { adjustments });
        return;
      }
      socket.join(roomForConversation(conversationId));
      emitAdjustments(eventName, adjustments, { conversationId });
    } catch (error) {
      logger.error('Failed to join conversation room', error);
      respondWithError(eventName, 'Failed to join conversation.', { details: error.message, adjustments });
    }
  });
  socket.on('chat5-leaveConversation', async (raw) => {
    const eventName = 'chat5-leaveConversation';
    const adjustments = [];
    try {
      if (!isPlainObject(raw)) {
        respondWithError(eventName, 'Invalid payload for leaveConversation.');
        return;
      }
      const conversationId = normalizeStringOption(raw.conversationId, '', 'conversationId', adjustments);
      if (!conversationId) {
        respondWithError(eventName, 'Conversation ID is required to leave.', { adjustments });
        return;
      }
      socket.leave(roomForConversation(conversationId));
      emitAdjustments(eventName, adjustments, { conversationId });
    } catch (error) {
      logger.error('Failed to leave conversation room', error);
      respondWithError(eventName, 'Failed to leave conversation.', { details: error.message, adjustments });
    }
  });

  socket.on('chat5-load-messages', async (raw = {}, ack) => {
    const eventName = 'chat5-load-messages';
    const adjustments = [];
    try {
      if (!isPlainObject(raw)) {
        respondWithError(eventName, 'Invalid payload for load-messages.', { ack });
        return;
      }

      const conversationId = normalizeStringOption(raw.conversationId || raw.conversation_id, '', 'conversationId', adjustments);
      if (!conversationId || conversationId === 'NEW') {
        respondWithError(eventName, 'An existing conversationId is required.', { ack, adjustments });
        return;
      }

      const conversation = await Conversation5Model.findById(conversationId);
      if (!conversation) {
        respondWithError(eventName, 'Conversation not found or not stored in chat5 format.', { ack, adjustments });
        return;
      }

      const messageIds = Array.isArray(conversation.messages)
        ? conversation.messages.map((id) => id.toString())
        : [];
      const total = messageIds.length;
      const beforeIndex = normalizeMessageIndex(raw.beforeIndex, total, total, 'beforeIndex', adjustments);
      const limit = normalizeMessageBatchLimit(raw.limit, adjustments);
      const loadAll = normalizeBooleanOption(raw.loadAll, false, 'loadAll', adjustments);
      const endIndex = beforeIndex;
      const startIndex = loadAll ? 0 : Math.max(0, endIndex - limit);
      const selectedIds = startIndex < endIndex ? messageIds.slice(startIndex, endIndex) : [];
      const messages = selectedIds.length > 0
        ? await messageService.loadMessagesInNewFormat(selectedIds, true)
        : [];
      renderMessagesHtml(messages);

      const payload = {
        ok: true,
        conversationId,
        messages: messages.map(serializeChat5Message).filter(Boolean),
        meta: {
          total,
          startIndex,
          endIndex,
          count: messages.length,
          hasMoreOlder: startIndex > 0,
          limit,
          loadAll,
          adjustments,
        },
      };

      if (typeof ack === 'function') {
        ack(payload);
      } else {
        socket.emit('chat5-load-messages:result', payload);
      }
    } catch (error) {
      logger.error('Failed to load chat5 message slice', error);
      respondWithError(eventName, 'Failed to load older messages.', { ack, details: error.message, adjustments });
    }
  });

  ////////////////////////////
  //----- Upload text ------//
  // Append to conversation //
  socket.on('chat5-history-range', async (payload = {}, ack) => {
    const request = (payload && typeof payload === 'object') ? payload : {};
    const adjustments = [];
    const now = new Date();
    let endDate = ensureDate(request.end);
    if (!endDate) {
      if (request.end !== undefined) {
        pushAdjustment(adjustments, 'end', 'End date was invalid; using current time.', 'warning');
      } else {
        pushAdjustment(adjustments, 'end', 'End date missing; using current time.', 'info');
      }
      endDate = now;
    }
    let startDate = ensureDate(request.start);
    if (!startDate) {
      if (request.start !== undefined) {
        pushAdjustment(adjustments, 'start', `Start date was invalid; using ${HISTORY_DEFAULT_DAYS}-day look-back window.`, 'warning');
      } else {
        pushAdjustment(adjustments, 'start', `Start date missing; using ${HISTORY_DEFAULT_DAYS}-day look-back window.`, 'info');
      }
      startDate = new Date(endDate.getTime() - HISTORY_DEFAULT_DAYS * 24 * 60 * 60 * 1000);
    }
    if (startDate > endDate) {
      const tmp = startDate;
      startDate = endDate;
      endDate = tmp;
      pushAdjustment(adjustments, 'start', 'Start date was after end date; values swapped.', 'warning');
    }
    const includeMessages = normalizeBooleanOption(request.includeMessages, false, 'includeMessages', adjustments);
    const includeLegacy = normalizeBooleanOption(request.includeLegacy, true, 'includeLegacy', adjustments);
    const matchIdsOnly = normalizeBooleanOption(request.matchIdsOnly, false, 'matchIdsOnly', adjustments);
    const limit = normalizeLimitOption(request.limit, adjustments);
    const conversationIds = normalizeConversationIds(request.conversationIds, adjustments);
    const conversationIdSet = new Set(conversationIds);

    if (matchIdsOnly && conversationIds.length === 0) {
      pushAdjustment(adjustments, 'matchIdsOnly', 'matchIdsOnly requested but no conversationIds supplied; falling back to range search.', 'warning');
    }

    try {
      const newQuery = { members: userName };
      if (conversationIds.length > 0) {
        newQuery._id = { $in: conversationIds };
      }
      if (!matchIdsOnly) {
        newQuery.updatedAt = { $gte: startDate, $lte: endDate };
      }

      const modernDocs = await Conversation5Model.find(newQuery).sort({ updatedAt: -1 }).exec();
      const modernFormatted = [];
      for (const doc of modernDocs) {
        const raw = doc.toObject();
        const updated = ensureDate(raw.updatedAt) || ensureDate(raw.createdAt) || new Date();
        const createdAt = ensureISOString(raw.createdAt);
        const metadata = raw.metadata ? JSON.parse(JSON.stringify(raw.metadata)) : {};
        const tags = parseTagsValue(raw.tags);
        const members = Array.isArray(raw.members) ? raw.members.map(m => (typeof m === 'string' ? m : '')).filter(m => m.length > 0) : [];
        const messageIds = Array.isArray(raw.messages) ? raw.messages.map(id => id.toString()) : [];
        const conversation = {
          id: raw._id.toString(),
          title: raw.title,
          summary: raw.summary || '',
          category: raw.category || null,
          tags,
          metadata,
          members,
          messageIds,
          messageCount: messageIds.length,
          updatedAt: updated.toISOString(),
          updatedAtMs: updated.getTime(),
          createdAt,
          source: 'conversation5',
        };
        if (includeMessages && messageIds.length > 0) {
          const messages = await messageService.loadMessagesInNewFormat(messageIds, true);
          conversation.messages = messages.map((msg) => {
            const timestamp = ensureDate(msg.timestamp);
            return {
              id: msg._id.toString(),
              role: msg.user_id === 'bot' ? 'assistant' : 'user',
              type: msg.contentType,
              content: {
                text: msg.content ? msg.content.text || null : null,
                image: msg.content ? msg.content.image || null : null,
                audio: msg.content ? msg.content.audio || null : null,
                tts: msg.content ? msg.content.tts || null : null,
                transcript: msg.content ? msg.content.transcript || null : null,
                revisedPrompt: msg.content ? msg.content.revisedPrompt || null : null,
                imageQuality: msg.content ? msg.content.imageQuality || null : null,
                toolOutput: msg.content ? msg.content.toolOutput || null : null,
              },
              timestamp: timestamp ? timestamp.toISOString() : null,
              timestampMs: timestamp ? timestamp.getTime() : null,
              hideFromBot: !!msg.hideFromBot,
            };
          });
        }
        modernFormatted.push(conversation);
      }

      let legacyFormatted = [];
      if (includeLegacy) {
        const startStr = formatAsYMD(startDate);
        const endStr = formatAsYMD(endDate);
        let legacyEntries = await conversationService.getInRange(userName, startStr, endStr);
        if (!Array.isArray(legacyEntries)) {
          legacyEntries = [];
        }
        if (conversationIds.length > 0) {
          legacyEntries = legacyEntries.filter(entry => conversationIdSet.has(entry._id.toString()));
        }
        legacyFormatted = legacyEntries.map((entry) => {
          const updated = ensureDate(entry.updated_date) || new Date();
          const tags = parseTagsValue(entry.tags);
          const response = {
            id: entry._id.toString(),
            title: entry.title,
            summary: entry.summary || '',
            category: entry.category || null,
            tags,
            metadata: null,
            members: [],
            messageIds: [],
            messageCount: Array.isArray(entry.messages) ? entry.messages.length : 0,
            updatedAt: updated.toISOString(),
            updatedAtMs: updated.getTime(),
            createdAt: null,
            source: 'conversation4',
            legacy: true,
          };
          if (includeMessages && Array.isArray(entry.messages)) {
            response.messages = entry.messages.map((msg, index) => ({
              id: `${entry._id}-${index}`,
              role: msg.role || 'user',
              type: 'text',
              content: {
                text: msg.text || null,
                html: msg.html || null,
                images: Array.isArray(msg.images) ? msg.images : [],
              },
              timestamp: null,
              timestampMs: null,
              hideFromBot: false,
            }));
          }
          return response;
        });
      }

      const combinedAll = [...modernFormatted, ...legacyFormatted].sort((a, b) => {
        const aTs = typeof a.updatedAtMs === 'number' ? a.updatedAtMs : 0;
        const bTs = typeof b.updatedAtMs === 'number' ? b.updatedAtMs : 0;
        return bTs - aTs;
      });

      const totalMatches = combinedAll.length;
      const categories = computeCategoryOrder(combinedAll);
      let trimmed = combinedAll;
      let hasMore = false;
      if (combinedAll.length > limit) {
        trimmed = combinedAll.slice(0, limit);
        hasMore = true;
      }

      const pendingConversationIds = await conversationService.fetchPending();
      const responsePayload = {
        ok: true,
        conversations: trimmed,
        meta: {
          total: totalMatches,
          hasMore,
          limit,
          nextCursor: hasMore && trimmed.length > 0 ? trimmed[trimmed.length - 1].updatedAt : null,
          start: ensureISOString(startDate),
          end: ensureISOString(endDate),
          includeMessages,
          includeLegacy,
          matchIdsOnly,
          pendingConversationIds,
          categoryOrder: categories,
          counts: {
            modern: modernFormatted.length,
            legacy: legacyFormatted.length,
          },
          adjustments,
          sanitizedRequest: {
            start: ensureISOString(startDate),
            end: ensureISOString(endDate),
            includeMessages,
            includeLegacy,
            matchIdsOnly,
            limit,
            conversationIds,
          },
        },
      };

      if (typeof ack === 'function') {
        ack(responsePayload);
      } else {
        socket.emit('chat5-history-range:result', responsePayload);
      }
    } catch (error) {
      logger.error('chat5-history-range failed', error);
      const errPayload = {
        ok: false,
        message: 'Failed to load conversation history.',
        details: error.message,
        adjustments,
      };
      if (typeof ack === 'function') {
        ack(errPayload);
      } else {
        socket.emit('chat5-history-range:error', errPayload);
      }
    }
  });

  socket.on('chat5-append', async (raw, ack) => {
    const eventName = 'chat5-append';
    const adjustments = [];
    let acknowledged = false;
    try {
      if (!isPlainObject(raw)) {
        respondWithError(eventName, 'Invalid payload for append.', { ack });
        return;
      }

      let conversationId = normalizeStringOption(raw.conversation_id, 'NEW', 'conversation_id', adjustments);
      if (conversationId.toUpperCase() === 'NEW') {
        if (conversationId !== 'NEW') {
          pushAdjustment(adjustments, 'conversation_id', 'Normalised conversation ID to "NEW".', 'info');
        }
        conversationId = 'NEW';
      }

      let prompt = '';
      if (raw.prompt === undefined || raw.prompt === null) {
        prompt = '';
      } else if (typeof raw.prompt === 'string') {
        prompt = raw.prompt;
      } else {
        pushAdjustment(adjustments, 'prompt', 'Prompt must be a string; ignoring provided value.', 'warning');
      }
      const hasPrompt = prompt.trim().length > 0;

      const generateResponse = normalizeBooleanOption(raw.response, false, 'response', adjustments);
      const { settingParams, conversationParams } = sanitizeChatSettings(raw.settings, adjustments);
      conversationParams.members = [...new Set([...conversationParams.members, userName])];
      let messageUserId = userName;
      if (raw.user_id !== undefined) {
        const requestedUserId = normalizeStringOption(raw.user_id, userName, 'user_id', adjustments);
        if (requestedUserId.toLowerCase() === 'bot') {
          messageUserId = 'bot';
        } else if (requestedUserId !== userName) {
          pushAdjustment(adjustments, 'user_id', 'Only the "bot" user_id override is allowed; using requester.', 'warning');
        }
      }

      let createdNewConversation = false;
      if (conversationId === 'NEW') {
        const created = await conversationService.createNewConversation(userName, settingParams, conversationParams, raw[validatedHub]);
        conversationId = created._id.toString();
        createdNewConversation = true;
      }

      const convRoom = roomForConversation(conversationId);
      const messageContent = hasPrompt ? {
        text: prompt,
        image: null,
        audio: null,
        tts: null,
        transcript: null,
        revisedPrompt: null,
        imageQuality: null,
        toolOutput: null,
      } : null;

      const { userMessage, aiMessages = [], completionWindow } = await conversationService.postToConversationNew({
        conversationId,
        userId: messageUserId,
        requestPrincipal: principal,
        messageContent,
        messageType: hasPrompt ? "text" : null,
        generateAI: generateResponse,
        completionWindow: require('../../utils/openaiCompletionWindow').normalizeCompletionWindow(raw.completionWindow),
        s: settingParams,
        c: conversationParams,
      });

      const outgoing = [];
      if (userMessage) outgoing.push(userMessage);
      if (Array.isArray(aiMessages) && aiMessages.length > 0) outgoing.push(...aiMessages);

      if (outgoing.length > 0) {
        const clientMessages = outgoing.map(serializeChat5Message).filter(Boolean);
        if (createdNewConversation) {
          socket.emit('chat5-messages', { id: conversationId, messages: clientMessages });
        } else {
          io.to(convRoom).emit('chat5-messages', { id: conversationId, messages: clientMessages });
        }
      }

      notifyMembers(userName, conversationParams.members, 'chat5-notice', { id: conversationId, title: conversationParams.title }, { excludeCurrentSocket: true });

      emitAdjustments(eventName, adjustments, { conversationId, createdNewConversation });
      if (typeof ack === 'function') {
        acknowledged = true;
        ack({ ok: true, conversationId, promptSaved: Boolean(userMessage),
          ...(completionWindow ? { completionWindow } : {}),
        });
      }
      if (conversationParams.title === 'NEW') {
        try {
          const title = await conversationService.generateTitle(conversationId);
          io.to(convRoom).emit('chat5-generatetitle-done', { title });
        } catch (error) {
          logger.warning('Chat5 message saved but automatic title generation failed', {
            category: 'chat5', metadata: require('../../utils/upstreamErrorMetadata').upstreamErrorMetadata(error),
          });
        }
      }

    } catch (error) {
      const validation = error instanceof require('../../utils/chatInputError').ChatInputError;
      const saved = Array.isArray(error.savedUserMessages) ? error.savedUserMessages : [];
      if (saved.length && error.conversationId) {
        socket.emit('chat5-messages', { id: error.conversationId, messages: saved.map(serializeChat5Message).filter(Boolean) });
      }
      if (!validation) logger.error('Failed to append chat5 message', {
        category: 'chat5', metadata: { ...require('../../utils/upstreamErrorMetadata').upstreamErrorMetadata(error), promptSaved: saved.length > 0 },
      });
      const message = validation ? error.message : saved.length
        ? 'Your message was saved, but the response failed. Retry the response without sending the prompt again.'
        : 'Failed to append message to conversation.';
      if (!acknowledged) respondWithError(eventName, message, { ack, adjustments, code: validation ? error.code : 'chat_append_failed',
        promptSaved: saved.length > 0, conversationId: error.conversationId });
    }
  });

  socket.on('chat5-tts-voices', async (raw = {}, ack) => {
    const eventName = 'chat5-tts-voices';
    try {
      const refresh = Boolean(raw?.refresh);
      const { voices, defaultVoiceId, lastUpdated, lastError } = await ttsService.getVoices({ forceRefresh: refresh });
      const payload = {
        ok: true,
        voices,
        defaultVoiceId,
        lastUpdated,
        lastError: lastError || null,
      };
      if (typeof ack === 'function') {
        ack(payload);
      } else {
        socket.emit(`${eventName}:result`, payload);
      }
    } catch (error) {
      logger.error('Failed to load TTS voices', error);
      const message = error?.message || 'Unable to load TTS voices.';
      if (typeof ack === 'function') {
        ack({ ok: false, message });
      } else {
        socket.emit(`${eventName}:error`, { ok: false, message });
      }
    }
  });

  socket.on('chat5-tts', async (raw, ack) => {
    const eventName = 'chat5-tts';
    const adjustments = [];
    try {
      if (!isPlainObject(raw)) {
        respondWithError(eventName, 'Invalid payload for TTS request.', { ack });
        return;
      }

      let conversationId = normalizeStringOption(raw.conversation_id || raw.conversationId, 'NEW', 'conversation_id', adjustments);
      if (!conversationId) {
        conversationId = 'NEW';
      }

      const prompt = typeof raw.prompt === 'string' ? raw.prompt.trim() : '';
      if (!prompt) {
        respondWithError(eventName, 'Please provide text to synthesize.', { ack, adjustments });
        return;
      }
      const voiceId = normalizeStringOption(raw.voiceId ?? raw.voice_id, '', 'voice_id', adjustments);

      const { settingParams, conversationParams } = sanitizeChatSettings(raw.settings || {}, adjustments);
      conversationParams.members = [...new Set([...conversationParams.members, userName])];

      let createdNewConversation = false;
      if (conversationId === 'NEW') {
        const created = await conversationService.createNewConversation(userName, settingParams, conversationParams, raw[validatedHub]);
        conversationId = created._id.toString();
        createdNewConversation = true;
      }

      const conversation = await Conversation5Model.findById(conversationId);
      if (!conversation) {
        respondWithError(eventName, 'Conversation not found.', { ack, adjustments });
        return;
      }

      if (!Array.isArray(conversation.members)) {
        conversation.members = [];
      }
      if (conversation.members.indexOf(userName) === -1) {
        conversation.members.push(userName);
      }
      conversation.metadata = {
        ...conversation.metadata,
        ...(settingParams || {}),
      };

      const { fileName, format } = await ttsService.synthesize({
        text: prompt,
        voiceId,
        format: 'wav',
      });

      const messageContent = {
        text: null,
        image: null,
        audio: null,
        tts: fileName,
        transcript: prompt,
        revisedPrompt: null,
        imageQuality: null,
        toolOutput: null,
      };

      const msg = await messageService.createMessageNew({
        userId: userName,
        content: messageContent,
        contentType: 'audio',
        category: conversation.category,
        tags: conversation.tags,
        hideFromBot: true,
        conversationId,
      });
      conversation.messages.push(msg._id.toString());
      conversation.updatedAt = new Date();
      await conversation.save();

      const outgoing = [msg];
      const clientMessages = outgoing.map(serializeChat5Message).filter(Boolean);
      const convRoom = roomForConversation(conversationId);
      if (createdNewConversation) {
        socket.emit('chat5-messages', { id: conversationId, messages: clientMessages });
      } else {
        io.to(convRoom).emit('chat5-messages', { id: conversationId, messages: clientMessages });
      }

      emitAdjustments(eventName, adjustments, { conversationId, voiceId: voiceId || null });
      if (typeof ack === 'function') {
        ack({
          ok: true,
          conversationId,
          messageId: msg._id.toString(),
          fileName,
          format,
          voiceId: voiceId || null,
        });
      }
    } catch (error) {
      logger.error('Failed to generate TTS message', error);
      respondWithError(eventName, 'Failed to generate TTS audio.', { ack, details: error.message, adjustments });
    }
  });

  socket.on('chat5-transcribe-audio', async (raw = {}, ack) => {
    const eventName = 'chat5-transcribe-audio';
    const adjustments = [];
    try {
      if (!isPlainObject(raw)) {
        respondWithError(eventName, 'Invalid payload for audio transcription.', { ack });
        return;
      }

      const conversationId = typeof raw.conversation_id === 'string' && raw.conversation_id.trim()
        ? raw.conversation_id.trim()
        : (typeof raw.conversationId === 'string' ? raw.conversationId.trim() : '');
      const providedName = normalizeStringOption(raw.name, '', 'name', adjustments, { allowEmpty: true });
      const fileName = providedName || `chat5_voice_${Date.now()}.webm`;
      const mimeType = normalizeStringOption(raw.mimetype ?? raw.mimeType, 'audio/webm', 'mimetype', adjustments);

      let fileBuffer = null;
      const bufferInput = raw.buffer;
      if (Buffer.isBuffer(bufferInput)) {
        fileBuffer = bufferInput;
      } else if (bufferInput instanceof ArrayBuffer) {
        fileBuffer = Buffer.from(new Uint8Array(bufferInput));
      } else if (ArrayBuffer.isView(bufferInput)) {
        fileBuffer = Buffer.from(bufferInput.buffer, bufferInput.byteOffset, bufferInput.byteLength);
      } else if (typeof bufferInput === 'string') {
        try {
          fileBuffer = Buffer.from(bufferInput, 'base64');
          pushAdjustment(adjustments, 'buffer', 'Decoded base64 string into binary buffer.', 'info');
        } catch (err) {
          logger.error('Failed to decode base64 audio buffer', err);
          respondWithError(eventName, 'Invalid base64 audio data.', { ack, adjustments });
          return;
        }
      }

      if (!fileBuffer || fileBuffer.length === 0) {
        respondWithError(eventName, 'Audio data is required for transcription.', { ack, adjustments });
        return;
      }

      if (fileBuffer.length > VOICE_MAX_BYTES) {
        const sizeMb = (fileBuffer.length / (1024 * 1024)).toFixed(1);
        const maxMb = (VOICE_MAX_BYTES / (1024 * 1024)).toFixed(1);
        respondWithError(eventName, `Audio clip is too large (${sizeMb}MB). Max allowed is ${maxMb}MB.`, { ack, adjustments });
        return;
      }

      const options = isPlainObject(raw.options) ? raw.options : {};
      const { data, request } = await asrApiService.transcribeBuffer({
        buffer: fileBuffer,
        originalName: fileName,
        mimetype: mimeType,
        options,
      });

      const text = typeof data?.text === 'string' ? data.text.trim() : '';
      const payload = {
        ok: true,
        text,
        language: data?.language || null,
        duration: typeof data?.duration === 'number' ? data.duration : null,
        request,
      };

      logger.notice('Voice input transcribed for chat5', {
        category: 'chat5_voice',
        metadata: {
          conversationId: conversationId || null,
          fileName,
          fileSize: fileBuffer.length,
          language: payload.language,
          duration: payload.duration,
          textLength: text.length,
        },
      });

      if (typeof ack === 'function') {
        ack(payload);
      } else {
        socket.emit('chat5-transcribe-audio:result', payload);
      }
      emitAdjustments(eventName, adjustments, { conversationId: conversationId || null });
    } catch (error) {
      logger.error('Failed to transcribe audio for chat5', error);
      respondWithError(eventName, 'Unable to transcribe audio.', { ack, details: error.message, adjustments });
    }
  });

  socket.on('chat5-draftprompt', async (raw, ack) => {
    const eventName = 'chat5-draftprompt';
    const adjustments = [];
    try {
      if (!isPlainObject(raw)) {
        respondWithError(eventName, 'Invalid payload for draft prompt.', { ack });
        return;
      }

      const conversationId = normalizeStringOption(raw.conversationId || raw.conversation_id, '', 'conversationId', adjustments);
      if (!conversationId || conversationId === 'NEW') {
        respondWithError(eventName, 'Drafting requires an existing conversation.', { ack, adjustments });
        return;
      }

      const personalityId = normalizeStringOption(raw.personalityId, '', 'personalityId', adjustments);
      const responseTypeId = normalizeStringOption(raw.responseTypeId, '', 'responseTypeId', adjustments);
      if (!personalityId || !responseTypeId) {
        respondWithError(eventName, 'Please select a personality and response type.', { ack, adjustments });
        return;
      }

      const [personality, responseType] = await Promise.all([
        ChatPersonalityModel.findById(personalityId),
        ChatResponseTypeModel.findById(responseTypeId),
      ]);

      if (!personality) {
        respondWithError(eventName, 'Selected personality was not found.', { ack, adjustments });
        return;
      }
      if (!responseType) {
        respondWithError(eventName, 'Selected response type was not found.', { ack, adjustments });
        return;
      }
      if (personality.isActive === false) {
        pushAdjustment(adjustments, 'personalityId', 'Selected personality is inactive.', 'warning');
      }
      if (responseType.isActive === false) {
        pushAdjustment(adjustments, 'responseTypeId', 'Selected response type is inactive.', 'warning');
      }

      const notes = typeof raw.notes === 'string' ? raw.notes : '';

      const prompt = await conversationService.draftPromptForConversation({
        conversationId,
        personality: { name: personality.name, instructions: personality.instructions },
        responseType: { label: responseType.label, instructions: responseType.instructions },
        notes,
        userName,
      });

      if (typeof ack === 'function') {
        ack({ ok: true, prompt });
      } else {
        socket.emit('chat5-draftprompt:result', { ok: true, prompt });
      }
      emitAdjustments(eventName, adjustments, { conversationId });
    } catch (error) {
      logger.error('Failed to generate draft prompt', { error: error.message, user: userName });
      respondWithError(eventName, 'Unable to generate draft prompt.', { ack, details: error.message, adjustments });
    }
  });

  socket.on('chat5-batch', async (raw) => {
    const eventName = 'chat5-batch';
    const adjustments = [];
    try {
      if (!isPlainObject(raw)) {
        respondWithError(eventName, 'Invalid payload for batch request.');
        return;
      }

      let conversationId = normalizeStringOption(raw.conversation_id, 'NEW', 'conversation_id', adjustments);
      if (conversationId.toUpperCase() === 'NEW') {
        if (conversationId !== 'NEW') {
          pushAdjustment(adjustments, 'conversation_id', 'Normalised conversation ID to "NEW".', 'info');
        }
        conversationId = 'NEW';
      }

      const includePrompt = normalizeBooleanOption(raw.includePrompt, false, 'includePrompt', adjustments);
      let prompt = '';
      if (raw.prompt === undefined || raw.prompt === null) {
        prompt = '';
      } else if (typeof raw.prompt === 'string') {
        prompt = raw.prompt;
      } else {
        pushAdjustment(adjustments, 'prompt', 'Prompt must be a string; ignoring provided value.', 'warning');
      }
      const hasPrompt = includePrompt && prompt.trim().length > 0;
      if (includePrompt && !hasPrompt) {
        pushAdjustment(adjustments, 'includePrompt', 'includePrompt requested but prompt missing; batch will run without prompt.', 'warning');
      }

      const { settingParams, conversationParams } = sanitizeChatSettings(raw.settings, adjustments);
      conversationParams.members = [...new Set([...conversationParams.members, userName])];

      let createdNewConversation = false;
      if (conversationId === 'NEW') {
        const created = await conversationService.createNewConversation(userName, settingParams, conversationParams, raw[validatedHub]);
        conversationId = created._id.toString();
        createdNewConversation = true;
      }

      const convRoom = roomForConversation(conversationId);

      const { userMessage } = await conversationService.postToConversationNew({
        conversationId,
        userId: userName,
        requestPrincipal: principal,
        messageContent: hasPrompt ? {
          text: prompt,
          image: null,
          audio: null,
          tts: null,
          transcript: null,
          revisedPrompt: null,
          imageQuality: null,
          toolOutput: null,
        } : null,
        messageType: hasPrompt ? "text" : null,
        generateAI: false,
        s: settingParams,
        c: conversationParams,
      });

      const conversation = await Conversation5Model.findById(conversationId);
      if (!conversation) {
        respondWithError(eventName, 'Conversation not found while queuing batch request.', { adjustments });
        return;
      }

      const placeholder = await messageService.createMessageNew({
        userId: "bot",
        contentType: "text",
        content: {
          text: "Pending batch response",
          image: null,
          audio: null,
          tts: null,
          transcript: null,
          revisedPrompt: null,
          imageQuality: null,
          toolOutput: null,
        },
        category: conversation.category,
        tags: conversation.tags,
        embeddingRequested: false,
        conversationId,
      });

      conversation.messages.push(placeholder._id.toString());
      conversation.updatedAt = new Date();
      await conversation.save();

      await batchService.addPromptToBatch({
        userId: userName,
        conversationId,
        messageId: placeholder._id.toString(),
        model: settingParams.model,
        title: conversationParams.title,
        taskType: 'response',
      });

      const packets = [];
      if (userMessage) packets.push(userMessage);
      packets.push(placeholder);
      const clientMessages = packets.map(serializeChat5Message).filter(Boolean);

      if (createdNewConversation) {
        socket.emit('chat5-messages', { id: conversationId, messages: clientMessages });
      } else {
        io.to(convRoom).emit('chat5-messages', { id: conversationId, messages: clientMessages });
      }

      notifyMembers(userName, conversationParams.members, 'chat5-notice', { id: conversationId, title: conversationParams.title }, { excludeCurrentSocket: true });
      emitAdjustments(eventName, adjustments, { conversationId, createdNewConversation });
    } catch (error) {
      logger.error('Failed to queue batch request', error);
      respondWithError(eventName, 'Unable to queue batch request.', { details: error.message });
    }
  });

  ////////////////////////////
  //----- Upload image -----//
  // Append to conversation //
  socket.on('chat5-uploadImage', async (raw, ack) => {
    const eventName = 'chat5-uploadImage';
    const retryMessage = 'Could not confirm the image upload. Retry the same file.';
    const adjustments = [];
    let createdNewConversation = false;
    let conversationId = 'NEW';
    let tempFilePath = null;
    let acknowledged = false;
    const { operation: uploadOperation } = require('../../services/localAi/diagnostics');
    const media = require('../../services/localAi/gateway').config().media;
    const completeUpload = value => { acknowledged = true; if (typeof ack === 'function') ack(value); };
    try {
      if (!isPlainObject(raw)) {
        respondWithError(eventName, 'Invalid payload for uploadImage.');
        return;
      }

      conversationId = normalizeStringOption(raw.conversation_id, 'NEW', 'conversation_id', adjustments);
      if (conversationId.toUpperCase() === 'NEW') {
        if (conversationId !== 'NEW') {
          pushAdjustment(adjustments, 'conversation_id', 'Normalised conversation ID to "NEW".', 'info');
        }
        conversationId = 'NEW';
      }

      if (media) {
        const { safeEqual } = require('../../middleware/sessionCsrf');
        if (!safeEqual(socket.request?.session?.csrfToken, raw.csrfToken)) throw Object.assign(new Error('csrf_rejected'), { code: 'csrf_rejected' });
        const service = require('../../services/localAi').service;
        if (conversationId === 'NEW') {
          conversationId = await uploadOperation('chat5.upload.conversation', () => require('../../services/localAi/chatUpload').startConversation({ service, actor: { ownerId: String(principal._id) }, key: raw.uploadKey, workHubId: raw[validatedHub] }));
          createdNewConversation = true;
        }
        await uploadOperation('chat5.upload.authorize', () => service.sourceAccess({ ownerId: String(principal._id), source: { conversationId } }));
      }
      const fileName = normalizeStringOption(raw.name, '', 'name', adjustments);
      if (!fileName) {
        respondWithError(eventName, 'A file name is required for upload.', { adjustments });
        return;
      }

      let fileBuffer = null;
      const bufferInput = raw.buffer;
      if (Buffer.isBuffer(bufferInput)) {
        fileBuffer = bufferInput;
      } else if (bufferInput instanceof ArrayBuffer) {
        fileBuffer = Buffer.from(new Uint8Array(bufferInput));
      } else if (ArrayBuffer.isView(bufferInput)) {
        fileBuffer = Buffer.from(bufferInput.buffer, bufferInput.byteOffset, bufferInput.byteLength);
      } else if (typeof bufferInput === 'string') {
        try {
          fileBuffer = Buffer.from(bufferInput, 'base64');
          pushAdjustment(adjustments, 'buffer', 'Decoded base64 string into binary buffer.', 'info');
        } catch (error) {
          logger.error('Failed to decode base64 buffer', error);
          respondWithError(eventName, 'Invalid base64 data for upload.', { adjustments });
          return;
        }
      }

      if (!fileBuffer || fileBuffer.length === 0 || fileBuffer.length > 32 * 1024 * 1024) {
        respondWithError(eventName, 'Invalid file data provided.', { adjustments });
        return;
      }

      if (conversationId === 'NEW') {
        const created = await conversationService.createNewConversation(userName, undefined, undefined, raw[validatedHub]);
        conversationId = created._id.toString();
        createdNewConversation = true;
      }

      const convRoom = roomForConversation(conversationId);
      const uniqueName = createSafeUploadName(fileName);
      tempFilePath = path.join(TEMP_DIR, uniqueName);

      await uploadOperation('chat5.upload.stage_file', () => fs.promises.writeFile(tempFilePath, fileBuffer));
      if (media) {
        const { upload } = require('../../services/localAi/chatUpload');
        const { userMessage, artifact } = await upload({ service: require('../../services/localAi').service,
          actor: { ownerId: String(principal._id) }, key: raw.uploadKey, conversationId, bytes: fileBuffer,
          normalize: options => ProcessUploadedImage(tempFilePath, options) });
        await uploadOperation('chat5.upload.cleanup', () => fs.promises.unlink(tempFilePath)); tempFilePath = null;
        const payload = { id: conversationId, messages: [serializeChat5Message(userMessage)].filter(Boolean) };
        if (createdNewConversation) socket.emit('chat5-messages', payload);
        else io.to(convRoom).emit('chat5-messages', payload);
        completeUpload({ ok: true, conversationId, messageId: String(userMessage._id), artifact });
        return;
      }
      const uploadFile = await uploadOperation('chat5.upload.normalize_publish', () => ProcessUploadedImage(tempFilePath));
      try {
        await fs.promises.unlink(tempFilePath);
      } catch (cleanupError) {
        logger.warning('Failed to cleanup temp upload file', cleanupError);
      }
      const { userMessage } = await conversationService.postToConversationNew({
        conversationId,
        userId: userName,
        requestPrincipal: principal,
        messageContent: {
          text: null,
          image: uploadFile,
          audio: null,
          tts: null,
          transcript: null,
          revisedPrompt: "Upload image",
          imageQuality: "high",
          toolOutput: null,
        },
        messageType: "image",
        generateAI: false,
      });

      const clientMessages = [userMessage].map(serializeChat5Message).filter(Boolean);
      if (createdNewConversation) {
        socket.emit('chat5-messages', { id: conversationId, messages: clientMessages });
      } else {
        io.to(convRoom).emit('chat5-messages', { id: conversationId, messages: clientMessages });
      }
      notifyMembers(userName, [], 'chat5-notice', { id: conversationId, title: "New Image" }, { excludeCurrentSocket: true });
      emitAdjustments(eventName, adjustments, { conversationId, createdNewConversation, fileName });
      completeUpload({ ok: true, conversationId, messageId: String(userMessage._id), artifact: null });
    } catch (error) {
      const diagnostic = require('../../services/localAi/diagnostics').errorDiagnostic(error, 'chat5.upload');
      logger.error('Failed to upload image in Chat5', { category: 'local_ai', metadata: diagnostic });
      if (tempFilePath) {
        try {
          await fs.promises.unlink(tempFilePath);
        } catch (cleanupError) {
          logger.warning('Failed to cleanup temp upload file after error', cleanupError);
        }
      }
      if (!media && createdNewConversation && conversationId !== 'NEW') {
        try {
          await conversationService.deleteNewConversation(conversationId);
        } catch (cleanupError) {
          logger.error('Failed to clean up conversation after upload error', cleanupError);
        }
      }
      const validationMessages = {
        image_dimensions: 'Image exceeds 16 megapixels or 8,192 pixels per side. Choose a smaller copy.',
        invalid_image: 'The image could not be decoded. Export a new JPEG or PNG copy.',
        unsupported_image: 'Unsupported image format. Choose a JPEG, PNG, WebP or still GIF.',
        animated_image: 'Animated images are unsupported. Choose a still image.',
        input_too_large: 'Image exceeds the upload size limit. Choose a smaller copy.',
      };
      const rejection = diagnostic.operation === 'chat5.upload.validate' && validationMessages[diagnostic.reasonCode];
      let accessMessage;
      if (error.code === 'csrf_rejected' || error.status === 401) {
        accessMessage = 'Refresh this conversation and sign in again if prompted before uploading.';
      } else if (error.status === 403) {
        accessMessage = 'Your account does not have permission to upload images to this conversation.';
      }
      const storageFull = error.status === 507 || error.code === 'ENOSPC';
      const storageUnavailable = ['GPT_IMAGE_STORAGE_PERMISSIONS', 'GPT_IMAGE_STORAGE_UNSAFE', 'GPT_IMAGE_STORAGE_PROBE',
        'input_storage_config', 'input_storage_unsafe', 'EACCES', 'EPERM', 'EROFS'].includes(error.code);
      const message = accessMessage || rejection || (storageFull
        ? 'Image storage is full. Contact the site operator, then retry the same file.'
        : storageUnavailable
        ? 'Image storage is unavailable. Contact the site operator, then retry the same file.'
        : retryMessage);
      const rejectedBeforeUpload = error.code === 'csrf_rejected' || diagnostic.operation === 'chat5.upload.storage' || (accessMessage &&
        ['chat5.upload.authorize', 'chat5.upload.conversation'].includes(diagnostic.operation));
      completeUpload({ ok: false, message, rejectedImage: Boolean(rejection),
        ...(rejectedBeforeUpload ? { rejectedBeforeUpload: true } : {}) });
      respondWithError(eventName, message, { adjustments });
    } finally {
      if (!acknowledged) completeUpload({ ok: false, message: retryMessage });
    }
  });

  // Edit message arraay
  socket.on('chat5-editmessagearray-up', async (raw) => {
    const eventName = 'chat5-editmessagearray-up';
    const adjustments = [];
    try {
      if (!isPlainObject(raw)) {
        respondWithError(eventName, 'Invalid payload for editmessagearray.');
        return;
      }
      const conversationId = normalizeStringOption(raw.conversation_id, '', 'conversation_id', adjustments);
      if (!conversationId) {
        respondWithError(eventName, 'conversation_id is required.', { adjustments });
        return;
      }
      if (!Array.isArray(raw.newArray)) {
        respondWithError(eventName, 'newArray must be an array of message IDs.', { adjustments });
        return;
      }
      const cleaned = raw.newArray.map((value) => (typeof value === 'string' ? value.trim() : '')).filter(value => value.length > 0);
      if (cleaned.length < raw.newArray.length) {
        pushAdjustment(adjustments, 'newArray', 'Removed invalid or blank message IDs.', 'warning');
      }
      await conversationService.updateMessageArray(conversationId, cleaned);
      socket.emit('chat5-editmessagearray-done', { ok: true, conversationId, length: cleaned.length });
      emitAdjustments(eventName, adjustments, { conversationId });
    } catch (error) {
      logger.error('Failed to update message array', error);
      respondWithError(eventName, 'Failed to update message ordering.', { details: error.message, adjustments });
    }
  });

  // Toggle hide from bot
  socket.on('chat5-togglehidefrombot-up', async (raw) => {
    const eventName = 'chat5-togglehidefrombot-up';
    const adjustments = [];
    try {
      if (!isPlainObject(raw)) {
        respondWithError(eventName, 'Invalid payload for togglehidefrombot.');
        return;
      }
      const messageId = normalizeStringOption(raw.message_id, '', 'message_id', adjustments);
      if (!messageId) {
        respondWithError(eventName, 'message_id is required.', { adjustments });
        return;
      }
      const state = normalizeBooleanOption(raw.state, false, 'state', adjustments);
      await messageService.toggleHideFromBot({ message_id: messageId, state });
      socket.emit('chat5-togglehidefrombot-done', { ok: true, messageId, state });
      emitAdjustments(eventName, adjustments, { messageId });
    } catch (error) {
      logger.error('Failed to toggle hideFromBot', error);
      respondWithError(eventName, 'Failed to update hide-from-bot state.', { details: error.message, adjustments });
    }
  });

  socket.on('chat5-hidelastmessage', async (raw = {}, ack) => {
    const eventName = 'chat5-hidelastmessage';
    const adjustments = [];
    try {
      if (!isPlainObject(raw)) {
        respondWithError(eventName, 'Invalid payload for hidelastmessage.', { ack });
        return;
      }
      const conversationId = normalizeStringOption(raw.conversation_id, '', 'conversation_id', adjustments);
      if (!conversationId) {
        respondWithError(eventName, 'conversation_id is required.', { ack, adjustments });
        return;
      }
      const result = await conversationService.hideLastVisibleMessage(conversationId);
      if (!result || !result.message) {
        respondWithError(eventName, 'No visible messages available to hide.', { ack, adjustments });
        return;
      }
      const payload = {
        ok: true,
        conversationId,
        messageId: result.message._id ? result.message._id.toString() : null,
      };
      const convRoom = roomForConversation(conversationId);
      io.to(convRoom).emit('chat5-message-hidden', payload);
      if (typeof ack === 'function') ack(payload);
      emitAdjustments(eventName, adjustments, { conversationId });
    } catch (error) {
      logger.error('Failed to hide last message', error);
      respondWithError(eventName, 'Failed to hide last message.', { ack, details: error.message, adjustments });
    }
  });

  socket.on('chat5-removelastmessage', async (raw = {}, ack) => {
    const eventName = 'chat5-removelastmessage';
    const adjustments = [];
    try {
      if (!isPlainObject(raw)) {
        respondWithError(eventName, 'Invalid payload for removelastmessage.', { ack });
        return;
      }
      const conversationId = normalizeStringOption(raw.conversation_id, '', 'conversation_id', adjustments);
      if (!conversationId) {
        respondWithError(eventName, 'conversation_id is required.', { ack, adjustments });
        return;
      }
      const result = await conversationService.removeLastVisibleMessage(conversationId);
      const removedIds = Array.isArray(result && result.removedIds)
        ? result.removedIds.filter(Boolean).map((id) => id.toString())
        : [];
      if (!removedIds.length) {
        respondWithError(eventName, 'No removable messages were found.', { ack, adjustments });
        return;
      }
      const payload = {
        ok: true,
        conversationId,
        removedIds,
      };
      const convRoom = roomForConversation(conversationId);
      io.to(convRoom).emit('chat5-messages-removed', payload);
      if (typeof ack === 'function') ack(payload);
      emitAdjustments(eventName, adjustments, { conversationId });
    } catch (error) {
      logger.error('Failed to remove last message', error);
      respondWithError(eventName, 'Failed to remove last message.', { ack, details: error.message, adjustments });
    }
  });

  socket.on('chat5-embed-hq', async (raw = {}, ack) => {
    const eventName = 'chat5-embed-hq';
    const adjustments = [];
    try {
      if (!isPlainObject(raw)) {
        respondWithError(eventName, 'Invalid payload for embedding request.', { ack });
        return;
      }
      const conversationId = normalizeStringOption(raw.conversation_id, '', 'conversation_id', adjustments);
      const messageId = normalizeStringOption(raw.message_id, '', 'message_id', adjustments);
      if (!conversationId || !messageId) {
        respondWithError(eventName, 'conversation_id and message_id are required.', { ack, adjustments });
        return;
      }

      const result = await messageService.embedMessageHighQuality({ conversationId, messageId });
      const payload = {
        ok: true,
        queued: result?.queued === true,
        conversationId,
        messageId,
      };
      if (typeof ack === 'function') ack(payload);
      emitAdjustments(eventName, adjustments, { conversationId, messageId });
    } catch (error) {
      logger.error('Failed to embed chat5 message (high quality)', error);
      respondWithError(eventName, 'Failed to embed message.', { ack, details: error.message, adjustments });
    }
  });

  // Edit text
  socket.on('chat5-edittext-up', async (raw) => {
    const eventName = 'chat5-edittext-up';
    const adjustments = [];
    try {
      if (!isPlainObject(raw)) {
        respondWithError(eventName, 'Invalid payload for edittext.');
        return;
      }
      const messageId = normalizeStringOption(raw.message_id, '', 'message_id', adjustments);
      if (!messageId) {
        respondWithError(eventName, 'message_id is required.', { adjustments });
        return;
      }
      const allowedTypes = ['text', 'tts', 'transcript', 'revisedPrompt', 'toolOutput', 'html'];
      const editType = normalizeStringOption(raw.type, '', 'type', adjustments);
      if (!editType || !allowedTypes.includes(editType)) {
        respondWithError(eventName, 'Unsupported edit type.', { adjustments });
        return;
      }
      let value = '';
      if (raw.value === undefined || raw.value === null) {
        value = '';
      } else if (typeof raw.value === 'string') {
        value = raw.value;
      } else {
        pushAdjustment(adjustments, 'value', 'Coerced value to string.', 'warning');
        value = String(raw.value);
      }
      await messageService.editTextNew({ message_id: messageId, type: editType, value });
      const payload = { ok: true, messageId, type: editType };
      if (editType === 'text') {
        payload.html = renderMarkdownSafe(value);
      }
      socket.emit('chat5-edittext-done', payload);
      emitAdjustments(eventName, adjustments, { messageId, type: editType });
    } catch (error) {
      logger.error('Failed to edit message text', error);
      respondWithError(eventName, 'Failed to edit message text.', { details: error.message, adjustments });
    }
  });

  // Generate title
  socket.on('chat5-generatetitle-up', async (raw) => {
    const eventName = 'chat5-generatetitle-up';
    const adjustments = [];
    try {
      if (!isPlainObject(raw)) {
        respondWithError(eventName, 'Invalid payload for generatetitle.');
        return;
      }
      const conversationId = normalizeStringOption(raw.conversation_id, '', 'conversation_id', adjustments);
      if (!conversationId) {
        respondWithError(eventName, 'conversation_id is required to generate a title.', { adjustments });
        return;
      }
      const title = await conversationService.generateTitle(conversationId);
      const convRoom = roomForConversation(conversationId);
      io.to(convRoom).emit('chat5-generatetitle-done', { title });
      emitAdjustments(eventName, adjustments, { conversationId });
    } catch (error) {
      logger.error('Failed to generate title', error);
      respondWithError(eventName, 'Failed to generate title.', { details: error.message, adjustments });
    }
  });

  // Update conversation settings
  socket.on('chat5-updateConversation', async (raw, ack) => {
    const eventName = 'chat5-updateConversation';
    const adjustments = [];
    try {
      if (!isPlainObject(raw)) {
        respondWithError(eventName, 'Invalid payload for updateConversation.', { ack });
        return;
      }
      const conversationId = normalizeStringOption(raw.conversation_id, '', 'conversation_id', adjustments);
      if (!conversationId) {
        respondWithError(eventName, 'conversation_id is required to update settings.', { ack, adjustments });
        return;
      }
      if (!isPlainObject(raw.updates)) {
        respondWithError(eventName, 'updates must be an object.', { ack, adjustments });
        return;
      }

      const updates = { ...raw.updates };
      if (Array.isArray(updates.members)) {
        updates.members = [...new Set([
          ...updates.members.filter((member) => typeof member === 'string' && member.trim().length > 0),
          userName,
        ])];
      }

      const conversation = await conversationService.updateConversationDetails(conversationId, updates);
      if (!conversation) {
        const message = 'Conversation settings can only be updated for chat5 entries.';
        respondWithError(eventName, message, { ack, adjustments });
        return;
      }

      const convRoom = roomForConversation(conversationId);
      const payload = {
        conversationId,
        title: conversation.title,
        category: conversation.category,
        tags: conversation.tags,
        members: conversation.members,
        metadata: conversation.metadata,
        summary: conversation.summary,
      };

      io.to(convRoom).emit('chat5-conversation-settings-updated', payload);
      if (typeof ack === 'function') ack({ ok: true, conversation: payload });
      emitAdjustments(eventName, adjustments, { conversationId });
    } catch (error) {
      logger.error('Failed to update chat5 conversation settings', error);
      respondWithError(eventName, 'Failed to update conversation settings.', { ack, details: error.message, adjustments });
    }
  });

  // Generate summary
  socket.on('chat5-generatesummary-up', async (raw) => {
    const eventName = 'chat5-generatesummary-up';
    const adjustments = [];
    try {
      if (!isPlainObject(raw)) {
        respondWithError(eventName, 'Invalid payload for generatesummary.');
        return;
      }
      const conversationId = normalizeStringOption(raw.conversation_id, '', 'conversation_id', adjustments);
      if (!conversationId) {
        respondWithError(eventName, 'conversation_id is required to generate a summary.', { adjustments });
        return;
      }
      const summary = await conversationService.generateSummaryNew(conversationId);
      const convRoom = roomForConversation(conversationId);
      io.to(convRoom).emit('chat5-generatesummary-done', { summary });
      emitAdjustments(eventName, adjustments, { conversationId });
    } catch (error) {
      logger.error('Failed to generate chat5 conversation summary', error);
      socket.emit('chat5-generatesummary-error', { message: 'Unable to generate summary. Please try again later.' });
    }
  });

  // Save current content as a template (with ack)
  socket.on('chat5-savetemplate', async (raw, ack) => {
    const eventName = 'chat5-savetemplate';
    const adjustments = [];
    try {
      if (!isPlainObject(raw)) {
        respondWithError(eventName, 'Invalid payload for savetemplate.', { ack });
        return;
      }
      const title = normalizeStringOption(raw.Title, '', 'Title', adjustments);
      const type = normalizeStringOption(raw.Type, '', 'Type', adjustments);
      const category = normalizeStringOption(raw.Category, '', 'Category', adjustments);
      let templateText = '';
      if (raw.TemplateText === undefined || raw.TemplateText === null) {
        templateText = '';
      } else if (typeof raw.TemplateText === 'string') {
        templateText = raw.TemplateText;
      } else {
        pushAdjustment(adjustments, 'TemplateText', 'Coerced template text to string.', 'warning');
        templateText = String(raw.TemplateText);
      }

      if (!title || !type || !category) {
        respondWithError(eventName, 'Title, Type, and Category are required.', { ack, adjustments });
        return;
      }

      await templateService.createTemplate(title, type, category, templateText);
      if (typeof ack === 'function') ack({ ok: true });
      emitAdjustments(eventName, adjustments, { title, type, category });
    } catch (err) {
      logger.error('Failed to save template:', err);
      respondWithError(eventName, 'Failed to save template.', { ack, details: err.message, adjustments });
    }
  });
};
