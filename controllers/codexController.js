const codexToolService = require('../services/codexToolService');
const codexQueueWorker = require('../services/codexQueueWorker');
const codexSessionHistoryService = require('../services/codexSessionHistoryService');
const workHubAccess = require('../services/workHubAccess');
const {
  latestCodexRemainingUsage,
  presentCodexEvents,
  sanitizeRawEvent,
} = require('../utils/codexEventPresentation');
const logger = require('../utils/logger');
const { presentCodexTranscripts } = require('../utils/codexTranscriptPresentation');
const { serializeForInlineScript } = require('../utils/safeJson');

function stringifyForScript(data) {
  return JSON.stringify(data || {}).replace(/</g, '\\u003c');
}

function wantsJson(req) {
  return String(req.headers.accept || '').includes('application/json') ||
    String(req.get('content-type') || '').includes('application/json') ||
    String(req.originalUrl || '').includes('/api/');
}

function renderPageError(req, res, error, fallbackMessage, options = {}) {
  const status = error?.statusCode || 500;
  const message = options.sanitizeError === true && status >= 500
    ? fallbackMessage
    : (error?.message || fallbackMessage);
  const metadata = {
    path: req.originalUrl,
    status,
  };
  if (options.includeErrorDetail === false) {
    metadata.errorName = error?.name || 'Error';
  } else {
    metadata.error = message;
  }
  if (options.includeUser !== false) {
    metadata.user = req.user?.name || null;
  }
  logger.warning('Codex page request failed', {
    category: 'codex_tool',
    metadata,
  });
  return res.status(status).render('error_page', { error: message });
}

function renderJsonError(req, res, error, fallbackMessage, options = {}) {
  const status = error?.statusCode || 500;
  const message = options.sanitizeError === true && status >= 500
    ? fallbackMessage
    : (error?.message || fallbackMessage);
  const metadata = {
    path: req.originalUrl,
    status,
  };
  if (options.includeErrorDetail === false) {
    metadata.errorName = error?.name || 'Error';
  } else {
    metadata.error = message;
  }
  if (options.includeUser !== false) {
    metadata.user = req.user?.name || null;
  }
  logger.warning('Codex API request failed', {
    category: 'codex_tool',
    metadata,
  });
  return res.status(status).json({ ok: false, error: message });
}

function renderError(req, res, error, fallbackMessage) {
  if (wantsJson(req)) {
    return renderJsonError(req, res, error, fallbackMessage);
  }
  return renderPageError(req, res, error, fallbackMessage);
}

function addCsrfToken(state, res) {
  return {
    ...state,
    csrfToken: String(res.locals?.csrfToken || ''),
  };
}

const privateErrorOptions = { includeErrorDetail: false, includeUser: false, sanitizeError: true };

exports.renderHome = async (req, res) => {
  try {
    const [state, promptTemplates, { hubs, primaryId }] = await Promise.all([
      codexToolService.getDashboardState({ user: req.user }),
      codexToolService.listPromptTemplates(req.user),
      workHubAccess.choices(req.user),
    ]);
    if (hubs.length) state.workHub = { hubs, selectedId: primaryId };
    state.promptTemplates = promptTemplates;
    const pageState = addCsrfToken(state, res);
    return res.render('codex/index', {
      pageTitle: 'Codex Workspace Assistant',
      codexState: pageState,
      codexStateJson: serializeForInlineScript(pageState),
    });
  } catch (error) {
    return renderPageError(req, res, error, 'Unable to load Codex workspace assistant.', privateErrorOptions);
  }
};

exports.renderSession = async (req, res) => {
  try {
    const state = await codexToolService.getSessionDetail(req.params.sessionId, { user: req.user });
    state.promptTemplates = await codexToolService.listPromptTemplates(req.user, {
      workspaceId: state.session.workspaceId,
    });
    const pageState = addCsrfToken(presentCodexTranscripts(state), res);
    return res.render('codex/session', {
      pageTitle: state.session ? state.session.title : 'Codex session',
      codexState: pageState,
      codexStateJson: serializeForInlineScript(pageState),
    });
  } catch (error) {
    return renderPageError(req, res, error, 'Unable to load Codex session.', privateErrorOptions);
  }
};

exports.renderPromptTemplates = async (req, res) => {
  try {
    const [templates, workspaces, config] = await Promise.all([
      codexToolService.listPromptTemplates(req.user),
      codexToolService.listWorkspaces({ includeDisabled: true }),
      codexToolService.publicConfig({ user: req.user }),
    ]);
    const state = {
      templates,
      workspaces,
      config,
    };
    const pageState = addCsrfToken(state, res);
    return res.render('codex/templates', {
      pageTitle: 'Codex Prompt Library',
      codexState: pageState,
      codexStateJson: stringifyForScript(pageState),
    });
  } catch (error) {
    return renderPageError(req, res, error, 'Unable to load Codex prompt templates.');
  }
};

exports.renderTurn = async (req, res) => {
  try {
    const state = await codexToolService.getTurnDetail(req.params.turnId, { user: req.user });
    const pageState = addCsrfToken(presentCodexTranscripts(state), res);
    return res.render('codex/turn', {
      pageTitle: `Codex turn ${state.turn ? state.turn.sequence : ''}`,
      codexState: pageState,
      codexStateJson: serializeForInlineScript(pageState),
    });
  } catch (error) {
    return renderPageError(
      req,
      res,
      error,
      'Unable to load Codex turn.',
      { includeErrorDetail: false, includeUser: false, sanitizeError: true }
    );
  }
};

exports.renderWorkspaces = async (req, res) => {
  try {
    const [workspaces, targets, config] = await Promise.all([
      codexToolService.listWorkspaces({ includeDisabled: true }),
      codexToolService.listTargets(),
      codexToolService.publicConfig({ user: req.user }),
    ]);
    const state = {
      workspaces,
      targets,
      config,
    };
    const pageState = addCsrfToken(state, res);
    return res.render('codex/workspaces', {
      pageTitle: 'Codex Workspaces',
      codexState: pageState,
      codexStateJson: stringifyForScript(pageState),
    });
  } catch (error) {
    return renderPageError(req, res, error, 'Unable to load Codex workspaces.');
  }
};

exports.renderProfiles = async (req, res) => {
  try {
    const [profiles, config] = await Promise.all([
      codexToolService.listRequestProfiles({ includeDisabled: true }),
      codexToolService.publicConfig({ user: req.user }),
    ]);
    const state = {
      profiles,
      config,
    };
    const pageState = addCsrfToken(state, res);
    return res.render('codex/profiles', {
      pageTitle: 'Codex Profiles',
      codexState: pageState,
      codexStateJson: stringifyForScript(pageState),
    });
  } catch (error) {
    return renderPageError(req, res, error, 'Unable to load Codex profiles.');
  }
};

exports.createSession = async (req, res) => {
  try {
    const result = await codexToolService.createSession(req.body || {}, req.user, { interactive: true });
    return res.status(202).json({ ok: true, ...result });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to create Codex session.', privateErrorOptions);
  }
};

exports.setSessionWorkHub = async (req, res) => {
  try {
    const workHubId = await codexToolService.setSessionWorkHub(req.params.sessionId, req.body, req.user);
    return res.json({ ok: true, workHubId });
  } catch (error) {
    const status = error?.statusCode || 500;
    if (status >= 500) {
      logger.error('Unable to update Codex session work hub', {
        category: 'codex_tool', metadata: { errorName: error?.name || 'Error' },
      });
    }
    return res.status(status).json({ ok: false, error: status >= 500 ? 'Unable to update the work hub.' : error.message });
  }
};

exports.createFollowupTurn = async (req, res) => {
  try {
    const result = await codexToolService.createFollowupTurn(req.params.sessionId, req.body || {}, req.user);
    return res.status(202).json({ ok: true, ...result });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to create Codex follow-up.');
  }
};

exports.listSessionHistory = async (req, res) => {
  try {
    const result = await codexSessionHistoryService.listSessionHistory(req.query, req.user);
    return res.json({ ok: true, ...result });
  } catch (error) {
    const status = error?.statusCode || 500;
    if (status >= 500) {
      logger.error('Unable to query Codex session history', {
        category: 'codex_tool', metadata: { errorName: error?.name || 'Error' },
      });
    }
    return res.status(status).json({ ok: false, error: status >= 500 ? 'Unable to load session history.' : error.message });
  }
};

exports.listSessions = async (req, res) => {
  try {
    const sessions = await codexToolService.listSessions({
      user: req.user,
      limit: req.query.limit,
      workspaceId: req.query.workspaceId,
      includeArchived: req.query.includeArchived === '1',
    });
    return res.json({ ok: true, sessions });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to list Codex sessions.');
  }
};

exports.getSession = async (req, res) => {
  try {
    const state = await codexToolService.getSessionDetail(req.params.sessionId, { user: req.user });
    return res.json({ ok: true, ...presentCodexTranscripts(state) });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to load Codex session.', privateErrorOptions);
  }
};

exports.archiveSession = async (req, res) => {
  try {
    const session = await codexToolService.archiveSession(req.params.sessionId, req.user);
    return res.json({ ok: true, session });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to archive Codex session.');
  }
};

exports.getTurn = async (req, res) => {
  try {
    const state = await codexToolService.getTurnDetail(req.params.turnId, { user: req.user });
    return res.json({ ok: true, ...presentCodexTranscripts(state) });
  } catch (error) {
    return renderJsonError(
      req,
      res,
      error,
      'Unable to load Codex turn.',
      { includeErrorDetail: false, includeUser: false, sanitizeError: true }
    );
  }
};

exports.getTurnEvents = async (req, res) => {
  try {
    const page = await codexToolService.listTurnEventPage(req.params.turnId, {
      afterSeq: req.query.afterSeq,
      limit: req.query.limit,
      user: req.user,
    });
    const events = presentCodexEvents(page.events, {
      turnStartedAt: page.turnStartedAt,
      workspaceRoot: page.workspaceRoot,
    });
    return res.json({
      ok: true,
      events,
      remainingUsage: latestCodexRemainingUsage(page.events),
      progress: page.progress,
      counts: {
        activity: events.length,
        issues: events.filter((event) => event.isIssue).length,
        messages: events.filter((event) => event.category === 'message').length,
        actions: events.filter((event) => ['work', 'collaboration'].includes(event.category)).length,
        raw: page.total,
      },
      lastSeq: page.events.reduce((maximum, event) => Math.max(maximum, Number(event.seq) || 0), 0),
    });
  } catch (error) {
    return renderJsonError(
      req,
      res,
      error,
      'Unable to load Codex events.',
      { includeErrorDetail: false, includeUser: false, sanitizeError: true }
    );
  }
};

exports.getRawTurnEvents = async (req, res) => {
  try {
    const page = await codexToolService.listTurnEventPage(req.params.turnId, {
      beforeSeq: req.query.beforeSeq,
      limit: req.query.limit || 100,
      order: 'desc',
      user: req.user,
    });
    return res.json({
      ok: true,
      events: page.events.map((event) => sanitizeRawEvent(event, {
        workspaceRoot: page.workspaceRoot,
      })),
      page: {
        hasMore: page.hasMore,
        nextBeforeSeq: page.nextBeforeSeq,
        total: page.total,
      },
    });
  } catch (error) {
    return renderJsonError(
      req,
      res,
      error,
      'Unable to load raw Codex events.',
      { includeErrorDetail: false, includeUser: false, sanitizeError: true }
    );
  }
};

exports.addTurnMessage = async (req, res) => {
  try {
    const result = await codexToolService.queueAdditionalTurnMessage(
      req.params.turnId,
      req.body || {},
      req.user
    );
    return res.status(202).json({ ok: true, ...result });
  } catch (error) {
    return renderJsonError(
      req,
      res,
      error,
      'Unable to add the message to this Codex turn.',
      { includeErrorDetail: false, includeUser: false, sanitizeError: true }
    );
  }
};

exports.cancelTurn = async (req, res) => {
  try {
    const turn = await codexToolService.cancelTurn(req.params.turnId, req.user);
    return res.json({ ok: true, turn });
  } catch (error) {
    return renderJsonError(
      req,
      res,
      error,
      'Unable to cancel Codex turn.',
      { includeErrorDetail: false, includeUser: false, sanitizeError: true }
    );
  }
};

exports.retryTurn = async (req, res) => {
  try {
    const result = await codexToolService.retryTurn(req.params.turnId, req.user);
    return res.status(202).json({ ok: true, ...result });
  } catch (error) {
    return renderJsonError(
      req,
      res,
      error,
      'Unable to retry Codex turn.',
      { includeErrorDetail: false, includeUser: false, sanitizeError: true }
    );
  }
};

exports.getQueue = async (req, res) => {
  try {
    const state = await codexToolService.getQueueState({ user: req.user });
    return res.json({ ok: true, ...state });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to load Codex queue.');
  }
};

exports.getStats = async (req, res) => {
  try {
    const pricingByProvider = await codexToolService.getTokenPricingByProvider();
    const stats = await codexToolService.getDashboardStats({ pricingByProvider, user: req.user });
    return res.json({
      ok: true,
      pricing: pricingByProvider.openai,
      pricingByProvider,
      stats,
    });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to load Codex statistics.');
  }
};

exports.updatePricing = async (req, res) => {
  try {
    const pricing = await codexToolService.updateTokenPricing(req.body || {}, req.user);
    const pricingByProvider = await codexToolService.getTokenPricingByProvider();
    const stats = await codexToolService.getDashboardStats({ pricingByProvider, user: req.user });
    return res.json({ ok: true, pricing, pricingByProvider, stats });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to update Codex token prices.');
  }
};

exports.listRequestProfiles = async (req, res) => {
  try {
    const profiles = await codexToolService.listRequestProfiles({
      includeDisabled: req.query.includeDisabled === '1' && req.user?.type_user === 'admin',
    });
    return res.json({ ok: true, profiles });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to list Codex profiles.');
  }
};

exports.listPromptTemplates = async (req, res) => {
  try {
    const options = Object.prototype.hasOwnProperty.call(req.query || {}, 'workspaceId')
      ? { workspaceId: req.query.workspaceId }
      : {};
    const templates = await codexToolService.listPromptTemplates(req.user, options);
    return res.json({ ok: true, templates });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to list Codex prompt templates.');
  }
};

exports.createPromptTemplate = async (req, res) => {
  try {
    const template = await codexToolService.createPromptTemplate(req.body || {}, req.user);
    return res.status(201).json({ ok: true, template });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to create Codex prompt template.');
  }
};

exports.updatePromptTemplate = async (req, res) => {
  try {
    const template = await codexToolService.updatePromptTemplate(req.params.templateId, req.body || {}, req.user);
    return res.json({ ok: true, template });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to update Codex prompt template.');
  }
};

exports.deletePromptTemplate = async (req, res) => {
  try {
    const result = await codexToolService.deletePromptTemplate(req.params.templateId, req.user);
    return res.json({ ok: true, ...result });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to delete Codex prompt template.');
  }
};

exports.createRequestProfile = async (req, res) => {
  try {
    const profile = await codexToolService.createRequestProfile(req.body || {}, req.user);
    return res.status(201).json({ ok: true, profile });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to create Codex profile.');
  }
};

exports.updateRequestProfile = async (req, res) => {
  try {
    const profile = await codexToolService.updateRequestProfile(req.params.profileId, req.body || {}, req.user);
    return res.json({ ok: true, profile });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to update Codex profile.');
  }
};

exports.deleteRequestProfile = async (req, res) => {
  try {
    const result = await codexToolService.disableRequestProfile(req.params.profileId);
    return res.json({ ok: true, ...result });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to disable Codex profile.');
  }
};

exports.getHealth = async (req, res) => {
  try {
    const health = await codexToolService.getHealth(codexQueueWorker.getStatus(), { user: req.user });
    return res.json({ ok: true, health });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to load Codex health.');
  }
};

exports.listWorkspaces = async (req, res) => {
  try {
    const workspaces = await codexToolService.listWorkspaces({
      includeDisabled: req.query.includeDisabled === '1' && req.user?.type_user === 'admin',
    });
    return res.json({ ok: true, workspaces });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to list Codex workspaces.');
  }
};

exports.createWorkspace = async (req, res) => {
  try {
    const workspace = await codexToolService.createWorkspace(req.body || {});
    return res.status(201).json({ ok: true, workspace });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to create Codex workspace.');
  }
};

exports.updateWorkspace = async (req, res) => {
  try {
    const workspace = await codexToolService.updateWorkspace(req.params.workspaceId, req.body || {});
    return res.json({ ok: true, workspace });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to update Codex workspace.');
  }
};

exports.deleteWorkspace = async (req, res) => {
  try {
    const result = await codexToolService.deleteWorkspace(req.params.workspaceId);
    return res.json({ ok: true, ...result });
  } catch (error) {
    return renderJsonError(req, res, error, 'Unable to disable Codex workspace.');
  }
};

exports.handleError = renderError;
