'use strict';

const Hanabi = (() => {
  const tau = Math.PI * 2;
  const random = (lo, hi) => lo + Math.random() * (hi - lo);
  const pick = items => items[Math.floor(Math.random() * items.length)];
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  // Linear light intensities. The bright head and the cooling metal have different spectra.
  const gold = [1, .52, .15], ember = [1, .26, .045], silver = [.88, .93, 1];
  const red = [1, .042, .092], pink = [1, .13, .42], jade = [.09, 1, .56];
  const blue = [.14, .4, 1], violet = [.48, .18, 1], lemon = [1, .84, .28];
  const palettes = [
    [gold, red, blue], [pink, silver, gold], [jade, gold, red], [blue, pink, silver],
    [red, gold, jade], [violet, silver, lemon], [gold, jade, pink], [silver, gold, blue]
  ];
  const shells = [
    { name: 'Chrysanthemum', label: 'Bloom', color: gold, count: 244, burn: 2.67, trail: 1.02, shed: 26 },
    { name: 'Peony', color: pink, count: 265, burn: 2.15, trail: .115, shed: 2 },
    { name: 'Willow', color: gold, count: 155, burn: 6.35, trail: 2.65, shed: 39 },
    { name: 'Palm', color: jade, count: 15, burn: 2.95, trail: .88, shed: 88 },
    { name: 'Ring', color: blue, count: 86, burn: 2.32, trail: .17, shed: 6 },
    { name: 'Crackle', color: red, count: 104, burn: 1.55, trail: .54, shed: 16 }
  ];

  class Camera {
    constructor() {
      this.zoom = 1;
      this.angle = 0;
      this.resize(1280, 720);
    }

    resize(width, height) {
      this.width = width;
      this.height = height;
      this.horizon = height * .78;
      this.focal = height * 1.03 * this.zoom;
      this.spread = Math.min(310, width * 142 / this.focal);
      this.scale = clamp(width / this.focal, .39, 1);
      this.sin = Math.sin(this.angle * Math.PI / 180);
      this.cos = Math.cos(this.angle * Math.PI / 180);
    }

    project(x, y, z) {
      this.depth = 460 + z * this.cos - x * this.sin;
      this.k = this.focal / Math.max(30, this.depth);
      this.x = this.width * .5 + (x * this.cos + z * this.sin) * this.k;
      this.y = this.horizon - y * this.k;
    }

    aim(x, y) {
      const side = clamp((x - this.width / 2) * 460 / this.focal, -455, 455);
      return [side * this.cos, clamp((this.horizon - y) * 460 / this.focal, 54, 315), side * this.sin];
    }
  }

  // Integrate dv/dt = -drag * (v - wind) + gravity exactly for a constant wind.
  function advance(p, dt, wind) {
    if (p.willow) {
      // Drag on fast-moving willow stars eases as they slow. Integrate
      // k(t) = 2 / (t + drag) so that the branches arc down under gravity.
      const s = p.age + p.drag;
      const ratio = s / (s + dt);
      const fall = 9.81 / 3;
      p.x += (p.vx - wind) * dt * ratio + wind * dt;
      p.y += (p.vy + fall * s) * dt * ratio - fall * (s + dt / 2) * dt;
      p.z += p.vz * dt * ratio;
      p.vx = (p.vx - wind) * ratio * ratio + wind;
      p.vy = (p.vy + fall * s) * ratio * ratio - fall * (s + dt);
      p.vz *= ratio * ratio;
      p.age += dt;
      return;
    }
    const drag = p.drag;
    const factor = -Math.expm1(-drag * dt) / drag;
    const fall = 9.81 / drag;
    p.x += (p.vx - wind) * factor + wind * dt;
    p.y += (p.vy + fall) * factor - fall * dt;
    p.z += p.vz * factor;
    p.vx -= (p.vx - wind) * factor * drag;
    p.vy -= (p.vy + fall) * factor * drag;
    p.vz -= p.vz * factor * drag;
    p.age += dt;
  }

  // A slightly irregular equal-area distribution over a sphere or a tilted hoop.
  function direction(i, n, plane) {
    const a = i * (plane ? tau / n : 2.39996323) + random(-.013, .013);
    if (plane) {
      const X = Math.cos(a), Y = Math.sin(a) * Math.cos(plane.tilt);
      return [X * plane.c - Y * plane.s, Y * plane.c + X * plane.s, Math.sin(a) * Math.sin(plane.tilt)];
    }
    const y = 1 - 2 * (i + random(.06, .94)) / n;
    const r = Math.sqrt(1 - y * y);
    return [r * Math.cos(a), y, r * Math.sin(a)];
  }

  class Show {
    constructor(camera, sound) {
      this.camera = camera;
      this.sound = sound;
      this.time = 0;
      this.wind = 3;
      this.auto = true;
      this.lastTap = -1;
      this.next = 0;
      this.phrase = 0;
      this.finaleEnd = 0;
      this.queue = [];
      this.rockets = [];
      this.secondary = [];
      this.stars = [];
      this.flashes = [];
      this.smoke = [];
      this.lights = [];
      this.dust = [];
      this.dustIndex = 0;
      this.density = 1;
    }

    opening() {
      const { spread, scale } = this.camera;
      const wide = scale > .72;
      this.burst({ x: -spread * (wide ? .44 : .25), y: wide ? 195 : 222, z: 8, size: (wide ? 1.07 : 1.21) * scale, type: 0, colors: palettes[0] });
      this.step(.37);
      this.burst({ x: spread * .51, y: wide ? 198 : 134, z: 52, size: .81 * scale, type: 1, colors: palettes[1] });
      this.step(.26);
      if (wide) this.burst({ x: -spread * .98, y: 121, z: 50, size: .51, type: 3, colors: [silver, blue, gold] });
      this.launch(2, -.03, 166, .88, palettes[6], 1.42);
      this.launch(4, .86, 201, .83, palettes[3], .38);
      this.step(.63);
      this.next = this.time + .26;
    }

    tap(type, x, y) {
      if (!Number.isInteger(type) || !shells[type] || !Number.isFinite(x) || !Number.isFinite(y)
        || this.time - this.lastTap < .16 || this.rockets.length >= 24) return false;
      this.lastTap = this.time;
      const target = this.camera.aim(x, y);
      this.launch(type, 0, target[1], clamp(target[1] / 190, .45, 1.08), null, 0, target);
      return true;
    }

    launch(type, offset, height, size, colors, age = 0, target = null) {
      if (this.rockets.length >= 32) return;
      const { scale, spread } = this.camera;
      const z = target ? target[2] : random(-28, 58) * scale;
      const x = target ? target[0] : offset * spread;
      const y = target ? target[1] : height * (1 + z / 530);
      const t = target ? 1.05 + y / 220 : 1.35 + y / 143;
      const start = { x: x * .73, y: 2, z: z * .72 };
      const drag = .52;
      const f = -Math.expm1(-drag * t) / drag;
      const rocket = {
        ...start, drag, age: 0, life: t, type, size: size * scale, bouquet: !target && type === 3 && size > .8,
        vx: (x - start.x - this.wind * (t - f)) / f,
        vy: (y - start.y + 9.81 / drag * (t - f)) / f,
        vz: (z - start.z) / f, colors: colors || (target ? [shells[type].color, pick([gold, silver, pink]), blue] : pick(palettes)),
        trail: type === 3 ? .62 : .29, shed: type === 3 ? 104 : 61, carry: 0,
        color: gold, tail: ember, width: type === 3 ? 1.9 : 1.3, nextSmoke: 0, seed: random(0, 100)
      };
      if (age > 0) advance(rocket, Math.max(0, age - .45), this.wind);
      for (let i = 0; i < 15 && age > 0; ++i) this.move(rocket, Math.min(age, .45) / 15, true);
      this.rockets.push(rocket);
      if (!age) {
        this.flash(start, gold, .27, 23);
        this.sound('launch', start, .7 + size * .3);
        if (type === 4 || (type === 3 && Math.random() < .33)) {
          this.sound('whistle', start, size, .09);
        }
      }
    }

    flash(p, color, duration, size) {
      if (this.flashes.length < 260) this.flashes.push({ x: p.x, y: p.y, z: p.z, age: 0, life: duration, size, color });
    }

    puff(p, size, life) {
      if (this.smoke.length >= 680) {
        if (size < 13) return;
        this.smoke.shift();
      }
      this.smoke.push({ x: p.x, y: p.y, z: p.z, age: 0, life, size, seed: random(0, 100) });
    }

    // Lower, angled jets of luminous comets from a single launch site.
    fan(offset, color) {
      const origin = { x: this.camera.spread * offset, y: 2, z: -10 };
      this.flash(origin, gold, .37, 36);
      this.sound('launch', origin, .64);
      for (let i = -5; i <= 5 && this.stars.length < 5400; i++) {
        const angle = i * .17;
        const speed = random(76, 87);
        this.stars.push({
          ...origin, size: .75, vx: Math.sin(angle) * speed * this.camera.scale,
          vy: Math.cos(angle) * speed, vz: random(-10, 10),
          drag: .67, age: 0, life: random(1.35, 1.69),
          trail: .95, shed: 105, carry: .5, width: 1.8, seed: random(0, 100),
          color: i % 2 === 0 ? color : gold, end: gold, tail: gold, nextSmoke: .12
        });
      }
    }

    burst(p) {
      const { type, size, colors } = p;
      const style = shells[type];
      const main = type === 2 ? gold : colors[0];
      const speed = 136 * size;
      const radius = size * 110;
      this.flash(p, [1, .83, .6], .26, radius * .92);
      this.lights.push({ x: p.x, y: p.y, z: p.z, age: 0, life: style.burn, radius, color: main });
      this.sound(p.small ? 'pop' : 'burst', p, size);
      if (type === 5) this.sound('crackle', p, size, 1.08);
      if (type === 2 || type === 0) this.sound('fizz', p, size, .22);
      for (let i = 0; i < (p.small ? 1 : 7); i++) {
        const s = 18 * size;
        this.puff({ x: p.x + random(-s, s), y: p.y + random(-s, s), z: p.z + random(-s, s) }, random(17, 39) * size, random(6, 13));
      }
      const ringAngle = random(-1, 1);
      const plane = type === 4 ? { tilt: random(.27, .92), c: Math.cos(ringAngle), s: Math.sin(ringAngle) } : null;
      const layer = (count, power, color, end, burn, trail, shed, width, ring = null, core = false) => {
        const n = Math.round(count * clamp(Math.sqrt(size), .64, 1.12));
        for (let i = 0; i < n && this.stars.length < 5400; ++i) {
          const [dx, dy, dz] = direction(i, n, ring);
          const v = power * speed * (ring ? random(.99, 1.01) : random(.928, 1.064));
          const palm = type === 3 && !core;
          const willow = type === 2 && !core;
          const seed = random(0, 100);
          const star = {
            x: p.x, y: p.y, z: p.z, size, vx: v * dx, vy: v * (palm ? dy * .76 + .32 : willow ? dy * .71 + .096 : dy) + 5, vz: v * dz,
            drag: willow ? random(.86, .97) : random(.93, 1.045), age: 0, life: burn * random(.83, 1.16),
            trail, shed, carry: Math.random(), width: width * random(.76, 1.18), seed, color, end,
            tail: willow || type === 0 ? gold : color, nextSmoke: i % 19 === 0 ? random(.07, .53) : Infinity,
            split: p.bouquet && palm ? colors[1] : null, crack: type === 5 && !core, strobe: (willow && i % 3 === 0) || (type === 1 && i % 4 === 0), palm, willow
          };
          this.stars.push(star);
        }
      };
      if (p.small) {
        layer(48, 1, main, silver, 1.16, .39, 12, 1.39);
        return;
      }
      if (p.bouquet) {
        layer(12, .94, gold, silver, 1.09, .57, 79, 1.67);
        return;
      }
      layer(style.count, type === 2 ? 1.22 : 1, main, type === 2 ? ember : colors[1], style.burn,
        style.trail, style.shed, type === 3 ? 2.75 : type === 2 ? 1.09 : 1.38, plane);
      if (type === 0 || type === 1) {
        layer(104, .59, colors[2], silver, style.burn * .87, .24, 5, 1.16, null, true);
        if (size > .62) layer(49, .31, colors[1], gold, 1.6, .15, 3, 1, null, true);
      } else if (type === 4) {
        layer(55, .56, colors[1], gold, 2, .16, 4, 1.3, plane, true);
      }
      layer(27, .17, gold, ember, .64, .27, 9, .81, null, true);
    }

    spark(p, explosive = false) {
      const i = this.dustIndex++;
      if (this.dustIndex === 46000) this.dustIndex = 0;
      const d = this.dust[i] || (this.dust[i] = {});
      const scatter = explosive ? 22 : p.palm ? 8 : p.willow ? 1.6 : 2.4;
      const fraction = explosive ? .2 : random(.02, p.willow ? .27 : .55);
      d.x = p.x;
      d.y = p.y;
      d.z = p.z;
      d.vx = p.vx * fraction + random(-scatter, scatter);
      d.vy = p.vy * fraction + random(-scatter, scatter);
      d.vz = p.vz * fraction + random(-scatter, scatter);
      d.drag = random(1.15, 2);
      d.age = 0;
      d.life = random(.36, 1.16) * (p.willow ? 2.35 : explosive ? .51 : 1);
      d.color = explosive ? silver : p.palm && Math.random() < .4 ? p.color : gold;
      d.hot = random(.32, 1.12) * (explosive ? 2 : p.willow ? 1.52 * (1 - p.age / p.life * .78) : 1);
      d.seed = random(0, 99);
    }

    move(p, dt, rocket) {
      p.carry += p.shed * dt * this.density;
      while (p.carry >= 1) {
        this.spark(p);
        p.carry--;
      }
      advance(p, dt, this.wind);
      if (p.age > p.nextSmoke && (rocket || p.age < 1.6)) {
        this.puff(p, rocket ? random(3, 7) : random(6, 15), random(4, 9));
        p.nextSmoke += rocket ? .16 : .51;
      }
    }

    choreograph() {
      while (this.queue.length && this.queue[0].time <= this.time) {
        const cue = this.queue.shift();
        if (cue.fan) this.fan(...cue.fan);
        else this.launch(...cue.args);
      }
      if (!this.auto || this.time < this.next || this.time < this.finaleEnd) return;
      const colors = pick(palettes);
      const phase = this.phrase++ % 11;
      const side = Math.random() > .5 ? 1 : -1;
      const cue = (delay, ...args) => this.queue.push({ time: this.time + delay, args });
      if (phase === 8) {
        cue(0, 3, 0, 167, .93, [gold, pick([red, blue, jade, pink]), silver]);
        this.next = this.time + 2.46;
      } else if (phase === 9) {
        for (let i = -2; i <= 2; i++) {
          this.queue.push({ time: this.time + (i + 2) * .36, fan: [i * .43 * side, colors[0]] });
        }
        this.next = this.time + 1.65;
      } else if (phase === 10) {
        for (const offset of [-.74, 0, .74]) cue(0, 2, offset, 183, .83, colors);
        this.next = this.time + 3.1;
      } else if (phase === 2 || phase === 6) {
        const type = phase === 2 ? 3 : 5;
        for (let i = -2; i <= 2; ++i) cue((i + 2) * .19, type, side * i * .46, 88 + 21 * Math.abs(i), .5, colors);
        cue(1.1, 0, 0, 192, 1.07, [gold, colors[0], colors[1]]);
        this.next = this.time + 3.85;
      } else if (phase === 4) {
        for (const x of [-.66, .66]) cue(0, 4, x, 175, .81, colors);
        cue(.54, 1, 0, 145, .64, [colors[1], gold, colors[0]]);
        this.next = this.time + 2.37;
      } else {
        const type = [1, 0, 3, 2, 4, 5, 3, 0][phase];
        cue(0, type, side * random(.08, .72), random(169, 206), random(.9, 1.09), colors);
        if (phase !== 3) cue(.47, pick([1, 3, 5]), -side * random(.36, .95), random(115, 162), .65, pick(palettes));
        this.next = this.time + (phase === 3 ? 2.6 : random(1.43, 2.12));
      }
    }

    finale() {
      if (this.finaleEnd > this.time) return false;
      this.queue.length = 0;
      const cue = (t, ...args) => this.queue.push({ time: this.time + t, args });
      for (const x of [-.67, 0, .67]) {
        this.queue.push({ time: this.time, fan: [x, silver] });
        this.queue.push({ time: this.time + 5.4, fan: [x, gold] });
      }
      for (let wave = 0; wave < 3; ++wave) {
        for (let i = -3; i <= 3; ++i) {
          cue(wave * 2 + (i + 3) * .14, [3, 5, 1][wave], i * .33 * (wave === 1 ? -1 : 1),
            87 + 16 * Math.abs(i), .46, palettes[[2, 4, 3][wave]]);
        }
        for (const x of [-.58, .58]) cue(wave * 2 + .6, wave === 1 ? 4 : 0, x, 196, .93, palettes[wave * 3]);
      }
      for (let i = -2; i <= 2; ++i) cue(6, 2, i * .44, 179 - Math.abs(i) * 15, .93, palettes[0]);
      cue(6.46, 0, 0, 196, 1.11, [silver, gold, red]);
      this.queue.sort((a, b) => a.time - b.time);
      this.finaleEnd = this.next = this.time + 15;
      return true;
    }

    step(seconds) {
      // Keep even fast-moving trails continuous on slow displays.
      const n = Math.max(1, Math.ceil(seconds * 60));
      const dt = seconds / n;
      for (let step = 0; step < n; step++) {
        this.time += dt;
        for (const d of this.dust) {
          if (d.age < d.life) advance(d, dt, this.wind);
        }
        for (const group of [this.lights, this.flashes, this.smoke, this.stars, this.rockets]) {
          let keep = 0;
          for (const p of group) {
            if (group === this.stars || group === this.rockets) {
              const rocket = group === this.rockets;
              this.move(p, dt, rocket);
              if (p.age >= p.life) {
                if (rocket) this.burst(p);
                else if (p.split) this.secondary.push(p);
                else if (p.crack) {
                  this.flash(p, gold, random(.07, .18), random(4, 11));
                  for (let j = 0; j < 14; ++j) this.spark(p, true);
                }
              }
            } else {
              p.age += dt;
              if (group === this.smoke) {
                p.x += (this.wind + Math.sin(p.seed)) * dt;
                p.y += (1.55 + Math.cos(p.seed)) * dt;
              }
            }
            if (p.age < p.life && p.y >= 0) group[keep++] = p;
          }
          group.length = keep;
        }
        // Append after compaction so newborn stars start on the next physics step.
        for (const p of this.secondary) {
          this.burst({ x: p.x, y: p.y, z: p.z, size: p.size * .25, type: 1, colors: [p.split], small: true });
        }
        this.secondary.length = 0;
      }
    }

    update(dt) {
      this.step(clamp(dt, 0, .15));
      this.choreograph();
    }
  }
  return { Show, Camera, shells, advance, direction, clamp, random };
})();

if (typeof module !== 'undefined') module.exports = Hanabi;
