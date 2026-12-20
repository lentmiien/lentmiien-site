import { ALL_GEMS, COURSES, GEM_REACH, RingRun } from './challenges.mjs';
import { RunRecords } from './records.mjs';
import { playground, rampCoords } from './stages.mjs';
import { POWERS, powerStats } from './powers.mjs';

export { playground, POWERS, powerStats };

// Coordinates are in metres. Heading zero faces +Z, so positive X is the driver's left.
export const RADIUS = 145;
export const STEP = 1 / 120;
export const GOALS = [
  { name: 'Smash toys', type: 'smash', total: 8 },
  { name: 'Make jumps', type: 'jump', total: 3 },
  { name: 'Open gifts', type: 'gift', total: 2 },
  { name: 'Pop beach balls', type: 'ball', total: 4 },
  { name: 'Score points', type: 'score', total: 2000 },
];
const clamp = (n, lo = -1, hi = 1) => Math.min(hi, Math.max(lo, n));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const axis = (n) => Number.isFinite(n) ? clamp(n) : 0;

export class Rally {
  constructor(stage = 'pier', levels = {}) {
    this.stage = stage;
    Object.assign(this, playground(stage));
    this.reset(levels);
  }

  reset(levels, { gems = 0, ringRun = false } = {}) {
    this.gems = gems;
    this.race = ringRun ? new RingRun(this.stage) : null;
    if (levels || !this.powerStats) {
      this.powerStats = Object.fromEntries(Object.keys(POWERS).map(key => [key, powerStats(key, levels?.[key])]));
    }
    this.ticks = 0;
    this.records = new RunRecords(1 / STEP);
    this.car = { x: 0, y: 0, z: -55, heading: 0, speed: 0, steer: 0, vy: 0,
      airborne: false, ramp: null, pitch: 0, airTime: 0, flight: 0 };
    this.powers = Object.fromEntries(Object.keys(POWERS).map(key => [key, 0]));
    this.nextPulseTick = 0;
    this.score = this.stars = this.progress = this.smashes = this.jumps = 0;
    this.combo = this.comboTime = this.bestCombo = this.elapsed = this.remainder = 0;
    this.events = [];
    this.jumpHeld = false;
    this.jumpBuffer = 0;
    for (const t of this.targets) {
      t.active = true;
      t.respawn = 0;
    }
  }

  get goal() {
    return GOALS[this.stars % GOALS.length];
  }

  get rainbow() {
    return this.stars >= GOALS.length;
  }

  award(kind, points) {
    this.score += points;
    const goal = this.goal;
    if (goal.type === 'score') this.progress += points;
    else if (goal.type === kind || (goal.type === 'smash' && kind !== 'jump')) this.progress++;
    if (this.progress >= goal.total) {
      this.stars++;
      this.progress = 0;
      this.score += 500;
      this.events.push({ type: 'star', stars: this.stars });
    }
  }

  smash(t) {
    t.active = false;
    t.respawn = 10;
    this.smashes++;
    this.combo = Math.min(5, this.combo + 1);
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.comboTime = 3.5;
    const bonus = this.powers.gold ? this.powerStats.gold.multiplier : 1;
    const points = Math.round((t.power ? 200 : 100) * this.combo * bonus);
    this.events.push({ type: 'smash', x: t.x, z: t.z, kind: t.type, points, combo: this.combo });
    this.award(t.type, points);
    if (t.power) {
      if (t.power === 'pulse' && !this.powers.pulse) this.nextPulseTick = this.ticks;
      this.powers[t.power] = this.powerStats[t.power].duration;
      this.events.push({ type: 'power', power: t.power });
    }
  }

  smashNearby(radius) {
    for (const t of this.targets) {
      if (t.active && distance(this.car, t) <= radius) this.smash(t);
    }
  }

  launch(ramp) {
    const c = this.car;
    c.ramp = null;
    c.airborne = true;
    c.airTime = 0;
    c.vy = (ramp ? 14 + Math.abs(c.speed) * 0.14 : 12) + (this.powers.spring ? this.powerStats.spring.lift : 0);
    c.flight = (c.vy + Math.sqrt(c.vy ** 2 + 64 * c.y)) / 32;
    this.jumpBuffer = 0;
    this.events.push({ type: 'jump' });
  }

  move(dt, throttle, steer) {
    const c = this.car;
    const boost = this.powers.rocket > 0;
    const max = throttle < 0 ? 14 : boost ? this.powerStats.rocket.speed : 26;
    const acceleration = !throttle ? 13 : throttle * c.speed < 0 ? 42 : boost ? 28 : 16;
    c.speed += clamp(throttle * max - c.speed, -acceleration * dt, acceleration * dt);
    c.steer += (steer - c.steer) * (1 - Math.exp(-12 * dt));
    // Allow turning on the spot, and retain a little air control during stunts.
    const yaw = 2.45 - Math.abs(c.speed) * 0.024;
    c.heading -= c.steer * yaw * (c.speed < -0.1 ? -1 : 1) * (c.airborne ? 0.64 : 1) * dt;
    c.x += c.speed * Math.sin(c.heading) * dt;
    c.z += c.speed * Math.cos(c.heading) * dt;
    const radius = Math.hypot(c.x, c.z);
    if (radius > RADIUS - 3) {
      // A friendly bumper sends the car back into play even on a glancing hit.
      const nx = c.x / radius, nz = c.z / radius;
      c.x = nx * (RADIUS - 3.5);
      c.z = nz * (RADIUS - 3.5);
      const dx = Math.sin(c.heading), dz = Math.cos(c.heading);
      const push = 2 * (dx * nx + dz * nz) + 0.45 * Math.sign(c.speed);
      c.heading = Math.atan2(dx - nx * push, dz - nz * push);
      this.events.push({ type: 'bounce' });
    }
  }

  vertical(dt) {
    const c = this.car;
    if (!c.airborne && this.jumpBuffer > 0) this.launch(false);
    let deck = null, height = 0;
    for (const r of this.ramps) {
      if (Math.abs(r.x - c.x) > 18 || Math.abs(r.z - c.z) > 18) continue;
      const { along, side } = rampCoords(r, c);
      if (Math.abs(side) <= r.width / 2 && along >= 0 && along <= r.length) {
        deck = r;
        height = r.height * along / r.length;
        break;
      }
    }

    if (c.airborne) {
      c.airTime += dt;
      c.vy -= 32 * dt;
      c.y += c.vy * dt;
      c.pitch = clamp(c.vy / 60, -0.32, 0.32);
      if (c.y > height || c.vy > 0) return;
      // Land on the deck if we hopped onto a ramp from the side.
      c.airborne = false;
      c.vy = 0;
      this.jumps++;
      const points = 50 * Math.ceil(c.airTime);
      const radius = this.powers.spring ? this.powerStats.spring.radius : 7;
      this.events.push({ type: 'land', points, x: c.x, z: c.z, radius });
      this.award('jump', points);
      this.smashNearby(radius);
    } else if (c.ramp && !deck && c.y > 0.45) {
      this.launch(true);
      return;
    } else if (!c.ramp && deck && height > 0.45) {
      // The tall end doubles as a trampoline, so it never blocks a child.
      c.y = height;
      this.launch(true);
      return;
    }
    c.ramp = deck;
    c.y = height;
    c.pitch = deck ? Math.atan2(deck.height, deck.length) * Math.cos(c.heading - deck.heading) : 0;
  }

  collectGems() {
    const gems = COURSES[this.stage].gems;
    for (let i = 0; i < gems.length; i++) {
      const bit = 1 << i;
      if (this.gems & bit) continue;
      const [x, z] = gems[i];
      if (Math.hypot(this.car.x - x, this.car.z - z) <= GEM_REACH) {
        this.gems |= bit;
        this.events.push({ type: 'gem', x, z });
      }
    }
  }

  tick(dt, throttle, steer) {
    const { score, stars } = this;
    this.ticks++;
    this.elapsed = this.ticks * STEP;
    for (const power in this.powers) {
      const left = this.powers[power] - dt;
      this.powers[power] = left > 1e-10 ? left : 0;
    }
    this.comboTime = Math.max(0, this.comboTime - dt);
    if (!this.comboTime) this.combo = 0;
    this.move(dt, throttle, steer);
    this.vertical(dt);
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    // A parked car must move outside the reach of active powers before a toy can return.
    const clearance = Math.max(16, this.powers.magnet ? this.powerStats.magnet.radius : 0,
      this.powers.pulse ? this.powerStats.pulse.radius : 0, this.powers.spring ? this.powerStats.spring.radius : 0);
    for (const t of this.targets) {
      if (!t.active) {
        t.respawn -= dt;
        if (t.respawn <= 0 && distance(this.car, t) > clearance) t.active = true;
      } else if (distance(this.car, t) <= (this.powers.magnet ? this.powerStats.magnet.radius : 3.8) &&
          (this.car.y < 3.6 || this.powers.magnet)) {
        this.smash(t);
      }
    }
    if (this.powers.pulse && this.ticks >= this.nextPulseTick) {
      const radius = this.powerStats.pulse.radius;
      this.nextPulseTick = this.ticks + 2 / STEP;
      this.events.push({ type: 'pulse', x: this.car.x, z: this.car.z, radius });
      this.smashNearby(radius);
    }
    if (this.gems !== ALL_GEMS) this.collectGems();
    this.race?.update(this.car, this.ticks, STEP, this.events);
    this.records.update(this.ticks, this.score - score, this.stars - stars);
  }

  update(dt, input = {}) {
    this.events.length = 0;
    if (!Number.isFinite(dt) || dt <= 0) return this.events;
    if (input.jump === true && !this.jumpHeld) this.jumpBuffer = 0.18;
    this.jumpHeld = input.jump === true;
    const steer = axis(input.steer), throttle = axis(input.throttle);
    this.remainder += Math.min(dt, 0.1);
    while (this.remainder + 1e-10 >= STEP) {
      this.tick(STEP, throttle, steer);
      this.remainder -= STEP;
    }
    return this.events;
  }
}
