const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { createRequireCapabilities, PRIVATE_NO_STORE } = require('../middleware/requireCapabilities');
const { createSessionCsrf } = require('../middleware/sessionCsrf');
const { resolveLocalRedirect } = require('../utils/localRedirect');
const logger = require('../utils/logger');
const User = require('../models/useraccount');
const Task = require('../models/scheduleTask/Task');
const { allows, SECTIONS } = require('../services/accountSurfacePolicy');
const { ongoingOrOverdueFilter } = require('../utils/scheduleTaskDates');
const { Hub, Knowledge, Message, Report, Suggestion } = require('../models/work_hub');
const { USE, MANAGE, roleCapabilityBundles, allowed, choices, isMember, objectId, HubError } = require('../services/workHubAccess');
const { streamInquiry } = require('../controllers/workHubInquiryController');
const { saveInquiry, QUESTION_LIMIT, ANSWER_LIMIT } = require('../services/workHubInquiry');
const { historyQuery } = require('../services/workHubHistory');
const { archive, review, reviewQueue } = require('../services/workHubReview');
const { renderTranscriptMarkdown } = require('../utils/codexTranscriptPresentation');

const { settings: inferenceSettings } = require('../services/workHubInference');
const { localOptions } = require('../services/aiGateway/localChatModels');
const { openAIOptions } = require('../services/workHubOpenAI');

const router = express.Router();
const csrf = createSessionCsrf();
const guard = capability => createRequireCapabilities({ capabilities: [capability], roleCapabilityBundles });
const root = '/work-hubs';
const size = 20;
const taskSection = SECTIONS.find(section => section.id === 'tasks');
const sharedTabs = { history: 'History', summaries: 'Daily summaries', knowledge: 'Knowledge', ask: 'Ask', review: 'Review' };
const invalid = () => new HubError(400, 'Check the submitted fields and try again.');
function fields(input, keys) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(k => !keys.includes(k) || typeof input[k] !== 'string')) throw invalid();
}
function value(input, max) {
  if (typeof input !== 'string' || !input.trim() || input.length > max) throw invalid();
  return input.trim();
}
function choice(input, values) {
  if (!values.includes(input)) throw invalid();
  return input;
}
function number(input) {
  if (typeof input !== 'string' || !/^(0|[1-9]\d{0,5})$/.test(input)) throw invalid();
  return Number(input);
}
function linkUrl(input) {
  const raw = value(input, 2048);
  const path = resolveLocalRedirect(raw, null);
  if (path && !path.startsWith('//')) return path;
  if (/^https?:\/\//i.test(raw) && URL.canParse(raw)) {
    const url = new URL(raw);
    if (!url.username && !url.password && url.href.length <= 2048) return url.href;
  }
  throw new HubError(400, 'Use an app path starting with / or a full HTTP or HTTPS address without credentials.');
}
function found(item) {
  if (!item) throw new HubError();
  return item;
}
function post(path, keys, handler) {
  router.post(path, (req, res) => {
    fields(req.body, ['_csrf', ...keys]);
    fields(req.query, []);
    return handler(req, res);
  });
}

router.use((req, res, next) => {
  res.set({ 'Cache-Control': PRIVATE_NO_STORE, 'Referrer-Policy': 'no-referrer' });
  res.locals.gtag = false;
  if (!req.isAuthenticated?.() || !req.user?._id) return res.sendStatus(401);
  next();
}, guard(USE), csrf.issueToken, (req, res, next) =>
  ['GET', 'HEAD'].includes(req.method) ? next() : csrf.requireToken(req, res, next));

router.get('/', async (req, res) => {
  const { hubs, primaryId } = await choices(req.user);
  if (hubs.length) return res.redirect(root + '/' + (primaryId || hubs[0]._id));
  if (await allowed(req.user, MANAGE)) return res.redirect(root + '/admin');
  throw new HubError();
});

router.use('/admin', guard(MANAGE));
router.get('/admin', async (req, res) => {
  fields(req.query, ['hub']);
  const manageId = req.query.hub && objectId(req.query.hub);
  const all = await Hub.find().select('name').sort({ name: 1 }).lean();
  const active = manageId ? found(all.find(h => h._id.equals(manageId))) : all[0];
  const accounts = active ? await User.find().select('name workHubIds primaryWorkHubId').sort({ name: 1 }).lean() : [];
  res.render('workHubAdmin', {
    pageTitle: 'Manage work hubs', all, active, hasHubs: !!req.user.workHubIds?.length,
    accounts: accounts.map(user => ({
      id: user._id, name: user.name,
      role: !isMember(user, active._id) ? 'none' : active._id.equals(user.primaryWorkHubId) ? 'primary' : 'member',
    })),
  });
});
post('/admin/create', ['name'], async (req, res) => {
  const hub = await Hub.create({ name: value(req.body.name, 80) });
  res.redirect(303, root + '/admin?hub=' + hub._id);
});
post('/admin/assign', ['hub', 'account', 'role'], async (req, res) => {
  const id = objectId(req.body.hub);
  const account = objectId(req.body.account);
  const role = choice(req.body.role, ['primary', 'member', 'none']);
  found(await Hub.exists({ _id: id }));
  // Membership, primary and redirect share one atomic document, even on standalone Mongo.
  const demoting = { $eq: ['$primaryWorkHubId', id] };
  const result = await User.updateOne({ _id: account }, [{ $set: {
    workHubIds: { [role === 'none' ? '$setDifference' : '$setUnion']: [{ $ifNull: ['$workHubIds', []] }, [id]] },
    primaryWorkHubId: role === 'primary' ? id : { $cond: [demoting, '$$REMOVE', '$primaryWorkHubId'] },
    redirectToWorkHub: role === 'primary' ? '$redirectToWorkHub' : { $cond: [demoting, '$$REMOVE', '$redirectToWorkHub'] },
  } }], { updatePipeline: true });
  found(result.matchedCount);
  res.redirect(303, root + '/admin?hub=' + id + '#user-' + account);
});

router.use('/:hubId', async (req, res, next) => {
  const id = objectId(req.params.hubId);
  if (!isMember(req.user, id)) throw new HubError();
  req.hub = found(await Hub.findById(id).select('name workflows links processedThrough llmModel').lean());
  req.hubPath = root + '/' + id;
  next();
});

router.get('/:hubId', async (req, res) => {
  fields(req.query, ['tab', 'page', 'thread', 'reply', 'entry', 'day']);
  const { hub, user, query } = req;
  const hubId = hub._id;
  const showTasks = req.accountSurfacePolicy && allows(req.accountSurfacePolicy, taskSection);
  const tabs = { ...sharedTabs, ...(showTasks && { tasks: taskSection.title }), settings: 'Settings' };
  const tab = choice(query.tab ?? 'history', Object.keys(tabs));
  const page = number(query.page ?? '0');
  const offset = page * size;
  const { hubs, primaryId } = await choices(user);
  const [pending] = await reviewQueue(hubId, { countOnly: true }).count('total');
  const data = {
    pageTitle: hub.name + ' · Work hub', tabs, tab, hub, hubs, primaryId, base: req.hubPath,
    canManage: await allowed(user, MANAGE), redirect: !!user.redirectToWorkHub,
    reviewCount: pending?.total || 0, page, query, markdown: text => renderTranscriptMarkdown(text, 'work_hub'),
  };
  if (showTasks) {
    try {
      data.taskCount = await Task.countDocuments({
        userId: user.name, done: false, type: { $in: ['todo', 'tobuy'] },
        ...ongoingOrOverdueFilter(new Date()),
      }).maxTimeMS(2000);
    } catch (error) {
      logger.warning('Work hub personal task count unavailable', { category: 'work_hub', metadata: { errorName: error.name } });
    }
  }
  let rows = [];
  const list = cursor => cursor.skip(offset).limit(size + 1).lean();
  if (tab === 'settings' && data.canManage) {
    const { baseURL, model } = inferenceSettings(process.env);
    data.defaultModel = model;
    [data.localModels, data.openAIModels] = await Promise.all([localOptions(baseURL), openAIOptions()]);
  }
  if (tab === 'history') {
    if (query.reply) {
      data.reply = found(await Message.findOne({ _id: objectId(query.reply), workHubId: hubId }).select('sender title').lean());
    }
    rows = await historyQuery(hubId, { thread: query.thread, reverse: true, offset, limit: size + 1 });
  }
  if (tab === 'summaries') {
    const filter = { hubId };
    if (query.day) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(query.day)) throw invalid();
      filter.day = query.day;
    }
    rows = await list(Report.find(filter).sort({ day: -1, workflowId: 1 }));
  }
  if (tab === 'knowledge') {
    if (query.entry) {
      data.entry = found(await Knowledge.findOne({ _id: objectId(query.entry), hubId }).select('title version archivedAt').lean());
      rows = await list(Suggestion.find({ hubId, knowledgeId: data.entry._id, status: 'accepted' }).sort({ version: -1 }));
    } else {
      rows = await list(Knowledge.find({ hubId }).select('-embedding').sort({ archivedAt: 1, updatedAt: -1, _id: -1 }));
    }
  }
  if (tab === 'ask') {
    data.questionLimit = QUESTION_LIMIT;
    data.hasKnowledge = !!await Knowledge.exists({ hubId, archivedAt: null });
  }
  if (tab === 'review') {
    rows = await reviewQueue(hubId).skip(offset).limit(size + 1);
    const legacyIds = rows.filter(row => !row.topic).map(row => row.reportId);
    const reports = legacyIds.length ? await Report.find({ hubId, _id: { $in: legacyIds } }).lean() : [];
    for (const row of rows) row.report = reports.find(r => r._id.equals(row.reportId));
  }
  const pageUrl = n => '?' + new URLSearchParams({ ...query, page: String(n) });
  res.render('workHub', { ...data, rows: rows.slice(0, size), previous: page && pageUrl(page - 1), nextPage: rows.length > size && pageUrl(page + 1) });
});

router.post('/:hubId/model', guard(MANAGE), rateLimit({ windowMs: 60000, limit: 30 }));
post('/:hubId/model', ['llmModel'], async (req, res) => {
  const { llmModel } = req.body;
  if (typeof llmModel !== 'string' || llmModel.length > 207) throw invalid();
  if (llmModel) {
    const choices = llmModel.startsWith('openai/') ? await openAIOptions()
      : await localOptions(inferenceSettings(process.env).baseURL);
    if (!choices.includes(llmModel)) throw new HubError(400, 'Choose an available chat model.');
  }
  found((await Hub.updateOne({ _id: req.hub._id }, { $set: { llmModel } })).matchedCount);
  res.redirect(303, req.hubPath + '?tab=settings#model');
});

post('/:hubId/preferences', ['primary', 'redirect'], async (req, res) => {
  const primary = req.body.primary ? objectId(req.body.primary) : null;
  const redirect = choice(req.body.redirect ?? '', ['', 'on']) === 'on';
  const filter = { _id: req.user._id, workHubIds: { $all: [req.hub._id, primary].filter(Boolean) } };
  const result = await User.updateOne(filter, { $set: { primaryWorkHubId: primary, redirectToWorkHub: !!primary && redirect } });
  found(result.matchedCount);
  res.redirect(303, req.hubPath + '?tab=settings');
});
post('/:hubId/messages', ['sender', 'title', 'text', 'parentId'], async (req, res) => {
  const workHubId = req.hub._id;
  const parent = req.body.parentId && found(await Message.findOne({ _id: objectId(req.body.parentId), workHubId }).select('threadId').lean());
  const message = new Message({
    workHubId, createdBy: req.user._id, sender: value(req.body.sender, 120),
    title: value(req.body.title, 180), text: value(req.body.text, 50000), parentId: parent?._id,
  });
  message.threadId = parent?.threadId || message._id;
  await message.save();
  res.redirect(303, req.hubPath + (parent ? '?thread=custom:' + message.threadId : ''));
});
router.post('/:hubId/ask', rateLimit({
  windowMs: 60000, limit: 6, keyGenerator: req => String(req.user._id),
  standardHeaders: 'draft-8', legacyHeaders: false,
  message: { error: 'Too many questions. Please wait a minute and try again.' },
}));
post('/:hubId/ask', ['question'], (req, res) => streamInquiry(req, res, value(req.body.question, QUESTION_LIMIT)));
post('/:hubId/ask/save', ['threadId', 'replyId', 'question', 'answer', 'signature'], async (req, res) => {
  const threadId = await saveInquiry(req.hub._id, req.user, {
    threadId: req.body.threadId, replyId: req.body.replyId, signature: req.body.signature,
    question: value(req.body.question, QUESTION_LIMIT), answer: value(req.body.answer, ANSWER_LIMIT),
  });
  res.json({ threadId });
});
post('/:hubId/links', ['label', 'url'], async (req, res) => {
  const link = { label: value(req.body.label, 60), url: linkUrl(req.body.url) };
  const result = await Hub.updateOne({ _id: req.hub._id, 'links.49': { $exists: false } }, { $push: { links: link } });
  if (!result.matchedCount) throw new HubError(400, 'Remove a shortcut before adding another.');
  res.redirect(303, req.hubPath + '?tab=settings#links');
});
post('/:hubId/remove-link', ['id'], async (req, res) => {
  const id = objectId(req.body.id);
  found((await Hub.updateOne({ _id: req.hub._id, 'links._id': id }, { $pull: { links: { _id: id } } })).matchedCount);
  res.redirect(303, req.hubPath + '?tab=settings#links');
});
post('/:hubId/workflows', ['id', 'name', 'systemPrompt', 'summaryPrompt', 'enabled'], async (req, res) => {
  const input = req.body;
  const workflow = {
    name: value(input.name, 80), systemPrompt: value(input.systemPrompt, 4000), summaryPrompt: value(input.summaryPrompt, 4000),
    enabled: choice(input.enabled ?? '', ['', 'on']) === 'on',
  };
  if (input.id) {
    const id = objectId(input.id);
    found((await Hub.updateOne({ _id: req.hub._id, 'workflows._id': id }, { $set: { 'workflows.$': { _id: id, ...workflow } } })).matchedCount);
  } else {
    const result = await Hub.updateOne({ _id: req.hub._id, 'workflows.499': { $exists: false } }, { $push: { workflows: workflow } });
    if (!result.matchedCount) throw new HubError(400, 'This hub has reached its summary type limit.');
  }
  res.redirect(303, req.hubPath + '?tab=settings#workflows');
});
post('/:hubId/knowledge/archive', ['id'], async (req, res) => {
  await archive(req.hub._id, objectId(req.body.id));
  res.redirect(303, req.hubPath + '?tab=knowledge');
});
post('/:hubId/review', ['id', 'decision', 'title', 'text', 'expected'], async (req, res) => {
  const decision = choice(req.body.decision, ['accept', 'reject', 'resume']);
  await review({
    decision, suggestionId: objectId(req.body.id), hubId: req.hub._id, reviewerId: req.user._id,
    ...(decision === 'accept' && { expected: number(req.body.expected), title: value(req.body.title, 180), text: value(req.body.text, 24000) }),
  });
  res.redirect(303, req.hubPath + '?tab=review');
});

router.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.code === 11000 && req.path === '/admin/create') error = new HubError(409, 'Choose a different hub name.');
  if (!(error instanceof HubError)) {
    logger.error('Work hub operation failed', { category: 'work_hub', metadata: { operation: req.route?.path, errorName: error.name } });
    error = new HubError(503, 'Work hub temporarily unavailable. Please try again.');
  }
  if (req.route?.path === '/:hubId/ask' || req.route?.path === '/:hubId/ask/save') {
    return res.status(error.status).type('json').json({ error: error.message });
  }
  res.status(error.status).render('accessDenied', { title: 'Work hub', message: error.message, user: req.user });
});

module.exports = router;
