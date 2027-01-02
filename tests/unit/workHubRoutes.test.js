const express = require('express');
const mongoose = require('mongoose');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const Task = require('../../models/scheduleTask/Task');
const { resolvePolicy } = require('../../services/accountSurfacePolicy');
const User = require('../../models/useraccount');
const Conversation = require('../../models/conversation5');
const Chat = require('../../models/chat5');
const Session = require('../../models/codex_session');
const Turn = require('../../models/codex_turn');
const { Hub, Message, Report, Suggestion, Knowledge } = require('../../models/work_hub');
const { processDay, midnight } = require('../../services/workHubNightly');
const { resolveLink } = require('../../services/workHubAccess');
jest.mock('../../services/aiGateway/localChatModels', () => ({
  ...jest.requireActual('../../services/aiGateway/localChatModels'),
  localOptions: async () => ['qwen4-35b-a3b-radiance'],
}));
jest.mock('../../services/workHubOpenAI', () => ({ openAIOptions: async () => ['openai/gpt-test'] }));
const router = require('../../routes/workHubs');
const { createInference } = require('../../services/workHubInference');
jest.mock('../../services/workHubInference', () => ({
  ...jest.requireActual('../../services/workHubInference'), createInference: jest.fn(),
}));
jest.mock('../../utils/logger', () => ({ warning: jest.fn(), error: jest.fn() }));

const id = () => new mongoose.Types.ObjectId();
const session = { csrfToken: 'x'.repeat(43) };
let server, actor, expired;
beforeAll(async () => {
  const app = express();
  app.set('view engine', 'pug');
  app.locals.formAssetUrl = require('../../utils/formAssets').createFormAssets().url;
  app.use(express.urlencoded({ extended: false }), express.json(), async (req, res, next) => {
    req.user = typeof actor === 'string' ? await User.findById(actor) : actor;
    req.isAuthenticated = () => !!req.user;
    req.session = session;
    req.sessionStore = { get: (_, callback) => callback(null, expired ? null : { passport: { user: req.user._id } }) };
    req.accountSurfacePolicy = await resolvePolicy(req.user, {
      findOne: ({ type }) => type === 'user' ? { permissions: req.user.permissions } : null,
    });
    next();
  });
  app.use('/work-hubs', router);
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
});
afterAll(async () => {
  await new Promise(resolve => server.close(resolve));
});
async function request(path, body, expected = 200) {
  const input = path.includes('/ask') ? {
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': session.csrfToken },
    body: JSON.stringify(body),
  } : { body: new URLSearchParams({ _csrf: session.csrfToken, ...body }) };
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/work-hubs' + path, {
    redirect: 'manual',
    ...(body && { method: 'POST', ...input }),
  });
  const html = await response.text();
  expect(response.status).toBe(expected);
  expect(response.headers.get('cache-control')).toContain('no-store');
  return html;
}

test('denies anonymous, unknown roles, non-member admins, non-admin managers and forged requests', async () => {
  actor = null;
  await request('/', null, 401);
  actor = { _id: id(), name: 'Example', type_user: 'other' };
  await request('/', null, 403);
  actor.type_user = 'admin';
  await request('/' + id(), null, 404);
  await request('/admin/create', { _csrf: '', name: 'Name' }, 403);
  await request('/admin/create', { name: 'Name', workHubIds: 'all' }, 400);
  for (const role of ['family', 'user']) {
    actor.type_user = role;
    await request('/admin/create', { name: 'Name' }, 403);
    await request('/admin', null, 403);
    await expect(resolveLink(actor, '', id())).rejects.toMatchObject({ status: 404 });
  }
});

test('task tab requires membership and account access and counts only the viewer’s incomplete tasks', async () => {
  const hub = new Hub({ name: 'Studio' });
  const path = '/' + hub.id;
  actor = { _id: id(), name: 'Member', type_user: 'user', workHubIds: [hub._id] };
  const count = jest.spyOn(Task, 'countDocuments');
  try {
    jest.spyOn(Hub, 'findById').mockReturnValue({ select: () => ({ lean: async () => hub }) });
    jest.spyOn(Hub, 'find').mockReturnValue({ select: () => ({ sort: () => ({ lean: async () => [hub] }) }) });
    jest.spyOn(Suggestion, 'aggregate').mockReturnValue({ option: () => ({ count: async () => [] }) });
    expect(await request(path + '?tab=settings')).not.toContain('?tab=tasks');
    await request(path + '?tab=tasks', null, 400);
    actor.permissions = ['scheduletask'];
    await request('/' + id() + '?tab=tasks', null, 404);
    expect(count).not.toHaveBeenCalled();

    const maxTimeMS = jest.fn().mockResolvedValueOnce(45).mockResolvedValueOnce(0).mockRejectedValueOnce(new Error('timeout'));
    count.mockReturnValue({ maxTimeMS });
    const settings = await request(path + '?tab=settings');
    expect(settings).toMatch(/id="hub-task-count"[^>]*>45</);
    expect(settings).not.toContain('mypage_tasks.js');
    expect(count).toHaveBeenCalledWith(expect.objectContaining({
      userId: actor.name, done: false, type: { $in: ['todo', 'tobuy'] }, $or: expect.any(Array),
    }));
    expect(maxTimeMS).toHaveBeenCalledWith(2000);
    const tasks = await request(path + '?tab=tasks');
    expect(tasks).toMatch(/id="hub-task-count"[^>]*>0</);
    expect(tasks).toContain('id="mypage-tasks"');
    expect(tasks).toContain('mypage_tasks.js');
    expect(await request(path + '?tab=settings')).not.toContain('hub-task-count');
    expect(require('../../utils/logger').warning).toHaveBeenCalledWith('Work hub personal task count unavailable', expect.any(Object));
  } finally {
    jest.restoreAllMocks();
  }
});

test('asking and saving enforce the hub policy, request shape, CSRF and rate limit before generation', async () => {
  const hub = new Hub({ name: 'Studio' });
  const path = '/' + hub.id + '/ask';
  const input = { question: 'What should I do?' };
  try {
    jest.spyOn(Hub, 'findById').mockReturnValue({ select: () => ({ lean: async () => hub }) });
    for (const url of [path, path + '/save']) {
      actor = null;
      await request(url, input, 401);
      actor = { _id: id(), name: 'Member', type_user: 'other', workHubIds: [hub._id] };
      await request(url, input, 403);
      actor.type_user = 'family';
      await request(url, { ...input, _csrf: '' }, 403);
      await request(url, { ...input, userId: id() }, 400);
      actor.type_user = 'admin';
      actor.workHubIds = [];
      await request(url, input, 404);
    }
    actor = { _id: id(), name: 'Member', type_user: 'user', workHubIds: [hub._id] };
    for (const question of [undefined, ['nested'], '', '  ', 'x'.repeat(4001)]) await request(path, { question }, 400);
    await request(path, { ...input, model: 'override' }, 400);
    await request(path, input, 429);
    expect(createInference).not.toHaveBeenCalled();
  } finally {
    jest.restoreAllMocks();
  }
});

test('withholds private answers on lost membership or session, and logs only safe failure diagnostics', async () => {
  const hub = new Hub({ name: 'Studio' });
  actor = { _id: id(), name: 'Member', type_user: 'family', workHubIds: [hub._id] };
  const path = '/' + hub.id + '/ask';
  const input = { question: 'Private question' };
  try {
    jest.spyOn(Hub, 'findById').mockReturnValue({ select: () => ({ lean: async () => hub }) });
    jest.spyOn(Knowledge, 'find').mockReturnValue({ limit: () => ({ maxTimeMS: () => ({ lean: async () => [{ _id: id(), version: 1 }] }) }) });
    jest.spyOn(Knowledge, 'findOne').mockReturnValue({ maxTimeMS: () => ({ lean: async () => ({ title: 'Private title', text: 'Private entry' }) }) });
    const lookup = jest.spyOn(User, 'findOne').mockReturnValue({ select: () => ({ maxTimeMS: () => ({ lean: async () => null }) }) });
    const chat = jest.fn(async (system, prompt, opts) => opts.format ? '{"evidence":"Private facts"}' : 'Private answer');
    createInference.mockReturnValue({ chat });
    const started = Promise.withResolvers();
    const release = Promise.withResolvers();
    chat.mockImplementationOnce(() => {
      started.resolve();
      return release.promise;
    });
    const first = request(path, input);
    await started.promise;
    try {
      await request(path, input, 429);
      expect(chat).toHaveBeenCalledTimes(1);
    } finally {
      release.resolve('{"evidence":"Private facts"}');
    }
    const denied = await first;
    expect(denied).toContain('"stage":"error"');
    expect(denied).not.toContain('Private');
    expect(lookup).toHaveBeenCalledWith({ _id: actor._id, workHubIds: hub._id });
    expired = true;
    const timedOut = await request(path, input);
    expect(timedOut).toContain('Session expired');
    expect(timedOut).not.toContain('Private');
    expired = false;
    chat.mockRejectedValueOnce(new Error('Private payload'));
    const failure = await request(path, input);
    expect(failure).not.toContain('Private');
    const logs = require('../../utils/logger').error.mock.calls;
    expect(logs).toHaveLength(1);
    expect(JSON.stringify(logs)).not.toContain('Private');
  } finally {
    expired = false;
    jest.restoreAllMocks();
  }
});

test('model changes require manager membership, CSRF and a catalog match', async () => {
  const hub = new Hub({ name: 'Test' });
  const path = '/' + hub.id + '/model';
  const body = { llmModel: 'openai/gpt-test' };
  actor = { _id: id(), name: 'Manager', type_user: 'admin', workHubIds: [] };
  try {
    jest.spyOn(Hub, 'findById').mockReturnValue({ select: () => ({ lean: async () => hub }) });
    const update = jest.spyOn(Hub, 'updateOne').mockResolvedValue({ matchedCount: 1 });
    await request(path, body, 404);
    actor.workHubIds = [hub._id];
    actor.type_user = 'family';
    await request(path, body, 403);
    actor.type_user = 'admin';
    await request(path, { ...body, _csrf: '' }, 403);
    for (const llmModel of ['venice/remote', 'openai/nonexistent', 'x'.repeat(208)]) {
      await request(path, { llmModel }, 400);
    }
    expect(update).not.toHaveBeenCalled();
    await request(path, body, 303);
    expect(update).toHaveBeenCalledWith({ _id: hub._id }, { $set: body });
    await request(path, { llmModel: '' }, 303);
  } finally {
    jest.restoreAllMocks();
  }
});

const uri = process.env.WORK_HUB_TEST_MONGO_URI;
(uri ? test : test.skip)('scoped history, settings, daily processing and approval lifecycle on disposable Mongo', async () => {
  const dbName = 'work_hub_test_' + randomUUID().replaceAll('-', '');
  await mongoose.connect(uri, { dbName });
  try {
    await Promise.all([Hub, Conversation, Report, Suggestion].map(model => model.init()));
    const admin = await User.create({ name: 'Example', type_user: 'admin', email: 'test@example.invalid', hash_password: 'unused' });
    actor = String(admin._id);
    await request('/admin/create', { name: 'Studio' }, 303);
    const hub = await Hub.findOne({ name: 'Studio' });
    const other = await Hub.create({ name: 'Other' });
    const path = '/' + hub.id;
    const assign = (hub, role) => request('/admin/assign', { account: actor, hub: hub.id, role }, 303);
    await request('/admin');
    await request(path, null, 404);
    await assign(hub, 'primary');
    await assign(other, 'primary');
    await request(path + '/model', { llmModel: 'qwen4-35b-a3b-radiance' }, 303);
    await request('/' + other.id + '/model', { llmModel: 'openai/gpt-test' }, 303);
    expect((await Hub.findById(other.id)).llmModel).toBe('openai/gpt-test');
    expect((await Hub.findById(hub.id)).llmModel).toBe('qwen4-35b-a3b-radiance');
    expect(await request(path + '?tab=settings')).toMatch(/value="qwen4-35b-a3b-radiance" selected/);
    await request(path + '/preferences', { primary: other.id, redirect: 'on' }, 303);
    const user = await User.findById(actor);
    expect(user.workHubIds).toHaveLength(2);
    expect(String(await resolveLink(user))).toBe(other.id);
    await request(path + '/preferences', { primary: id() }, 404);
    await request(path + '/links', { label: 'Bad', url: 'javascript:alert(1)' }, 400);
    await request(path + '/links', { label: 'Help', url: 'https://example.org' }, 303);
    await request(path + '/workflows', { name: 'Fourth', systemPrompt: 'Test', summaryPrompt: 'Summary', enabled: 'on' }, 303);
    expect(await request(path + '?tab=settings')).toContain('Fourth');
    const data = { title: 'Letter', sender: 'Me', text: '<script>bad()</script>' };
    await request(path + '/messages', data, 303);
    const parent = await Message.findOne();
    await request('/' + other.id + '/messages', { ...data, parentId: parent.id }, 404);
    await request(path + '/messages', { ...data, parentId: parent.id, text: 'Reply text' }, 303);
    const chats = await Chat.create(['Public prompt', 'Pending response', 'Tool secret', 'Public reply'].map((text, i) => ({
      category: 'test', user_id: i ? 'bot' : 'Participant', contentType: i === 2 ? 'tool' : 'text', content: { text },
    })));
    const source = { workHubId: hub._id, title: 'Private title', category: 'test', messages: chats.map(m => m.id) };
    await Conversation.create(source);
    await expect(Conversation.create({ ...source, workHubId: other._id })).rejects.toMatchObject({ code: 11000 });
    const createdBy = { id: actor };
    const session = await Session.create({ createdBy, workHubId: hub._id, title: 'Private title', workspaceId: 'w', targetId: 't' });
    const turn = { sessionId: session.id, workspaceId: 'w', targetId: 't', kind: 'question', completedAt: new Date(), sequence: 1, prompt: 'Request text', finalResponse: 'Result text', createdBy };
    await Turn.create(turn);
    await Turn.create({ ...turn, sequence: 2, createdBy: { id: 'foreign' }, prompt: 'Foreign turn' });
    const html = await request(path);
    for (const text of ['Public prompt', 'Public reply', 'Request text', 'Result text', 'Reply text', '&lt;script&gt;']) expect(html).toContain(text);
    expect(html).not.toMatch(/Tool secret|Foreign turn|Private title|Pending response|<script>bad/);
    expect(await request(path + '?thread=custom:' + parent.id)).not.toContain('Request text');
    const ai = { threshold: 0.7, embed: async () => ({ embeddingModel: 'test', embedding: [1] }),
      chat: async (system, prompt, options) => {
        if (options?.format?.properties.topics) return JSON.stringify({ topics: ['Letters', 'Chat', 'Requests'] });
        if (options?.format) {
          const target = options.format.properties.target.enum.includes(1) ? 1 : 0;
          return JSON.stringify({ target, title: 'Suggestion', text: '**Draft**' });
        }
        return '## Daily report\n\n![tracker](https://example.org/pixel) [bad](javascript:alert(1))';
      } };
    const configuredHub = await Hub.findById(hub._id);
    const today = midnight(new Date());
    await processDay(configuredHub, today, ai);
    await processDay(configuredHub, today, ai);
    expect(await Suggestion.countDocuments()).toBe(3);
    expect(await Report.countDocuments()).toBe(4);
    const summaries = await request(path + '?tab=summaries');
    expect(summaries).toContain('<h2>Daily report</h2>');
    expect(summaries).not.toMatch(/<img[^>]*pixel|href="javascript:/);
    const queue = await request(path + '?tab=review');
    expect(queue).toContain('<strong>Draft</strong>');
    expect(queue).toContain('Letters');
    const [first, second, third] = await Suggestion.find();
    const accept = { id: first.id, decision: 'accept', title: 'Edited', text: '**Approved**', expected: '0' };
    await request('/' + other.id + '/review', accept, 404);
    await request(path + '/review', accept, 303);
    const entry = await Knowledge.findOne();
    await Suggestion.updateOne({ _id: second._id }, { $set: { knowledgeId: entry._id, baseVersion: 1 } });
    await request(path + '/review', { ...accept, id: second.id }, 409);
    await request(path + '/review', { ...accept, id: second.id, expected: '1', text: '**Revised** <script>bad()</script>' }, 303);
    await request(path + '/review', { id: third.id, decision: 'reject' }, 303);
    const knowledge = await request(path + '?tab=knowledge');
    expect(knowledge).toContain('<strong>Revised</strong>');
    expect(knowledge).not.toContain('<script>bad()');
    expect(await request(path + '?tab=knowledge&entry=' + entry.id)).toContain('<strong>Approved</strong>');

    const pending = await Suggestion.create({ hubId: hub._id, reportId: (await Report.findOne())._id,
      knowledgeId: entry._id, baseVersion: 2, title: 'Legacy proposal', text: 'Change' });
    const legacy = await request(path + '?tab=review');
    expect(legacy).toContain('Legacy proposal');
    expect(legacy).toContain('Current version 2');
    expect(legacy).toContain('<h2>Daily report</h2>');
    const archive = path + '/knowledge/archive';
    await request(archive, { id: entry.id, _csrf: '' }, 403);
    await request(archive, { id: 'invalid' }, 400);
    await request('/' + other.id + '/knowledge/archive', { id: entry.id }, 404);
    await request(archive, { id: entry.id }, 303);
    await request(archive, { id: entry.id }, 404);
    await request(path + '/review', { ...accept, id: pending.id, expected: '2' }, 404);
    await request(path + '/review', { id: pending.id, decision: 'reject' }, 404);
    expect(await request(path + '?tab=review')).toContain('No suggestions awaiting review');
    expect(await request(path + '?tab=knowledge&entry=' + entry.id)).toContain('Archived');
    const active = await Knowledge.create({ hubId: hub._id, title: 'Active item', text: 'Active text', version: 1,
      lastSuggestionId: id(), updatedAt: new Date(0) });
    const listing = await request(path + '?tab=knowledge');
    expect(listing).toContain('Archived entries');
    expect(listing).toContain('Active item');
    expect(listing.indexOf('Active item')).toBeLessThan(listing.indexOf('Archived entries'));
    expect(listing.indexOf('Archived entries')).toBeLessThan(listing.indexOf('<strong>Revised</strong>'));
    const next = new Date(+today + 86400000);
    await Message.create({ workHubId: hub._id, threadId: id(), createdBy: admin._id, sender: 'Me',
      title: 'Next day', text: 'More work', createdAt: next });
    const chat = jest.fn(ai.chat);
    await processDay(configuredHub, next, { ...ai, chat });
    expect(await Suggestion.countDocuments({ knowledgeId: active._id, status: 'pending', baseVersion: 1 })).toBe(3);
    const proposals = chat.mock.calls.filter(([, , options]) => options?.format?.properties.target);
    expect(proposals).toHaveLength(3);
    for (const [, prompt] of proposals) {
      expect(prompt).toContain('Active text');
      expect(prompt).not.toContain('Revised');
    }
    await assign(other, 'none');
    expect((await User.findById(actor)).primaryWorkHubId).toBeUndefined();
    await request('/' + other.id, null, 404);
  } finally {
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
}, 30000);

(uri ? test : test.skip)('questions only use active knowledge, and an explicit save creates a single thread for the nightly report', async () => {
  const dbName = 'work_hub_ask_test_' + randomUUID().replaceAll('-', '');
  await mongoose.connect(uri, { dbName });
  try {
    const hub = await Hub.create({ name: 'Studio', llmModel: 'qwen4-35b-a3b-radiance' });
    const other = await Hub.create({ name: 'Other' });
    const member = await User.create({ name: 'Sam', type_user: 'user', email: 'test@example.invalid', hash_password: 'unused',
      workHubIds: [hub._id, other._id] });
    actor = String(member._id);
    const path = '/' + hub.id;
    expect(await request(path + '?tab=ask')).toContain('no active knowledge entries');
    const add = (hubId, text, archivedAt) => Knowledge.create({
      hubId, version: 1, title: text, text, lastSuggestionId: id(), archivedAt,
    });
    await add(other._id, 'Foreign');
    await add(hub._id, 'Archived', new Date());
    await add(hub._id, 'Unrelated');
    const relevant = await add(hub._id, 'Precedent');
    const page = await request(path + '?tab=ask');
    expect(page).toContain('work_hub_ask.js');
    expect(page).toContain('Save to hub');
    const question = 'What should we do now?';
    const answer = 'Review the order. <script>bad()</script>';
    const chat = jest.fn(async (system, prompt, options) => {
      if (options.format) return JSON.stringify({ evidence: prompt.includes('Precedent') ? 'Check details' : '' });
      return answer;
    });
    createInference.mockReturnValue({ chat });
    const events = (await request(path + '/ask', { question })).trim().split('\n').map(line => JSON.parse(line));
    expect(events.map(e => e.stage)).toEqual(['extract', 'extract', 'answer', 'done']);
    const { pair, sources } = events.at(-1);
    expect(pair).toMatchObject({ question, answer });
    expect(sources).toEqual([{ id: relevant.id, title: 'Precedent', version: 1 }]);
    expect(JSON.stringify(chat.mock.calls)).not.toMatch(/Archived|Foreign/);
    for (const [, , options] of chat.mock.calls) expect(options.selection).toBe(hub.llmModel);
    await request(path + '/ask/save', { ...pair, answer: 'Changed' }, 400);
    await request('/' + other.id + '/ask/save', pair, 400);
    expect(await Message.countDocuments()).toBe(0);
    for (let i = 0; i < 2; i++) {
      expect(JSON.parse(await request(path + '/ask/save', pair))).toEqual({ threadId: pair.threadId });
    }
    expect(await Message.countDocuments()).toBe(2);
    const messages = await Message.find({ workHubId: hub._id, createdBy: member._id, threadId: pair.threadId }).sort({ _id: 1 });
    expect(messages[0]).toMatchObject({ sender: 'Sam', text: question });
    expect(messages[1]).toMatchObject({ sender: 'Work hub assistant', text: answer, parentId: messages[0]._id });
    const history = await request(path + '?thread=custom:' + pair.threadId);
    expect(history).toContain(question);
    expect(history).toContain('Review the order. &lt;script&gt;');
    const nightly = jest.fn(async (system, prompt, options) => {
      if (options?.format?.properties.topics) return JSON.stringify({ topics: ['Orders', 'Checks', 'Reviews'] });
      if (options?.format) return JSON.stringify({ target: 0, title: 'Title', text: 'Draft' });
      return 'Report';
    });
    await processDay(hub, midnight(messages[0].createdAt), {
      chat: nightly, threshold: 0.7, embed: async () => ({ embedding: [1], embeddingModel: 'test' }),
    });
    for (const [, , options] of nightly.mock.calls) expect(options.selection).toBe(hub.llmModel);
    expect(nightly.mock.calls[0][1]).toContain(question);
    expect(nightly.mock.calls[0][1]).toContain(answer);
    expect(nightly.mock.calls[0][1].indexOf(question)).toBeLessThan(nightly.mock.calls[0][1].indexOf(answer));
  } finally {
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
}, 30000);
