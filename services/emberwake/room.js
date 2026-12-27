'use strict';
const { randomUUID } = require('node:crypto');
const { Simulation, flag } = require('./simulation');
const State = require('./state');
const { archive, readArchive } = require('./backup');
const { problem } = require('./repository');
const { validAction, validInput } = require('./protocol');

const CHECKPOINT_MS = 30000;
class Room {
  constructor({ repository, log = require('../../utils/logger'), now = Date.now, automatic = true }) {
    Object.assign(this, { repository, log, now, automatic });
    this.members = new Map();
    this.admissions = new Map();
    this.tail = Promise.resolve();
    this.sea = null;
    this.timer = null;
    this.retry = null;
    this.pending = null;
    this.recovering = false;
    this.blocked = false;
    this.pausing = false;
    this.stopping = false;
    this.savedAt = 0;
  }
  serial(fn) {
    const operation = this.tail.then(fn);
    this.tail = operation.catch(() => {});
    return operation;
  }
  async acquire(allowPaused) {
    if (this.sea) return;
    let saved;
    try {
      saved = await this.repository.acquire(allowPaused);
    } catch (error) {
      if (!['MAINTENANCE', 'WORLD_BUSY'].includes(error.code))
        this.log.error('Emberwake could not open its checkpoint', {
          category: 'emberwake.persistence',
          metadata: { errorName: error.name }
        });
      throw error;
    }
    this.sea = new Simulation(saved.data, this.now);
    this.revision = saved.revision;
    this.until = saved.until;
    this.savedAt = saved.savedAt;
    this.pausing = saved.paused;
  }
  async status() {
    if (this.sea)
      return {
        paused: this.pausing,
        blocked: this.blocked,
        online: this.members.size,
        savedAt: this.savedAt
      };
    return { ...(await this.repository.status()), blocked: this.blocked, online: 0 };
  }
  join(id, connection) {
    return this.serial(async () => {
      if (this.stopping || this.blocked) throw problem('SAVE_UNAVAILABLE');
      if (this.pausing && this.sea) throw problem('MAINTENANCE');
      await this.acquire(false);
      if (
        this.stopping ||
        !connection.alive() ||
        connection.validUntil <= this.now() ||
        (this.admissions.get(id) || 0) > connection.ticket
      ) {
        if (!this.members.size) await this.flush(true);
        throw problem('SESSION_ENDED');
      }
      const old = this.members.get(id);
      let g;
      try {
        g = this.sea.connect(id);
      } catch (error) {
        if (!this.members.size) await this.flush(true);
        throw error;
      }
      this.sea.resetControls(g);
      this.admissions.set(id, connection.ticket);
      this.members.set(id, connection);
      if (old) old.close('TAKEN_OVER');
      this.start();
      return this.sea.joined(g);
    });
  }
  current(id, connection) {
    if (this.members.get(id) !== connection || !connection.alive() || connection.validUntil <= this.now())
      throw problem('SESSION_ENDED');
    if (this.blocked || this.pausing || this.stopping || this.until <= this.now())
      throw problem('SAVE_UNAVAILABLE');
    return this.sea.online.get(id);
  }
  input(id, c, p) {
    const g = this.current(id, c);
    if (!validInput(p)) throw problem('INVALID_INPUT');
    // Until the first frame of a crossing, controls still describe the old
    // chart. In particular, don't overwrite a new landing's view of the desk.
    if (g.pendingArrival) return;
    this.sea.input(g, p, this.now());
  }
  action(id, c, p) {
    const g = this.current(id, c);
    if (!validAction(p)) throw problem('INVALID_INPUT');
    return this.sea.action(g, p);
  }
  detach(id, c) {
    if (this.members.get(id) !== c) return false;
    this.members.delete(id);
    this.sea.disconnect(id);
    if (!this.members.size) this.stopTimer();
    return true;
  }
  leave(id, c) {
    if (!this.detach(id, c)) return Promise.resolve();
    return this.serial(async () => {
      if (this.sea && !this.blocked) await this.flush(!this.members.size);
    });
  }
  closeAll(reason) {
    this.stopTimer();
    for (const [id, c] of this.members) {
      this.detach(id, c);
      c.close(reason);
    }
  }
  start() {
    if (this.timer || !this.automatic) return;
    this.previous = this.now();
    this.nextSave = this.previous + CHECKPOINT_MS;
    this.lastFrame = 0;
    this.timer = setInterval(() => this.tick(), 50);
    this.timer.unref?.();
  }
  stopTimer() {
    clearInterval(this.timer);
    this.timer = null;
  }
  tick() {
    if (!this.members.size || this.blocked || this.stopping || this.pausing) return;
    const now = this.now();
    if (now >= this.until) {
      this.fail(problem('LEASE_EXPIRED'), 'lease');
      return;
    }
    let stage = 'simulation';
    try {
      for (const [id, c] of this.members)
        if (c.validUntil <= now || !c.alive()) {
          this.leave(id, c).catch(() => {});
          c.close('SESSION_ENDED');
        }
      if (!this.members.size) return;
      const dt = Math.min(0.05, Math.max(0, (now - (this.previous ?? now - 50)) / 1000));
      this.previous = now;
      this.sea.tick(dt, now);
      if (!this.lastFrame || now - this.lastFrame >= 95) {
        stage = 'frame_delivery';
        this.lastFrame = now;
        const delta = this.sea.takeDelta();
        for (const [id, c] of this.members) {
          if (!c.alive() || c.validUntil <= this.now()) {
            this.leave(id, c).catch(() => {});
            c.close('SESSION_ENDED');
          } else c.send(this.sea.frame(this.sea.online.get(id), delta, this.savedAt));
        }
      }
      if (now >= this.nextSave && !this.autosaving) {
        this.nextSave = now + CHECKPOINT_MS;
        this.autosaving = true;
        this.serial(async () => {
          if (this.members.size && !this.blocked) await this.flush(false);
        })
          .catch(() => {})
          .finally(() => {
            this.autosaving = false;
          });
      }
    } catch (error) {
      this.fail(error, stage);
    }
  }
  async finishWrite() {
    const op = this.pending,
      saved = await this.repository.save(op);
    this.pending = null;
    this.revision = saved.revision;
    this.until = saved.until;
    this.savedAt = saved.savedAt;
    if (op.release) this.sea = null;
  }
  async flush(release) {
    let stage = 'checkpoint_encode';
    try {
      this.pending = {
        raw: this.sea.checkpoint(),
        revision: this.revision,
        paused: this.pausing,
        release,
        id: randomUUID()
      };
      stage = 'checkpoint_save';
      await this.finishWrite();
    } catch (error) {
      this.fail(error, stage);
      throw problem('SAVE_UNAVAILABLE');
    }
  }
  fail(error, stage) {
    if (!this.blocked) {
      const cause = error?.code || error?.name;
      this.log.error('Emberwake closed the harbor after a checkpoint or simulation failure', {
        category: 'emberwake.persistence',
        metadata: {
          stage, revision: this.revision,
          cause: Number.isSafeInteger(cause) || (typeof cause === 'string' && /^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(cause))
            ? cause : 'unknown'
        }
      });
    }
    this.blocked = true;
    this.closeAll('SAVE_UNAVAILABLE');
    if (this.automatic && !this.retry && !this.stopping) {
      this.retry = setTimeout(() => {
        this.retry = null;
        this.recover().catch(() => {});
      }, 5000);
      this.retry.unref?.();
    }
  }
  recover() {
    return this.serial(async () => {
      if (!this.blocked) return;
      try {
        if (this.pending) await this.finishWrite();
        if (this.sea) await this.flush(true);
        this.blocked = false;
        this.log.notice('Emberwake recovered its checkpoint after closing the harbor', {
          category: 'emberwake.persistence', metadata: { revision: this.revision, paused: this.pausing }
        });
      } catch (error) {
        if (error.code === 'LEASE_LOST') {
          // A different writer advanced. Its durable revision wins.
          this.log.warning('Emberwake lost its writer lease; reconnect to the durable world', {
            category: 'emberwake.persistence'
          });
          this.pending = null;
          this.sea = null;
          this.blocked = false;
        } else {
          this.fail(error, 'checkpoint_save');
          throw error;
        }
      }
    });
  }
  adminStatus() {
    return this.serial(async () => {
      const saved = this.sea ? null : await this.repository.snapshot();
      let records = this.sea ? [...this.sea.crew.values()] : [];
      let unreadable = false;
      if (saved) {
        try {
          records = State.decode(saved.payload, this.now()).crew;
        } catch (error) {
          // Keep restore available if the paused checkpoint itself was damaged.
          if (!saved.paused || saved.writer) throw error;
          unreadable = true;
          this.log.error('Emberwake paused checkpoint is unreadable. Restore a validated backup.', {
            category: 'emberwake.persistence', metadata: { revision: saved.revision }
          });
        }
      }
      return {
        paused: this.sea ? this.pausing : !!saved?.paused,
        blocked: this.blocked || this.stopping,
        busy: !!saved?.writer,
        unreadable,
        revision: this.sea ? this.revision : saved?.revision || 0,
        savedAt: this.sea ? this.savedAt : +saved?.savedAt || 0,
        online: this.members.size,
        crew: records.map(({ user, number, data }) => ({
          user, callsign: flag(number).name, online: this.members.has(user),
          difficulty: this.sea?.online.get(user)?.state.difficulty || data.difficulty
        }))
      };
    });
  }
  setDifficulty(user, difficulty) {
    return this.serial(async () => {
      if (this.blocked || this.stopping) throw problem('SAVE_UNAVAILABLE');
      if (!State.DIFFICULTIES.includes(difficulty)) throw problem('INVALID_INPUT');
      const saved = this.sea ? null : await this.repository.snapshot();
      const data = saved && State.decode(saved.payload, this.now());
      const live = this.sea?.online.get(user);
      const player = live?.state || this.sea?.crew.get(user)?.data || data?.crew.find(r => r.user === user)?.data;
      if (!player) throw problem('UNKNOWN_SAILOR');
      player.difficulty = difficulty;
      if (difficulty === 'normal' && player.reviveUntil) {
        player.reviveUntil = 0;
        if (live) {
          live.respawn();
          this.sea.resetControls(live);
        }
      }
      if (saved) return this.repository.saveIdle(State.encode(data), saved);
      await this.flush(!this.members.size);
      return { revision: this.revision, savedAt: this.savedAt };
    });
  }
  async pausedSnapshot() {
    if (this.blocked || this.stopping) throw problem('SAVE_UNAVAILABLE');
    if (this.sea || this.members.size) throw problem('PAUSE_REQUIRED');
    const saved = await this.repository.snapshot();
    if (!saved?.paused || saved.writer) throw problem('PAUSE_REQUIRED');
    return saved;
  }
  backup() {
    return this.serial(async () => {
      const saved = await this.pausedSnapshot();
      return { zip: archive(State.encode(JSON.parse(saved.payload))), revision: saved.revision };
    });
  }
  restore(zip, revision) {
    return this.serial(async () => {
      const saved = await this.pausedSnapshot();
      if (saved.revision !== revision) throw problem('WORLD_BUSY');
      const raw = readArchive(zip, this.now());
      const result = await this.repository.saveIdle(raw, saved);
      this.admissions.clear();
      return result;
    });
  }
  maintenance(paused) {
    return this.serial(async () => {
      if (this.blocked || this.stopping) throw problem('SAVE_UNAVAILABLE');
      await this.acquire(true);
      this.pausing = paused;
      if (paused) this.closeAll('MAINTENANCE');
      await this.flush(!this.members.size);
      this.log.notice(paused ? 'Emberwake maintenance pause saved' : 'Emberwake harbor reopened', {
        category: 'emberwake.maintenance'
      });
      return { paused, savedAt: this.savedAt, revision: this.revision };
    });
  }
  shutdown() {
    this.stopping = true;
    this.closeAll('SERVER_STOPPING');
    clearTimeout(this.retry);
    this.retry = null;
    return this.serial(async () => {
      if (this.pending) await this.finishWrite();
      if (this.sea) await this.flush(true);
    });
  }
}
module.exports = { Room, CHECKPOINT_MS };
