import { POWERS } from './progress.mjs';

export const RINGS = 16;
export const SILVER = 5;
export const GOLD = 10;
export const SPIN_WINDOW = 1.55;
export const COOLDOWN = 1.65;
export const STEP = 1 / 60;
const cruise = 23;
const clamp = n => Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : 0;
const points = { ring: 200, star: 40, gem: 500, balloon: 100 };
const distances = { ring: 8, star: 4.4, gem: 5.5, balloon: 5 };
const lanes = [[11, 0], [-11, 0], [0, 8.5], [-11, 3], [11, -3], [0, -8.5], [-11, -3]];

// Locations use distance along the route and offsets right/up from the pilot's
// guide. This keeps the play corridor and hit tests consistent around turns.
function layout(length, stage, gems) {
  const items = [];
  const section = length / RINGS;
  const sign = stage === 'candy' ? -1 : 1;
  const shift = stage === 'frost' ? 2 : 0;
  for (let i = 0; i < RINGS; i++) {
    function put(at, kind, x = 0, y = 0, bit = 0) {
      items.push({ d: (i + at) * section, kind, x, y, bit, hit: false });
    }
    const side = (i % 2 ? -1 : 1) * sign;
    put(0.56, 'ring');
    put(0.34, 'star');
    put(0.77, 'star');
    put(0.91, 'star');
    if (i % 2 === 1 && i < 15) {
      const index = (i - 1) / 2;
      const [x, y] = lanes[(index + shift) % lanes.length];
      const bit = 1 << index;
      put(0.1, gems & bit ? 'star' : 'gem', x * sign, y, bit);
      put(0.21, 'star', x * sign * 0.7, y * 0.7);
      put(0.1, 'balloon');
    } else {
      put(0.08, i ? 'balloon' : 'star');
      put(0.21, 'star');
      put(0.14, 'balloon', side * 10, 3);
      put(0.2, 'balloon', side * 11, -2);
    }
    // A spin bursts the whole balloon fan just beyond each hoop.
    put(0.61, 'balloon', side * 10, 2);
    put(0.61, 'balloon', -side * 10, -2);
    if (i % 3 === 0) {
      put(0.72, ['boost', 'magnet', 'double'][(i / 3 + shift) % 3]);
    }
  }
  return items.sort((a, b) => a.d - b.d);
}

export class Flight {
  constructor(length, data) {
    this.length = length;
    this.gems = data.records[data.stage].gems;
    this.items = layout(length, data.stage, this.gems);
    this.rings = this.items.filter(item => item.kind === 'ring');
    this.jewels = this.items.filter(item => item.kind === 'gem');
    this.powers = { boost: 0, magnet: 0, double: 0 };
    this.levels = { ...data.levels };
    this.events = [];
    this.x = this.y = this.vx = this.vy = this.distance = this.time = this.remainder = 0;
    this.speed = 20;
    this.duration = 1;
    this.roll = this.cooldown = this.combo = this.chain = 0;
    this.score = this.stars = this.hoops = this.spins = this.pops = this.medal = 0;
    this.finished = this.spinHeld = this.queued = false;
    this.tapX = this.tapY = 0;
    this.aim = null;
  }

  get nextGem() {
    return this.jewels.find(item => !item.hit && item.d > this.distance);
  }

  get nextRing() {
    return this.rings.find(item => !item.hit && item.d > this.distance);
  }

  get gemInReach() {
    const gem = this.nextGem;
    return gem && gem.d - this.distance < 46 ? gem : null;
  }

  get secondsToRing() {
    const ring = this.nextRing;
    if (!ring) return Infinity;
    // A rocket may run out on approach. Budget the rest at cruise speed so
    // even the earliest tap during the prompt carries through the ring.
    const gap = ring.d - this.distance;
    const boosted = Math.min(this.powers.boost, gap / this.speed);
    return boosted + (gap - boosted * this.speed) / Math.min(cruise, this.speed);
  }

  get spinReady() {
    return !this.cooldown && this.secondsToRing <= SPIN_WINDOW;
  }

  advance(seconds, input = {}) {
    this.events.length = 0;
    if (this.finished || !Number.isFinite(seconds) || seconds < 0) return;
    this.remainder += Math.min(0.15, seconds);
    if (input.spin && !this.spinHeld) this.queued = true;
    this.spinHeld = Boolean(input.spin);
    // A high-refresh display can sample a tap between simulation steps.
    this.tapX = clamp(input.x) || this.tapX;
    this.tapY = clamp(input.y) || this.tapY;
    if (this.remainder < STEP) return;
    while (this.remainder >= STEP && !this.finished) {
      this.step(this.tapX, this.tapY);
      this.remainder -= STEP;
    }
    this.tapX = this.tapY = 0;
  }

  step(x, y) {
    this.time += STEP;
    this.roll = Math.max(0, this.roll - STEP);
    this.cooldown = Math.max(0, this.cooldown - STEP);
    if (this.queued) {
      this.queued = false;
      if (!this.cooldown) {
        // Stretch an early spin to meet the ring while its prompt is lit.
        const seconds = this.secondsToRing;
        this.duration = seconds <= SPIN_WINDOW ? Math.max(1.05, seconds + 0.1) : 1.05;
        this.roll = this.duration;
        this.cooldown = COOLDOWN;
        this.events.push({ type: 'spin' });
      }
    }
    for (const key of Object.keys(this.powers)) this.powers[key] = Math.max(0, this.powers[key] - STEP);
    this.speed += ((this.powers.boost ? 33 : cruise) - this.speed) * 3 * STEP;
    this.distance = Math.min(this.length, this.distance + this.speed * STEP);
    // A critically damped spring banks toward the requested offset and
    // recentres after release. A nudge toward a nearby jewel snaps to its lane.
    let tx = x * 13, ty = y * 10;
    const jewel = this.gemInReach;
    if (this.aim !== jewel) this.aim = null;
    if (jewel) {
      // A short tap during the arrow prompt is enough. Steering away
      // deliberately cancels the assist, even on a touchscreen.
      const toward = x * jewel.x + y * jewel.y;
      if (toward > 3.5) this.aim = jewel;
      if (toward < -3.5) this.aim = null;
      if (this.aim) {
        tx = jewel.x;
        ty = jewel.y;
      }
    }
    this.vx += ((tx - this.x) * 29 - this.vx * 10.8) * STEP;
    this.vy += ((ty - this.y) * 29 - this.vy * 10.8) * STEP;
    this.x += this.vx * STEP;
    this.y += this.vy * STEP;
    this.chain = Math.max(0, this.chain - STEP);
    if (!this.chain) this.combo = 0;

    for (const item of this.items) {
      const ahead = item.d - this.distance;
      if (ahead > 18) break;
      if (item.hit || ahead < -3) continue;
      const offset = Math.hypot(item.x - this.x, item.y - this.y);
      const toy = item.kind === 'star' || item.kind === 'balloon';
      const radius = toy && this.roll ? 17 : toy && this.powers.magnet ? 15 : 0;
      if ((ahead <= 1 && offset <= (distances[item.kind] ?? 6)) ||
          (radius && Math.hypot(offset, ahead) < radius)) this.collect(item);
    }
    if (this.distance >= this.length) {
      this.finished = true;
      this.medal = this.spins >= GOLD ? 3 : this.spins >= SILVER ? 2 : 1;
      this.score += 1000 * this.medal;
      this.events.push({ type: 'finish' });
    }
  }

  collect(item) {
    item.hit = true;
    const type = item.kind;
    const trick = type === 'ring' && this.roll > 0;
    if (type === 'star') this.stars++;
    if (type === 'balloon') this.pops++;
    if (type === 'gem') this.gems |= item.bit;
    if (type === 'ring') this.hoops++;
    if (trick) this.spins++;
    if (Object.hasOwn(POWERS, type)) this.powers[type] = POWERS[type].duration + this.levels[type] * 2;
    this.combo++;
    this.chain = 2.4;
    const value = (trick ? 500 : points[type] ?? 100) * (this.powers.double ? 2 : 1);
    const earned = Math.round(value * (1 + 0.25 * Math.min(4, this.combo - 1)));
    this.score += earned;
    this.events.push({ type, item, trick, earned, combo: this.combo });
  }
}
