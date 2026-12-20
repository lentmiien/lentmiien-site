// Coordinates are in metres. Heading zero faces +Z, so positive X is the driver's left.
export const RADIUS = 145;
export const STEP = 1 / 120;
export const POWERS = {
  rocket: { name: 'Rocket boost', duration: 8, color: '#ff7142' },
  magnet: { name: 'Super magnet', duration: 12, color: '#bb85ff' },
  spring: { name: 'Mega jump', duration: 14, color: '#28e5d4' },
};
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

function rampCoords(r, p) {
  const dx = p.x - r.x, dz = p.z - r.z;
  return {
    along: dx * Math.sin(r.heading) + dz * Math.cos(r.heading),
    side: dx * Math.cos(r.heading) - dz * Math.sin(r.heading),
  };
}

export function playground() {
  const ramps = [];
  const targets = [];
  function ramp(x, z, heading) {
    ramps.push({ x, z, heading, width: 13, length: 14, height: 4 });
  }
  ramp(0, 3, 0);
  ramp(75, 0, -Math.PI / 2);
  ramp(-72, 0, Math.PI / 2);
  ramp(-46, -46, Math.PI * 0.75);
  ramp(46, 46, -Math.PI * 0.25);
  ramp(46, -46, Math.PI * 0.25);
  ramp(-46, 46, -Math.PI * 0.75);
  for (const a of [0.4, 0.4 + Math.PI]) {
    ramp(110 * Math.sin(a), 110 * Math.cos(a), a + Math.PI / 2);
  }
  let count = 0;
  function place(x, z, type, power = null) {
    const p = { x, z, type, power, active: true, respawn: 0 };
    if (targets.some(t => distance(t, p) < 5.6) || ramps.some(r => {
      const { along, side } = rampCoords(r, p);
      return along > -4 && along < r.length + 4 && Math.abs(side) < r.width / 2 + 3;
    })) return;
    targets.push(p);
    count++;
  }
  // A straight first drive demonstrates scoring, a rocket, a jump and a soft rebound.
  place(0, -41, 'crate');
  place(0, -27, 'gift', 'rocket');
  place(0, -14, 'pins');
  place(-6, -14, 'ball');
  place(6, -14, 'crate');
  place(0, 73, 'ball');
  place(0, 88, 'gift', 'magnet');
  place(0, 108, 'pins');
  place(0, 125, 'crate');
  const toys = ['pins', 'crate', 'ball', 'crate', 'ball', 'pins', 'ball'];
  function next(x, z, gift) {
    if (gift) place(x, z, 'gift', gift);
    else place(x, z, toys[count % toys.length]);
  }
  for (const sign of [-1, 1]) {
    for (let i = 1; i <= 9; i++) {
      next(sign * i * 14, 0, i === 3 ? 'spring' : i === 7 ? 'rocket' : null);
    }
    for (const z of [-126, -105, -85, -31, 31, 50, 65, 96, 118]) next(sign * 7, z);
  }
  for (const z of [-124, -95, -77]) next(0, z, z === -95 ? 'spring' : null);
  // Follow both the wavy inside track and the outer circuit.
  for (const ring of [65, 110, 132, 41, 88]) {
    const n = Math.round(ring / 3.7);
    for (let i = 0; i < n; i++) {
      const a = 2 * Math.PI * (i + 0.43) / n;
      const r = ring === 65 ? 65 + 8 * Math.sin(4 * a) : ring;
      const x = r * Math.cos(a), z = r * Math.sin(a);
      if (Math.abs(x) < 10 || Math.abs(z) < 9) continue;
      next(x, z, i % 5 === 1 ? ['rocket', 'spring', 'magnet'][(i + ring) % 3] : null);
      if (i % 3 === 1) next(x + 6 * Math.sin(a), z - 6 * Math.cos(a));
    }
  }
  return { ramps, targets };
}

export class Rally {
  constructor() {
    Object.assign(this, playground());
    this.reset();
  }

  reset() {
    this.car = { x: 0, y: 0, z: -55, heading: 0, speed: 0, steer: 0, vy: 0,
      airborne: false, ramp: null, pitch: 0, airTime: 0, flight: 0 };
    this.powers = { rocket: 0, spring: 0, magnet: 0 };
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
    const points = (t.power ? 200 : 100) * this.combo;
    this.events.push({ type: 'smash', x: t.x, z: t.z, kind: t.type, points, combo: this.combo });
    this.award(t.type, points);
    if (t.power) {
      this.powers[t.power] = POWERS[t.power].duration;
      this.events.push({ type: 'power', power: t.power });
    }
  }

  launch(ramp) {
    const c = this.car;
    c.ramp = null;
    c.airborne = true;
    c.airTime = 0;
    c.vy = (ramp ? 14 + Math.abs(c.speed) * 0.14 : 12) + (this.powers.spring ? 9 : 0);
    c.flight = (c.vy + Math.sqrt(c.vy ** 2 + 64 * c.y)) / 32;
    this.jumpBuffer = 0;
    this.events.push({ type: 'jump' });
  }

  move(dt, throttle, steer) {
    const c = this.car;
    const boost = this.powers.rocket > 0;
    const max = throttle < 0 ? 14 : boost ? 39 : 26;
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
      const radius = this.powers.spring ? 16 : 7;
      this.events.push({ type: 'land', points, x: c.x, z: c.z, radius });
      this.award('jump', points);
      for (const t of this.targets) {
        if (t.active && distance(c, t) < radius) this.smash(t);
      }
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

  tick(dt, throttle, steer) {
    this.elapsed += dt;
    for (const power in this.powers) this.powers[power] = Math.max(0, this.powers[power] - dt);
    this.comboTime = Math.max(0, this.comboTime - dt);
    if (!this.comboTime) this.combo = 0;
    this.move(dt, throttle, steer);
    this.vertical(dt);
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    for (const t of this.targets) {
      if (!t.active) {
        t.respawn -= dt;
        if (t.respawn <= 0 && distance(this.car, t) > 16) t.active = true;
      } else if (distance(this.car, t) <= (this.powers.magnet ? 14 : 3.8) &&
          (this.car.y < 3.6 || this.powers.magnet)) {
        this.smash(t);
      }
    }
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
