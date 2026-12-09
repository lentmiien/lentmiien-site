const { randomUUID } = require('crypto');
const Turn = require('../../models/codex_turn');
const { Gateway, config } = require('./gateway');
const { problem } = require('./policy');
const DURABLE = { writeConcern: { w: 'majority', j: true } };
const logger = require('../../utils/logger');

async function updateOwnedActivity(model, turnId, owner, fields, fromState) {
  const filter = { _id: turnId, 'batchActivity.id': owner.id,
    'batchActivity.coordinatorId': owner.coordinatorId, 'batchActivity.generation': owner.generation };
  if (fromState) filter['batchActivity.state'] = fromState;
  const result = await model.updateOne(filter, { $set: fields }, DURABLE);
  if (result.matchedCount !== 1) throw problem('activity_owner_conflict', 409);
}

async function releaseOwnedActivity(gateway, owner) {
  const reply = await gateway.request('POST', `/batch/activities/${owner.id}/release`, {
    coordinator_id: owner.coordinatorId, generation: owner.generation, agent_terminated: true,
  });
  if (reply?.status === 'released' && (reply.id === undefined || reply.id === owner.id)
    && (reply.coordinator_id === undefined || reply.coordinator_id === owner.coordinatorId)
    && (reply.generation === undefined || reply.generation === owner.generation)) return;
  const list = await gateway.request('GET', '/batch/activities');
  const released = list?.activities?.some(a => a.id === owner.id && a.coordinator_id === owner.coordinatorId
    && a.generation === owner.generation && a.status === 'released');
  if (!released) throw problem('activity_release_unconfirmed', 409);
}

class CodexActivity {
  constructor({ gateway = new Gateway(), turnModel = Turn } = {}) { this.gateway = gateway; this.Turn = turnModel; }
  async begin(turnId, coordinatorId) {
    if (!config().enabled) return null;
    // Registration is deliberately before any reservation or local model launch, and fails closed.
    const association = { id: `codex_${randomUUID()}`, coordinatorId, generation: 1, state: 'registering' };
    const turn = await this.Turn.findOneAndUpdate({ _id: turnId, batchActivity: null }, { $set: { batchActivity: association } }, { returnDocument: 'after', ...DURABLE }).lean();
    if (!turn) throw problem('codex_activity_requires_reconciliation', 409);
    let activity;
    try { activity = await this.gateway.request('PUT', `/batch/activities/${association.id}`, { coordinator_id: coordinatorId }); }
    catch (error) {
      if (require('./busy').sessionBusy(error)) {
        await updateOwnedActivity(this.Turn, turnId, association, { 'batchActivity.state': 'not_admitted',
          'batchActivity.terminationProven': true }, 'registering');
        error.message = require('./busy').MESSAGE;
        throw error;
      }
      // Lost registration replies retain the original activity ID. A lookup can
      // prove admission without issuing a second GPU launch or registration.
      const list = await this.gateway.request('GET', '/batch/activities').catch(() => null);
      activity = list?.activities?.find(a => a.id === association.id);
      if (!activity) throw error;
    }
    if (activity.status !== 'active' || activity.coordinator_id !== coordinatorId || activity.generation !== 1) throw problem('activity_owner_conflict', 409);
    await updateOwnedActivity(this.Turn, turnId, association, { 'batchActivity.state': 'active' }, 'registering');
    let busy = false;
    const timer = setInterval(async () => {
      if (busy) return;
      busy = true;
      try {
        await this.gateway.request('POST', `/batch/activities/${association.id}/heartbeat`, { coordinator_id: coordinatorId, generation: 1 });
      } catch (error) {
        logger.warning('Codex batch activity heartbeat failed; ownership remains held', { category: 'local_ai', metadata: { turnId, code: error.code || 'unavailable' } });
      } finally { busy = false; }
    }, 30000);
    timer.unref?.();
    return { ...association, timer, turnId };
  }
  async finish(activity, terminationProven) {
    if (!activity) return;
    clearInterval(activity.timer);
    if (terminationProven !== true) {
      await updateOwnedActivity(this.Turn, activity.turnId, activity, { 'batchActivity.state': 'needs_review' }, 'active');
      logger.warning('Codex activity retained: process-tree termination needs operator proof', { category: 'local_ai', metadata: { turnId: activity.turnId, activityId: activity.id } });
      return;
    }
    // Persist proof before release; a lost response is reconciled with the activity list, never a new ID.
    await updateOwnedActivity(this.Turn, activity.turnId, activity, { 'batchActivity.terminationProven': true,
      'batchActivity.state': 'release_pending' }, 'active');
    await releaseOwnedActivity(this.gateway, activity);
    await updateOwnedActivity(this.Turn, activity.turnId, activity, { 'batchActivity.state': 'released' });
  }
  async reconcileProven() {
    if (!this.gateway.configured()) return;
    const turns = await this.Turn.find({ 'batchActivity.state': 'release_pending', 'batchActivity.terminationProven': true }).limit(50).lean();
    if (!turns.length) return;
    const remote = await this.gateway.request('GET', '/batch/activities');
    for (const turn of turns) {
      const a = turn.batchActivity; const found = remote.activities.find(entry => entry.id === a.id);
      if (!found || found.generation !== a.generation || found.coordinator_id !== a.coordinatorId) continue;
      if (found.status === 'active') await releaseOwnedActivity(this.gateway, a);
      else if (found.status !== 'released') continue;
      await updateOwnedActivity(this.Turn, turn._id, a, { 'batchActivity.state': 'released' });
    }
  }
}
module.exports = { CodexActivity, updateOwnedActivity, releaseOwnedActivity };
