const { once } = require('node:events');
const { mkdtempSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { launch } = require('./launch.cjs');
const assert = require('node:assert/strict');
const { visitor } = require('./principal.cjs');
const log = (...fields) => process.stdout.write(fields.join(' ') + '\n');
const app = require('./preview.cjs');
const server = app.listen(0, '127.0.0.1');
const { setTimeout: wait } = require('node:timers/promises');
// Submitted triangles and draws include instancing. Main excludes shadow maps.
// No game hooks or production telemetry. Counters live in this browser only.
function instrument() {
  const info = { calls: 0, tri: 0, main: 0, visible: 0, samples: [] };
  window.bellwardTest = info;
  const proto = WebGL2RenderingContext.prototype;
  let display = true;
  const bind = proto.bindFramebuffer;
  proto.bindFramebuffer = function (type, target) {
    if (type !== this.READ_FRAMEBUFFER) display = !target;
    return bind.apply(this, arguments);
  };
  for (const [method, index, copies] of [
    ['drawArrays', 2],
    ['drawElements', 1],
    ['drawArraysInstanced', 2, 3],
    ['drawElementsInstanced', 1, 4]
  ]) {
    const native = proto[method];
    proto[method] = function (...args) {
      const n = ((copies ? args[copies] : 1) * args[index]) / 3;
      info.calls++;
      info.tri += n;
      if (display) {
        info.main++;
        info.visible += n;
      }
      return native.apply(this, args);
    };
  }
  let last = 0;
  function loop(t) {
    if (info.calls) {
      info.samples.push({
        ms: t - last,
        visible: info.visible | 0,
        main: info.main,
        tri: info.tri | 0,
        calls: info.calls
      });
      last = t;
    }
    info.tri = info.calls = info.main = info.visible = 0;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
let browser,
  stop = false;
const peers = [];
const errors = [];
async function run() {
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port + '/bellward/';
  browser = await launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(0, 340));
  });
  let total = 0;
  const packets = [];
  const opts = process.argv.slice(2);
  const gate = opts.includes('--gate');
  const frontier = gate || opts.includes('--frontier');
  const company = frontier && opts.includes('--party');
  const captures = opts.includes('--capture') ? mkdtempSync(join(tmpdir(), 'bellward-views-')) : null;
  if (captures) log('Screenshots in', captures);
  let position;
  if (frontier) {
    page.on('response', async (response) => {
      if (!response.ok() || !response.url().endsWith('/play')) return;
      try {
        position = (await response.json()).me;
      } catch (error) {
        if (!page.isClosed()) errors.push(error.message);
      }
    });
  }
  page.on('response', (r) => {
    if (!r.ok()) errors.push(r.status() + ' ' + r.url());
    const bytes = Number(r.headers()['content-length'] || 0);
    if (r.url().endsWith('/play')) packets.push(bytes);
    else total += bytes;
  });
  await page.addInitScript(instrument);
  const start = Date.now();
  await page.goto(url);
  await page.locator('#hud').waitFor();
  await page.evaluate(
    () =>
      new Promise((r) => {
        requestAnimationFrame(() => requestAnimationFrame(() => r(true)));
      })
  );
  log('initial frame ms', Date.now() - start, 'static response bytes', total);
  log(
    await page.evaluate(() => {
      const gl = document.querySelector('#world').getContext('webgl2');
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'WebGL 2';
    })
  );
  if (opts.includes('--low') || opts.includes('--native')) {
    await page.keyboard.press('k');
    if (opts.includes('--low')) await page.locator('#lightweight').check();
    else await page.locator('#adaptive').uncheck();
    await page.keyboard.press('Escape');
  }
  const buffer = () => page.locator('#world').evaluate((node) => node.width + '×' + node.height);
  async function checkNames(resident) {
    const names = await page
      .locator('#labels .marker:visible')
      .evaluateAll((tags) =>
        tags.map((tag) => ({ name: tag.textContent, ...tag.getBoundingClientRect().toJSON() }))
      );
    assert.ok(
      names.some((tag) => tag.name === resident),
      resident
    );
    const friends = names.filter((tag) => tag.name.startsWith('#'));
    assert.equal(
      friends.length,
      7,
      'Visible beside ' + resident + ': ' + friends.map((tag) => tag.name).join(', ')
    );
    for (const [i, a] of names.entries()) {
      for (const b of names.slice(i + 1)) {
        assert.ok(
          a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top,
          'Overlapping labels: ' + a.name + ' and ' + b.name
        );
      }
    }
  }
  const sample = async (name) => {
    await wait(3200);
    const startSize = await buffer();
    await page.evaluate(() => {
      window.bellwardTest.samples.length = 0;
    });
    packets.length = 0;
    await wait(4000);
    assert.deepEqual(errors, []);
    const data = await page.evaluate(() => window.bellwardTest.samples);
    const pick = (k, p) =>
      Math.round(data.map((d) => d[k]).sort((a, b) => a - b)[Math.floor(data.length * p)] * 100) / 100;
    assert.ok(data.length, 'No frames captured');
    assert.ok(packets.length, 'No world updates');
    log(
      name,
      'frames',
      data.length,
      'ms',
      pick('ms', 0.5),
      pick('ms', 0.95),
      'buffer',
      startSize,
      'to',
      await buffer(),
      'main including ground',
      pick('main', 0.5),
      pick('visible', 0.5),
      'incl shadows p95',
      pick('calls', 0.95),
      pick('tri', 0.95),
      'snapshot bytes',
      Math.round(packets.reduce((a, b) => a + b) / packets.length),
      'Hz',
      packets.length / 4
    );
    if (captures) await page.screenshot({ path: join(captures, name + '.png') });
    const resident = {
      stair: 'Iven',
      mere: 'Una',
      rush: 'Jori',
      scar: 'Nessa',
      gate: 'Guard Aven',
      rookfast: 'Pip',
      court: 'Herald'
    }[name];
    if (company && resident) await checkNames(resident);
    const crowded = name === 'eight' || (company && name !== 'city');
    assert.equal(await page.locator('#companions .companion').count(), crowded ? 7 : 0);
    assert.equal(await page.locator('#companions .companion-mp').count(), crowded ? 7 : 0);
  };
  // With both flags, keep the seven HTTP couriers on the same route as
  // the browser. Issue normal, paced movements and wait at each waypoint.
  const friends = Array(7).fill(null);
  let course;
  function direct(axis, to, walk = false) {
    if (!company) return;
    course = (me, i) => {
      const remaining = (typeof to === 'function' ? to(i) : to) - me[axis];
      if (Math.abs(remaining) > 0.1)
        return { [axis]: Math.max(-1, Math.min(1, remaining / (walk ? 0.28 : 0.93))), walk };
    };
  }
  async function regroup() {
    if (!course) return;
    const deadline = Date.now() + 12000;
    while (friends.some((me, i) => !me || course(me, i))) {
      assert.deepEqual(errors, []);
      assert.ok(Date.now() < deadline, 'Company could not regroup in ' + position.zone);
      await wait(40);
    }
    course = undefined;
    assert.ok(friends.every((me) => me.zone === position.zone && me.hp === me.maxHp));
  }
  async function formation(axis, near) {
    // Stagger two rows ahead of the camera so all eight rigs are visible.
    direct(axis, (i) => near - (i < 4 ? 1.5 : 0));
    await regroup();
    direct(axis === 'x' ? 'z' : 'x', (i) => (i < 4 ? i - 1.5 : i - 5) * 1.4);
    await regroup();
  }
  const travel = async (name, key = 'w') => {
    if (company) {
      const from = position.zone;
      const motion = { w: { z: -1 }, a: { x: -1 }, d: { x: 1 }, e: { action: 'use' } }[key];
      course = (me) => (me.zone === from ? motion : undefined);
    }
    const start = await page.evaluate(() => window.bellwardTest.samples.length);
    await page.keyboard.down(key);
    await page.locator('#place').filter({ hasText: name }).waitFor({ timeout: 42000 });
    await page.keyboard.up(key);
    await wait(180);
    const times = await page.evaluate((i) => window.bellwardTest.samples.slice(i).map((d) => d.ms), start);
    assert.ok(times.length);
    const arrival = Math.max(...times.slice(-22));
    times.sort((a, b) => a - b);
    log(
      'cross',
      name,
      'worst frame ms',
      arrival.toFixed(1),
      'whole approach p95',
      times[Math.floor(0.95 * times.length)].toFixed(1),
      'worst',
      times.at(-1).toFixed(1)
    );
    await regroup();
  };
  // Measure actual crossings with the usual adjacent landscape preparation.
  // Take the same quiet approaches as journey.cjs, without editing world state.
  async function walkTo(axis, to, quiet = false) {
    direct(axis, to, quiet);
    const sign = Math.sign(to - position[axis]);
    const key = axis === 'x' ? (sign > 0 ? 'd' : 'a') : sign > 0 ? 's' : 'w';
    const deadline = Date.now() + 18000;
    if (quiet) await page.keyboard.down('Shift');
    await page.keyboard.down(key);
    try {
      while ((to - position[axis]) * sign > 0.53) {
        assert.ok(Date.now() < deadline, 'Could not reach ' + axis + ' = ' + to);
        await wait(25);
      }
    } finally {
      await page.keyboard.up(key);
      if (quiet) await page.keyboard.up('Shift');
    }
    await wait(180);
    await regroup();
  }
  await sample('city');
  if (opts.includes('--party')) {
    async function player(i) {
      const update = await visitor(url);
      while (!stop) {
        const input = friends[i] && course?.(friends[i], i);
        friends[i] = (await update(input || {})).me;
        await wait(130);
      }
    }
    for (let i = 0; i < friends.length; i++) peers.push(player(i).catch((e) => errors.push(e.message)));
    await page.locator('#party').filter({ hasText: '8/8' }).waitFor({ timeout: 10000 });
    const ninth = await visitor(url);
    await ninth({}, 409);
    await sample('eight');
    if (company) {
      direct('x', 0);
      await regroup();
    } else {
      stop = true;
      await Promise.all(peers);
    }
  }
  await travel('Downs');
  await sample('downs');
  if (opts.includes('--frontier')) {
    await walkTo('z', 13);
    await walkTo('x', -60);
    await walkTo('z', 0);
    await travel('Salt Stair', 'a');
    await page.mouse.move(780, 420);
    await page.mouse.down();
    await page.mouse.move(466, 420);
    await page.mouse.up();
    await formation('x', 51.5);
    await sample('stair');
    direct('z', 0);
    await regroup();
    await page.keyboard.press('c');
    await travel('Downs', 'd');
    await walkTo('x', -60);
    await walkTo('z', 13);
    await walkTo('x', 0);
  }
  await travel('Oakfold Rise');
  await sample('rise');
  await travel('Stillwood');
  await sample('wood');
  if (frontier) {
    await walkTo('z', -2.5);
    await walkTo('z', -12, true);
    await walkTo('z', -25.5);
    await walkTo('x', 9.2);
    await walkTo('z', -42.6);
    await walkTo('x', 0);
    await travel('Glassmere');
    await formation('z', 46.5);
    await sample('mere');
    if (gate) {
      direct('x', 0);
      await regroup();
      for (const z of [24, 0, -24, -46]) await walkTo('z', z, true);
      for (const [name, key] of [
        ['Rushbank', 'rush'],
        ['Brasswind Scar', 'scar'],
        ['Crownmead', 'mead']
      ]) {
        await travel(name);
        // Keep the nearest resident within ten metres for the nameplate check.
        await walkTo('z', 35);
        await formation('z', 32);
        await sample(key);
        direct('x', 0);
        await regroup();
      }
      await walkTo('z', -33);
      await formation('z', -36);
      await sample('gate');
      direct('x', 0);
      await regroup();
      await travel('Rookfast');
      await formation('z', 30);
      await sample('rookfast');
      direct('x', 0);
      await regroup();
      await walkTo('z', 21);
      await walkTo('x', 10);
      await walkTo('z', 18.5);
      await travel('Audience chamber', 'e');
      await formation('z', 7);
      await sample('court');
    }
    assert.equal(position.hp, position.maxHp);
    log('final static response bytes', total);
  }
}
run()
  .catch((error) => {
    process.stderr.write(error.stack + '\n');
    process.exitCode = 1;
  })
  .finally(async () => {
    stop = true;
    await Promise.all(peers);
    await browser?.close();
    await new Promise((resolve) => {
      server.close(resolve);
    });
  });
