const { randomUUID } = require('node:crypto');
const { VERSION } = require('./checkpoint');

const WORLD = 'foundry-march';
const LEASE_MS = 30000;

// All loot participants, receipts, characters and the gate share one commit.
// Reads (including a cold admin list) never create a save or claim the lease.
class Repository {
  constructor(model = require('../../models/bellward_world')) {
    this.model = model;
    this.writer = randomUUID();
  }

  async read() {
    return this.model.findById(WORLD, null, { maxTimeMS: 3000 }).lean();
  }

  async save({ revision, paused, epoch, payload, now, release }) {
    const until = release ? 0 : now + LEASE_MS;
    const data = {
      schemaVersion: VERSION,
      revision: revision + 1,
      paused,
      epoch,
      payload,
      savedAt: new Date(now),
      writer: release ? null : this.writer,
      leaseUntil: new Date(until)
    };
    const filter = revision
      ? {
          _id: WORLD,
          schemaVersion: VERSION,
          revision,
          $or: [{ writer: this.writer }, { leaseUntil: { $lte: new Date(now) } }]
        }
      : { _id: WORLD };
    const result = await this.model.updateOne(filter, revision ? { $set: data } : { $setOnInsert: data }, {
      upsert: !revision,
      maxTimeMS: 5000,
      writeConcern: { w: 'majority' }
    });
    if (!result.modifiedCount && !result.upsertedCount) throw new Error('Bellward writer lost its revision');
    return until;
  }
}

module.exports = { Repository, WORLD };
