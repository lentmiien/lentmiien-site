// Local previews and synthetic tests must never use the site's MongoDB.
const { VERSION } = require('../../services/bellward/checkpoint');

class MemoryRepository {
  async read() {
    return this.row;
  }

  async save({ revision, payload, epoch, paused, now, release }) {
    if ((this.row?.revision || 0) !== revision) throw new Error('Lost revision');
    const leaseUntil = release ? 0 : now + 30000;
    this.row = { schemaVersion: VERSION, revision: revision + 1, payload, epoch, paused, savedAt: now, leaseUntil };
    return leaseUntil;
  }
}

module.exports = { MemoryRepository };
