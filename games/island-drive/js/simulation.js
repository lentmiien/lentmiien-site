(function (root, factory) {
  const api = factory(
    typeof module === 'object' && module.exports ? require('./world.js') : root.IslandWorld
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.IslandSimulation = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (W) {
  'use strict';
  const CARS = Object.freeze([
    Object.freeze({
      id: 'rover',
      name: 'Pebble',
      kind: 'Easygoing hatchback',
      top: 22,
      acceleration: 5.8,
      brake: 13,
      grip: 12,
      corner: 12,
      steer: 0.47,
      offroad: 20,
      color: 0xe7b85a,
      wheelbase: 2.7,
    }),
    Object.freeze({
      id: 'tourer',
      name: 'Meridian',
      kind: 'Balanced grand tourer',
      top: 37,
      acceleration: 7.5,
      brake: 15,
      grip: 7,
      corner: 9.5,
      steer: 0.49,
      offroad: 34,
      color: 0x5ca9a0,
      wheelbase: 3.0,
    }),
    Object.freeze({
      id: 'sport',
      name: 'Comet',
      kind: 'Demanding sports coupe',
      top: 57,
      acceleration: 11,
      brake: 19,
      grip: 4.5,
      corner: 8,
      steer: 0.52,
      offroad: 52,
      color: 0xed6c48,
      wheelbase: 2.8,
    }),
    Object.freeze({
      id: 'prism',
      name: 'Prism GT',
      kind: 'Performance grand tourer',
      top: 48,
      acceleration: 9,
      brake: 17,
      grip: 6.5,
      corner: 10.4,
      steer: 0.48,
      offroad: 44,
      wheelbase: 2.84,
    }),
  ]);
  function carProfile(id, easy) {
    const car = CARS.find((c) => c.id === id) || CARS[0];
    if (!easy) return car;
    return Object.freeze({
      ...car,
      top: car.top * 0.85,
      offroad: car.offroad * 0.85,
      acceleration: car.acceleration * 0.9,
      grip: car.grip * 1.4,
      corner: car.corner * 1.2,
    });
  }

  function roadAssist(s, road) {
    if (!road.segment || !s.onRoad || s.speed < 3 || s.ramp) return 0;
    const { a, b } = road.segment;
    let angle = Math.atan2(b.x - a.x, b.z - a.z);
    const alignment = Math.cos(angle - s.heading);
    // Follow either direction, but ignore crossing streets and deliberate exits.
    if (Math.abs(alignment) < 0.85) return 0;
    if (alignment < 0) angle += Math.PI;
    const offset = (road.x - s.x) * Math.cos(angle) - (road.z - s.z) * Math.sin(angle);
    const target = angle + Math.atan2(offset, Math.max(12, s.speed));
    // Cap the correction in radians per second and limit lateral acceleration at speed.
    const limit = Math.min(0.18, 4 / s.speed);
    return W.clamp(2 * Math.sin(target - s.heading), -limit, limit);
  }

  const RADIUS = 2.9;
  const breakSpeed = { tree: 16, lamp: 9, bale: 3, drum: 4, crate: 5 };
  const FIXED = 1 / 120;
  function sweptCircle(ax, az, bx, bz, cx, cz, r) {
    const dx = bx - ax;
    const dz = bz - az;
    const ox = ax - cx;
    const oz = az - cz;
    const a = dx * dx + dz * dz;
    const c = ox * ox + oz * oz - r * r;
    if (c < 0) return 0;
    if (a < 1e-12) return null;
    const b = 2 * (ox * dx + oz * dz);
    const d = b * b - 4 * a * c;
    if (d < 0) return null;
    const t = (-b - Math.sqrt(d)) / (2 * a);
    return t >= 0 && t <= 1 ? t : null;
  }
  class Simulation {
    constructor(world, seed = 1) {
      this.world = world;
      this.initialSeed = seed;
      this.restart('rover', true);
    }
    restart(id = this.car.id, easy = this.easy) {
      this.easy = easy !== false;
      this.car = carProfile(id, this.easy);
      this.state = {
        damage: 0,
        jumps: 0,
        bestJump: 0,
        respawns: 0,
        elapsed: 0,
        distance: 0,
        roadDistance: 0,
        collisions: 0,
        collected: 0,
        topSpeed: 0,
        ended: false,
        paused: false,
        bestClean: 0,
      };
      this.broken = new Set();
      this.rampIndex = 0;
      this.moveCar(this.world.spawn);
      this.rng = W.random(this.initialSeed);
      this.visited = new Set();
      this.checkpoints = [];
      for (let i = 0; i < 4; i++) this.checkpoints.push(this.nextCheckpoint());
    }
    moveCar({ x, z, heading }) {
      Object.assign(this.state, {
        x,
        z,
        heading,
        y: this.world.height(x, z),
        speed: 0,
        vx: 0,
        vz: 0,
        vy: 0,
        steer: 0,
        skid: 0,
        braking: false,
        clean: 0,
        airborne: false,
        ramp: null,
        airTime: 0,
        jumpDistance: 0,
        onRoad: this.world.roadAt(x, z).edge <= 0,
      });
      this.contacts = new WeakMap();
      this.accumulator = 0;
      this.events = [];
    }
    respawn() {
      const s = this.state;
      if (!s.ended) return;
      const road = this.world.roadAt(s.x, s.z, true);
      let spawn = this.world.spawn;
      if (road.segment) {
        const { a, b } = road.segment;
        let heading = Math.atan2(b.x - a.x, b.z - a.z);
        if (Math.cos(heading - s.heading) < 0) heading += Math.PI;
        spawn = { x: road.x, z: road.z, heading };
      }
      this.moveCar(spawn);
      s.damage = 0;
      s.ended = false;
      s.paused = false;
      s.respawns++;
    }
    lineUp() {
      if (this.state.ended) return;
      const r = this.world.ramps[this.rampIndex];
      this.rampIndex = (this.rampIndex + 1) % this.world.ramps.length;
      this.moveCar({ ...W.rampPoint(r, -86), heading: Math.atan2(r.dx, r.dz) });
      return r;
    }
    nextCheckpoint(previous) {
      const s = this.state;
      const occupied = this.checkpoints || [];
      const candidates = this.world.sites.filter(
        (p) =>
          p !== previous &&
          Math.hypot(p.x - s.x, p.z - s.z) > 220 &&
          occupied.every((q) => Math.hypot(p.x - q.x, p.z - q.z) > 170)
      );
      // The authored network has enough sites; never turn an empty list into an invalid marker.
      if (!candidates.length) throw new Error('No reachable exploration site');
      return candidates[Math.floor(this.rng() * candidates.length)];
    }
    get quality() {
      const s = this.state;
      return W.clamp(
        (s.distance > 0.1 ? s.roadDistance / s.distance : 1) * 100 - s.collisions * 5,
        0,
        100
      );
    }
    pause(value) {
      this.state.paused = Boolean(value);
      this.accumulator = 0;
    }
    update(dt, input = {}) {
      if (!Number.isFinite(dt) || dt <= 0 || this.state.ended || this.state.paused) return;
      const safe = {
        throttle: W.clamp(Number.isFinite(input.throttle) ? input.throttle : 0, -1, 1),
        steer: W.clamp(Number.isFinite(input.steer) ? input.steer : 0, -1, 1),
        brake: input.brake === true,
      };
      this.accumulator += Math.min(dt, 0.1);
      while (this.accumulator + 1e-10 >= FIXED) {
        this.step(FIXED, safe);
        this.accumulator -= FIXED;
        if (this.state.ended) {
          this.accumulator = 0;
          break;
        }
      }
    }
    drive(dt, input, road) {
      const s = this.state,
        c = this.car,
        world = this.world;
      const max = s.onRoad ? c.top : c.offroad;
      if (s.airborne) return;
      s.steer += (input.steer - s.steer) * (1 - Math.exp(-dt * 7));
      let drive = input.throttle * c.acceleration;
      const reversing =
        input.throttle !== 0 &&
        Math.sign(input.throttle) !== Math.sign(s.speed) &&
        Math.abs(s.speed) > 0.7;
      s.braking = input.brake || reversing;
      if (reversing) drive = input.throttle * c.brake;
      if (input.brake) drive = -Math.sign(s.speed) * c.brake;
      const resistance = 0.55 + (s.onRoad ? 0.012 : 0.016) * s.speed * s.speed;
      if (!input.throttle || input.brake) drive -= Math.sign(s.speed) * resistance;
      const aheadX = s.x + Math.sin(s.heading) * 2;
      const aheadZ = s.z + Math.cos(s.heading) * 2;
      const slope = (world.height(aheadX, aheadZ) - world.height(s.x, s.z)) / 2;
      if (Math.abs(s.speed) > 0.3 || input.throttle) drive -= slope * 5;
      const oldSpeed = s.speed;
      // Bleed excess road speed gradually when crossing the verge.
      s.speed = W.clamp(s.speed + drive * dt, -8, Math.max(max, oldSpeed - 3 * dt));
      if ((input.brake || !input.throttle) && oldSpeed * s.speed < 0) s.speed = 0;
      if (Math.abs(s.speed) < 0.08 && !input.throttle) s.speed = 0;
      const requested =
        (s.speed / c.wheelbase) * Math.tan((-s.steer * c.steer) / (1 + Math.abs(s.speed) * 0.035));
      const limit = (s.onRoad ? c.corner : c.corner * 0.85) / Math.max(3, Math.abs(s.speed));
      const assist = this.easy && !input.steer ? roadAssist(s, road) : 0;
      const yaw = W.clamp(requested + assist, -limit, limit);
      s.heading += yaw * dt;
      s.skid = Math.max(0, Math.abs(requested) - limit);
      const grip = (s.onRoad ? c.grip : c.grip * 0.76) / (1 + s.skid * 0.7);
      const blend = 1 - Math.exp(-grip * dt);
      s.vx += (Math.sin(s.heading) * s.speed - s.vx) * blend;
      s.vz += (Math.cos(s.heading) * s.speed - s.vz) * blend;
    }
    impact(object, nx, nz, speed, broken) {
      const s = this.state;
      // Debounce each object separately, including when wedged between two props.
      const previous = this.contacts.get(object);
      if (speed > 0.8 || previous !== undefined) this.contacts.set(object, s.elapsed);
      if (speed > 0.8 && (broken || previous === undefined || s.elapsed - previous > 0.8)) {
        const factor = broken ? (object.type === 'tree' ? 0.65 : 0.25) : 1.35;
        const baseDamage = Math.round(Math.max(0, speed - 2) * factor);
        const damage = Math.min(100 - s.damage, this.easy ? baseDamage / 2 : baseDamage);
        s.damage += damage;
        s.collisions++;
        this.events.push({ type: 'collision', object, nx, nz, speed, broken, damage });
      }
    }
    vertical(dt, distance) {
      const s = this.state,
        ground = this.world.height(s.x, s.z);
      const ramp = this.world.ramps.find((r) => W.rampOffset(r, s.x, s.z) !== null);
      const floor = ground + (ramp ? W.rampOffset(ramp, s.x, s.z) : 0);
      if (s.ramp && !ramp) {
        const r = s.ramp;
        const forward = s.vx * r.dx + s.vz * r.dz;
        const lip = W.rampPoint(r, r.length);
        const slope =
          this.world.height(lip.x, lip.z) - this.world.height(lip.x - r.dx, lip.z - r.dz);
        s.vy = Math.max(0, forward * (r.rise / r.length + slope));
        s.airborne = true;
        s.ramp = null;
        s.airTime = 0;
        s.jumpDistance = 0;
      }
      if (s.airborne) {
        s.airTime += dt;
        s.jumpDistance += distance;
        s.vy -= 10 * dt;
        s.y += s.vy * dt;
        if (s.y > Math.max(W.WATER, floor)) return;
        if (s.jumpDistance > 3 && floor > W.WATER) {
          s.jumps++;
          const record = s.jumpDistance > s.bestJump;
          s.bestJump = Math.max(s.jumpDistance, s.bestJump);
          this.events.push({ type: 'landing', distance: s.jumpDistance, time: s.airTime, record });
        }
        s.airborne = false;
        s.vy = 0;
      }
      s.ramp = ramp || null;
      s.y = floor;
    }
    step(dt, input) {
      const s = this.state;
      const world = this.world;
      s.elapsed += dt;
      const road = world.roadAt(s.x, s.z);
      s.onRoad = road.edge <= 0;
      this.drive(dt, input, road);
      const speed = Math.hypot(s.vx, s.vz);
      const ax = s.x;
      const az = s.z;
      let bx = ax + s.vx * dt;
      let bz = az + s.vz * dt;
      let hit = null;
      let first = 1,
        contactRadius = 0;
      for (const o of world.obstacles) {
        if (
          Math.abs(o.x - ax) > o.radius + RADIUS + speed * dt + 1 ||
          Math.abs(o.z - az) > o.radius + RADIUS + speed * dt + 1 ||
          this.broken.has(o)
        )
          continue;
        const height =
          o.h ??
          (o.type === 'tree'
            ? 17 * o.scale
            : o.type === 'lamp'
              ? 7
              : o.type === 'rock'
                ? o.radius * 1.15
                : 40);
        if (s.airborne && s.y > o.y + height) continue;
        // Clearance uses the full canopy, while the car contacts the trunk.
        const radius = o.type === 'tree' ? 0.65 * o.scale : o.radius;
        const t = sweptCircle(ax, az, bx, bz, o.x, o.z, radius + RADIUS);
        if (t !== null && t <= first) {
          hit = o;
          first = t;
          contactRadius = radius;
        }
      }
      if (hit) {
        bx = ax + (bx - ax) * Math.max(0, first - 0.001);
        bz = az + (bz - az) * Math.max(0, first - 0.001);
        let nx = bx - hit.x;
        let nz = bz - hit.z;
        const length = Math.hypot(nx, nz) || 1;
        nx /= length;
        nz /= length;
        bx = hit.x + nx * (contactRadius + RADIUS + 0.025);
        bz = hit.z + nz * (contactRadius + RADIUS + 0.025);
        const dot = s.vx * nx + s.vz * nz;
        const broken = -dot >= breakSpeed[hit.type];
        this.impact(hit, nx, nz, -dot, broken);
        if (broken) {
          this.broken.add(hit);
          const carry = hit.type === 'tree' ? 0.55 : 0.82;
          s.speed *= carry;
          s.vx *= carry;
          s.vz *= carry;
        } else if (dot < 0) {
          s.vx -= 1.2 * dot * nx;
          s.vz -= 1.2 * dot * nz;
          s.speed *= 0.2;
        }
      }
      // Block the high back and sides. Only the low edge can be driven onto.
      if (!s.airborne && !s.ramp) {
        for (const r of world.ramps) {
          if (W.rampOffset(r, bx, bz) > 0.35) {
            const rear = (ax - r.x) * r.dx + (az - r.z) * r.dz >= r.length;
            const side = Math.sign((ax - r.x) * r.dz - (az - r.z) * r.dx);
            const nx = rear ? r.dx : side * r.dz,
              nz = rear ? r.dz : -side * r.dx;
            this.impact(r, nx, nz, -(nx * s.vx + nz * s.vz), false);
            bx = ax;
            bz = az;
            s.speed = s.vx = s.vz = 0;
            hit = r;
            break;
          }
        }
      }
      s.x = bx;
      s.z = bz;
      const distance = Math.hypot(bx - ax, bz - az);
      s.distance += distance;
      const onAsphalt = !s.airborne && world.roadAt((ax + bx) / 2, (az + bz) / 2).edge <= 0;
      if (onAsphalt) s.roadDistance += distance;
      const previous = s.clean;
      s.clean = onAsphalt && !hit ? previous + distance : 0;
      s.bestClean = Math.max(s.bestClean, s.clean);
      if (
        (previous < 250 && s.clean >= 250) ||
        Math.floor(s.clean / 500) > Math.floor(previous / 500)
      ) {
        this.events.push({ type: 'clean', metres: Math.floor(s.clean) });
      }
      s.topSpeed = Math.max(s.topSpeed, Math.hypot(s.vx, s.vz));
      this.vertical(dt, distance);
      if (s.damage >= 100) {
        s.ended = true;
        this.events.push({ type: 'wreck' });
        return;
      }
      if (s.y <= W.WATER) {
        s.ended = true;
        this.events.push({ type: 'water' });
        return;
      }
      if (s.airborne) return;
      for (const stop of world.stops) {
        if (!this.visited.has(stop) && sweptCircle(ax, az, bx, bz, stop.x, stop.z, 10) !== null) {
          this.visited.add(stop);
          this.events.push({ type: 'visit', stop });
        }
      }
      for (let i = 0; i < this.checkpoints.length; i++) {
        const p = this.checkpoints[i];
        if (sweptCircle(ax, az, bx, bz, p.x, p.z, 8) !== null) {
          s.collected++;
          this.checkpoints[i] = this.nextCheckpoint(p);
          this.events.push({ type: 'checkpoint', name: p.name });
        }
      }
      // Consumers may ignore notifications without unbounded memory growth.
      if (this.events.length > 12) this.events.splice(0, this.events.length - 12);
    }
    drainEvents() {
      return this.events.splice(0);
    }
  }
  return { CARS, carProfile, RADIUS, FIXED, sweptCircle, Simulation };
});
