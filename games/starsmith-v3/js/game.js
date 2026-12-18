// game.js — main loop, spawning, combat, abilities, events, and rendering
import { CFG, ENEMIES, UPGRADE_MAP } from "./config.js";
import { Build } from "./build.js";
import { Audio } from "./audio.js";
import { ParticleField } from "./particles.js";
import { Player, Enemy, Bullet, Pickup, Meteor, Seeker, drawEnemyShot } from "./entities.js";
import { RNG, rand, clamp, rgba, pick, segDist } from "./util.js";

import { spawnBoss, updateBoss, drawBoss, drawWarnings, defeatBoss, bossStrike, transposeBoss } from "./boss.js";
import { forgeBurst } from "./flourish.js";

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.audio = Audio;
    this.world = CFG.world;
    this.particles = new ParticleField();
    this.meta = null; this.ui = null; this.state = "menu";
    this.keys = {}; this.input = { dx: 0, dy: 0 }; this.touch = null;
    this.mouseWorld = { x: this.world.w / 2, y: this.world.h / 2 };
    this.viewScale = 1; this.dpr = 1; this.tGlobal = 0; this.last = 0;
    this.frameAvg = 16.7; this.quality = "normal";
    if (typeof Image !== "undefined") {
      this.arena = new Image();
      this.arena.src = new URL("../img/arena.png", import.meta.url);
    }
    this.intros = true;
    this.reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    this.stars = this._makeStars(); this.embers = this._makeEmbers();
    this.resize(); this.attachInput();
    this.frame = this.loop.bind(this);
    this._raf = requestAnimationFrame(this.frame);
  }

  _makeStars() {
    const arr = [];
    for (let i = 0; i < 60; i++) arr.push({ x: rand(0, this.world.w), y: rand(0, this.world.h), r: rand(0.35, 1.8), tw: rand(0, 6.28), sp: rand(0.6, 2.3), hue: pick(["#dddfff", "#c8d5ff", "#ffe4c4", "#d8c8ff"]) });
    return arr;
  }
  _makeEmbers() {
    const arr = [];
    for (let i = 0; i < 28; i++) arr.push({ x: rand(0, this.world.w), y: rand(0, this.world.h), r: rand(1, 2.8), sp: rand(10, 28), ph: rand(0, 6.28) });
    return arr;
  }

  resize() {
    const shell = this.canvas.parentElement;
    const standalone = !(shell && shell.parentElement && shell.parentElement.clientWidth);
    const stage = standalone ? shell : shell.parentElement;
    const cw = stage.clientWidth || 1280, ch = stage.clientHeight || 800;
    const prevW = this.world ? this.world.w : 0;
    // Tall screens get a tall arena instead of a tiny landscape strip.
    const portrait = !standalone && ch / cw > 1.15;
    this.world = portrait ? { w: 700, h: 1120 } : CFG.world;
    if (prevW !== this.world.w && this.player) {
      // Rotate the field with the device, including active hazards.
      const transpose = obj => {
        [obj.x, obj.y] = [obj.y, obj.x];
        if ("vx" in obj) [obj.vx, obj.vy] = [obj.vy, obj.vx];
      };
      for (const obj of [this.player, this.mouseWorld, ...this.enemies, ...this.bullets,
        ...this.pickups, ...this.enemyShots, ...this.meteors, ...this.gravityWells, ...this.seekers]) transpose(obj);
      for (const s of this.seekers) s.angle = Math.PI / 2 - s.angle;
      for (const fx of [...this.blooms, ...this.pulses, ...this.orbitOrbs, ...this.particles.parts, ...this.particles.rings, ...this.particles.texts]) transpose(fx);
      for (const chain of this.chainFx) chain.pts.forEach(transpose);
      if (this.beamAngle !== null) this.beamAngle = Math.PI / 2 - this.beamAngle;
      [this.player.dashVx, this.player.dashVy] = [this.player.dashVy, this.player.dashVx];
      this.player.moveDir = Math.PI / 2 - this.player.moveDir;
      this.player.afterimages.length = 0;
      for (const e of this.enemies) if (e.boss) transposeBoss(e, transpose);
      this.touch = null;
    }
    if (this.stars && prevW !== this.world.w) {
      this.stars = this._makeStars();
      this.embers = this._makeEmbers();
    }
    const scale = Math.min(cw / this.world.w, ch / this.world.h);
    if (!standalone) {
      shell.style.width = Math.round(this.world.w * scale) + "px";
      shell.style.height = Math.round(this.world.h * scale) + "px";
    }
    this.canvas.style.width = "100%"; this.canvas.style.height = "100%";
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.round(this.world.w * scale * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.world.h * scale * this.dpr));
    this.viewScale = scale * this.dpr;
    if (this.player && this.state !== "menu") this.render();
  }

  attachInput() {
    const kd = (e) => {
      const k = e.key.toLowerCase();
      if (this.state === "playing" && ["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
      this.keys[k] = true;
      if (e.repeat) return;
      if (k === "p" || k === "escape") this.togglePause();
      if (k === "m" && this.ui) this.ui.toggleMute();
      if (k === "shift" || (k === " " && this.state === "playing")) this.dash();
    };
    const ku = (e) => { this.keys[e.key.toLowerCase()] = false; };
    const mapPoint = (e) => {
      const r = this.canvas.getBoundingClientRect();
      return {
        x: clamp((e.clientX - r.left) / (r.width || 1) * this.world.w, 0, this.world.w),
        y: clamp((e.clientY - r.top) / (r.height || 1) * this.world.h, 0, this.world.h),
      };
    };
    const mm = (e) => { if (e.sourceCapabilities?.firesTouchEvents) return; this.autoAim = false; const p = mapPoint(e); this.mouseWorld.x = p.x; this.mouseWorld.y = p.y; };
    const pd = (e) => {
      if (e.pointerType !== "touch" || this.touch || this.state !== "playing") return;
      if (e.target !== this.canvas && e.target !== this.canvas.parentElement.parentElement) return;
      // A floating stick uses CSS pixels, so the side margins work as well as the arena.
      const x = e.clientX, y = e.clientY;
      this.autoAim = true;
      this.touch = { id: e.pointerId, ox: x, oy: y, x, y };
      e.target.setPointerCapture?.(e.pointerId);
    };
    const pm = (e) => {
      if (this.touch && e.pointerId === this.touch.id) {
        this.touch.x = e.clientX; this.touch.y = e.clientY;
      } else if (!this.touch && e.pointerType !== "touch") mm(e);
    };
    const pu = (e) => { if (this.touch && e.pointerId === this.touch.id) this.touch = null; };
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);
    if (!window.PointerEvent) window.addEventListener("mousemove", mm);
    window.addEventListener("pointerdown", pd); window.addEventListener("pointermove", pm);
    window.addEventListener("pointerup", pu); window.addEventListener("pointercancel", pu); window.addEventListener("lostpointercapture", pu);
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("blur", () => { this.keys = {}; this.touch = null; this.pause(); });
  }

  setMeta(m) { this.meta = m; }

  dash() {
    if (this.state !== "playing") return;
    this._inputVec();
    this.build.gameInput = this.input;
    if (this.player.tryDash()) {
      const p = this.player, b = this.build.s;
      if (b.dashBolts) {
        const angle = Math.atan2(p.dashVy, p.dashVx);
        for (let i = 0; i < b.dashBolts; i++) this._fireBolt(p, b, angle + 2 * Math.PI * i / b.dashBolts, false);
        this.particles.ring(p.x, p.y, { color: "#ff8422", dur: .38, rays: b.dashBolts, grow: 72 });
      }
      this.audio.sfx("dash");
      this.particles.ring(this.player.x, this.player.y, { r: 8, color: "#ffd27a", dur: 0.25, grow: 42, width: 4 });
    }
  }

  startRun(starter = "orbit") {
    this.starter = starter;
    this.autoAim = window.matchMedia?.("(pointer: coarse)").matches ?? false;
    this.particles = new ParticleField();
    this.currentChoices = [];
    this.bossesSlain = 0;
    this.overdrive = 0; this.drives = 0;
    this.build = new Build(this.meta.levels);
    this.player = new Player(this.world.w / 2, this.world.h / 2, this.build);
    this.enemies = []; this.bullets = []; this.pickups = []; this.enemyShots = [];
    this.meteors = []; this.chainFx = []; this.pulses = []; this.gravityWells = [];
    this.seekers = []; this.blooms = [];
    this.rng = new RNG();
    this.time = 0; this.score = 0; this.kills = 0; this.oreTotal = 0;
    this.spawnAcc = 0; this.eliteTimer = CFG.spawn.eliteEvery; this.bossTimer = CFG.spawn.bossEvery;
    this.meteorAcc = 0; this.chainTimer = 0; this.pulseTimer = 0.6; this.gravityTimer = 0; this.shake = 0;
    this.seekerTimer = 0.5; this.vortexTimer = 0.2;
    this.level = 1; this.xp = 0; this.xpNext = CFG.xpToNextLevel(1); this.pendingLevelUps = 0;
    this.orbitOrbs = []; this.beamAngle = null; this.pulseFlash = 0; this.surgeFlash = 0;
    this.combo = 0; this.chainWindow = CFG.surge.comboWindow; this.comboTimer = 0; this.bestCombo = 0;
    this.surgeCharge = this.build.startSurges > 0 ? this.build.s.surgeMax : 0;
    this.surgePending = this.surgeCharge ? 1.25 : 0; this.surges = 0;
    this.eventTimer = 17; this.eventActive = null; this.eventIndex = this.rng.int(0, CFG.events.length - 1);
    this.touch = null;
    this.moved = false;
    const granted = this.build.grantStartingAbilities(this.rng, starter);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283, r = 180 + (i % 2) * 62;
      this.enemies.push(new Enemy(ENEMIES.mote, this.world.w / 2 + Math.cos(a) * r, this.world.h / 2 + Math.sin(a) * r, { hpScale: 1, dmgScale: 1, speedScale: 1 }));
    }
    this.state = "playing";
    this.audio.unlock(); this.audio.sfx("start");
    if (this.ui) { this.ui.hud(this); this.ui.updateAbilities(this); }
    this.particles.ring(this.player.x, this.player.y, { r: 24, color: "#ffd477", grow: 96, dur: 0.58 });
    if (granted.length > 1 && this.ui) this.ui.toast(granted.map(id => UPGRADE_MAP[id].name).join(" + "));
  }

  togglePause() { if (this.state === "playing") this.pause(); else if (this.state === "paused") this.resume(); }
  pause() {
    if (this.state === "intro") this.finishIntro();
    if (this.state !== "playing") return;
    this.touch = null;
    this.state = "paused";
    this.ui?.showPause();
  }
  finishIntro() {
    if (this.state !== "intro") return;
    this.ui.hideIntro();
    this.state = "playing";
    this.last = performance.now();
    this.player.iframes = Math.max(this.player.iframes, 0.65);
  }
  resume() { if (this.state !== "paused") return; this.state = "playing"; this.last = performance.now(); if (this.ui) this.ui.hidePause(); }
  toMenu() { this.state = "menu"; if (this.ui) this.ui.showMenu(); }
  bossActive() { return this.enemies.some(e => e.def.boss); }

  choose(choice) {
    const beforeMax = this.build.s.maxHp;
    this.build.applyChoice(choice);
    const afterMax = this.build.s.maxHp;
    if (afterMax > beforeMax) this.player.hp += (afterMax - beforeMax);
    this.player.hp = Math.min(this.player.hp, this.build.s.maxHp);
    if (this.surgeCharge >= this.build.s.surgeMax && !this.surgePending) this.surgePending = 0.16;
    // Brief grace on returning to a crowded arena.
    this.player.iframes = Math.max(this.player.iframes, 0.55);
    this.player.heal(this.build.s.levelHeal);
    forgeBurst(this, choice);
    if (this.ui) this.ui.updateAbilities(this);
    this.pendingLevelUps--;
    if (this.ui) this.ui.hideLevelup();
    if (this.pendingLevelUps > 0) {
      this.state = "levelup";
      this.offerChoices();
    } else this.state = "playing";
  }

  offerChoices(previous = []) {
    this.currentChoices = this.build.rollChoices(this.rng, 3, previous);
    this.ui?.levelup(this.currentChoices, this);
  }

  rerollChoices() {
    if (this.state !== "levelup" || this.build.rerolls <= 0) return false;
    this.build.rerolls--; this.audio.sfx("ui");
    this.offerChoices(this.currentChoices);
    return true;
  }

  endRun(reason) {
    if (this.state === "gameover") return;
    this.touch = null;
    this.state = "gameover";
    const dust = CFG.dustFromTime(this.time) + CFG.dustFromScore(this.score) + Math.floor(this.surges * 2);
    this.lastDust = dust;
    const previousBest = this.meta ? this.meta.best.score : 0;
    if (this.meta) this.meta.recordRun({ score: this.score, time: this.time, dust, level: this.level, kills: this.kills });
    this.audio.sfx("over");
    if (this.ui) this.ui.showGameOver({
      reason, time: this.time, level: this.level, kills: this.kills, score: this.score, dust,
      bestScore: this.meta ? this.meta.best.score : 0, isBest: this.score > previousBest,
      surges: this.surges, combo: this.bestCombo,
    });
  }

  loop(ts) {
    if (!this.last) this.last = ts;
    const raw = Math.max(0, (ts - this.last) / 1000); this.last = ts;
    let dt = Math.min(0.033, raw);
    // Adapt decorative density only when frames genuinely run slow.
    const frameMs = Math.min(50, raw * 1000);
    this.frameAvg = this.frameAvg * 0.94 + frameMs * 0.06;
    if (this.frameAvg > 26) this.quality = "low";
    else if (this.frameAvg < 20) this.quality = "normal";
    if (this.state === "intro") {
      this.introLeft -= raw;
      if (this.introLeft <= 0) this.finishIntro();
    } else if (this.state === "playing") {
      this.tGlobal += dt;
      this.simulate(dt);
      this.render();
      this.ui?.hud(this);
    }
    this._raf = requestAnimationFrame(this.frame);
  }

  simulate(dt) {
    if (this.state !== "playing") return;
    this.time += dt; this.score += dt * 2.2;
    this._inputVec();
    this.player.update(dt, this.input, this);
    if (this.player.hasInput) this.moved = true;
    this.overdrive = Math.max(0, this.overdrive - dt);
    this._spawn(dt);
    if (this.state === "intro") return;
    this._updateEvents(dt);
    this._slowPass();
    for (const e of this.enemies) e.update(dt, this);
    updateBoss(this, dt);
    this._separation();
    this._updateGravityPass(dt); // event vortex
    this._vortexPass(dt);        // Singularity Well ability
    this._combat(dt);
    this._updateBullets(dt);
    this._updateSeekers(dt);
    this._updateEnemyShots(dt);
    this._updatePickups(dt);
    this._updateMeteors(dt);
    this._updateBlooms(dt);
    this._finalizeKills();
    if (this.comboTimer > 0) { this.comboTimer -= dt; if (this.comboTimer <= 0) this.combo = 0; }
    if (this.surgePending > 0) {
      this.surgePending = Math.max(0, this.surgePending - dt);
      if (this.surgePending === 0) {
        this._triggerSurge();
        this._finalizeKills();
      }
    }
    this.shake = Math.max(0, Math.min(15, this.shake) - dt * 49);
    this.surgeFlash = Math.max(0, this.surgeFlash - dt * 2.8);
    this.pulseFlash = Math.max(0, this.pulseFlash - dt * 4);
    // ALL transient effect lifetimes advance in simulation time, never only while drawing.
    this._ageEffects(dt);
    this.particles.update(dt);
    if (this.player.hp <= 0) this.endRun("Consumed by the void.");
    else this._checkLevelup();
  }

  _ageEffects(dt) {
    const age = (arr) => {
      for (let i = arr.length - 1; i >= 0; i--) {
        const fx = arr[i]; fx.life -= dt;
        if (fx.life <= 0) { arr[i] = arr[arr.length - 1]; arr.pop(); }
      }
    };
    age(this.chainFx); age(this.pulses);
  }

  _inputVec() {
    if (this.touch) {
      const dx = this.touch.x - this.touch.ox, dy = this.touch.y - this.touch.oy, len = Math.hypot(dx, dy), max = 43;
      // Follow long drags so turning around never takes more than a thumb's width.
      if (len > max) {
        this.touch.ox = this.touch.x - dx * max / len;
        this.touch.oy = this.touch.y - dy * max / len;
      }
      if (len > 4) { const k = Math.min(1, len / max) / len; this.input = { dx: dx * k, dy: dy * k }; return; }
    }
    const k = this.keys;
    const dx = (k["d"] || k["arrowright"] ? 1 : 0) - (k["a"] || k["arrowleft"] ? 1 : 0);
    const dy = (k["s"] || k["arrowdown"] ? 1 : 0) - (k["w"] || k["arrowup"] ? 1 : 0);
    this.input = { dx, dy };
  }

  // ---------------- spawning ----------------
  _edgePos() {
    const W = this.world.w, H = this.world.h, m = 34, side = (Math.random() * 4) | 0;
    if (side === 0) return { x: rand(0, W), y: -m };
    if (side === 1) return { x: W + m, y: rand(0, H) };
    if (side === 2) return { x: rand(0, W), y: H + m };
    return { x: -m, y: rand(0, H) };
  }
  _spawn(dt) {
    const s = CFG.spawn;
    const interval = Math.max(s.minInterval, s.startInterval - (this.time / s.ramp) * (s.startInterval - s.minInterval));
    this.spawnAcc = Math.min(3, this.spawnAcc + (this.bossActive() ? 0.5 : 1) * dt / interval);
    const burst = this.time > 140 ? 2 : 1; let guard = 0;
    while (this.spawnAcc >= 1 && this.enemies.length < CFG.enemiesMax && guard < 10) {
      this.spawnAcc -= 1; guard++;
      for (let i = 0; i < burst; i++) this._spawnOne(false);
    }
    this.eliteTimer -= dt;
    if (this.eliteTimer <= 0 && !this.bossActive()) { this.eliteTimer = s.eliteEvery; this._spawnOne(true); }
    this.bossTimer -= dt;
    if (this.bossTimer <= 0 && !this.bossActive()) { this.bossTimer = s.bossEvery; this._spawnBoss(); }
  }
  _weightedDef() {
    const pool = Object.values(ENEMIES).filter(e => !e.boss && e.minWave <= this.time);
    let roll = Math.random() * pool.reduce((sum, def) => sum + def.weight, 0);
    return pool.find(def => (roll -= def.weight) < 0) || pool[0];
  }
  _spawnOne(elite) {
    const t = this.time, s = CFG.spawn; let def;
    if (elite) {
      const cands = Object.values(ENEMIES).filter(e => e.elite && !e.boss && e.minWave <= t);
      def = (cands.length && Math.random() < 0.72) ? pick(cands) : this._weightedDef();
    } else def = this._weightedDef();
    const pos = this._edgePos();
    const e = new Enemy(def, pos.x, pos.y, {
      hpScale: s.hpScale(t) * (elite ? 4.2 : 1), dmgScale: s.dmgScale(t) * (elite ? 1.25 : 1), speedScale: s.speedScale(t),
    });
    if (elite) { e.radius *= 1.45; e.elite = true; }
    this.enemies.push(e);
  }
  _spawnBoss() {
    const boss = spawnBoss(this);
    const { hint, cue } = boss.def;
    if (this.intros && this.ui?.bossIntro) {
      this.audio.sfx(cue);
      this.state = "intro";
      this.introLeft = 2.8;
      this.ui.bossIntro(boss.def, hint);
    } else {
      this.ui?.toast('<span class="g">' + boss.def.name + '</span> · ' + hint);
    }
  }

  // ---------------- events, surges, combat ----------------
  _updateEvents(dt) {
    if (this.eventActive) {
      this.eventActive.left -= dt;
      if (this.eventActive.left <= 0) { this.eventActive = null; this.eventTimer = 30; }
      return;
    }
    this.eventTimer -= dt;
    if (this.eventTimer > 0) return;
    const def = CFG.events[this.eventIndex % CFG.events.length]; this.eventIndex++;
    this.eventActive = { ...def, left: 9, max: 9 };
    this.audio.sfx("event");
    this.particles.ring(this.player.x, this.player.y, { r: 20, color: def.color, dur: 1.0, grow: 250, width: 6 });
    if (this.ui) this.ui.toast(def.desc);
  }

  _findDenseTarget() {
    const p = this.player, cell = 105, buckets = new Map();
    const key = (cx, cy) => cx * 100003 + cy;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const k = key(Math.floor(e.x / cell), Math.floor(e.y / cell));
      let b = buckets.get(k); if (!b) { b = []; buckets.set(k, b); } b.push(e);
    }
    let best = null, bestScore = -Infinity, r2 = cell * cell;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const cx = Math.floor(e.x / cell), cy = Math.floor(e.y / cell); let near = 0;
      for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) {
        const b = buckets.get(key(gx, gy)); if (!b) continue;
        for (const o of b) {
          const dx = o.x - e.x, dy = o.y - e.y;
          if (dx * dx + dy * dy < r2) near++;
        }
      }
      const pdx = e.x - p.x, pdy = e.y - p.y;
      const score = near * 12 - Math.sqrt(pdx * pdx + pdy * pdy) * 0.012;
      if (score > bestScore) { bestScore = score; best = e; }
    }
    return best;
  }

  _triggerSurge() {
    if (!this.player || this.state !== "playing" || this.surgePending > 0) return;
    const p = this.player, b = this.build.s, radius = b.surgeRadius + Math.min(40, this.combo) * 2.5;
    const damage = b.surgeDamage * (1 + this.level * 0.055) * (1 + Math.min(1, this.combo * 0.025));
    let hits = 0;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      if (d < radius + e.radius) {
        this.deal(e, damage * (1 - Math.min(0.45, d / radius * 0.45)), { color: "#ffd76a", quiet: e.elite });
        if (e.dead) e.surgeKill = true; // a surge cannot recharge the next surge
        if (e.hp > 0 && !e.boss) { const push = 14 + Math.min(28, this.combo * 1.1); e.x += dx / (d || 1) * push; e.y += dy / (d || 1) * push; }
        hits++;
      }
    }
    this.surges++; this.surgeCharge = 0;
    this.surgeFlash = hits > 2 ? .95 : .55;
    this.shake = Math.min(15, this.shake + (hits > 2 ? 8 : 4));
    this.player.heal(b.surgeHeal);
    const col = this.combo >= 15 ? "#ffe9a8" : (this.combo >= 7 ? "#ffbf55" : "#ff9a3c");
    this.particles.ring(p.x, p.y, { r: 12, color: "#fff2c4", dur: 0.55, grow: radius, width: 9 });
    this.particles.ring(p.x, p.y, { r: 10, color: col, dur: 0.72, grow: radius * 1.28, width: 5 });
    this.particles.burst(p.x, p.y, { count: 34, color: col, speed: [140, radius * 2.5], life: [0.42, 0.9], size: [2, 6], drag: 2.6 });
    if (hits && (this.surges <= 2 || hits >= 4)) this.particles.text(p.x, p.y + 51, `STAR SURGE ×${hits}`, "#ffe39a", 21);
    this.audio.sfx("surge");
  }

  _slowPass() {
    const b = this.build.s;
    for (const e of this.enemies) e.slow = 1;
    if (b.globalSlow > 0) for (const e of this.enemies) e.slow *= (1 - b.globalSlow);
    if (b.auraDps > 0) for (const e of this.enemies) if (Math.hypot(e.x - this.player.x, e.y - this.player.y) < b.auraRadius + e.radius) e.slow *= (1 - b.auraSlow);
  }

  _updateGravityPass(dt) {
    if (!this.eventActive || this.eventActive.id !== "gravity_well") {
      if (this.gravityWells.some(w => w.event)) this.gravityWells = this.gravityWells.filter(w => !w.event);
      return;
    }
    this.gravityTimer -= dt;
    if (this.gravityTimer <= 0) {
      this.gravityTimer = 2.8;
      const eventWells = this.gravityWells.filter(w => w.event);
      if (eventWells.length >= 2) { const old = eventWells[0]; const i = this.gravityWells.indexOf(old); if (i >= 0) this.gravityWells.splice(i, 1); }
      const t = this._findDenseTarget() || this.player;
      this.gravityWells.push({ x: t.x, y: t.y, life: 3.1, max: 3.1, radius: 130, color: "#9a7bff", event: true, tickAcc: 0 });
    }
  }

  // Short, bounded helper used by every vortex source.
  _vortexStep(w, dt, pull, damage, tickColor) {
    w.life -= dt;
    if (w.life <= 0) return;
    w.tickAcc = (w.tickAcc || 0) + dt;
    const doTick = w.tickAcc >= 0.09;
    if (doTick) w.tickAcc %= 0.09;
    const pullRadius = w.radius * (w.event ? 1.45 : 1.28);
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const dx = w.x - e.x, dy = w.y - e.y, d = Math.hypot(dx, dy);
      if (!e.boss && d > 1 && d < pullRadius) {
        const f = (1 - d / pullRadius) * pull * dt;
        e.x += dx / d * f; e.y += dy / d * f;
      }
      if (doTick && damage > 0 && d < w.radius + e.radius) this.deal(e, damage * 0.09, { tick: true, color: tickColor });
    }
  }

  _vortexPass(dt) {
    const b = this.build.s;
    for (let i = this.gravityWells.length - 1; i >= 0; i--) {
      const w = this.gravityWells[i];
      if (w.event) this._vortexStep(w, dt, 135, 11, "#9a7bff");
      else this._vortexStep(w, dt, 115, b.vortexDps, "#c28bff");
      if (w.life <= 0) { this.gravityWells[i] = this.gravityWells[this.gravityWells.length - 1]; this.gravityWells.pop(); }
    }
    if (b.vortexRate <= 0) return;
    this.vortexTimer -= dt;
    if (this.vortexTimer > 0) return;
    this.vortexTimer = 1 / b.vortexRate;
    const t = this._findDenseTarget();
    if (!t) return;
    const target = { x: t.x, y: t.y };
    if (this.gravityWells.filter(w => !w.event).length < Math.min(4, CFG.vortexMax)) {
      this.gravityWells.push({
        x: target.x, y: target.y, life: 2.7, max: 2.7, radius: 82 + b.vortexRadius,
        color: "#c28bff", event: false, tickAcc: 0,
      });
    }
  }

  deal(e, amount, { crit = false, tick = false, color = "#ffd27a", quiet = false, multiplier = 1 } = {}) {
    if (e.hp <= 0) return;
    amount *= multiplier;
    if (this.eventActive && this.eventActive.id === "ember_tide") amount *= 1.2;
    const before = e.hp;
    if (e.hit(amount, { tick })) e.dead = true;
    if (e.guard) {
      amount = before - e.hp;
      if (!amount) return;
    }
    if (tick) {
      if (Math.random() < 0.11 && !quiet) this.particles.burst(e.x, e.y, { count: 1, color, speed: [25, 85], life: [0.18, 0.36], size: [1, 2.4] });
    } else {
      if (!quiet) this.particles.text(e.x, e.y - e.radius - 2, (crit ? "✦" : "") + Math.round(amount), crit ? "#ffe188" : "#fff7e7", crit ? 19 : 13);
      this.particles.burst(e.x, e.y, { count: crit ? 7 : 4, color, speed: [55, crit ? 210 : 150], life: [0.22, 0.5], size: [1.5, 3.3] });
    }
  }

  _combat(dt) {
    const b = this.build.s, p = this.player;
    for (const e of this.enemies) {
      if (p.iframes > 0) break;
      // The swept hitbox of a charge is handled in updateBoss.
      if (e.hp <= 0 || e.rush || Math.hypot(e.x - p.x, e.y - p.y) >= e.radius + p.radius) continue;
      p.hurt(e.boss ? e.damage * .6 : e.damage, this);
      if (!e.boss) {
        const d = Math.atan2(e.y - p.y, e.x - p.x);
        e.x += Math.cos(d) * 7; e.y += Math.sin(d) * 7;
      }
    }
    p.attackCd -= dt;
    const targets = this.enemies;
    if (targets.length && (p.attackCd <= 0 || this.autoAim)) {
      let t = null, td = Infinity;
      for (const e of targets) {
        // When only the guard remains, turn auto-fire on the swarm.
        if (e.hp <= 0 || e.fullyGuarded) continue;
        const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
        if (d < td) { td = d; t = e; }
      }
      if (t && this.autoAim) this.mouseWorld = { x: t.x, y: t.y };
      if (t && p.attackCd <= 0) this._volley(p, b, t);
    }
    this._abilities(dt);
    this._hitBullets();
  }

  _volley(p, b, t) {
    const hot = this.overdrive > 0;
    p.attackCd = 1 / (b.attackRate * (this.eventActive?.id === "ember_tide" ? 1.15 : 1) * (hot ? 2 : 1));
    const baseA = Math.atan2(t.y - p.y, t.x - p.x), count = b.multishot + (hot ? 2 : 0), spread = 0.09;
    for (let i = 0; i < count; i++) {
      const a = baseA + Math.ceil(i / 2) * (i % 2 ? -spread : spread);
      this._fireBolt(p, b, a, hot);
    }
    this.audio.sfx("shoot"); this.particles.comet(p.x, p.y, baseA, "#ffd27a", 16);
  }

  _fireBolt(p, b, a, hot) {
    const crit = Math.random() < b.critChance, dmg = b.damage * (crit ? b.critMult : 1);
    const dx = Math.cos(a), dy = Math.sin(a), sp = b.bulletSpeed;
    if (this.bullets.length >= CFG.bulletsMax) this.bullets.shift();
    this.bullets.push(new Bullet(p.x + dx * 16, p.y + dy * 16, dx * sp, dy * sp, dmg,
      b.pierce + (hot ? 1 : 0), crit ? 5.2 : 4, b.range / sp, crit ? "#ffe188" : hot ? "#64f9ff" : "#ffd27a"));
  }

  _hitBullets() {
    for (const bl of this.bullets) {
      if (bl.dead) continue; let best = null, bd = Infinity;
      for (const e of this.enemies) {
        if (e.hp <= 0 || bl.hit.has(e)) continue;
        const r = e.radius + bl.radius, d2 = (e.x - bl.x) ** 2 + (e.y - bl.y) ** 2;
        if (d2 < r * r && d2 < bd) { bd = d2; best = e; }
      }
      if (best) {
        bl.hit.add(best); const crit = bl.color === "#ffe188";
        this.deal(best, bl.damage, { crit, multiplier: this.combo >= 12 ? 1.05 : 1 });
        this.audio.sfx("hit"); this.particles.comet(best.x, best.y, Math.atan2(bl.vy, bl.vx), crit ? "#ffe188" : "#ffbf6b", 22);
        if (bl.pierce > 0) bl.pierce--; else bl.dead = true;
      }
    }
  }

  _abilities(dt) {
    const b = this.build.s, p = this.player;
    this.orbitOrbs = [];
    if (b.orbitCount > 0) {
      const base = this.tGlobal * 2.25;
      for (let i = 0; i < b.orbitCount; i++) {
        const a = base + i / b.orbitCount * 6.283;
        this.orbitOrbs.push({ x: p.x + Math.cos(a) * b.orbitRadius, y: p.y + Math.sin(a) * b.orbitRadius, idx: i });
      }
      for (const o of this.orbitOrbs) for (const e of this.enemies) {
        if (e.hp > 0 && Math.hypot(e.x - o.x, e.y - o.y) < e.radius + 11) this.deal(e, b.orbitDps * dt, { tick: true, color: "#c7adff" });
      }
    }
    if (b.beamDps > 0) {
      const aim = Math.atan2(this.mouseWorld.y - p.y, this.mouseWorld.x - p.x);
      this.beamAngle = aim; this.beamLen = 440;
      const bx = p.x + Math.cos(aim) * this.beamLen, by = p.y + Math.sin(aim) * this.beamLen;
      for (const e of this.enemies) if (e.hp > 0 && segDist(e.x, e.y, p.x, p.y, bx, by) < b.beamWidth / 2 + e.radius) this.deal(e, b.beamDps * dt, { tick: true, color: "#ffd27a" });
    } else this.beamAngle = null;
    if (b.auraDps > 0) for (const e of this.enemies) {
      if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) < b.auraRadius + e.radius) this.deal(e, b.auraDps * dt, { tick: true, color: "#ff9a3c" });
    }
    this.chainTimer -= dt;
    if (b.chainDps > 0 && this.chainTimer <= 0) { this.chainTimer = 0.62; this._doChain(); }
    this.pulseTimer -= dt;
    if (b.pulseDps > 0 && this.pulseTimer <= 0) { this.pulseTimer = 1 / Math.max(0.35, b.pulseRate); this._doPulse(); }

    // Prism Rays: rotating, deterministic beams; no extra transient instances are allocated.
    if (b.prismCount > 0) {
      const base = this.tGlobal * b.prismSpeed, len = b.prismLength;
      for (let i = 0; i < b.prismCount; i++) {
        const a = base + i * 6.283 / b.prismCount;
        const bx = p.x + Math.cos(a) * len, by = p.y + Math.sin(a) * len;
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          if (segDist(e.x, e.y, p.x, p.y, bx, by) < 5 + e.radius) this.deal(e, b.prismDps * dt, { tick: true, color: "#ffd88a" });
        }
      }
    }
    // Seeker Flock: brief homing darts, hard-capped so the projectile count cannot creep.
    if (b.seekerRate > 0 && b.seekerCount > 0) {
      this.seekerTimer -= dt;
      if (this.seekerTimer <= 0) {
        this.seekerTimer = 1 / b.seekerRate;
        const aim = Math.atan2(this.mouseWorld.y - p.y, this.mouseWorld.x - p.x);
        for (let i = 0; i < b.seekerCount && this.seekers.length < CFG.seekerMax; i++) {
          const a = aim + (i - (b.seekerCount - 1) / 2) * 0.22;
          const dmg = b.seekerDamage * (1 + this.level * 0.035);
          this.seekers.push(new Seeker(p.x + Math.cos(a) * 17, p.y + Math.sin(a) * 17, a, dmg));
        }
        this.audio.sfx("shoot");
      }
    }
  }

  _doChain() {
    const b = this.build.s, p = this.player, list = this.enemies.filter(e => e.hp > 0);
    if (!list.length) return;
    let origin = list[0], od = Infinity;
    for (const e of list) { const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2; if (d < od) { od = d; origin = e; } }
    const path = [origin], used = new Set([origin]); let cur = origin;
    for (let s = 0; s < Math.max(0, b.chainCount - 1); s++) {
      let best = null, bd = Infinity;
      for (const e of list) {
        if (used.has(e)) continue;
        const d = Math.hypot(e.x - cur.x, e.y - cur.y);
        if (d < b.chainRange && d < bd) { bd = d; best = e; }
      }
      if (!best) break; used.add(best); path.push(best); cur = best;
    }
    for (let i = 0; i < path.length; i++) this.deal(path[i], b.chainDps * (i === 0 ? 1 : 0.74), { color: "#a98cff" });
    const pts = [{ x: p.x, y: p.y }, ...path.map(e => ({ x: e.x, y: e.y }))];
    this.chainFx.push({ pts: pts.slice(0, CFG.chainFxMax + 1), life: 0.24, max: 0.24 });
    if (this.chainFx.length > CFG.chainFxMax) this.chainFx.shift();
    this.audio.sfx("hit");
  }

  _doPulse() {
    const b = this.build.s, p = this.player, radius = 88 + b.pulseRadius, damage = b.pulseDps * (1 + this.level * 0.035);
    let hit = 0;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      if (d < radius + e.radius) {
        this.deal(e, damage, { color: "#ffd76a", quiet: true });
        if (e.hp > 0 && !e.boss) { e.x += dx / (d || 1) * 13; e.y += dy / (d || 1) * 13; }
        hit++;
      }
    }
    this.pulses.push({ x: p.x, y: p.y, radius, life: 0.42, max: 0.42 });
    if (this.pulses.length > CFG.pulseFxMax) this.pulses.shift();
    this.particles.ring(p.x, p.y, { r: 12, color: "#ffb14a", dur: 0.4, grow: radius, width: 5 });
    this.pulseFlash = Math.min(0.65, 0.22 + hit * 0.015); this.audio.sfx("pulse");
  }

  _updateBullets(dt) {
    const arr = this.bullets;
    for (let i = arr.length - 1; i >= 0; i--) {
      const bl = arr[i]; bl.update(dt);
      if (bl.dead || bl.x < -20 || bl.x > this.world.w + 20 || bl.y < -20 || bl.y > this.world.h + 20) {
        arr[i] = arr[arr.length - 1]; arr.pop();
      }
    }
  }

  _updateSeekers(dt) {
    const arr = this.seekers;
    for (let i = arr.length - 1; i >= 0; i--) {
      const s = arr[i]; s.update(dt, this);
      if (s.dead) { arr[i] = arr[arr.length - 1]; arr.pop(); }
    }
    if (arr.length > CFG.seekerMax) arr.splice(0, arr.length - CFG.seekerMax);
  }

  _spawnEnemyShot(e) {
    if (this.enemyShots.length >= CFG.enemyShotsMax) return;
    const p = this.player, a = Math.atan2(p.y - e.y, p.x - e.x), sp = 255;
    this.enemyShots.push({ x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 6, damage: e.damage, life: 3.2, dead: false });
  }
  _updateEnemyShots(dt) {
    const p = this.player, arr = this.enemyShots;
    for (let i = arr.length - 1; i >= 0; i--) {
      const s = arr[i];
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if (s.life <= 0 || s.x < -20 || s.x > this.world.w + 20 || s.y < -20 || s.y > this.world.h + 20) s.dead = true;
      if (!s.dead && segDist(p.x, p.y, s.x - s.vx * dt, s.y - s.vy * dt, s.x, s.y) < s.r + p.radius) {
        if (s.owner) bossStrike(this, s.owner);
        else p.hurt(s.damage, this);
        s.dead = true;
      }
      if (s.dead) { arr[i] = arr[arr.length - 1]; arr.pop(); }
    }
  }

  _updatePickups(dt) {
    const arr = this.pickups;
    for (let i = arr.length - 1; i >= 0; i--) {
      const pk = arr[i]; pk.update(dt, this);
      if (pk.dead) { arr[i] = arr[arr.length - 1]; arr.pop(); }
    }
  }
  _updateMeteors(dt) {
    const arr = this.meteors;
    for (let i = arr.length - 1; i >= 0; i--) {
      const m = arr[i]; m.update(dt, this);
      if (m.dead) { arr[i] = arr[arr.length - 1]; arr.pop(); }
    }
    let rate = this.build.s.meteorRate;
    if (this.eventActive && this.eventActive.id === "meteor_storm") rate += 1.45;
    if (rate > 0) {
      this.meteorAcc += rate * dt;
      while (this.meteorAcc >= 1 && this.meteors.length < CFG.meteorsMax) { this.meteorAcc -= 1; this._spawnMeteor(); }
      if (this.meteorAcc > 2) this.meteorAcc = 2;
    }
  }
  _spawnMeteor() {
    if (this.meteors.length >= CFG.meteorsMax) return;
    const b = this.build.s, p = this.player;
    let target = this._findDenseTarget();
    if (target && Math.hypot(target.x - p.x, target.y - p.y) > 430) target = null;
    let tx, ty;
    if (target) {
      const lead = Math.min(Math.hypot(target.x - p.x, target.y - p.y), 0.72 * target.speed * target.slow);
      tx = target.x + Math.cos(target.aim) * lead;
      ty = target.y + Math.sin(target.aim) * lead;
    }
    else { const a = rand(0, 6.283), r = rand(40, 210); tx = p.x + Math.cos(a) * r; ty = p.y + Math.sin(a) * r; }
    tx = clamp(tx, 30, this.world.w - 30); ty = clamp(ty, 30, this.world.h - 30);
    this.meteors.push(new Meteor(tx, ty, 54, (b.meteorDps || 28) * (1 + this.level * 0.04), 0.31));
  }
  meteorImpact(m) {
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - m.x, e.y - m.y);
      if (d < m.radius + e.radius) this.deal(e, m.damage * (1 - d / (m.radius + e.radius) * 0.35), { color: "#ff9a3c" });
    }
    this.particles.burst(m.x, m.y, { count: 14, color: "#ff9a3c", speed: [80, 320], life: [0.4, 0.82], size: [2, 5.5] });
    this.particles.ring(m.x, m.y, { r: 12, color: "#ff9a3c", dur: 0.5, grow: 80 });
    this.shake = Math.min(20, this.shake + 6); this.audio.sfx("kill");
  }

  _updateBlooms(dt) {
    const arr = this.blooms;
    for (let i = arr.length - 1; i >= 0; i--) {
      const b = arr[i]; b.life -= dt;
      if (b.life <= 0) { arr[i] = arr[arr.length - 1]; arr.pop(); }
    }
  }

  _separation() {
    const E = this.enemies; if (E.length < 2) return;
    const cell = 60, buckets = new Map();
    for (let i = 0; i < E.length; i++) {
      const e = E[i], k = ((e.x / cell) | 0) + ":" + ((e.y / cell) | 0);
      let b = buckets.get(k); if (!b) { b = []; buckets.set(k, b); } b.push(i);
    }
    for (let i = 0; i < E.length; i++) {
      const e = E[i], cx = (e.x / cell) | 0, cy = (e.y / cell) | 0;
      for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) {
        const b = buckets.get(gx + ":" + gy); if (!b) continue;
        for (const j of b) {
          if (j <= i) continue;
          const o = E[j], dx = o.x - e.x, dy = o.y - e.y, d2 = dx * dx + dy * dy, min = e.radius + o.radius;
          if (d2 > 0 && d2 < min * min) {
            // Swarms cannot push a boss off its telegraphed path.
            const d = Math.sqrt(d2), push = (min - d) * (e.boss || o.boss ? 1 : .5);
            const px = dx / d * push, py = dy / d * push;
            if (!e.boss) { e.x -= px; e.y -= py; }
            if (!o.boss) { o.x += px; o.y += py; }
          }
        }
      }
    }
  }

  // ---------------- kills / drops ----------------
  _finalizeKills() {
    // A Cinder Bloom can kill another foe. Repeat the queue so cascade kills are rewarded too,
    // with a hard cap so pathological chains cannot stall a frame.
    for (let pass = 0; pass < 8; pass++) {
      let any = false;
      const dead = this.enemies.filter(e => e.dead && !e._killed);
      for (const e of dead) { e._killed = true; this._onKill(e); any = true; }
      if (!any) break;
      this.enemies = this.enemies.filter(e => !e._killed);
    }
  }
  _onKill(e) {
    this.kills++;
    if (this.comboTimer > 0) this.combo++; else this.combo = 1;
    // The chain window tightens as the streak grows, so long chains require real momentum.
    this.comboTimer = this.chainWindow = Math.max(0.9, CFG.surge.comboWindow - this.combo * 0.02) + this.build.s.chainGrace;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    const gain = Math.round((e.def.xp * 2 + (e.elite ? 60 : 0) + (e.boss ? 900 : 0)) * (1 + Math.min(1.2, this.combo * 0.035)));
    this.score += gain;
    const ls = this.build.s.lifesteal; if (ls > 0) this.player.heal(ls);
    if (this.pickups.length < CFG.pickupsMax) this.pickups.push(new Pickup(e.x, e.y, "xp", e.def.xp * (e.elite ? 2.2 : 1.6)));
    const ore = e.def.ore * (1 + this.build.s.luck);
    if (ore > 0 && this.pickups.length < CFG.pickupsMax) this.pickups.push(new Pickup(e.x + rand(-8, 8), e.y + rand(-8, 8), "ore", ore));
    if (e.elite && !e.boss && Math.random() < 0.34) this.pickups.push(new Pickup(e.x, e.y, "surge", 1));
    const col = e.def.color, count = e.boss ? 34 : e.elite ? 14 : 5;
    this.particles.burst(e.x, e.y, { count, color: col, speed: [65, e.boss ? 420 : 250], life: [0.35, 0.8], size: [2, 6] });
    if (e.boss || e.elite || this.combo % 3 === 0) this.particles.ring(e.x, e.y, { r: 7, color: col, dur: 0.38, grow: e.boss ? 170 : 42 });
    this.audio.sfx("kill");
    if (this.build.s.blastChance > 0 && !e.noBloom && Math.random() < this.build.s.blastChance) this._spawnBloom(e);
    if (this.overdrive <= 0 && this.combo % CFG.overdrive.chain === 0) this._ignite();
    else if (this.combo === 5 || this.combo === 10) {
      this.particles.text(this.player.x, this.player.y + 44, `${this.combo}× BLAZING`, "#ffd76a", 20);
      this.audio.sfx("pickup");
    }
    if (e.def.splits) {
      const n = e.def.splits, s = CFG.spawn;
      for (let i = 0; i < n; i++) {
        const c = new Enemy(ENEMIES.mote, e.x + rand(-12, 12), e.y + rand(-12, 12), { hpScale: s.hpScale(this.time) * 0.5, dmgScale: s.dmgScale(this.time), speedScale: 1.2 });
        c.radius = 8; this.enemies.push(c);
      }
    }
    if (e.boss) {
      defeatBoss(this, e);
      this.particles.ring(e.x, e.y, { r: 24, color: "#ffd76a", dur: 0.95, grow: 300, width: 7 });
      for (let i = 0; i < 3; i++) this.pickups.push(new Pickup(e.x + Math.cos(i * 2.1) * 34, e.y + Math.sin(i * 2.1) * 34, "surge", 1));
      this.bossTimer = CFG.spawn.bossEvery;
    } else if (!e.surgeKill) {
      this.surgeCharge++;
      if (this.surgeCharge >= this.build.s.surgeMax) {
        this.surgeCharge = this.build.s.surgeMax;
        // Further kills before detonation should never delay or cancel the blast.
        this.surgePending = Math.min(this.surgePending || 0.16, 0.16);
      }
    }
  }

  _ignite() {
    this.drives++;
    this.overdrive = CFG.overdrive.duration;
    const p = this.player;
    p.heal(8);
    for (const pickup of this.pickups) pickup.homing = true;
    this.audio.sfx("overdrive");
    this.particles.ring(p.x, p.y, { color: "#70ffff", dur: 0.85, grow: 250, width: 5 });
    this.particles.burst(p.x, p.y, { count: 42, speed: [85, 360], life: [0.4, 0.92], color: "#62faff", size: [2, 6] });
    if (this.drives === 1) this.ui?.toast('<span class="ice">OVERDRIVE</span> &nbsp; Double fire rate + extra bolts');
  }

  _spawnBloom(source) {
    const b = this.build.s, radius = 38 + b.blastRadius;
    const damage = (b.blastDamage + this.level * 2) * (1 + this.level * 0.025);
    if (this.blooms.length >= CFG.bloomsMax) this.blooms.shift();
    this.blooms.push({ x: source.x, y: source.y, radius, life: 0.38, max: 0.38, color: source.def.color });
    for (const o of this.enemies) {
      if (o === source || o.hp <= 0) continue;
      const dx = o.x - source.x, dy = o.y - source.y, d = Math.hypot(dx, dy);
      if (d < radius + o.radius) {
        this.deal(o, damage * (1 - Math.min(0.4, d / radius * 0.4)), { color: "#ffbf66", quiet: true });
      }
    }
    this.particles.burst(source.x, source.y, { count: 10, color: "#ffb45c", speed: [70, 220], life: [0.25, 0.52], size: [1.8, 4.2] });
    this.particles.ring(source.x, source.y, { r: 8, color: "#ffb45c", dur: 0.34, grow: radius, width: 4 });
  }

  collectPickup(pk) {
    if (pk.type === "ore") {
      this.score += Math.round(pk.value * 14 * (1 + Math.min(0.6, this.combo * 0.015)));
      this.oreTotal += pk.value; this.audio.sfx("ore");
      this.particles.burst(pk.x, pk.y, { count: 3, color: "#5ef2d6", speed: [40, 120], life: [0.2, 0.4], size: [1, 2.5] });
    } else if (pk.type === "surge") {
      this.surgeCharge = this.build.s.surgeMax; this.surgePending = 0.1; this.player.heal(8); this.audio.sfx("level");
      this.particles.text(pk.x, pk.y - 12, "SURGE READY", "#ffd76a", 16);
      this.particles.ring(pk.x, pk.y, { r: 8, color: "#ffd76a", dur: 0.5, grow: 60, width: 4 });
    } else {
      this.xp += pk.value; this.audio.sfx("pickup");
      while (this.xp >= this.xpNext) {
        this.xp -= this.xpNext; this.level++; this.xpNext = CFG.xpToNextLevel(this.level); this.pendingLevelUps++;
      }
    }
  }

  _checkLevelup() {
    if (this.pendingLevelUps > 0 && this.state === "playing") {
      this.state = "levelup"; this.audio.sfx("level");
      this.offerChoices();
    }
  }

  // ---------------- rendering ----------------
  render() {
    const ctx = this.ctx, sh = this.reducedMotion ? 0 : Math.min(9, this.shake * 0.55);
    const sx = (Math.random() * 2 - 1) * sh, sy = (Math.random() * 2 - 1) * sh;
    ctx.setTransform(this.viewScale, 0, 0, this.viewScale, sx * this.viewScale, sy * this.viewScale);
    const W = this.world.w, H = this.world.h;
    ctx.clearRect(-80, -80, W + 160, H + 160);
    this._drawBackground(ctx);
    if (this.state === "menu") { this.particles.draw(ctx); return; }
    this._drawGravityWells(ctx);
    for (const q of this.blooms) this._drawBloom(ctx, q);
    for (const pk of this.pickups) pk.draw(ctx);
    for (const e of this.enemies) if (!e.boss) e.draw(ctx);
    if (this.overdrive > 0) {
      const {x,y} = this.player;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.translate(x,y);
      ctx.rotate(this.time * 4);
      ctx.strokeStyle = "#75faff";
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath(); ctx.arc(0,0,27,0,1.12); ctx.stroke();
        ctx.fillStyle = "#b9ffff"; ctx.fillRect(24,-3,6,6);
      }
      ctx.restore();
    }
    for (const o of this.orbitOrbs) this._drawOrb(ctx, o.x, o.y, o.idx || 0);
    if (this.player) this._drawPrisms(ctx);
    for (const b of this.bullets) b.draw(ctx);
    for (const s of this.seekers) s.draw(ctx);
    if (this.beamAngle !== null && this.player) this._drawBeam(ctx);
    this._drawChains(ctx); this._drawPulses(ctx);
    for (const m of this.meteors) m.draw(ctx);
    // Keep hazards and boss projectiles visible above beams and bolt swarms.
    drawWarnings(ctx, this);
    for (const e of this.enemies) if (e.boss) drawBoss(ctx, e);
    for (const s of this.enemyShots) drawEnemyShot(ctx, s);
    if (this.player) this.player.draw(ctx, this.tGlobal);
    this.particles.draw(ctx, this.quality === "low" ? CFG.fxBudget.lowQualityParticles : CFG.fxBudget.softParticles);
    this._drawAim(ctx);
    this._drawOverlay(ctx);
  }

  _drawBackground(ctx) {
    const W = this.world.w, H = this.world.h, t = this.tGlobal;
    ctx.fillStyle = "#090924";
    ctx.fillRect(-80, -80, W + 160, H + 160);
    if (this.arena?.naturalWidth) {
      ctx.save();
      if (W < H) { ctx.translate(W,0); ctx.rotate(Math.PI/2); }
      ctx.drawImage(this.arena, 0, 0, Math.max(W,H), Math.min(W,H));
      ctx.restore();
    }

    for (const s of this.stars) {
      const a = .04 + .25 * (.5 + .5 * Math.sin(t * s.sp + s.tw));
      ctx.fillStyle = rgba(s.hue, a); ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
      if (s.r > 1.45) {
        ctx.strokeStyle = rgba(s.hue, a * .4); ctx.lineWidth = .8;
        ctx.beginPath(); ctx.moveTo(s.x - 3, s.y); ctx.lineTo(s.x + 3, s.y); ctx.moveTo(s.x, s.y - 3); ctx.lineTo(s.x, s.y + 3); ctx.stroke();
      }
    }
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (const e of this.embers) {
      const y = ((e.y - t * e.sp) % (H + 40) + (H + 40)) % (H + 40) - 20, x = e.x + Math.sin(t * .6 + e.ph) * 14;
      ctx.fillStyle = rgba("#ffb45f", .12 + .13 * Math.sin(t * 1.6 + e.ph)); ctx.beginPath(); ctx.arc(x, y, e.r, 0, 6.283); ctx.fill();
    }
    ctx.restore();

    const ev = this.eventActive;
    if (ev) {
      const k = Math.min(1, ev.left * 2, (ev.max - ev.left) * 2), tint = ev.id === "gravity_well" ? [135,100,255] : [255,140,50];
      const eg = ctx.createRadialGradient(W / 2, H / 2, H * .25, W / 2, H / 2, W * .7);
      eg.addColorStop(0, `rgba(${tint[0]},${tint[1]},${tint[2]},0)`);
      eg.addColorStop(1, `rgba(${tint[0]},${tint[1]},${tint[2]},${.12 * k})`);
      ctx.fillStyle = eg; ctx.fillRect(-80, -80, W + 160, H + 160);
      if (ev.id === "meteor_storm") {
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < 10; i++) {
          const sx2 = ((t * (170 + i * 13) + i * 149) % (W + 220)) - 80, sy2 = ((t * (110 + i * 8) + i * 97) % (H + 160)) - 30;
          ctx.strokeStyle = "rgba(255,173,82,.22)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(sx2, sy2); ctx.lineTo(sx2 + 34, sy2 - 20); ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  _drawGravityWells(ctx) {
    for (const w of this.gravityWells) {
      const k = Math.min(1, w.life * 2.1, (w.max - w.life) * 2.5), r = Math.max(1, w.radius * k);
      const col = w.color || "#9a7bff";
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      const g = ctx.createRadialGradient(w.x, w.y, 0, w.x, w.y, r);
      g.addColorStop(0, "rgba(8,3,18,.65)"); g.addColorStop(.22, rgba(col, .2)); g.addColorStop(.6, rgba(col, .075)); g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(w.x, w.y, r, 0, 6.283); ctx.fill();
      ctx.strokeStyle = rgba(col, .34 * k); ctx.lineWidth = 1.8;
      for (let i = 0; i < 3; i++) {
        const rot = this.tGlobal * (1.1 + i * .34) * (w.event ? 1 : -1);
        ctx.beginPath(); ctx.arc(w.x, w.y, r * (.33 + i * .23), rot, rot + 3.6); ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawOrb(ctx, x, y, idx) {
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(x, y, 0, x, y, 23);
    g.addColorStop(0, "rgba(235,220,255,.98)"); g.addColorStop(.22, "rgba(181,151,255,.85)"); g.addColorStop(.58, "rgba(126,86,255,.35)"); g.addColorStop(1, "rgba(126,86,255,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 23, 0, 6.283); ctx.fill();
    ctx.strokeStyle = "rgba(224,208,255,.65)"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(x, y, 11 + Math.sin(this.tGlobal * 6 + idx) * 1.5, 0, 6.283); ctx.stroke();
    ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = "#fff7ec";
    ctx.beginPath(); ctx.arc(x, y, 4.6, 0, 6.283); ctx.fill(); ctx.restore();
  }

  _drawBeam(ctx) {
    const p = this.player, b = this.build.s, a = this.beamAngle, len = this.beamLen || 440;
    const x2 = p.x + Math.cos(a) * len, y2 = p.y + Math.sin(a) * len, px = -Math.sin(a), py = Math.cos(a), w = b.beamWidth / 2;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const glow = ctx.createLinearGradient(p.x, p.y, x2, y2);
    glow.addColorStop(0, "rgba(255,230,170,.86)"); glow.addColorStop(.55, "rgba(255,150,60,.5)"); glow.addColorStop(1, "rgba(255,120,40,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.moveTo(p.x + px * w * 1.9, p.y + py * w * 1.9);
    ctx.lineTo(x2 + px * w * 1.15, y2 + py * w * 1.15);
    ctx.lineTo(x2 - px * w * 1.15, y2 - py * w * 1.15);
    ctx.lineTo(p.x - px * w * 1.9, p.y - py * w * 1.9);
    ctx.closePath(); ctx.fill();
    const core = ctx.createLinearGradient(p.x, p.y, x2, y2);
    core.addColorStop(0, "rgba(255,255,235,.98)"); core.addColorStop(.72, "rgba(255,218,145,.8)"); core.addColorStop(1, "rgba(255,180,90,0)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.moveTo(p.x + px * w * .48, p.y + py * w * .48);
    ctx.lineTo(x2 + px * w * .15, y2 + py * w * .15);
    ctx.lineTo(x2 - px * w * .15, y2 - py * w * .15);
    ctx.lineTo(p.x - px * w * .48, p.y - py * w * .48);
    ctx.closePath(); ctx.fill();
    const muzz = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 28);
    muzz.addColorStop(0, "rgba(255,244,210,.95)"); muzz.addColorStop(.3, "rgba(255,167,68,.55)"); muzz.addColorStop(1, "rgba(255,130,45,0)");
    ctx.fillStyle = muzz; ctx.beginPath(); ctx.arc(p.x, p.y, 28, 0, 6.283); ctx.fill();
    ctx.restore();
  }

  _drawChains(ctx) {
    for (const c of this.chainFx) {
      const k = Math.max(0, c.life / c.max);
      ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round"; ctx.lineJoin = "round";
      for (const [width, color, alpha] of [[8, "#6d47ff", .27], [3.4, "#bca5ff", .9], [1.2, "#ffffff", .95]]) {
        ctx.strokeStyle = rgba(color, alpha * k); ctx.lineWidth = width * k + .5; ctx.beginPath();
        for (let i = 0; i < c.pts.length; i++) {
          const pt = c.pts[i], prev = i ? c.pts[i - 1] : c.pts[0];
          if (!i) { ctx.moveTo(pt.x, pt.y); continue; }
          const mx = (prev.x + pt.x) / 2, my = (prev.y + pt.y) / 2;
          ctx.lineTo(mx + (i % 2 ? 11 : -11), my + (i % 3 ? -9 : 7)); ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawPulses(ctx) {
    for (const q of this.pulses) {
      const k = 1 - q.life / q.max, r = 20 + q.radius * (1 - Math.pow(1 - k, 2.2));
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = rgba("#ffd27a", .8 * (1 - k)); ctx.lineWidth = 7 * (1 - k) + 1;
      ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 6.283); ctx.stroke();
      ctx.strokeStyle = rgba("#fff4d5", .7 * (1 - k)); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(q.x, q.y, r * .88, 0, 6.283); ctx.stroke(); ctx.restore();
    }
  }

  _drawPrisms(ctx) {
    const b = this.build.s, p = this.player, n = b.prismCount, len = b.prismLength;
    if (!n) return;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < n; i++) {
      const a = this.tGlobal * b.prismSpeed + i * 6.283 / n;
      const x2 = p.x + Math.cos(a) * len, y2 = p.y + Math.sin(a) * len;
      const g = ctx.createLinearGradient(p.x, p.y, x2, y2);
      const col = i % 2 ? "#ff9f56" : "#bca0ff";
      g.addColorStop(0, rgba("#fff2ce", .64)); g.addColorStop(.16, rgba(col, .48)); g.addColorStop(1, rgba(col, 0));
      ctx.strokeStyle = g; ctx.lineCap = "round"; ctx.lineWidth = 9; ctx.globalAlpha = .2;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.globalAlpha = .8; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.globalAlpha = .8; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x2, y2, 3.5, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }

  _drawBloom(ctx, b) {
    const k = 1 - b.life / b.max, r = 8 + b.radius * (1 - Math.pow(1 - k, 2));
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
    g.addColorStop(0, rgba("#fff0c3", .55 * (1 - k))); g.addColorStop(.45, rgba(b.color, .24 * (1 - k))); g.addColorStop(1, rgba(b.color, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 6.283); ctx.fill();
    ctx.strokeStyle = rgba("#ffd493", .76 * (1 - k)); ctx.lineWidth = 4 * (1 - k) + 1;
    ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 6.283); ctx.stroke(); ctx.restore();
  }

  _drawAim(ctx) {
    if (!this.player || this.state !== "playing" || this.autoAim) return;
    const p = this.player, x = this.mouseWorld.x, y = this.mouseWorld.y;
    const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
    if (d < 14) return;
    const a = Math.atan2(dy, dx), cx = p.x + Math.cos(a) * Math.min(d, 36), cy = p.y + Math.sin(a) * Math.min(d, 36);
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = rgba("#ffd27a", .32); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(x, y, 11, 0, 6.283); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 18, y); ctx.lineTo(x - 7, y); ctx.moveTo(x + 7, y); ctx.lineTo(x + 18, y); ctx.moveTo(x, y - 18); ctx.lineTo(x, y - 7); ctx.moveTo(x, y + 7); ctx.lineTo(x, y + 18); ctx.stroke();
    ctx.fillStyle = rgba("#fff0c8", .8); ctx.beginPath(); ctx.arc(cx, cy, 2.2, 0, 6.283); ctx.fill(); ctx.restore();
  }

  _drawOverlay(ctx) {
    const W = this.world.w, H = this.world.h;
    const v = ctx.createRadialGradient(W / 2, H / 2, H * .34, W / 2, H / 2, Math.max(W,H) * .65);
    v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.20)");
    ctx.fillStyle = v; ctx.fillRect(-80, -80, W + 160, H + 160);
    if (!this.reducedMotion && this.player && this.player.hurtFlash > 0) {
      ctx.fillStyle = rgba("#ff2a2a", this.player.hurtFlash * .26); ctx.fillRect(-80, -80, W + 160, H + 160);
    }
    if (this.player && this.build && this.player.hp / this.build.s.maxHp < .3) {
      const pulse = .11 + .09 * Math.sin(this.tGlobal * 5);
      const g = ctx.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, W * .62);
      g.addColorStop(0, "rgba(255,0,0,0)"); g.addColorStop(1, rgba("#ff2a2a", pulse));
      ctx.fillStyle = g; ctx.fillRect(-80, -80, W + 160, H + 160);
    }
    if (!this.reducedMotion && this.surgeFlash > 0) {
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = rgba("#ffd76a", this.surgeFlash * .13); ctx.fillRect(-80, -80, W + 160, H + 160);
      ctx.restore();
    }
    if (!this.reducedMotion && this.pulseFlash > 0) {
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = rgba("#ffb14a", this.pulseFlash * .12); ctx.fillRect(-80, -80, W + 160, H + 160);
      ctx.restore();
    }
  }
}
