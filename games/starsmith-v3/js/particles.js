// All gameplay effects age on the same clock and share bounded pools.
import { CFG } from "./config.js";
import { rand, rgba, TWO_PI } from "./util.js";

export function glint(ctx, x, y, size, color) {
  const r = Math.max(2, Math.round(size));
  x = Math.round(x); y = Math.round(y);
  ctx.fillStyle = color;
  ctx.fillRect(x - r, y, r * 2 + 1, 1);
  ctx.fillRect(x, y - r, 1, r * 2 + 1);
  if (r >= 4) ctx.fillRect(x - 1, y - 1, 3, 3);
  ctx.fillStyle = "#fff";
  ctx.fillRect(x, y, 1, 1);
}

export class ParticleField {
  constructor(max = CFG.particlesMax, ringsMax = CFG.ringsMax, textsMax = CFG.textsMax) {
    this.parts = [];
    this.rings = [];
    this.texts = [];
    this.max = max; this.ringsMax = ringsMax; this.textsMax = textsMax;
    this._write = 0; this._ringWrite = 0; this._textWrite = 0;
  }
  get full() { return this.parts.length >= this.max; }
  spawn(p) {
    p.maxLife = p.life; p.age = 0;
    // Trail particles don't need gravity.
    p.grav ??= 0;
    p.drag ??= 0;
    // Ring-buffer overwrite avoids an O(n) shift every time the live cap is reached.
    if (this.parts.length < this.max) this.parts.push(p);
    else this.parts[this._write++ % this.max] = p;
  }
  burst(x, y, { count = 10, color = "#ffd27a", speed = [60, 220], life = [0.4, 0.9],
             size = [2, 5], grav = 0, drag = 2.2 } = {}) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TWO_PI), sp = rand(speed[0], speed[1]);
      this.spawn({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: rand(life[0], life[1]), size: rand(size[0], size[1]),
        color, grav, drag, glint: i % 7 === 0, spark: Math.random() < 0.5 });
    }
  }
  sparkTrail(x, y, angle, color = "#ffd27a", n = 2) {
    for (let i = 0; i < n; i++) {
      this.spawn({ x: x + rand(-3, 3), y: y + rand(-3, 3),
        vx: -Math.cos(angle) * rand(20, 90) + rand(-18, 18), vy: -Math.sin(angle) * rand(20, 90) + rand(-18, 18),
        life: rand(0.2, 0.5), size: rand(1.5, 3.2), color, drag: 3, spark: true });
    }
  }
  comet(x, y, angle, color = "#ffd27a", len = 40) {
    for (let i = 0; i < 3; i++) {
      this.spawn({ x: x - Math.cos(angle) * rand(0, len), y: y - Math.sin(angle) * rand(0, len),
        vx: -Math.cos(angle) * rand(10, 50), vy: -Math.sin(angle) * rand(10, 50),
        life: rand(0.18, 0.38), size: rand(1.4, 3.5), color, drag: 4, spark: true });
    }
  }
  ring(x, y, { r = 6, color = "#ffd27a", dur = 0.5, width = 3, grow = 60, rays = 0 } = {}) {
    const ring = { x, y, r, color, dur, age: 0, width, grow, rays };
    if (this.rings.length < this.ringsMax) this.rings.push(ring);
    else this.rings[this._ringWrite++ % this.ringsMax] = ring;
  }
  text(x, y, text, color = "#fff", size = 14, award = false) {
    const item = { x: award ? x : x + rand(-6, 6), y, text, color, size, age: 0,
      life: award ? 1.35 : rand(0.62, .92), vy: award ? -32 : -55, award };
    if (this.texts.length < this.textsMax) this.texts.push(item);
    else this.texts[this._textWrite++ % this.textsMax] = item;
  }
  update(dt) {
    const P = this.parts;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.age += dt;
      if (p.age >= p.maxLife) { P[i] = P[P.length - 1]; P.pop(); continue; }
      const d = Math.pow(0.5, dt * p.drag); p.vx *= d; p.vy *= d; p.vy += p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    const R = this.rings;
    for (let i = R.length - 1; i >= 0; i--) {
      const r = R[i]; r.age += dt;
      if (r.age >= r.dur) { R[i] = R[R.length - 1]; R.pop(); }
    }
    const T = this.texts;
    for (let i = T.length - 1; i >= 0; i--) {
      const t = T[i]; t.age += dt; t.y += t.vy * dt; t.vy *= Math.pow(0.5, dt * 2);
      if (t.age >= t.life) { T[i] = T[T.length - 1]; T.pop(); }
    }
  }
  draw(ctx, budget = this.parts.length) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const count = Math.min(this.parts.length, budget);
    const step = count > 0 ? this.parts.length / count : 1;
    for (let n = 0; n < count; n++) {
      const p = this.parts[Math.min(this.parts.length - 1, Math.floor(n * step))];
      const k = 1 - p.age / p.maxLife;
      ctx.globalAlpha = k;
      if (p.glint) {
        glint(ctx, p.x, p.y, p.size * (1 + .6 * Math.sin(k * 10)), p.color);
      } else if (p.spark) {
        ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(.7, p.size * k);
        ctx.beginPath(); ctx.moveTo(p.x - p.vx * .047, p.y - p.vy * .047); ctx.lineTo(p.x, p.y); ctx.stroke();
      } else {
        const s = Math.ceil(p.size * k);
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s);
      }
    }
    ctx.globalAlpha = 1;
    for (const r of this.rings) {
      const k = r.age / r.dur, rad = r.r + r.grow * (1 - (1 - k) ** 2);
      const w = r.width * (1 - k) + .5;
      ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, TWO_PI);
      if (r.width >= 4 || r.rays) {
        ctx.strokeStyle = rgba(r.color, (1 - k) * .15);
        ctx.lineWidth = w * 4; ctx.stroke();
      }
      ctx.strokeStyle = rgba(r.color, (1 - k) * .8);
      ctx.lineWidth = w; ctx.stroke();
      if (r.rays) drawSigil(ctx, r, rad, k);
    }
    ctx.restore();

    ctx.save(); ctx.textAlign = "center"; ctx.lineJoin = "round";
    for (const t of this.texts) {
      const k = t.age / t.life;
      ctx.globalAlpha = Math.min(1, (1 - k) * 2.2);
      const size = Math.round(t.size + (k < .22 ? Math.sin(k * Math.PI / .22) * 4 : 0));
      ctx.font = `${Math.round(size * 1.4)}px Jersey, sans-serif`;
      ctx.lineWidth = t.award ? 5 : 3; ctx.strokeStyle = "#120c25";
      ctx.strokeText(t.text, t.x, t.y); ctx.fillStyle = t.color; ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }
}

// An expanding circle of alternating points and diamond cuts for forge picks.
function drawSigil(ctx, r, rad, k) {
  ctx.save();
  ctx.translate(r.x, r.y); ctx.rotate(k * .58);
  ctx.globalAlpha = 1 - k;
  ctx.strokeStyle = r.color; ctx.lineWidth = 1.35;
  ctx.beginPath(); ctx.arc(0, 0, rad * .9, 0, TWO_PI); ctx.stroke();
  for (let i = 0; i < r.rays; i++) {
    ctx.rotate(TWO_PI / r.rays);
    ctx.beginPath();
    ctx.moveTo(0, -rad * .84);
    ctx.lineTo(-4, -rad * .96);
    ctx.lineTo(0, -rad * (i % 2 ? 1.07 : 1.26));
    ctx.lineTo(4, -rad * .96);
    ctx.closePath(); ctx.stroke();
    if (i % 2 === 0) glint(ctx, 0, -rad * 1.3, 4, "#fffad3");
  }
  ctx.restore();
}
