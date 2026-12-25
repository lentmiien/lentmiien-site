const assert = require('node:assert/strict');
const { setTimeout: wait } = require('node:timers/promises');
const { once } = require('node:events');
const { launch } = require('./launch.cjs');
const app = require('./preview.cjs');
const { visitor } = require('./principal.cjs');

async function runTo(page, button, until) {
  await page.keyboard.down(button);
  try {
    await page.waitForResponse(
      async (response) => response.url().endsWith('/play') && response.ok() && until((await response.json()).me),
      { timeout: 9500 }
    );
  } finally {
    await page.keyboard.up(button);
  }
}

async function check() {
  const server = app.listen(0, '127.0.0.1');
  let browser;
  try {
    await once(server, 'listening');
    browser = await launch();
    const errors = [];
    const late = process.argv.includes('--late');
    let delayed;
    const url = 'http://127.0.0.1:' + server.address().port + '/bellward/';
    const pages = await Promise.all(
      [1, 2].map(async () => {
        const page = await browser.newPage({ viewport: { width: 1120, height: 720 } });
        page.on('pageerror', (error) => errors.push(error.message));
        page.on('console', (event) => {
          if (event.type() !== 'error') return;
          if (page === delayed && event.location().url === url + 'play' && /status of 404/.test(event.text()))
            return;
          errors.push(event.text());
        });
        if (process.argv.includes('--trace')) {
          let last = '';
          page.on('response', async (r) => {
            if (!r.url().endsWith('/play')) return;
            if (!r.ok()) {
              process.stdout.write(
                new Date().toISOString().slice(11, 23) +
                  ' status ' +
                  r.status() +
                  ' ' +
                  (r.request().postDataJSON().action || 'poll') +
                  '\n'
              );
              return;
            }
            const s = await r.json().catch(() => null);
            if (!s) return;
            const label = [
              s.me.message,
              s.me.stage,
              s.me.hares,
              s.loot.open.length,
              s.loot.results.length,
              s.party.length
            ].join(' ');
            if (last === label) return;
            last = label;
            process.stdout.write(
              [
                new Date().toISOString().slice(11, 19),
                s.me.id,
                label,
                s.party
                  .map(
                    (p) =>
                      p.id +
                      '/' +
                      p.zone +
                      (p.zone === s.me.zone ? ' ' + p.x.toFixed(1) + ',' + p.z.toFixed(1) : '')
                  )
                  .join(' ')
              ].join(' ') + '\n'
            );
          });
        }
        page.setDefaultTimeout(25000);
        await page.goto(url);
        await page.locator('#party').filter({ hasText: '2/8' }).waitFor();
        return page;
      })
    );
    await Promise.all(
      pages.map(async (page) => {
        await page.keyboard.press('e');
        await page.locator('#quest').filter({ hasText: 'hares' }).waitFor();
        await page.keyboard.down('w');
        await page.locator('#place').filter({ hasText: 'Downs' }).waitFor();
        await page.keyboard.up('w');
      })
    );
    const [fighter, gatherer] = pages;
    await fighter.keyboard.press('g');
    await fighter.locator('#message').filter({ hasText: 'Fights only if attacked' }).waitFor();
    const report = await fighter.locator('#message').innerText();
    assert.match(report, /In EXP and loot range now \(12 m\) · (you, #2|#1, you)\./);
    // Browser creation order can reverse the two starting lanes. Aim at the
    // first nest, so the fighter cannot miss it and keep running to a far hare.
    await runTo(fighter, 'd', (p) => p.x >= 0.85);
    await runTo(fighter, 'w', (p) => p.z <= 60.7);
    await fighter.locator('#attack').filter({ hasText: 'Strike' }).waitFor({ timeout: 4000 });
    assert.match(report, /Your share now · 60 EXP/);
    await fighter.keyboard.press('1');
    // Each client sees the other courier's bars, including MP spent mid-fight.
    await gatherer.locator('.companion-mp').filter({ hasText: 'MP 24' }).waitFor({ timeout: 4000 });
    assert.equal(await fighter.locator('.companion-mp').innerText(), 'MP 30');
    for (const page of pages) {
      await page.locator('#quest').filter({ hasText: '1/2' }).waitFor({ timeout: 8000 });
      await page.locator('#lot-count').filter({ hasText: 'Loot ×1' }).waitFor({ timeout: 4000 });
      assert.match(await page.locator('#message').innerText(), /60 EXP · hide in loot box/);
    }
    await fighter.keyboard.press('b');
    await gatherer.locator('#loot-jump').click();
    // A slow or outstanding request must not invite an accidental second choice.
    // Read synchronously, before the server can possibly acknowledge this click.
    const [passRequest, pending] = await Promise.all([
      fighter.waitForRequest((r) => r.url() === url + 'play' && r.postDataJSON().action === 'pass', {
        timeout: 4500
      }),
      fighter.locator('#drops .pass').evaluate((button) => {
        button.click();
        // Exercise the hidden-tab branch between click and send. Real browser
        // suspension can still prevent a background tab from running at all.
        Object.defineProperty(document, 'hidden', { value: true, configurable: true });
        const row = button.closest('li');
        return {
          disabled: row.querySelectorAll('button:disabled').length,
          label: row.querySelector('.choices').textContent
        };
      })
    ]);
    await fighter.evaluate(() => {
      delete document.hidden;
    });
    const passBody = passRequest.postDataJSON();
    assert.equal(passBody.x, 0);
    assert.equal(passBody.z, 0);
    assert.equal(pending.disabled, 2);
    assert.match(pending.label, /Sending pass/);
    await gatherer.locator('#drops .roll').click();
    for (const page of pages) {
      await page
        .locator('#drops .choices')
        .filter({ hasText: /passed/ })
        .waitFor();
      await page
        .locator('#drops .choices')
        .filter({ hasText: /rolled \d+/ })
        .waitFor();
      assert.equal(await page.locator('#drops button:enabled').count(), 0);
    }

    const snapshot = await fighter.waitForResponse((r) => r.url() === url + 'play' && r.ok());
    const outstanding = (await snapshot.json()).loot.open[0];
    const outsider = await visitor(url);
    assert.deepEqual((await outsider()).loot.open, []);
    await wait(155);
    await outsider({ action: 'roll', drop: outstanding.id }, 404);
    if (process.argv.includes('--settle') || late) {
      // A second kill creates another clock and both friends can make the opposite choice.
      await Promise.all(
        pages.map(async (page) => {
          await page.keyboard.press('Escape');
          await runTo(page, 'w', (p) => p.z <= 44.5);
          await runTo(page, 'd', (p) => p.x >= (page === fighter ? 10.5 : 3));
        })
      );
      await fighter.locator('#attack').filter({ hasText: 'Strike' }).waitFor({ timeout: 5000 });
      await fighter.keyboard.press('f');
      for (const page of pages) {
        await page.locator('#lot-count').filter({ hasText: 'Loot ×2' }).waitFor({ timeout: 12000 });
        await page.keyboard.press('b');
        const times = await page.locator('#drops .countdown').allTextContents();
        assert.equal(times.length, 2);
        assert.deepEqual(await page.locator('#drops .lot').allTextContents(), ['Lot 1', 'Lot 2']);
        const meters = await page.locator('#drops .time-left').evaluateAll((rows) => rows.map((r) => r.value));
        assert.ok(meters[0] > 0 && meters[0] < meters[1] && meters[1] <= 60);
        assert.ok(parseInt(times[1], 10) > parseInt(times[0], 10));
        const other = page === fighter ? 'roll' : 'pass';
        assert.equal(await page.locator('#drops li').first().locator('button:enabled').count(), 0);
        if (late && page === gatherer) continue;
        await page
          .locator('#drops li')
          .last()
          .locator('.' + other)
          .click();
      }
      await fighter
        .locator('#drops .choices')
        .last()
        .filter({ hasText: late ? /waiting/ : /passed/ })
        .waitFor();
      // Go back to town. Leave Gear open while the first clock expires.
      await gatherer.keyboard.press('Escape');
      await runTo(gatherer, 's', (p) => p.zone === 'city');
      await fighter.locator('#companions').waitFor({ state: 'hidden' });
      await gatherer.locator('#companions').waitFor({ state: 'hidden' });
      await gatherer.keyboard.press('i');
      await gatherer.locator('#items').filter({ hasText: '1 × hide' }).waitFor({ timeout: 65000 });
      await gatherer.locator('#loot-tab').click();
      await gatherer.locator('#results').filter({ hasText: 'You won with' }).waitFor();
      assert.equal(await fighter.locator('#drops li').count(), 1);
      assert.equal(await fighter.locator('#drops .lot').textContent(), 'Lot 2');
      if (late) {
        // Hold only the final pass in transit until the real deadline expires.
        // A late client cannot change the roll, freeze the box or gain a copy.
        await gatherer.route(url + 'play', async (route) => {
          if (route.request().postDataJSON().action === 'pass') {
            delayed = gatherer;
            await wait(1360);
          }
          await route.continue();
        });
        await gatherer
          .locator('#drops .countdown')
          .filter({ hasText: /^1s left$/ })
          .waitFor();
        const rejected = gatherer.waitForResponse(
          (r) => r.url() === url + 'play' && r.request().postDataJSON().action === 'pass'
        );
        await gatherer.locator('#drops .pass').click();
        await gatherer.locator('#drops .choices').filter({ hasText: 'Sending pass' }).waitFor({ timeout: 1000 });
        assert.equal((await rejected).status(), 404);
        await gatherer
          .locator('#history')
          .filter({ hasText: 'no longer in the loot box' })
          .waitFor({ state: 'attached' });
      }
      for (const page of pages) {
        await page.locator('#no-loot').waitFor({ timeout: 23000 });
        assert.equal(await page.locator('#loot-jump').isVisible(), false);
        assert.equal(await page.locator('#results li').count(), 2);
        const results = await page.locator('#results li').allTextContents();
        assert.match(results[0], /^Lot 2/);
        assert.match(results[1], /^Lot 1/);
        await page.locator('#pages [data-panel="kit-page"]').click();
        assert.match(await page.locator('#items').innerText(), /1 × hide/);
      }
      assert.deepEqual((await outsider()).loot, { open: [], results: [] });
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
