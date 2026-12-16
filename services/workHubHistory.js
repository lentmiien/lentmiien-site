const Conversation = require('../models/conversation5');
const Chat = require('../models/chat5');
const Session = require('../models/codex_session');
const Turn = require('../models/codex_turn');
const { Message } = require('../models/work_hub');
const { objectId, HubError } = require('./workHubAccess');

function parseThread(thread) {
  if (thread === undefined) return {};
  if (typeof thread !== 'string' || !/^(?:(?:chat|custom):[a-f\d]{24}|codex:[a-zA-Z0-9_-]{1,100})$/.test(thread)) {
    throw new HubError(400, 'Invalid thread.');
  }
  const [source, key] = thread.split(':');
  return { source, id: source === 'codex' ? key : objectId(key) };
}

// Start each branch at the authorized parent. Never project conversation settings,
// tool output, session events, reasoning, attachments or provider metadata.
function historyQuery(hubId, { start, end, thread, reverse = false, offset = 0, limit } = {}) {
  const { source, id } = parseThread(thread);
  const workHubId = objectId(String(hubId));
  const parent = { workHubId, ...(id && { _id: id }) };
  const range = { $type: 'date', ...(start && { $gte: start }), ...(end && { $lt: end }) };
  const branches = {
    chat: [Conversation, [
      { $match: parent },
      { $project: { messages: 1 } },
      { $unwind: '$messages' },
      { $set: { messageId: { $convert: { input: '$messages', to: 'objectId', onError: null } } } },
      { $lookup: {
        from: Chat.collection.name, localField: 'messageId', foreignField: '_id', as: 'item',
        pipeline: [
          { $match: {
            timestamp: range, contentType: 'text', user_id: { $nin: ['draft-tool', 'system', 'tool'] },
            $nor: [
              { user_id: 'bot', 'content.text': { $in: ['Pending response', 'Pending batch response'] } },
              { user_id: 'bot', hideFromBot: true },
            ],
          } },
          { $project: { timestamp: 1, user_id: 1, 'content.text': 1 } },
        ],
      } },
      { $unwind: '$item' },
      { $project: {
        _id: 0, source: { $literal: 'Chat5' }, at: '$item.timestamp',
        key: { $concat: ['chat:', { $toString: '$item._id' }] },
        thread: { $concat: ['chat:', { $toString: '$_id' }] },
        sender: { $cond: [{ $eq: ['$item.user_id', 'bot'] }, 'Assistant', '$item.user_id'] },
        text: '$item.content.text',
      } },
    ]],
    codex: [Session, [
      { $match: parent },
      // Codex can also contain administrator-only turns invisible to the owner.
      { $match: { 'createdBy.id': { $type: 'string', $ne: '' } } },
      { $project: { 'createdBy.id': 1 } },
      { $lookup: {
        let: { owner: '$createdBy.id' },
        from: Turn.collection.name, localField: '_id', foreignField: 'sessionId', as: 'item',
        pipeline: [
          { $match: { $expr: { $eq: ['$createdBy.id', '$$owner'] } } },
          { $project: { parts: [
            { at: { $ifNull: ['$queuedAt', '$createdAt'] }, sender: 'Request', text: '$prompt', suffix: ':0' },
            { at: '$completedAt', sender: 'Codex', text: '$finalResponse', suffix: ':1' },
          ] } },
          { $unwind: '$parts' },
          { $match: { 'parts.at': range } },
        ],
      } },
      { $unwind: '$item' },
      { $project: {
        _id: 0, source: { $literal: 'Codex' }, at: '$item.parts.at',
        key: { $concat: ['codex:', '$item._id', '$item.parts.suffix'] },
        thread: { $concat: ['codex:', '$_id'] },
        sender: '$item.parts.sender', text: '$item.parts.text',
      } },
    ]],
    custom: [Message, [
      { $match: { workHubId, createdAt: range, ...(id && { threadId: id }) } },
      { $project: {
        _id: 0, source: { $literal: 'Custom' }, at: '$createdAt',
        key: { $concat: ['custom:', { $toString: '$_id' }] },
        thread: { $concat: ['custom:', { $toString: '$threadId' }] },
        messageId: '$_id', parentId: 1, sender: 1, title: 1, text: 1,
      } },
    ]],
  };
  const [[model, first], ...others] = source ? [branches[source]] : Object.values(branches);
  const direction = reverse ? -1 : 1;
  const pipeline = [
    ...first,
    ...others.map(([other, stages]) => ({ $unionWith: { coll: other.collection.name, pipeline: stages } })),
    { $match: { text: { $type: 'string', $regex: /\S/ } } },
    { $sort: { at: direction, key: direction } },
  ];
  if (offset) pipeline.push({ $skip: offset });
  if (limit) pipeline.push({ $limit: limit });
  return model.aggregate(pipeline).allowDiskUse(true).option({ maxTimeMS: 30000 });
}

async function* history(hubId, options) {
  const cursor = historyQuery(hubId, options).cursor({ batchSize: 40 });
  try {
    for await (const row of cursor) yield row;
  } finally {
    await cursor.close();
  }
}

module.exports = { history, historyQuery, parseThread };
