const assert = require('node:assert/strict');
const { once } = require('node:events');
const { launch } = require('./launch.cjs');
const app = require('./preview.cjs');

// All movement and selections travel through the regular authenticated browser client.
async function check() {
  const server = app.listen(0, '127.0.0.1');
  let browser;
  try {
    await once(server, 'listening');
    browser = await launch();
    const page = await browser.newPage({ viewport: { width: 1100, height: 720 } });
    await page.addInitScript(() => {
      window.AudioContext = class extends AudioContext {
        constructor(...options) {
          super(...options);
          window.fieldTestAudio = this;
        }
        createDynamicsCompressor() {
          const compressor = super.createDynamicsCompressor();
          this.meter = this.createAnalyser();
          compressor.connect(this.meter);
          return compressor;
        }
      };
    });
    const address = 'http://127.0.0.1:' + server.address().port;
    const errors = [];
    page.setDefaultTimeout(45000);
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (event) => {
      if (event.type() === 'error') errors.push(event.text());
    });
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.protocol !== 'blob:' && url.origin !== address) errors.push('non-local request');
    });
    const next = async (accept = () => true) => {
      const result = await page.waitForResponse(
        async (response) =>
          response.url() === address + '/bellward/play' && response.ok() && accept(await response.json())
      );
      return result.json();
    };
    const key = (k) => page.keyboard.press(k);
    await page.goto(address + '/bellward/');
    await page.locator('#hud').waitFor();
    assert.equal(await page.evaluate(() => !!window.fieldTestAudio), false);
    await key('v');
    await page.waitForFunction(
      () => {
        const audio = window.fieldTestAudio;
        if (audio?.state !== 'running') return false;
        const wave = new Float32Array(512);
        audio.meter.getFloatTimeDomainData(wave);
        return wave.some((sample) => Math.abs(sample) > 0.0005);
      },
      null,
      { timeout: 5000 }
    );
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'true');
    await page.locator('#sound').click();
    await page.waitForFunction(() => window.fieldTestAudio.state === 'closed');
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('#loot-jump').isVisible(), false);
    await key('b');
    await page.locator('#no-loot').waitFor();
    assert.equal(await page.locator('#drops li').count(), 0);
    await key('Escape');

    // Independently drive the same orbit math into a wall and past the zoom limits.
    const probe = await page.evaluate(async () => {
      const { FollowCamera } = await import('./js/camera.js');
      const camera = new FollowCamera();
      const relief = {
        height: () => 0,
        zone: { solids: [{ kind: 'house', x: 0, z: 2, width: 4, height: 5, depth: 1 }] }
      };
      camera.resize(1100, 720);
      const visible = camera.follow({ x: 0, y: 0, z: 0 }, relief, 0.033);
      const blocked = camera.lens.position.z;
      camera.turn(Math.PI * 2, 99);
      camera.dolly(99);
      const max = camera.zoom;
      camera.dolly(-99);
      const min = camera.zoom;
      camera.reset();
      camera.follow({ x: 12, y: 0, z: 0 }, relief, 0.033);
      return { blocked, visible, max, min, restored: camera.lens.position.z, yaw: camera.yaw };
    });
    assert.ok(probe.blocked < 1.5 && probe.blocked > 0);
    assert.equal(probe.visible, false);
    assert.ok(probe.restored > 4);
    assert.ok(probe.max <= 12 && probe.min > 2);
    assert.equal(probe.yaw, 0);

    const samples = await page.evaluate(async () => {
      const { RenderBudget } = await import('./js/detail.js');
      const q = new RenderBudget();
      const frame = (dt, n) => {
        for (let i = 0; i < n; i++) q.sample(dt);
        return q.scale;
      };
      q.configure(1920, 1080, 1, false, true);
      const pause = frame(0.14, 1);
      const slow = frame(0.033, 81);
      const floor = frame(0.033, 500);
      const recovery = frame(0.016, 1010);
      q.configure(1920, 1080, 1, false, false);
      const fixed = frame(0.05, 200);
      q.configure(1920, 1080, 1, true, true);
      return { pause, slow, floor, recovery, fixed, reduced: frame(0.016, 200) };
    });
    assert.equal(samples.pause, 1);
    assert.equal(samples.fixed, 1);
    assert.ok(samples.slow < samples.pause && samples.floor < samples.slow && samples.floor > samples.reduced);
    assert.ok(samples.recovery > samples.floor);

    const origin = (await next()).me;
    await key('i');
    for (const [label, look] of [
      ['Ember lynx', 'lookEmber'],
      ['Dusk lynx', 'lookDusk'],
      ['Copper buns', 'lookCopper']
    ]) {
      const changed = next(({ me }) => me.look === look);
      await page.locator('#wardrobe button').filter({ hasText: label }).click();
      await changed;
      await key('i');
      await page.locator('#portrait').filter({ hasText: label }).waitFor();
      // The tailor limits changes to once per second.
      if (look !== 'lookCopper') await page.waitForTimeout(1000);
    }
    await key('Escape');
    await page.mouse.move(370, 280);
    await page.mouse.down();
    await page.mouse.move(684, 282, { steps: 3 });
    await page.mouse.up();
    assert.notEqual(await page.evaluate(() => document.activeElement.id), 'world');
    await page.locator('#north').filter({ hasText: /^E$/ }).waitFor();
    await page.mouse.wheel(0, -140);
    await page.keyboard.down('w');
    const moving = (await next(({ me }) => me.x > origin.x + 0.5)).me;
    assert.ok(Math.abs(moving.z - origin.z) < 0.02);

    // Opening a dialog clears held movement, even if keyup occurs much later.
    await key('m');
    await page.locator('#map').waitFor();
    assert.match(await page.locator('#routes').innerText(), /Linnet Downs · Open road/);
    assert.match(await page.locator('#routes').innerText(), /Ossa ferry · Closed/);
    assert.ok(await page.locator('#kit').evaluate((node) => node.scrollHeight <= node.clientHeight + 1));
    const still = (await next()).me;
    await next();
    const paused = (await next()).me;
    assert.equal(still.x, paused.x);
    await page.keyboard.up('w');
    await key('Escape');
    await key('c');
    await page.locator('#north').filter({ hasText: /^N$/ }).waitFor();
    await key('k');
    await page.locator('#lightweight').check();
    assert.equal(await page.locator('#adaptive').isDisabled(), true);
    await page.locator('#still').check();
    await page.locator('#pages [data-panel="jobs"]').click();
    assert.equal(await page.locator('#callings button:enabled').count(), 0);
    await key('Escape');
    await page.locator('#tools-toggle').click();
    await page.locator('#tools-search').fill('wasd');
    await key('w');
    const stationary = (await next()).me;
    assert.equal(stationary.z, paused.z);
    // An active search field may consume Escape to clear the query.
    await page.locator('#tools-close').click();
    await page.locator('#navbar').waitFor({ state: 'hidden' });
    await key('h');
    assert.equal(await page.locator('#commands').isVisible(), false);
    await key('Escape');
    await page.locator('#commands').waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    const left = await page.locator('#commands').boundingBox();
    const right = await page.locator('#character').boundingBox();
    assert.ok(left.x + left.width < right.x);
    await page.locator('#pack').click();
    await page.locator('#items').waitFor();
    await page.locator('#pages [data-panel="map-page"]').click();
    for (const size of [
      { width: 390, height: 844 },
      { width: 810, height: 396 }
    ]) {
      await page.setViewportSize(size);
      assert.ok((await page.locator('#map').boundingBox()).width > 250);
      assert.ok(await page.locator('#kit').evaluate((node) => node.scrollWidth <= node.clientWidth + 1));
    }
    assert.deepEqual(errors, []);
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
