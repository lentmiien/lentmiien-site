// Extended boss warnings. Rendering and collision read the same geometry,
// including the current position of a moving wall or a delayed fire strike.
import { clamp, rgba, TWO_PI } from "./util.js";

const RED = "#ff365e", BLUE = "#76fbff";

function shelters(boss, player, world, radius) {
  // Search a ring within walking distance. Prefer bubbles clear of the
  // boss, and keep at least one accessible even in the corners.
  const options = [];
  for (let i = 0; i < 16; i++) {
    const a = (boss.volley * 5 + i) * TWO_PI / 16;
    const x = player.x + 180 * Math.cos(a), y = player.y + 180 * Math.sin(a);
    if (x < radius || x > world.w - radius || y < radius || y > world.h - radius) continue;
    options.push({ x, y, clearance: Math.hypot(x - boss.x, y - boss.y) });
  }
  const first = options.find(o => o.clearance > 170) ||
    options.reduce((best, o) => o.clearance > best.clearance ? o : best);
  const other = options.find(o => o.clearance > 135 && Math.hypot(o.x - first.x, o.y - first.y) > 245);
  return other ? [first, other] : [first];
}

export function preparePattern(cast, boss, player, world) {
  const { enraged } = cast;
  const { x, y } = player;
  switch (boss.def.id) {
    case "tidebell": {
      cast.duration = enraged ? 1.35 : 1.65;
      cast.radius = enraged ? 72 : 94;
      cast.bubbles = shelters(boss, player, world, cast.radius);
      if (enraged) cast.bubbles.length = 1;
      break;
    }
    case "stormtalon": {
      const vertical = enraged && boss.volley % 2 === 1;
      const across = vertical ? world.w : world.h;
      const length = vertical ? world.h : world.w;
      const start = (vertical ? y : x) < length / 2 ? length + 20 : -20;
      const side = vertical ? x : y;
      const gap = side + (side < across / 2 ? 156 : -156);
      const travel = enraged ? .93 : 1.22;
      cast.duration = travel + (enraged ? .7 : .9);
      cast.wall = { vertical, length, across, start, pos: start, gap, halfGap: enraged ? 65 : 88, travel };
      break;
    }
    case "gearheart": {
      cast.duration = enraged ? 1.2 : 1.48;
      const count = enraged ? 4 : 3;
      const angle = boss.volley * Math.PI / 8;
      const turn = (boss.volley % 2 ? -1 : 1) * Math.PI / count;
      cast.clock = { x, y, count, angle, turn, halfWidth: 27 };
      break;
    }
    case "ashcoil": {
      const count = enraged ? 6 : 4, interval = enraged ? .25 : .32, delay = enraged ? .65 : .82;
      cast.duration = delay + (count - 1) * interval;
      cast.radius = enraged ? 68 : 58;
      cast.trail = { count, interval, delay, marks: [{ x, y, time: delay }] };
      break;
    }
  }
}

export function transposePattern(cast, transpose) {
  cast.bubbles?.forEach(transpose);
  cast.trail?.marks.forEach(transpose);
  if (cast.wall) cast.wall.vertical = !cast.wall.vertical;
  if (cast.clock) {
    transpose(cast.clock);
    cast.clock.angle = Math.PI / 2 - cast.clock.angle;
    cast.clock.turn *= -1;
  }
}

export function advancePattern(game, cast) {
  const p = game.player, { wall, bubbles, clock, trail, radius, left } = cast;
  if (wall) {
    const previous = wall.pos;
    const k = 1 - Math.min(1, left / wall.travel);
    wall.pos = wall.start + k * (wall.length - 2 * wall.start);
    const along = wall.vertical ? p.y : p.x, across = wall.vertical ? p.x : p.y;
    return along >= Math.min(previous, wall.pos) - 16 && along <= Math.max(previous, wall.pos) + 16 &&
      Math.abs(across - wall.gap) > wall.halfGap;
  }
  if (trail) {
    const elapsed = cast.duration - left, { marks, interval, delay, count } = trail;
    while (marks.length < count && elapsed >= interval * marks.length) {
      marks.push({ x: p.x, y: p.y, time: delay + interval * marks.length });
    }
    let hit = false;
    for (const mark of marks) {
      if (mark.spent || elapsed < mark.time) continue;
      mark.spent = true;
      hit ||= Math.hypot(p.x - mark.x, p.y - mark.y) <= radius;
      game.particles.burst(mark.x, mark.y, { count: 22, color: "#ff5a2e", speed: [145, 320] });
      game.particles.ring(mark.x, mark.y, { r: radius, grow: 16, width: 9, dur: .32, color: "#ffb030" });
      game.audio.sfx("impact");
    }
    return hit;
  }
  if (left > 0) return false;
  if (bubbles) {
    for (const b of bubbles) {
      game.particles.ring(b.x, b.y, { r: radius, grow: 80, width: 7, dur: .43, color: BLUE, rays: 12 });
      game.particles.burst(b.x, b.y, { count: 16, color: BLUE, speed: [145, 320] });
    }
    return !bubbles.some(b => Math.hypot(p.x - b.x, p.y - b.y) <= radius);
  }
  if (clock) {
    const dx = p.x - clock.x, dy = p.y - clock.y;
    let hit = false;
    for (let i = 0; i < clock.count; i++) {
      const a = clock.angle + i * Math.PI / clock.count;
      const c = Math.cos(a), s = Math.sin(a);
      hit ||= Math.abs(dx * s - dy * c) <= clock.halfWidth;
      for (const side of [-1, 1]) {
        for (let r = 30; r < 1350; r += 30) {
          const x = clock.x + side * r * c, y = clock.y + side * r * s;
          if (x < 0 || y < 0 || x > game.world.w || y > game.world.h) break;
          game.particles.spawn({ x, y, color: "#ffd47d", size: 5, life: .36, vx: c * side * 150, vy: s * side * 150, spark: true });
        }
      }
    }
    return hit;
  }
  return false;
}

function circle(ctx, x, y, r) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TWO_PI);
}

function drawBubbles(ctx, world, cast, k) {
  const r = cast.radius;
  ctx.beginPath(); ctx.rect(0, 0, world.w, world.h);
  for (const b of cast.bubbles) {
    ctx.moveTo(b.x + r, b.y);
    ctx.arc(b.x, b.y, r, 0, TWO_PI);
  }
  ctx.fillStyle = rgba(RED, .09 + .17 * k); ctx.fill("evenodd");
  for (const { x, y } of cast.bubbles) {
    circle(ctx, x, y, r);
    ctx.fillStyle = "#42e8ff49"; ctx.fill();
    ctx.strokeStyle = BLUE; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = "#ddfdff"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r - 9, Math.PI * 1.15, Math.PI * 1.45); ctx.stroke();
    // Inward arrows count down to the surge.
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = BLUE;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      const d = r + 44 * (1 - k);
      ctx.beginPath(); ctx.moveTo(d + 12, -11); ctx.lineTo(d, 0); ctx.lineTo(d + 12, 11); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = "#10324f"; ctx.fillRect(x - 34, y - 16, 68, 32);
    ctx.textAlign = "center"; ctx.font = "28px Jersey, sans-serif";
    ctx.fillStyle = BLUE; ctx.fillText("SAFE", x, y + 9);
  }
}

function drawWall(ctx, wall, k) {
  const { length, across, gap, halfGap, pos, vertical, start } = wall;
  if (vertical) ctx.transform(0, 1, 1, 0, 0, 0);
  const dir = start < 0 ? 1 : -1, remaining = (dir > 0 ? length : 0) - pos;
  ctx.fillStyle = "#48fff125";
  ctx.fillRect(pos, gap - halfGap, remaining, halfGap * 2);
  ctx.fillStyle = BLUE;
  for (const side of [-1, 1]) ctx.fillRect(pos, gap + side * halfGap - 2, remaining, 4);
  for (const [a, b] of [[0, gap - halfGap], [gap + halfGap, across]]) {
    ctx.fillStyle = "#ff365e26"; ctx.fillRect(pos, a, remaining, b - a);
    ctx.fillStyle = RED; ctx.fillRect(pos - 16, a, 32, b - a);
    ctx.strokeStyle = "#fff3a1"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(pos, a);
    for (let y = a; y < b; y += 11) ctx.lineTo(pos + 12 * Math.sin(y + k * 45), y);
    ctx.lineTo(pos, b); ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = "#ffd9ad";
    for (let y = a + 34; y < b; y += 70) {
      for (let x = pos + dir * (32 + k * 260 % 100); dir * x < dir * pos + Math.abs(remaining); x += dir * 100) {
        ctx.beginPath(); ctx.moveTo(x, y - 10); ctx.lineTo(x + dir * 11, y); ctx.lineTo(x, y + 10); ctx.stroke();
      }
    }
  }
}

function drawClock(ctx, clock, cast) {
  const { x, y, angle, turn, count, halfWidth } = clock;
  // Ease to a stop, leaving the final lanes still for half a second.
  const pending = clamp((cast.left - .52) / (cast.duration - .52), 0, 1);
  ctx.translate(x, y);
  ctx.rotate(angle - turn * pending * pending);
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = rgba(RED, .15 + .16 * (1 - pending)); ctx.fillRect(-1350, -halfWidth, 2700, 2 * halfWidth);
    ctx.fillStyle = RED;
    for (const side of [-1, 1]) ctx.fillRect(-1350, side * halfWidth - 1.5, 2700, 3);
    ctx.fillStyle = pending ? "#ffc871" : "#fff6bd";
    ctx.fillRect(-1350, -1.5, 2700, 3);
    for (let j = -18; j <= 18; j++) ctx.fillRect(j * 72 - 4, -7, 8, 14);
    ctx.rotate(Math.PI / count);
  }
  ctx.strokeStyle = "#ffca70"; ctx.lineWidth = 3;
  circle(ctx, 0, 0, 100); ctx.stroke();
  ctx.fillStyle = "#fff2ae";
  for (let i = 0; i < 24; i++) {
    ctx.rotate(TWO_PI / 24); ctx.fillRect(91, -2, i % 2 ? 9 : 17, 4);
  }
}

export function drawPattern(ctx, world, cast) {
  const { wall, bubbles, clock, trail, radius } = cast;
  const k = 1 - cast.left / cast.duration;
  if (bubbles) drawBubbles(ctx, world, cast, k);
  if (wall) drawWall(ctx, wall, k);
  if (clock) drawClock(ctx, clock, cast);
  if (trail) {
    for (const mark of trail.marks) {
      if (mark.spent) continue;
      const t = clamp((mark.time - cast.duration + cast.left) / trail.delay, 0, 1);
      circle(ctx, mark.x, mark.y, radius);
      ctx.fillStyle = rgba(RED, .13 + .24 * (1 - t)); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = RED; ctx.stroke();
      circle(ctx, mark.x, mark.y, radius * t);
      ctx.strokeStyle = "#ffcd74"; ctx.stroke();
      ctx.fillStyle = "#ff4625"; ctx.fillRect(mark.x - 8, mark.y - 8, 16, 16);
      ctx.fillStyle = "#fff3bb"; ctx.fillRect(mark.x - 4, mark.y - 4, 8, 8);
    }
  }
}
