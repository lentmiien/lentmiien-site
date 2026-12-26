const { once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');
const assert = require('node:assert/strict');
const { launch } = require('./launch.cjs');
const app = require('./preview.cjs');

async function check() {
  const server = app.listen(0, '127.0.0.1');
  let browser;
  try {
    await once(server, 'listening');
    browser = await launch();
    const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(12000);
    const next = async (test = () => true) => {
      const response = await page.waitForResponse(
        async (r) => r.url().endsWith('/play') && r.ok() && test(await r.json())
      );
      return response.json();
    };
    const foe = page.locator('#foe');
    const pressed = () => page.locator('#turn').getAttribute('aria-pressed');
    const selected = () => foe.getAttribute('data-target');
    const key = (k) => page.keyboard.press(k);
    await page.goto('http://127.0.0.1:' + server.address().port + '/bellward/');
    await page.locator('#hud').waitFor();
    await page.keyboard.down('w');
    await next(({ me }) => me.zone === 'downs');
    await page.keyboard.up('w');
    await foe.waitFor();
    const first = await selected();
    assert.equal(first, 'downs-0-1');
    await key('f');
    const armed = await next(({ me }) => me.target === 0);
    assert.equal(armed.enemies[0].focus, null);
    await page.locator('#turn[aria-pressed=true]').waitFor();
    await key('f');
    await next(({ me }) => me.target === null);
    await page.locator('#turn[aria-pressed=false]').waitFor();
    await key('r');
    assert.equal(await pressed(), 'true');
    const target = ({ enemies }, id) => enemies.find((e) => e.key === id);
    const gap = (s, id) => {
      const enemy = target(s, id);
      return Math.hypot(enemy.x - s.me.x, enemy.z - s.me.z);
    };
    await page.keyboard.down('w');
    await next((s) => gap(s, first) < 1.35);
    await wait(500);
    await page.keyboard.up('w');
    const stopped = await next();
    assert.ok(gap(stopped, first) >= 1.09 && gap(stopped, first) <= 1.4);
    assert.equal(stopped.me.target, null);
    assert.equal(target(stopped, first).focus, null);
    await key('t');
    const second = await selected();
    assert.ok(second && first !== second);
    assert.equal(await pressed(), 'true');
    const before = await next();
    const initial = gap(before, second);
    await page.keyboard.down('w');
    const moved = await next((s) => gap(s, second) < initial - 3);
    await page.keyboard.up('w');
    assert.equal(moved.me.target, null);
    assert.equal(await selected(), second);
    const aim = target(moved, second);
    // Lateral error stays small even if the camera was looking at the first animal.
    const vector = { x: moved.me.x - before.me.x, z: moved.me.z - before.me.z };
    const error = Math.abs(vector.x * (aim.z - before.me.z) - vector.z * (aim.x - before.me.x)) / initial;
    assert.ok(error < 1.1, 'Target bearing error ' + error);
    await key('Shift+t');
    assert.equal(await selected(), first);
    assert.equal(await pressed(), 'true');
    await key('Escape');
    assert.equal(await pressed(), 'false');
    await page.locator('#turn').click();
    assert.equal(await pressed(), 'true');
    await key('c');
    assert.equal(await pressed(), 'false');
    await page.keyboard.down('w');
    const request = await page.waitForRequest((r) => r.url().endsWith('/play') && r.postDataJSON().z < -0.99);
    assert.ok(Math.abs(request.postDataJSON().x) < 0.001);
    await page.keyboard.up('w');
    // Back off a few steps, arm a distant target, and close with movement
    // alone. F should stop our swings and immediately release the camera.
    await key('r');
    await page.keyboard.down('s');
    const waiting = await next((s) => gap(s, first) > s.me.reach + 3);
    await page.keyboard.up('s');
    const hp = target(waiting, first).hp;
    await key('f');
    const ready = await next(({ me }) => me.target === 0);
    assert.equal(target(ready, first).hp, hp);
    await page.locator('#turn[aria-pressed=true]').waitFor();
    await page.locator('#range').filter({ hasText: 'ready at 3 m' }).waitFor();
    await page.keyboard.down('w');
    const landed = await next((s) => target(s, first).hp < hp);
    await page.keyboard.up('w');
    assert.ok(gap(landed, first) <= landed.me.reach);
    await page.locator('#range').filter({ hasText: 'in reach' }).waitFor();
    await key('f');
    await next(({ me }) => me.target === null);
    await page.locator('#turn[aria-pressed=false]').waitFor();
    assert.deepEqual(errors, []);
    process.stdout.write(
      'Locked approach, turn, delayed first swing, disengage and free navigation passed.\n'
    );
  } finally {
    await browser?.close();
    await new Promise((resolve) => {
      server.close(resolve);
    });
  }
}
check().catch((error) => {
  process.stderr.write(error.stack + '\n');
  process.exitCode = 1;
});
