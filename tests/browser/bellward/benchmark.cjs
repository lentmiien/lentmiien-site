const { once } = require('node:events');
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
  const opts = process.argv.slice(2);
  if (opts.includes('--low') || opts.includes('--native')) {
    await page.keyboard.press('k');
    if (opts.includes('--low')) await page.locator('#lightweight').check();
    else await page.locator('#adaptive').uncheck();
    await page.keyboard.press('Escape');
  }
  const buffer = () => page.locator('#world').evaluate((node) => node.width + '×' + node.height);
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
  };
  const travel = async (name) => {
    const start = await page.evaluate(() => window.bellwardTest.samples.length);
    await page.keyboard.down('w');
    await page.locator('#place').filter({ hasText: name }).waitFor({ timeout: 42000 });
    await page.keyboard.up('w');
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
  };
  await sample('city');
  if (opts.includes('--party')) {
    async function player() {
      const update = await visitor(url);
      while (!stop) {
        await update();
        await wait(130);
      }
    }
    for (let i = 0; i < 7; i++) peers.push(player().catch((e) => errors.push(e.message)));
    await page.locator('#party').filter({ hasText: '8/8' }).waitFor({ timeout: 10000 });
    const ninth = await visitor(url);
    await ninth({}, 409);
    await sample('eight');
    stop = true;
    await Promise.all(peers);
  }
  await travel('Downs');
  await sample('downs');
  await travel('Stillwood');
  await sample('wood');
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
