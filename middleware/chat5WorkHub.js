const Conversation = require('../models/conversation5');
const Role = require('../models/role');
const { hasCapabilities } = require('../utils/authorization');
const { WRITE, MIIEN_ROLE_CAPABILITY_BUNDLES } = require('../utils/miienAuthorizationPolicy');
const { createSessionCsrf, safeEqual } = require('./sessionCsrf');
const hub = require('../services/workHubAccess');
const logger = require('../utils/logger');

const csrf = createSessionCsrf();
const canWrite = user => hasCapabilities(user, [WRITE], {
  roleModel: Role, roleCapabilityBundles: MIIEN_ROLE_CAPABILITY_BUNDLES,
});
const idPattern = /^[a-f0-9]{24}$/i;
const validatedHub = Symbol('validated Chat5 work hub');
const creationEvents = new Set([
  'chat5-append', 'chat5-tts', 'chat5-batch', 'chat5-uploadImage',
  'chat5_6-createConversation', 'chat5_6-appendMessage', 'chat5_6-appendImage',
  'chat5_6-importPdfPages', 'chat5_6-requestAIBatch',
]);

function reportFailure(error) {
  if ([400, 403, 404].includes(error.status)) return error.status;
  logger.error('Could not resolve the Chat5 work hub', {
    category: 'chat5', metadata: { errorName: error.name },
  });
  return 503;
}

// Called only by the per-event session guard with its refreshed account.
// Carry the result on this packet, never on shared socket state or in settings.
async function authorizeCreation(event, data, user, session) {
  if (!creationEvents.has(event)) return;
  const id = event.startsWith('chat5_6-') ? data.conversationId : data.conversation_id;
  if (event !== 'chat5_6-createConversation' && id && !/^new$/i.test(id)) return;
  if (!user.workHubIds?.length && data.workHubId === undefined) return;
  try {
    if (!safeEqual(session.csrfToken, data.csrfToken) || !await canWrite(user)) return false;
    data[validatedHub] = await hub.resolveLink(user, data.workHubId);
  } catch (error) {
    reportFailure(error);
    return false;
  }
}

async function pageOptions(user, id, source) {
  if (!['conversation5', 'unsaved'].includes(source)) return null;
  try {
    const conversation = source === 'conversation5'
      ? await Conversation.findOne({ _id: id, members: user.name }).select('workHubId').lean()
      : null;
    if (source === 'conversation5' && !conversation) return null;
    const current = conversation?.workHubId;
    // A participant can contribute without knowing the hub name, ID or roster.
    const notice = current ? { shared: true } : null;
    if (!user.workHubIds?.length || (current && !hub.isMember(user, current)) || !await canWrite(user)) return notice;
    const { hubs, primaryId } = await hub.choices(user);
    if (!hubs.length || (current && !hubs.some(item => String(item._id) === String(current)))) return notice;
    return { hubs, selected: source === 'unsaved' ? primaryId : String(current || '') };
  } catch (error) {
    reportFailure(error);
    throw error;
  }
}

function preparePost(req, res, next) {
  if (req.params.id !== 'NEW' || (!req.user.workHubIds?.length && req.body?.workHubId === undefined)) {
    return next();
  }
  return csrf.requireToken(req, res, async () => {
    try {
      if (!await canWrite(req.user)) return res.sendStatus(403);
      req[validatedHub] = await hub.resolveLink(req.user, req.body?.workHubId);
      return next();
    } catch (error) {
      return res.sendStatus(reportFailure(error));
    }
  });
}

async function changeLink(req, res) {
  const { id } = req.params;
  const { workHubId, previousId } = req.body || {};
  if (!idPattern.test(id) || workHubId === previousId || Object.keys(req.query).length
    || Object.keys(req.body || {}).some(key => !['workHubId', 'previousId'].includes(key))
    || ![workHubId, previousId].every(value => typeof value === 'string' && (!value || idPattern.test(value)))) {
    return res.sendStatus(400);
  }
  try {
    const scope = { _id: id, members: req.user.name, workHubId: previousId || null };
    const link = await hub.resolveLink(req.user, workHubId, previousId || null);
    const result = await Conversation.updateOne(scope, { $set: { workHubId: link } });
    if (!result.matchedCount) return res.sendStatus(404);
    return res.json({ workHubId: String(link || '') });
  } catch (error) {
    // A legacy shallow copy can share message IDs with a linked chat.
    if (error.code === 11000) return res.sendStatus(409);
    return res.sendStatus(reportFailure(error));
  }
}

module.exports = { authorizeCreation, validatedHub, pageOptions, preparePost, changeLink };
