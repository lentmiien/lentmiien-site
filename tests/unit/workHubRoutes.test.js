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
const router = require('../../routes/workHubs');
jest.mock('../../utils/logger', () => ({ warning: jest.fn(), error: jest.fn() }));

const id = () => new mongoose.Types.ObjectId();
const session = { csrfToken: 'x'.repeat(43) };
let server, actor;
beforeAll(async () => {
  const app = express();
  app.set('view engine', 'pug');
  app.locals.formAssetUrl = require('../../utils/formAssets').createFormAssets().url;
  app.use(express.urlencoded({ extended: false }), async (req, res, next) => {
    req.user = typeof actor === 'string' ? await User.findById(actor) : actor;
    req.isAuthenticated = () => !!req.user;
    req.session = session;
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
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/work-hubs' + path, {
    redirect: 'manual',
    ...(body && { method: 'POST', body: new URLSearchParams({ _csrf: session.csrfToken, ...body }) }),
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
