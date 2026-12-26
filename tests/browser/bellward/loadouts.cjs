// Exercise earned abilities and 24-hour limits without waiting a real day.
// Only this browser intercepts /play. Server routes never accept fixture data.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');
const { mkdtempSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { World } = require('../../../services/bellward/world');
const { award } = require('../../../services/bellward/inventory');
const { levels, zones, capacity, equipment } = require('../../../services/bellward/catalog');
const { launch } = require('./launch.cjs');
const app = require('./preview.cjs');

const captures = process.argv.includes('--capture') ? mkdtempSync(join(tmpdir(), 'bellward-training-')) : null;
if (captures) process.stdout.write('Screenshots in ' + captures + '\n');

async function run() {
  const server = app.listen(0, '127.0.0.1');
  let browser;
  try {
    await once(server, 'listening');
    browser = await launch();
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.setDefaultTimeout(8000);
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    const world = new World();
    let now = 10000;
    const day = 24 * 60 * 60 * 1000;
    world.play('courier', { action: '', x: 0, z: 0 }, now);
    const p = world.characters.get('courier');
    const place = (zone, site, dz = 1.5) => Object.assign(p, { zone, x: site.x, z: site.z + dz });
    place(
      'city',
      zones.city.sites.find((s) => s.name === 'Orrin')
    );
    p.xp.Bulwark = levels[2];
    Object.assign(p.bag, { Sabre: 1, Buckler: 1, Coat: 1, Boots: 1, Horn: 1, Bow: 1, Pick: 1 });
    await page.route('**/bellward/play', async (route) => {
      const response = world.play('courier', route.request().postDataJSON(), (now += 125));
      await route.fulfill({ status: response.status, json: response.state || {} });
    });
    const shoot = async (name) => {
      if (captures) {
        await wait(420);
        await page.screenshot({ path: join(captures, name + '.png') });
      }
    };
    const tab = (id) => page.locator('#pages [data-panel="' + id + '"]').click();
    const option = (id) => page.locator('[data-choice="' + id + '"]:visible');
    const choose = (id) => option(id).click();
    const press = (key) => page.keyboard.press(key);
    await page.goto('http://127.0.0.1:' + server.address().port + '/bellward/');
    await page.locator('#hud').waitFor();
    await press('i');
    assert.ok(await option('equip-Bow').isDisabled());
    for (const [slot, piece] of Object.entries({
      weapon: 'Sabre',
      offhand: 'Buckler',
      body: 'Coat',
      feet: 'Boots',
      charm: 'Horn'
    })) {
      await choose('slot-' + slot);
      if (slot === 'offhand') assert.ok(await option('equip-Pick').isDisabled());
      await choose('equip-' + piece);
      await option('slot-' + slot)
        .filter({ hasText: equipment[piece].name })
        .waitFor();
      assert.equal(p.training.Bulwark.outfit[slot], piece);
    }
    await choose('slot-weapon');
    await shoot('outfit');
    await tab('stats-page');
    await shoot('breakdown');
    await tab('skills-page');
    assert.ok(await option('art-bellRush').isDisabled());
    assert.ok(await option('art-citadel').isDisabled());
    assert.equal(await page.locator('#mastery .unlearned').count(), 2);
    for (let round = 0; round < 2; round++) {
      await choose('branch-1');
      await option('art-bellRush').filter({ hasText: 'Learned' }).waitFor();
      assert.ok(await option('art-shelter').isDisabled());
      if (round) await shoot('vanguard');
      await choose('art-bellRush');
      await choose('key-8');
      await choose('bind-bellRush');
      await option('key-8').filter({ hasText: 'Bell Rush' }).waitFor();
      if (round) break;
      await tab('skills-page');
      await choose('branch-0');
      await option('art-bellRush').filter({ hasText: 'Locked' }).waitFor();
      assert.equal(p.training.Bulwark.sets[0][8], '');
    }
    await shoot('assignment');
    await press('Escape');
    await page.locator('#slots [data-key="9"][data-binding="bellRush"]').waitFor();
    const enemy = world.foes.downs[0];
    enemy.wait = now + 8000; // Keep this cast in range while taking a screenshot.
    place('downs', enemy, 2.6);
    await page.locator('#foe').waitFor();
    await press('r');
    await page.mouse.wheel(0, -650);
    if (captures) await page.locator('#message').waitFor({ state: 'hidden' });
    await shoot('lock-on');
    await press('g');
    assert.match(
      await page.locator('#message').innerText(),
      /Your share now · 25 EXP. Highest nearby job · Lv\. 3/
    );
    await press('9');
    await page.locator('#slots [data-key="9"].recharging').waitFor();
    assert.ok(enemy.hp === 0 || enemy.root > now);
    await page.locator('#foe').waitFor({ state: 'hidden' });
    await shoot('armed');
    process.stdout.write(
      'Five slots, category restrictions, branch changes, binding and firing a learned action verified.\n'
    );

    place(
      'city',
      zones.city.sites.find((s) => s.kind === 'inn'),
      -1
    );
    p.bag.reed = capacity.pack - Object.values(p.bag).reduce((n, item) => n + item, 0);
    p.storage.hide = capacity.room;
    const first = now;
    assert.equal(award(p, 'silk', first), 'extra');
    assert.equal(award(p, 'silk', first + 5000), 'extra');
    assert.equal(award(p, 'ore', first + 60000), 'extra');
    now += 60000;
    await page.locator('#overflow-warning').waitFor();
    await page.locator('#interact').filter({ hasText: 'Your room' }).waitFor();
    await press('e');
    await page.locator('#place').filter({ hasText: 'Your room' }).waitFor();
    await shoot('warning');
    await page.locator('#overflow-warning').click();
    await page.locator('#extra-space').waitFor();
    const pack = 'recoverPack-1-silk';
    assert.ok(await option(pack).isDisabled());
    assert.ok(await option('recoverRoom-1-ore').isDisabled());
    await page
      .locator('#expire-silk')
      .filter({ hasText: /23:58:/ })
      .waitFor();
    await shoot('extra');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('#kit').evaluate((el) => {
      el.scrollTop = 0;
    });
    await shoot('extra-narrow');
    assert.ok(await page.locator('#kit').evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    const discard = async () => {
      const before = p.bag.reed;
      await choose('discard-reed');
      assert.equal(p.bag.reed, before);
      await option('discard-reed').filter({ hasText: 'Discard 1 reed?' }).click();
      await page.locator('#bag-header').filter({ hasText: '19 / 20' }).waitFor();
      assert.equal(p.bag.reed, before - 1);
    };
    await discard();
    now = first + day - 5000;
    await page
      .locator('#expire-silk')
      .filter({ hasText: /00:00:0/ })
      .waitFor();
    await choose(pack);
    await page.locator('#extra-list').filter({ hasText: '1 × silk' }).waitFor();
    assert.equal(p.bag.silk, 1);
    now = first + day + 5000;
    await page.locator('#expire-silk').waitFor({ state: 'hidden' });
    await page.locator('#expired-items').filter({ hasText: /· 1$/ }).waitFor();
    assert.equal(p.expired, 1);
    await discard();
    await choose('withdraw-1-hide');
    await page.locator('#room-header').filter({ hasText: '239 / 240' }).waitFor();
    await choose('recoverRoom-1-ore');
    await page.locator('#extra-space').waitFor({ state: 'hidden' });
    assert.ok(await page.locator('#overflow-warning').isHidden());
    assert.equal(p.storage.ore, 1);
    now += day;
    await wait(300);
    assert.equal(p.expired, 1);
    assert.equal(p.bag.silk, 1);
    assert.equal(p.storage.ore, 1);
    await discard();
    await choose('withdraw-1-hide');
    await page.locator('#room-header').filter({ hasText: '239 / 240' }).waitFor();
    await choose('store-1-Bow');
    await page.locator('#room-header').filter({ hasText: '240 / 240' }).waitFor();
    await page.locator('#exit-room').click();
    await page.locator('#place').filter({ hasText: 'Larkspire' }).waitFor();
    await press('i');
    await tab('craft');
    assert.match(await option('Bow').innerText(), /In room · Tempered bow/);
    assert.ok(await option('Bow').isDisabled());
    assert.deepEqual(errors, []);
    process.stdout.write(
      'Owner warning, confirmation, oldest first recovery, two destinations and per-item expiry verified.\n'
    );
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
