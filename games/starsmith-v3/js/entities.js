// entities.js — Player, Enemy, Bullet, Pickup, Meteor
import { rand, rgba, clamp, angleLerp } from "./util.js";
import { glint } from "./particles.js";

// Hand-drawn sprite maps. A one-pixel keyline keeps the silhouettes legible
// against spell effects. Bake both normal and hit frames on first use.
function surface(w, h) {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  return canvas;
}

function sprite(palette, rows) {
  const w = rows[0].length + 2, h = rows.length + 2, frames = [];
  function bake(hit) {
    const frame = surface(w, h);
    if (!frame) return null;
    const ctx = frame.getContext("2d");
    ctx.fillStyle = "#130d29";
    for (const [y, row] of rows.entries()) {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === ".") continue;
        ctx.fillRect(x, y + 1, 3, 1);
        ctx.fillRect(x + 1, y, 1, 3);
      }
    }
    for (const [y, row] of rows.entries()) {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === ".") continue;
        ctx.fillStyle = hit ? "#fff1cc" : palette[row[x]];
        ctx.fillRect(x + 1, y + 1, 1, 1);
      }
    }
    return frame;
  }
  return (ctx, x, y, scale, hit = false) => {
    const frame = frames[+hit] ??= bake(hit);
    if (frame) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(frame, x - w * scale / 2, y - h * scale / 2, w * scale, h * scale);
    }
  };
}

// Reuse a small light texture per palette color instead of allocating
// several hundred gradients every frame on a crowded field.
const lights = new Map();
function glow(ctx, x, y, color, r, strength) {
  if (!lights.has(color)) {
    const layer = surface(48, 48);
    if (!layer) return;
    const g = layer.getContext("2d");
    const light = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    light.addColorStop(0, color);
    light.addColorStop(.5, rgba(color, .38));
    light.addColorStop(1, rgba(color, 0));
    g.fillStyle = light; g.fillRect(0, 0, 48, 48);
    lights.set(color, layer);
  }
  ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = strength;
  ctx.drawImage(lights.get(color), x - r, y - r, 2 * r, 2 * r);
  ctx.restore();
}

const fire = ["#3f1730", "#aa2938", "#fa5824", "#ff9930", "#ffcf53", "#fff6ab", "#fffef2"];
const star = sprite(fire, [
  ".......4.......",
  ".......5.......",
  "......353......",
  ".....14531.....",
  "....1456531....",
  "...145565531...",
  "..34556665532..",
  "455666666666554",
  "..23456665432..",
  "...123565431...",
  "....1236541....",
  ".....13541.....",
  "......252......",
  ".......4.......",
  ".......3.......",
]);
const wing = sprite(fire, [
  ".........4",
  ".......452",
  "....34563.",
  ".23455532.",
  "34544321..",
  "443344532.",
  "33234321..",
  "313421....",
  "23431.....",
  ".21.......",
]);
const enemySprites = {
  // Rust mote. Horned, with a glowing slit in a broken obsidian mask.
  mote: sprite(["#26122b", "#74233b", "#d13c32", "#ff732f", "#ffb743", "#fffccd"], [
    "4.........4",
    "34..343..43",
    "23443434432",
    ".233242332.",
    ".122333221.",
    "21000000012",
    "12055055021",
    ".210404012.",
    "..2100012..",
    "...12121...",
    ".....2.....",
  ]),
  // Crawler. Acid green carapace with two mandibles.
  crawler: sprite(["#181433", "#224244", "#377942", "#7eca32", "#ddff55", "#ffffff"], [
    "..4...4...4..",
    "..33.434.33..",
    "3.234434432.3",
    "2433344433342",
    "1223324233221",
    ".21023232012.",
    "3215500055123",
    "2.104000401.2",
    ".32100000123.",
    "32.3300033.23",
    "2..24...42..2",
    "....3...3....",
  ]),
  wisp: sprite(["#251339", "#51206a", "#8c3cd4", "#ca65ff", "#faafff", "#fff1ff"], [
    "......4....",
    "...3.43..3.",
    "...3443.4..",
    "..3444443..",
    ".343333443.",
    ".321111123.",
    "32055055023",
    ".204404402.",
    ".210000012.",
    ".321222123.",
    ".2.32.23.2.",
    "....1......",
  ]),
  brute: sprite(["#1c102c", "#471538", "#832049", "#e32851", "#ff593a", "#ffe178", "#fffce0"], [
    "5...............5",
    "45......5......54",
    "345...54545...543",
    ".345.3445443.543.",
    ".234534454435432.",
    "..2344325234432..",
    "..3233214123323..",
    ".432233141332234.",
    "43100033333000134",
    "32156600000665123",
    "22105550205550122",
    ".310001232100013.",
    ".231014232410132.",
    "..2353000003532..",
    "...21243434212...",
    "....221242122....",
    "......22122......",
  ]),
  splitter: sprite(["#101c3e", "#234288", "#197aa0", "#25c9c7", "#6dfff2", "#eaffff"], [
    "......5......",
    ".....454.....",
    ".....343.....",
    "4...33423...4",
    "34.3410123.43",
    ".33401010233.",
    ".33100500122.",
    "..221050122..",
    "3.321000123.3",
    ".3.2331332.3.",
    "...1322231...",
    "....13.31....",
    ".....3.3.....",
  ]),
  spitter: sprite(["#260e3a", "#622555", "#c13061", "#ff6d4b", "#ffb348", "#fff598"], [
    "..4...5...4..",
    "..34.454.43..",
    "4.234444432.4",
    "2332111112332",
    ".22145554122.",
    "..145303541..",
    "3215330335123",
    ".21533033512.",
    "3221433341223",
    "3.232111232.3",
    "..3.22122.3..",
    ".....323.....",
    "......3......",
  ]),
};
const gems = {
  xp: sprite(["#5933c9", "#8b53ff", "#b488ff", "#e1beff", "#ffffff"], [
    "...3...",
    "..343..",
    ".34432.",
    "3442212",
    ".23211.",
    ".12110.",
    "..110..",
    "...1...",
  ]),
  ore: sprite(["#12698c", "#139aad", "#17ddbb", "#74ffdc", "#f6ffff"], [
    ".3333.",
    "344332",
    "232221",
    ".2210.",
    "..10..",
  ]),
  surge: star,
};
const frost = ["#133576", "#346fda", "#55c7ff", "#bcfaff", "#ffffff"];
const arrow = sprite(frost, [
  "3........",
  ".23......",
  ".1233....",
  "..12433..",
  "012344443",
  "..12332..",
  ".1232....",
  ".23......",
  "3........",
]);
const boltShape = [
  ".....3..",
  "..13453.",
  "23456654",
  "..12453.",
  ".....2..",
];
const bolt = sprite(fire, boltShape);
const overdriveBolt = sprite(["#12305a", "#205f90", "#108dd5", "#46e9ff", "#93faff", "#c8ffff", "#ffffff"], boltShape);
const redShot = sprite(["#921040", "#ff1644", "#ff355d", "#ff8d92", "#fff2d1"], [
  "..222..",
  ".23432.",
  "2344432",
  "1344431",
  "1234321",
  ".12221.",
  "..111..",
]);
const meteor = sprite(fire, [
  ".....2....3....",
  "..2..3...23..3.",
  "..32.43..43.23.",
  "..332442343.33.",
  "2.434553453232.",
  "32445554555442.",
  "23455333334543.",
  ".34421112134432",
  ".45321331113432",
  ".44233443121432",
  ".3422121121143.",
  "..34201101143..",
  "..34210001233..",
  "...344222343...",
  ".....34433.....",
]);

function streak(ctx, x, y, vx, vy, width, duration, color) {
  const k = width * .5 / (Math.hypot(vx, vy) || 1);
  const dx = -vy * k, dy = vx * k;
  ctx.beginPath();
  ctx.moveTo(x - vx * duration, y - vy * duration);
  ctx.lineTo(x + dx, y + dy);
  ctx.lineTo(x - dx, y - dy);
  ctx.closePath();
  ctx.fillStyle = rgba(color, .55); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - vx * duration * .64, y - vy * duration * .64);
  ctx.lineTo(x, y);
  ctx.strokeStyle = color; ctx.lineWidth = width * .22; ctx.stroke();
}

export function drawEnemyShot(ctx, shot) {
  const { x, y, r, vx, vy } = shot;
  ctx.save();
  glow(ctx, x, y, "#ff1644", r * 3.5, .9);
  streak(ctx, x, y, vx, vy, r * 1.25, .08, "#ff355d");
  redShot(ctx, x, y, r / 3.5);
  ctx.restore();
}

export class Player {
  constructor(x, y, build) {
    this.x = x; this.y = y; this.build = build;
    this.hp = build.s.maxHp;
    this.radius = 13;
    this.aim = -Math.PI / 2;
    this.attackCd = 0;
    this.iframes = 0;
    this.hurtFlash = 0;
    this.shieldCd = 0;
    this.hasInput = false;
    this.trailTime = 0;
    this.afterimages = [];
    this.moveDir = -Math.PI / 2;
    // flame dash
    this.dashCd = 0;
    this.dashTime = 0;
    this.dodgeTime = 0;
    this.dashVx = 0; this.dashVy = 0;
  }
  tryDash() {
    if (this.dashCd > 0 || this.dashTime > 0 || this.build == null) return false;
    let dx = this.build.gameInput?.dx ?? 0, dy = this.build.gameInput?.dy ?? 0;
    let len = Math.hypot(dx, dy);
    if (len < 0.01) { dx = Math.cos(this.moveDir); dy = Math.sin(this.moveDir); len = 1; }
    dx /= len; dy /= len;
    const dashSpeed = this.build.s.moveSpeed * 3.2;
    this.dashVx = dx * dashSpeed; this.dashVy = dy * dashSpeed;
    this.dashTime = 0.16;
    this.dashCd = this.build.s.dashCooldown;
    this.dodgeTime = .28;
    this.iframes = Math.max(this.iframes, this.dodgeTime);
    this.ghostCd = 0;
    return true;
  }
  update(dt, input, game) {
    // remember input so a mid-dash press knows the last direction
    this.build.gameInput = input;
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.dodgeTime = Math.max(0, this.dodgeTime - dt);
    if (this.shieldCd > 0) {
      this.shieldCd = Math.max(0, this.shieldCd - dt);
      if (!this.shieldCd) game.particles.ring(this.x, this.y, { color: "#74fff3", grow: 34, dur: .4, rays: 6 });
    }
    for (const ghost of this.afterimages) ghost.life -= dt;
    while (this.afterimages.length && this.afterimages[0].life <= 0) this.afterimages.shift();
    if (this.dashTime > 0) {
      this.dashTime -= dt;
      this.x += this.dashVx * dt;
      this.y += this.dashVy * dt;
      // fading ghost trail
      this.ghostCd = (this.ghostCd ?? 0) - dt;
      if (this.ghostCd <= 0) {
        this.ghostCd = .022;
        this.afterimages.push({ x: this.x, y: this.y, life: .22 });
        game.particles.sparkTrail(this.x, this.y, Math.atan2(this.dashVy, this.dashVx), "#ff9e41", 4);
      }
      this.dashVx *= Math.pow(0.4, dt);
      this.dashVy *= Math.pow(0.4, dt);
      if (this.dashTime <= 0) this.dashVx = this.dashVy = 0;
    } else {
      let dx = input.dx, dy = input.dy;
      const len = Math.hypot(dx, dy);
      if (len > 1) { dx /= len; dy /= len; }
      const spd = this.build.s.moveSpeed;
      this.x += dx * spd * dt;
      this.y += dy * spd * dt;
      this.hasInput = len > 0.02;
      if (this.hasInput) this.moveDir = Math.atan2(dy, dx);
    }
    this.x = clamp(this.x, this.radius, game.world.w - this.radius);
    this.y = clamp(this.y, this.radius, game.world.h - this.radius);
    if (this.hasInput && this.dashTime <= 0) {
      this.trailTime -= dt;
      if (this.trailTime <= 0) {
        this.trailTime = .04;
        game.particles.sparkTrail(this.x, this.y, this.moveDir, "#ffb343", 2);
      }
    }
    this.iframes = Math.max(0, this.iframes - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.4);
    // regen
    const regen = this.build.s.regen;
    if (regen > 0 && this.hp < this.build.s.maxHp) this.hp = Math.min(this.build.s.maxHp, this.hp + regen * dt);
  }
  heal(n) { this.hp = Math.min(this.build.s.maxHp, this.hp + n); }
  hurt(n, game) {
    if (this.iframes > 0) return false;
    if (this.build.s.shieldCooldown && !this.shieldCd) {
      this.shieldCd = this.build.s.shieldCooldown;
      this.iframes = .65;
      game.particles.ring(this.x, this.y, { color: "#80f6ff", r: 31, grow: 45, dur: .45, width: 4 });
      game.particles.text(this.x, this.y - 38, "BLOCK", "#80f6ff", 18);
      game.audio.sfx("pulse");
      return false;
    }
    const armor = this.build.s.armor;
    const dealt = Math.max(1, n - armor);
    this.hp -= dealt;
    // Getting hit breaks the streak, but keeps earned surge pips and active buffs.
    game.combo = 0;
    game.comboTimer = 0;
    this.iframes = 0.55;
    this.hurtFlash = 1;
    game.shake = Math.min(22, game.shake + 6 + dealt * 0.12);
    game.particles.burst(this.x, this.y, { count: 12, color: "#ff6a4a", speed: [80, 260], life: [0.3, 0.7], size: [2, 5] });
    game.particles.text(this.x, this.y - 26, "−" + Math.ceil(dealt), "#ff6279", 19);
    game.audio.sfx("hurt");
    return true;
  }
  draw(ctx, t) {
    const b = this.build.s;
    const x = this.x, y = this.y;
    ctx.save();
    // aura field: a warm, breathing ring rather than a flat translucent disc.
    if (b.auraRadius > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const g = ctx.createRadialGradient(x, y, 0, x, y, b.auraRadius);
      g.addColorStop(0, "rgba(255,170,70,0.055)");
      g.addColorStop(0.62, "rgba(255,132,48,0.055)");
      g.addColorStop(0.88, "rgba(255,112,40,0.14)");
      g.addColorStop(1, "rgba(255,112,40,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, b.auraRadius, 0, 6.283); ctx.fill();
      ctx.strokeStyle = "rgba(255,170,80,0.28)"; ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 8]); ctx.lineDashOffset = -t * 11;
      ctx.beginPath(); ctx.arc(x, y, b.auraRadius * (0.93 + Math.sin(t * 2.4) * 0.025), 0, 6.283); ctx.stroke();
      ctx.setLineDash([]); ctx.restore();
    }
    for (const ghost of this.afterimages) {
      ctx.globalAlpha = ghost.life * 2.7;
      star(ctx, ghost.x, ghost.y, 1 + ghost.life * 3);
    }
    ctx.globalAlpha = 1;
    glow(ctx, x, y, "#ff7322", 50 + Math.sin(t * 4) * 4, .9);
    // orbit ring guide
    if (b.orbitCount > 0) {
      ctx.strokeStyle = "rgba(185,140,255,0.2)";
      ctx.lineWidth = 1; ctx.setLineDash([3, 6]);
      ctx.beginPath(); ctx.arc(x, y, b.orbitRadius, 0, 6.283); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (b.shieldCooldown && !this.shieldCd) {
      ctx.strokeStyle = "#6ceafcce"; ctx.lineWidth = 2;
      ctx.fillStyle = "#51dcff1a";
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3 + t * .5;
        ctx.lineTo(x + Math.cos(angle) * 34, y + Math.sin(angle) * 34);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // Gold pinions beat faster while moving. Evolutions add orbiting glints.
    const beat = Math.sin(t * (this.hasInput ? 11 : 6));
    const evolved = this.build.combosForged.size;
    if (evolved) {
      glow(ctx, x, y, "#ff913a", 68, .35);
      const glints = Math.min(8, evolved + 2);
      for (let i = 0; i < glints; i++) {
        const angle = i * Math.PI * 2 / glints + t * 1.9;
        glint(ctx, x + Math.cos(angle) * 28, y + Math.sin(angle) * 23,
          4 + Math.cos(t * 5 + i), "#fff395");
      }
    }
    ctx.save(); ctx.translate(x, y);
    for (let i = 0; i < 2; i++) {
      wing(ctx, 16, Math.round(-1 - beat * 4), 2);
      ctx.scale(-1, 1);
    }
    ctx.restore();
    star(ctx, x, y, 2, this.hurtFlash > .72);
    glow(ctx, x, y, "#ffbe45", 16, .43);
    glint(ctx, x, y, 8 + beat * 3, "#ffffff");
    if (this.iframes > 0) {
      ctx.strokeStyle = "rgba(255,240,200,0.8)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 26 + Math.sin(t * 18) * 2, 0, 6.283); ctx.stroke();
    }
    ctx.restore();
  }
}

export class Enemy {
  constructor(def, x, y, { hpScale = 1, dmgScale = 1, speedScale = 1 } = {}) {
    this.def = def; this.x = x; this.y = y;
    this.radius = def.radius;
    this.maxHp = def.hp * hpScale;
    this.hp = this.maxHp;
    this.damage = def.damage * dmgScale;
    this.speed = def.speed * speedScale;
    this.baseSpeed = this.speed;
    this.slow = 1;
    this.t = Math.random() * 6.28;
    this.aim = 0;
    this.hitFlash = 0;
    this.shootCd = def.ranged ? rand(1.2, 2.4) : 0;
    this.boss = !!def.boss;
    this.elite = !!def.elite;
    this.deathT = 0;
    this.dying = false;
  }
  update(dt, game) {
    this.t += dt;
    this.hitFlash = Math.max(0, this.hitFlash - dt * 4);
    const p = game.player;
    const dx = p.x - this.x, dy = p.y - this.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = dx / d, ny = dy / d;
    this.aim = Math.atan2(ny, nx);
    const mv = this.slow;
    if (this.def.ranged) {
      const desired = 230, push = d > desired + 30 ? 1 : (d < desired - 30 ? -0.6 : 0);
      this.x += nx * this.speed * mv * push * dt;
      this.y += ny * this.speed * mv * push * dt;
      this.shootCd -= dt * mv;
      if (this.shootCd <= 0) { game._spawnEnemyShot(this); this.shootCd = rand(1.6, 2.6); }
    } else if (this.def.swarm && !this.boss) {
      const wob = Math.sin(this.t * 5 + this.x * 0.02) * 0.5, a = Math.atan2(ny, nx) + wob;
      this.x += Math.cos(a) * this.speed * mv * dt;
      this.y += Math.sin(a) * this.speed * mv * dt;
    } else {
      this.x += nx * this.speed * mv * dt;
      this.y += ny * this.speed * mv * dt;
    }
  }
  get guardHp() { return this.guard ? this.guard * this.segmentHp : 0; }
  get fullyGuarded() { return !!this.guard && this.hp <= this.guardHp; }
  hit(dmg, { tick = false } = {}) {
    // Only a clean dodge can remove the gold section of the health bar.
    if (this.fullyGuarded) return false;
    this.hp = this.guard ? Math.max(this.guardHp, this.hp - dmg) : this.hp - dmg;
    this.hitFlash = Math.max(this.hitFlash, tick ? .35 : 1);
    if (this.hp <= 0) this.dying = true;
    return this.hp <= 0;
  }
  draw(ctx) {
    const { x, y, radius: r, def } = this;
    const art = enemySprites[def.id] || enemySprites.brute;
    const bob = Math.sin(this.t * (def.swarm ? 11 : 6));
    const scale = r * 2 / (art === enemySprites.brute ? 17 : def.id === "mote" || def.swarm ? 10 : 12);
    ctx.save();
    glow(ctx, x, y, def.color, r * 2.3, .42 + .15 * bob);
    art(ctx, x, y + bob * 1.4, scale, this.hitFlash > .73);
    if (this.hitFlash > .12) glow(ctx, x, y, "#ffe1bb", r * 1.5, this.hitFlash * .82);
    if (this.elite) {
      // Gold brackets identify armored enemies, even before the first hit.
      ctx.fillStyle = "#ffc959";
      for (const dir of [-1, 1]) {
        const edge = x + dir * (r + 4);
        ctx.fillRect(edge - 1, y - 4, 2, 8);
        ctx.fillRect(edge - 2 * dir - 1, y - 7, 2, 3);
        ctx.fillRect(edge - 2 * dir - 1, y + 4, 2, 3);
      }
      if (this.hp < this.maxHp) {
        const w = Math.max(26, r * 1.8);
        ctx.fillStyle = "#12091b"; ctx.fillRect(x - w / 2 - 1, y - r - 10, w + 2, 5);
        ctx.fillStyle = "#ffba49";
        ctx.fillRect(x - w / 2, y - r - 9, w * Math.max(0, this.hp / this.maxHp), 3);
      }
    }
    ctx.restore();
  }
}

export class Bullet {
  constructor(x, y, vx, vy, damage, pierce, radius = 4, life = 1.4, color = "#ffd27a") {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.damage = damage; this.pierce = pierce; this.radius = radius;
    this.life = life; this.maxLife = life; this.color = color;
    this.hit = new Set();
    this.dead = false;
  }
  update(dt) {
    this.x += this.vx * dt; this.y += this.vy * dt;
    this.life -= dt;
    if (this.life <= 0) this.dead = true;
  }
  draw(ctx) {
    const { x, y, vx, vy, radius: r } = this;
    ctx.save();
    const charged = this.color === "#64f9ff";
    const art = charged ? overdriveBolt : bolt;
    glow(ctx, x, y, charged ? "#28d4ff" : "#ff912f", r * 4.5, .86);
    streak(ctx, x, y, vx, vy, r * 1.35, .066, this.color);
    ctx.translate(x, y); ctx.rotate(Math.atan2(vy, vx));
    art(ctx, -r * .55, 0, r * .43);
    if (r > 5) glint(ctx, 0, 0, 10, "#fffccf");
    ctx.restore();
  }
}

export class Pickup {
  constructor(x, y, type, value) {
    this.x = x; this.y = y; this.type = type; this.value = value;
    this.vx = rand(-78, 78); this.vy = rand(-78, 78);
    this.color = type === "xp" ? "#b687ff" : type === "ore" ? "#43ffde" : "#ffaf40";
    this.r = type === "ore" ? 5 : (type === "surge" ? 8 : 4);
    this.life = 60;
    this.age = 0;
    this.pulse = Math.random() * 6.28;
    this.dead = false;
  }
  update(dt, game) {
    this.pulse += dt * 4;
    this.age += dt;
    this.life -= dt;
    if (this.life <= 0) { this.dead = true; return; }
    const p = game.player;
    const dx = p.x - this.x, dy = p.y - this.y;
    const d = Math.hypot(dx, dy);
    // Once drawn into the field, a gem follows through even after a dash.
    if (d < p.build.s.magnet || this.age >= 3) this.homing = true;
    if (this.homing && d > 0) {
      const speed = 540 / d;
      this.vx = dx * speed; this.vy = dy * speed;
    } else {
      const drag = Math.pow(.5, dt * 3);
      this.vx *= drag; this.vy *= drag;
    }
    if (d <= p.radius + this.r + 4 || (this.homing && d <= dt * 540)) {
      game.collectPickup(this);
      game.particles.burst(this.x, this.y, {
        count: this.type === "ore" ? 1 : 5, color: this.color, speed: [45, 160],
        life: [.16, .38], size: [2, 4], drag: 4,
      });
      this.dead = true;
      return;
    }
    this.x += this.vx * dt; this.y += this.vy * dt;
  }
  draw(ctx) {
    const { x, y, color, type, vx, vy } = this;
    const pulse = Math.sin(this.pulse);
    const size = type === "surge" ? 1.55 : type === "xp" ? 1.6 : 1.35;
    const sy = y + (this.homing ? 0 : pulse * 1.8);
    ctx.save();
    glow(ctx, x, sy, color, this.r * 3.7, .62 + pulse * .26);
    if (this.homing && vx * vx + vy * vy > 10000) {
      streak(ctx, x, y, vx, vy, 3, .046, color);
    }
    gems[type](ctx, x, sy, size);
    if (pulse > .65) glint(ctx, x + this.r * .5, sy - this.r * .65, (pulse - .65) * 12, "#fffaff");
    ctx.restore();
  }
}

export class Meteor {
  constructor(x, y, radius, damage, fallTime) {
    this.x = x; this.y = y; this.radius = radius; this.damage = damage;
    this.state = "warn"; this.t = 0; this.warn = 0.5; this.fallTime = fallTime;
    this.dead = false;
  }
  update(dt, game) {
    this.t += dt;
    if (this.state === "warn") { if (this.t >= this.warn) { this.state = "fall"; this.t = 0; } }
    else if (this.state === "fall") {
      if (this.t >= this.fallTime) {
        game.meteorImpact(this);
        this.dead = true;
      }
    }
  }
  draw(ctx) {
    const x = this.x, y = this.y;
    if (this.state === "warn") {
      const k = this.t / this.warn;
      ctx.save();
      ctx.strokeStyle = rgba("#ff9a3c", 0.3 + 0.4 * k);
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 5]);
      ctx.beginPath(); ctx.arc(x, y, this.radius * (1 - 0.3 * k), 0, 6.283); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = rgba("#ff9a3c", 0.08);
      ctx.beginPath(); ctx.arc(x, y, this.radius, 0, 6.283); ctx.fill();
      ctx.restore();
    } else {
      const k = Math.min(1, this.t / this.fallTime);
      const sx = x + (1 - k) * 120, sy = y - (1 - k) * 260;
      const r = 8 + k * 12;
      ctx.save();
      glow(ctx, sx, sy, "#ff601b", r * 2.55, .84);
      streak(ctx, sx, sy, -120, 260, r * 1.7, .32, "#ff8331");
      streak(ctx, sx - r * .57, sy, -98, 260, r * .48, .21, "#ffba34");
      streak(ctx, sx + r * .48, sy, -139, 260, r * .49, .26, "#ffba34");
      ctx.translate(sx, sy); ctx.rotate(.43);
      meteor(ctx, 0, -r * .24, r * .15);
      ctx.restore();
    }
  }
}

// A small, bounded homing projectile used by Seeker Flock.
export class Seeker {
  constructor(x, y, angle, damage, color = "#9fe8ff") {
    this.x = x; this.y = y; this.angle = angle;
    this.speed = 345; this.turnRate = 5.2; this.damage = damage;
    this.radius = 5; this.life = 2.5; this.maxLife = 2.5;
    this.color = color; this.dead = false; this.trail = 0;
  }
  update(dt, game) {
    this.life -= dt; this.trail -= dt;
    if (this.life <= 0) { this.dead = true; return; }
    let target = null, bd = Infinity;
    for (const e of game.enemies) {
      if (e.hp <= 0) continue;
      const d2 = (e.x - this.x) ** 2 + (e.y - this.y) ** 2;
      if (d2 < bd) { bd = d2; target = e; }
    }
    if (target) {
      const desired = Math.atan2(target.y - this.y, target.x - this.x);
      this.angle = angleLerp(this.angle, desired, clamp(dt * this.turnRate, 0, 1));
    }
    this.x += Math.cos(this.angle) * this.speed * dt;
    this.y += Math.sin(this.angle) * this.speed * dt;
    if (this.x < -35 || this.x > game.world.w + 35 || this.y < -35 || this.y > game.world.h + 35) { this.dead = true; return; }
    if (this.trail <= 0) {
      this.trail = 0.075;
      game.particles.comet(this.x, this.y, this.angle, this.color, 15);
    }
    for (const e of game.enemies) {
      if (e.hp <= 0) continue;
      const rr = e.radius + this.radius;
      if ((e.x - this.x) ** 2 + (e.y - this.y) ** 2 < rr * rr) {
        game.deal(e, this.damage, { color: this.color });
        game.particles.ring(this.x, this.y, { r: 4, color: this.color, dur: 0.22, grow: 30, width: 3 });
        game.particles.burst(this.x, this.y, { count: 5, color: this.color, speed: [45, 150], life: [0.2, 0.4], size: [1.5, 3] });
        this.dead = true; break;
      }
    }
  }
  draw(ctx) {
    const { x, y, angle, color } = this;
    ctx.save();
    glow(ctx, x, y, color, 21, .66);
    ctx.translate(x, y); ctx.rotate(angle);
    arrow(ctx, 0, 0, 1.7);
    ctx.restore();
  }
}
