const { Types } = require('mongoose');
const { Knowledge, Suggestion } = require('../models/work_hub');
const { HubError } = require('./workHubAccess');

const conflict = () => new HubError(409, 'This review changed. Reload the review queue and check the current version.');

// Filter before counting and paginating, including proposals that raced
// with an archive. Keep interrupted first publications (no entry yet).
function reviewQueue(hubId, { countOnly = false } = {}) {
  return Suggestion.aggregate([
    { $match: { hubId, status: { $in: ['pending', 'applying'] } } },
    countOnly ? { $project: { knowledgeId: 1 } } : { $sort: { createdAt: -1, _id: -1 } },
    { $lookup: {
      from: Knowledge.collection.name, localField: 'knowledgeId', foreignField: '_id',
      pipeline: [
        { $match: { hubId } },
        { $project: countOnly ? { archivedAt: 1 } : { archivedAt: 1, title: 1, text: 1, version: 1 } },
      ],
      as: 'entry',
    } },
    { $unwind: { path: '$entry', preserveNullAndEmptyArrays: true } },
    { $match: { 'entry.archivedAt': null } },
  ]).option({ maxTimeMS: 10000 });
}

async function archive(hubId, id) {
  const scope = { _id: id, hubId, archivedAt: null };
  const entry = await Knowledge.findOne(scope).select('lastSuggestionId').lean();
  if (!entry) throw new HubError();
  // Leave Finish publishing available if a version was written but its
  // immutable review snapshot has not been committed yet.
  const { lastSuggestionId } = entry;
  if (!await Suggestion.exists({ _id: lastSuggestionId, hubId, status: 'accepted' })) {
    throw new HubError(409, 'Finish publishing this entry before archiving it.');
  }
  const result = await Knowledge.updateOne({ ...scope, lastSuggestionId },
    { $set: { archivedAt: new Date() } }, { timestamps: false });
  if (!result.matchedCount) throw conflict();
}

// No replica set required. Claim the proposal before modifying the entry.
// If interrupted between writes, retry with the same frozen edits and version.
async function review({ hubId, suggestionId, reviewerId, decision, title, text, expected }) {
  const scope = { _id: suggestionId, hubId };
  const audit = { reviewerId, reviewedAt: new Date() };
  let proposal = await Suggestion.findOne({ ...scope, status: { $in: ['pending', 'applying'] } }).lean();
  if (!proposal) throw new HubError();
  const current = proposal.knowledgeId && proposal.version !== 1
    ? await Knowledge.findOne({ _id: proposal.knowledgeId, hubId, archivedAt: null }).select('version lastSuggestionId').lean()
    : null;
  if (proposal.knowledgeId && proposal.version !== 1 && !current) throw new HubError();
  if (decision === 'reject') {
    const result = await Suggestion.updateOne({ ...scope, status: 'pending' }, { $set: { ...audit, status: 'rejected' } });
    if (!result.matchedCount) throw new HubError();
    return;
  }
  if (proposal.status === 'pending') {
    if (decision !== 'accept') throw conflict();
    if ((current?.version || 0) !== expected) throw conflict();
    if (current && !await Suggestion.exists({ hubId, _id: current.lastSuggestionId, status: 'accepted' })) throw conflict();
    proposal = await Suggestion.findOneAndUpdate({ ...scope, status: 'pending' }, {
      $set: {
        ...audit, status: 'applying', knowledgeId: current?._id || new Types.ObjectId(),
        acceptedTitle: title, acceptedText: text, version: expected + 1,
      },
    }, { returnDocument: 'after' }).lean();
    if (!proposal) throw conflict();
  } else if (decision !== 'resume') {
    throw conflict();
  }

  const target = { _id: proposal.knowledgeId, hubId };
  const values = {
    title: proposal.acceptedTitle, text: proposal.acceptedText,
    version: proposal.version, lastSuggestionId: proposal._id,
  };
  if (proposal.version === 1) {
    await Knowledge.updateOne(target, { $setOnInsert: values }, { upsert: true });
  } else {
    await Knowledge.updateOne({ ...target, archivedAt: null, version: proposal.version - 1 }, {
      $set: values, $unset: { embedding: 1, embeddingModel: 1 },
    });
  }
  if (!await Knowledge.exists({ ...target, lastSuggestionId: proposal._id })) {
    // A different proposal for the same base version won. Return this one for comparison.
    await Suggestion.updateOne({ ...scope, status: 'applying' }, {
      $set: { status: 'pending' },
      $unset: { reviewerId: 1, reviewedAt: 1, acceptedTitle: 1, acceptedText: 1, version: 1 },
    });
    throw conflict();
  }
  await Suggestion.updateOne({ ...scope, status: 'applying' }, { $set: { status: 'accepted' } });
}

module.exports = { archive, review, reviewQueue };
