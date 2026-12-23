// Isolate a long list from combat and network timing. Cooperation exercises
// the same template and module with the real command queue and deadlines.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { chromium } = require('playwright');
const app = require('./preview.cjs');

async function prepare() {
  const { lootBox } = await import('./js/loot.js');
  const el = (id) => document.getElementById(id);
  el('loading').hidden = true;
  el('hud').hidden = false;
  el('kit-page').hidden = true;
  el('loot-page').hidden = false;
  const sent = [];
  const open = Array.from({ length: 10 }, (_, i) => ({
    id: 'fixture-' + (i + 1),
    lot: 101 + i,
    item: 'hide',
    source: 'Tuft hare',
    seconds: 5 * (i + 1),
    choices: Array.from({ length: 8 }, (_, j) => ({ id: j + 1, roll: j === 4 ? null : 100 }))
  }));
  const state = { me: { id: 5 }, loot: { open, results: [] } };
  const box = lootBox(
    (action, { drop: id }) => {
      sent.push([action, id]);
      open.find((drop) => drop.id === id).choices[4].roll = action === 'roll' ? 100 : 0;
      box.update(state);
    },
    () => {},
    () => false
  );
  window.listTest = {
    sent,
    removeOldest(n) {
      open.splice(0, n);
      box.update(state);
    },
    reopen() {
      el('kit').close();
      el('kit').showModal();
      box.review();
    }
  };
  box.update(state);
  window.listTest.reopen();
}

async function check() {
  const server = app.listen(0, '127.0.0.1');
  let browser;
  try {
    await once(server, 'listening');
    browser = await chromium.launch();
    const page = await browser.newPage({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/bellward/js/play.js', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: '' })
    );
    await page.goto('http://127.0.0.1:' + server.address().port + '/bellward/');
    await page.evaluate(prepare);
    const focused = () =>
      page.evaluate(() => document.activeElement.closest('li')?.querySelector('.lot')?.textContent);
    const fits = () =>
      page
        .locator('#kit')
        .evaluate((node) => node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight > node.clientHeight);
    const key = (code) => page.keyboard.press(code);
    const decided = () => page.evaluate(() => window.listTest.sent);
    assert.ok(await fits());
    assert.equal(await focused(), 'Lot 101');
    await key('Tab');
    await key('Tab');
    await key('Enter');
    assert.deepEqual(await decided(), [['pass', 'fixture-1']]);
    assert.equal(await focused(), 'Lot 101');
    await key('Tab');
    assert.equal(await focused(), 'Lot 102');
    await page.evaluate(() => window.listTest.reopen());
    assert.equal(await focused(), 'Lot 102');
    assert.equal(await page.locator('#drops li:focus').count(), 1);

    const eighth = page.locator('#drops li').filter({ hasText: 'Lot 108' });
    await eighth.locator('.roll').tap();
    const top = (await eighth.boundingBox()).y;
    await page.evaluate(() => window.listTest.removeOldest(4));
    assert.ok(Math.abs((await eighth.boundingBox()).y - top) < 4);
    assert.equal(await eighth.locator('button:disabled').count(), 2);
    assert.deepEqual(await decided(), [
      ['pass', 'fixture-1'],
      ['roll', 'fixture-8']
    ]);

    await page.setViewportSize({ width: 844, height: 390 });
    await page.locator('#drops .pass').last().tap();
    assert.ok(await fits());
    const close = await page.locator('#close').boundingBox();
    assert.ok(close.y >= 0 && close.y + close.height < 390);
    assert.deepEqual((await decided()).at(-1), ['pass', 'fixture-10']);

    // If the user was on the expiring button a held Enter must not roll
    // for the row that takes its place.
    await page.locator('#drops .roll').first().focus();
    await page.evaluate(() => window.listTest.removeOldest(1));
    assert.equal(await focused(), 'Lot 106');
    await key('Enter');
    assert.equal((await decided()).length, 3);
    await page.evaluate(() => window.listTest.removeOldest(5));
    assert.ok(await page.locator('#close:focus').count());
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
