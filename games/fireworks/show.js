'use strict';

const Hanabi = (() => {
  const tau = Math.PI * 2;
  const cameraDistance = 460;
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
  // Shapes specify initial velocity vectors. Narrow speed and drag variation
  // keeps the outlines legible as they expand, drift and fall.
  const polar = (a, r = 1) => [r * Math.cos(a), r * Math.sin(a), 0];
  const circle = (tilt = 0, roll = 0) => (i, n, center) => {
    const a = tau * i / n;
    const x = Math.cos(a), y = Math.sin(a) * Math.cos(tilt);
    const z = Math.sin(a) * Math.sin(tilt);
    // Tilt relative to the line of sight, even high above the horizon.
    const depth = z / (cameraDistance + center.z);
    return [x * Math.cos(roll) - y * Math.sin(roll) + center.x * depth,
      y * Math.cos(roll) + x * Math.sin(roll) + center.y * depth, z];
  };
  const arc = span => (i, n) => polar(Math.PI / 2 + span * (i / (n - 1) - .5));
  const spiral = offset => (i, n) => polar(offset + tau * i / n, .12 + .92 * i / n);
  const eye = x => (i, n) => [x, .2 + .24 * i / n, 0];

  function heart(i, n) {
    const a = tau * i / n;
    return [Math.sin(a) ** 3, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2) / 16, 0];
  }

  function starOutline(i, n) {
    const segment = 10 * i / n;
    const j = Math.floor(segment);
    const vertex = k => polar(Math.PI / 2 + k * tau / 10, k % 2 ? .43 : 1);
    const a = vertex(j), b = vertex(j + 1);
    return a.map((value, axis) => value + (b[axis] - value) * (segment - j));
  }

  function butterfly(i, n) {
    const a = tau * i / n;
    const r = .64 - .33 * Math.cos(4 * a) + .17 * Math.sin(a);
    return [r * Math.cos(a) * 1.25, r * Math.sin(a) - .08, .19 * Math.abs(Math.cos(a))];
  }

  // Six identical branches, each with a stem and two little forks.
  function snowflake(i) {
    const a = Math.floor(i / 24) * tau / 6 + Math.PI / 2;
    const j = i % 24;
    if (j < 14) return polar(a, (j + 1) / 14);
    const [x, y] = polar(a, .56);
    const [dx, dy] = polar(a + (j % 2 ? .82 : -.82), (Math.floor((j - 14) / 2) + 1) * .068);
    return [x + dx, y + dy, 0];
  }

  function dome(i, n) {
    const [x, y, z] = direction(i, n * 2);
    return [x * .89, .65 * y, z * .89];
  }

  function curtain(i, n) {
    return [1.84 * (i / (n - 1) - .5), random(-.53, .19), random(-.13, .13)];
  }

  function horsetail(i, n) {
    const [x, y, z] = direction(i, n);
    return [.6 + .45 * x, .28 + .58 * y, .51 * z];
  }

  const layer = (count, color, options) => ({
    count, color, end: color, power: 1, burn: 2.55, trail: .13, shed: 0, width: 1.55, ...options
  });
  const pattern = (name, layers, options) => ({
    name, layers, color: layers[0].color, burn: Math.max(...layers.map(l => l.burn)), ...options
  });
  const classics = [
    { name: 'Chrysanthemum', label: 'Bloom', color: gold, count: 244, burn: 2.67, trail: 1.02, shed: 26, fizz: true },
    { name: 'Peony', color: pink, count: 265, burn: 2.15, trail: .115, shed: 2 },
    { name: 'Willow', color: gold, count: 155, burn: 6.35, trail: 2.65, shed: 39, fizz: true, preview: 4.2 },
    { name: 'Palm', color: jade, count: 15, burn: 2.95, trail: .88, shed: 88 },
    { name: 'Ring', color: blue, count: 86, burn: 2.32, trail: .17, shed: 6, whistle: true },
    { name: 'Crackle', color: red, count: 104, burn: 1.55, trail: .54, shed: 16, crackle: true }
  ];
  const shells = [
    ...classics,
    pattern('Heart', [
      layer(120, red, { shape: heart, end: pink }),
      layer(69, pink, { shape: heart, power: .63, end: silver })
    ]),
    pattern('Saturn', [
      layer(128, gold, { shape: circle(1.27, .35), power: 1.13, end: lemon }),
      layer(115, blue, { power: .49, end: violet, shed: 2 })
    ]),
    pattern('Crossette', [
      layer(21, jade, { burn: .94, trail: .59, shed: 14, width: 2.35, cross: true })
    ], { preview: 1.42 }),
    pattern('Star', [
      layer(140, lemon, { shape: starOutline, end: gold }),
      layer(49, red, { power: .22, end: pink, burn: 1.88 })
    ], { whistle: true }),
    pattern('Brocade', [
      layer(212, gold, { end: red, burn: 3.85, trail: 1.63, shed: 43, width: 1.18 }),
      layer(74, pink, { end: silver, power: .64, burn: 2.74, strobe: true })
    ], { fizz: true, preview: 1.71 }),
    pattern('Spiral', [
      layer(86, pink, { shape: spiral(0), end: violet }),
      layer(86, blue, { shape: spiral(Math.PI), end: jade })
    ], { whistle: true }),
    pattern('Bouquet', [
      layer(9, gold, { shape: circle(.46), burn: 1.03, trail: .81, shed: 65, width: 2, split: [pink, jade, blue] })
    ], { preview: 1.51 }),
    pattern('Dahlia', [
      layer(208, violet, { shape: (i, n) => polar(tau * i / n, .68 + .28 * Math.cos(8 * tau * i / n)), end: pink }),
      layer(54, lemon, { power: .24, end: gold, trail: .42, shed: 9 })
    ]),
    pattern('Ghost', [
      layer(272, blue, { end: red, burn: 3.35, ghost: true, trail: .08, width: 1.8 })
    ]),
    pattern('Medusa', [
      layer(168, jade, { shape: dome, end: blue, burn: 2.98 }),
      layer(17, pink, { shape: (i, n) => [1.4 * i / (n - 1) - .7, random(-.97, -.54), random(-.19, .19)],
        end: violet, burn: 3.43, trail: 1.94, shed: 44, width: 1.94 })
    ], { fizz: true }),
    pattern('Orbit', [
      ...[jade, pink, blue].map((color, j) => layer(96, color, { shape: circle(1.14, j * tau / 3), end: silver })),
      layer(25, silver, { power: .12 })
    ]),
    pattern('Bees', [
      layer(46, lemon, { power: .7, end: jade, burn: 3.05, trail: .1, shed: 68, width: 2.22, spin: true })
    ], { whistle: true, fizz: true }),
    pattern('Butterfly', [
      layer(176, pink, { shape: butterfly, end: violet }),
      layer(94, blue, { shape: butterfly, power: .64, end: jade }),
      layer(19, silver, { shape: (i, n) => [0, i / n - .42, 0] })
    ]),
    pattern('Pistil', [
      layer(224, red, { end: gold, burn: 2.93 }),
      layer(128, jade, { power: .69, end: blue }),
      layer(54, lemon, { power: .36, trail: .58, shed: 12 })
    ]),
    pattern('Sunburst', [
      layer(28, ember, { shape: circle(), end: red, trail: 1.33, shed: 61, width: 2.05 }),
      layer(72, gold, { shape: circle(), power: .55, end: lemon }),
      layer(93, lemon, { power: .37, end: gold })
    ], { fizz: true }),
    pattern('Smiley', [
      layer(99, lemon, { shape: circle(), end: gold }),
      layer(10, silver, { shape: eye(-.32) }), layer(10, silver, { shape: eye(.32) }),
      layer(39, pink, { shape: (i, n) => polar(Math.PI * 1.16 + 2.14 * i / n, .62) })
    ]),
    pattern('Waterfall', [
      layer(89, silver, { shape: curtain, end: gold, burn: 5.7, trail: 3.6, shed: 62, willow: true })
    ], { fizz: true, preview: 4.3 }),
    pattern('Strobe', [
      layer(154, silver, { power: .9, burn: 4.1, trail: .06, strobe: true, width: 2.05 }),
      layer(61, violet, { power: .47, end: pink, strobe: true })
    ]),
    pattern('Fan', [
      layer(19, jade, { shape: arc(2.67), power: 1.14, trail: 1.2, width: 2.25, shed: 61, end: silver }),
      layer(12, gold, { shape: arc(2.48), power: .64, width: 2.12, trail: .87, shed: 29 })
    ], { whistle: true }),
    pattern('Mosaic', [
      layer(330, red, { palette: [red, gold, jade, blue, violet, pink], power: .94, end: silver, burn: 2.68 })
    ]),
    pattern('Spider', [
      layer(28, silver, { power: 1.28, end: blue, trail: 2.37, burn: 3.05, width: 2.63, shed: 56, palm: true })
    ], { fizz: true }),
    pattern('Snowflake', [
      layer(144, silver, { shape: snowflake, end: blue, burn: 3.14, strobe: true })
    ]),
    pattern('Horsetail', [
      layer(98, gold, { shape: horsetail, end: ember, burn: 5.5, trail: 2.26, shed: 53, willow: true })
    ], { fizz: true, preview: 4.2 }),
    pattern('Crown', [
      layer(7, gold, { shape: arc(2.32), burn: 1.21, trail: 1.2, shed: 79, width: 2.58, split: [lemon, red] }),
      layer(91, blue, { shape: dome, power: .58, end: violet, trail: .47, shed: 7 })
    ], { whistle: true, preview: 1.63 })
  ];

  class Camera {
    constructor() {
      this.zoom = 1;
      this.resize(1280, 720);
    }

    resize(width, height) {
      this.width = width;
      this.height = height;
      this.horizon = height * .78;
      this.focal = height * 1.03 * this.zoom;
      this.spread = Math.min(310, width * 142 / this.focal);
      this.scale = clamp(width / this.focal, .39, 1);
    }

    project(x, y, z) {
      this.depth = cameraDistance + z;
      this.k = this.focal / Math.max(30, this.depth);
      this.x = this.width * .5 + x * this.k;
      this.y = this.horizon - y * this.k;
    }

    aim(x, y) {
      const side = clamp((x - this.width / 2) * cameraDistance / this.focal, -455, 455);
      return [side, clamp((this.horizon - y) * cameraDistance / this.focal, 54, 315), 0];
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

  // A slightly irregular equal-area distribution over a sphere.
  function direction(i, n) {
    const a = i * 2.39996323 + random(-.013, .013);
    const y = 1 - 2 * (i + random(.06, .94)) / n;
    const r = Math.sqrt(1 - y * y);
    return [r * Math.cos(a), y, r * Math.sin(a)];
  }

  // The original shells also take palettes from the choreographed show.
  function classicLayers({ type, size, colors, small, bouquet }, style, main) {
    if (small) return [layer(48, main, { end: silver, burn: 1.16, trail: .39, shed: 12, width: 1.39 })];
    if (bouquet) return [layer(12, gold, {
      end: silver, power: .94, burn: 1.09, trail: .57, shed: 79, width: 1.67, palm: true, split: [colors[1]]
    })];
    const { count, burn, trail, shed } = style;
    const ring = type === 4 ? circle(random(.27, .92), random(-1, 1)) : null;
    const layers = [layer(count, main, {
      burn, trail, shed, shape: ring, power: type === 2 ? 1.22 : 1, end: type === 2 ? ember : colors[1],
      width: type === 3 ? 2.75 : type === 2 ? 1.09 : 1.38, palm: type === 3, willow: type === 2,
      crack: type === 5, tail: type === 0 ? gold : main, twinkle: type === 2 ? 3 : type === 1 ? 4 : 0
    })];
    if (type === 0 || type === 1) {
      layers.push(layer(104, colors[2], { power: .59, end: silver, burn: burn * .87, trail: .24, shed: 5, width: 1.16 }));
      if (size > .62) layers.push(layer(49, colors[1], { power: .31, end: gold, burn: 1.6, trail: .15, shed: 3, width: 1 }));
    } else if (ring) {
      layers.push(layer(55, colors[1], { shape: ring, power: .56, end: gold, burn: 2, trail: .16, shed: 4, width: 1.3 }));
    }
    return layers;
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
      this.feature = 0;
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
        if (shells[type].whistle || (type === 3 && Math.random() < .33)) {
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
      const main = style.layers || type === 2 ? style.color : colors[0];
      const radius = size * 110;
      this.flash(p, [1, .83, .6], .26, radius * .92);
      this.lights.push({ x: p.x, y: p.y, z: p.z, age: 0, life: style.burn, radius, color: main });
      this.sound(p.small ? 'pop' : 'burst', p, size);
      if (style.crackle) this.sound('crackle', p, size, 1.08);
      if (style.fizz) this.sound('fizz', p, size, .22);
      for (let i = 0; i < (p.small ? 1 : 7); i++) {
        const s = 18 * size;
        this.puff({ x: p.x + random(-s, s), y: p.y + random(-s, s), z: p.z + random(-s, s) }, random(17, 39) * size, random(6, 13));
      }
      const layers = style.layers || classicLayers(p, style, main);
      for (const spec of layers) this.emitLayer(p, spec);
      if (!p.small && !p.bouquet) {
        this.emitLayer(p, layer(27, gold, { power: .17, end: ember, burn: .64, trail: .27, shed: 9, width: .81 }));
      }
    }

    emitLayer(p, spec) {
      const { count, shape, power, burn, trail, shed, width, end, palm, willow, palette } = spec;
      const { size } = p;
      // A pattern needs its full complement of stars even on a narrow screen.
      const n = shape ? count : Math.round(count * clamp(Math.sqrt(size), .64, 1.12));
      const speed = power * 136 * size;
      for (let i = 0; i < n && this.stars.length < 5400; ++i) {
        const [dx, dy, dz] = (shape || direction)(i, n, p);
        const v = speed * (shape ? random(.99, 1.01) : random(.928, 1.064));
        const vertical = !shape && palm ? dy * .76 + .32 : !shape && willow ? dy * .71 + .096 : dy;
        const color = palette ? palette[Math.floor((Math.atan2(dy, dx) / tau + 1) % 1 * palette.length)] : spec.color;
        this.stars.push({
          x: p.x, y: p.y, z: p.z, size, vx: v * dx, vy: v * vertical + 5, vz: v * dz,
          drag: willow ? random(.86, .97) : shape ? random(.98, 1.02) : random(.93, 1.045),
          age: 0, life: burn * (spec.ghost ? random(.98, 1.02) : random(.83, 1.16)),
          trail, shed, carry: Math.random(), width: width * random(.76, 1.18), seed: random(0, 100), color, end,
          tail: spec.tail || color, nextSmoke: i % 19 === 0 ? random(.07, .53) : Infinity,
          split: spec.split && spec.split[i % spec.split.length], cross: spec.cross, crack: spec.crack,
          strobe: spec.strobe || (spec.twinkle && i % spec.twinkle === 0), ghost: spec.ghost, spin: spec.spin, palm, willow
        });
      }
    }

    split(p) {
      if (p.cross) {
        this.flash(p, silver, .12, 9);
        this.sound('pop', p, p.size * .18);
        this.emitLayer(p, layer(4, p.color, {
          shape: circle(random(.18, .72), random(0, tau)), power: .34, end: gold, burn: 1.25, trail: .58, shed: 21
        }));
      } else {
        this.burst({ x: p.x, y: p.y, z: p.z, size: p.size * .25, type: 1, colors: [p.split], small: true });
      }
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
      // A side vent drives each bee in its own tight, spinning path.
      if (p.spin && p.age > .32) {
        const a = p.seed + p.age * (9 + p.seed % 4);
        const impulse = 333 * p.size * dt;
        p.vx += Math.cos(a) * impulse;
        p.vy += Math.sin(a) * impulse;
        p.vz += Math.sin(a + p.seed) * impulse * .55;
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
      } else if (phase === 1 || phase === 5 || phase === 7) {
        const type = classics.length + this.feature++ % (shells.length - classics.length);
        cue(0, type, side * .12, 186, 1, colors);
        this.next = this.time + 2.85;
      } else {
        const type = phase === 3 ? 2 : 1;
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
                else if (p.split || p.cross) this.secondary.push(p);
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
        for (const p of this.secondary) this.split(p);
        this.secondary.length = 0;
      }
    }

    update(dt) {
      this.step(clamp(dt, 0, .15));
      this.choreograph();
    }
  }
  return { Show, Camera, shells, advance, direction, clamp, random, cameraDistance };
})();

if (typeof module !== 'undefined') module.exports = Hanabi;
