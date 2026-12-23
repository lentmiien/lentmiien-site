const { randomInt, randomUUID } = require('node:crypto');

const WINDOW_MS = 60000;
const PASSED = 0;
const UNDECIDED = null;

const { award } = require('./inventory');

// The keys are server-owned character objects, never account names or client
// IDs. Leaving a field or going offline cannot transfer an existing claim.
class LootBox {
  constructor(draw = randomInt) {
    this.draw = draw;
    this.open = new Map();
    this.serial = 0;
  }

  add(item, source, nearby, now) {
    if (!nearby.length) return;
    if (nearby.length === 1) {
      return award(nearby[0], item, now);
    }
    const id = randomUUID();
    const members = new Map(nearby.map((player) => [player, UNDECIDED]));
    // A short shared number distinguishes identical items in conversation.
    // Commands still require the opaque ID and membership in this drop.
    this.open.set(id, { id, lot: ++this.serial, item, source, members, expires: now + WINDOW_MS });
  }

  choose(player, id, decision, now) {
    if (decision !== 'roll' && decision !== 'pass') return false;
    const entry = this.open.get(id);
    if (!entry || now >= entry.expires || !entry.members.has(player)) return false;
    if (entry.members.get(player) === UNDECIDED) {
      entry.members.set(player, decision === 'roll' ? this.draw(1, 101) : PASSED);
    }
    return true;
  }

  // A world without clients can sleep. Resolve against absolute deadlines
  // before handling any new command, including the first one after a pause.
  settle(now) {
    for (const entry of this.open.values()) {
      const { id, lot, item, source, members, expires } = entry;
      if (now < expires) continue;
      const candidates = [...members].filter(([, roll]) => roll !== PASSED);
      const highest = Math.max(0, ...candidates.map(([, roll]) => roll || 0));
      const leaders = candidates.filter(([, roll]) => (roll || 0) === highest);
      const winner = leaders.length ? leaders[this.draw(0, leaders.length)][0] : null;
      const delivery = winner && award(winner, item, expires);
      this.open.delete(id);
      const receipt = { id, lot, item, source, winner: winner?.id ?? null, score: highest || null };
      for (const player of members.keys()) {
        // Only the winner should learn where their item was delivered.
        player.results.unshift(player === winner && delivery !== 'pack' ? { ...receipt, delivery } : receipt);
        if (player.results.length > 8) player.results.pop();
      }
    }
  }

  snapshot(player, now) {
    const open = [];
    for (const { id, lot, item, source, members, expires } of this.open.values()) {
      if (!members.has(player)) continue;
      const seconds = Math.ceil((expires - now) / 1000);
      const choices = Array.from(members, ([member, roll]) => ({ id: member.id, roll }));
      open.push({ id, lot, item, source, seconds, choices });
    }
    return { open, results: player.results.slice() };
  }
}

module.exports = { LootBox };
