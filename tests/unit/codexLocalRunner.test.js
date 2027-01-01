const { EventEmitter } = require('events');

jest.mock('child_process', () => ({
  ...jest.requireActual('child_process'),
  spawn: jest.fn(),
}));

const { spawn } = require('child_process');
const logger = require('../../utils/logger');
const CodexLocalRunner = require('../../services/codexLocalRunner');

function createFakeChild() {
  const child = new EventEmitter();
  child.pid = 12345;
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = {
    destroyed: false,
    writableEnded: false,
    write: jest.fn(() => true),
    end: jest.fn(() => {
      child.stdin.writableEnded = true;
    }),
  };
  child.killed = false;
  child.exitCode = null;
  child.signalCode = null;
  child.kill = jest.fn(() => {
    child.killed = true;
    return true;
  });
  return child;
}

function writtenMessages(child) {
  return child.stdin.write.mock.calls.map(([line]) => JSON.parse(String(line).trim()));
}

async function waitForMessage(child, predicate) {
  const deadline = Date.now() + 2000;
  while (Date.now() < deadline) {
    const message = writtenMessages(child).find(predicate);
    if (message) {
      return message;
    }
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error('Expected Codex app-server message was not written.');
}

function respond(child, request, result) {
  child.stdout.emit('data', Buffer.from(`${JSON.stringify({ id: request.id, result })}\n`));
}

function rejectRequest(child, request, code = -32600) {
  child.stdout.emit('data', Buffer.from(`${JSON.stringify({
    id: request.id,
    error: { code, message: 'Provider detail that must stay private.' },
  })}\n`));
}

function notify(child, method, params) {
  child.stdout.emit('data', Buffer.from(`${JSON.stringify({ method, params })}\n`));
}

function createRunInput(overrides = {}) {
  return {
    turn: {
      _id: 'turn-lifecycle',
      kind: 'question',
      prompt: 'Answer the question.',
      permissionMode: 'read-only',
      ...overrides.turn,
    },
    session: overrides.session || {},
    workspace: { rootPath: '/workspace/project' },
    target: overrides.target || { type: 'local-linux' },
    onEvent: overrides.onEvent || jest.fn().mockResolvedValue(),
    onCommand: overrides.onCommand,
    onThreadId: overrides.onThreadId,
    onTurnStarted: overrides.onTurnStarted,
    isCancellationRequested: overrides.isCancellationRequested,
  };
}

async function startAppServerTurn(runner, child, input, options = {}) {
  const resultPromise = runner.runTurn(input);
  const initialize = await waitForMessage(child, (message) => message.method === 'initialize');
  respond(child, initialize, {
    codexHome: '/home/test/.codex',
    platformFamily: 'unix',
    platformOs: 'linux',
    userAgent: 'codex-test',
  });
  await waitForMessage(child, (message) => message.method === 'initialized');
  const threadMethod = options.resume ? 'thread/resume' : 'thread/start';
  const threadRequest = await waitForMessage(child, (message) => message.method === threadMethod);
  respond(child, threadRequest, { thread: { id: options.threadId || 'thread-123' } });
  const turnRequest = await waitForMessage(child, (message) => message.method === 'turn/start');
  respond(child, turnRequest, {
    turn: { id: options.turnId || 'codex-turn-123', status: 'inProgress', items: [] },
  });
  await waitForMessage(child, (message) => message.method === 'turn/start');
  const deadline = Date.now() + 2000;
  while (!runner.activeRuns.has(String(input.turn._id)) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  return { resultPromise, threadRequest, turnRequest };
}

describe('CodexLocalRunner', () => {
  beforeEach(() => {
    spawn.mockReset();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('builds a local app-server command that preserves turn settings', () => {
    const runner = new CodexLocalRunner({ binaryPath: 'codex-test', timeoutMs: 60000 });
    const command = runner.buildCommand({
      turn: {
        _id: 'turn-1',
        kind: 'action',
        model: 'gpt-5.6-terra',
        profile: 'local',
        reasoningEffort: 'high',
        permissionMode: 'workspace-write',
      },
      session: {},
      workspace: { rootPath: '/workspace/project' },
      target: { type: 'local-linux' },
    });

    expect(command.binary).toBe('codex-test');
    expect(command.args).toEqual(['app-server']);
    expect(command.args).not.toContain('exec');
    expect(command.args).not.toContain('Answer the question.');
    expect(command.commandSummary).toEqual(expect.objectContaining({
      operation: 'app-server',
      resume: false,
      model: 'gpt-5.6-terra',
      profile: 'local',
      reasoningEffort: 'high',
    }));
  });

  test('marks a follow-up for thread resume without putting its thread id on the command line', () => {
    const runner = new CodexLocalRunner({ binaryPath: 'codex-test', timeoutMs: 60000 });
    const command = runner.buildCommand({
      turn: {
        _id: 'turn-2',
        kind: 'followup_question',
        permissionMode: 'read-only',
      },
      session: { codexThreadId: 'thread-private' },
      workspace: { rootPath: '/workspace/project' },
    });

    expect(command.commandSummary.resume).toBe(true);
    expect(command.args).toContain('app-server');
    expect(command.args).not.toContain('thread-private');
  });

  test('keeps configured Ollama settings out of the App Server command line', () => {
    const runner = new CodexLocalRunner({
      binaryPath: 'codex-test',
      timeoutMs: 60000,
      ollamaProfile: 'local-qwen',
    });
    const command = runner.buildCommand({
      turn: {
        _id: 'turn-local',
        kind: 'question',
        modelProvider: 'ollama',
        model: 'qwen3.6:27b',
        permissionMode: 'read-only',
      },
      session: {},
      workspace: { rootPath: '/workspace/project' },
    });

    expect(command.args).toEqual(['app-server']);
    expect(command.commandSummary).toEqual(expect.objectContaining({
      modelProvider: 'ollama',
      model: 'qwen3.6:27b',
      oss: true,
      profile: 'local-qwen',
    }));
  });

  test('sources the shared environment for the fixed Runpod profile', () => {
    const runner = new CodexLocalRunner({
      binaryPath: 'codex-test',
      timeoutMs: 60000,
      runpodProfileEnvFile: '/home/tester/.codex/lentmiien.env',
      runpodProfileShell: '/bin/bash-test',
    });
    const command = runner.buildCommand({
      turn: {
        _id: 'turn-runpod',
        kind: 'action',
        modelProvider: 'runpod-qwen',
        model: 'ignored-model',
        reasoningEffort: 'ultra',
        permissionMode: 'yolo',
      },
      session: {},
      workspace: { rootPath: '/workspace/project' },
    });

    expect(command.binary).toBe('/bin/bash-test');
    expect(command.args).toEqual(expect.arrayContaining([
      '/home/tester/.codex/lentmiien.env',
      'codex-test',
      'app-server',
    ]));
    expect(command.args[1]).toContain('. "$1"');
    expect(command.args).not.toContain('-p');
    expect(command.args).not.toContain('--dangerously-bypass-approvals-and-sandbox');
    expect(command.args).not.toContain('ignored-model');
    expect(command.commandSummary).toEqual(expect.objectContaining({
      profile: 'lentmiien-qwen',
      model: '',
      reasoningEffort: '',
    }));
  });

  test('builds an app-server stdio command over SSH', () => {
    const runner = new CodexLocalRunner({ binaryPath: 'codex-test', timeoutMs: 60000 });
    const command = runner.buildCommand({
      turn: {
        _id: 'turn-remote',
        kind: 'action',
        permissionMode: 'workspace-write',
      },
      session: {},
      workspace: { rootPath: '/home/lennart/project' },
      target: {
        type: 'remote-ssh-linux',
        connection: {
          destination: 'worker@example.test',
          sshBinaryPath: 'ssh-test',
          codexBinaryPath: 'codex',
          options: ['-o', 'BatchMode=yes'],
        },
      },
    });

    expect(command.binary).toBe('ssh-test');
    expect(command.args).toEqual(expect.arrayContaining([
      '-T', '-o', 'BatchMode=yes', 'worker@example.test',
    ]));
    const remoteCommand = command.args[command.args.length - 1];
    expect(remoteCommand).toContain('app-server');
    expect(remoteCommand).not.toContain('/home/lennart/project');
    expect(command.commandSummary).toEqual(expect.objectContaining({
      outputLocation: 'remote',
      sshDestination: 'worker@example.test',
    }));
  });

  describe('app-server lifecycle', () => {
    test.each([true, false])('checks Persistent support before sending the prompt (supported=%s)', async supported => {
      const child = createFakeChild();
      spawn.mockReturnValue(child);
      const log = jest.spyOn(logger, 'error').mockResolvedValue();
      const runner = new CodexLocalRunner({ binaryPath: 'codex-test', completionExitGraceMs: 50 });
      const model = 'gpt-6.3-astra';
      const result = runner.runTurn(createRunInput({ turn: { model, reasoningEffort: 'persistent' } }));
      respond(child, await waitForMessage(child, m => m.method === 'initialize'), {});
      const first = await waitForMessage(child, m => m.method === 'model/list');
      respond(child, first, { data: [], nextCursor: 'more' });
      respond(child, await waitForMessage(child, m => m.method === 'model/list' && m.params.cursor === 'more'), {
        data: [{ model, supportedReasoningEfforts: [{ reasoningEffort: supported ? 'persistent' : 'max' }] }],
      });
      if (!supported) {
        await expect(result).resolves.toMatchObject({ status: 'failed', errorMessage: expect.stringContaining('prompt was not sent') });
        expect(writtenMessages(child).some(m => m.method === 'turn/start')).toBe(false);
        expect(log).toHaveBeenCalled();
        return;
      }
      respond(child, await waitForMessage(child, m => m.method === 'thread/start'), { thread: { id: 'thread-123' } });
      const request = await waitForMessage(child, m => m.method === 'turn/start');
      expect(request.params).toMatchObject({ model, effort: 'persistent' });
      respond(child, request, { turn: { id: 'turn-123', status: 'inProgress' } });
      notify(child, 'turn/completed', { threadId: 'thread-123', turn: { id: 'turn-123', status: 'completed', items: [] } });
      await expect(result).resolves.toMatchObject({ status: 'succeeded' });
    });

    test.each(['stderr', 'rpc'])('explains a writer conflict reported through %s before sending a follow-up', async (source) => {
      const child = createFakeChild();
      spawn.mockReturnValue(child);
      const log = jest.spyOn(logger, 'error').mockResolvedValue();
      const runner = new CodexLocalRunner({ binaryPath: 'codex-test' });
      const result = runner.runTurn(createRunInput({
        turn: { kind: 'followup_action' },
        session: { codexThreadId: 'thread-123' },
      }));
      respond(child, await waitForMessage(child, (m) => m.method === 'initialize'), {});
      const resume = await waitForMessage(child, (m) => m.method === 'thread/resume');
      const conflict = 'thread-store conflict: thread thread-123 already has an active writer';
      if (source === 'stderr') {
        child.stderr.emit('data', Buffer.from(`\x1b[31mERROR\x1b[0m ${conflict}\n`));
        rejectRequest(child, resume);
      } else {
        child.stdout.emit('data', Buffer.from(JSON.stringify({
          id: resume.id, error: { code: -32603, message: conflict },
        }) + '\n'));
      }
      await expect(result).resolves.toMatchObject({
        status: 'failed',
        errorMessage: expect.stringContaining('The prompt was not sent.'),
      });
      expect(writtenMessages(child).some((m) => m.method === 'turn/start')).toBe(false);
      expect(log).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({
        metadata: expect.objectContaining({ threadId: 'thread-123' }),
      }));
    });

    test('initializes, starts a thread, and records the completed turn', async () => {
      const child = createFakeChild();
      const onEvent = jest.fn().mockResolvedValue();
      const onThreadId = jest.fn().mockResolvedValue();
      const onTurnStarted = jest.fn().mockResolvedValue();
      spawn.mockReturnValue(child);
      const runner = new CodexLocalRunner({
        binaryPath: 'codex-test',
        timeoutMs: 60000,
        additionalMessageTimeoutMs: 1000,
        completionExitGraceMs: 100,
      });
      const input = createRunInput({ onEvent, onThreadId, onTurnStarted });
      const { resultPromise, threadRequest, turnRequest } = await startAppServerTurn(
        runner,
        child,
        input
      );
      notify(child, 'turn/started', {
        threadId: 'thread-123',
        turn: { id: 'codex-turn-123', status: 'inProgress', items: [] },
      });

      expect(threadRequest.params).toEqual(expect.objectContaining({
        cwd: '/workspace/project',
        approvalPolicy: 'never',
        sandbox: 'read-only',
      }));
      expect(turnRequest.params).toEqual(expect.objectContaining({
        threadId: 'thread-123',
        input: [{ type: 'text', text: 'Answer the question.' }],
        clientUserMessageId: 'turn-lifecycle',
      }));
      notify(child, 'item/completed', {
        threadId: 'thread-123',
        turnId: 'codex-turn-123',
        item: {
          id: 'agent-1',
          type: 'agentMessage',
          phase: 'final_answer',
          text: 'Finished response',
        },
      });
      notify(child, 'thread/tokenUsage/updated', {
        threadId: 'thread-123',
        turnId: 'codex-turn-123',
        tokenUsage: {
          total: {
            inputTokens: 120,
            cachedInputTokens: 40,
            outputTokens: 30,
            reasoningOutputTokens: 10,
            totalTokens: 150,
          },
        },
      });
      notify(child, 'turn/completed', {
        threadId: 'thread-123',
        turn: {
          id: 'codex-turn-123',
          status: 'completed',
          items: [],
        },
      });

      await expect(resultPromise).resolves.toEqual(expect.objectContaining({
        status: 'succeeded',
        finalResponse: 'Finished response',
        codexThreadId: 'thread-123',
        usage: {
          input_tokens: 120,
          cached_input_tokens: 40,
          output_tokens: 30,
          reasoning_output_tokens: 10,
          total_tokens: 150,
        },
      }));
      expect(onThreadId).toHaveBeenCalledWith('thread-123');
      expect(onTurnStarted).toHaveBeenCalledWith({
        threadId: 'thread-123',
        turnId: 'codex-turn-123',
      });
      expect(onTurnStarted).toHaveBeenCalledTimes(1);
      expect(onEvent).toHaveBeenCalledWith(expect.objectContaining({
        eventType: 'item.completed',
        payload: expect.objectContaining({
          item: expect.objectContaining({ type: 'agent_message', text: 'Finished response' }),
        }),
      }));
      expect(child.stdin.end).toHaveBeenCalled();
      expect(child.kill).toHaveBeenCalledWith('SIGTERM');
    });

    (process.platform === 'linux' ? test : test.skip)('a closed transport with surviving process-group members cannot prove batch termination', async () => {
      const previous = process.env.LOCAL_AI_BATCH_ENABLED;
      process.env.LOCAL_AI_BATCH_ENABLED = 'true';
      const child = createFakeChild();
      const probe = jest.spyOn(process, 'kill').mockImplementation(() => true);
      try {
        spawn.mockReturnValue(child);
        const runner = new CodexLocalRunner({ binaryPath: 'codex-test', profileLoader: async () => ({}), timeoutMs: 60000 });
        const input = createRunInput({ turn: { modelProvider: 'ollama' } });
        const { resultPromise } = await startAppServerTurn(runner, child, input);
        expect(spawn.mock.calls[0][2].detached).toBe(true);
        jest.useFakeTimers();
        child.emit('close', 0, null);
        await jest.advanceTimersByTimeAsync(6000);
        expect(probe).toHaveBeenCalledWith(-child.pid, 0);
        expect((await resultPromise).batchTerminationProven).toBe(false);
      } finally {
        jest.useRealTimers();
        probe.mockRestore();
        if (previous === undefined) delete process.env.LOCAL_AI_BATCH_ENABLED;
        else process.env.LOCAL_AI_BATCH_ENABLED = previous;
      }
    });

    test('loads an Ollama profile into thread/start with its custom provider', async () => {
      const child = createFakeChild();
      spawn.mockReturnValue(child);
      const profileConfig = {
        oss_provider: 'local_ollama',
        model_catalog_json: '/home/test/.codex/ollama-models.json',
        model_providers: {
          local_ollama: {
            name: 'Local Ollama',
            base_url: 'http://127.0.0.1:11434/v1',
            wire_api: 'responses',
            stream_idle_timeout_ms: 900000,
          },
        },
      };
      const profileLoader = jest.fn().mockResolvedValue(profileConfig);
      const runner = new CodexLocalRunner({
        binaryPath: 'codex-test',
        ollamaProfile: 'ollama',
        profileLoader,
        timeoutMs: 60000,
        additionalMessageTimeoutMs: 1000,
        completionExitGraceMs: 100,
      });
      const input = createRunInput({
        turn: {
          modelProvider: 'ollama',
          model: 'qwen3.8:27b-codex',
          permissionMode: 'yolo',
        },
        target: {
          type: 'remote-ssh-linux',
          connection: { destination: 'worker@example.test' },
        },
      });
      const { resultPromise, threadRequest, turnRequest } = await startAppServerTurn(
        runner,
        child,
        input
      );

      expect(profileLoader).toHaveBeenCalledWith(
        'ollama',
        input.target,
        expect.objectContaining({ remoteTimeoutMs: expect.any(Number) })
      );
      const spawnedRemoteCommand = spawn.mock.calls[0][1].at(-1);
      expect(spawnedRemoteCommand).toContain(
        'model_catalog_json="/home/test/.codex/ollama-models.json"'
      );
      expect(spawnedRemoteCommand).toContain('app-server');
      expect(threadRequest.params).toEqual(expect.objectContaining({
        config: profileConfig,
        model: 'qwen3.8:27b-codex',
        modelProvider: 'local_ollama',
        sandbox: 'danger-full-access',
      }));
      expect(turnRequest.params).toEqual(expect.objectContaining({
        model: 'qwen3.8:27b-codex',
      }));

      notify(child, 'turn/completed', {
        threadId: 'thread-123',
        turn: { id: 'codex-turn-123', status: 'completed', items: [] },
      });
      await expect(resultPromise).resolves.toEqual(expect.objectContaining({ status: 'succeeded' }));
    });

    test.each(['question', 'followup_question'])('uses the vLLM profile and fixed model for %s', async (kind) => {
      const child = createFakeChild();
      spawn.mockReturnValue(child);
      const profileConfig = { model_provider: 'local_vllm' };
      const profileLoader = jest.fn().mockResolvedValue(profileConfig);
      const runner = new CodexLocalRunner({ binaryPath: 'codex-test', profileLoader, completionExitGraceMs: 10 });
      const input = createRunInput({ turn: { kind, modelProvider: 'vllm' }, session: { codexThreadId: 'thread-123' } });
      const { resultPromise, threadRequest, turnRequest } = await startAppServerTurn(runner, child, input, {
        resume: kind === 'followup_question',
      });
      expect(profileLoader).toHaveBeenCalledWith('vllm', input.target, expect.any(Object));
      expect(threadRequest.params).toMatchObject({
        config: profileConfig, model: 'qwen3.8:27b-vllm', modelProvider: 'local_vllm',
      });
      expect(turnRequest.params.model).toBe('qwen3.8:27b-vllm');
      notify(child, 'turn/completed', {
        threadId: 'thread-123', turn: { id: 'codex-turn-123', status: 'completed', items: [] },
      });
      await expect(resultPromise).resolves.toMatchObject({ status: 'succeeded' });
    });

    test.each(['question', 'followup_question'])('uses the Radiance profile and fixed model for %s', async (kind) => {
      const child = createFakeChild();
      spawn.mockReturnValue(child);
      const profileConfig = { model_provider: 'local_radiance' };
      const profileLoader = jest.fn().mockResolvedValue(profileConfig);
      const runner = new CodexLocalRunner({ binaryPath: 'codex-test', profileLoader, completionExitGraceMs: 10 });
      const input = createRunInput({ turn: { kind, modelProvider: 'radiance' }, session: { codexThreadId: 'thread-123' } });
      const { resultPromise, threadRequest, turnRequest } = await startAppServerTurn(runner, child, input, {
        resume: kind === 'followup_question',
      });
      expect(profileLoader).toHaveBeenCalledWith('radiance', input.target, expect.any(Object));
      expect(threadRequest.params).toMatchObject({
        config: profileConfig, model: 'qwen4-35b-a3b-radiance', modelProvider: 'local_radiance',
      });
      expect(turnRequest.params.model).toBe('qwen4-35b-a3b-radiance');
      notify(child, 'turn/completed', {
        threadId: 'thread-123', turn: { id: 'codex-turn-123', status: 'completed', items: [] },
      });
      await expect(resultPromise).resolves.toMatchObject({ status: 'succeeded' });
    });

    test.each([
      ['radiance', '', 32768, 'codex-turn-123', '', 'failed'],
      ['ollama', 'qwen4:35b-a3b-r9700', 32768, 'codex-turn-123', '', 'failed'],
      ['ollama', 'qwen3.8:27b-codex', 32768, 'codex-turn-123', '', 'succeeded'],
      ['radiance', '', 32767, 'codex-turn-123', '', 'succeeded'],
      ['radiance', '', 32768, 'previous-turn', '', 'succeeded'],
      ['radiance', '', 32768, 'codex-turn-123', 'Tests passed.', 'succeeded'],
    ])('checks the last Qwen4 call for %s %s at %i tokens on %s with reply "%s"', async (
      modelProvider, model, outputTokens, turnId, reply, status
    ) => {
      const child = createFakeChild();
      spawn.mockReturnValue(child);
      const errorSpy = jest.spyOn(logger, 'error').mockResolvedValue();
      const runner = new CodexLocalRunner({
        binaryPath: 'codex-test',
        ollamaProfile: 'ollama',
        profileLoader: jest.fn().mockResolvedValue({ model_provider: `local_${modelProvider}` }),
        completionExitGraceMs: 10,
      });
      const { resultPromise } = await startAppServerTurn(runner, child, createRunInput({
        turn: { modelProvider, model },
      }));
      notify(child, 'thread/tokenUsage/updated', {
        threadId: 'thread-123', turnId,
        tokenUsage: { total: { outputTokens: 65000 }, last: { outputTokens } },
      });
      notify(child, 'turn/completed', {
        threadId: 'thread-123',
        turn: {
          id: 'codex-turn-123', status: 'completed',
          items: reply ? [{ type: 'agentMessage', text: reply }] : [],
        },
      });
      await expect(resultPromise).resolves.toMatchObject({
        status, finalResponse: reply, usage: { output_tokens: 65000 },
        errorMessage: status === 'failed' ? expect.stringContaining('32,768 tokens') : '',
      });
      expect(errorSpy).toHaveBeenCalledTimes(status === 'failed' ? 1 : 0);
    });

    test('rejects a mismatched Radiance profile before starting a thread', async () => {
      const profileLoader = jest.fn().mockResolvedValue({ model_provider: 'openai' });
      const runner = new CodexLocalRunner({ binaryPath: 'codex-test', profileLoader });
      const input = createRunInput({ turn: { kind: 'question', modelProvider: 'radiance' } });
      await expect(runner.runTurn(input)).rejects.toThrow(/local_radiance/);
    });

    test.each(['question', 'followup_question'])('preserves the selected Venice model for %s', async (kind) => {
      const child = createFakeChild();
      spawn.mockReturnValue(child);
      const profileConfig = { model_provider: 'ai_gateway', model: 'venice/default' };
      const profileLoader = jest.fn().mockResolvedValue(profileConfig);
      const runner = new CodexLocalRunner({ binaryPath: 'codex-test', profileLoader, completionExitGraceMs: 10 });
      const input = createRunInput({ turn: { kind, modelProvider: 'venice', model: 'venice/second-model' }, session: { codexThreadId: 'thread-123' } });
      const { resultPromise, threadRequest, turnRequest } = await startAppServerTurn(runner, child, input, {
        resume: kind === 'followup_question',
      });
      expect(profileLoader).toHaveBeenCalledWith('gateway', input.target, expect.any(Object));
      expect(threadRequest.params).toMatchObject({
        config: profileConfig, model: 'venice/second-model', modelProvider: 'ai_gateway',
      });
      expect(turnRequest.params.model).toBe('venice/second-model');
      notify(child, 'turn/completed', {
        threadId: 'thread-123', turn: { id: 'codex-turn-123', status: 'completed', items: [] },
      });
      await expect(resultPromise).resolves.toMatchObject({ status: 'succeeded' });
    });

    test('reports a profile load failure without starting or exposing its cause', async () => {
      const privateError = Object.assign(new Error('private profile diagnostic'), {
        code: 'CODEX_PROFILE_READ_FAILED',
      });
      const onCommand = jest.fn().mockResolvedValue();
      const errorSpy = jest.spyOn(logger, 'error').mockResolvedValue();
      const runner = new CodexLocalRunner({
        binaryPath: 'codex-test',
        ollamaProfile: 'ollama',
        profileLoader: jest.fn().mockRejectedValue(privateError),
        timeoutMs: 60000,
      });

      await expect(runner.runTurn(createRunInput({
        turn: { modelProvider: 'ollama', model: 'qwen3.8:27b-codex' },
        onCommand,
      }))).rejects.toBe(privateError);

      expect(spawn).not.toHaveBeenCalled();
      expect(onCommand).not.toHaveBeenCalled();
      expect(errorSpy).toHaveBeenCalledWith(
        'Failed to load Codex profile for App Server turn',
        expect.objectContaining({
          category: 'codex_tool',
          metadata: expect.objectContaining({
            turnId: 'turn-lifecycle',
            profile: 'ollama',
            code: 'CODEX_PROFILE_READ_FAILED',
          }),
        })
      );
      expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('private profile diagnostic');
    });

    test('retains actionable item starts and current plan states without retaining message starts', async () => {
      const child = createFakeChild();
      const onEvent = jest.fn().mockResolvedValue();
      spawn.mockReturnValue(child);
      const runner = new CodexLocalRunner({
        binaryPath: 'codex-test',
        timeoutMs: 60000,
        additionalMessageTimeoutMs: 1000,
        completionExitGraceMs: 100,
      });
      const input = createRunInput({ onEvent });
      const { resultPromise } = await startAppServerTurn(runner, child, input);

      notify(child, 'item/started', {
        threadId: 'thread-123',
        turnId: 'codex-turn-123',
        item: {
          id: 'command-1',
          type: 'commandExecution',
          command: 'npm test',
          status: 'inProgress',
        },
      });
      notify(child, 'item/started', {
        threadId: 'thread-123',
        turnId: 'codex-turn-123',
        item: {
          id: 'agent-message-1',
          type: 'agentMessage',
          text: '',
        },
      });
      notify(child, 'turn/plan/updated', {
        threadId: 'thread-123',
        turnId: 'codex-turn-123',
        plan: [
          { step: 'Inspect', status: 'completed' },
          { step: 'Implement', status: 'inProgress' },
          { step: 'Verify', status: 'pending' },
        ],
      });
      notify(child, 'turn/completed', {
        threadId: 'thread-123',
        turn: { id: 'codex-turn-123', status: 'completed', items: [] },
      });

      await expect(resultPromise).resolves.toEqual(expect.objectContaining({ status: 'succeeded' }));
      const storedEvents = onEvent.mock.calls.map(([event]) => event);
      expect(storedEvents).toEqual(expect.arrayContaining([
        expect.objectContaining({
          eventType: 'item.started',
          payload: expect.objectContaining({
            item: expect.objectContaining({
              id: 'command-1',
              type: 'command_execution',
              status: 'inProgress',
            }),
          }),
        }),
        expect.objectContaining({
          eventType: 'turn.plan.updated',
          payload: expect.objectContaining({
            item: expect.objectContaining({
              type: 'todo_list',
              items: [
                { text: 'Inspect', status: 'completed', completed: true },
                { text: 'Implement', status: 'inProgress', completed: false },
                { text: 'Verify', status: 'pending', completed: false },
              ],
            }),
          }),
        }),
      ]));
      expect(storedEvents).not.toEqual(expect.arrayContaining([
        expect.objectContaining({
          eventType: 'item.started',
          payload: expect.objectContaining({
            item: expect.objectContaining({ id: 'agent-message-1' }),
          }),
        }),
      ]));
    });

    test('resumes a follow-up with history hydration disabled', async () => {
      const child = createFakeChild();
      spawn.mockReturnValue(child);
      const runner = new CodexLocalRunner({
        binaryPath: 'codex-test',
        timeoutMs: 60000,
        additionalMessageTimeoutMs: 1000,
        completionExitGraceMs: 100,
      });
      const input = createRunInput({
        turn: { kind: 'followup_question' },
        session: { codexThreadId: 'existing-thread' },
      });
      const { resultPromise, threadRequest } = await startAppServerTurn(runner, child, input, {
        resume: true,
        threadId: 'existing-thread',
      });

      expect(threadRequest.params).toEqual(expect.objectContaining({
        threadId: 'existing-thread',
        excludeTurns: true,
      }));
      notify(child, 'turn/completed', {
        threadId: 'existing-thread',
        turn: { id: 'codex-turn-123', status: 'completed', items: [] },
      });
      await expect(resultPromise).resolves.toEqual(expect.objectContaining({ status: 'succeeded' }));
    });

    test('retains cumulative thread usage for service-layer follow-up accounting', async () => {
      const child = createFakeChild();
      spawn.mockReturnValue(child);
      const runner = new CodexLocalRunner({
        binaryPath: 'codex-test',
        timeoutMs: 60000,
        additionalMessageTimeoutMs: 1000,
        completionExitGraceMs: 100,
      });
      const input = createRunInput({
        turn: { kind: 'followup_question' },
        session: { codexThreadId: 'existing-thread' },
      });
      const resultPromise = runner.runTurn(input);
      const initialize = await waitForMessage(child, (message) => message.method === 'initialize');
      respond(child, initialize, {
        codexHome: '/home/test/.codex',
        platformFamily: 'unix',
        platformOs: 'linux',
        userAgent: 'codex-test',
      });
      const resumeRequest = await waitForMessage(child, (message) => message.method === 'thread/resume');
      respond(child, resumeRequest, { thread: { id: 'existing-thread' } });
      notify(child, 'thread/tokenUsage/updated', {
        threadId: 'existing-thread',
        turnId: 'previous-turn',
        tokenUsage: {
          total: {
            inputTokens: 100,
            cachedInputTokens: 20,
            outputTokens: 40,
            reasoningOutputTokens: 10,
            totalTokens: 140,
          },
        },
      });
      const turnRequest = await waitForMessage(child, (message) => message.method === 'turn/start');
      respond(child, turnRequest, {
        turn: { id: 'current-turn', status: 'inProgress', items: [] },
      });
      notify(child, 'thread/tokenUsage/updated', {
        threadId: 'existing-thread',
        turnId: 'current-turn',
        tokenUsage: {
          total: {
            inputTokens: 135,
            cachedInputTokens: 25,
            outputTokens: 52,
            reasoningOutputTokens: 14,
            totalTokens: 187,
          },
        },
      });
      notify(child, 'turn/completed', {
        threadId: 'existing-thread',
        turn: { id: 'current-turn', status: 'completed', items: [] },
      });

      await expect(resultPromise).resolves.toEqual(expect.objectContaining({
        usage: {
          input_tokens: 135,
          cached_input_tokens: 25,
          output_tokens: 52,
          reasoning_output_tokens: 14,
          total_tokens: 187,
        },
      }));
    });

    test('steers the active turn over the same app-server connection', async () => {
      const child = createFakeChild();
      spawn.mockReturnValue(child);
      const runner = new CodexLocalRunner({
        binaryPath: 'codex-test',
        timeoutMs: 60000,
        additionalMessageTimeoutMs: 1000,
        completionExitGraceMs: 100,
      });
      const input = createRunInput();
      const { resultPromise } = await startAppServerTurn(runner, child, input);

      const steerPromise = runner.sendAdditionalMessage({
        turn: input.turn,
        message: 'Check the forgotten edge case.',
        messageId: 'message-1',
      });
      const steerRequest = await waitForMessage(child, (message) => message.method === 'turn/steer');
      expect(steerRequest.params).toEqual({
        threadId: 'thread-123',
        expectedTurnId: 'codex-turn-123',
        input: [{ type: 'text', text: 'Check the forgotten edge case.' }],
        clientUserMessageId: 'message-1',
      });
      respond(child, steerRequest, { turnId: 'codex-turn-123' });
      await expect(steerPromise).resolves.toEqual({
        accepted: true,
        commandSummary: {
          operation: 'turn.steer',
          transport: 'app-server-stdio',
        },
      });

      notify(child, 'turn/completed', {
        threadId: 'thread-123',
        turn: { id: 'codex-turn-123', status: 'completed', items: [] },
      });
      await resultPromise;
    });

    test('does not duplicate app-server user items in the detail stream', async () => {
      const child = createFakeChild();
      const onEvent = jest.fn().mockResolvedValue();
      spawn.mockReturnValue(child);
      const runner = new CodexLocalRunner({
        binaryPath: 'codex-test',
        timeoutMs: 60000,
        additionalMessageTimeoutMs: 1000,
        completionExitGraceMs: 100,
      });
      const input = createRunInput({ onEvent });
      const { resultPromise } = await startAppServerTurn(runner, child, input);

      notify(child, 'item/completed', {
        threadId: 'thread-123',
        turnId: 'codex-turn-123',
        item: {
          id: 'user-1',
          type: 'userMessage',
          clientId: 'message-1',
          content: [{ type: 'text', text: 'Additional private text' }],
        },
      });
      notify(child, 'turn/completed', {
        threadId: 'thread-123',
        turn: { id: 'codex-turn-123', status: 'completed', items: [] },
      });
      await resultPromise;

      expect(onEvent.mock.calls.flat()).not.toEqual(expect.arrayContaining([
        expect.objectContaining({
          payload: expect.objectContaining({
            item: expect.objectContaining({ type: 'user_message' }),
          }),
        }),
      ]));
    });

    test('returns a generic error when Codex rejects steering', async () => {
      const child = createFakeChild();
      spawn.mockReturnValue(child);
      const runner = new CodexLocalRunner({
        binaryPath: 'codex-test',
        timeoutMs: 60000,
        additionalMessageTimeoutMs: 1000,
        completionExitGraceMs: 100,
      });
      const input = createRunInput();
      const { resultPromise } = await startAppServerTurn(runner, child, input);

      const steerPromise = runner.sendAdditionalMessage({
        turn: input.turn,
        message: 'Private correction',
        messageId: 'message-private',
      });
      const steerRequest = await waitForMessage(child, (message) => message.method === 'turn/steer');
      rejectRequest(child, steerRequest);
      await expect(steerPromise).rejects.toThrow('Codex did not accept the additional message.');
      await expect(steerPromise).rejects.not.toThrow('Provider detail');

      notify(child, 'turn/completed', {
        threadId: 'thread-123',
        turn: { id: 'codex-turn-123', status: 'completed', items: [] },
      });
      await resultPromise;
    });

    test('finalizes from turn.completed when event persistence stalls', async () => {
      const child = createFakeChild();
      const warningSpy = jest.spyOn(logger, 'warning').mockResolvedValue();
      const onEvent = jest.fn((event) => event.eventType === 'turn.completed'
        ? new Promise(() => {})
        : Promise.resolve());
      spawn.mockReturnValue(child);
      const runner = new CodexLocalRunner({
        binaryPath: 'codex-test',
        timeoutMs: 60000,
        additionalMessageTimeoutMs: 1000,
        completionExitGraceMs: 10,
      });
      const input = createRunInput({ onEvent });
      const { resultPromise } = await startAppServerTurn(runner, child, input);

      notify(child, 'turn/completed', {
        threadId: 'thread-123',
        turn: { id: 'codex-turn-123', status: 'completed', items: [] },
      });

      await expect(resultPromise).resolves.toEqual(expect.objectContaining({ status: 'succeeded' }));
      expect(warningSpy).toHaveBeenCalledWith(
        'Codex event stream did not drain after turn.completed; finalizing from the terminal event',
        expect.objectContaining({
          category: 'codex_tool',
          metadata: expect.objectContaining({
            turnId: 'turn-lifecycle',
            pendingStreamTaskCount: 1,
          }),
        })
      );
    });
  });
});
