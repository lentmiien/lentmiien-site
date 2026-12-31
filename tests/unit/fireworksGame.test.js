const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Hanabi = require('../../games/fireworks/show');

const { Camera, Show, advance, direction, shells } = Hanabi;
const root = path.resolve(__dirname, '../../games/fireworks');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

describe('Hanabi standalone show', () => {
  test('all assets are local and no simulation code accesses network or storage', () => {
    const assets = [...read('index.html').matchAll(/(?:src|href)="([^"]+)"/g),
      ...read('style.css').matchAll(/url\(([^)]+)\)/g)];
    expect(assets.length).toBeGreaterThan(6);
    for (const [, name] of assets) {
      expect(name).toMatch(/^[\w-]+\.(css|js|svg|webp)$/);
      expect(fs.statSync(path.join(root, name)).isFile()).toBe(true);
      if (name.endsWith('.js')) {
        expect(read(name)).not.toMatch(/\b(fetch|WebSocket|XMLHttpRequest|localStorage|sessionStorage|sendBeacon)\s*[.(]/);
      }
    }
  });

  test.each([true, false])('drag, wind and gravity are independent of step size (willow = %s)', willow => {
    const p = { x: 1, y: 162, z: -40, vx: 62, vy: 0, vz: -7, age: 0, drag: .91, willow };
    const subdivided = { ...p };
    advance(p, 2, -5);
    for (let i = 0; i < 120; i++) advance(subdivided, 1 / 60, -5);
    expect(p.y).toBeLessThan(162);
    expect(p.vx).toBeLessThan(62);
    for (const key of ['x', 'y', 'z', 'vx', 'vy', 'vz']) {
      expect(subdivided[key]).toBeCloseTo(p[key], 7);
    }
  });

  test('an aerial shell expands in all three dimensions', () => {
    const vectors = Array.from({ length: 244 }, (_, i) => direction(i, 244));
    for (const axis of [0, 1, 2]) {
      const values = vectors.map(v => v[axis]);
      expect(Math.min(...values)).toBeLessThan(-.92);
      expect(Math.max(...values)).toBeGreaterThan(.92);
    }
    expect(vectors.every(v => Math.abs(1 - Math.hypot(...v)) < 1e-6)).toBe(true);
  });

  test('zoom preserves the selected impact point on the fixed launch plane', () => {
    const camera = new Camera();
    camera.zoom = 1.15;
    camera.resize(1300, 800);
    const show = new Show(camera, () => {});
    show.auto = false;
    expect(show.tap(2, 334, 253)).toBe(true);
    const rocket = show.rockets[0];
    advance(rocket, rocket.life, show.wind);
    expect(rocket.z).toBe(0);
    camera.project(rocket.x, rocket.y, rocket.z);
    expect(camera.x).toBeCloseTo(334);
    expect(camera.y).toBeCloseTo(253);
  });

  test.each(shells.map((shell, i) => [shell.name, i]))('%s launches, burns and clears', (name, type) => {
    const show = new Show(new Camera(), () => {});
    show.auto = false;
    show.density = .12;
    expect(show.tap(type, 640, 226)).toBe(true);
    show.step(show.rockets[0].life + .22);
    expect(show.stars.length).toBeGreaterThan(0);
    expect(show.stars.every(p => [p.x, p.y, p.z, p.life, ...p.color, ...p.end].every(Number.isFinite))).toBe(true);
    show.step(20);
    for (const group of ['rockets', 'stars', 'secondary', 'lights', 'flashes', 'smoke']) expect(show[group]).toHaveLength(0);
    expect(show.dust.every(p => p.age >= p.life)).toBe(true);
  });

  test('each Crossette comet splits once into four short-lived stars', () => {
    const events = [];
    const show = new Show(new Camera(), type => events.push(type));
    const type = shells.findIndex(shell => shell.name === 'Crossette');
    show.burst({ x: 0, y: 180, z: 0, type, size: 1 });
    const parents = show.stars.filter(p => p.cross).length;
    expect(parents).toBeGreaterThan(0);
    show.step(1.2);
    expect(events.filter(event => event === 'pop')).toHaveLength(parents);
    expect(show.stars).toHaveLength(parents * 4);
    expect(show.stars.every(p => !p.cross && !p.split)).toBe(true);
  });

  test('the automatic show cycles through every new pattern', () => {
    const show = new Show(new Camera(), () => {});
    const patterns = shells.filter(shell => shell.layers);
    const featured = [];
    for (let i = 0; i < 100 && featured.length < patterns.length; i++) {
      show.choreograph();
      for (const cue of show.queue) {
        if (cue.args && shells[cue.args[0]].layers) featured.push(shells[cue.args[0]]);
      }
      show.queue.length = 0;
      show.time = show.next;
    }
    expect(patterns.length).toBeGreaterThanOrEqual(24);
    expect(featured).toEqual(patterns);
  });

  test('rejects invalid shells, coordinates and repeated launches', () => {
    const show = new Show(new Camera(), () => {});
    for (const type of [-1, 1.1, '2', null, shells.length, '__proto__']) {
      expect(show.tap(type, 0, 0)).toBe(false);
    }
    expect(show.tap(1, NaN, 0)).toBe(false);
    expect(show.tap(1, 200, Infinity)).toBe(false);
    expect(show.rockets).toHaveLength(0);
    expect(show.tap(1, 200, 160)).toBe(true);
    for (let i = 0; i < 1000; i++) show.tap(1, 200, 160);
    expect(show.rockets).toHaveLength(1);
    expect(show.finale()).toBe(true);
    const count = show.queue.length;
    expect(show.finale()).toBe(false);
    expect(show.queue).toHaveLength(count);
  });

  test('a finale with automatic launches disabled completes and releases its particles', () => {
    const events = new Set();
    const show = new Show(new Camera(), type => events.add(type));
    show.auto = false;
    show.density = .12;
    show.finale();
    for (let i = 0; i < 250; i++) show.update(.12);
    expect([...events]).toEqual(expect.arrayContaining(['launch', 'burst', 'crackle', 'fizz', 'whistle']));
    expect(show.queue).toHaveLength(0);
    for (const group of ['rockets', 'stars', 'lights', 'flashes', 'smoke']) expect(show[group]).toHaveLength(0);
    expect(show.dust.length).toBeLessThanOrEqual(46000);
    expect(show.dust.every(p => p.age >= p.life)).toBe(true);
  });

  test('audio propagation depends on distance and position, even before enabling sound', () => {
    const Sound = vm.runInNewContext(read('sound.js') + '\nLakeSound', { Hanabi });
    const audio = new Sound();
    audio.emit(5, 'burst', { x: -125, y: 180, z: 49 }, 1);
    const event = audio.pending[0];
    expect(event.when).toBeCloseTo(5 + Math.hypot(125, 180, 509) / 343);
    expect(event.pan).toBeLessThan(0);
    for (let i = 0; i < 200; i++) audio.emit(6, 'burst', { x: 0, y: 120, z: 0 }, 1);
    expect(audio.pending).toHaveLength(96);
    audio.update(12);
    expect(audio.pending).toHaveLength(0);
    expect(audio.ctx).toBeUndefined();
  });
});
