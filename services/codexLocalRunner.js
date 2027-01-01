const os = require('os');
const path = require('path');
const { stripVTControlCharacters } = require('node:util');
const { spawn } = require('child_process');

const codexToolService = require('./codexToolService');
const { loadCodexProfile } = require('./codexProfileLoader');
const logger = require('../utils/logger');
const {
  buildRemoteShellCommand,
  buildSshArgs,
  getRemoteCodexInvocation,
  getSshBinary,
  getSshDestination,
  quotePosixShellArg,
} = require('./codexSsh');

const PROFILE_ENV_SHELL_SCRIPT = [
  'set -a',
  '. "$1"',
  'codex_env_status=$?',
  'set +a',
  '[ "$codex_env_status" -eq 0 ] || exit "$codex_env_status"',
  'shift',
  'exec "$@"',
].join('; ');
const APP_SERVER_CLIENT_INFO = Object.freeze({
  name: 'lentmiien_site',
  title: 'Lentmiien Codex worker',
  version: '1.0.0',
});
// Per-call max_output_tokens for the local Qwen4 entries in the AI Gateway.
const LOCAL_QWEN4_OUTPUT_LIMIT = 32768;
const OPTED_OUT_NOTIFICATION_METHODS = Object.freeze([
  'item/agentMessage/delta',
  'item/commandExecution/outputDelta',
  'item/plan/delta',
  'item/reasoning/summaryPartAdded',
  'item/reasoning/summaryTextDelta',
  'item/reasoning/textDelta',
  'turn/diff/updated',
]);
const RETAINED_STARTED_ITEM_TYPES = new Set([
  'collab_agent_tool_call',
  'command_execution',
  'dynamic_tool_call',
  'file_change',
  'image_generation',
  'mcp_tool_call',
  'sleep',
  'sub_agent_activity',
  'web_search',
]);
const ITEM_TYPE_MAP = Object.freeze({
  agentMessage: 'agent_message',
  collabAgentToolCall: 'collab_agent_tool_call',
  commandExecution: 'command_execution',
  contextCompaction: 'context_compaction',
  dynamicToolCall: 'dynamic_tool_call',
  enteredReviewMode: 'entered_review_mode',
  exitedReviewMode: 'exited_review_mode',
  fileChange: 'file_change',
  functionCallOutput: 'function_call_output',
  hookPrompt: 'hook_prompt',
  imageGeneration: 'image_generation',
  imageView: 'image_view',
  mcpToolCall: 'mcp_tool_call',
  plan: 'reasoning',
  reasoning: 'reasoning',
  sleep: 'sleep',
  subAgentActivity: 'sub_agent_activity',
  userMessage: 'user_message',
  webSearch: 'web_search',
});

function clipText(value, maxLength) {
  const text = String(value || '');
  if (text.length <= maxLength) {
    return text;
  }
  return `${text.slice(0, maxLength - 18)}\n[output truncated]`;
}

function isRemoteSshTarget(target) {
  return target && target.type === 'remote-ssh-linux';
}

function normalizeProfileEnvironmentFile(value) {
  const envFile = String(value || '~/.codex/lentmiien.env').trim();
  if (envFile === '~' || envFile.startsWith('~/') || path.posix.isAbsolute(envFile)) {
    return envFile;
  }
  throw new Error('CODEX_RUNPOD_PROFILE_ENV_FILE must be an absolute path or start with ~/.');
}

function resolveLocalProfileEnvironmentFile(value) {
  const envFile = normalizeProfileEnvironmentFile(value);
  if (envFile === '~') {
    return os.homedir();
  }
  if (envFile.startsWith('~/')) {
    return path.join(os.homedir(), envFile.slice(2));
  }
  return envFile;
}

function quoteRemoteProfileEnvironmentFile(value) {
  const envFile = normalizeProfileEnvironmentFile(value);
  if (envFile === '~') {
    return '"$HOME"';
  }
  if (envFile.startsWith('~/')) {
    return `"$HOME"${quotePosixShellArg(`/${envFile.slice(2)}`)}`;
  }
  return quotePosixShellArg(envFile);
}

function buildProfileEnvironmentShellScript(commandText, environmentFileExpression) {
  return [
    'set -a',
    `. ${environmentFileExpression}`,
    'codex_env_status=$?',
    'set +a',
    '[ "$codex_env_status" -eq 0 ] || exit "$codex_env_status"',
    `exec ${commandText}`,
  ].join('; ');
}

function getTurnLaunchSettings(turn, ollamaProfile) {
  const modelProvider = codexToolService.getTurnModelProvider(turn);
  const { codexProfile: providerProfile, fixedModel } = codexToolService.getModelProviderDefinition(modelProvider);
  const effectiveProfile = providerProfile || (modelProvider === 'ollama'
    ? (ollamaProfile || turn.profile || '')
    : (turn.profile || ''));
  const fixedProfile = providerProfile && modelProvider !== 'venice';
  return {
    effectiveProfile,
    model: fixedProfile ? (fixedModel || '') : String(turn.model || ''),
    modelProvider,
    reasoningEffort: fixedProfile ? '' : String(turn.reasoningEffort || ''),
  };
}

function buildAppServerArgs({ turn, ollamaProfile, profileConfig }) {
  const settings = getTurnLaunchSettings(turn, ollamaProfile);
  const args = [];
  // App Server constructs its process-wide model manager before thread/start.
  // Passing model_catalog_json only in the thread config is therefore a no-op,
  // so propagate this startup-only setting separately. Other profile settings
  // remain per-thread and are sent through the protocol below.
  if (typeof profileConfig?.model_catalog_json === 'string') {
    args.push(
      '-c',
      `model_catalog_json=${JSON.stringify(profileConfig.model_catalog_json)}`
    );
  }
  // Runtime flags such as --profile are rejected for this subcommand. Stdio is
  // the default transport.
  args.push('app-server');
  return { args, settings };
}

function sandboxModeForTurn(turn) {
  return turn.permissionMode === 'yolo'
    ? 'danger-full-access'
    : (turn.permissionMode || 'read-only');
}

function modelProviderForThread(settings, profileConfig) {
  if (settings.modelProvider === 'ollama') {
    return typeof profileConfig?.oss_provider === 'string' && profileConfig.oss_provider.trim()
      ? profileConfig.oss_provider.trim()
      : 'ollama';
  }
  return typeof profileConfig?.model_provider === 'string'
    ? profileConfig.model_provider.trim()
    : '';
}

async function targetSupportsPersistent(sendRequest, model, modelProvider) {
  let cursor;
  // Bound work even if a target returns a non-advancing cursor.
  for (let page = 0; page < 5; page += 1) {
    const catalog = await sendRequest('model/list', {
      includeHidden: true, limit: 100, cursor, modelProvider: modelProvider || undefined,
    });
    const entry = catalog.data.find(candidate => candidate.model === model);
    if (entry) return entry.supportedReasoningEfforts.some(option => option.reasoningEffort === 'persistent');
    cursor = catalog.nextCursor;
    if (!cursor) break;
  }
  return false;
}

function textFromUserContent(content) {
  return (Array.isArray(content) ? content : [])
    .filter((entry) => entry && entry.type === 'text')
    .map((entry) => String(entry.text || ''))
    .filter(Boolean)
    .join('\n');
}

function normalizeAppServerItem(item) {
  if (!item || typeof item !== 'object') {
    return item;
  }
  const normalizedType = ITEM_TYPE_MAP[item.type] || String(item.type || 'item');
  const normalized = { ...item, type: normalizedType };

  if (item.type === 'userMessage') {
    normalized.text = textFromUserContent(item.content);
  } else if (item.type === 'reasoning') {
    normalized.text = [...(item.summary || []), ...(item.content || [])]
      .map((entry) => String(entry || ''))
      .filter(Boolean)
      .join('\n\n');
  } else if (item.type === 'plan') {
    normalized.text = String(item.text || '');
  }
  return normalized;
}

function normalizePlanPayload(params) {
  return {
    ...params,
    item: {
      type: 'todo_list',
      items: (Array.isArray(params?.plan) ? params.plan : []).map((entry) => ({
        text: String(entry?.step || ''),
        status: ['pending', 'inProgress', 'completed'].includes(entry?.status)
          ? entry.status
          : 'pending',
        completed: entry?.status === 'completed',
      })),
    },
  };
}

function slimTurn(turn) {
  if (!turn || typeof turn !== 'object') {
    return turn || {};
  }
  return {
    id: turn.id || '',
    status: turn.status || '',
    startedAt: turn.startedAt ?? null,
    completedAt: turn.completedAt ?? null,
    durationMs: turn.durationMs ?? null,
    error: turn.error || null,
  };
}

function normalizeNotificationPayload(method, params) {
  const payload = params && typeof params === 'object' ? params : {};
  if ((method === 'item/completed' || method === 'item/started') && payload.item) {
    return { ...payload, item: normalizeAppServerItem(payload.item) };
  }
  if (method === 'turn/plan/updated') {
    return normalizePlanPayload(payload);
  }
  if (method === 'turn/completed' || method === 'turn/started') {
    return { ...payload, turn: slimTurn(payload.turn) };
  }
  return payload;
}

function eventTypeFromMethod(method) {
  return String(method || 'codex/event').replaceAll('/', '.');
}

function tokenBreakdown(value) {
  const usage = value && typeof value === 'object' ? value : {};
  return {
    input_tokens: Number(usage.inputTokens) || 0,
    cached_input_tokens: Number(usage.cachedInputTokens) || 0,
    output_tokens: Number(usage.outputTokens) || 0,
    reasoning_output_tokens: Number(usage.reasoningOutputTokens) || 0,
    total_tokens: Number(usage.totalTokens) || 0,
  };
}

function createProtocolError(method, rpcError) {
  const error = new Error(`Codex app server rejected ${method}.`);
  error.code = rpcError?.code || 'CODEX_RPC_ERROR';
  return error;
}

class CodexLocalRunner {
  constructor(config = {}) {
    this.profileLoader = config.profileLoader || loadCodexProfile;
    this.config = { ...config };
    delete this.config.profileLoader;
    this.activeRuns = new Map();
  }

  getConfig() {
    return {
      ...codexToolService.getRuntimeConfig(),
      ...this.config,
    };
  }

  buildCommand({ turn, session, workspace, target, profileConfig }) {
    const config = this.getConfig();
    const remote = isRemoteSshTarget(target);
    const needsProfileEnvironment = codexToolService.modelProviderNeedsProfileEnvironment(
      codexToolService.getTurnModelProvider(turn)
    );
    const { args: codexArgs, settings } = buildAppServerArgs({
      turn,
      ollamaProfile: config.ollamaProfile,
      profileConfig,
    });
    const isFollowup = String(turn.kind || '').startsWith('followup_');
    const summary = {
      binary: config.binaryPath,
      args: codexArgs,
      cwd: workspace.rootPath,
      operation: 'app-server',
      resume: isFollowup,
      permissionMode: turn.permissionMode,
      modelProvider: settings.modelProvider,
      modelProviderLabel: codexToolService.getModelProviderLabel(settings.modelProvider),
      profileEnvironmentFile: needsProfileEnvironment ? config.runpodProfileEnvFile : '',
      oss: settings.modelProvider === 'ollama',
      model: settings.model,
      profile: settings.effectiveProfile,
      reasoningEffort: settings.reasoningEffort,
    };

    if (remote) {
      const connection = target.connection || {};
      const executionConnection = needsProfileEnvironment && !String(connection.shell || '').trim()
        ? { ...connection, shell: config.runpodProfileShell }
        : connection;
      const remoteCodexInvocation = getRemoteCodexInvocation(connection);
      const codexCommandText = [...remoteCodexInvocation, ...codexArgs]
        .map(quotePosixShellArg)
        .join(' ');
      const remoteScript = needsProfileEnvironment
        ? buildProfileEnvironmentShellScript(
          codexCommandText,
          quoteRemoteProfileEnvironmentFile(config.runpodProfileEnvFile)
        )
        : `exec ${codexCommandText}`;
      const remoteCommand = buildRemoteShellCommand(remoteScript, executionConnection);
      const sshArgs = buildSshArgs(connection, remoteCommand);

      return {
        binary: getSshBinary(connection),
        args: sshArgs,
        cwd: path.resolve(__dirname, '..'),
        timeoutMs: config.timeoutMs,
        settings,
        commandSummary: {
          ...summary,
          binary: getSshBinary(connection),
          args: sshArgs,
          outputLocation: 'remote',
          remoteCodexCommand: remoteCodexInvocation,
          sshDestination: getSshDestination(connection),
          targetType: target.type,
        },
      };
    }

    const localLaunch = needsProfileEnvironment
      ? {
        binary: config.runpodProfileShell,
        args: [
          '-c',
          PROFILE_ENV_SHELL_SCRIPT,
          'codex-runpod-profile',
          resolveLocalProfileEnvironmentFile(config.runpodProfileEnvFile),
          config.binaryPath,
          ...codexArgs,
        ],
      }
      : { binary: config.binaryPath, args: codexArgs };

    return {
      binary: localLaunch.binary,
      args: localLaunch.args,
      cwd: workspace.rootPath,
      timeoutMs: config.timeoutMs,
      settings,
      commandSummary: {
        ...summary,
        outputLocation: 'local',
        targetType: target?.type || 'local',
      },
    };
  }

  async sendAdditionalMessage({ turn, message, messageId }) {
    const active = this.activeRuns.get(String(turn?._id || ''));
    if (!active || !active.accepting || !active.threadId || !active.turnId) {
      const unavailableError = new Error('Codex did not accept the additional message.');
      unavailableError.code = 'TURN_NOT_STEERABLE';
      throw unavailableError;
    }

    try {
      const result = await active.sendRequest('turn/steer', {
        threadId: active.threadId,
        expectedTurnId: active.turnId,
        input: [{ type: 'text', text: String(message || '') }],
        ...(messageId ? { clientUserMessageId: String(messageId) } : {}),
      }, this.getConfig().additionalMessageTimeoutMs);
      if (String(result?.turnId || '') !== active.turnId) {
        throw createProtocolError('turn/steer', { code: 'TURN_ID_MISMATCH' });
      }
      return {
        accepted: true,
        commandSummary: {
          operation: 'turn.steer',
          transport: 'app-server-stdio',
        },
      };
    } catch (error) {
      const deliveryError = new Error('Codex did not accept the additional message.');
      deliveryError.code = error?.code || 'CODEX_STEER_FAILED';
      throw deliveryError;
    }
  }

  async runTurn({
    turn,
    session,
    workspace,
    target,
    onEvent,
    onCommand,
    onThreadId,
    onTurnStarted,
    onBatchProcessStarted,
    isCancellationRequested,
  }) {
    const runnerConfig = this.getConfig();
    const launchSettings = getTurnLaunchSettings(turn, runnerConfig.ollamaProfile);
    const completionExitGraceMs = Number.isFinite(runnerConfig.completionExitGraceMs)
      ? Math.max(1, runnerConfig.completionExitGraceMs)
      : 2000;
    const requestTimeoutMs = runnerConfig.additionalMessageTimeoutMs || 15000;
    let profileConfig = null;
    if (launchSettings.effectiveProfile) {
      try {
        profileConfig = await this.profileLoader(
          launchSettings.effectiveProfile,
          target,
          { remoteTimeoutMs: runnerConfig.remoteValidationTimeoutMs }
        );
        if (launchSettings.modelProvider === 'radiance' && profileConfig?.model_provider !== 'local_radiance') {
          throw new Error('The Radiance Codex profile must select the local_radiance model provider.');
        }
      } catch (error) {
        await Promise.resolve(logger.error('Failed to load Codex profile for App Server turn', {
          category: 'codex_tool',
          metadata: {
            turnId: String(turn._id),
            profile: launchSettings.effectiveProfile,
            targetType: target?.type || 'local',
            code: error?.code || 'CODEX_PROFILE_LOAD_FAILED',
          },
        })).catch(() => {});
        throw error;
      }
    }
    if (launchSettings.modelProvider === 'venice' && profileConfig?.model_provider !== 'ai_gateway') {
      throw new Error('The gateway Codex profile must select the ai_gateway model provider.');
    }
    const command = this.buildCommand({
      turn,
      session,
      workspace,
      target,
      profileConfig,
    });
    const threadModelProvider = modelProviderForThread(command.settings, profileConfig);
    if (typeof onCommand === 'function') {
      await onCommand(command.commandSummary);
    }

    const startedAt = Date.now();
    const runKey = String(turn._id);
    const stderrChunks = [];
    let stdoutRemainder = '';
    let stderrRemainder = '';
    let codexThreadId = '';
    let codexTurnId = '';
    let finalAssistantMessage = '';
    let usage = null;
    let lastGeneration = null;
    let timedOut = false;
    let cancelled = false;
    let childError = null;
    let resumingThread = false;
    let resumeWriterConflict = false;
    const writerConflictText = `thread-store conflict: thread ${session?.codexThreadId} already has an active writer`;
    let terminalTurn = null;
    let childClosed = false;
    const trackBatchProcessGroup = process.env.LOCAL_AI_BATCH_ENABLED === 'true'
      && ['ollama', 'vllm', 'radiance'].includes(turn.modelProvider) && process.platform === 'linux' && target?.type !== 'remote-ssh-linux';
    let timeoutHandle = null;
    let cancelInterval = null;
    let killTimer = null;
    let interruptFallbackTimer = null;
    let terminalFallbackTimer = null;
    let requestSequence = 0;
    let streamChain = Promise.resolve();
    let pendingStreamTaskCount = 0;
    const pendingRequests = new Map();

    return new Promise((resolve) => {
      let settled = false;
      let finishing = false;
      let child;
      let terminalDeadlineExpired = false;
      let resolveTerminalDeadline;
      const terminalDeadline = new Promise((deadlineResolve) => {
        resolveTerminalDeadline = deadlineResolve;
      });

      const emit = async (event) => {
        if (typeof onEvent === 'function') {
          await onEvent(event);
        }
      };

      const clearRequest = (id) => {
        const pending = pendingRequests.get(String(id));
        if (!pending) {
          return null;
        }
        pendingRequests.delete(String(id));
        clearTimeout(pending.timer);
        return pending;
      };

      const writeMessage = (message) => {
        if (!child?.stdin || child.stdin.destroyed || child.stdin.writableEnded) {
          throw new Error('Codex app server input is unavailable.');
        }
        child.stdin.write(`${JSON.stringify(message)}\n`);
      };

      const sendRequest = (method, params, timeoutMs = requestTimeoutMs) => {
        requestSequence += 1;
        const id = requestSequence;
        return new Promise((requestResolve, requestReject) => {
          const timer = setTimeout(() => {
            const pending = clearRequest(id);
            if (!pending) {
              return;
            }
            const error = new Error(`Codex app server did not respond to ${method}.`);
            error.code = 'CODEX_RPC_TIMEOUT';
            requestReject(error);
          }, timeoutMs);
          if (timer.unref) {
            timer.unref();
          }
          pendingRequests.set(String(id), {
            method,
            reject: requestReject,
            resolve: requestResolve,
            timer,
          });
          try {
            writeMessage({ method, id, params });
          } catch (error) {
            clearRequest(id);
            requestReject(error);
          }
        });
      };

      const sendNotification = (method, params = {}) => {
        writeMessage({ method, params });
      };

      const reportThreadId = async (threadId) => {
        const nextThreadId = String(threadId || '').trim();
        if (!nextThreadId || nextThreadId === codexThreadId) {
          return;
        }
        codexThreadId = nextThreadId;
        if (typeof onThreadId === 'function') {
          await onThreadId(nextThreadId);
        }
      };

      const reportTurnStarted = async (turnId) => {
        const nextTurnId = String(turnId || '').trim();
        if (!nextTurnId) {
          return;
        }
        if (nextTurnId === codexTurnId && this.activeRuns.has(runKey)) {
          return;
        }
        codexTurnId = nextTurnId;
        const active = {
          accepting: true,
          sendRequest,
          threadId: codexThreadId,
          turnId: codexTurnId,
        };
        this.activeRuns.set(runKey, active);
        if (typeof onTurnStarted === 'function') {
          await onTurnStarted({ threadId: codexThreadId, turnId: codexTurnId });
        }
      };

      const captureAssistantMessage = (item) => {
        if (item?.type !== 'agentMessage' || !String(item.text || '').trim()) {
          return;
        }
        const text = String(item.text).trim();
        if (item.phase === 'final_answer' || !finalAssistantMessage || item.phase !== 'commentary') {
          finalAssistantMessage = text;
        }
      };

      const scheduleTerminalFallback = () => {
        if (terminalFallbackTimer || terminalDeadlineExpired) {
          return;
        }
        terminalFallbackTimer = setTimeout(() => {
          terminalFallbackTimer = null;
          terminalDeadlineExpired = true;
          resolveTerminalDeadline();
          finish({
            exitCode: child?.exitCode ?? null,
            exitSignal: child?.signalCode || '',
          }).catch(() => {});
        }, completionExitGraceMs);
      };

      const handleNotification = async (method, params) => {
        if (method === 'thread/started') {
          await reportThreadId(params?.thread?.id);
        }
        if (method === 'turn/started') {
          await reportThreadId(params?.threadId);
          if (!codexTurnId) {
            await reportTurnStarted(params?.turn?.id);
          }
        }
        if (method === 'thread/tokenUsage/updated') {
          lastGeneration = {
            turnId: params?.turnId,
            outputTokens: params?.tokenUsage?.last?.outputTokens,
          };
          const total = params?.tokenUsage?.total;
          if (total && typeof total === 'object') {
            // Preserve Codex's cumulative thread total. The service layer
            // derives per-turn deltas for resumed threads when presenting cost.
            usage = tokenBreakdown(total);
          }
        }
        if (method === 'item/completed') {
          captureAssistantMessage(params?.item);
          if (params?.item?.type === 'userMessage') {
            return;
          }
        }
        if (OPTED_OUT_NOTIFICATION_METHODS.includes(method)) {
          return;
        }
        const normalizedPayload = normalizeNotificationPayload(method, params);
        if (
          method === 'item/started' &&
          !RETAINED_STARTED_ITEM_TYPES.has(normalizedPayload?.item?.type)
        ) {
          return;
        }
        if (method === 'turn/completed') {
          terminalTurn = params?.turn || {};
          const finalItem = Array.isArray(terminalTurn.items)
            ? terminalTurn.items.findLast((item) => item?.type === 'agentMessage')
            : null;
          captureAssistantMessage(finalItem);
          const active = this.activeRuns.get(runKey);
          if (active) {
            active.accepting = false;
          }
          scheduleTerminalFallback();
        }

        const eventType = eventTypeFromMethod(method);
        const terminalFailed = method === 'turn/completed' && params?.turn?.status === 'failed';
        const itemStatus = String(normalizedPayload?.item?.status || '');
        const eventIsWarning = /(?:error|failed|warning)/i.test(method) ||
          /^(?:declined|failed|interrupted)$/i.test(itemStatus) ||
          Boolean(normalizedPayload?.item?.error || normalizedPayload?.item?.failure);
        await emit({
          stream: 'stdout-json',
          eventType,
          payload: normalizedPayload,
          text: '',
          severity: terminalFailed ? 'error' : (eventIsWarning ? 'warning' : 'info'),
        });

        if (method === 'turn/completed') {
          setImmediate(() => {
            finish({
              exitCode: child?.exitCode ?? null,
              exitSignal: child?.signalCode || '',
            }).catch(() => {});
          });
        }
      };

      const handleJsonLine = async (line) => {
        const trimmed = String(line || '').trim();
        if (!trimmed) {
          return;
        }
        let parsed;
        try {
          parsed = JSON.parse(trimmed);
        } catch (_error) {
          await emit({
            stream: 'stdout',
            eventType: 'stdout.line',
            text: clipText(line, runnerConfig.maxEventTextChars),
            severity: 'info',
          });
          return;
        }

        if (Object.prototype.hasOwnProperty.call(parsed, 'id') && !parsed.method) {
          const pending = clearRequest(parsed.id);
          if (!pending) {
            return;
          }
          if (parsed.error) {
            if (pending.method === 'thread/resume' && String(parsed.error.message).includes(writerConflictText)) {
              resumeWriterConflict = true;
            }
            pending.reject(createProtocolError(pending.method, parsed.error));
          } else {
            pending.resolve(parsed.result || {});
          }
          return;
        }

        if (parsed.method && Object.prototype.hasOwnProperty.call(parsed, 'id')) {
          await emit({
            stream: 'stdout-json',
            eventType: 'app_server.unsupported_request',
            payload: { method: parsed.method },
            text: 'Codex requested an interactive response that this worker does not support.',
            severity: 'warning',
          });
          writeMessage({
            id: parsed.id,
            error: { code: -32601, message: 'Unsupported client request.' },
          });
          return;
        }

        if (parsed.method) {
          await handleNotification(parsed.method, parsed.params || {});
        }
      };

      const handleStdoutChunk = async (chunk) => {
        stdoutRemainder += chunk.toString('utf8');
        const lines = stdoutRemainder.split(/\r?\n/);
        stdoutRemainder = lines.pop() || '';
        for (const line of lines) {
          await handleJsonLine(line);
        }
      };

      const handleStderrChunk = async (chunk) => {
        const text = chunk.toString('utf8');
        stderrRemainder += text;
        stderrChunks.push(text);
        const lines = stderrRemainder.split(/\r?\n/);
        stderrRemainder = lines.pop() || '';
        for (const line of lines) {
          if (line.trim()) {
            await emit({
              stream: 'stderr',
              eventType: 'stderr.line',
              text: clipText(line, runnerConfig.maxEventTextChars),
              severity: 'warning',
            });
          }
        }
      };

      const enqueueStreamWork = (task) => {
        pendingStreamTaskCount += 1;
        streamChain = streamChain
          .then(task)
          .catch((error) => {
            childError = childError || error;
          })
          .finally(() => {
            pendingStreamTaskCount -= 1;
          });
      };

      const rejectPendingRequests = () => {
        pendingRequests.forEach((pending) => {
          clearTimeout(pending.timer);
          const error = new Error('Codex app server connection closed.');
          error.code = 'CODEX_RPC_CLOSED';
          pending.reject(error);
        });
        pendingRequests.clear();
      };

      const closeChild = () => {
        if (!child || childClosed) {
          return;
        }
        try {
          if (!child.stdin.destroyed && !child.stdin.writableEnded) {
            child.stdin.end();
          }
        } catch (_error) {
          // The transport may already be closed.
        }
        if (child.exitCode === null && child.signalCode === null && !child.killed) {
          child.kill('SIGTERM');
          killTimer = setTimeout(() => {
            if (child.exitCode === null && child.signalCode === null) {
              child.kill('SIGKILL');
            }
          }, 10000);
          if (killTimer.unref) {
            killTimer.unref();
          }
        }
      };

      const drainStream = async () => {
        if (terminalDeadlineExpired) {
          return false;
        }
        const drain = streamChain.then(() => true).catch((error) => {
          childError = childError || error;
          return true;
        });
        if (terminalTurn) {
          return Promise.race([drain, terminalDeadline.then(() => false)]);
        }
        return Promise.race([
          drain,
          new Promise((drainResolve) => {
            const timer = setTimeout(() => drainResolve(false), completionExitGraceMs);
            if (timer.unref) timer.unref();
          }),
        ]);
      };

      const finish = async (result = {}) => {
        if (settled || finishing) {
          return;
        }
        finishing = true;
        settled = true;
        if (timeoutHandle) clearTimeout(timeoutHandle);
        if (cancelInterval) clearInterval(cancelInterval);
        if (terminalFallbackTimer) clearTimeout(terminalFallbackTimer);
        if (killTimer) clearTimeout(killTimer);
        if (interruptFallbackTimer) clearTimeout(interruptFallbackTimer);
        const active = this.activeRuns.get(runKey);
        if (active) active.accepting = false;
        this.activeRuns.delete(runKey);

        const streamDrained = await drainStream();
        if (!streamDrained && terminalTurn) {
          Promise.resolve(logger.warning(
            'Codex event stream did not drain after turn.completed; finalizing from the terminal event',
            {
              category: 'codex_tool',
              metadata: {
                turnId: runKey,
                pendingStreamTaskCount,
                completionExitGraceMs,
              },
            }
          )).catch(() => {});
        }

        rejectPendingRequests();
        closeChild();
        const terminalStatus = terminalTurn?.status || '';
        // The app-server can report completion when Qwen4 spends the entire
        // last call on reasoning. Ollama can report zero reasoning tokens here.
        const localQwen4 = launchSettings.modelProvider === 'radiance' ||
          (launchSettings.modelProvider === 'ollama' && /^qwen4(?:[-:]|$)/i.test(launchSettings.model));
        const exhaustedWithoutReply = localQwen4 && !finalAssistantMessage &&
          terminalStatus === 'completed' && !!codexTurnId && terminalTurn.id === codexTurnId &&
          lastGeneration?.turnId === codexTurnId && lastGeneration.outputTokens === LOCAL_QWEN4_OUTPUT_LIMIT;
        const status = timedOut
          ? 'timed_out'
          : cancelled || terminalStatus === 'interrupted'
            ? 'cancelled'
            : terminalStatus === 'completed' && !exhaustedWithoutReply
              ? 'succeeded'
              : 'failed';
        const stderrText = stripVTControlCharacters(stderrChunks.join('')).trim();
        const terminalError = terminalTurn?.error?.message || '';
        let errorMessage = terminalError || stderrText || childError?.message || '';
        if (status === 'failed' && exhaustedWithoutReply) {
          errorMessage = 'Qwen4 generated 32,768 tokens without a final response. Check the workspace and test results before retrying.';
          Promise.resolve(logger.error('Local Qwen4 reached the output limit without a response', {
            category: 'codex_tool',
            metadata: { turnId: runKey, modelProvider: launchSettings.modelProvider },
          })).catch(() => {});
        }
        if (status === 'failed' && resumingThread && (resumeWriterConflict || stderrText.includes(writerConflictText))) {
          errorMessage = `Codex could not resume thread ${session.codexThreadId} because another process holds its writer lock on the execution target. The prompt was not sent. Close the session in the owning client (including ChatGPT Desktop), then retry. On Linux, use lslocks to identify the owner.`;
          Promise.resolve(logger.error('Codex thread resume blocked by an active writer on the execution target', {
            category: 'codex_tool',
            metadata: { turnId: runKey, threadId: session.codexThreadId, targetId: turn.targetId },
          })).catch(() => {});
        }
        let batchTerminationProven = false;
        if (trackBatchProcessGroup && child?.pid) {
          // Closing the transport alone is insufficient. The entire dedicated local
          // process group, including tools and children, must have disappeared.
          for (let attempt = 0; attempt < 25; attempt += 1) {
            try { process.kill(-child.pid, 0); }
            catch (error) { if (error.code === 'ESRCH') { batchTerminationProven = true; break; } }
            await new Promise(done => setTimeout(done, 200));
          }
        }
        resolve({
          batchTerminationProven,
          exitCode: result.exitCode ?? child?.exitCode ?? null,
          exitSignal: result.exitSignal || child?.signalCode || '',
          status,
          finalResponse: finalAssistantMessage,
          codexThreadId,
          usage,
          durationMs: Date.now() - startedAt,
          errorMessage: status === 'succeeded'
            ? ''
            : clipText(errorMessage, 1800),
          commandSummary: command.commandSummary,
        });
      };

      const requestInterrupt = (reason) => {
        if (reason === 'timeout') timedOut = true;
        if (reason === 'cancelled') cancelled = true;
        const active = this.activeRuns.get(runKey);
        if (active) active.accepting = false;
        if (codexThreadId && codexTurnId && !childClosed) {
          sendRequest('turn/interrupt', {
            threadId: codexThreadId,
            turnId: codexTurnId,
          }, requestTimeoutMs).catch((error) => {
            childError = childError || error;
            closeChild();
          });
          interruptFallbackTimer = setTimeout(() => {
            closeChild();
            finish({
              exitCode: child?.exitCode ?? null,
              exitSignal: child?.signalCode || '',
            }).catch(() => {});
          }, 10000);
          if (interruptFallbackTimer.unref) {
            interruptFallbackTimer.unref();
          }
          return;
        }
        closeChild();
      };

      try {
        child = spawn(command.binary, command.args, {
          cwd: command.cwd,
          env: process.env,
          stdio: ['pipe', 'pipe', 'pipe'],
          ...(trackBatchProcessGroup ? { detached: true } : {}),
        });
      } catch (error) {
        childError = error;
        finish({ exitCode: null, exitSignal: '' }).catch(() => {});
        return;
      }

      timeoutHandle = setTimeout(() => requestInterrupt('timeout'), command.timeoutMs);
      if (timeoutHandle.unref) timeoutHandle.unref();
      cancelInterval = setInterval(async () => {
        if (cancelled || timedOut || terminalTurn) {
          return;
        }
        try {
          if (typeof isCancellationRequested === 'function' && await isCancellationRequested()) {
            requestInterrupt('cancelled');
          }
        } catch (_error) {
          // A failed cancellation poll should not interrupt the Codex process.
        }
      }, 2000);
      if (cancelInterval.unref) cancelInterval.unref();

      child.stdout.on('data', (chunk) => enqueueStreamWork(() => handleStdoutChunk(chunk)));
      child.stderr.on('data', (chunk) => enqueueStreamWork(() => handleStderrChunk(chunk)));
      if (typeof child.stdin.on === 'function') {
        child.stdin.on('error', (error) => {
          childError = childError || error;
        });
      }
      child.on('error', (error) => {
        childError = childError || error;
      });
      child.on('close', (exitCode, signal) => {
        childClosed = true;
        finish({ exitCode, exitSignal: signal || '' }).catch(() => {});
      });

      const startProtocol = async () => {
        if (onBatchProcessStarted) await onBatchProcessStarted({ pid: child.pid, processGroup: trackBatchProcessGroup ? child.pid : null, remote: target?.type === 'remote-ssh-linux' });
        await sendRequest('initialize', {
          clientInfo: APP_SERVER_CLIENT_INFO,
          capabilities: {
            optOutNotificationMethods: OPTED_OUT_NOTIFICATION_METHODS,
          },
        });
        sendNotification('initialized');

        if (command.settings.reasoningEffort === 'persistent') {
          let supported;
          try {
            supported = await targetSupportsPersistent(sendRequest, command.settings.model, threadModelProvider);
          } catch (error) {
            logger.error('Codex model lookup failed while checking Persistent mode', {
              category: 'codex_tool', metadata: { turnId: runKey, targetId: turn.targetId, errorName: error.name },
            });
            throw new Error('Could not verify Persistent mode on this Codex target. The prompt was not sent.');
          }
          if (!supported) {
            logger.error('Codex target does not advertise Persistent mode for the selected model', {
              category: 'codex_tool', metadata: { turnId: runKey, targetId: turn.targetId },
            });
            throw new Error('This Codex target does not advertise Persistent mode for the selected model. The prompt was not sent.');
          }
        }

        const threadParams = {
          cwd: workspace.rootPath,
          approvalPolicy: 'never',
          sandbox: sandboxModeForTurn(turn),
          ...(profileConfig ? { config: profileConfig } : {}),
          ...(command.settings.model ? { model: command.settings.model } : {}),
          ...(threadModelProvider ? { modelProvider: threadModelProvider } : {}),
        };
        const isFollowup = String(turn.kind || '').startsWith('followup_');
        resumingThread = isFollowup;
        const threadResponse = isFollowup
          ? await sendRequest('thread/resume', {
            ...threadParams,
            threadId: String(session?.codexThreadId || ''),
            excludeTurns: true,
          })
          : await sendRequest('thread/start', threadParams);
        resumingThread = false;
        await reportThreadId(threadResponse?.thread?.id);
        if (!codexThreadId) {
          throw new Error('Codex app server did not return a thread id.');
        }

        const turnResponse = await sendRequest('turn/start', {
          threadId: codexThreadId,
          input: [{ type: 'text', text: String(turn.prompt || '') }],
          clientUserMessageId: runKey,
          cwd: workspace.rootPath,
          approvalPolicy: 'never',
          ...(command.settings.model ? { model: command.settings.model } : {}),
          ...(command.settings.reasoningEffort ? { effort: command.settings.reasoningEffort } : {}),
        });
        await reportTurnStarted(turnResponse?.turn?.id);
        if (!codexTurnId) {
          throw new Error('Codex app server did not return a turn id.');
        }
      };

      startProtocol().catch((error) => {
        childError = childError || error;
        finish({ exitCode: child?.exitCode ?? null, exitSignal: child?.signalCode || '' })
          .catch(() => {});
      });
    });
  }
}

module.exports = CodexLocalRunner;
