const fs = require('fs');
const path = require('path');
const { randomUUID, randomBytes } = require('crypto');
const sharp = require('sharp');
const logger = require('../utils/logger');
const { createSafeUploadName, resolveFileWithinDirectory } = require('../utils/safeFilePath');
const ai = require('../utils/OpenAI_API');
const ollama = require('../utils/Ollama_API');
const ToolManagerService = require('./toolManagerService');
const {
  getNextRecoveryCheckAt,
  getRecoveryPolicy,
} = require('./openaiResponseRecoveryPolicy');

const { Conversation5Model, PendingRequests, Chat5Model } = require('../database');
const HumanToolRequest = require('../models/human_tool_request');
const { completionMessageId, pendingClaimFilter, completionError, assertMatched,
  startPendingLease, updateConversationMessages } = require('./chat5CompletionState');

const PENDING_CLAIM_TIMEOUT_MS = 15 * 60 * 1000;
const TERMINAL_FAILURE_STATUSES = new Set(['cancelled', 'failed', 'incomplete']);
const OPENAI_RESPONSE_PROVIDER = 'OpenAI';
const OLLAMA_RESPONSE_PROVIDER = 'Ollama';
const DEFAULT_OLLAMA_MAX_TOOL_ROUNDS = 4;
const PLACEHOLDER_CLEANUP_RETRY_BASE_MS = 60 * 1000;
const PLACEHOLDER_CLEANUP_RETRY_MAX_MS = 60 * 60 * 1000;

function getOllamaMaxToolRounds() {
  const parsed = Number.parseInt(process.env.OLLAMA_MAX_TOOL_ROUNDS, 10);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 20
    ? parsed
    : DEFAULT_OLLAMA_MAX_TOOL_ROUNDS;
}

function getPendingResponseProvider(pending) {
  return String(pending?.provider || OPENAI_RESPONSE_PROVIDER).toLowerCase() === 'ollama'
    ? OLLAMA_RESPONSE_PROVIDER
    : OPENAI_RESPONSE_PROVIDER;
}

function activeRecoveryCondition() {
  return {
    $or: [
      { recoveryState: 'pending' },
      { recoveryState: null },
      { recoveryState: { $exists: false } },
    ],
  };
}

function recoverableCondition() {
  return {
    $or: [
      { recoveryState: 'pending' },
      { recoveryState: 'cleanup_pending' },
      { recoveryState: null },
      { recoveryState: { $exists: false } },
    ],
  };
}

function claimableRecoveryCondition(staleThreshold) {
  return {
    $or: [
      { processingStartedAt: null },
      { processingStartedAt: { $exists: false } },
      { processingStartedAt: { $lt: staleThreshold } },
    ],
  };
}

function getPendingCreatedAt(pending, fallback) {
  const rawCreatedAt = pending?.createdAt;
  const createdAt = rawCreatedAt instanceof Date
    ? rawCreatedAt
    : (rawCreatedAt !== null && rawCreatedAt !== undefined ? new Date(rawCreatedAt) : null);
  if (createdAt && Number.isFinite(createdAt.getTime())) {
    return createdAt;
  }

  const objectIdTimestamp = pending?._id?.getTimestamp?.();
  if (objectIdTimestamp instanceof Date && Number.isFinite(objectIdTimestamp.getTime())) {
    return objectIdTimestamp;
  }

  return fallback;
}

function normalizeAttemptCount(value) {
  return Number.isInteger(value) && value >= 0 ? value : 0;
}

function getNextPlaceholderCleanupAt(checkedAt, attemptCount) {
  const exponent = Math.max(0, normalizeAttemptCount(attemptCount) - 1);
  const delayMs = Math.min(
    PLACEHOLDER_CLEANUP_RETRY_MAX_MS,
    PLACEHOLDER_CLEANUP_RETRY_BASE_MS * (2 ** exponent),
  );
  return new Date(checkedAt.getTime() + delayMs);
}

function formatRecoveryAgeLimit(maxAgeMs) {
  const hours = Math.round(maxAgeMs / (60 * 60 * 1000));
  return `${hours} hour${hours === 1 ? '' : 's'}`;
}

function normalizeInitiatingPrincipal(value) {
  const id = value && (value._id || value.id) ? String(value._id || value.id).trim() : '';
  const name = value?.name ? String(value.name).trim() : '';
  const typeUser = value?.type_user ? String(value.type_user).trim() : '';
  if (!id || !name || !typeUser) return undefined;
  return {
    id: id.slice(0, 160),
    name: name.slice(0, 100),
    type_user: typeUser.slice(0, 20),
  };
}

// Conversation5Model.metadata
const DEFAULT_SETTINGS = {
  contextPrompt: "",
  model: "gpt-5.6-luna",
  maxMessages: 999,
  startMessageId: null,
  maxAudioMessages: 3,
  tools: [],
  reasoning: "medium",
  mode: "standard",
  verbosity: "medium",
  outputFormat: "text",
};

// Default conversation properties
const DEFAULT_PROPERTY = {
  title: "NEW",
  category: "Chat5",
  tags: [ "chat5" ],
  members: [],
};

// Conversation service operations: managing conversation sessions and summary
class ConversationService {
  constructor(conversationModel, messageService, knowledgeService) {
    this.conversationModel = conversationModel;
    this.messageService = messageService;
    this.knowledgeService = knowledgeService;
    this.toolManagerService = new ToolManagerService();

    this.categoryList = [];
    this.tagList = [];
  }

  async claimPendingRequest(response_id, responseProvider = null) {
    const now = new Date();
    const staleThreshold = new Date(now.getTime() - PENDING_CLAIM_TIMEOUT_MS);
    const providerFilter = String(responseProvider).toLowerCase() === 'ollama'
      ? { provider: OLLAMA_RESPONSE_PROVIDER }
      : {};

    return await PendingRequests.findOneAndUpdate(
      {
        response_id,
        ...providerFilter,
        $and: [
          activeRecoveryCondition(),
          claimableRecoveryCondition(staleThreshold),
        ],
      },
      { $set: { processingStartedAt: now, processingToken: randomUUID() } },
      { new: true },
    );
  }

  async hasPendingResponse(response_id, responseProvider = null) {
    if (!response_id || typeof PendingRequests.exists !== 'function') return false;
    const providerFilter = String(responseProvider).toLowerCase() === 'ollama'
      ? { provider: OLLAMA_RESPONSE_PROVIDER }
      : {};
    const pending = await PendingRequests.exists({
      response_id,
      ...providerFilter,
      ...activeRecoveryCondition(),
    });
    return Boolean(pending);
  }

  async claimNextPendingRequestForRecovery(now = new Date()) {
    const staleThreshold = new Date(now.getTime() - PENDING_CLAIM_TIMEOUT_MS);

    return await PendingRequests.findOneAndUpdate(
      {
        $and: [
          recoverableCondition(),
          {
            $or: [
              { nextCheckAt: { $lte: now } },
              { nextCheckAt: null },
              { nextCheckAt: { $exists: false } },
            ],
          },
          claimableRecoveryCondition(staleThreshold),
        ],
      },
      { $set: { processingStartedAt: now, processingToken: randomUUID() } },
      {
        new: true,
        sort: {
          lastCheckedAt: 1,
          createdAt: -1,
          _id: -1,
        },
      },
    );
  }

  async releasePendingRequest(pending) {
    if (!pending?._id) return;
    await PendingRequests.updateOne(pendingClaimFilter(pending), { $set: { processingStartedAt: null } });
  }

  async updateClaimedPending(pending, update) {
    const result = await PendingRequests.updateOne(pendingClaimFilter(pending), update);
    assertMatched(result);
    return result;
  }

  async attachCompletionMessages(pending, messages = [], remove = []) {
    const conversation = await updateConversationMessages(Conversation5Model, pending.conversation_id, {
      add: messages.filter(message => message?._id && !message.error).map(message => String(message._id)),
      remove,
      requiredMessageId: pending.placeholder_id,
    });
    if (!conversation) {
      throw completionError('CHAT5_PLACEHOLDER_REMOVED', 'The conversation or response placeholder was removed during completion');
    }
    for (const message of messages) {
      if (message?.contentType === 'text' && typeof this.messageService.syncTextEmbedding === 'function') {
        await this.messageService.syncTextEmbedding({ message, conversationId: conversation });
      }
    }
    return conversation;
  }

  async blockUncertainCompletion(pending, error) {
    await this.updateClaimedPending(pending, { $set: {
      recoveryState: 'blocked', processingStartedAt: null, lastRetrievalError: error.message,
    } });
    pending.recoveryState = 'blocked';
    logger.error('AI response completion requires inspection before replaying an uncertain action', {
      category: 'chat5_completion',
      metadata: { responseId: pending.response_id, conversationId: pending.conversation_id, code: error.code },
    });
  }

  async generateCategoryList() {
    const conversations = await this.conversationModel.find();
    for (let i = 0; i < conversations.length; i++) {
      if (this.categoryList.indexOf(conversations[i].category) === -1) {
        this.categoryList.push(conversations[i].category);
      }
    }
    this.categoryList.sort();
  }

  async getCategories() {
    if (this.categoryList.length === 0) {
      await this.generateCategoryList();
    }
    return this.categoryList;
  }

  async generateTagList() {
    const conversations = await this.conversationModel.find();
    for (let i = 0; i < conversations.length; i++) {
      if (conversations[i].tags) {
        for (let j = 0; j < conversations[i].tags.length; j++) {
          if (this.tagList.indexOf(conversations[i].tags[j]) === -1) {
            this.tagList.push(conversations[i].tags[j]);
          }
        }
      }
    }
    this.tagList.sort();
  }

  async getTags() {
    if (this.tagList.length === 0) {
      await this.generateTagList();
    }
    return this.tagList;
  }

  async getMessagesForConversation(id) {
    const conversation = await this.conversationModel.findById(id);
    const messages = await this.messageService.getMessagesByIdArray(conversation.messages, false);
    return messages;
  }

  async getConversationsForUser(user_id, params=null) {
    const conversations = await this.conversationModel.find({user_id}).sort({ updated_date: -1 }).exec();
    if (params) {
      const _2week_ = new Date(Date.now() - (1000*60*60*24*14));
      return conversations.filter(d => {
        if (params.categories.indexOf(d.category) >= 0) {
          if (d.updated_date > _2week_) return true;
          else return false;
        } else {
          return true;
        }
      });
    } else {
      return conversations;
    }
  }

  async get50LastUpdatedConversationsForUser(user_id) {
    const find_query = {
      user_id
    };

    const conversations = await this.conversationModel.find(find_query).sort({ updated_date: -1 }).exec();

    return conversations.filter((d, i) => i < 50);
  }

  async getConversationsForUserQuery(user_id, query) {
    const find_query = {
      user_id
    };
    if (query.category.length > 0) find_query.category = query.category;

    const conversations = await this.conversationModel.find(find_query).sort({ updated_date: -1 }).exec();

    if (query.tags.length > 0) {
      return conversations.filter(d => d.tags.includes(query.tags));
    } else {
      return conversations;
    }
  }

  async getInRange(user_id, start, end) {
    const s_parts = start.split('-').map(d => parseInt(d));
    const e_parts = end.split('-').map(d => parseInt(d));
    const s_date = new Date(s_parts[0], s_parts[1]-1, s_parts[2], 0, 0, 0, 0);
    const e_date = new Date(e_parts[0], e_parts[1]-1, e_parts[2], 23, 59, 59, 999);
    const allconversations = await this.getConversationsForUser(user_id);
    const conversations = allconversations.filter(d => d.updated_date >= s_date && d.updated_date <= e_date);
    // Generate output data
    const output = [];
    for (let i = 0; i < conversations.length; i++) {
      const entry = {
        _id: conversations[i]._id.toString(),
        title: conversations[i].title,
        category: conversations[i].category,
        tags: conversations[i].tags,
        messages: [],
        updated_date: conversations[i].updated_date
      };
      const messages = await this.messageService.getMessagesByIdArray(conversations[i].messages);
      conversations[i].messages = [];
      for (let j = messages.length-1; j >= 0; j--) {
        entry.messages.push({
          role: "user",
          text: messages[j].prompt,
          html: messages[j].prompt_html,
          images: []
        });
        if ('images' in messages[j] && messages[j].images && messages[j].images.length > 0) {
          messages[j].images.forEach(img => entry.messages[entry.messages.length-1].images.push(img.filename));
        }
        entry.messages.push({
          role: "assistant",
          text: messages[j].response,
          html: messages[j].response_html,
          images: []
        });
      }
      output.push(entry);
    }
    return output;
  }

  async getConversationsById(conversation_id) {
    return await this.conversationModel.findById(conversation_id);
  }

  async getConversationsInGroup(group_id) {
    const conversations = await this.conversationModel.find({group_id}).sort({ updated_date: -1 }).exec();
    return conversations;
  }

  async getCategoryTagsForConversationsById(conversation_id) {
    const conversation = await this.conversationModel.findById(conversation_id);
    return {category: conversation.category, tags: conversation.tags};
  }

  async createEmptyConversation(user_id) {
    const conversation_entry = {
      user_id,
      group_id: Date.now().toString(),
      title: "placeholder",
      description: "placeholder",
      category: "placeholder",
      tags: "placeholder",
      context_prompt: "placeholder",
      knowledge_injects: [],
      messages: [],
      updated_date: new Date(),
      default_model: "gpt-4o-mini",
    };
    const conv_entry = await new this.conversationModel(conversation_entry).save();
    return conv_entry._id.toString();
  }

  async copyConversation(conversation_id, start_message_id, end_message_id) {
    // Fetch original conversation
    const original_conversation = await this.conversationModel.findById(conversation_id);

    // Create copy
    const conversation_entry = {
      user_id: original_conversation.user_id,
      group_id: original_conversation.group_id,
      title: original_conversation.title,
      description: original_conversation.description,
      category: original_conversation.category,
      tags: original_conversation.tags,
      context_prompt: original_conversation.context_prompt,
      knowledge_injects: [],
      messages: [],
      updated_date: new Date(),
      default_model: original_conversation.default_model || "gpt-4o-mini",
    };

    for (let i = 0; i < original_conversation.knowledge_injects.length; i++) {
      conversation_entry.knowledge_injects.push({
        knowledge_id: original_conversation.knowledge_injects[i].knowledge_id,
        use_type: original_conversation.knowledge_injects[i].use_type
      });
    }

    // Copy the required message ids
    let include_message = start_message_id ? false : true;
    for (let i = 0; i < original_conversation.messages.length; i++) {
      if (original_conversation.messages[i] === start_message_id) include_message = true;
      if (include_message) conversation_entry.messages.push(original_conversation.messages[i]);
      if (original_conversation.messages[i] === end_message_id) include_message = false;
    }

    // Save new entry to database
    const conv_entry = await new this.conversationModel(conversation_entry).save();

    // Return id of new entry
    return conv_entry._id.toString();
  }

  async generateConversationFromMessages(user_id, message_id_array) {
    const conversation_entry = {
      user_id,
      group_id: Date.now().toString(),
      title: "placeholder",
      description: "placeholder",
      category: "placeholder",
      tags: "placeholder",
      context_prompt: "placeholder",
      knowledge_injects: [],
      messages: message_id_array,
      updated_date: new Date(),
      default_model: "gpt-4o-mini",
    };
    const conv_entry = await new this.conversationModel(conversation_entry).save();
    return conv_entry._id.toString();
  }

  async createConversationFromMessagesArray(user_id, title, messagesArray, context, model, category, tags) {
    // Generate messages
    const message_id_array = [];
    for (let i = 0; i < messagesArray.length; i += 2) {
      message_id_array.push((await this.messageService.CreateCustomMessage(messagesArray[i].content, messagesArray[i+1].content, user_id, category, [], [tags])).db_entry._id.toString());
    }
    // Generate conversation
    const conversation_entry = {
      user_id,
      group_id: Date.now().toString(),
      title,
      description: "placeholder",
      category,
      tags: [tags],
      context_prompt: context,
      knowledge_injects: [],
      messages: message_id_array,
      updated_date: new Date(),
      default_model: model,
    };
    const conv_entry = await new this.conversationModel(conversation_entry).save();
    return conv_entry._id.toString();
  }

  async appendCustomMessageToConversation(user_id, conversation_id, user_msg, assistant_msg, model) {
    const conversation = await this.conversationModel.findById(conversation_id);
    conversation.messages.push((await this.messageService.CreateCustomMessage(user_msg, assistant_msg, user_id, conversation.category, [], conversation.tags)).db_entry._id.toString());
    conversation.updated_date = new Date();
    conversation.default_model = model;
    await conversation.save();
  }

  async updateConversationSettings(conversation_id, context, category, tags) {
    const tags_array = tags.split(', ').join(',').split(' ').join('_').split(',');
    const conversation = await this.conversationModel.findById(conversation_id);
    conversation.context_prompt = context;
    conversation.category = category;
    conversation.tags = tags_array;
    await conversation.save();
  }

  async updateConversation(conversation_id, parameters, model = null) {
    const tags_array = parameters.tags.split(', ').join(',').split(' ').join('_').split(',');
    const conversation = await this.conversationModel.findById(conversation_id);
    conversation.title = parameters.title;
    conversation.category = parameters.category;
    conversation.tags = tags_array;
    conversation.context_prompt = parameters.context;
    conversation.updated_date = new Date();
    if (model) conversation.default_model = model;
    await conversation.save();
    return conversation._id.toString();
  }

  async doneConversation(conversation_id) {
    const conversation = await this.conversationModel.findById(conversation_id);
    if (conversation.title.indexOf("[Done]") === -1) {
      conversation.title = "[Done] " + conversation.title;
    }
    await conversation.save();
    return conversation._id.toString();
  }

  async updateSummary(conversation_id, summary) {
    const conversation = await this.conversationModel.findById(conversation_id);
    if (conversation) {
      conversation.description = summary;
      await conversation.save();
      return conversation._id.toString();
    } else {
      return null;
    }
  }

  async deleteOneMessage(conversation_id, message_id) {
    const conversation = await this.conversationModel.findById(conversation_id);
    if (conversation) {
      conversation.messages = conversation.messages.filter(d => d != message_id);
      await conversation.save();
    }
    return conversation_id;
  }

  async emailOneMessage(conversation_id, message_id) {
    const conversation = await this.conversationModel.findById(conversation_id);
    await this.messageService.emailOneMessage(message_id, conversation.title);
    return conversation_id;
  }

  async generateMessageArrayForConversation(conversation_id, for_summary = false, use_context = true, context_role = 'system') {
    const messages = [];
    const inject_prompt_lookup = {
      context: "This is some additional context:",
      reference: "Use as reference for guiding your answer:",
      example: "This is an example of the type of output I want:",
    };
    const conversation = await this.conversationModel.findById(conversation_id);

    // Return `null` if conversation has been deleted
    if (!conversation) return null;

    // Set context
    if (use_context) {
      if (for_summary) {
        messages.push({
          role: context_role,
          content: [
            { type: 'text', text: "Hello ChatGPT, during this session, we will be discussing various topics. At the end of our conversation, I will ask you for a summary. This summary should provide a clear and concise overview of the key points and main ideas discussed, without necessarily preserving the original order. The aim is to make the summary easy and quick to read so that anyone can grasp the content of our conversation without needing to read everything. Feel free to rearrange the content for better clarity and coherence. When I am ready for the summary, I will use a specific prompt to request it." }
          ]
        });
      } else {
        let context = conversation.context_prompt;
        if (conversation.knowledge_injects && conversation.knowledge_injects.length > 0) {
          const ids_array = conversation.knowledge_injects.map(d => d.knowledge_id);
          const knowledges = await this.knowledgeService.getKnowledgesByIdArray(ids_array);
          const knowledge_lookup = [];
          knowledges.forEach(d => knowledge_lookup.push(d._id.toString()));
          for (let i = 0; i < conversation.knowledge_injects.length; i++) {
            // Extend context with knowledge
            const use_type = conversation.knowledge_injects[i].use_type;
            const title = knowledges[knowledge_lookup.indexOf(conversation.knowledge_injects[i].knowledge_id)].title;
            const text_content = knowledges[knowledge_lookup.indexOf(conversation.knowledge_injects[i].knowledge_id)].contentMarkdown;

            context += `\n\n---\n\n**${inject_prompt_lookup[use_type]}**\n\n## ${title}\n\n${text_content}\n\n---`;
          }
        }
        if (context.length > 0) {
          messages.push({
            role: context_role,
            content: [
              { type: 'text', text: context }
            ]
          });
        }
      }
    }

    // Set old messages
    const prev_messages = await this.messageService.getMessagesByIdArray(conversation.messages.reverse(), false);
    // Append messages
    const start_i = conversation.max_messages && conversation.max_messages > 0 ? prev_messages.length - conversation.max_messages : 0;
    for (let i = start_i > 0 ? start_i : 0; i < prev_messages.length; i++) {
      const m = prev_messages[i];
      const content = [{ type: 'text', text: m.prompt }];
      for (let x = 0; x < m.images.length && for_summary === false; x++) {
        if (m.images[x].use_flag != 'do not use') {
          const b64 = this.loadImageToBase64(m.images[x].filename);
          content.push({
            type: "image_url",
            image_url: {
              url: `data:image/jpeg;base64,${b64}`,
              detail: `${m.images[x].use_flag === 'high quality' ? 'high' : 'low'}`
            }
          });
        }
      }
      // User prompt
      messages.push({
        role: 'user',
        content
      });
      // Assistant response
      messages.push({
        role: 'assistant',
        content: [
          { type: 'text', text: m.response },
        ]
      });
    }

    return messages;
  }

  async postToConversation(user_id, conversation_id, new_images, parameters, provider="OpenAI", reasoning_effort="medium", private_msg=false, delete_messages=[]) {
    let use_vision = false;
    const vision_messages = [];
    const text_messages = [];
    const inject_prompt_lookup = {
      context: "This is some additional context:",
      reference: "Use as reference for guiding your answer:",
      example: "This is an example of the type of output I want:",
    };

    // Set context
    let context = parameters.context;
    if ("knowledge" in parameters && parameters.knowledge.length > 0) {
      if (!Array.isArray(parameters.knowledge)) {
        // Convert input to an array with the input as its single element
        parameters.knowledge = [parameters.knowledge];
      }
      const knowledges = await this.knowledgeService.getKnowledgesByIdArray(parameters.knowledge);
      const knowledge_lookup = [];
      knowledges.forEach(d => knowledge_lookup.push(d._id.toString()));
      for (let i = 0; i < parameters.knowledge.length; i++) {
        // Extend context with knowledge
        const use_type = parameters[`knowledge_${parameters.knowledge[i]}`];
        const title = knowledges[knowledge_lookup.indexOf(parameters.knowledge[i])].title;
        const text_content = knowledges[knowledge_lookup.indexOf(parameters.knowledge[i])].contentMarkdown;

        context += `\n\n---\n\n**${inject_prompt_lookup[use_type]}**\n\n## ${title}\n\n${text_content}\n\n---`;
      }
    }
    if (context.length > 0) {
      vision_messages.push({
        role: 'system',
        content: [
          { type: 'text', text: context }
        ]
      });
      text_messages.push({
        role: 'system',
        content: context
      });
    }

    // Set previous messages, if not a new conversation
    if (conversation_id != 'new') {
      const conversation = await this.conversationModel.findById(conversation_id);
      const m_id = conversation.messages.filter(d => delete_messages.indexOf(d) === -1).reverse();
      const prev_messages = await this.messageService.getMessagesByIdArray(m_id, false, parameters);
      // Append messages
      const start_i = parameters.max && parameters.max > 0 ? prev_messages.length - parameters.max : 0;
      for (let i = start_i > 0 ? start_i : 0; i < prev_messages.length; i++) {
        const m = prev_messages[i];
        const content = [{ type: 'text', text: m.prompt }];
        for (let x = 0; x < m.images.length; x++) {
          if (m.images[x].filename in parameters) {
            if (parameters[m.images[x].filename] != '0') {
              use_vision = true;
              const b64 = this.loadImageToBase64(m.images[x].filename);
              content.push({
                type: "image_url",
                image_url: {
                  url: `data:image/jpeg;base64,${b64}`,
                  detail: `${parameters[m.images[x].filename] === '2' ? 'high' : 'low'}`
                }
              });
            }
          } else {
            if (m.images[x].use_flag != 'do not use') {
              use_vision = true;
              const b64 = this.loadImageToBase64(m.images[x].filename);
              content.push({
                type: "image_url",
                image_url: {
                  url: `data:image/jpeg;base64,${b64}`,
                  detail: `${m.images[x].use_flag === 'high quality' ? 'high' : 'low'}`
                }
              });
            }
          }
        }
        // User prompt
        vision_messages.push({
          role: 'user',
          content
        });
        text_messages.push({
          role: 'user',
          content: m.prompt
        });
        // Assistant response
        vision_messages.push({
          role: 'assistant',
          content: [
            { type: 'text', text: m.response },
          ]
        });
        text_messages.push({
          role: 'assistant',
          content: m.response,
        });
      }
    }

    // Append input prompt
    vision_messages.push({
      role: 'user',
      content: [
        { type: 'text', text: parameters.prompt }
      ]
    });
    text_messages.push({
      role: 'user',
      content: parameters.prompt,
    });
    // Process input images
    const images = [];
    for (let i = 0; i < new_images.length; i++) {
      use_vision = true;
      const image_data = await this.loadProcessNewImageToBase64(new_images[i]);
      images.push({
        filename: image_data.new_filename,
        use_flag: 'high quality'
      });
      vision_messages[vision_messages.length - 1].content.push({
        type: "image_url",
        image_url: {
          url: `data:image/jpeg;base64,${image_data.b64_img}`,
        }
      });
    }

    // Create new message
    const message_data = await this.messageService.createMessage(use_vision, vision_messages, text_messages, user_id, parameters, images, provider, reasoning_effort, private_msg);

    // Save conversation to database
    const tags_array = parameters.tags.split(', ').join(',').split(' ').join('_').split(',');
    if (conversation_id === "new") {
      const conversation_entry = {
        user_id,
        group_id: Date.now().toString(),
        title: parameters.title,
        description: '[pending]',
        category: parameters.category,
        tags: tags_array,
        context_prompt: parameters.context,
        knowledge_injects: [],
        messages: [ message_data.db_entry._id.toString() ],
        updated_date: new Date(),
        default_model: provider,
        max_messages: parameters.max ? parameters.max : 0,
      };
      if ("knowledge" in parameters) {
        for (let i = 0; i < parameters.knowledge.length; i++) {
          conversation_entry.knowledge_injects.push({
            knowledge_id: parameters.knowledge[i],
            use_type: parameters[`knowledge_${parameters.knowledge[i]}`],
          });
        }
      }
      const conv_entry = await new this.conversationModel(conversation_entry).save();
      return conv_entry._id.toString();
    } else {
      // update existing DB entry
      const conversation = await this.conversationModel.findById(conversation_id);
      conversation.title = parameters.title;
      conversation.description = '[pending update] ' + conversation.description;
      conversation.category = parameters.category;
      conversation.tags = tags_array;
      conversation.context_prompt = parameters.context;
      conversation.knowledge_injects = [];
      conversation.max_messages = parameters.max ? parameters.max : 0;
      if ("knowledge" in parameters) {
        for (let i = 0; i < parameters.knowledge.length; i++) {
          conversation.knowledge_injects.push({
            knowledge_id: parameters.knowledge[i],
            use_type: parameters[`knowledge_${parameters.knowledge[i]}`],
          });
        }
      }
      let msg = conversation.messages.filter(d => delete_messages.indexOf(d) === -1);
      msg.push(message_data.db_entry._id.toString());
      conversation.messages = msg;
      conversation.updated_date = new Date();
      conversation.default_model = provider;
      await conversation.save();
      return conversation._id.toString();
    }
  }

  async askCategory(user_id, new_images, parameters, provider="OpenAI", max_count=10, private_msg=false) {
    if (new_images.length > 0) {
      logger.warning("Images not supported in `askCategory(...)`, and is ignored.")
    }

    const messages = [];
    const context = parameters.context;
    if (context.length > 0) {
      messages.push({
        role: 'system',
        content: [
          { type: 'text', text: context }
        ]
      });
    }

    // Fetch messages
    const category_message = await this.messageService.getMessagesByCategoryUserId(parameters.category, user_id);

    // Generate input prompt
    let prompt = `Based on this content, please answer the following prompt:\n\n${parameters.prompt}`;
    for (let i = 0; i < category_message.length && i < max_count; i++) {
      prompt = `${category_message[i].response}\n\n---\n\n${prompt}`;
    }
    messages.push({
      role: 'user',
      content: [
        { type: 'text', text: prompt }
      ]
    });
    // Process input images
    const images = [];
    // NOT SUPPORTED HERE

    // Generate response
    parameters.category = `Category: ${parameters.category}`;
    parameters.prompt = prompt;
    const message_data = await this.messageService.createMessage(false, messages, messages, user_id, parameters, images, provider, private_msg);

    // Return conversation ID
    // Save conversation to database
    const tags_array = parameters.tags.split(', ').join(',').split(' ').join('_').split(',');
    const conversation_entry = {
      user_id,
      group_id: Date.now().toString(),
      title: parameters.title,
      description: '[pending]',
      category: parameters.category,
      tags: tags_array,
      context_prompt: parameters.context,
      knowledge_injects: [],
      messages: [ message_data.db_entry._id.toString() ],
      updated_date: new Date(),
      default_model: provider,
    };
    const conv_entry = await new this.conversationModel(conversation_entry).save();
    return conv_entry._id.toString();
  }

  async appendMessageToConversation(conversation_id, message_id_to_add, summary = true) {
    const conversation = await this.conversationModel.findById(conversation_id);
    conversation.messages.push(message_id_to_add);

    if (summary) {
      // Generate a new summary
      const messages = await this.messageService.getMessagesByIdArray(conversation.messages);
      const api_messages = [];
      api_messages.push({
        role: 'system',
        content: [
          { type: 'text', text: conversation.context_prompt }
        ]
      });
      messages.forEach(m => {
        api_messages.push({
          role: 'user',
          content: [
            { type: 'text', text: m.prompt }
          ]
        });
        api_messages.push({
          role: 'assistant',
          content: [
            { type: 'text', text: m.response }
          ]
        });
      });
      const summary = await this.messageService.createMessagesSummary(api_messages);
      conversation.description = summary;
    }

    conversation.updated_date = new Date();
    await conversation.save();
    return conversation._id.toString();
  }

  async generateImage(params) {
    const conversation = await this.conversationModel.findById(params.id);
    const image_name = await this.messageService.generateImage2(params, conversation);
    return image_name;
  }

  /**
   * Create an AI generated title for conversation and update database
   * @param {*} id 
   */
  async aiTitle(id) {
    const conversation = await this.conversationModel.findById(id);
    const title = await this.messageService.CreateTitle(conversation.messages);
    conversation.title = title;
    await conversation.save();
    return title;
  }

  async deleteConversation(id) {
    return await this.conversationModel.deleteOne({_id: id});
  }

  loadImageToBase64(filename) {
    const imagePath = resolveFileWithinDirectory(
      path.join(__dirname, '../public/img'),
      filename,
      { directChild: true }
    );
    const img_buffer = fs.readFileSync(imagePath);
    const b64_img = Buffer.from(img_buffer).toString('base64');
    return b64_img;
  }

  async loadProcessNewImageToBase64(filename) {
    const suppliedPath = path.isAbsolute(filename) ? filename : path.resolve(filename);
    const temporaryPath = resolveFileWithinDirectory(
      path.join(__dirname, '../tmp_data'),
      suppliedPath,
      { directChild: true }
    );
    const file_data = fs.readFileSync(temporaryPath);
    const img_data = await sharp(file_data);
    const metadata = await img_data.metadata();
    let short_side = metadata.width < metadata.height ? metadata.width : metadata.height;
    let long_side = metadata.width > metadata.height ? metadata.width : metadata.height;
    let scale = 1;
    if (short_side > 768 || long_side > 2048) {
      if (768 / short_side < scale) scale = 768 / short_side;
      if (2048 / long_side < scale) scale = 2048 / long_side;
    }
    const scale_img = await img_data.resize({ width: Math.round(metadata.width * scale) });
    const img_buffer = await scale_img.jpeg().toBuffer();
    const new_filename = `UP-${createSafeUploadName('upload.jpg')}`;
    const outputPath = resolveFileWithinDirectory(
      path.join(__dirname, '../public/img'),
      new_filename,
      { directChild: true }
    );
    fs.writeFileSync(outputPath, img_buffer);
    const b64_img = Buffer.from(img_buffer).toString('base64');
    return { new_filename, b64_img };
  }

  /*****
   * TOOLS TEST
   */
  async postToConversationTool(user_id, conversation_id, parameters) {
    const text_messages = [];

    // Set context
    let context = parameters.context;
    if (context.length > 0) {
      text_messages.push({
        role: 'system',
        content: context
      });
    }

    // Set previous messages, if not a new conversation
    if (conversation_id != 'new') {
      const conversation = await this.conversationModel.findById(conversation_id);
      const m_id = conversation.messages;
      const prev_messages = await this.messageService.getMessagesByIdArray(m_id, false, parameters);
      // Append messages
      for (let i = 0; i < prev_messages.length; i++) {
        const m = prev_messages[i];
        text_messages.push({
          role: 'user',
          content: m.prompt
        });
        // Assistant response
        text_messages.push({
          role: 'assistant',
          content: m.response,
        });
      }
    }

    // Append input prompt
    text_messages.push({
      role: 'user',
      content: parameters.prompt,
    });

    // Create new message
    const message_data = await this.messageService.createMessageTool(text_messages, user_id, parameters);

    // Save conversation to database
    const tags_array = parameters.tags.split(', ').join(',').split(' ').join('_').split(',');
    if (conversation_id === "new") {
      const conversation_entry = {
        user_id,
        group_id: Date.now().toString(),
        title: parameters.title,
        description: '[pending]',
        category: parameters.category,
        tags: tags_array,
        context_prompt: parameters.context,
        knowledge_injects: [],
        messages: [ message_data.db_entry._id.toString() ],
        updated_date: new Date(),
      };
      if ("knowledge" in parameters) {
        for (let i = 0; i < parameters.knowledge.length; i++) {
          conversation_entry.knowledge_injects.push({
            knowledge_id: parameters.knowledge[i],
            use_type: parameters[`knowledge_${parameters.knowledge[i]}`],
          });
        }
      }
      const conv_entry = await new this.conversationModel(conversation_entry).save();
      return conv_entry._id.toString();
    } else {
      // update existing DB entry
      const conversation = await this.conversationModel.findById(conversation_id);
      conversation.title = parameters.title;
      conversation.description = '[pending update] ' + conversation.description;
      conversation.category = parameters.category;
      conversation.tags = tags_array;
      conversation.context_prompt = parameters.context;
      conversation.knowledge_injects = [];
      if ("knowledge" in parameters) {
        for (let i = 0; i < parameters.knowledge.length; i++) {
          conversation.knowledge_injects.push({
            knowledge_id: parameters.knowledge[i],
            use_type: parameters[`knowledge_${parameters.knowledge[i]}`],
          });
        }
      }
      conversation.messages.push(message_data.db_entry._id.toString());
      conversation.updated_date = new Date();
      await conversation.save();
      return conversation._id.toString();
    }
  }

  // CHAT5
  // CHAT5
  // CHAT5
  // CHAT5
  // CHAT5
  async createNewConversation(userId, settings = DEFAULT_SETTINGS, conv_property = DEFAULT_PROPERTY, workHubId) {
    const memberList = Array.isArray(conv_property.members) ? [...conv_property.members] : [];
    if (memberList.indexOf(userId) === -1) memberList.push(userId);

    const mergedSettings = {
      ...DEFAULT_SETTINGS,
      ...(settings || {}),
    };

    const tags = Array.isArray(conv_property.tags)
      ? [...conv_property.tags]
      : (typeof conv_property.tags === 'string' && conv_property.tags.length > 0
        ? [conv_property.tags]
        : [...DEFAULT_PROPERTY.tags]);

    const conv = new Conversation5Model({
      workHubId,
      title: conv_property.title || DEFAULT_PROPERTY.title,
      summary: conv_property.summary || '',
      category: conv_property.category || DEFAULT_PROPERTY.category,
      tags,
      metadata: mergedSettings,
      members: memberList.filter(d => typeof d === 'string' && d.length > 0),
      messages: []
    });
    await conv.save();
    return conv;
  }

  async findOrCreateEmptyConversation({ userId, settings = {}, properties = {}, workHubId } = {}) {
    const normalizedUser = String(userId);
    let conversation = await Conversation5Model.findOne({
      members: normalizedUser,
      workHubId: workHubId || null,
      messages: { $size: 0 }
    });

    let shouldSave = false;
    if (conversation) {
      const metadataUpdates = Object.keys(settings || {});
      if (metadataUpdates.length > 0) {
        conversation.metadata = {
          ...DEFAULT_SETTINGS,
          ...(conversation.metadata || {}),
          ...settings,
        };
        shouldSave = true;
      }
      const propertyUpdates = Object.keys(properties || {});
      if (propertyUpdates.length > 0) {
        if (properties.title && properties.title.trim().length > 0) {
          conversation.title = properties.title.trim();
          shouldSave = true;
        }
        if (properties.category && properties.category.trim().length > 0) {
          conversation.category = properties.category.trim();
          shouldSave = true;
        }
        if (Array.isArray(properties.tags)) {
          const cleanedTags = [...new Set(properties.tags.filter(tag => typeof tag === 'string' && tag.trim().length > 0).map(tag => tag.trim()))];
          if (cleanedTags.length > 0) {
            conversation.tags = cleanedTags;
            shouldSave = true;
          }
        }
        if (Array.isArray(properties.members)) {
          const members = [...new Set(properties.members.concat([normalizedUser]).filter(m => typeof m === 'string' && m.length > 0))];
          conversation.members = members;
          shouldSave = true;
        }
      }

      if (!conversation.members.includes(normalizedUser)) {
        conversation.members.push(normalizedUser);
        shouldSave = true;
      }

      if (shouldSave) {
        conversation.updatedAt = new Date();
        await conversation.save();
      }
      return conversation;
    }

    const mergedProps = {
      ...DEFAULT_PROPERTY,
      ...(properties || {}),
      members: Array.isArray(properties.members) ? [...properties.members] : [],
    };

    return this.createNewConversation(userId, { ...DEFAULT_SETTINGS, ...settings }, mergedProps, workHubId);
  }

  async copyConversationToChat5({ sourceConversationId, userId, deepCopy = false }) {
    const normalizedId = String(sourceConversationId);
    let sourceConversation = await Conversation5Model.findById(normalizedId);
    const normalizedUser = String(userId);

    if (!sourceConversation) {
      const legacyConversation = await this.conversationModel.findById(normalizedId);
      if (!legacyConversation) {
        throw new Error('Conversation not found');
      }

      const convertedConversation = this.convertOldConversation(legacyConversation);
      const newMessageIds = await this.messageService.convertOldMessages(convertedConversation.messages);
      const memberSet = new Set([...(convertedConversation.members || []), normalizedUser]);

      const newConversation = new Conversation5Model({
        title: convertedConversation.title,
        summary: convertedConversation.summary,
        category: convertedConversation.category,
        tags: Array.isArray(convertedConversation.tags) ? [...convertedConversation.tags] : [],
        metadata: convertedConversation.metadata,
        members: [...memberSet].filter(Boolean),
        messages: newMessageIds,
      });

      await newConversation.save();
      const messages = await this.messageService.loadMessagesInNewFormat(newConversation.messages, true);
      return { conversation: newConversation, messages, source: 'chat4', deepCopied: true };
    }

    const sourceMetadata = {
      ...DEFAULT_SETTINGS,
      ...(sourceConversation.metadata || {}),
    };
    const memberSet = new Set([...(sourceConversation.members || []), normalizedUser]);

    let messageIds = [];
    if (deepCopy) {
      const { ids } = await this.messageService.cloneMessages({ messageIds: sourceConversation.messages });
      messageIds = ids;
    } else {
      messageIds = [...sourceConversation.messages];
    }

    const newConversation = new Conversation5Model({
      title: sourceConversation.title,
      summary: sourceConversation.summary,
      category: sourceConversation.category,
      tags: Array.isArray(sourceConversation.tags) ? [...sourceConversation.tags] : [],
      metadata: sourceMetadata,
      members: [...memberSet].filter(Boolean),
      messages: messageIds,
    });

    await newConversation.save();
    const messages = await this.messageService.loadMessagesInNewFormat(newConversation.messages, true);
    return { conversation: newConversation, messages, source: 'chat5', deepCopied: !!deepCopy };
  }

  async appendMessages(conversationId, messageIds = []) {
    if (!Array.isArray(messageIds) || messageIds.length === 0) {
      return await Conversation5Model.findById(conversationId);
    }

    const conversation = await Conversation5Model.findById(conversationId);
    if (!conversation) {
      throw new Error('Conversation not found in chat5 database. Please convert or copy it before appending messages.');
    }

    conversation.messages.push(...messageIds.map(id => id.toString()));
    conversation.updatedAt = new Date();
    await conversation.save();
    return conversation;
  }

  async loadConversation(conversationId) {
    const conv = await Conversation5Model.findById(conversationId);
    if (conv) {
      const msg = await this.messageService.loadMessagesInNewFormat(conv.messages, true);
      return {conv, msg, source: 'conversation5'};
    }

    // Try old database
    const oldConv = await this.conversationModel.findById(conversationId);
    if (oldConv) {
      const convertedConv = this.convertOldConversation(oldConv);
      convertedConv._id = conversationId;
      const msg = await this.messageService.loadMessagesInNewFormat(oldConv.messages, false);
      return {conv: convertedConv, msg, source: 'conversation4'};
    }

    throw new Error("Conversation not found");
  }

  convertOldConversation(conversation) {
    const newFormat = {
      title: conversation.title,
      summary: conversation.description,
      category: conversation.category,
      tags: conversation.tags,
      messages: conversation.messages,
      metadata: {
        contextPrompt: conversation.context_prompt,
        model: conversation.default_model ? conversation.default_model : "gpt-6-luna",
        maxMessages: conversation.max_messages ? conversation.max_messages : 999,
        startMessageId: null,
        maxAudioMessages: 3,
        tools: [],
        reasoning: "medium",
        mode: "standard",
        outputFormat: "text",
      },
      members: [conversation.user_id],
    };
    const conv = new Conversation5Model(newFormat);
    return conv;
  }

  async ensureConversation5(conversationId) {
    if (!conversationId) return { conversation: null, migrated: false };

    let conversation = await Conversation5Model.findById(conversationId);
    if (conversation) {
      return { conversation, migrated: false };
    }

    const oldConversation = await this.conversationModel.findById(conversationId);
    if (!oldConversation) {
      return { conversation: null, migrated: false };
    }

    const converted = this.convertOldConversation(oldConversation);
    converted._id = oldConversation._id;
    converted.messages = await this.messageService.convertOldMessages(oldConversation.messages);
    converted.updatedAt = new Date();
    await converted.save();

    return { conversation: converted, migrated: true };
  }

  async postToConversationNew({
    conversationId,
    authorizedMember = null,
    userId,
    requestPrincipal = null,
    messageContent,
    messageType,
    generateAI = false,
    completionWindow = 'soonest',
    s,
    c,
  }) {
    let conversation = authorizedMember
      ? await Conversation5Model.findOne({ _id: conversationId, members: { $all: [authorizedMember], $size: 1 } })
      : await Conversation5Model.findById(conversationId);

    if (!conversation && authorizedMember) throw new Error('Conversation not found');

    if (!conversation) {
      const oldConv = await this.conversationModel.findById(conversationId);
      if (oldConv) {
        conversation = this.convertOldConversation(oldConv);
        conversation.messages = await this.messageService.convertOldMessages(conversation.messages);
        await conversation.save(); // Conversation persisted now!
      } else {
        throw new Error("Conversation not found");
      }
    }

    // Update settings
    if (s) {
      conversation.metadata.contextPrompt = s.contextPrompt;
      conversation.metadata.model = s.model;
      conversation.metadata.maxMessages = s.maxMessages;
      conversation.metadata.maxAudioMessages = s.maxAudioMessages;
      conversation.metadata.tools = s.tools;
      conversation.metadata.reasoning = s.reasoning;
      if (typeof s.mode === 'string' && s.mode.length > 0) {
        conversation.metadata.mode = s.mode;
      } else if (!conversation.metadata.mode) {
        conversation.metadata.mode = 'standard';
      }
      conversation.metadata.verbosity = s.verbosity;
      conversation.metadata.outputFormat = s.outputFormat;
    }
    if (c) {
      const members = c.members;
      const isBotMessage = typeof userId === 'string' && userId.toLowerCase() === 'bot';
      if (!isBotMessage && members.indexOf(userId) === -1) members.push(userId);
      conversation.title = c.title;
      conversation.category = c.category;
      conversation.tags = c.tags;
      conversation.members = members.filter(d => d.length > 0);
    }

    // Add user message(s)
    let userMessage = null;
    const userMessages = [];
    const messageContentArray = Array.isArray(messageContent)
      ? messageContent.filter(Boolean)
      : (messageContent ? [messageContent] : []);
    const messageTypeArray = Array.isArray(messageType) ? messageType : [messageType];
    const imageBatch = Array.isArray(messageContent) && messageTypeArray.every(type => type === 'image');

    if (generateAI) {
      // Validate the same selected history plus the proposed prompt before any
      // new user message is persisted. Submission still rechecks provider policy.
      await this.messageService.validateAIMessageInput({ conversation: this.normalizeMembersForAI(conversation),
        pendingMessages: messageContentArray.map((content, index) => ({
          _id: `pending-input-${index}`, user_id: userId,
          content: imageBatch ? { ...content, image: content.fileName } : content,
          contentType: messageTypeArray[index] || messageTypeArray[0] || 'text',
        })) });
    }

    if (messageContentArray.length > 0) {
      if (imageBatch) {
        const createdImages = await this.messageService.createImageMessagesBatch({
          userId,
          category: conversation.category,
          tags: conversation.tags,
          images: messageContentArray,
        });
        for (const msg of createdImages) {
          conversation.messages.push(msg._id.toString());
          userMessages.push(msg);
        }
      } else {
        for (let i = 0; i < messageContentArray.length; i++) {
          const content = messageContentArray[i];
          const type = messageTypeArray[i] || messageTypeArray[0] || 'text';
          const msg = await this.messageService.createMessageNew({
            userId,
            content,
            contentType: type,
            category: conversation.category,
            tags: conversation.tags,
            conversationId: conversation._id,
          });
          conversation.messages.push(msg._id.toString());
          userMessages.push(msg);
        }
      }
      userMessage = userMessages.length > 0 ? userMessages[userMessages.length - 1] : null;
    }

    // Commit the prompt association before any external generation can fail.
    if (generateAI) {
      conversation.updatedAt = new Date();
      await conversation.save();
    }

    // Generate AI response
    let aiMessages = [];
    let sentCompletionWindow = null;
    if (generateAI) {
      try {
        const conversationForAI = this.normalizeMembersForAI(conversation);
        const {
          response_id,
          response_provider,
          msg,
          messages: generatedMessages,
          completionWindow: effectiveWindow,
        } = await this.messageService.generateAIMessage({conversation: conversationForAI, completionWindow,
          ...(authorizedMember ? { maxOutputTokens: 4096, privateRequest: true } : {}),
        });
        sentCompletionWindow = effectiveWindow;
        const messagesToAppend = Array.isArray(generatedMessages) && generatedMessages.length > 0
          ? generatedMessages
          : (msg ? [msg] : []);
        let placeholder_id = null;
        const existingMessageIds = new Set(conversation.messages.map(id => id.toString()));
        for (const generatedMessage of messagesToAppend) {
          if (!generatedMessage || !generatedMessage._id) continue;
          const messageId = generatedMessage._id.toString();
          if (!existingMessageIds.has(messageId)) {
            conversation.messages.push(messageId);
            existingMessageIds.add(messageId);
          }
          aiMessages.push(generatedMessage);
        }
        if (msg && msg._id) {
          placeholder_id = msg._id.toString();
        }

        if (response_id && placeholder_id) {
          // Save pending request
          const pending_req = {
            response_id,
            conversation_id: conversation._id.toString(),
            placeholder_id,
          };
          const initiatedBy = normalizeInitiatingPrincipal(requestPrincipal);
          if (initiatedBy) pending_req.initiatedBy = initiatedBy;
          if (String(response_provider).toLowerCase() === 'ollama') {
            pending_req.provider = OLLAMA_RESPONSE_PROVIDER;
            pending_req.toolRound = 1;
          }
          const pr = new PendingRequests(pending_req);
          await pr.save();
        }
      } catch (error) {
        // The caller can publish saved prompts and offer a generation-only
        // retry; never invite resubmission of an already-persisted prompt.
        Object.defineProperties(error, {
          savedUserMessages: { value: userMessages, configurable: true },
          conversationId: { value: String(conversation._id), configurable: true },
        });
        throw error;
      }
    }

    // Save changes
    conversation.updatedAt = new Date();
    await conversation.save();

    return { conversation, userMessage, userMessages, aiMessages, completionWindow: sentCompletionWindow };
  }

  async draftPromptForConversation({ conversationId, personality, responseType, notes = '', userName = 'draft-tool' }) {
    if (!conversationId || conversationId === 'NEW') {
      throw new Error('Drafting requires an existing conversation.');
    }

    const conversation = await Conversation5Model.findById(conversationId);
    if (!conversation) {
      throw new Error('Conversation not found.');
    }

    const messages = await this.messageService.loadMessagesInNewFormat(conversation.messages, true);
    const swappedMessages = messages.map((message) => {
      if (!message) return message;
      const base = typeof message.toObject === 'function'
        ? message.toObject({ depopulate: true })
        : JSON.parse(JSON.stringify(message));
      base.user_id = message.user_id === 'bot'
        ? (userName || 'draft-user')
        : 'bot';
      return base;
    });

    const personaInstructions = personality && typeof personality.instructions === 'string'
      ? personality.instructions.trim()
      : '';
    const responseInstructions = responseType && typeof responseType.instructions === 'string'
      ? responseType.instructions.trim()
      : '';

    if (!personaInstructions || !responseInstructions) {
      throw new Error('Missing drafting instructions.');
    }

    const personaLabel = personality && personality.name ? personality.name : 'Selected personality';
    const responseLabel = responseType && responseType.label ? responseType.label : 'Selected response type';
    const sanitizedNotes = typeof notes === 'string' ? notes.trim() : '';
    const clippedNotes = sanitizedNotes.length > 0 ? sanitizedNotes.slice(0, 2000) : '';

    const guidance = 'Respond naturally in this persona\'s voice, align with the response goal, reference recent conversation details when useful, and keep the message grounded and helpful.';

    const contextSections = [
      `Persona (${personaLabel}):\n${personaInstructions}`,
      `Response goal (${responseLabel}):\n${responseInstructions}`,
      `Interaction guidance:\n${guidance}`,
      clippedNotes ? `Additional notes from ${userName}:\n${clippedNotes}` : null,
    ].filter(Boolean);

    const contextPrompt = contextSections.join('\n\n');

    const draftText = await this.messageService.generateDraftResponseWithModel({
      conversation,
      messages: swappedMessages,
      contextPrompt,
      appendedInstructions: '',
      modelName: 'cydonia:24b-q6',
      userId: userName,
    });

    return draftText;
  }

  async updateSettings(conversationId, settingsUpdates) {
    let conversation = await Conversation5Model.findById(conversationId);

    if (!conversation) {
      const oldConv = await this.conversationModel.findById(conversationId);
      if (oldConv) {
        conversation = this.convertOldConversation(oldConv);
        conversation.messages = this.messageService.convertOldMessages(conversation.messages);
        await conversation.save();
      } else {
        throw new Error("Conversation not found");
      }
    }

    conversation.metadata = {...conversation.metadata, ...settingsUpdates};
    conversation.updatedAt = new Date();
    await conversation.save();
    return conversation;
  }

  async updateConversationDetails(conversationId, updates) {
    const conversation = await Conversation5Model.findById(conversationId);
    if (!conversation) return null;

    const sanitizeArray = (value) => {
      if (!Array.isArray(value)) return [];
      return [...new Set(value.map(v => (typeof v === 'string' ? v.trim() : '')).filter(v => v.length > 0))];
    };

    if (typeof updates.title === 'string') {
      conversation.title = updates.title.trim() || conversation.title;
    }
    if (typeof updates.category === 'string' && updates.category.trim().length > 0) {
      conversation.category = updates.category.trim();
    }
    if (Array.isArray(updates.tags)) {
      const cleanedTags = sanitizeArray(updates.tags);
      conversation.tags = cleanedTags;
    }
    if (Array.isArray(updates.members)) {
      const cleanedMembers = sanitizeArray(updates.members);
      // A blank Members input must not orphan an existing conversation.
      if (cleanedMembers.length > 0) {
        conversation.members = cleanedMembers;
      }
    }
    if (typeof updates.summary === 'string') {
      conversation.summary = updates.summary.trim();
    }

    const meta = conversation.metadata || {};
    if (typeof updates.contextPrompt === 'string') {
      meta.contextPrompt = updates.contextPrompt;
    }
    if (typeof updates.model === 'string' && updates.model.trim().length > 0) {
      meta.model = updates.model.trim();
    }
    if (typeof updates.reasoning === 'string' && updates.reasoning.trim().length > 0) {
      meta.reasoning = updates.reasoning.trim();
    }
    if (updates.mode === 'standard' || updates.mode === 'pro') {
      meta.mode = updates.mode;
    }
    if (typeof updates.verbosity === 'string' && updates.verbosity.trim().length > 0) {
      meta.verbosity = updates.verbosity.trim();
    }
    if (typeof updates.maxMessages !== 'undefined') {
      const parsed = parseInt(updates.maxMessages, 10);
      if (!Number.isNaN(parsed) && parsed > 0) {
        meta.maxMessages = parsed;
      }
    }
    if (typeof updates.startMessageId === 'string') {
      const startMessageId = updates.startMessageId.trim();
      meta.startMessageId = startMessageId.length > 0 ? startMessageId : null;
    }
    if (Array.isArray(updates.tools)) {
      meta.tools = sanitizeArray(updates.tools);
    }

    conversation.metadata = meta;
    conversation.updatedAt = new Date();
    await conversation.save();
    return conversation;
  }

  async updateMessageArray(conversationId, newArray) {
    let conversation = await Conversation5Model.findById(conversationId);
    conversation.messages = newArray;
    await conversation.save();
  }

  normalizeMembersForAI(conversation) {
    if (!conversation) return conversation;
    const clone = typeof conversation.toObject === 'function'
      ? conversation.toObject({ depopulate: true })
      : JSON.parse(JSON.stringify(conversation));
    const members = Array.isArray(clone.members) ? clone.members : [];
    const seen = new Set();
    const cleaned = [];
    for (const member of members) {
      if (typeof member !== 'string') continue;
      const trimmed = member.trim();
      if (trimmed.length === 0) continue;
      const normalized = trimmed.startsWith('AGENT_') ? trimmed.slice(6) : trimmed;
      if (seen.has(normalized)) continue;
      seen.add(normalized);
      cleaned.push(normalized);
    }
    clone.members = cleaned;
    return clone;
  }

  async hideLastVisibleMessage(conversationId) {
    const { conversation } = await this.ensureConversation5(conversationId);
    if (!conversation) throw new Error('Conversation not found in chat5 database');

    const messageIds = Array.isArray(conversation.messages) ? conversation.messages : [];
    for (let i = messageIds.length - 1; i >= 0; i--) {
      const messageId = messageIds[i];
      if (!messageId) continue;
      const message = await Chat5Model.findById(messageId);
      if (!message || message.hideFromBot) continue;

      message.hideFromBot = true;
      await message.save();

      conversation.updatedAt = new Date();
      await conversation.save();

      return { conversation, message };
    }

    return { conversation, message: null };
  }

  // Visibility belongs to the linked Chat5 message. Start and removal belong to its parent.
  async changeChatMessage(conversationId, member, messageId, action) {
    if (typeof member !== 'string' || !member.trim()) return false;
    const scope = { _id: conversationId, members: member, messages: messageId };
    if (action === 'start') {
      const result = await Conversation5Model.updateOne(scope, { $set: { 'metadata.startMessageId': messageId } });
      return result.matchedCount === 1;
    }
    if (action === 'hide' || action === 'show') {
      if (!await Conversation5Model.exists(scope)) return false;
      const result = await Chat5Model.updateOne({ _id: messageId }, { $set: { hideFromBot: action === 'hide' } });
      return result.matchedCount === 1;
    }
    if (action !== 'remove') return false;
    const updated = await updateConversationMessages(Conversation5Model, conversationId, {
      member, requiredMessageId: messageId, remove: [messageId],
    });
    if (!updated) return false;
    try {
      await this.detachUnreferencedEmbedding(conversationId, messageId);
    } catch (error) {
      // Detachment is committed. Report the cleanup failure without asking the client to repeat the edit.
      logger.error('Check embedding cleanup after Chat5 message removal', {
        category: 'chat_embedding', metadata: { conversationId, messageId, errorName: error?.name || 'Error' },
      });
    }
    return true;
  }

  async detachUnreferencedEmbedding(conversationId, messageId) {
    if (await Conversation5Model.exists({ messages: messageId })) return;
    const embeddingIntent = { embeddingDetachedAt: new Date(), embeddingStatus: 'delete_pending', embeddingContentHash: null };
    const detached = await Chat5Model.updateOne({ _id: messageId, contentType: 'text' }, { $set: embeddingIntent });
    if (detached.modifiedCount && typeof this.messageService.syncTextEmbedding === 'function') {
      await this.messageService.syncTextEmbedding({
        message: { _id: messageId, contentType: 'text', ...embeddingIntent }, conversationId,
      });
    }
  }

  async removeLastVisibleMessage(conversationId) {
    const { conversation } = await this.ensureConversation5(conversationId);
    if (!conversation) throw new Error('Conversation not found in chat5 database');

    const messageIds = Array.isArray(conversation.messages) ? [...conversation.messages] : [];
    if (messageIds.length === 0) {
      return { conversation, removedIds: [] };
    }

    let lastVisibleIndex = -1;
    let anchorIndex = -1;

    for (let i = messageIds.length - 1; i >= 0; i--) {
      const messageId = messageIds[i];
      if (!messageId) continue;
      const message = await Chat5Model.findById(messageId);
      if (!message || message.hideFromBot) continue;

      if (lastVisibleIndex === -1) {
        lastVisibleIndex = i;
      } else {
        anchorIndex = i;
        break;
      }
    }

    if (lastVisibleIndex === -1) {
      return { conversation, removedIds: [] };
    }

    const keepLength = anchorIndex >= 0 ? anchorIndex + 1 : 0;
    const removedIds = messageIds.slice(keepLength).map((id) => (id ? id.toString() : id));

    if (!removedIds.length) {
      return { conversation, removedIds: [] };
    }

    const updatedConversation = await updateConversationMessages(Conversation5Model, conversationId, { remove: removedIds });
    for (const messageId of removedIds) {
      await this.detachUnreferencedEmbedding(conversationId, messageId);
    }

    return {
      conversation: updatedConversation,
      removedIds,
      removedVisibleId: messageIds[lastVisibleIndex] ? messageIds[lastVisibleIndex].toString() : null,
      anchorMessageId: anchorIndex >= 0 && messageIds[anchorIndex] ? messageIds[anchorIndex].toString() : null,
    };
  }

  async generateTitle(conversationId) {
    let conversation = await Conversation5Model.findById(conversationId);
    const title = await this.messageService.GenerateTitle(conversation.messages);
    conversation.title = title;
    await conversation.save();
    return title;
  }

  async generateSummaryNew(conversationId) {
    const conversation = await Conversation5Model.findById(conversationId);
    if (!conversation) {
      throw new Error('Conversation not found in conversation5 database');
    }

    const messages = await this.messageService.loadMessagesInNewFormat(conversation.messages, true);
    const summary = await this.messageService.generateChat5Summary({ conversation, messages });
    conversation.summary = summary;
    conversation.updatedAt = new Date();
    await conversation.save();

    return summary;
  }

  async listUserConversations(userId) {
    const newConvs = await Conversation5Model.find({members: userId});
    const oldConvs = await this.conversationModel.find({user_id: userId});

    // Legacy metadata used by the conversation list and its previews.
    const oldConvsConverted = oldConvs.map(conv => {
      return {
        _id: conv._id,
        title: conv.title,
        summary: conv.description,
        tags: conv.tags,
        messages: conv.messages,
        members: [conv.user_id],
        metadata: { model: conv.default_model || 'gpt-6-luna' },
        updatedAt: conv.updated_date,
        category: conv.category,
        old: true,
      };
    });

    return [...newConvs, ...oldConvsConverted];
  }

  async fetchPending() {
    const pendingItems = await PendingRequests.find({
      $or: [
        ...activeRecoveryCondition().$or,
        { recoveryState: 'tool_wait' },
      ],
    });
    return pendingItems
      .map(pending => pending?.conversation_id)
      .filter(Boolean);
  }

  async pendingPlaceholderExists(pending) {
    if (!pending?.conversation_id || !pending?.placeholder_id) {
      return false;
    }

    try {
      const [conversationReference, placeholder] = await Promise.all([
        Conversation5Model.exists({
          _id: pending.conversation_id,
          messages: pending.placeholder_id,
        }),
        Chat5Model.exists({ _id: pending.placeholder_id }),
      ]);

      return Boolean(conversationReference && placeholder);
    } catch (error) {
      if (error?.name === 'CastError') {
        return false;
      }
      throw error;
    }
  }

  async removePendingPlaceholderReference(pending) {
    if (!pending?.conversation_id || !pending?.placeholder_id) {
      return false;
    }

    const result = await Conversation5Model.updateOne(
      { _id: pending.conversation_id, messages: String(pending.placeholder_id) },
      { $pull: { messages: String(pending.placeholder_id) }, $inc: { __v: 1 } },
    );
    return result.modifiedCount > 0;
  }

  async deletePendingPlaceholderDocument(pending) {
    if (!pending?.placeholder_id) {
      return 0;
    }
    if (!this.messageService || typeof this.messageService.deleteMessages !== 'function') {
      throw new Error('Chat message deletion service is unavailable.');
    }
    return this.messageService.deleteMessages([pending.placeholder_id], {
      conversationId: pending.conversation_id || null,
    });
  }

  async cleanupPendingPlaceholder(pending, {
    removeReference = false,
    outcome = 'terminal',
  } = {}) {
    const placeholderId = pending?.placeholder_id?.toString?.()
      || pending?.placeholder_id
      || null;
    if (!placeholderId) {
      return {
        ok: true,
        status: 'skipped',
        placeholderId: null,
        referenceRemoved: false,
        deletedCount: 0,
        error: null,
      };
    }

    let referenceRemoved = false;
    try {
      referenceRemoved = removeReference
        ? await this.removePendingPlaceholderReference(pending)
        : false;
      const deletedCount = await this.deletePendingPlaceholderDocument(pending);
      return {
        ok: true,
        status: 'cleaned',
        placeholderId,
        referenceRemoved,
        deletedCount,
        error: null,
      };
    } catch (error) {
      const errorMessage = error?.message || String(error);
      logger.error('Failed to clean up AI response placeholder', {
        category: 'openai_webhook_recovery',
        metadata: {
          responseId: pending?.response_id || null,
          provider: getPendingResponseProvider(pending),
          pendingId: pending?._id?.toString?.() || pending?._id || null,
          outcome,
          error: errorMessage,
        },
      });
      return {
        ok: false,
        status: 'deferred',
        placeholderId,
        referenceRemoved,
        deletedCount: 0,
        error: errorMessage,
      };
    }
  }

  async markPendingPlaceholderCleanup(pending, {
    checkedAt = new Date(),
    outcome = 'terminal',
  } = {}) {
    const cleanupPendingAt = pending?.cleanupPendingAt instanceof Date
      && Number.isFinite(pending.cleanupPendingAt.getTime())
      ? pending.cleanupPendingAt
      : checkedAt;
    await this.updateClaimedPending(
      pending,
      {
        $set: {
          recoveryState: 'cleanup_pending',
          cleanupPendingAt,
          cleanupOutcome: outcome,
          cleanupLastError: null,
          lastCheckedAt: checkedAt,
          nextCheckAt: checkedAt,
          processingStartedAt: checkedAt,
        },
      },
    );
    pending.recoveryState = 'cleanup_pending';
    pending.cleanupPendingAt = cleanupPendingAt;
    pending.cleanupOutcome = outcome;
    pending.cleanupLastError = null;
    pending.processingStartedAt = checkedAt;
  }

  async deferPendingPlaceholderCleanup(pending, cleanupResult, {
    checkedAt = new Date(),
    outcome = pending?.cleanupOutcome || 'terminal',
  } = {}) {
    const cleanupAttemptCount = normalizeAttemptCount(pending?.cleanupAttemptCount) + 1;
    const nextCheckAt = getNextPlaceholderCleanupAt(checkedAt, cleanupAttemptCount);
    const cleanupPendingAt = pending?.cleanupPendingAt instanceof Date
      && Number.isFinite(pending.cleanupPendingAt.getTime())
      ? pending.cleanupPendingAt
      : checkedAt;
    await this.updateClaimedPending(
      pending,
      {
        $set: {
          recoveryState: 'cleanup_pending',
          cleanupAttemptCount,
          cleanupLastError: cleanupResult?.error || 'Placeholder cleanup did not complete',
          cleanupPendingAt,
          cleanupOutcome: outcome,
          lastCheckedAt: checkedAt,
          nextCheckAt,
          processingStartedAt: null,
        },
      },
    );
    pending.recoveryState = 'cleanup_pending';
    pending.cleanupAttemptCount = cleanupAttemptCount;
    pending.cleanupLastError = cleanupResult?.error || 'Placeholder cleanup did not complete';
    pending.cleanupPendingAt = cleanupPendingAt;
    pending.cleanupOutcome = outcome;
    pending.nextCheckAt = nextCheckAt;
    pending.processingStartedAt = null;
    return {
      ...cleanupResult,
      status: 'deferred',
      attemptCount: cleanupAttemptCount,
      nextCheckAt,
    };
  }

  async finishPendingPlaceholderCleanup(pending, cleanupResult, {
    checkedAt = new Date(),
    preserveAbandoned = false,
  } = {}) {
    if (preserveAbandoned) {
      await this.updateClaimedPending(
        pending,
        {
          $set: {
            recoveryState: 'abandoned',
            cleanupLastError: null,
            lastCheckedAt: checkedAt,
            nextCheckAt: null,
            processingStartedAt: null,
          },
          $unset: {
            cleanupPendingAt: 1,
            cleanupOutcome: 1,
          },
        },
      );
    } else {
      await PendingRequests.deleteOne(pendingClaimFilter(pending));
    }
    return cleanupResult;
  }

  async finalizeTerminalPendingPlaceholder(pending, {
    checkedAt = new Date(),
    outcome = 'terminal',
    preserveAbandoned = false,
    removeReference = false,
  } = {}) {
    await this.markPendingPlaceholderCleanup(pending, { checkedAt, outcome });
    const cleanupResult = await this.cleanupPendingPlaceholder(pending, {
      removeReference,
      outcome,
    });
    if (!cleanupResult.ok) {
      return this.deferPendingPlaceholderCleanup(pending, cleanupResult, {
        checkedAt,
        outcome,
      });
    }
    return this.finishPendingPlaceholderCleanup(pending, cleanupResult, {
      checkedAt,
      preserveAbandoned,
    });
  }

  async retryPendingPlaceholderCleanup(pending, { checkedAt = new Date() } = {}) {
    const outcome = pending?.cleanupOutcome || 'terminal';
    const cleanupResult = await this.cleanupPendingPlaceholder(pending, {
      removeReference: true,
      outcome,
    });
    if (!cleanupResult.ok) {
      return this.deferPendingPlaceholderCleanup(pending, cleanupResult, {
        checkedAt,
        outcome,
      });
    }
    return this.finishPendingPlaceholderCleanup(pending, cleanupResult, {
      checkedAt,
      preserveAbandoned: Boolean(pending?.abandonReason),
    });
  }

  async abandonPendingResponse(pending, {
    reason,
    errorMessage,
    checkedAt = new Date(),
    attemptCount = normalizeAttemptCount(pending?.recoveryAttemptCount),
    lastResponseStatus = pending?.lastResponseStatus || null,
    lastRetrievalError = pending?.lastRetrievalError || null,
  }) {
    const responseProvider = getPendingResponseProvider(pending);
    await this.updateClaimedPending(
      pending,
      {
        $set: {
          recoveryState: 'abandoned',
          recoveryAttemptCount: attemptCount,
          lastCheckedAt: checkedAt,
          nextCheckAt: null,
          lastResponseStatus,
          lastRetrievalError,
          abandonedAt: checkedAt,
          abandonReason: reason,
          processingStartedAt: null,
        },
      },
    );

    pending.abandonReason = reason;
    pending.abandonedAt = checkedAt;
    const placeholderCleanup = await this.finalizeTerminalPendingPlaceholder(pending, {
      checkedAt,
      removeReference: true,
      outcome: 'abandoned',
      preserveAbandoned: true,
    });

    logger.warning('Abandoned pending AI response recovery', {
      category: 'openai_webhook_recovery',
      metadata: {
        responseId: pending.response_id,
        provider: responseProvider,
        conversationId: pending.conversation_id,
        reason,
        attemptCount,
        placeholderCleanupDeferred: !placeholderCleanup.ok,
      },
    });

    const result = {
      type: 'failed',
      response_id: pending.response_id,
      conversation_id: pending.conversation_id,
      placeholder_id: pending.placeholder_id,
      error_msg: errorMessage,
      status: 'abandoned',
      reason,
      placeholderCleanup,
    };
    if (responseProvider === OLLAMA_RESPONSE_PROVIDER) {
      result.response_provider = OLLAMA_RESPONSE_PROVIDER;
    }
    return result;
  }

  logRecoveryStatusTransition(pending, status, attemptCount) {
    if (!status || pending?.lastResponseStatus === status) {
      return;
    }

    logger.notice('AI pending response recovery status changed', {
      category: 'openai_webhook_recovery',
      metadata: {
        responseId: pending.response_id,
        provider: getPendingResponseProvider(pending),
        previousStatus: pending.lastResponseStatus || null,
        status,
        attemptCount,
      },
    });
  }

  async schedulePendingResponseRecovery(pending, {
    checkedAt,
    attemptCount,
    status,
    retrievalError = null,
    policy,
  }) {
    this.logRecoveryStatusTransition(pending, status, attemptCount);
    const responseProvider = getPendingResponseProvider(pending);

    const createdAt = getPendingCreatedAt(pending, checkedAt);
    const ageMs = Math.max(0, checkedAt.getTime() - createdAt.getTime());
    if (ageMs >= policy.maxAgeMs) {
      return await this.abandonPendingResponse(pending, {
        reason: 'max_age_exceeded',
        errorMessage: `${responseProvider} response recovery exceeded its ${formatRecoveryAgeLimit(policy.maxAgeMs)} age limit`,
        checkedAt,
        attemptCount,
        lastResponseStatus: status,
        lastRetrievalError: retrievalError,
      });
    }

    if (attemptCount >= policy.maxAttempts) {
      return await this.abandonPendingResponse(pending, {
        reason: 'max_attempts_exceeded',
        errorMessage: `${responseProvider} response recovery exceeded ${policy.maxAttempts} attempts`,
        checkedAt,
        attemptCount,
        lastResponseStatus: status,
        lastRetrievalError: retrievalError,
      });
    }

    const nextCheckAt = getNextRecoveryCheckAt({
      createdAt,
      checkedAt,
      maxAgeMs: policy.maxAgeMs,
    });
    const update = {
      $set: {
        recoveryState: 'pending',
        recoveryAttemptCount: attemptCount,
        lastCheckedAt: checkedAt,
        nextCheckAt,
        lastResponseStatus: status,
        lastRetrievalError: retrievalError,
        processingStartedAt: null,
      },
      $unset: {
        abandonedAt: 1,
        abandonReason: 1,
      },
    };

    await this.updateClaimedPending(pending, update);
    return null;
  }

  async reconcilePendingResponses({ limit = 25, now = null, policy = null } = {}) {
    const parsedLimit = Number.parseInt(limit, 10);
    const resolvedLimit = Number.isInteger(parsedLimit) && parsedLimit > 0 ? parsedLimit : 25;
    const recoveryPolicy = {
      ...getRecoveryPolicy(),
      ...(policy || {}),
    };
    const currentTime = () => {
      if (now instanceof Date && Number.isFinite(now.getTime())) {
        return new Date(now);
      }
      return new Date();
    };
    const updates = [];

    for (let index = 0; index < resolvedLimit; index += 1) {
      const pending = await this.claimNextPendingRequestForRecovery(currentTime());
      if (!pending) {
        break;
      }

      let checkedAt = currentTime();
      let attemptCount = normalizeAttemptCount(pending.recoveryAttemptCount);
      const startingAttemptCount = attemptCount;
      let observedStatus = pending.lastResponseStatus || null;
      const responseProvider = getPendingResponseProvider(pending);

      try {
        if (pending.recoveryState === 'cleanup_pending') {
          const placeholderCleanup = await this.retryPendingPlaceholderCleanup(pending, {
            checkedAt,
          });
          updates.push({
            type: 'cleanup',
            response_id: pending.response_id,
            conversation_id: pending.conversation_id,
            placeholder_id: pending.placeholder_id,
            status: placeholderCleanup.ok ? 'completed' : 'deferred',
            placeholderCleanup,
          });
          continue;
        }

        if (!pending.response_id) {
          updates.push(await this.abandonPendingResponse(pending, {
            reason: 'invalid_pending_request',
            errorMessage: `Pending ${responseProvider} response is missing its response ID`,
            checkedAt,
            attemptCount,
          }));
          continue;
        }

        const placeholderExists = await this.pendingPlaceholderExists(pending);
        if (!placeholderExists) {
          updates.push(await this.abandonPendingResponse(pending, {
            reason: 'placeholder_missing',
            errorMessage: `Pending ${responseProvider} response placeholder no longer exists`,
            checkedAt,
            attemptCount,
          }));
          continue;
        }

        const createdAt = getPendingCreatedAt(pending, checkedAt);
        const ageMs = Math.max(0, checkedAt.getTime() - createdAt.getTime());
        if (ageMs >= recoveryPolicy.maxAgeMs) {
          updates.push(await this.abandonPendingResponse(pending, {
            reason: 'max_age_exceeded',
            errorMessage: `${responseProvider} response recovery exceeded its ${formatRecoveryAgeLimit(recoveryPolicy.maxAgeMs)} age limit`,
            checkedAt,
            attemptCount,
          }));
          continue;
        }

        if (attemptCount >= recoveryPolicy.maxAttempts) {
          updates.push(await this.abandonPendingResponse(pending, {
            reason: 'max_attempts_exceeded',
            errorMessage: `${responseProvider} response recovery exceeded ${recoveryPolicy.maxAttempts} attempts`,
            checkedAt,
            attemptCount,
          }));
          continue;
        }

        const response = responseProvider === OLLAMA_RESPONSE_PROVIDER
          ? await ollama.retrieveChatJob(pending.response_id)
          : await ai.retrieveResponse(pending.response_id);
        checkedAt = currentTime();
        attemptCount += 1;
        observedStatus = typeof response?.status === 'string'
          ? response.status
          : (response ? 'invalid_response' : 'retrieval_error');

        if (observedStatus === 'completed') {
          this.logRecoveryStatusTransition(pending, observedStatus, attemptCount);
          const result = await this.processCompletedResponse(pending.response_id, {
            claimedPending: pending,
            retrievedResponse: response,
          });
          if (result) {
            const update = {
              type: 'completed',
              response_id: pending.response_id,
              ...result,
            };
            if (responseProvider === OLLAMA_RESPONSE_PROVIDER) {
              update.response_provider = OLLAMA_RESPONSE_PROVIDER;
            }
            updates.push(update);
          }
          continue;
        }

        if (TERMINAL_FAILURE_STATUSES.has(observedStatus)) {
          this.logRecoveryStatusTransition(pending, observedStatus, attemptCount);
          const failure = await this.processFailedResponse(pending.response_id, {
            claimedPending: pending,
            retrievedResponse: response,
            returnResult: true,
          });
          const error_msg = failure && typeof failure === 'object'
            ? failure.error_msg
            : failure;
          const update = {
            type: 'failed',
            response_id: pending.response_id,
            conversation_id: pending.conversation_id,
            placeholder_id: pending.placeholder_id,
            error_msg,
            status: observedStatus,
          };
          if (failure && typeof failure === 'object' && failure.placeholderCleanup) {
            update.placeholderCleanup = failure.placeholderCleanup;
          }
          if (responseProvider === OLLAMA_RESPONSE_PROVIDER) {
            update.response_provider = OLLAMA_RESPONSE_PROVIDER;
          }
          updates.push(update);
          continue;
        }

        const abandonment = await this.schedulePendingResponseRecovery(pending, {
          checkedAt,
          attemptCount,
          status: observedStatus,
          retrievalError: response ? null : `${responseProvider} response retrieval returned no result`,
          policy: recoveryPolicy,
        });
        if (abandonment) {
          updates.push(abandonment);
        }
      } catch (error) {
        logger.error('Failed to reconcile a pending AI response', {
          category: 'openai_webhook_recovery',
          metadata: {
            responseId: pending.response_id,
            provider: responseProvider,
            pendingId: pending._id?.toString?.() || pending._id,
            error: error?.message || String(error),
          },
        });

        if (pending.recoveryState === 'blocked' || error?.code === 'CHAT5_CLAIM_LOST') continue;

        if (pending.recoveryState === 'cleanup_pending') {
          try {
            const placeholderCleanup = await this.deferPendingPlaceholderCleanup(pending, {
              ok: false,
              status: 'deferred',
              placeholderId: pending?.placeholder_id?.toString?.() || pending?.placeholder_id || null,
              referenceRemoved: false,
              deletedCount: 0,
              error: error?.message || String(error),
            }, {
              checkedAt: currentTime(),
              outcome: pending.cleanupOutcome || 'terminal',
            });
            updates.push({
              type: 'cleanup',
              response_id: pending.response_id,
              conversation_id: pending.conversation_id,
              placeholder_id: pending.placeholder_id,
              status: 'deferred',
              placeholderCleanup,
            });
          } catch (scheduleError) {
            await this.releasePendingRequest(pending).catch(() => {});
            logger.error('Failed to defer AI response placeholder cleanup', {
              category: 'openai_webhook_recovery',
              metadata: {
                responseId: pending.response_id,
                provider: responseProvider,
                pendingId: pending._id?.toString?.() || pending._id,
                error: scheduleError?.message || String(scheduleError),
              },
            });
          }
          continue;
        }

        try {
          const abandonment = await this.schedulePendingResponseRecovery(pending, {
            checkedAt: currentTime(),
            attemptCount: attemptCount > startingAttemptCount
              ? attemptCount
              : startingAttemptCount + 1,
            status: observedStatus || 'recovery_error',
            retrievalError: error?.message || String(error),
            policy: recoveryPolicy,
          });
          if (abandonment) {
            updates.push(abandonment);
          }
        } catch (scheduleError) {
          await this.releasePendingRequest(pending).catch(() => {});
          logger.error('Failed to defer pending AI response after recovery error', {
            category: 'openai_webhook_recovery',
            metadata: {
              responseId: pending.response_id,
              provider: responseProvider,
              pendingId: pending._id?.toString?.() || pending._id,
              error: scheduleError?.message || String(scheduleError),
            },
          });
        }
      }
    }

    return updates;
  }

  buildToolCallFromMessage(message) {
    const content = message?.content || {};
    if (content.raw && typeof content.raw === 'object') {
      return content.raw;
    }
    return {
      type: 'function_call',
      id: content.toolCallId || null,
      call_id: content.callId || content.toolCallId || null,
      name: content.toolName || null,
      arguments: content.arguments || '{}',
    };
  }

  stringifyToolOutput(value) {
    if (typeof value === 'string') {
      return value;
    }
    if (value === undefined || value === null) {
      return '';
    }
    try {
      return JSON.stringify(value);
    } catch (error) {
      return String(value);
    }
  }

  async saveFunctionCallOutputMessage({ conversation, functionCallMessage, toolCall, outputItem, execution }) {
    const content = functionCallMessage?.content || {};
    const output = Object.prototype.hasOwnProperty.call(outputItem, 'output') ? outputItem.output : '';
    const message = new Chat5Model({
      ...(content.responseId && (content.callId || toolCall.call_id || toolCall.id) ? {
        _id: completionMessageId(content.responseId, `tool:${content.callId || toolCall.call_id || toolCall.id}`),
      } : {}),
      user_id: 'bot',
      category: conversation.category,
      tags: conversation.tags,
      contentType: 'function_call_output',
      content: {
        text: null,
        image: null,
        audio: null,
        tts: null,
        transcript: null,
        revisedPrompt: null,
        imageQuality: null,
        toolOutput: this.stringifyToolOutput(output),
        outputId: outputItem.id || null,
        responseId: content.responseId || outputItem.response_id || null,
        outputIndex: null,
        toolCallId: content.toolCallId || toolCall.id || toolCall.call_id || null,
        callId: outputItem.call_id || content.callId || toolCall.call_id || toolCall.id || null,
        toolName: content.toolName || toolCall.name || null,
        arguments: null,
        output,
        result: execution || null,
        raw: outputItem,
        status: execution && execution.ok === false ? 'failed' : 'completed',
        error: execution && execution.ok === false ? execution.error : null,
      },
      timestamp: new Date(),
      hideFromBot: true,
    });
    try {
      await message.save();
    } catch (error) {
      if (error?.code !== 11000) throw error;
      const existing = await Chat5Model.findById(message._id);
      if (!existing) throw error;
      return existing;
    }
    return message;
  }

  async executeFunctionCallsForConversation(
    conversation,
    functionCallMessages = [],
    { initiatingPrincipal = null, lease = null, pending = null } = {}
  ) {
    const outputMessages = [];
    const principal = normalizeInitiatingPrincipal(initiatingPrincipal);
    const userName = principal?.name || (Array.isArray(conversation.members) && conversation.members.length > 0
      ? conversation.members[0]
      : 'chat5');
    const allowedToolNames = new Set(
      Array.isArray(conversation?.metadata?.tools)
        ? conversation.metadata.tools.filter((name) => typeof name === 'string' && name.trim().length > 0)
        : [],
    );

    for (const functionCallMessage of functionCallMessages) {
      if (lease) await lease.assertOwned();
      const toolCall = this.buildToolCallFromMessage(functionCallMessage);
      const responseId = functionCallMessage?.content?.responseId || null;
      const callId = toolCall?.call_id || toolCall?.id || null;
      const humanTool = ['ask_lennart', 'ask_lennart_for_codex'].includes(toolCall?.name);
      const durableTool = humanTool || ['codex_ai_gateway_linux', 'codex_lentmiien_site_linux',
        'codex_lentmiien_site_production', 'run_codex_in_workspace'].includes(toolCall?.name);
      const expireCall = async () => {
        await Chat5Model.updateOne({ _id: functionCallMessage._id }, {
          $set: { 'content.executionState': 'expired', hideFromBot: true },
        });
        functionCallMessage.content.executionState = 'expired';
        if (pending) await this.attachCompletionMessages(pending, [], [functionCallMessage._id]);
      };
      // Expiration is a deliberate end to the wait, including when tool selection
      // changed in the meantime. Keep the detached record as a replay tombstone.
      if (functionCallMessage.content?.executionState === 'expired' || (humanTool && responseId && callId
        && await HumanToolRequest.exists({
          conversationId: String(conversation._id), responseId, toolCallId: callId,
          toolName: toolCall.name, status: 'timed_out',
        }))) {
        await expireCall();
        continue;
      }
      if (responseId && callId && typeof Chat5Model.findOne === 'function') {
        const existingOutput = await Chat5Model.findOne({
          contentType: 'function_call_output',
          'content.responseId': responseId,
          'content.callId': callId,
        });
        if (existingOutput) {
          outputMessages.push(existingOutput);
          if (pending) conversation = await this.attachCompletionMessages(pending, [existingOutput]);
          logger.notice('Reused persisted function output while retrying AI response completion', {
            category: 'chat5_tool_safety',
            metadata: {
              conversationId: conversation._id?.toString?.() || conversation.id?.toString?.() || null,
              responseId,
              callId,
              toolName: toolCall?.name || null,
            },
          });
          continue;
        }
      }
      let execution;
      let outputPayload;

      if (!toolCall?.name || !allowedToolNames.has(toolCall.name)) {
        const errorMessage = `Tool "${toolCall?.name || 'unknown'}" was not selected for this conversation.`;
        execution = {
          ok: false,
          tool: toolCall?.name || null,
          toolCallId: toolCall?.id || null,
          callId: toolCall?.call_id || toolCall?.id || null,
          error: errorMessage,
        };
        outputPayload = execution;
        logger.warning('Rejected unselected function call from AI response', {
          category: 'chat5_tool_safety',
          metadata: {
            conversationId: conversation._id?.toString?.() || conversation.id?.toString?.() || null,
            toolName: toolCall?.name || null,
            callId: toolCall?.call_id || toolCall?.id || null,
          },
        });
      } else {
        // Human/Codex tools already have durable invocation keys and can resume
        // their saved work. Other actions cannot replay after an uncertain stop.
        if (lease) await lease.assertOwned();
        if (!durableTool) {
          const claimed = await Chat5Model.updateOne({
            _id: functionCallMessage._id, 'content.executionState': { $exists: false },
          }, { $set: { 'content.executionState': 'started' } });
          if (!claimed.modifiedCount) {
            throw completionError('CHAT5_ACTION_UNCERTAIN', 'A tool invocation started without a persisted result; inspect it before retrying');
          }
        }
        if (lease) await lease.assertOwned();
        try {
          execution = await this.toolManagerService.executeToolCall(toolCall, {
            conversationId: conversation._id?.toString?.() || conversation.id?.toString?.(),
            conversation,
            responseId,
            user: principal || null,
            userName,
            userId: userName,
            openaiUser: userName,
            createdBy: 'Chat5',
            assertProcessingOwnership: lease?.assertOwned,
          });
          outputPayload = execution.result;
        } catch (error) {
          logger.error('Tool execution failed for function_call response', {
            conversationId: conversation._id?.toString?.() || conversation.id?.toString?.(),
            toolName: toolCall.name,
            callId: toolCall.call_id || toolCall.id,
            error,
          });
          execution = {
            ok: false,
            tool: toolCall.name || null,
            toolCallId: toolCall.id || null,
            callId: toolCall.call_id || toolCall.id || null,
            error: error?.message || String(error),
          };
          outputPayload = execution;
        }
      }

      if (lease) await lease.assertOwned();
      if (humanTool && execution?.result?.status === 'timed_out') {
        await expireCall();
        continue;
      }

      const outputItem = this.toolManagerService.formatToolResultForOpenAI(toolCall, outputPayload, { format: 'responses' });
      const outputMessage = await this.saveFunctionCallOutputMessage({
        conversation,
        functionCallMessage,
        toolCall,
        outputItem,
        execution,
      });
      outputMessages.push(outputMessage);
      if (pending) conversation = await this.attachCompletionMessages(pending, [outputMessage]);
    }

    return outputMessages;
  }

  async queueFollowUpAfterFunctionCalls(conversation, pending, lease) {
    await lease.assertOwned();
    let followUp = pending.followUp;
    let msg = null;
    if (followUp?.state === 'submitting') {
      throw completionError('CHAT5_ACTION_UNCERTAIN', 'Follow-up submission started without a saved receipt; inspect provider history before retrying');
    }
    if (!followUp?.state) {
      followUp = { state: 'submitting', pendingId: randomBytes(12).toString('hex') };
      const started = await PendingRequests.updateOne({
        ...pendingClaimFilter(pending), 'followUp.state': { $exists: false },
      }, { $set: { followUp } });
      assertMatched(started);
      pending.followUp = followUp;
      try {
        const generated = await this.messageService.generateAIMessage({
          conversation: this.normalizeMembersForAI({
            ...(conversation.toObject ? conversation.toObject() : conversation),
            messages: conversation.messages.filter(id => String(id) !== String(pending.placeholder_id)),
          }),
          includeLastToolBatch: true,
        });
        if (!generated.response_id || !generated.msg?._id) {
          throw completionError('CHAT5_ACTION_UNCERTAIN', 'Follow-up submission returned no durable response receipt');
        }
        msg = generated.msg;
        followUp = {
          ...followUp, state: 'ready', responseId: generated.response_id,
          placeholderId: String(msg._id),
          provider: String(generated.response_provider || pending.provider).toLowerCase() === 'ollama'
            ? OLLAMA_RESPONSE_PROVIDER : OPENAI_RESPONSE_PROVIDER,
        };
        await lease.assertOwned();
        const saved = await PendingRequests.updateOne(pendingClaimFilter(pending), { $set: { followUp } });
        assertMatched(saved);
        pending.followUp = followUp;
      } catch (error) {
        if (error.code === 'CHAT5_CLAIM_LOST') throw error;
        throw completionError('CHAT5_ACTION_UNCERTAIN', 'Follow-up dispatch has no confirmed durable receipt; inspect provider history before retrying');
      }
    }

    if (followUp.state === 'ready') {
      msg = msg || await Chat5Model.findById(followUp.placeholderId);
      if (!msg) throw completionError('CHAT5_ACTION_UNCERTAIN', 'Saved follow-up placeholder is missing; inspect response history');
      conversation = await this.attachCompletionMessages(pending, [msg]);
      const child = {
        response_id: followUp.responseId, conversation_id: String(conversation._id),
        placeholder_id: followUp.placeholderId, provider: followUp.provider,
        recoveryState: 'followup_wait',
        ...(pending.sourceType ? { sourceType: pending.sourceType } : {}),
        ...(pending.sourceId ? { sourceId: pending.sourceId } : {}),
        ...(normalizeInitiatingPrincipal(pending.initiatedBy)
          ? { initiatedBy: normalizeInitiatingPrincipal(pending.initiatedBy) } : {}),
        ...(followUp.provider === OLLAMA_RESPONSE_PROVIDER ? { toolRound: (pending.toolRound || 1) + 1 } : {}),
      };
      // The child cannot run until its attachment and the parent's receipt are
      // durable. A retry never recreates an already completed child.
      await PendingRequests.updateOne({ _id: followUp.pendingId }, { $setOnInsert: child }, { upsert: true });
      const queued = await PendingRequests.updateOne(pendingClaimFilter(pending), {
        $set: { 'followUp.state': 'queued' },
      });
      assertMatched(queued);
      pending.followUp.state = 'queued';
    }
    await lease.assertOwned();
    await PendingRequests.updateOne({ _id: followUp.pendingId, recoveryState: 'followup_wait' }, {
      $set: { recoveryState: 'pending', nextCheckAt: new Date() },
    });
    return { messages: msg ? [msg] : [], responseId: followUp.responseId, conversation };
  }

  // {conversation, messages, placeholder_id} = processCompletedResponse(response_id);
  async processCompletedResponse(response_id, {
    claimedPending = null,
    retrievedResponse = null,
    responseProvider = null,
  } = {}) {
    const pending = claimedPending || await this.claimPendingRequest(response_id, responseProvider);

    if (!pending) {
      logger.debug('No claimable pending request found for completed response', { response_id });
      return null;
    }

    const lease = startPendingLease(PendingRequests, pending);
    try {
      await lease.assertOwned();
      let conversation = await Conversation5Model.findById(pending.conversation_id);

      if (!conversation) {
        logger.warning('Conversation not found for completed response', { response_id, conversation_id: pending.conversation_id });
        const placeholderCleanup = await this.finalizeTerminalPendingPlaceholder(pending, {
          outcome: 'completed',
          removeReference: true,
        });
        return {
          conversation: null,
          messages: [],
          placeholder_id: pending.placeholder_id,
          placeholderCleanup,
        };
      }

      const pendingProvider = getPendingResponseProvider(pending);
      let messages;
      if (pendingProvider === OLLAMA_RESPONSE_PROVIDER) {
        messages = await this.messageService.processCompletedResponse(
          conversation,
          response_id,
          retrievedResponse,
          OLLAMA_RESPONSE_PROVIDER,
        );
      } else {
        messages = retrievedResponse
          ? await this.messageService.processCompletedResponse(conversation, response_id, retrievedResponse)
          : await this.messageService.processCompletedResponse(conversation, response_id);
      }
      const returnedMessages = [...messages];
      const followUpResponseIds = [];

      await lease.assertOwned();
      const savedMessages = messages.filter(m => m && !m.error);
      conversation = await this.attachCompletionMessages(pending,
        savedMessages.filter(m => m.content?.executionState !== 'expired'));

      const functionCallMessages = savedMessages.filter(m => m.contentType === 'function_call');
      let toolLoopLimited = false;
      if (functionCallMessages.length > 0) {
        const toolRound = Number.parseInt(pending.toolRound, 10) || 1;
        const maxToolRounds = getOllamaMaxToolRounds();
        toolLoopLimited = pendingProvider === OLLAMA_RESPONSE_PROVIDER && toolRound >= maxToolRounds;

        if (toolLoopLimited) {
          const limitId = completionMessageId(response_id, 'tool-round-limit');
          const limitMessage = await Chat5Model.findById(limitId) || new Chat5Model({
            _id: limitId,
            user_id: 'bot',
            category: conversation.category,
            tags: conversation.tags,
            contentType: 'text',
            content: {
              text: `The local model stopped after ${maxToolRounds} consecutive tool rounds. Please revise the request and try again.`,
              image: null,
              audio: null,
              tts: null,
              transcript: null,
              revisedPrompt: null,
              imageQuality: null,
              toolOutput: null,
            },
            timestamp: new Date(),
            hideFromBot: false,
          });
          await limitMessage.save();
          conversation = await this.attachCompletionMessages(pending, [limitMessage]);
          returnedMessages.push(limitMessage);
          logger.error('Stopped Ollama background tool loop at configured round limit', {
            category: 'ollama_background_job',
            metadata: {
              responseId: response_id,
              conversationId: conversation._id?.toString?.() || null,
              toolRound,
              maxToolRounds,
              functionCallCount: functionCallMessages.length,
            },
          });
        } else {
          const functionOutputMessages = await this.executeFunctionCallsForConversation(
            conversation,
            functionCallMessages,
            { initiatingPrincipal: pending.initiatedBy, lease, pending }
          );
          returnedMessages.push(...functionOutputMessages);
          await lease.assertOwned();
          conversation = await this.attachCompletionMessages(pending, functionOutputMessages,
            functionCallMessages.filter(m => m.content?.executionState === 'expired').map(m => m._id));

          if (functionOutputMessages.length > 0 || pending.followUp?.state) {
            const followUp = await this.queueFollowUpAfterFunctionCalls(conversation, pending, lease);
            conversation = followUp.conversation;
            returnedMessages.push(...followUp.messages);
            if (followUp.responseId) followUpResponseIds.push(followUp.responseId);
          }
        }
      }

      await lease.assertOwned();
      await lease.stop();
      const placeholderCleanup = await this.finalizeTerminalPendingPlaceholder(pending, {
        outcome: 'completed', removeReference: true,
      });
      conversation = await Conversation5Model.findById(pending.conversation_id);

      const result = {
        conversation,
        messages: returnedMessages.filter(m => m.content?.executionState !== 'expired'),
        placeholder_id: pending.placeholder_id,
        placeholderCleanup,
      };
      const removedIds = functionCallMessages.filter(m => m.content?.executionState === 'expired').map(m => String(m._id));
      if (removedIds.length) result.removedIds = removedIds;
      if (functionCallMessages.length > 0) {
        result.hasFunctionCalls = true;
      }
      if (followUpResponseIds.length > 0) {
        result.followUpResponseIds = followUpResponseIds;
      }
      if (toolLoopLimited) {
        result.toolLoopLimited = true;
      }
      return result;
    } catch (error) {
      await lease.stop();
      if (error.code === 'CHAT5_ACTION_UNCERTAIN') await this.blockUncertainCompletion(pending, error);
      else if (error.code !== 'CHAT5_CLAIM_LOST') await this.releasePendingRequest(pending);
      throw error;
    } finally {
      await lease.stop();
    }
  }

  async processFailedResponse(response_id, {
    claimedPending = null,
    retrievedResponse = null,
    responseProvider = null,
    returnResult = false,
  } = {}) {
    const pending = claimedPending || await this.claimPendingRequest(response_id, responseProvider);

    if (!pending) {
      logger.debug('No claimable pending request found for failed response', { response_id });
      return 'No pending request found for failed response';
    }

    const lease = startPendingLease(PendingRequests, pending);
    try {
      await lease.assertOwned();
      let conversation = await Conversation5Model.findById(pending.conversation_id);

      if (!conversation) {
        logger.warning('Conversation not found for failed response', { response_id, conversation_id: pending.conversation_id });
        const error_msg = 'Conversation not found for failed response';
        const placeholderCleanup = await this.finalizeTerminalPendingPlaceholder(pending, {
          outcome: 'failed',
          removeReference: true,
        });
        if (returnResult) {
          return {
            error_msg,
            conversation: null,
            placeholder_id: pending.placeholder_id,
            placeholderCleanup,
          };
        }
        return error_msg;
      }

      const pendingProvider = getPendingResponseProvider(pending);
      let error_msg;
      if (pendingProvider === OLLAMA_RESPONSE_PROVIDER) {
        error_msg = await this.messageService.processFailedResponse(
          conversation,
          response_id,
          retrievedResponse,
          OLLAMA_RESPONSE_PROVIDER,
        );
      } else {
        error_msg = retrievedResponse
          ? await this.messageService.processFailedResponse(conversation, response_id, retrievedResponse)
          : await this.messageService.processFailedResponse(conversation, response_id);
      }

      await lease.assertOwned();
      await lease.stop();
      const placeholderCleanup = await this.finalizeTerminalPendingPlaceholder(pending, {
        outcome: 'failed', removeReference: true,
      });
      conversation = await Conversation5Model.findById(pending.conversation_id);

      if (returnResult) {
        return {
          error_msg,
          conversation,
          placeholder_id: pending.placeholder_id,
          placeholderCleanup,
        };
      }
      return error_msg;
    } catch (error) {
      await lease.stop();
      if (error.code === 'CHAT5_ACTION_UNCERTAIN') await this.blockUncertainCompletion(pending, error);
      else if (error.code !== 'CHAT5_CLAIM_LOST') await this.releasePendingRequest(pending);
      throw error;
    } finally {
      await lease.stop();
    }
  }

  async deleteNewConversation(id) {
    await Conversation5Model.deleteOne({_id: id});
  }
}

module.exports = ConversationService;
