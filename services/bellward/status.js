// One timed entry per kind and strength. A shorter, stronger guard can
// expire to reveal an older one without extending either deadline.
const statusLimits = {
  guard: { min: 3, max: 6, seconds: 8 },
  haste: { min: 2, max: 2, seconds: 6 },
  attackUp: { min: 2, max: 2, seconds: 5 },
  attackDown: { min: 1, max: 4, seconds: 8 },
  poison: { min: 1, max: 4, seconds: 8 },
  ward: { min: 25, max: 25, seconds: 120 }
};
const POISON_INTERVAL_MS = 2000;

function active(p, id, now) {
  let best;
  for (const status of p.statuses) {
    if (status.id !== id || status.until <= now) continue;
    if (!best || best.magnitude < status.magnitude) best = status;
  }
  return best;
}

const strength = (p, id, now) => active(p, id, now)?.magnitude || 0;

function resistance(p, base, now) {
  return Math.min(60, base + strength(p, 'ward', now));
}

function applyStatus(p, { id, magnitude, seconds }, now, resist = 0) {
  const remaining = 100 - resist;
  const value = Math.max(1, Math.floor((magnitude * remaining) / 100));
  const until = now + Math.round((seconds * 1000 * remaining) / 100);
  if (id === 'poison' && !active(p, id, now)) p.poisonAt = now + 1000;
  const prior = p.statuses.find((s) => s.id === id && s.magnitude === value);
  if (prior) prior.until = Math.max(prior.until, until);
  else p.statuses.push({ id, magnitude: value, until });
}

function tickStatuses(p, now) {
  if (!p.statuses.length) return 0;
  p.statuses = p.statuses.filter((s) => s.until > now);
  const poison = strength(p, 'poison', now);
  // Never accumulate damage while offline or kill a courier after escape.
  if (!poison) {
    delete p.poisonAt;
  } else if (now >= p.poisonAt) {
    const damage = Math.min(p.hp - 1, poison);
    p.hp -= damage;
    p.poisonAt = now + POISON_INTERVAL_MS;
    return damage;
  }
  return 0;
}

function attackPower(p, base, now) {
  return Math.max(1, base + strength(p, 'attackUp', now) - strength(p, 'attackDown', now));
}

function statusView(p, now) {
  const rows = [];
  for (const id of Object.keys(statusLimits)) {
    const effect = active(p, id, now);
    if (effect)
      rows.push({ id, magnitude: effect.magnitude, seconds: Math.ceil((effect.until - now) / 1000) });
  }
  return rows;
}

module.exports = {
  applyStatus,
  attackPower,
  strength,
  resistance,
  statusView,
  tickStatuses,
  statusLimits,
  POISON_INTERVAL_MS
};
