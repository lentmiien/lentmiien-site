const { creatures, zones, rewardRadius } = require('./catalog');
const { level, rules } = require('./inventory');
const { distance, free, clearLine } = require('../../multiplayer/bellward/js/field');

const TICK_MS = 250;
const RECOVERY_MS = 30000;
const PURSUIT_RANGE = 28;
const CHASE_SPEED = 6.6; // Couriers run at 6 m/s.
const TAUNT_MS = 4000;
const turn = (actor, target) => Math.atan2(target.x - actor.x, target.z - actor.z);

function createEnemy(field, id, life = 1, now = 0, variant = false, rareAt = 0) {
  const spawn = zones[field].spawns[id];
  // Returning home must preserve the species of this life.
  const home = variant ? { ...spawn, name: spawn.rare.name } : spawn;
  return {
    ...home,
    home,
    id,
    life,
    rareAt,
    key: field + '-' + id + '-' + life,
    hp: creatures[home.name].hp,
    phase: 'roam',
    swing: 0,
    root: 0,
    focus: null,
    threat: new Map(),
    chaseAt: 0,
    tauntUntil: 0,
    chain: null,
    watch: null,
    course: 0,
    wait: now + (id % 5) * 450,
    passiveUntil: now + 2000,
    trail: []
  };
}

// Decide at defeat. Loading an overdue save and validating a checkpoint
// must never consume randomness. A rare always yields to its placeholder.
function scheduleRespawn(e, now, roll) {
  e.respawn = now + creatures[e.name].respawnSeconds * 1000;
  const rare = e.home.rare;
  e.nextRare = !!rare && e.name !== rare.name && e.respawn >= e.rareAt && roll() <= rare.chance;
}

function respawnEnemy(field, e, now) {
  const rareAt = e.nextRare ? now + e.home.rare.interval * 1000 : e.rareAt;
  return createEnemy(field, e.id, e.life + 1, now, e.nextRare, rareAt);
}

// Only actual damage counts. A short half-life lets a defender take back
// attention without competing with all the damage dealt since the pull.
function threat(e, id, now) {
  const hit = e.threat.get(id);
  return hit && now - hit.at < 12000 ? hit.amount * 2 ** ((hit.at - now) / 5000) : 0;
}

function recordDamage(e, id, damage, now) {
  e.threat.set(id, { amount: threat(e, id, now) + damage, at: now });
}

function challenger(e, players, now, current) {
  let best = current;
  let score = current ? threat(e, current.id, now) * 1.2 : 0;
  for (const p of players) {
    const value = threat(e, p.id, now);
    if (value > score && distance(e, p) <= PURSUIT_RANGE) {
      best = p;
      score = value;
    }
  }
  return best;
}

// Opening a normal pursuit never grants the exclusive window of a taunt.
function pursue(e, playerId, tauntAt) {
  if (tauntAt !== undefined) e.tauntUntil = tauntAt + TAUNT_MS;
  e.phase = 'pursue';
  e.focus = playerId;
  e.healAt = e.stalled = 0;
  e.watch = null;
  e.destination = null;
}

function senses(zone, e, p, now) {
  const spec = creatures[e.name];
  if (p.safeUntil > now || e.passiveUntil > now || rules.peaceful(spec, level(p))) return false;
  if (spec.sense === 'territory') return distance(e.home, p) <= spec.notice;
  const d = distance(e, p);
  if (d > spec.notice) return false;
  if (spec.sense === 'sound') return p.loudUntil > now;
  return (d < 0.6 || Math.cos(turn(e, p) - e.angle) >= Math.cos((50 * Math.PI) / 180)) && clearLine(zone, e, p);
}

function approach(zone, actor, dest, speed, radius, steer = false) {
  const d = distance(actor, dest);
  if (d < 0.02) return true;
  const facing = turn(actor, dest);
  const step = Math.min((speed * TICK_MS) / 1000, d);
  // Sample the entire step. An offset lets a pursuer round a tree but never pass through it.
  for (const offset of steer ? [0, 0.65, -0.65, 1.25, -1.25, 1.65] : [0]) {
    const dx = step * Math.sin(facing + offset),
      dz = step * Math.cos(facing + offset);
    const samples = Math.ceil(step / 0.25);
    let open = true;
    for (let i = 1; i <= samples; i++) {
      if (!free(zone, actor.x + (dx * i) / samples, actor.z + (dz * i) / samples, radius)) {
        open = false;
        break;
      }
    }
    if (!open) continue;
    actor.angle = facing + offset;
    actor.x += dx;
    actor.z += dz;
    return distance(actor, dest) < 0.02;
  }
  return false;
}

function residents(zone, people, players, now) {
  for (const person of people) {
    const visitor = players
      .filter((p) => distance(p, person) <= 2.8)
      .sort((a, b) => distance(person, a) - distance(person, b))[0];
    if (visitor) {
      const range = distance(person, visitor);
      person.stop ??= { x: person.x, z: person.z };
      // Keep a little conversational space without obstructing a road or pushing a visitor.
      if (range < 0.83 && person.home) {
        const a = turn(visitor, person);
        const dest = { x: person.x + 0.18 * Math.sin(a), z: person.z + 0.18 * Math.cos(a) };
        if (distance(dest, person.route ? person.stop : person.home) <= 0.81)
          approach(zone, person, dest, 0.72, 0.3);
      }
      person.angle = turn(person, visitor);
      continue;
    }
    // Continue from the original pause so repeated crowds cannot deflect a patrol.
    if (person.stop) {
      if (distance(person, person.stop) > 0.02) {
        approach(zone, person, person.stop, 0.92, 0.3);
        continue;
      }
      person.stop = null;
    }
    if (!person.route) {
      if (person.home && distance(person, person.home) > 0.02) approach(zone, person, person.home, 0.77, 0.3);
      else person.angle = person.home?.angle || 0;
      continue;
    }
    if (person.wait > now) continue;
    const point = person.route[person.next];
    const arrived = approach(zone, person, { x: point[0], z: point[1] }, 1.05, 0.3);
    if (arrived) {
      person.next = (person.next + 1) % person.route.length;
      person.wait = now + 1750;
    }
  }
}

function wander(zone, e, players, now) {
  // Hares and salt hens step away from boots. They stay near their nest and
  // neither obstruct the path nor retaliate until actually attacked.
  if (creatures[e.name].sense === 'passive') {
    const visitor = players.find((p) => distance(p, e) < 0.86);
    if (visitor) {
      const direction = turn(visitor, e);
      for (const angle of [direction, direction + 1.2, direction - 1.2, direction + Math.PI]) {
        const hop = { x: e.x + 0.4 * Math.sin(angle), z: e.z + 0.4 * Math.cos(angle) };
        if (
          distance(hop, e.home) > 1.75 ||
          players.some((p) => distance(p, hop) < distance(p, e) && distance(p, hop) < 0.86)
        )
          continue;
        if (approach(zone, e, hop, 1.6, 0.35)) break;
      }
      e.wait = now + 1500;
      e.destination = null;
      return;
    }
  }
  if (e.wait > now) return;
  if (!e.destination) {
    const a = e.home.angle + e.course++ * 2.39;
    const r = creatures[e.name].roam;
    e.destination = { x: e.home.x + r * Math.sin(a), z: e.home.z + r * Math.cos(a) };
  }
  const pace = ['Tuft hare', 'Mooncrest hare'].includes(e.name) ? 1.45 : 0.82;
  if (approach(zone, e, e.destination, pace, 0.35)) {
    e.destination = null;
    e.wait = now + 1250 + ((e.id + e.course) % 4) * 500;
  }
}

function retreat(e, players, now) {
  for (const p of players) if (p.target === e.id) p.target = null;
  e.phase = 'return';
  e.threat.clear();
  e.chaseAt = e.tauntUntil = 0;
  if (e.hp < creatures[e.name].hp) e.healAt = now + RECOVERY_MS;
  e.focus = e.watch = e.chain = null;
  e.root = e.swing = e.tollEnd = 0;
  e.returnAt = now;
}

// Use absolute deadlines so empty fields and a suspended company catch up in one step.
function recover(e, now) {
  if (!e.healAt || now < e.healAt) return;
  const max = creatures[e.name].hp;
  const steps = 1 + Math.floor((now - e.healAt) / RECOVERY_MS);
  e.hp = Math.min(max, e.hp + steps * Math.ceil(max / 5));
  e.healAt = e.hp === max ? 0 : e.healAt + steps * RECOVERY_MS;
}

// A defeat keeps the fight live even for a nearby healer. On a voluntary
// departure only another engaged courier inherits the pursuit.
function lostCourier(e, players, now, defeated) {
  e.threat.delete(e.focus);
  e.tauntUntil = 0;
  const next =
    challenger(e, players, now) ||
    players
      .filter((p) => (defeated || p.target === e.id) && distance(e, p) <= rewardRadius)
      .sort((a, b) => distance(e, a) - distance(e, b) || a.id - b.id)[0];
  if (!next) return retreat(e, players, now);
  e.focus = next.id;
  e.stalled = 0;
  return next;
}

function returnHome(zone, e, now) {
  // Retrace recorded free positions around cover, then walk from the patrol to its centre.
  const waypoint = e.trail.at(-1) || e.home;
  const reached = approach(zone, e, waypoint, 4.6, 0.35);
  if (reached && e.trail.length) {
    e.trail.pop();
    return;
  }
  if (reached || now - e.returnAt > 20000) {
    Object.assign(e, e.home, { phase: 'roam', wait: now + 1500, passiveUntil: now + 2500, trail: [] });
  }
}

function watch(zone, e, players, now) {
  if (e.phase === 'notice') {
    const p = players.find((p) => p.id === e.watch);
    if (!p || !senses(zone, e, p, now)) {
      e.phase = 'roam';
      e.watch = null;
    } else if (now >= e.commit) pursue(e, p.id);
    return;
  }
  const seen = players
    .filter((p) => senses(zone, e, p, now))
    .sort((a, b) => distance(a, e) - distance(b, e) || a.id - b.id)[0];
  if (seen) {
    e.watch = seen.id;
    e.phase = 'notice';
    e.commit = now + 1000;
  } else wander(zone, e, players, now);
}

function trailStep(zone, e, point, speed, steer = false) {
  const before = { x: e.x, z: e.z };
  approach(zone, e, point, speed, 0.35, steer);
  if (distance(before, e) > 0.01) {
    e.trail.push(before);
    if (e.trail.length > 56) e.trail.shift();
  }
}

// Called only for the current field's members. Damage and defeat belong to World.
function updateEnemy(zone, e, players, now, strike) {
  recover(e, now);
  if (e.phase === 'return') return returnHome(zone, e, now);
  if (e.phase === 'roam' || e.phase === 'notice') return watch(zone, e, players, now);
  let target =
    players.find((p) => p.id === e.focus && distance(e, p) <= PURSUIT_RANGE) ||
    lostCourier(e, players, now, false);
  if (!target) return;
  if (e.phase === 'toll') {
    if (now < e.tollEnd) return;
    // The note travels through cover. Only positions at the instant it sounds
    // matter, including people outside the initial engagement.
    const { radius } = creatures[e.name].pulse;
    for (const p of players) if (distance(e, p) <= radius) strike(p, true);
    if (e.phase === 'return') return;
    e.tollEnd = 0;
    e.phase = 'pursue';
    e.swing = now + 1250;
    return;
  }
  if (now >= e.tauntUntil) {
    target = challenger(e, players, now, target);
    if (target.id !== e.focus) {
      e.focus = target.id;
      e.stalled = 0;
    }
  }
  const spec = creatures[e.name];
  e.chaseAt ||= now + 1500;
  e.angle = turn(e, target);
  const range = distance(target, e);
  if (range > 2.25 || !clearLine(zone, e, target)) {
    e.phase = 'pursue';
    if (e.root > now) return;
    const pace = now >= e.chaseAt ? CHASE_SPEED : spec.speed;
    const speed = range > 2.25 ? Math.min(pace, ((range - spec.space) * 1000) / TICK_MS) : pace;
    trailStep(zone, e, target, speed, true);
    if (distance(e, target) >= range - 0.03) e.stalled = (e.stalled || 0) + 1;
    else e.stalled = 0;
    if (e.stalled >= 40) {
      e.stalled = 0;
      return retreat(e, players, now);
    }
    // A runner moves another 1.5 m before the next tick. Resolve contact now.
    if (distance(e, target) > 2.25 || !clearLine(zone, e, target)) return;
    e.angle = turn(e, target);
  }
  e.phase = 'strike';
  // Make room for the next lunge if a courier came to a stop inside the animal.
  const gap = spec.space;
  if (range < gap && !(e.root > now)) {
    const back = { x: target.x - Math.sin(e.angle) * gap, z: target.z - Math.cos(e.angle) * gap };
    trailStep(zone, e, back, 3.9);
    e.angle = turn(e, target);
  }
  e.stalled = 0;
  if (now >= e.swing) {
    const stage = spec.fury ? spec.pulse.at.filter((hp) => e.hp <= hp).length : 0;
    e.swing = now + (spec.fury?.[stage] ?? 2000);
    strike(target);
  }
}

module.exports = {
  threat,
  recordDamage,
  recover,
  RECOVERY_MS,
  lostCourier,
  createEnemy,
  scheduleRespawn,
  respawnEnemy,
  pursue,
  updateEnemy,
  residents,
  senses,
  TICK_MS
};
