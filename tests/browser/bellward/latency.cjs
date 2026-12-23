// Compare the actual browser command stream under repeatable transport delay.
// The seven other sessions use loopback at normal speed. No game clock overrides.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');
const { launch } = require('./launch.cjs');
const app = require('./preview.cjs');
const { visitor } = require('./principal.cjs');

async function check() {
  const server = app.listen(0, '127.0.0.1');
  const peers = [],
    errors = [];
  let browser,
    stop = false;
  try {
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port + '/bellward/';
    browser = await launch();
    const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
    page.on('pageerror', (error) => errors.push(error.message));
    let samples = [],
      rejected = 0;
    page.on('response', async (response) => {
      if (!response.url().endsWith('/play') || stop) return;
      if (response.status() === 429) {
        rejected++;
        return;
      }
      if (!response.ok()) {
        errors.push('play status ' + response.status());
        return;
      }
      const packet = response.request().postDataJSON();
      if (!packet.z) return;
      const at = performance.now();
      try {
        const { me, party } = await response.json();
        samples.push({ at, z: me.z, zone: me.zone, count: party.length });
      } catch (error) {
        if (!stop) errors.push(error.message);
      }
    });
    await page.goto(url);
    await page.locator('#hud').waitFor();
    const session = await page.context().newCDPSession(page);
    await session.send('Network.enable');
    async function player() {
      const update = await visitor(url);
      while (!stop) {
        await update();
        await wait(135);
      }
    }
    for (let i = 0; i < 7; i++) peers.push(player().catch((error) => errors.push(error.message)));
    await page.locator('#party').filter({ hasText: '8/8' }).waitFor({ timeout: 12000 });
    // Stay on the clear north/south lane in town. Skip each initial packet
    // when computing speed as its time credit includes the preceding idle.
    for (const [latency, key] of [
      [0, 'w'],
      [90, 's'],
      [180, 'w'],
      [280, 's']
    ]) {
      await session.send('Network.emulateNetworkConditions', {
        offline: false,
        latency,
        downloadThroughput: -1,
        uploadThroughput: -1
      });
      await wait(810);
      samples = [];
      rejected = 0;
      await page.keyboard.down(key);
      await wait(3600);
      await page.keyboard.up(key);
      await wait(780);
      assert.deepEqual(errors, []);
      assert.ok(samples.length >= 5, 'Too few live snapshots');
      assert.ok(samples.every((s) => s.zone === 'city' && s.count === 8));
      const gaps = samples
        .slice(1)
        .map((s, i) => s.at - samples[i].at)
        .sort((a, b) => a - b);
      const percentile = (p) => Math.round(gaps[Math.floor(p * gaps.length)]);
      const elapsed = samples.at(-1).at - samples[0].at;
      const speed = (Math.abs(samples.at(-1).z - samples[0].z) * 1000) / elapsed;
      assert.ok(speed > 0, 'Expected movement');
      process.stdout.write(
        latency +
          'ms added · ' +
          samples.length +
          ' replies · median ' +
          percentile(0.5) +
          'ms · p95 ' +
          percentile(0.95) +
          'ms · ' +
          speed.toFixed(2) +
          ' m/s · ' +
          rejected +
          ' paced\n'
      );
    }
  } finally {
    stop = true;
    await Promise.all(peers);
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
