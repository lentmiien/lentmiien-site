// Isolated character. Intercept only this page to place the courier at each
// stop and start the hunt low on MP. Use real actions for every quest, item,
// level increase, appraisal and fight.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtempSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { setTimeout: wait } = require('node:timers/promises');
const { World } = require('../../../services/bellward/world');
const { edit } = require('../../../services/bellward/playtest');
const { launch } = require('./launch.cjs');
const app = require('./preview.cjs');

const captures = process.argv.includes('--capture') ? mkdtempSync(join(tmpdir(), 'bellward-errands-')) : null;
if (captures) process.stdout.write('Screenshots in ' + captures + '\n');

async function run() {
  const server = app.listen(0, '127.0.0.1');
  let browser;
  try {
    await once(server, 'listening');
    browser = await launch();
    const page = await browser.newPage({ viewport: { width: 1360, height: 860 } });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    const world = new World({ roll: () => 25 });
    let now = 10000;
    world.play('reader', { action: '', x: 0, z: 0 }, now);
    const p = world.characters.get('reader');
    await page.route('**/bellward/play', async (route) => {
      const result = world.play('reader', route.request().postDataJSON(), (now += 125));
      assert.equal(result.status, 200);
      await route.fulfill({ json: result.state });
    });
    const shoot = async (name) => {
      if (captures) await page.screenshot({ path: join(captures, name + '.png') });
    };
    const press = (key) => page.keyboard.press(key);
    const has = (selector, value) => page.locator(selector).filter({ hasText: value }).waitFor();
    const choose = (key) => page.locator('[data-choice="' + key + '"]:visible').click();
    const tab = (key) => page.locator('#pages [data-panel=' + key + ']').click();
    const visit = async (zone, key, use = true) => {
      const site = world.sites[zone].find((s) => s.id === key || s.name === key);
      Object.assign(p, { zone, x: site.x, z: site.z });
      await has('#interact', site.kind === 'node' ? 'Gather ' + site.name : site.name);
      if (use) await press('e');
      await wait(370);
    };
    await page.goto('http://127.0.0.1:' + server.address().port + '/bellward/');
    await page.locator('#hud').waitFor();
    await press('e');
    await has('#quest', 'hares');
    await visit('city', 'Miri');
    await visit('wood', 'Anet');
    await visit('downs', 'fold-pond');
    await press('8');
    await has('#reeds-note', '1/2');
    await has('#moth-note', 'Hush moth');
    await has('#objective', '0/2');
    assert.equal(await page.locator('#active-quests article').count(), 3);
    await shoot('journal');
    await page.setViewportSize({ width: 320, height: 568 });
    const fits = async () => {
      assert.ok(await page.locator('#kit').evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
    };
    await fits();
    await shoot('journal-narrow');
    await page.locator('#journal [data-panel=company-page]').click();
    await has('#roster', 'You · #1');
    await fits();
    await page.setViewportSize({ width: 1360, height: 860 });
    await press('Escape');
    await visit('downs', 'brook');
    await visit('city', 'Miri');
    assert.equal(p.marks, 16);
    assert.equal(await page.locator('#reeds-note').count(), 0);
    await visit('city', 'Miri');
    assert.equal(p.errands.reeds, 0);
    await visit('city', 'Nim');
    await choose('buy-Ether');
    await choose('confirm-trade');
    await has('#kit-status', /Bought.*Ether/);
    assert.equal(p.marks, 8);
    assert.equal(p.bag.Ether, 1);
    await press('Escape');
    await visit('rise', 'cistern');
    await visit('rise', 'windfall');
    assert.equal(p.errands.reeds, 0);
    await visit('city', 'Vey', false);
    await press('i');
    await tab('craft');
    await page.locator('#recipe-search').fill('Ether');
    await has('#recipes', 'Restores 24 MP');
    await shoot('brew');
    await choose('Ether');
    await has('#message', 'Crafted Ether');
    assert.equal(p.bag.Ether, 2);
    await press('Escape');
    await visit('city', 'Orrin', false);
    await press('i');
    await tab('jobs');
    await has('#callings [data-choice="Cinder"]', /40 MP.*Flashfire · 8 MP · 18 Fire damage/);
    await shoot('callings');
    await choose('Cinder');
    await has('#job', 'Cinder');
    await press('Escape');
    assert.equal(edit(world, 'level', { visit: p.visit, job: 'Cinder', from: 1, to: 10 }, now), 200);
    await has('#level', 'Lv. 10');

    const moth = world.foes.wood[0];
    Object.assign(p, { zone: 'wood', x: moth.x, z: moth.z + 3, mp: 4, regen: now + 12000, loudUntil: now + 3000 });
    await page.locator('#foe[data-target="' + moth.key + '"]').waitFor();
    await page.locator('#slots .low-mp').waitFor();
    await press('g');
    await has('#message', /Fights only if attacked.*Fire \+8%.*Wind −8%.*Job at level cap/);
    await shoot('check');
    await press('1');
    await has('#message', 'needs 8 MP');
    assert.equal(p.target, null);
    assert.equal(moth.phase, 'roam');
    await press('9');
    await has('#mp', '28 /');
    assert.equal(p.bag.Ether, 1);
    await has('#labels .mana', '+24 MP');
    await press('1');
    await has('#mp', '20 /');
    assert.equal(moth.focus, p.id);
    // The splash can land first on a second moth behind the camera.
    // Level ten includes both Firebrand and White heat. Round (18 + 3 + 2) × 1.08.
    await has('#labels .number', '−25 ↑');
    await shoot('weak');
    await has('#quest', 'Return to Anet');
    assert.equal(p.errands.moth, 'return');
    await press('i');
    await choose('drink-Ether');
    await has('#kit-status', 'restored 24 MP');
    assert.equal(p.bag.Ether, 0);
    await press('Escape');
    await visit('wood', 'Anet');
    assert.equal(p.marks, 11);
    assert.equal(await page.locator('#moth-note').count(), 0);
    await visit('wood', 'Anet');
    await press('8');
    await has('#moth-note', 'Hush moth');
    await has('#reeds-note', '0/2');
    assert.equal(p.marks, 11);
    assert.deepEqual(errors, []);
    process.stdout.write(
      'Both errands, turn-in and fresh acceptance, Ether trade and craft, MP checks, elemental appraisal and retaliation passed.\n'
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
