const { randomUUID } = require('node:crypto');
const { World } = require('./world');
const { encode, decode, VERSION } = require('./checkpoint');
const { Repository } = require('./repository');
const { uuid, validInput } = require('./commands');
const { roster, edit, validEdit } = require('./playtest');

const CHECKPOINT_MS = 5000;
const unavailable = () => Object.assign(new Error('Bellward unavailable'), { status: 503 });

class Company {
  constructor({ repository = new Repository(), now = Date.now, log = require('../../utils/logger') } = {}) {
    this.repository = repository;
    this.now = now;
    this.log = log;
    this.tail = Promise.resolve();
    this.queued = 0;
    this.retryAt = 0;
    this.until = 0;
    this.revision = 0;
    this.savedAt = 0;
    this.paused = false;
    this.epoch = 'open';
  }

  // Serialize reads as well as writes. Never publish an in-flight reward,
  // including to a different player's poll or the admin desk.
  run(operation, task) {
    if (this.stopping || this.queued >= 64) return Promise.reject(unavailable());
    this.queued++;
    const result = this.tail
      .then(async () => {
        if (this.now() < this.retryAt) throw unavailable();
        try {
          await this.load();
          return await task();
        } catch (error) {
          // Even a lost acknowledgement may represent a committed write. Never
          // retry the command or save this uncertain simulation over the winner.
          clearTimeout(this.timer);
          this.timer = null;
          this.world = null;
          this.until = 0;
          this.retryAt = this.now() + 3000;
          this.log.error('Bellward stopped play. Check the world checkpoint and MongoDB writer.', {
            category: 'bellward.persistence',
            metadata: { operation, revision: this.revision, errorName: error.name }
          });
          throw unavailable();
        }
      })
      .finally(() => {
        this.queued--;
      });
    this.tail = result.catch(() => {});
    return result;
  }

  async load() {
    const now = this.now();
    if (this.world && (now < this.until || now < this.readUntil)) return;
    const row = await this.repository.read();
    if (!row) {
      if (this.revision) throw new Error('Missing Bellward checkpoint');
      this.world ??= new World();
      this.paused = false;
      this.epoch = 'open';
    } else {
      if (
        row.schemaVersion !== VERSION ||
        !Number.isSafeInteger(row.revision) ||
        row.revision < 1 ||
        typeof row.paused !== 'boolean' ||
        !(row.epoch === 'open' || uuid(row.epoch)) ||
        !Number.isFinite(+row.savedAt) ||
        !Number.isFinite(+row.leaseUntil)
      )
        throw new Error('Invalid Bellward checkpoint metadata');
      if (+row.leaseUntil > now && row.writer !== this.repository.writer)
        throw new Error('Bellward writer busy');
      if (!this.world || this.revision !== row.revision) {
        this.world = decode(row.payload, now);
        this.revision = row.revision;
        this.paused = row.paused;
        this.epoch = row.epoch;
        this.savedAt = +row.savedAt;
      }
    }
    // Coalesce cold asset loads. A writer still has to win the revision
    // comparison before publishing the first simulation result.
    this.readUntil = now + 1000;
  }

  async flush(release = false) {
    clearTimeout(this.timer);
    this.timer = null;
    const payload = encode(this.world);
    const now = this.now();
    // Prove that this exact payload can be restored before replacing a good save.
    const restored = decode(payload, now);
    this.until = await this.repository.save({
      revision: this.revision,
      paused: this.paused,
      epoch: this.epoch,
      payload,
      now,
      release
    });
    this.revision++;
    this.savedAt = now;
    this.world.needsSave = false;
    if (!release && this.until <= this.now()) throw new Error('Bellward lease expired');
    return restored;
  }

  status() {
    return this.run('status', () => ({ paused: this.paused, epoch: this.epoch }));
  }

  play(owner, input, epoch) {
    if (!validInput(input)) return { status: 400 };
    return this.run('play', async () => {
      if (this.paused || (epoch !== undefined && epoch !== this.epoch)) return { status: 503, closed: true };
      const now = this.now();
      const result = this.world.play(owner, input, now);
      if (
        this.world.needsSave ||
        (result.state && (now >= this.until || now - this.savedAt >= CHECKPOINT_MS))
      ) {
        await this.flush();
      } else if (result.state && !this.timer) {
        // One trailing checkpoint also covers the last step before closing a tab.
        this.timer = setTimeout(() => {
          this.run('movement', () => this.timer && this.flush()).catch(() => {});
        }, CHECKPOINT_MS);
        this.timer.unref?.();
      }
      return result;
    });
  }

  desk(owner) {
    return {
      ...roster(this.world, this.now(), owner),
      paused: this.paused,
      savedAt: this.savedAt
    };
  }

  players(owner) {
    return this.run('roster', () => this.desk(owner));
  }

  change(owner, action, input) {
    if (!validEdit(action, input)) return { status: 400 };
    return this.run(action, async () => {
      const now = this.now();
      this.world.settle(now);
      const status = edit(this.world, action, input, now);
      if (status === 200 || this.world.needsSave) await this.flush(this.paused);
      if (status !== 200) return { status };
      this.log.notice('Bellward playtest edit saved', {
        category: 'bellward.playtest',
        metadata: { action, revision: this.revision }
      });
      return { status, state: this.desk(owner) };
    });
  }

  maintenance(owner, paused) {
    return this.run('maintenance', async () => {
      if (this.paused === paused) return this.desk(owner);
      this.world.settle(this.now());
      this.paused = paused;
      if (paused) this.epoch = randomUUID();
      // Drop all seats, cached combat, offers and visit references. This is
      // also what the next process will see when a deployment starts paused.
      this.world = await this.flush(true);
      this.log.notice(paused ? 'Bellward saved and closed for maintenance' : 'Bellward reopened', {
        category: 'bellward.maintenance',
        metadata: { revision: this.revision }
      });
      return this.desk(owner);
    });
  }

  async shutdown() {
    this.stopping = true;
    await this.tail;
    clearTimeout(this.timer);
    if (this.world && this.until) await this.flush(true);
  }
}

module.exports = { Company, CHECKPOINT_MS };
