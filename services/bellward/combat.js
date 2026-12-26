const { zones, creatures } = require('./catalog');
const { rules, stats, level, maxHp, build } = require('./inventory');
const { distance, clearLine, targetRange } = require('../../multiplayer/bellward/js/field');
const { pursue } = require('./actors');

const alive = (e) => e && e.hp > 0 && e.phase !== 'return';
const sameField = (p, other) => p === other || (p.zone === other.zone && !zones[p.zone].private);
const learned = (p) => rules.abilities(p.job, build(p).first).filter((ability) => ability.at <= level(p));
const readyAt = (p, id) => Math.max(p.recast, p.cooldowns[p.job + '/' + id] || 0);

function effects(p, now) {
  const guard = Math.max(
    0,
    ...Object.keys(p.guards)
      .filter((strength) => p.guards[strength] > now)
      .map(Number)
  );
  return { guard, haste: p.haste > now };
}

function cooldowns(p, now) {
  return Object.fromEntries(
    learned(p).map(({ id }) => [id, Math.max(0, Math.ceil((readyAt(p, id) - now) / 1000))])
  );
}

function restore(world, p, ally, amount, now) {
  const gain = Math.min(maxHp(ally) - ally.hp, amount);
  if (gain <= 0) return;
  ally.hp += gain;
  world.event(p.zone, p.id, 'heal', now, ally.id, gain);
}

function splash(world, p, enemy, damage, now, skill) {
  for (const other of world.foes[p.zone]) {
    if (
      other !== enemy &&
      alive(other) &&
      other.phase !== 'toll' &&
      distance(other, enemy) <= 5 &&
      distance(p, other) <= 12 &&
      clearLine(zones[p.zone], enemy, other)
    ) {
      if (!other.focus) pursue(other, p.id);
      const dealt = rules.damage(damage, skill.element, creatures[other.name]);
      world.hit(p, other, dealt, now, 'splash', skill, enemy.key);
    }
  }
}

function cast(world, p, enemy, art, now) {
  const { potency, healing } = stats(p);
  p.mp -= art.mp;
  p.cooldowns[p.job + '/' + art.id] = now + art.seconds * 1000;
  p.recast = now + 1250;
  p.message = art.name;
  const end = now + (art.duration || 0) * 1000;
  for (const ally of world.party) {
    if (p !== ally && (!art.radius || !sameField(p, ally) || distance(p, ally) > art.radius)) continue;
    if (art.heal) restore(world, p, ally, art.heal + healing, now);
    if (art.guard) ally.guards[art.guard] = Math.max(ally.guards[art.guard] || 0, end);
    if (art.haste) ally.haste = Math.max(ally.haste, end);
  }
  if (!enemy) {
    world.event(p.zone, p.id, art.cue, now, undefined, undefined, { skill: art.id });
    return;
  }
  if (art.taunt) pursue(enemy, p.id);
  if (art.root) enemy.root = Math.max(enemy.root, now + art.root * 1000);
  if (art.splash) splash(world, p, enemy, art.splash + potency, now, art);
  const combo = enemy.chain?.until > now && enemy.chain.id !== p.id;
  if (combo) p.message += ' · Resonance +12';
  enemy.chain = { id: p.id, until: now + (art.chainSeconds ?? 3) * 1000 };
  const before = enemy.hp;
  const dealt = rules.damage(art.damage + potency, art.element, creatures[enemy.name]);
  world.hit(p, enemy, dealt + (combo ? 12 : 0), now, art.cue, art);
  // Overkill and a boss’s braced thresholds cannot supply extra health.
  if (art.drain) restore(world, p, p, Math.min(art.drain + healing, before - enemy.hp), now);
}

function engage(world, p, input, now) {
  const enemies = world.foes[p.zone];
  const attacking = input.action === 'attack';
  if (attacking && p.target !== null && (!input.target || input.target === enemies[p.target]?.key)) {
    p.target = null;
    p.message = 'Disengaged';
    return;
  }
  const art = !attacking && learned(p).find((a) => a.id === input.action);
  if (!attacking && !art) {
    p.message = 'That ability is locked for this job.';
    return;
  }
  if (art && readyAt(p, art.id) > now) {
    p.message = 'Ability recharging';
    return;
  }
  if (art && p.mp < art.mp) {
    p.message = art.name + ' needs ' + art.mp + ' MP. Rest outside combat or drink Ether.';
    return;
  }
  if (art?.support) return cast(world, p, null, art, now);
  const reach = stats(p).range;
  const selectable = (e) =>
    alive(e) && distance(p, e) <= (attacking ? targetRange : reach) && clearLine(zones[p.zone], p, e);
  const enemy = input.target
    ? enemies.find((e) => e.key === input.target && selectable(e))
    : enemies.filter(selectable).sort((a, b) => distance(p, a) - distance(p, b))[0];
  // Refrain always heals and can only add damage to an existing engagement.
  if (art?.refrain && (!enemy?.focus || enemy.phase === 'toll')) return cast(world, p, null, art, now);
  if (!enemy) {
    p.message = 'No clear target in reach.';
    return;
  }
  p.target = enemy.id;
  if (attacking && distance(p, enemy) > reach) {
    p.message = 'Auto-attack · ' + enemy.name;
    return;
  }
  if (enemy.phase === 'toll') {
    p.message = enemy.name + ' is braced. Step outside the gold ring.';
    return;
  }
  if (!enemy.focus) pursue(enemy, p.id);
  p.message = 'Attacking ' + enemy.name;
  if (art) cast(world, p, enemy, art, now);
}

// A burst must not kill through a braced note or skip a second threshold.
function applyHit(enemy, damage) {
  const before = enemy.hp;
  const pulse = creatures[enemy.name].pulse;
  const crossed = pulse?.at.find((hp) => before > hp && before - damage <= hp);
  enemy.hp = Math.max(crossed || 0, before - damage);
  return { damage: before - enemy.hp, pulse: crossed ? pulse : null };
}

module.exports = { alive, sameField, effects, cooldowns, engage, applyHit };
