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
  return [
    'city',
    'downs',
    'wood',
    'room',
    'stair',
    'mere',
    'rise',
    'rush',
    'scar',
    'mead',
    'rookfast',
    'court',
    'nest'
  ].map((zone, index) => {
    const z = [4, 61, -30, 1, 5, 28, 19, 16, 2, -28, 24, 7, 0][index];
    const enemy = world.foes[zone].find((foe) => catalog.creatures[foe.name].boss) || world.foes[zone][0];
    world.party.forEach((p, i) => {
      p.job = keys[i % keys.length];
      if (i === 4 || i === 5) p.look = ['lookEmber', 'lookDusk'][(i + index) % 2];
      const kit = build(p);
      if (i >= 4) kit.outfit.body = catalog.jobs[p.job].categories.includes('Leather') ? 'Coat' : 'Robe';
      kit.outfit.weapon = catalog.jobs[p.job].weapon;
      kit.outfit.offhand = ['Buckler', 'Pick', 'Quiver', 'Lens', 'Primer', 'Grip', 'Buckler', 'Lens'][i];
      kit.outfit.feet = index >= 7 ? 'Brogues' : index >= 4 ? 'Gaiters' : i % 2 ? 'Sandals' : 'Boots';
      kit.outfit.charm = index >= 7 ? (i % 2 ? 'Whorl' : 'Clasp') : index >= 4 ? 'Wick' : 'Horn';
      if (index >= 10) {
        kit.outfit.weapon = 'Rook' + catalog.jobs[p.job].weapon;
        kit.outfit.body = catalog.jobs[p.job].categories.includes('Leather') ? 'Brigandine' : 'Surcoat';
        if (i < 4) kit.outfit.charm = 'Diadem';
      }
      for (const id of Object.values(kit.outfit)) p.bag[id] = 1;
      Object.assign(p, {
        zone,
        z: z + (i >= 4 ? 1 : 0),
        x: (zone === 'scar' ? -26 : 0) + [0, -1.6, 1.6, 3, -3, -4, 4.4, -2.4][i],
        net: 'raised',
        signal: 'rung',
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
  // Inspect the scene submitted to Three, not the neighbour held for the
  // next crossing. The game needs no debug interface for this check.
  const { Scene, Vector3, Box3 } = await import('./vendor/three.module.min.js');
  let drawn, lens, tip;
  const before = Scene.prototype.onBeforeRender;
  Scene.prototype.onBeforeRender = function (...args) {
    if (lens && args[2] === lens) {
      drawn = this;
      Scene.prototype.onBeforeRender = before;
    }
    return before.apply(this, args);
  };
  const scene = await makeScene(document.querySelector('#world'), catalog);
  lens = scene.camera.lens;
  function checkSkyline(id) {
    if (!drawn) throw Error('Expected to render the field');
    const { worldPoint, landmarks, arches, project } = globalThis.BellwardField;
    const city = drawn.getObjectsByProperty('name', 'Rookfast · Seven Arches');
    const gate = drawn.getObjectsByProperty('name', 'Rookfast · South gate');
    const expected = ['mere', 'rush', 'scar', 'mead', 'rookfast'].includes(id) ? 1 : 0;
    if (city.length !== expected || gate.length !== expected)
      throw Error('Unexpected Rookfast in ' + id + ': ' + city.length + ' keeps, ' + gate.length + ' gates');
    if (!expected) return;
    const mesh = city[0];
    const points = mesh.geometry.getAttribute('position');
    let highest = 0;
    for (let i = 1; i < points.count; i++) if (points.getY(i) > points.getY(highest)) highest = i;
    const peak = mesh.localToWorld(new Vector3().fromBufferAttribute(points, highest));
    const [x, z] = worldPoint(id, peak.x, peak.z);
    const here = new Vector3(x, peak.y, z);
    if (Math.hypot(x - landmarks.keep[0], z - landmarks.keep[1]) > 9 || (tip && tip.distanceTo(here) > 0.01))
      throw Error('The highest spire moved in ' + id);
    tip = here;
    for (const [model, anchor] of [
      [gate[0], landmarks.gate],
      [mesh, arches.end]
    ]) {
      const box = new Box3().setFromObject(model);
      const [u, v] = project(id, anchor);
      if (!model.visible || u < box.min.x || u > box.max.x || v < box.min.z || v > box.max.z)
        throw Error('Missing landmark at ' + anchor + ' in ' + id);
    }
  }
  const ignore = () => {};
  const actions = new Set();
  const samples = [];
  const controls = { x: 0, z: 0, walk: false };
  let seq = 0,
    now = performance.now();
  const cue = (_event, _source, motion) => actions.add(motion);
  for (let lap = 1; lap <= 4; lap++) {
    for (const index of [1, 4, 1, 6, 2, 5, 7, 8, 9, 10, 11, 10, 9, 8, 7, 5, 2, 12, 2, 6, 1, 0, 3, 0]) {
      const s = states[index];
      const foe = s.enemies.find((e) => e.key === s.foe);
      s.events = foe
        ? s.party.map((p) => ({ seq: ++seq, source: p.id, target: foe.key, amount: 2, action: 'attack' }))
        : [];
      scene.receive(s, ignore, cue);
      let tails;
      for (let i = 0; i < 19; i++) {
        const pulse = catalog.creatures[foe?.name]?.pulse;
        if (pulse && i === 6) {
          foe.phase = 'toll';
          foe.pulse = { radius: pulse.radius, duration: pulse.duration, ms: 2000 };
          scene.receive(s, ignore, cue);
        }
        if (pulse && i === 16) {
          foe.phase = 'pursue';
          delete foe.pulse;
          scene.receive(s, ignore, cue);
        }
        now += 100;
        scene.frame(s, controls, foe, 0.1, now);
        if (i === 0) {
          const parts = drawn.getObjectsByProperty('name', 'Ringtail');
          const ears = drawn.getObjectsByProperty('name', 'Lynx ears');
          const expected = s.me.zone === 'room' ? 0 : 2;
          if (parts.length !== expected || ears.length !== expected ||
            parts.some((m) => m.parent.name !== 'pelvis') || ears.some((m) => m.parent.name !== 'Head'))
            throw Error('Check lynx parts and joints in ' + s.me.zone);
          tails = parts.map((mesh) => ({ mesh, start: mesh.morphTargetInfluences[0] }));
        }
        if (i === 5 && tails.some(({ mesh, start }) => !(Math.abs(mesh.morphTargetInfluences[0] - start) > 0)))
          throw Error('A lynx tail did not move');
      }
      checkSkyline(s.me.zone);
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
