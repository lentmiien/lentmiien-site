// Replay real combat events at fixed times so the wind-up, flight and hit are
// reviewable even on software WebGL. No test-only commands on the server.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtempSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { World } = require('../../../services/bellward/world');
const { jobs, levels } = require('../../../services/bellward/catalog');
const { launch } = require('./launch.cjs');
const app = require('./preview.cjs');

function duel(zone, id, action, distance, job = 'Cinder') {
  const w = new World();
  w.play('courier', { action: '', x: 0, z: 0 }, 1000);
  const p = w.party[0],
    target = w.foes[zone][id];
  Object.assign(p, { zone, x: target.x - (zone === 'wood' ? 4 : 0), z: target.z + distance, job, target: id });
  if (action === 'mastery') {
    p.xp[job] = levels[9];
    action = jobs[job].mastery.find((art) => art.at === 10).id;
    w.engage(p, { action, target: target.key }, 1100);
    assert.ok(w.events.some((e) => e.skill === action && e.amount > 0));
  } else if (action === 'skill') w.engage(p, { action, target: target.key }, 1100);
  if (action === 'attack') w.hit(p, target, 9, 1100, action);
  if (action === 'enemy') w.strike(zone, target, p, 1100);
  return w.snapshot(p, 1100);
}

async function prepare() {
  document.getElementById('loading').hidden = true;
  document.body.classList.add('clear-view');
  const { makeScene } = await import('./js/scene.js');
  const catalog = await (await fetch('catalog')).json();
  const scene = await makeScene(document.getElementById('world'), catalog);
  scene.quality(false, false);
  let sequence = 0,
    now = 0,
    state,
    foe;
  let times = [];
  const report = (event, data, height, delay) => times.push(delay);
  const ignore = () => {};
  window.stepFrames = (n) => {
    for (let i = 0; i < n; i++) scene.frame(state, { x: 0, z: 0 }, foe, 1 / 60, (now += 1000 / 60), true);
  };
  window.fight = ({ snapshot, low, still, restart }) => {
    if (restart) sequence = 0;
    scene.quality(low, false);
    scene.reduceMotion(still);
    scene.camera.reset();
    scene.camera.zoom = 3.4;
    state = snapshot;
    foe = state.enemies.find((e) => e.id === state.me.target);
    times = [];
    scene.receive({ ...state, events: [] }, report, ignore);
    window.stepFrames(19);
    for (const e of state.events) e.seq = ++sequence;
    scene.receive(state, report, ignore);
    scene.receive(state, report, ignore);
    return times;
  };
}

async function run() {
  const server = app.listen(0, '127.0.0.1');
  let browser;
  try {
    await once(server, 'listening');
    browser = await launch();
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    const captures = process.argv.includes('--capture') ? mkdtempSync(join(tmpdir(), 'bellward-duels-')) : null;
    if (captures) process.stdout.write('Screenshots in ' + captures + '\n');
    await page.route('**/bellward/js/play.js', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: '' })
    );
    await page.goto('http://127.0.0.1:' + server.address().port + '/bellward/');
    await page.evaluate(prepare);
    const shoot = async (name, frames) => {
      await page.evaluate((n) => window.stepFrames(n), frames);
      if (captures && name) await page.screenshot({ path: join(captures, name + '.png') });
    };
    const start = (snapshot, low = false, still = false) =>
      page.evaluate((data) => window.fight(data), { snapshot, low, still });
    const flash = duel('wood', 0, 'skill', 4.7);
    const delays = await start(flash);
    assert.equal(delays.length, 2);
    assert.ok(delays[0] > 0.4 && delays[0] < 0.7);
    assert.equal(delays[0], delays[1]);
    await shoot('charge', 14);
    await shoot('bolt', 12);
    await shoot('impact', 15);
    await shoot('embers', 11);
    await shoot(null, 26);
    const wand = duel('downs', 0, 'attack', 5.1);
    const [delay] = await start(wand);
    assert.ok(delay > 0.4);
    await shoot('wand', 26);
    await shoot('spark', 14);
    await shoot(null, 24);
    assert.deepEqual(await start(duel('downs', 3, 'enemy', 1.95)), [0.31]);
    await shoot('copperback', 23);
    await shoot(null, 30);
    assert.deepEqual(await start(duel('downs', 0, 'attack', 2.3, 'Bulwark')), [0.38]);
    await shoot('blade', 27);
    assert.deepEqual(await start(flash, true), delays);
    await shoot('low', 41);
    assert.deepEqual(await start(wand, false, true), [0]);
    await shoot('still', 26);
    // A server restart resets sequence numbers while the tab stays open.
    wand.events[0].at += 20000;
    const restarted = await page.evaluate(
      (snapshot) => window.fight({ snapshot, low: false, still: true, restart: true }),
      wand
    );
    assert.deepEqual(restarted, [0]);
    for (const [job, { range }] of Object.entries(jobs)) {
      const state = duel('nest', 0, 'mastery', Math.min(range - 0.4, 5), job);
      const times = await start(state);
      assert.ok(times.length && times.every((delay) => delay > 0 && delay < 0.8));
      await shoot(job, Math.round(Math.max(...times) * 60) + 8);
      await shoot(null, 42);
      assert.deepEqual(await start(state, true), times);
      await shoot(null, 90);
      assert.deepEqual(await start(state, false, true), times.map(() => 0));
    }
    assert.deepEqual(errors, []);
    process.stdout.write(
      'Flashfire timing, duplicate suppression, weapon contact and all six mastery skills, reduced detail and reduced motion verified.\n'
    );
  } finally {
    await browser?.close();
    await new Promise((resolve) => server.close(resolve));
  }
}
run().catch((error) => {
  process.stderr.write(error.stack + '\n');
  process.exitCode = 1;
});
