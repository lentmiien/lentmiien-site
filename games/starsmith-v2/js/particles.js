// particles.js — lightweight particle field: sparks, bursts, rings, comets, floating text
import { CFG } from "./config.js";
import { rand, rgba } from "./util.js";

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
    // Ring-buffer overwrite avoids an O(n) shift every time the live cap is reached.
    if (this.parts.length < this.max) this.parts.push(p);
    else this.parts[this._write++ % this.max] = p;
  }
  burst(x, y, { count = 10, color = "#ffd27a", speed = [60, 220], life = [0.4, 0.9],
             size = [2, 5], grav = 0, drag = 2.2 } = {}) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(speed[0], speed[1]);
      this.spawn({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: rand(life[0], life[1]), size: rand(size[0], size[1]),
        color, grav, drag, spark: Math.random() < 0.5 });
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
  ring(x, y, { r = 6, color = "#ffd27a", dur = 0.5, width = 3, grow = 60 } = {}) {
    const ring = { x, y, r, color, dur, age: 0, width, grow };
    if (this.rings.length < this.ringsMax) this.rings.push(ring);
    else this.rings[this._ringWrite++ % this.ringsMax] = ring;
  }
  text(x, y, text, color = "#fff", size = 14) {
    const item = { x: x + rand(-6, 6), y, text, color, size, age: 0, life: rand(0.7, 1.05), vy: -46 };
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
      if (p.spark) {
        const s = p.size * (0.6 + k * 0.8);
        ctx.strokeStyle = rgba(p.color, k); ctx.lineWidth = Math.max(0.6, s * 0.7);
        ctx.beginPath(); ctx.moveTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025); ctx.lineTo(p.x + p.vx * 0.02, p.y + p.vy * 0.02); ctx.stroke();
      } else {
        ctx.fillStyle = rgba(p.color, k * 0.9);
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + k * 0.6), 0, Math.PI * 2); ctx.fill();
      }
    }
    for (const r of this.rings) {
      const k = r.age / r.dur, rad = r.r + r.grow * k;
      ctx.strokeStyle = rgba(r.color, (1 - k) * 0.72); ctx.lineWidth = r.width * (1 - k) + 0.5;
      ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();

    ctx.save(); ctx.textAlign = "center";
    for (const t of this.texts) {
      const k = t.age / t.life;
      ctx.globalAlpha = Math.max(0, Math.min(1, (1 - k) * 1.6));
      ctx.font = `800 ${Math.round(t.size + (1 - k) * 4)}px Inter, Segoe UI, sans-serif`;
      ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,.6)";
      ctx.strokeText(t.text, t.x, t.y); ctx.fillStyle = t.color; ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }
}
