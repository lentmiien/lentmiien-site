// Use the real session, router and wallet. Faults are local to this browser.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');
const { mkdtempSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { launch } = require('./launch.cjs');
const app = require('./preview.cjs');

async function run() {
  const server = app.listen(0, '127.0.0.1');
  let browser;
  try {
    await once(server, 'listening');
    browser = await launch();
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.setDefaultTimeout(15000);
    const captures = process.argv.includes('--capture') ? mkdtempSync(join(tmpdir(), 'bellward-market-')) : null;
    if (captures) process.stdout.write('Screenshots in ' + captures + '\n');
    let joins = 0,
      orders = 0,
      pending = [],
      packets = [],
      failures = 0;
    await page.route('**/bellward/catalog', (route) => {
      if (++joins === 1) return route.abort('connectionfailed');
      return route.continue();
    });
    await page.route('**/bellward/play', async (route) => {
      const body = route.request().postDataJSON();
      packets.push(body);
      if (body.action === 'buy') {
        // Lose the reply after the server has debited the purse.
        const receipt = await route.fetch();
        if (receipt.status() === 429) return route.fulfill({ response: receipt });
        assert.equal((await receipt.json()).me.marks, 6);
        orders++;
        pending = [502, 'partial'];
        return route.abort('connectionreset');
      }
      const fault = pending.shift();
      if (fault === 'partial') return route.fulfill({ contentType: 'application/json', body: '{"me":' });
      if (fault === 'timeout') return; // The game's abort controller cancels this poll.
      if (fault) {
        failures++;
        return route.fulfill({ status: fault, body: '' });
      }
      return route.continue();
    });
    const press = (key) => page.keyboard.press(key);
    const choose = (key) => page.locator('[data-choice="' + key + '"]:visible').click();
    const until = async (predicate) => {
      const response = await page.waitForResponse(
        async (r) => r.url().endsWith('/play') && r.ok() && predicate((await r.json()).me)
      );
      return (await response.json()).me;
    };
    const walk = async (key, predicate) => {
      await page.keyboard.down(key);
      try {
        await until(predicate);
      } finally {
        await page.keyboard.up(key);
      }
    };
    await page.goto('http://127.0.0.1:' + server.address().port + '/bellward/');
    await page.locator('#hud').waitFor();
    await press('e');
    await until((p) => p.marks === 12);
    await walk('a', (p) => p.x <= -1.4);
    await walk('w', (p) => p.trade?.merchant === 'Nim');
    await press('e');
    await page.locator('#market-counter').waitFor();
    await choose('buy-reed');
    await choose('more');
    if (captures) await page.screenshot({ path: join(captures, 'buy.png') });
    await choose('confirm-trade');
    await page.locator('#kit-connection').waitFor();
    await page.locator('#kit-connection').filter({ hasText: 'Incomplete response' }).waitFor();
    await page.locator('#purse').filter({ hasText: '6 marks' }).waitFor();
    assert.equal(orders, 1);
    assert.ok(
      packets.slice(packets.findLastIndex((a) => a.action === 'buy') + 1).every((a) => !a.x && !a.z && !a.action)
    );
    assert.equal((await until((p) => p.marks === 6)).bag.reed, 2);
    await page.locator('#pages [data-panel="craft"]').click();
    await page.locator('#recipe-search').fill('reed');
    await page.locator('#recipe-ready').check();
    assert.equal(await page.locator('#recipes button').count(), 1);
    await page.locator('#recipe-slot').selectOption('weapon');
    assert.equal(await page.locator('#recipes button').count(), 0);
    await page.locator('#purse').click();
    await page.locator('#sell-mode').click();
    await choose('sell-reed');
    await page.setViewportSize({ width: 375, height: 760 });
    assert.ok(await page.locator('#kit').evaluate((el) => el.scrollWidth <= el.clientWidth));
    if (captures) await page.screenshot({ path: join(captures, 'sell.png') });
    await choose('confirm-trade');
    await until((p) => p.marks === 7 && p.bag.reed === 1);
    await press('Escape');
    await page.keyboard.down('s');
    await until((p) => p.z > 1);
    pending = ['timeout'];
    await page.locator('#connection').filter({ hasText: 'Timed out' }).waitFor();
    packets = [];
    await press('e');
    await page.locator('#connection').waitFor({ state: 'hidden' });
    await page.keyboard.up('s');
    await until(() => true);
    assert.ok(packets.length && packets.every((a) => !a.x && !a.z && !a.action));
    await press('k');
    assert.match(await page.locator('#connection-info').innerText(), /Recovered 3.*Timed out/);
    await page.locator('[data-jump="view-settings"]').click();
    assert.ok(await page.locator('#view-settings').evaluate((el) => document.activeElement === el));
    assert.equal(joins, 2);
    pending = [403];
    await page.locator('#load-status').filter({ hasText: '403' }).waitFor();
    const n = packets.length;
    await wait(700);
    assert.equal(n, packets.length);
    assert.equal(failures, 2);
    assert.deepEqual(errors, []);
    process.stdout.write(
      'Recovered catalog, lost purchase reply, 502, truncated body and timeout. One debit, neutral resume, mobile sale and access stop verified.\n'
    );
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}
run().catch((error) => {
  process.stderr.write(error.stack + '\n');
  process.exitCode = 1;
});
