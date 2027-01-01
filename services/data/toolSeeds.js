const {
  MODEL_NAME,
  QUALITY_OPTIONS,
  BACKGROUND_OPTIONS,
  OUTPUT_FORMAT_OPTIONS,
  MODERATION_OPTIONS,
  SIZE_PRESETS,
} = require('../gptImageService');

function taskReminderArrayDefinition() {
  return {
    type: 'array',
    maxItems: 5,
    default: [],
    description: 'Optional Pushover reminders scheduled before the task start or deadline. Omit or pass an empty array for no reminders.',
    items: {
      type: 'object',
      additionalProperties: false,
      properties: {
        anchor: {
          type: 'string',
          enum: ['start', 'deadline'],
          description: 'Task date that this reminder is scheduled before. The matching start or end field must be present.',
        },
        days: {
          type: 'integer',
          minimum: 0,
          default: 0,
          description: 'Whole days before the anchor date.',
        },
        hours: {
          type: 'integer',
          minimum: 0,
          maximum: 23,
          default: 0,
          description: 'Additional whole hours before the anchor date.',
        },
        minutes: {
          type: 'integer',
          minimum: 0,
          maximum: 59,
          default: 0,
          description: 'Additional whole minutes before the anchor date.',
        },
        priority: {
          type: 'integer',
          enum: [-2, -1, 0, 1, 2],
          default: 0,
          description: 'Pushover priority: -2 lowest, -1 low, 0 normal, 1 high, or 2 emergency.',
        },
      },
      required: ['anchor'],
    },
  };
}

function promptOnlyParameters(description) {
  return {
    type: 'object',
    additionalProperties: false,
    properties: {
      prompt: {
        type: 'string',
        minLength: 1,
        maxLength: 20000,
        description,
      },
    },
    required: ['prompt'],
  };
}

module.exports = [
  ...require('./decisionToolSeeds'),
  {
    name: 'publish_news',
    displayName: 'Publish News Article',
    description: 'Publish or schedule a public /news article with GPT Image 2.5 Flare artwork and narration. Test runs publish too.',
    enabled: true,
    handlerKey: 'news.publish',
    sourcePath: 'services/newsToolService.js',
    tags: ['news', 'image', 'tts'],
    toolDefinition: {
      type: 'function',
      name: 'publish_news',
      description: 'Publish or schedule a new public /news article. Only call when explicitly asked to publish. The prompt and original image are saved in shared GPT Image Studio.',
      strict: false,
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          title: { type: 'string', minLength: 1, maxLength: 180, description: 'Article headline.' },
          articleText: {
            type: 'string', minLength: 1, maxLength: 6000,
            description: 'Plain text body without the title. Separate paragraphs with blank lines. The title and full text are narrated.',
          },
          imagePrompt: {
            type: 'string', minLength: 1, maxLength: 4000,
            description: 'Describe a landscape editorial illustration for the article.',
          },
          language: {
            type: 'string', enum: ['en', 'ja'],
            description: 'Article language. English uses a random Piper or OmniVoice voice. Japanese uses a random VOICEVOX voice.',
          },
          publishDate: {
            type: 'string', maxLength: 10,
            description: 'Optional YYYY-MM-DD date at midnight UTC. Omit or leave blank to publish now. Future dates schedule publication.',
          },
        },
        required: ['title', 'articleText', 'imagePrompt', 'language'],
      },
    },
  },
  {
    name: 'generate_image',
    displayName: 'GPT Image Generation',
    description: 'Generate images with GPT Image 2 and save them in the shared authenticated GPT Image library.',
    enabled: true,
    handlerKey: 'gptImage.generate',
    sourcePath: 'controllers/gptImageController.js',
    tags: ['openai', 'image', 'gpt-image'],
    toolDefinition: {
      type: 'function',
      name: 'generate_image',
      description: 'Generate one or more images from a text prompt. The tool returns authenticated image URLs and markdown for displaying the generated images.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          prompt: {
            type: 'string',
            description: 'A detailed prompt describing the image to generate.',
          },
          n: {
            type: 'integer',
            minimum: 1,
            maximum: 10,
            default: 1,
            description: 'Number of images to generate.',
          },
          quality: {
            type: 'string',
            enum: QUALITY_OPTIONS,
            default: 'medium',
            description: 'Image quality setting.',
          },
          size: {
            type: 'string',
            enum: ['auto', ...SIZE_PRESETS.map((option) => option.value)],
            default: '1024x1024',
            description: 'Output size. Use auto or one of the supported GPT Image 2 sizes.',
          },
          background: {
            type: 'string',
            enum: BACKGROUND_OPTIONS,
            default: 'auto',
            description: 'Background handling for the image.',
          },
          output_format: {
            type: 'string',
            enum: OUTPUT_FORMAT_OPTIONS,
            default: 'png',
            description: 'Saved image format.',
          },
          output_compression: {
            type: 'integer',
            minimum: 0,
            maximum: 100,
            default: 100,
            description: 'Compression for JPEG and WebP output. Ignored for PNG.',
          },
          moderation: {
            type: 'string',
            enum: MODERATION_OPTIONS,
            default: 'auto',
            description: 'Image moderation strictness.',
          },
        },
        required: ['prompt'],
      },
      strict: false,
    },
    metadata: {
      model: MODEL_NAME,
      createdByDefault: 'Tool',
      storesFilesIn: 'GPT_IMAGE_STORAGE_DIR (private_data/gpt-image by default)',
      storesRecordsIn: 'GptImageGeneration',
    },
  },
  {
    name: 'add_todo',
    displayName: 'Add Todo',
    description: 'Create a new todo task for Lennart with zero Pushover reminders.',
    enabled: true,
    handlerKey: 'scheduleTask.createTodo',
    sourcePath: 'services/scheduleTaskToolService.js',
    tags: ['schedule-task', 'todo', 'task'],
    toolDefinition: {
      type: 'function',
      name: 'add_todo',
      description: 'Create a new todo for Lennart. start and end are optional and should be omitted when not needed.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          title: {
            type: 'string',
            description: 'Short todo title.',
          },
          description: {
            type: 'string',
            description: 'Optional details for the todo.',
          },
          start: {
            type: 'string',
            description: 'Optional ISO 8601 date or datetime for when the todo starts.',
          },
          end: {
            type: 'string',
            description: 'Optional ISO 8601 date or datetime for when the todo ends or is due.',
          },
        },
        required: ['title'],
      },
      strict: false,
    },
    metadata: {
      taskType: 'todo',
      fixedUserId: 'Lennart',
      createdByDefault: 'Tool',
      reminderCountDefault: 0,
      storesRecordsIn: 'Task',
    },
  },
  {
    name: 'add_tobuy',
    displayName: 'Add To-Buy Item',
    description: 'Create a new to-buy task for Lennart with zero Pushover reminders.',
    enabled: true,
    handlerKey: 'scheduleTask.createTobuy',
    sourcePath: 'services/scheduleTaskToolService.js',
    tags: ['schedule-task', 'tobuy', 'shopping'],
    toolDefinition: {
      type: 'function',
      name: 'add_tobuy',
      description: 'Create a new to-buy item for Lennart. start and end are optional and should be omitted when not needed.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          title: {
            type: 'string',
            description: 'Short to-buy title.',
          },
          description: {
            type: 'string',
            description: 'Optional details for the to-buy item.',
          },
          start: {
            type: 'string',
            description: 'Optional ISO 8601 date or datetime for when the to-buy item starts.',
          },
          end: {
            type: 'string',
            description: 'Optional ISO 8601 date or datetime for when the to-buy item ends or is due.',
          },
        },
        required: ['title'],
      },
      strict: false,
    },
    metadata: {
      taskType: 'tobuy',
      fixedUserId: 'Lennart',
      createdByDefault: 'Tool',
      reminderCountDefault: 0,
      storesRecordsIn: 'Task',
    },
  },
  {
    name: 'add_todo_with_reminders',
    displayName: 'Add Todo + Reminder',
    description: 'Create a todo task for Lennart with up to five optional task-linked Pushover reminders.',
    enabled: true,
    handlerKey: 'scheduleTask.createTodoWithReminders',
    sourcePath: 'services/scheduleTaskToolService.js',
    tags: ['schedule-task', 'todo', 'task', 'pushover', 'reminder'],
    toolDefinition: {
      type: 'function',
      name: 'add_todo_with_reminders',
      description: 'Create a todo for Lennart and optionally schedule up to five Pushover reminders before its start or deadline. A referenced start or deadline is required and every calculated reminder time must be in the future.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          title: {
            type: 'string',
            description: 'Short todo title.',
          },
          description: {
            type: 'string',
            description: 'Optional details for the todo.',
          },
          start: {
            type: 'string',
            description: 'Optional ISO 8601 date or datetime for when the todo starts.',
          },
          end: {
            type: 'string',
            description: 'Optional ISO 8601 date or datetime for when the todo ends or is due.',
          },
          reminders: taskReminderArrayDefinition(),
        },
        required: ['title'],
      },
      strict: false,
    },
    metadata: {
      taskType: 'todo',
      fixedUserId: 'Lennart',
      createdByDefault: 'Tool',
      reminderCountDefault: 0,
      reminderCountMaximum: 5,
      storesRecordsIn: ['Task', 'PushoverReminder'],
    },
  },
  {
    name: 'add_tobuy_with_reminders',
    displayName: 'Add To-Buy Item + Reminder',
    description: 'Create a to-buy task for Lennart with up to five optional task-linked Pushover reminders.',
    enabled: true,
    handlerKey: 'scheduleTask.createTobuyWithReminders',
    sourcePath: 'services/scheduleTaskToolService.js',
    tags: ['schedule-task', 'tobuy', 'shopping', 'pushover', 'reminder'],
    toolDefinition: {
      type: 'function',
      name: 'add_tobuy_with_reminders',
      description: 'Create a to-buy item for Lennart and optionally schedule up to five Pushover reminders before its start or deadline. A referenced start or deadline is required and every calculated reminder time must be in the future.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          title: {
            type: 'string',
            description: 'Short to-buy title.',
          },
          description: {
            type: 'string',
            description: 'Optional details for the to-buy item.',
          },
          start: {
            type: 'string',
            description: 'Optional ISO 8601 date or datetime for when the to-buy item starts.',
          },
          end: {
            type: 'string',
            description: 'Optional ISO 8601 date or datetime for when the to-buy item ends or is due.',
          },
          reminders: taskReminderArrayDefinition(),
        },
        required: ['title'],
      },
      strict: false,
    },
    metadata: {
      taskType: 'tobuy',
      fixedUserId: 'Lennart',
      createdByDefault: 'Tool',
      reminderCountDefault: 0,
      reminderCountMaximum: 5,
      storesRecordsIn: ['Task', 'PushoverReminder'],
    },
  },
  {
    name: 'add_quick_note',
    displayName: 'Add Quick Note',
    description: 'Create a new quick note for Lennart with a fixed Home location.',
    enabled: true,
    handlerKey: 'scheduleTask.createQuickNote',
    sourcePath: 'services/scheduleTaskToolService.js',
    tags: ['quick-note', 'note', 'location'],
    toolDefinition: {
      type: 'function',
      name: 'add_quick_note',
      description: 'Create a new quick note for Lennart. This tool always saves the note with the fixed Home coordinates 139.54047677, 35.46015017 and nearestLocation Home.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          content: {
            type: 'string',
            description: 'The quick note text to save.',
          },
        },
        required: ['content'],
      },
      strict: false,
    },
    metadata: {
      fixedUserId: 'Lennart',
      fixedCoordinates: [139.54047677, 35.46015017],
      nearestLocation: {
        name: 'Home',
        distance: 0,
      },
      storesRecordsIn: 'QuickNote',
    },
  },
  {
    name: 'add_knowledge',
    displayName: 'Add Knowledge Entry',
    description: 'Create a new Chat4 knowledge entry for Lennart.',
    enabled: true,
    handlerKey: 'knowledge.create',
    sourcePath: 'services/knowledgeToolService.js',
    tags: ['knowledge', 'memory', 'chat4'],
    toolDefinition: {
      type: 'function',
      name: 'add_knowledge',
      description: 'Save durable knowledge for Lennart. Use short broad category terms and include images only when a usable existing filename is available.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          title: {
            type: 'string',
            description: 'Short title for the knowledge entry, 100 characters or fewer.',
          },
          contentMarkdown: {
            type: 'string',
            description: 'Knowledge content to save, formatted as Markdown.',
          },
          category: {
            type: 'string',
            description: 'Short generic grouping term, such as coding, recipe, finance, health, home, or travel.',
          },
          tags: {
            type: 'array',
            description: 'Specific tags for lookup. Use short terms; spaces will be normalized to underscores.',
            items: {
              type: 'string',
            },
            default: [],
          },
          images: {
            type: 'array',
            description: 'Optional existing image filenames from the conversation. Leave empty when no usable filename exists.',
            items: {
              type: 'string',
            },
            default: [],
          },
        },
        required: ['title', 'contentMarkdown', 'category', 'tags'],
      },
      strict: false,
    },
    metadata: {
      fixedUserId: 'Lennart',
      defaultOriginConversationId: 'none',
      fixedOriginType: 'chat5',
      storesRecordsIn: 'chat4_knowledge',
    },
  },
  {
    name: 'fetch_todos',
    displayName: 'Fetch Open Todos',
    description: 'Fetch Lennart\'s open todo tasks for a date window.',
    enabled: true,
    handlerKey: 'scheduleTask.fetchTodos',
    sourcePath: 'services/scheduleTaskToolService.js',
    tags: ['schedule-task', 'todo', 'read'],
    toolDefinition: {
      type: 'function',
      name: 'fetch_todos',
      description: 'Fetch open todos for Lennart within a date window. Use from and to as ISO 8601 dates or datetimes.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          from: {
            type: 'string',
            description: 'Start of the date window as an ISO 8601 date or datetime.',
          },
          to: {
            type: 'string',
            description: 'End of the date window as an ISO 8601 date or datetime.',
          },
        },
        required: ['from', 'to'],
      },
      strict: false,
    },
    metadata: {
      taskType: 'todo',
      fixedUserId: 'Lennart',
      doneFilter: false,
      storesRecordsIn: 'Task',
    },
  },
  {
    name: 'fetch_tobuys',
    displayName: 'Fetch Open To-Buy Items',
    description: 'Fetch Lennart\'s open to-buy tasks for a date window.',
    enabled: true,
    handlerKey: 'scheduleTask.fetchTobuys',
    sourcePath: 'services/scheduleTaskToolService.js',
    tags: ['schedule-task', 'tobuy', 'read'],
    toolDefinition: {
      type: 'function',
      name: 'fetch_tobuys',
      description: 'Fetch open to-buy items for Lennart within a date window. Use from and to as ISO 8601 dates or datetimes.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          from: {
            type: 'string',
            description: 'Start of the date window as an ISO 8601 date or datetime.',
          },
          to: {
            type: 'string',
            description: 'End of the date window as an ISO 8601 date or datetime.',
          },
        },
        required: ['from', 'to'],
      },
      strict: false,
    },
    metadata: {
      taskType: 'tobuy',
      fixedUserId: 'Lennart',
      doneFilter: false,
      storesRecordsIn: 'Task',
    },
  },
  {
    name: 'set_pushover_reminder',
    displayName: 'Set Pushover Reminder',
    description: 'Schedule a pending Pushover reminder for the current user.',
    enabled: true,
    handlerKey: 'pushoverReminder.set',
    sourcePath: 'services/pushoverReminderToolService.js',
    tags: ['pushover', 'reminder', 'create'],
    toolDefinition: {
      type: 'function',
      name: 'set_pushover_reminder',
      description: 'Schedule a one-time Pushover reminder for the current user. Use an ISO 8601 datetime with an explicit timezone for scheduled_for.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          title: {
            type: 'string',
            maxLength: 250,
            description: 'Optional short notification title. Defaults to Reminder.',
          },
          message: {
            type: 'string',
            maxLength: 1024,
            description: 'Reminder notification text.',
          },
          scheduled_for: {
            type: 'string',
            description: 'Future ISO 8601 datetime, preferably including a timezone offset, when the notification should be sent.',
          },
          priority: {
            type: 'integer',
            enum: [-2, -1, 0, 1, 2],
            default: 0,
            description: 'Pushover priority: -2 lowest, -1 low, 0 normal, 1 high, or 2 emergency.',
          },
        },
        required: ['message', 'scheduled_for'],
      },
      strict: false,
    },
    metadata: {
      userFromToolContext: true,
      storesRecordsIn: 'PushoverReminder',
      reminderState: 'pending',
    },
  },
  {
    name: 'fetch_pushover_reminders',
    displayName: 'Fetch Pushover Reminders',
    description: 'Fetch pending Pushover reminders for the current user in a time period, including their deletion IDs.',
    enabled: true,
    handlerKey: 'pushoverReminder.fetch',
    sourcePath: 'services/pushoverReminderToolService.js',
    tags: ['pushover', 'reminder', 'read'],
    toolDefinition: {
      type: 'function',
      name: 'fetch_pushover_reminders',
      description: 'Fetch pending Pushover reminders scheduled in an inclusive time window. Each reminder includes the id required by delete_pushover_reminder.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          from: {
            type: 'string',
            description: 'Inclusive start of the time window as an ISO 8601 datetime with a timezone.',
          },
          to: {
            type: 'string',
            description: 'Inclusive end of the time window as an ISO 8601 datetime with a timezone.',
          },
        },
        required: ['from', 'to'],
      },
      strict: false,
    },
    metadata: {
      userFromToolContext: true,
      pendingOnly: true,
      returnsDeletionIds: true,
      storesRecordsIn: 'PushoverReminder',
    },
  },
  {
    name: 'delete_pushover_reminder',
    displayName: 'Delete Pushover Reminder',
    description: 'Delete one pending Pushover reminder for the current user by reminder ID.',
    enabled: true,
    handlerKey: 'pushoverReminder.delete',
    sourcePath: 'services/pushoverReminderToolService.js',
    tags: ['pushover', 'reminder', 'delete'],
    toolDefinition: {
      type: 'function',
      name: 'delete_pushover_reminder',
      description: 'Delete one pending Pushover reminder. Normally call fetch_pushover_reminders first, then pass the returned reminder id as reminder_id.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          reminder_id: {
            type: 'string',
            description: 'The exact reminder id returned by fetch_pushover_reminders.',
          },
        },
        required: ['reminder_id'],
      },
      strict: false,
    },
    metadata: {
      userFromToolContext: true,
      pendingOnly: true,
      storesRecordsIn: 'PushoverReminder',
    },
  },
  {
    name: 'codex_ai_gateway_linux',
    displayName: 'AI Gateway Linux',
    description: 'Start a visible Codex turn in the fixed AI Gateway Linux workspace and wait for its final response.',
    enabled: true,
    handlerKey: 'codex.runAiGatewayLinux',
    sourcePath: 'services/codexChatToolService.js',
    tags: ['codex', 'important', 'ai-gateway', 'development'],
    toolDefinition: {
      type: 'function',
      name: 'codex_ai_gateway_linux',
      description: 'Investigate or edit the AI services used by the Lentmiien web app in the AI Gateway Linux workspace. This starts a normal, monitorable Codex session and waits for the turn to finish. Use it for Gateway service code, configuration, logs, and service-level debugging; put the complete task in prompt.',
      parameters: promptOnlyParameters('The complete investigation or implementation request for Codex.'),
      strict: false,
    },
    metadata: {
      toolSet: 'important',
      workspaceId: '773f1818-2313-44b0-93e2-880693129439',
      modelProvider: 'openai',
      requestProfileId: 'high',
      permissionMode: 'yolo',
      mode: 'action',
      fixedInputs: true,
    },
  },
  {
    name: 'codex_lentmiien_site_linux',
    displayName: 'Lentmiien Site Linux',
    description: 'Start a visible Codex turn in the fixed Lentmiien Site development workspace and wait for its final response.',
    enabled: true,
    handlerKey: 'codex.runLentmiienSiteLinux',
    sourcePath: 'services/codexChatToolService.js',
    tags: ['codex', 'important', 'lentmiien-site', 'development'],
    toolDefinition: {
      type: 'function',
      name: 'codex_lentmiien_site_linux',
      description: 'Implement, debug, test, or inspect the Lentmiien web app in its Linux development workspace. Code changes belong here, not in the production workspace. This starts a normal, monitorable Codex session and waits for the turn to finish; put the complete task in prompt.',
      parameters: promptOnlyParameters('The complete development task for Codex.'),
      strict: false,
    },
    metadata: {
      toolSet: 'important',
      workspaceId: '3b73bde5-4b30-4731-a0e4-45c4180864f2',
      modelProvider: 'openai',
      requestProfileId: 'high',
      permissionMode: 'yolo',
      mode: 'action',
      fixedInputs: true,
    },
  },
  {
    name: 'codex_lentmiien_site_production',
    displayName: 'Lentmiien Site',
    description: 'Start a read-only Codex investigation in the fixed live Lentmiien Site workspace and wait for its final response.',
    enabled: true,
    handlerKey: 'codex.runLentmiienSiteProduction',
    sourcePath: 'services/codexChatToolService.js',
    tags: ['codex', 'important', 'lentmiien-site', 'production', 'read-only'],
    toolDefinition: {
      type: 'function',
      name: 'codex_lentmiien_site_production',
      description: 'Investigate the live Lentmiien Site production environment without editing it. Use the returned evidence to request code changes through codex_lentmiien_site_linux. Deployment, commands that change production, and real-world verification must be handed to ask_lennart_for_codex. This starts a normal, monitorable read-only Codex session and waits for its final response.',
      parameters: promptOnlyParameters('The complete production investigation request. Do not ask this tool to modify production.'),
      strict: false,
    },
    metadata: {
      toolSet: 'important',
      workspaceId: '4ef51c48-3ecd-4ab1-ba3b-d8fe767f884b',
      modelProvider: 'openai',
      requestProfileId: 'high',
      permissionMode: 'read-only',
      mode: 'question',
      fixedInputs: true,
      productionMutationAllowed: false,
    },
  },
  {
    name: 'ask_lennart_for_codex',
    displayName: 'Ask Lennart (Codex Workflow)',
    description: 'Pause a Codex-oriented chat workflow until Lennart responds to a durable human request.',
    enabled: true,
    handlerKey: 'humanRequest.askCodex',
    sourcePath: 'services/humanToolRequestService.js',
    tags: ['human', 'important', 'codex', 'deployment', 'testing'],
    toolDefinition: {
      type: 'function',
      name: 'ask_lennart_for_codex',
      description: 'Ask Lennart to perform the human part of a Codex workflow, such as deploying committed changes, running a command, installing something, physically testing behavior, or doing real-world debugging. Include the exact action, relevant Codex session links or results, and what response is needed. The request is stored durably and this call waits for Lennart\'s response, including across an app restart.',
      parameters: promptOnlyParameters('A self-contained action request or question for Lennart, including any relevant Codex result and the response needed.'),
      strict: false,
    },
    metadata: {
      toolSet: 'important',
      requestVariant: 'codex',
      durableAcrossRestart: true,
      responsePage: '/admin/ask-lennart',
    },
  },
  {
    name: 'fetch_codex_request_options',
    displayName: 'Fetch Codex New Request Options',
    description: 'Fetch the current server-validated choices from the Codex New Request form for a general workspace run.',
    enabled: true,
    handlerKey: 'codex.fetchRequestOptions',
    sourcePath: 'services/codexChatToolService.js',
    tags: ['codex', 'general', 'options', 'read'],
    toolDefinition: {
      type: 'function',
      name: 'fetch_codex_request_options',
      description: 'Fetch currently enabled Codex workspaces, model providers, OpenAI profiles, local models, modes, and permission choices. Always call this immediately before run_codex_in_workspace and choose only values returned by it.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {},
        required: [],
      },
      strict: false,
    },
    metadata: {
      toolSet: 'general',
      readOnly: true,
      pairWith: 'run_codex_in_workspace',
    },
  },
  {
    name: 'run_codex_in_workspace',
    displayName: 'Any Codex Workspace',
    description: 'Start a visible Codex turn with validated New Request form choices and wait for its final response.',
    enabled: true,
    handlerKey: 'codex.runInWorkspace',
    sourcePath: 'services/codexChatToolService.js',
    tags: ['codex', 'general', 'workspace'],
    toolDefinition: {
      type: 'function',
      name: 'run_codex_in_workspace',
      description: 'Start a normal, monitorable Codex session in any enabled workspace and wait for its final response. You must call fetch_codex_request_options immediately first, then copy valid choices into this call. Use request_profile_id for OpenAI or model for Ollama or Venice; omit whichever does not apply.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          workspace_id: {
            type: 'string',
            description: 'Workspace id returned by fetch_codex_request_options.',
          },
          prompt: {
            type: 'string',
            minLength: 1,
            maxLength: 20000,
            description: 'The complete request for Codex.',
          },
          model_provider: {
            type: 'string',
            enum: ['openai', 'ollama', 'venice', 'vllm', 'radiance', 'runpod-qwen', 'runpod-glm'],
            description: 'An available model provider returned by the fetch tool.',
          },
          mode: {
            type: 'string',
            enum: ['question', 'action', 'git_commit_push'],
            description: 'The Codex New Request mode.',
          },
          permission_mode: {
            type: 'string',
            enum: ['auto', 'read-only', 'workspace-write', 'yolo'],
            description: 'The explicit permission choice returned by the fetch tool.',
          },
          request_profile_id: {
            type: 'string',
            description: 'OpenAI profile id returned by the fetch tool. Omit for non-OpenAI providers.',
          },
          model: {
            type: 'string',
            description: 'Model id from the selected Ollama or Venice catalog.',
          },
        },
        required: ['workspace_id', 'prompt', 'model_provider', 'mode', 'permission_mode'],
      },
      strict: false,
    },
    metadata: {
      toolSet: 'general',
      requiresOptionsToolFirst: true,
      optionsTool: 'fetch_codex_request_options',
      durableTurnIdentity: true,
    },
  },
  {
    name: 'ask_lennart',
    displayName: 'Ask Lennart (General)',
    description: 'Pause a chat workflow until Lennart responds to a durable general question or request.',
    enabled: true,
    handlerKey: 'humanRequest.askGeneral',
    sourcePath: 'services/humanToolRequestService.js',
    tags: ['human', 'general', 'question', 'request'],
    toolDefinition: {
      type: 'function',
      name: 'ask_lennart',
      description: 'Ask Lennart a general question or request a human action when another tool cannot provide the answer. Make the prompt self-contained and say what response is needed. The request is stored durably and this call waits for Lennart\'s response, including across an app restart.',
      parameters: promptOnlyParameters('A self-contained general question or action request for Lennart.'),
      strict: false,
    },
    metadata: {
      toolSet: 'general',
      requestVariant: 'general',
      durableAcrossRestart: true,
      responsePage: '/admin/ask-lennart',
    },
  },
];

// Distinct names/handlers are inserted by seedMissingDefaultTools at startup.
// Clone before extending so neither original schema nor customized DB tools change.
const { MODEL_CONTRACTS } = require('../gptImageModels');
const originalImageTool = module.exports.find(tool => tool.handlerKey === 'gptImage.generate');
for (const [variant, handlerSuffix] of [['sunburst', 'Sunburst'], ['flare', 'Flare']]) {
  const model = `gpt-image-2.5-${variant}`;
  const contract = MODEL_CONTRACTS[model];
  const seed = structuredClone(originalImageTool);
  seed.name = `${originalImageTool.name}_${variant}`;
  seed.displayName = `GPT Image Generation (${handlerSuffix})`;
  seed.description = `Generate or edit images with ${contract.label} in the shared authenticated GPT Image library.`;
  seed.handlerKey = `gptImage.generate${handlerSuffix}`;
  seed.sourcePath = 'services/gptImageToolService.js';
  seed.toolDefinition.name = seed.name;
  seed.toolDefinition.description = seed.description;
  const properties = seed.toolDefinition.parameters.properties;
  properties.prompt.maxLength = 32000;
  properties.prompt.minLength = 1;
  properties.quality.enum = [...contract.qualities];
  properties.background.enum = [...contract.backgrounds];
  properties.background.description = 'auto, opaque, or transparent. Transparent requires PNG or WebP.';
  properties.output_compression.description = 'JPEG/WebP only (0–100). Omit for PNG.';
  delete properties.output_compression.default;
  delete properties.size.enum;
  properties.size.maxLength = 9;
  properties.size.pattern = '^(auto|[0-9]{1,4}x[0-9]{1,4})$';
  properties.size.description = 'auto or WIDTHxHEIGHT: multiples of 16, maximum edge 3840, aspect ratio 1:3–3:1, 655360–8294400 pixels. Above 3686400 pixels is experimental.';
  properties.selected_image_ids = { type: 'array', maxItems: 16, items: { type: 'string', pattern: '^[a-fA-F0-9]{24}$' }, description: 'Optional shared-gallery image IDs to reuse as edit references (legacy or private).' };
  seed.metadata.model = model;
  module.exports.push(seed);
}
