// Bosses use the ordinary enemy collision and loot paths. A cast belongs to the
// enemy, so killing it cancels any warning and the attack it would have fired.
import { CFG, ENEMIES } from "./config.js";
import { Enemy } from "./entities.js";
import { clamp, rgba, segDist, TWO_PI } from "./util.js";
import { drawSprite } from "./boss-sprites.js";
import { preparePattern, advancePattern, drawPattern, transposePattern } from "./patterns.js";

export const GUARD = 4;

const base = ENEMIES.dread;
const DREAD = { ...base, hint: "Dodge the fiery volleys", cue: "emberIntro" };
const FROST = { ...base, id: "frostwing", name: "Frostwing", speed: 146, color: "#53eaff",
  hint: "Escape the marked circles", cue: "frostIntro" };
const VOID = { ...base, id: "voidseer", name: "Voidseer", speed: 108, color: "#c787ff",
  hint: "Slip between the beams", cue: "voidIntro" };
const THORN = { ...base, id: "thornmaw", name: "Thornmaw", speed: 82, color: "#64f397",
  hint: "Step inside or outside the rings", cue: "thornIntro" };
const SUN = { ...base, id: "sunclaw", name: "Sunclaw", speed: 70, color: "#ffbe48",
  hint: "Sidestep the charge", cue: "sunIntro" };
const TIDE = { ...base, id: "tidebell", name: "Tidebell", speed: 88, color: "#57f8e8",
  hint: "Shelter inside a blue bubble", cue: "tideIntro" };
const STORM = { ...base, id: "stormtalon", name: "Stormtalon", speed: 145, color: "#fff36b",
  hint: "Fly through the gap in the storm", cue: "stormIntro" };
const GEAR = { ...base, id: "gearheart", name: "Gearheart", speed: 112, color: "#fba674",
  hint: "Slip between the clock hands", cue: "gearIntro" };
const ASH = { ...base, id: "ashcoil", name: "Ashcoil", speed: 125, color: "#ff4d70",
  hint: "Keep moving ahead of the flames", cue: "ashIntro" };
const bosses = [DREAD, FROST, TIDE, VOID, GEAR, THORN, STORM, SUN, ASH];

export function nextBoss(game) {
  // Even short runs get a different first encounter each time.
  return bosses[((game.meta?.runs ?? 0) + game.bossesSlain) % bosses.length];
}

export function spawnBoss(game) {
  const def = nextBoss(game), { w, h } = game.world, n = game.bossesSlain;
  // Enter on the far side of the arena, already on screen.
  const x = w * (game.player.x < w / 2 ? .78 : .22);
  const y = h * (game.player.y < h / 2 ? .76 : .24);
  const boss = new Enemy(def, x, y, {
    hpScale: 1 + 1.4 * n + .25 * n * n,
    // Marked hits threaten a high-HP build without one-shotting a low-HP one.
    dmgScale: game.player.build.s.maxHp / 100 * (1 + Math.min(n, 8) * .025),
  });
  boss.damage = Math.round(boss.damage);
  boss.guard = GUARD;
  boss.segmentHp = Math.round(boss.maxHp * .1);
  boss.phase = 1;
  boss.cooldown = .85;
  boss.volley = 0;
  game.enemies.push(boss);
  game.shake = Math.min(14, game.shake + 8);
  game.audio.sfx("boss");
  game.particles.ring(x, y, { color: def.color, grow: 145, dur: .75, width: 6 });
  return boss;
}

// Score each marked attack once. A passive block or post-hit grace can save
// health, but only moving clear or timing a dash counts toward breaking guard.
export function bossStrike(game, boss) {
  if (boss.struck || game.player.dodgeTime > 0 || boss.dead) return;
  boss.struck = true;
  game.player.hurt(boss.damage, game);
  if (!boss.guard || boss.guard === GUARD) return;
  boss.guard++;
  boss.hp += boss.segmentHp;
  game.particles.text(clamp(boss.x, 80, game.world.w - 80), boss.y > 110 ? boss.y - 48 : boss.y + 100, "+1 GUARD", "#ff9b86", 19, true);
  game.particles.ring(boss.x, boss.y, { r: 95, grow: -42, dur: .4, width: 5, color: "#ff9b86" });
}

function finishAttack(game, boss) {
  if (boss.struck || !boss.guard) return;
  boss.guard--;
  boss.hp = Math.max(0, boss.hp - boss.segmentHp);
  if (!boss.hp) boss.dead = true;
  const broken = !boss.guard, color = broken ? "#88fffa" : "#ffdc6f";
  const p = game.player;
  game.particles.text(clamp(p.x, 105, game.world.w - 105), p.y > 110 ? p.y - 42 : p.y + 90, broken ? "GUARD BREAK" : "EVADE", color, broken ? 24 : 20, true);
  game.particles.ring(p.x, p.y, { color, r: 22, grow: 46, dur: .35, width: 3, rays: 8 });
  game.particles.ring(boss.x, boss.y, { color, r: 60, grow: broken ? 130 : 48, dur: .48, width: 5 });
  game.particles.burst(boss.x, boss.y, { color, count: broken ? 48 : 20, speed: [150, 460], life: [.3, .7] });
  game.audio.sfx(broken ? "breakGuard" : "evade");
}

export function transposeBoss(boss, transpose) {
  const { cast, rush } = boss;
  if (cast?.angles) cast.angles = cast.angles.map(a => Math.PI / 2 - a);
  cast?.zones?.forEach(transpose);
  const lanes = cast?.lanes ?? boss.beams?.lanes;
  if (lanes) for (const lane of lanes) lane.axis = lane.axis === "x" ? "y" : "x";
  if (cast?.target) transpose(cast.target);
  if (rush) { transpose(rush.from); transpose(rush.target); }
  if (cast) transposePattern(cast, transpose);
}

function chargeTarget(boss, player, world) {
  // Aim along the wall when the player hugs an edge. A ray aimed outside
  // the boss's play area could otherwise end before it reaches the player.
  const x = clamp(player.x, boss.radius, world.w - boss.radius);
  const y = clamp(player.y, boss.radius, world.h - boss.radius);
  const angle = Math.atan2(y - boss.y, x - boss.x);
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const toEdge = (pos, dir, limit) => dir === 0 ? Infinity :
    ((dir > 0 ? limit - boss.radius : boss.radius) - pos) / dir;
  const distance = Math.max(0, Math.min(toEdge(boss.x, dx, world.w), toEdge(boss.y, dy, world.h)));
  return { x: boss.x + dx * distance, y: boss.y + dy * distance };
}

function prepare(boss, player, world) {
  const enraged = boss.phase === 2;
  const duration = enraged ? .85 : 1.05;
  const cast = { duration, enraged };
  boss.struck = false;
  if (boss.def === DREAD) {
    // Lock in the aim. The player can sidestep, dash or thread the gaps.
    const aim = Math.atan2(player.y - boss.y, player.x - boss.x);
    const radial = enraged && boss.volley % 2 === 1;
    const count = radial ? 12 : enraged ? 5 : 3;
    cast.angles = Array.from({ length: count }, (_, i) =>
      aim + (i - Math.floor(count / 2)) * (radial ? TWO_PI / count : .34));
  } else if (boss.def === FROST) {
    const { x, y } = player;
    cast.zones = [{ x, y }];
    cast.radius = 68;
    if (enraged) {
      const a = Math.PI / 4 * boss.volley;
      for (const d of [-145, 145]) cast.zones.push({ x: x + d * Math.cos(a), y: y + d * Math.sin(a) });
    }
  } else if (boss.def === VOID) {
    const axes = enraged ? ["x", "y"] : [boss.volley % 2 ? "y" : "x"];
    cast.width = 52;
    cast.lanes = axes.flatMap(axis => [-174, 0, 174].map(offset => ({ axis, pos: player[axis] + offset })));
  } else if (boss.def === THORN) {
    const radius = Math.max(38, Math.hypot(player.x - boss.x, player.y - boss.y));
    cast.width = 76;
    cast.rings = [radius];
    if (enraged) cast.rings.push(radius > 245 ? radius - 155 : radius + 155);
  } else if (boss.def === SUN) {
    cast.target = chargeTarget(boss, player, world);
    cast.width = 2 * (boss.radius + player.radius);
  } else {
    preparePattern(cast, boss, player, world);
  }
  cast.left = cast.duration;
  boss.volley++;
  return cast;
}

function volley(game, boss, angles, speed) {
  const { x, y } = boss;
  // Wait for the entire volley, including the aimed projectile, before
  // awarding a dodge. Boss shots have priority over ambient projectiles.
  boss.salvo = [];
  const life = Math.hypot(game.world.w, game.world.h) / speed + .1;
  for (const a of angles) {
    if (game.enemyShots.length >= CFG.enemyShotsMax) game.enemyShots.shift();
    const shot = { x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      r: 9, owner: boss, damage: boss.damage, life, dead: false };
    boss.salvo.push(shot);
    game.enemyShots.push(shot);
  }
  game.particles.burst(x, y, { count: 16, color: boss.def.color, speed: [180, 430] });
}

function release(game, boss) {
  const { x, y, cast } = boss, p = game.player;
  if (cast.angles) {
    volley(game, boss, cast.angles, cast.enraged ? 570 : 480);
  } else if (cast.zones) {
    for (const zone of cast.zones) {
      if (Math.hypot(p.x - zone.x, p.y - zone.y) < cast.radius) bossStrike(game, boss);
      game.particles.ring(zone.x, zone.y, { color: "#bdffff", r: cast.radius, grow: 18, dur: .35, width: 8 });
      game.particles.burst(zone.x, zone.y, { color: boss.def.color, count: 28, speed: [110, 270], life: [.25, .6] });
    }
  } else if (cast.lanes) {
    if (cast.lanes.some(lane => Math.abs(p[lane.axis] - lane.pos) <= cast.width / 2)) bossStrike(game, boss);
    boss.beams = { lanes: cast.lanes, width: cast.width, left: .24 };
  } else if (cast.rings) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (cast.rings.some(radius => Math.abs(d - radius) <= cast.width / 2)) bossStrike(game, boss);
    for (const radius of cast.rings) {
      for (const offset of [-24, 0, 24]) {
        game.particles.ring(x, y, { color: offset ? boss.def.color : "#ff69be", r: radius + offset, grow: 12, dur: .38, width: 12 });
      }
      for (let i = 0; i < 28; i++) {
        const angle = TWO_PI * i / 28;
        game.particles.burst(x + radius * Math.cos(angle), y + radius * Math.sin(angle),
          { count: 2, color: boss.def.color, speed: [45, 120], life: [.2, .4] });
      }
    }
  } else if (cast.target) {
    boss.rush = { from: { x, y }, target: cast.target, enraged: cast.enraged, progress: 0 };
  }
  game.audio.sfx("pulse");
  if (!boss.rush && !boss.salvo) finishAttack(game, boss);
  boss.cast = null;
  boss.cooldown = boss.phase === 1 ? 1.85 : 1.35;
}

function charge(game, boss, dt) {
  const rush = boss.rush, { from, target, enraged } = rush;
  rush.progress = Math.min(1, rush.progress + dt / (enraged ? .42 : .55));
  const dx = target.x - from.x, dy = target.y - from.y;
  const prevX = boss.x, prevY = boss.y, p = game.player;
  boss.x = from.x + dx * rush.progress;
  boss.y = from.y + dy * rush.progress;
  if (segDist(p.x, p.y, prevX, prevY, boss.x, boss.y) < boss.radius + p.radius) bossStrike(game, boss);
  game.particles.sparkTrail(boss.x, boss.y, Math.atan2(dy, dx), boss.def.color, 3);
  if (rush.progress < 1) return;
  game.particles.ring(boss.x, boss.y, { color: boss.def.color, grow: 112, dur: .4, width: 6 });
  if (enraged) volley(game, boss, Array.from({ length: 14 }, (_, i) => TWO_PI * i / 14), 470);
  else finishAttack(game, boss);
  boss.rush = null;
}

export function updateBoss(game, dt) {
  const boss = game.enemies.find(e => e.boss);
  if (!boss || boss.dead) return;
  const p = game.player;
  if (boss.def === SUN) {
    boss.x = clamp(boss.x, boss.radius, game.world.w - boss.radius);
    boss.y = clamp(boss.y, boss.radius, game.world.h - boss.radius);
  }
  if (boss.salvo && boss.salvo.every(shot => shot.dead)) {
    boss.salvo = null;
    finishAttack(game, boss);
    if (boss.dead) return;
  }
  if (boss.phase === 1 && boss.hp <= boss.maxHp / 2) {
    boss.phase = 2;
    boss.cooldown = Math.min(1.35, boss.cooldown);
    game.audio.sfx("boss");
    game.particles.ring(boss.x, boss.y, { color: boss.def.color, grow: 180, dur: .55, width: 6 });
    game.particles.text(boss.x, boss.y - boss.radius, "PHASE II", "#ffad9f", 17);
  }

  if (boss.beams && (boss.beams.left -= dt) <= 0) boss.beams = null;
  if (boss.rush) {
    charge(game, boss, dt);
    return;
  }
  if (boss.cast) {
    boss.cast.left = Math.max(0, boss.cast.left - dt);
    if (advancePattern(game, boss.cast)) bossStrike(game, boss);
    if (boss.cast.left <= 0) release(game, boss);
    return;
  }
  boss.cooldown -= dt;
  if (boss.cooldown <= 0 && !boss.salvo) {
    boss.cast = prepare(boss, p, game.world);
    boss.speed = 0;
    game.audio.sfx("deny");
    return;
  }
  // Enemy.update provides pursuit. Ranged bosses circle at different distances.
  boss.speed = boss.baseSpeed * (boss.phase === 2 ? 1.25 : 1);
  const range = boss.def === VOID || boss.def === TIDE ? 325 :
    boss.def === FROST || boss.def === STORM || boss.def === GEAR ? 235 : 100;
  if (range && Math.hypot(p.x - boss.x, p.y - boss.y) < range) {
    const step = boss.speed * boss.slow * dt * (boss.def === VOID ? -1 : 1);
    boss.speed = 0;
    boss.x = clamp(boss.x - Math.sin(boss.aim) * step, boss.radius, game.world.w - boss.radius);
    boss.y = clamp(boss.y + Math.cos(boss.aim) * step, boss.radius, game.world.h - boss.radius);
  }
}

export function defeatBoss(game, boss) {
  game.bossesSlain++;
  game.enemyShots.length = 0;
  const p = game.player;
  if (p.hp > 0) {
    p.heal(p.build.s.maxHp * .35);
    p.iframes = Math.max(p.iframes, 1.25);
  }
  game.audio.sfx("combo");
  game.ui?.toast(`<span class="g">${boss.def.name} defeated</span> · Health restored`);
  game.particles.ring(p.x, p.y, { color: "#84ffda", grow: 105, dur: .6, width: 5 });
  for (const [color, grow] of [[boss.def.color, 220], ["#ffbe56", 135], ["#fff5db", 80]]) {
    game.particles.burst(boss.x, boss.y, { color, count: 26, speed: [160, 600], life: [.5, 1.3], drag: 2 });
    game.particles.ring(boss.x, boss.y, { color, r: 15, grow, dur: .65, width: 6 });
  }
}

const HAZARD = "#ff365e";

// Draw along the local X axis. Lanes and charges use the same boundaries
// for the warning, the impact and the collision test.
function stripe(ctx, length, width, k, impact = false) {
  ctx.fillStyle = impact ? "#a333ff" : rgba(HAZARD, .16 + .16 * k);
  ctx.fillRect(0, -width / 2, length, width);
  ctx.fillStyle = impact ? "#f9c5ff" : HAZARD;
  for (const side of [-1, 1]) ctx.fillRect(0, side * width / 2 - 1.5, length, 3);
  if (impact) {
    ctx.fillStyle = "#fffaff";
    ctx.fillRect(0, -width / 5, length, width * .4);
    return;
  }
  ctx.strokeStyle = "#ffecd0";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 60 * (2 * k % 1); x < length - 10; x += 60) {
    ctx.moveTo(x, -9); ctx.lineTo(x + 9, 0); ctx.lineTo(x, 9);
  }
  ctx.stroke();
}

function drawLanes(ctx, world, pattern, k, impact) {
  for (const { axis, pos } of pattern.lanes) {
    ctx.save();
    if (axis === "x") { ctx.translate(pos, 0); ctx.rotate(Math.PI / 2); }
    else ctx.translate(0, pos);
    stripe(ctx, axis === "x" ? world.h : world.w, pattern.width, k, impact);
    ctx.restore();
  }
}

function drawThorns(ctx, radius, width, k) {
  ctx.strokeStyle = rgba(HAZARD, .16 + k * .18);
  ctx.lineWidth = width;
  ctx.beginPath(); ctx.arc(0, 0, radius, 0, TWO_PI); ctx.stroke();
  ctx.strokeStyle = HAZARD;
  ctx.lineWidth = 3;
  for (const r of [radius - width / 2, radius + width / 2]) {
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TWO_PI); ctx.stroke();
  }
  ctx.fillStyle = "#ffdab8";
  const count = Math.ceil(TWO_PI * radius / 44);
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    ctx.rotate(TWO_PI / count);
    const start = radius - width / 2;
    ctx.moveTo(start, -6); ctx.lineTo(start + 8 + (width - 8) * k, 0); ctx.lineTo(start, 6);
  }
  ctx.fill();
}

export function drawWarnings(ctx, game) {
  const boss = game.enemies.find(e => e.boss);
  if (boss?.beams) {
    ctx.save();
    ctx.globalAlpha = boss.beams.left / .24;
    drawLanes(ctx, game.world, boss.beams, 1, true);
    ctx.restore();
  }
  if (!boss?.cast) return;
  const { cast } = boss;
  const k = 1 - cast.left / cast.duration;
  ctx.save();
  if (cast.angles) {
    ctx.translate(boss.x, boss.y);
    const length = Math.hypot(game.world.w, game.world.h);
    for (const a of cast.angles) {
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = rgba(HAZARD, .15 + k * .12);
      ctx.fillRect(44, -13, length, 26);
      ctx.fillStyle = HAZARD;
      ctx.fillRect(44, -2, length, 4);
      ctx.strokeStyle = rgba("#ffe3bc", .7 + k * .3);
      ctx.lineWidth = 3;
      for (let x = 66 + 58 * (k * 2 % 1); x < length; x += 58) {
        ctx.beginPath();
        ctx.moveTo(x, -6); ctx.lineTo(x + 6, 0); ctx.lineTo(x, 6); ctx.stroke();
      }
      ctx.restore();
    }
  } else if (cast.lanes) {
    drawLanes(ctx, game.world, cast, k, false);
  } else if (cast.rings) {
    ctx.translate(boss.x, boss.y);
    for (const radius of cast.rings) drawThorns(ctx, radius, cast.width, k);
  } else if (cast.target) {
    const dx = cast.target.x - boss.x, dy = cast.target.y - boss.y;
    ctx.translate(boss.x, boss.y);
    ctx.rotate(Math.atan2(dy, dx));
    const length = Math.hypot(dx, dy);
    stripe(ctx, length, cast.width, k);
    ctx.fillStyle = rgba("#ffcf65", .3);
    ctx.fillRect(0, -cast.width / 2, length * k, cast.width);
  } else if (cast.zones) {
    for (const { x, y } of cast.zones) {
      ctx.fillStyle = rgba(HAZARD, .12 + .18 * k);
      ctx.strokeStyle = HAZARD;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, cast.radius, 0, TWO_PI); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#fff1cb";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, cast.radius * (1 - k), 0, TWO_PI); ctx.stroke();
      ctx.fillStyle = "#ffdee0";
      ctx.fillRect(x - 3, y - 13, 6, 16);
      ctx.fillRect(x - 3, y + 7, 6, 6);
    }
  } else {
    drawPattern(ctx, game.world, cast);
  }
  ctx.restore();
}

export function drawBoss(ctx, boss) {
  const ice = boss.def === FROST;
  const t = boss.t, color = boss.def.color;
  const k = boss.cast ? 1 - boss.cast.left / boss.cast.duration : 0;
  ctx.save();
  ctx.translate(boss.x, boss.y + 3 * Math.sin(t * 3.7));
  const r = 94 + 12 * Math.sin(t * 3) + 15 * boss.phase;
  const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, r);
  glow.addColorStop(0, rgba(color, .55 + .4 * k));
  glow.addColorStop(.55, rgba(color, .18 + .2 * k));
  glow.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(-r, -r, r * 2, r * 2);

  // The four gold arcs mirror the protected sections of the health bar.
  if (boss.guard) {
    ctx.save();
    ctx.rotate(-Math.PI / 4);
    ctx.strokeStyle = "#ffda68";
    ctx.lineWidth = boss.fullyGuarded ? 5 : 2;
    for (let i = 0; i < boss.guard; i++) {
      ctx.beginPath(); ctx.arc(0, 0, 74, .14, Math.PI / 2 - .14); ctx.stroke();
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = "#fff5ae"; ctx.fillRect(70, -4, 8, 8);
    }
    ctx.restore();
  }
  if (boss.phase === 2 || k > 0) {
    ctx.save();
    ctx.rotate(t);
    ctx.strokeStyle = rgba(k ? HAZARD : color, .55 + k * .45);
    ctx.fillStyle = "#fff2ba";
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      const orbit = 68 - k * 16;
      ctx.beginPath(); ctx.arc(0, 0, orbit, .11, .68); ctx.stroke();
      ctx.fillRect(orbit - 3, -3, 6, 6);
    }
    ctx.restore();
  }
  if (boss.def === VOID) {
    ctx.save();
    ctx.rotate(-t * .66);
    ctx.strokeStyle = "#ffce68";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 53, 0, TWO_PI); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = "#d17aff";
      ctx.beginPath(); ctx.moveTo(42, 0); ctx.lineTo(54, -7);
      ctx.lineTo(66, 0); ctx.lineTo(54, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff4ef"; ctx.fillRect(51, -2, 6, 4);
    }
    ctx.restore();
  }
  if (boss.def === THORN) ctx.rotate(.15 * Math.sin(t * 2) + k * .3);
  if (boss.def === SUN) ctx.rotate(.12 * Math.sin(t * (boss.rush ? 27 : 4)));
  if (boss.def === TIDE) ctx.scale(1 + .06 * Math.sin(t * 4), 1 - .06 * Math.sin(t * 4));
  if (boss.def === STORM) ctx.scale(1 + .09 * Math.sin(t * 8), 1);
  if (boss.def === GEAR) ctx.rotate(Math.round(Math.sin(t * 2)) * .09);
  if (boss.def === ASH) ctx.rotate(.14 * Math.sin(t * 3));
  ctx.scale(ice ? 3 + .36 * Math.sin(t * 7) : 3, 3);
  drawSprite(ctx, boss.def.id, .18 * boss.hitFlash + .15 * k);
  ctx.restore();
}
