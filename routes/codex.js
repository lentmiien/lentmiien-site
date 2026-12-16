const vllmImageLimits = require('../middleware/vllmImageLimits');
const express = require('express');
const rateLimit = require('express-rate-limit');

const controller = require('../controllers/codexController');
const { PRIVATE_NO_STORE, createSessionCsrf } = require('../middleware/sessionCsrf');

const { createRequireCapabilities } = require('../middleware/requireCapabilities');
const { CODEX_CAPABILITIES, CODEX_ROLE_CAPABILITY_BUNDLES } = require('../utils/codexAuthorizationPolicy');
const Role = require('../models/role');

const router = express.Router();
const csrf = createSessionCsrf();
const additionalMessageLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) => res
    .status(429)
    .set('Cache-Control', PRIVATE_NO_STORE)
    .json({ ok: false, error: 'Additional Codex messages can be submitted up to 30 times per minute.' }),
});

function requireAdmin(req, res, next) {
  if (req.user && req.user.type_user === 'admin') {
    return next();
  }
  if (String(req.headers.accept || '').includes('application/json') || String(req.originalUrl || '').includes('/api/')) {
    return res.status(403).json({ ok: false, error: 'Admin access is required.' });
  }
  return res.status(403).render('accessDenied', {
    title: 'Access Denied',
    message: 'Admin access is required.',
    user: req.user,
  });
}

router.use((_req, res, next) => {
  res.set('Cache-Control', PRIVATE_NO_STORE);
  next();
});
router.use(csrf.issueToken);

router.get('/', vllmImageLimits, controller.renderHome);
router.get('/sessions/:sessionId', vllmImageLimits, controller.renderSession);
router.get('/turns/:turnId', vllmImageLimits, controller.renderTurn);
router.get('/templates', controller.renderPromptTemplates);
router.get('/workspaces', requireAdmin, controller.renderWorkspaces);
router.get('/profiles', requireAdmin, controller.renderProfiles);

router.get('/api/workspaces', controller.listWorkspaces);
router.post('/api/workspaces', csrf.requireToken, requireAdmin, controller.createWorkspace);
router.patch('/api/workspaces/:workspaceId', csrf.requireToken, requireAdmin, controller.updateWorkspace);
router.delete('/api/workspaces/:workspaceId', csrf.requireToken, requireAdmin, controller.deleteWorkspace);

router.get('/api/profiles', controller.listRequestProfiles);
router.post('/api/profiles', csrf.requireToken, requireAdmin, controller.createRequestProfile);
router.patch('/api/profiles/:profileId', csrf.requireToken, requireAdmin, controller.updateRequestProfile);
router.delete('/api/profiles/:profileId', csrf.requireToken, requireAdmin, controller.deleteRequestProfile);

router.get('/api/templates', controller.listPromptTemplates);
router.post('/api/templates', csrf.requireToken, controller.createPromptTemplate);
router.patch('/api/templates/:templateId', csrf.requireToken, controller.updatePromptTemplate);
router.delete('/api/templates/:templateId', csrf.requireToken, controller.deletePromptTemplate);

router.get('/api/session-history', createRequireCapabilities({
  capabilities: [CODEX_CAPABILITIES.sessionRead],
  roleModel: Role,
  roleCapabilityBundles: CODEX_ROLE_CAPABILITY_BUNDLES,
}), controller.listSessionHistory);

router.get('/api/sessions', controller.listSessions);
router.post('/api/sessions', csrf.requireToken, controller.createSession);
router.get('/api/sessions/:sessionId', controller.getSession);
router.patch('/api/sessions/:sessionId/work-hub', csrf.requireToken, controller.setSessionWorkHub);
router.post('/api/sessions/:sessionId/archive', csrf.requireToken, controller.archiveSession);
router.post('/api/sessions/:sessionId/turns', csrf.requireToken, controller.createFollowupTurn);

router.get('/api/turns/:turnId', controller.getTurn);
router.post('/api/turns/:turnId/cancel', csrf.requireToken, controller.cancelTurn);
router.post('/api/turns/:turnId/retry', csrf.requireToken, controller.retryTurn);
router.post('/api/turns/:turnId/messages', additionalMessageLimiter, csrf.requireToken, controller.addTurnMessage);
router.get('/api/turns/:turnId/events', controller.getTurnEvents);
router.get('/api/turns/:turnId/raw-events', controller.getRawTurnEvents);

router.get('/api/queue', controller.getQueue);
router.get('/api/stats', controller.getStats);
router.patch('/api/pricing', csrf.requireToken, requireAdmin, controller.updatePricing);
router.get('/api/health', controller.getHealth);

module.exports = router;
