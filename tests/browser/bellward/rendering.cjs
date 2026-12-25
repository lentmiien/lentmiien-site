const assert = require('node:assert/strict');
const { once } = require('node:events');
const { World } = require('../../../services/bellward/world');
const catalog = require('../../../services/bellward/catalog');
const { build } = require('../../../services/bellward/inventory');
const { launch } = require('./launch.cjs');
const app = require('./preview.cjs');

// Exercise the renderer independently of intervening travel time. The live
// HTTP simulation has no teleport, time or inventory overrides for this test.
function fixtures() {
  const world = new World();
  const keys = Object.keys(catalog.jobs);
  for (const name of 'abcdefgh') world.play(name, { x: 0, z: 0, action: '' }, 0);
  return ['city', 'downs', 'wood', 'room', 'stair', 'mere', 'rise'].map((zone, index) => {
    const z = [4, 61, -30, 1, 5, 28, 19][index];
    const enemy = world.foes[zone][index === 2 ? 3 : 0];
    world.party.forEach((p, i) => {
      p.job = keys[i % keys.length];
      const kit = build(p);
      if (i >= 4) kit.outfit.body = catalog.jobs[p.job].categories.includes('Leather') ? 'Coat' : 'Robe';
      kit.outfit.weapon = catalog.jobs[p.job].weapon;
      kit.outfit.offhand = ['Buckler', 'Pick', 'Quiver', 'Lens', 'Primer', 'Grip', 'Buckler', 'Lens'][i];
      kit.outfit.feet = index >= 4 ? 'Gaiters' : i % 2 ? 'Sandals' : 'Boots';
      kit.outfit.charm = index >= 4 ? 'Wick' : 'Horn';
      for (const id of Object.values(kit.outfit)) p.bag[id] = 1;
      Object.assign(p, {
        zone,
        z: z + (i >= 4 ? 1 : 0),
        x: [0, -1.6, 1.6, 3, -3, -4, 4.4, -2.4][i],
        target: enemy?.id ?? null
      });
    });
    const snapshot = world.snapshot(world.party[0], 0);
    return { ...snapshot, foe: enemy?.key };
  });
}

async function exercise(states) {
  const { makeScene } = await import('./js/scene.js');
  const catalog = await (await fetch('catalog')).json();
  const requests = {},
    releases = {};
  const gl = document
    .querySelector('#world')
    .getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
  for (const kind of ['Texture', 'Buffer', 'Program', 'VertexArray']) {
    requests[kind] = releases[kind] = 0;
    for (const [verb, tally] of [
      ['create', requests],
      ['delete', releases]
    ]) {
      const key = verb + kind,
        original = gl[key].bind(gl);
      gl[key] = (...args) => {
        const result = original(...args);
        if (verb === 'create' ? result : args[0]) tally[kind]++;
        return result;
      };
    }
  }
  const scene = await makeScene(document.querySelector('#world'), catalog);
  const ignore = () => {};
  const actions = new Set();
  const samples = [];
  const controls = { x: 0, z: 0, walk: false };
  let seq = 0,
    now = performance.now();
  const cue = (_event, _source, motion) => actions.add(motion);
  for (let lap = 1; lap <= 4; lap++) {
    for (const index of [1, 4, 1, 6, 2, 5, 2, 6, 1, 0, 3, 0]) {
      const s = states[index];
      const foe = s.enemies.find((e) => e.key === s.foe);
      s.events = foe
        ? s.party.map((p) => ({ seq: ++seq, source: p.id, target: foe.key, amount: 2, action: 'attack' }))
        : [];
      scene.receive(s, ignore, cue);
      for (let i = 0; i < 19; i++) {
        if (index === 2 && i === 6) {
          foe.phase = 'toll';
          foe.pulse = { radius: 4, duration: 3000, ms: 2000 };
          scene.receive(s, ignore, cue);
        }
        if (index === 2 && i === 16) {
          foe.phase = 'pursue';
          delete foe.pulse;
          scene.receive(s, ignore, cue);
        }
        now += 100;
        scene.frame(s, controls, foe, 0.1, now);
      }
      await new Promise((resolve) => {
        requestAnimationFrame(resolve);
      });
    }
    gl.finish();
    if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) throw new Error('Lost WebGL resources');
    samples.push(Object.fromEntries(Object.keys(requests).map((k) => [k, requests[k] - releases[k]])));
  }
  return { samples, releases, actions: [...actions] };
}

async function run() {
  const server = app.listen(0, '127.0.0.1');
  let browser;
  try {
    await once(server, 'listening');
    browser = await launch();
    const page = await browser.newPage({ viewport: { width: 896, height: 560 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text().slice(0, 200));
    });
    await page.route('**/bellward/js/play.js', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: '' })
    );
    await page.goto('http://127.0.0.1:' + server.address().port + '/bellward/');
    const { samples, releases, actions } = await page.evaluate(exercise, fixtures());
    process.stdout.write(JSON.stringify({ samples, releases, actions }) + '\n');
    assert.deepEqual(errors, []);
    for (const motion of ['cast', 'cut', 'shoot', 'thrust']) assert.ok(actions.includes(motion), motion);
    assert.ok(releases.Texture > 0 && releases.Buffer > 0);
    // The first lap can populate shared caches. Later laps should reuse them.
    assert.deepEqual(samples.at(-1), samples[1]);
  } finally {
    await browser?.close();
    await new Promise((resolve) => {
      server.close(resolve);
    });
  }
}
run().catch((error) => {
  process.stderr.write(error.stack + '\n');
  process.exitCode = 1;
});
