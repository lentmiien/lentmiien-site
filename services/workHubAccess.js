const { Types } = require('mongoose');
const { hasCapabilities } = require('../utils/authorization');
const { Hub } = require('../models/work_hub');

const USE = 'work.hub.use';
const MANAGE = 'work.hub.manage';
const roleCapabilityBundles = { admin: [USE, MANAGE], family: [USE], user: [USE] };

class HubError extends Error {
  constructor(status = 404, message = 'Work hub or item unavailable.') {
    super(message);
    this.status = status;
  }
}

function objectId(value) {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) throw new HubError(400, 'Invalid identifier.');
  return new Types.ObjectId(value);
}

function isMember(user, id) {
  return !!id && !!user?.workHubIds?.some(memberId => String(memberId) === String(id));
}

async function allowed(user, capability) {
  return !!user?._id && hasCapabilities(user, [capability], { roleCapabilityBundles });
}

async function choices(user) {
  if (!user?.workHubIds?.length || !await allowed(user, USE)) return { hubs: [], primaryId: '' };
  const hubs = await Hub.find({ _id: { $in: user.workHubIds } }).select('name').sort({ name: 1 }).lean();
  const primary = hubs.find(h => String(h._id) === String(user.primaryWorkHubId));
  return { hubs, primaryId: primary ? String(primary._id) : '' };
}

// Principals must be freshly loaded by Passport or the revalidated socket guard.
// An omitted selection on an existing thread never changes its link.
async function resolveLink(user, requestedId, currentId) {
  if (requestedId === undefined) {
    if (currentId !== undefined) return currentId;
    if (!isMember(user, user?.primaryWorkHubId)) return null;
    requestedId = String(user.primaryWorkHubId);
  }
  if (requestedId === '' && !currentId) return null;
  if (!await allowed(user, USE)) throw new HubError(403);
  if (currentId && !isMember(user, currentId)) throw new HubError();
  if (requestedId === '') return null;
  const id = objectId(requestedId);
  if (!isMember(user, id) || !await Hub.exists({ _id: id })) throw new HubError();
  return id;
}

module.exports = { USE, MANAGE, roleCapabilityBundles, allowed, choices, isMember, resolveLink, HubError, objectId };
