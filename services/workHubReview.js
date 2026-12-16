const { Types } = require('mongoose');
const { Knowledge, Suggestion } = require('../models/work_hub');
const { HubError } = require('./workHubAccess');

const conflict = () => new HubError(409, 'This review changed. Reload the review queue and check the current version.');

// No replica set required. Claim the proposal before modifying the entry.
// If interrupted between writes, retry with the same frozen edits and version.
async function review({ hubId, suggestionId, reviewerId, decision, title, text, expected }) {
  const scope = { _id: suggestionId, hubId };
  const audit = { reviewerId, reviewedAt: new Date() };
  if (decision === 'reject') {
    const result = await Suggestion.updateOne({ ...scope, status: 'pending' }, { $set: { ...audit, status: 'rejected' } });
    if (!result.matchedCount) throw new HubError();
    return;
  }
  let proposal = await Suggestion.findOne({ ...scope, status: { $in: ['pending', 'applying'] } }).lean();
  if (!proposal) throw new HubError();
  if (proposal.status === 'pending') {
    if (decision !== 'accept') throw conflict();
    const current = proposal.knowledgeId
      ? await Knowledge.findOne({ _id: proposal.knowledgeId, hubId }).select('version lastSuggestionId').lean()
      : null;
    if (proposal.knowledgeId && !current) throw new HubError();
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
    await Knowledge.updateOne({ ...target, version: proposal.version - 1 }, {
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

module.exports = { review };
