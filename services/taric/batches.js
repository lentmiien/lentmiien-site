const { fail, object, idempotencyKey } = require('../../utils/taricContracts');
const { hash, sha, input } = require('../../utils/taricProtocol');
const logger = require('../../utils/logger');
const { id, validId, query, SCOPES } = require('./service');

function batchInput(body) {
  object(body, ['items', 'test'], 'INVALID_REQUEST');
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 100) fail('INVALID_REQUEST');
  return body.items.map(item => {
    object(item, ['jan', 'descriptive_name', 'input_hs_code'], 'INVALID_REQUEST');
    return input({ ...item, test: body.test === undefined ? false : body.test });
  });
}

function createBatches(service) {
  const { Batch, Request } = service.models;
  const scope = p => ({ principal: p.id, owner: p.owner, generation: p.generation });
  const receipt = b => ({ id: b._id, total: b.items.length, poll_url: `/api/taric/v1/batches/${b._id}` });
  const childId = (batch, index) => hash([batch._id, index]).slice(0, 32);

  async function submit(p, key, body) {
    const items = batchInput(body);
    const filter = { ...scope(p), key: sha(idempotencyKey(key)) };
    await service.authorize(p, SCOPES[0]);
    const digest = hash(items);
    function replay(previous) {
      if (previous.digest !== digest) fail('IDEMPOTENCY_CONFLICT');
      return receipt(previous);
    }
    // Mongo can implicitly create a missing collection on the first insert.
    // Require the bootstrap indexes before accepting work, even on an empty database.
    const indexes = ['batch_retention_90d', 'bounded_batch_slots', 'batch_idempotency'];
    const ready = await Batch.collection.indexExists(indexes, { maxTimeMS: 2000 }).catch(error => {
      if (error.code === 26) return false;
      throw error;
    });
    if (!ready) {
      logger.warning('TARIC batch indexes missing; run the additive bootstrap', { category: 'taric' });
      fail('CONFIG_NOT_READY');
    }
    const previous = await query(Batch.findOne(filter));
    if (previous) return replay(previous);
    const { admission } = await service.admission(items[0].test);
    for (let slot = 0; slot < 4; slot++) {
      try {
        return receipt(await Batch.create({ _id: id(), ...filter, items, admission, digest, slot, next: 0, active: true }));
      } catch (error) {
        if (error.code !== 11000) throw error;
        const winner = await query(Batch.findOne(filter));
        if (winner) return replay(winner);
      }
    }
    fail('QUEUE_FULL');
  }

  async function retrieve(p, batchId) {
    validId(batchId);
    await service.authorize(p, SCOPES[1]);
    const batch = await query(Batch.findOne({ _id: batchId, ...scope(p), expiresAt: { $gt: new Date(service.now()) } }));
    if (!batch) fail('NOT_FOUND');
    const ids = batch.items.map((_, index) => childId(batch, index));
    const rows = await query(Request.find({ ...scope(p), _id: { $in: ids } }).select('state active result error'));
    const byId = new Map(rows.map(r => [r._id, r]));
    const entries = [];
    for (const [index, requestId] of ids.entries()) {
      const row = byId.get(requestId);
      if (row?.active || (!row && !batch.cancelled)) continue;
      entries.push({ index, jan: batch.items[index].jan, request_id: row?._id || null,
        state: row?.state || 'interrupted', result: row?.result || null, error: row ? row.error || null : 'INTERRUPTED' });
    }
    const test = batch.items[0].test;
    if (!test && entries.some(entry => entry.result)) await service.checkAdmission({ input: { test }, admission: batch.admission });
    const state = entries.length === ids.length ? 'complete' : rows.length ? 'running' : 'queued';
    return { ...receipt(batch), state, completed: entries.length, entries, test, manual_confirmation_required: true };
  }

  // Called under the inference lease when the interactive request queue is empty.
  // The stable child ID closes the crash window between insertion and cursor advance.
  async function enqueueNext(checkLease) {
    const b = await query(Batch.findOne({ active: true, expiresAt: { $gt: new Date(service.now()) } }).sort({ createdAt: 1, _id: 1 }));
    if (!b) return false;
    const p = service.principalFrom(b);
    const current = { _id: b._id, ...scope(p), active: true, next: b.next };
    try { await service.authorize(p, SCOPES[0]); }
    catch (error) {
      if (error.code !== 'FORBIDDEN') throw error;
      await Batch.updateOne(current, { $set: { active: false, cancelled: true } }).exec();
      return true;
    }
    const requestId = childId(b, b.next);
    const item = b.items[b.next];
    await checkLease();
    try {
      await Request.create({ _id: requestId, ...scope(p), key: `batch/${requestId}`, digest: hash(item),
        input: item, admission: b.admission, state: 'queued', active: true, slot: 0 });
    } catch (error) {
      if (error.code !== 11000) throw error;
      // An interactive request can take slot zero while this worker holds the inference lease.
      if (!await query(Request.findOne({ _id: requestId, ...scope(p) }).select('_id'))) return false;
    }
    await Batch.updateOne(current, { $inc: { next: 1 }, $set: { active: b.next + 1 < b.items.length } }).exec();
    return true;
  }
  return { submit, retrieve, enqueueNext };
}
module.exports = { createBatches, batchInput };
