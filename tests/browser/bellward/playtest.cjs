// Two independently authenticated browser contexts. No field state overrides.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');
const { mkdtempSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { launch } = require('./launch.cjs');
const app = require('./preview.cjs');

const captures = process.argv.includes('--capture') ? mkdtempSync(join(tmpdir(), 'bellward-kit-')) : null;
if (captures) process.stdout.write('Screenshots in ' + captures + '\n');

async function shoot(page, name) {
  if (!captures) return;
  await wait(380);
  await page.screenshot({ path: join(captures, name + '.png') });
}

async function until(page, test) {
  const response = await page.waitForResponse(
    async (r) => r.url().endsWith('/play') && r.ok() && test(await r.json())
  );
  return response.json();
}

async function walk(page, key, check) {
  await page.keyboard.down(key);
  try {
    return await until(page, ({ me }) => check(me));
  } finally {
    await page.keyboard.up(key);
  }
}

const press = (page, key) => page.keyboard.press(key);
const tab = (page, id) => page.locator('#pages [data-panel="' + id + '"]').click();
const choose = (page, id) => page.locator('[data-choice="' + id + '"]:visible').click();

async function run() {
  const server = app.listen(0, '127.0.0.1');
  let browser;
  try {
    await once(server, 'listening');
    browser = await launch();
    const errors = [];
    const url = 'http://127.0.0.1:' + server.address().port;
    const [a, b] = await Promise.all(
      [0, 1].map(async (i) => {
        const page = await browser.newPage({ viewport: { width: i ? 1040 : 1440, height: i ? 720 : 900 } });
        page.setDefaultTimeout(16000);
        page.on('pageerror', (error) => errors.push(error.message));
        // The games template normally includes site-wide third-party assets.
        await page.route('https://**', (route) => route.abort());
        await page.goto(url + '/games');
        const link = page.getByRole('link', { name: /Play Bellward/ });
        assert.match(await link.innerText(), /Playtest/i);
        await link.click();
        page.on('console', (m) => {
          if (m.type() === 'error') errors.push(m.text());
        });
        await page.locator('#hud').waitFor();
        await page.locator('#party').filter({ hasText: '2/8' }).waitFor();
        return page;
      })
    );
    const first = await until(a, (s) => s.party.length === 2);
    const other = first.party.find((member) => member.id !== first.me.id);
    assert.equal(first.looks.length, 2);
    assert.equal(await a.locator('.marker.friend:visible').count(), 1);
    await shoot(a, 'company');
    await a.locator('#fullscreen').click();
    await a.waitForFunction(() => document.fullscreenElement && document.body.classList.contains('immersive'));
    assert.ok(await a.locator('.account-topbar').isHidden());
    await press(a, 'z');
    await a.waitForFunction(() => !document.fullscreenElement && !document.body.classList.contains('immersive'));
    await b.evaluate(() => {
      Object.defineProperty(document, 'fullscreenEnabled', { value: false });
    });
    await press(b, 'z');
    assert.ok(await b.locator('.account-topbar').isHidden());
    await press(b, 'Escape');
    assert.ok(await b.locator('.account-topbar').isVisible());
    await press(a, 'i');
    await choose(a, 'equip-Knife');
    await until(b, (s) => s.looks.find((look) => look.id === first.me.id)?.weapon === 'Dirk');
    await choose(a, 'slot-body');
    await choose(a, 'equip-Linen');
    await until(a, (s) => s.me.maxHp === 88);
    await tab(a, 'stats-page');
    assert.match(await a.locator('#stat-lines').innerText(), /\+10/);
    await shoot(a, 'stats');
    await tab(a, 'skills-page');
    assert.ok(await a.locator('[data-choice="art-shelter"]').isDisabled());
    await shoot(a, 'skills');
    await tab(a, 'actions-page');
    await choose(a, 'set-1');
    await until(a, (s) => s.me.kit.index === 1);
    await choose(a, 'key-9');
    await choose(a, 'bind-stats');
    await until(a, (s) => s.me.kit.sets[1][9] === 'stats');
    await shoot(a, 'keys');
    await press(a, 'Escape');
    await press(a, '0');
    await a.locator('#stats-page').waitFor();
    await press(a, 'Escape');
    await press(a, '[');
    await until(a, (s) => s.me.kit.index === 0);
    await press(a, ']');
    await until(a, (s) => s.me.kit.index === 1);
    assert.equal((await until(b, () => true)).me.kit.index, 0);
    process.stdout.write('Two players joined from Games. Full screen, gear, stats and bindings verified.\n');

    await Promise.all(
      [a, b].map(async (page) => {
        await walk(page, 'd', (me) => me.x >= 1.75);
        await walk(page, 's', (me) => me.z >= 14.96);
        await page.locator('#interact').filter({ hasText: 'Your room' }).waitFor();
      })
    );
    await a.mouse.move(650, 412);
    await a.mouse.down();
    await a.mouse.move(1275, 412, { steps: 6 });
    await a.mouse.up();
    await shoot(a, 'entrance');
    await Promise.all(
      [a, b].map(async (page) => {
        await press(page, 'e');
        await page.locator('#place').filter({ hasText: 'Your room' }).waitFor();
      })
    );
    const inside = await until(a, (s) => s.party.every((member) => member.zone === 'room'));
    assert.equal(inside.party.find((m) => m.id === other.id).x, undefined);
    assert.deepEqual(
      inside.looks.map((m) => m.id),
      [first.me.id]
    );
    assert.equal(await a.locator('.marker.friend:visible').count(), 0);
    await shoot(a, 'room');
    await press(a, 'v');
    await walk(a, 'w', (me) => me.z < -1.67);
    await shoot(a, 'chest');
    await press(a, 'e');
    await a.locator('#storage-page').waitFor();
    await choose(a, 'store-1-Tonic');
    await until(a, (s) => s.me.storage.Tonic === 1 && !s.me.bag.Tonic);
    await tab(a, 'craft');
    assert.match(await a.locator('#recipes [data-choice="Tonic"]').innerText(), /Craft Tonic/);
    await tab(a, 'storage-page');
    await shoot(a, 'storage');
    await press(b, 'i');
    await tab(b, 'storage-page');
    assert.match(await b.locator('#room-list').innerText(), /Empty/);
    assert.doesNotMatch(await b.locator('#pack-list').innerText(), /Wayfarer/);
    await b.locator('#exit-room').click();
    await b.locator('#place').filter({ hasText: 'Larkspire' }).waitFor();
    await a.reload();
    await a.locator('#hud').waitFor();
    const resumed = await until(a, (s) => s.me.zone === 'room');
    assert.equal(resumed.me.storage.Tonic, 1);
    assert.equal(resumed.me.kit.sets[1][9], 'stats');
    assert.equal(resumed.me.kit.outfit.weapon, 'Knife');
    await press(a, 'e');
    await choose(a, 'withdraw-1-Tonic');
    await until(a, (s) => s.me.bag.Tonic === 1 && !s.me.storage.Tonic);
    await press(a, 'Escape');
    await a.locator('#leave-room').click();
    const back = await until(a, (s) => s.me.zone === 'city');
    assert.equal(back.looks.length, 2);
    assert.equal(back.me.x, 3.4);
    assert.ok(back.me.z > 16);
    process.stdout.write('Rooms and storage isolated, same-session reload and return to company verified.\n');
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise((resolve) => {
      server.close(resolve);
    });
  }
}
run().catch((error) => {
  process.stderr.write(error.stack + '\n');
  process.exitCode = 1;
});
