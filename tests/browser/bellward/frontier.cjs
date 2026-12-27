// Prepared expedition. Only this intercepted browser gets a level-six Cinder
// and position fixtures. Combat, EXP, inventory and quest steps use World.play.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');
const { mkdtempSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { strength } = require('../../../services/bellward/status');
const { World } = require('../../../services/bellward/world');
const { build, maxHp, stats } = require('../../../services/bellward/inventory');
const { levels } = require('../../../services/bellward/catalog');
const { launch } = require('./launch.cjs');
const app = require('./preview.cjs');

const captures = process.argv.includes('--capture') ? mkdtempSync(join(tmpdir(), 'bellward-hunt-')) : null;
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
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    const world = new World({ roll: () => 25 });
    let now = 10000;
    world.play('courier', { action: '', x: 0, z: 0 }, now);
    const p = world.characters.get('courier');
    p.job = 'Cinder';
    p.xp.Cinder = 5000;
    Object.assign(p.bag, { Wand: 1, Robe: 1, hide: 1, silk: 1 });
    build(p).outfit = { weapon: 'Wand', body: 'Robe' };
    p.hp = maxHp(p);
    await page.route('**/bellward/play', async (route) => {
      const response = world.play('courier', route.request().postDataJSON(), (now += 125));
      await route.fulfill({ status: response.status, json: response.state || {} });
    });
    const shoot = async (name) => {
      if (captures) {
        await wait(320);
        await page.screenshot({ path: join(captures, name + '.png') });
      }
    };
    const tab = (id) => page.locator('#pages [data-panel=' + id + ']').click();
    const option = (id) => page.locator('[data-choice="' + id + '"]:visible');
    const choose = (id) => option(id).click();
    const press = (key) => page.keyboard.press(key);
    const until = async (rule) => {
      const end = Date.now() + 14000;
      while (!rule()) {
        if (Date.now() > end) throw new Error('Timeout ' + rule + ' · ' + p.zone + ' · ' + p.message);
        await wait(65);
      }
    };
    const bind = async (id, slot) => {
      await tab('skills-page');
      await choose('art-' + id);
      await choose('key-' + slot);
      await choose('bind-' + id);
      await until(() => build(p).sets[0][slot] === id);
    };
    const visit = async (zone, key) => {
      const site = world.sites[zone].find((s) => s.id === key || s.name === key);
      Object.assign(p, { zone, x: site.x, z: site.z + (key === 'weight' ? -1 : 1) });
      await wait(440);
      await press('e');
      await wait(350);
    };
    const fight = async (zone, index, name) => {
      const enemy = world.foes[zone][index];
      // Allow time to recover and hold a clear line for appraisal.
      now += 33000;
      p.hp = maxHp(p);
      p.mp = stats(p).mp;
      Object.assign(p, { zone, x: enemy.home.x, z: enemy.home.z + 5.7 });
      Object.assign(enemy, { ...enemy.home, wait: now + 6000 });
      await page.locator('#foe[data-target="' + enemy.key + '"]').waitFor();
      await press('r');
      await press('g');
      await wait(500);
      await shoot(name);
      for (const key of ['9', '7', '6', '1']) {
        if (!enemy.hp) break;
        await press(key);
        if (name === 'eel' && key === '6') {
          await page.locator('#labels .number').filter({ hasText: '↓' }).first().waitFor({ timeout: 2500 });
          await shoot('resistance');
        }
        await wait(1430);
      }
      await until(() => enemy.hp === 0);
      assert.equal(p.zone, zone);
      await press('c');
      process.stdout.write(p.message + ' · ' + p.hp + ' HP\n');
    };
    await page.goto('http://127.0.0.1:' + server.address().port + '/bellward/');
    await page.locator('#hud').waitFor();
    await press('v');
    await press('i');
    await tab('skills-page');
    assert.ok(await option('art-lampguard').isDisabled());
    await bind('updraft', 8);
    await bind('coldAsh', 6);
    await bind('whiteCoal', 5);
    await press('Escape');
    await fight('stair', 0, 'hen');
    await fight('stair', 1, 'second-hen');
    await fight('stair', 5, 'kite');
    assert.equal(p.bag.down, 2);
    assert.equal(p.bag.quill, 1);
    await visit('mere', 'keeper');
    assert.equal(p.mere.oil, false);
    await fight('mere', 0, 'eel');
    assert.equal(p.mere.oil, true);
    assert.equal(p.bag.wax, 1);
    assert.equal(p.xp.Cinder, levels[6], 'the eel unlocks Lampguard at level seven');
    await press('i');
    await tab('skills-page');
    await option('art-lampguard').scrollIntoViewIfNeeded();
    await shoot('techniques');
    await page.setViewportSize({ width: 375, height: 740 });
    await option('art-lampguard').scrollIntoViewIfNeeded();
    await shoot('narrow-skills');
    assert.ok(await page.locator('#skills-page').evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    await bind('lampguard', 9);
    await page.setViewportSize({ width: 1440, height: 900 });
    await press('Escape');
    await press('0');
    await until(() => strength(p, 'guard', now) === 5);
    await visit('mere', 'east');
    assert.equal(p.mere.east, true);
    await page.mouse.move(705, 400);
    await page.mouse.down();
    await page.mouse.move(1123, 400);
    await page.mouse.up();
    await shoot('east');
    await press('c');
    await visit('mere', 'north');
    assert.equal(p.mere.north, true);
    await shoot('north');
    await visit('mere', 'keeper');
    assert.equal(p.mere.done, true);
    assert.equal(p.marks, 56);
    await visit('city', 'Vey');
    for (const [slot, item] of [
      ['feet', 'Gaiters'],
      ['charm', 'Wick']
    ]) {
      await press('i');
      await tab('craft');
      await choose(item);
      await until(() => p.bag[item] === 1);
      await press('i');
      await tab('kit-page');
      await choose('slot-' + slot);
      await choose('equip-' + item);
      await until(() => build(p).outfit[slot] === item);
      await press('Escape');
    }
    await shoot('home');

    // Finish the shore first. Only the full set of personal observations
    // leads back to Toll. A return visit must not pay for the survey twice.
    await press('8');
    await page.locator('#journal-empty').waitFor();
    assert.equal(await page.locator('#active-quests article').count(), 0);
    await press('Escape');
    for (const id of ['rigger', 'weight', 'lift']) await visit('stair', id);
    assert.equal(p.stair, 'done');
    await visit('city', 'Toll');
    await visit('downs', 'salt');
    await visit('downs', 'weir');
    await visit('wood', 'fen');
    await visit('city', 'Toll');
    assert.ok(p.survey.returned);
    await press('8');
    await page.locator('#journal-empty').waitFor();
    assert.equal(await page.locator('#active-quests article').count(), 0);
    assert.doesNotMatch(await page.locator('#journal').innerText(), /Toll|Glassmere|Salt Stair/);
    await shoot('clues');
    await press('Escape');
    await visit('city', 'Toll');
    assert.match(p.message, /seven arches/);
    assert.equal(p.marks, 56 + 40 + 32);

    // A second courier opens from range. Let a normal three-second opening
    // expire before the browser responds to the extended one.
    now += 35000;
    world.play('friend', { action: '', x: 0, z: 0 }, now);
    const friend = world.characters.get('friend');
    const kite = world.foes.stair.find((e) => e.name === 'Mill kite' && e.id !== 5);
    Object.assign(kite, { ...kite.home, wait: now + 7000 });
    const position = { zone: 'stair', x: kite.x, z: kite.z + 6.8 };
    Object.assign(p, position, { alias: 'Tansy' });
    Object.assign(friend, position, { job: 'Kestrel', alias: 'Rowan', x: kite.x + 1.2, hp: 23 });
    friend.xp.Kestrel = levels[5];
    await page.locator('#foe[data-target="' + kite.key + '"]').waitFor();
    await press('r');
    const opened = now;
    const result = world.play('friend', { action: 'updraft', target: kite.key, x: 0, z: 0 }, opened);
    assert.equal(result.status, 200);
    await page.locator('#resonance').waitFor();
    const bar = page.locator('#companions .companion').filter({ hasText: 'Rowan' });
    await bar.locator('.wounded').waitFor();
    const before = result.state.me;
    assert.equal(await bar.locator('.companion-hp').innerText(), 'HP ' + before.hp);
    assert.equal(await bar.locator('.companion-mp').innerText(), 'MP ' + before.mp);
    await shoot('wounded');
    await press('0');
    await until(() => strength(friend, 'guard', now) === 5);
    assert.ok(friend.hp > before.hp);
    await bar.locator('.wounded').waitFor({ state: 'detached' });
    assert.equal(await bar.locator('.companion-hp').innerText(), 'HP ' + friend.hp);
    await shoot('resonance');
    await until(() => now - opened > 3600);
    await press('9');
    await until(() => p.message.includes('Resonance +12'));
    await page.locator('#resonance').waitFor({ state: 'hidden' });
    assert.deepEqual(errors, []);
    process.stdout.write(
      'Both requests, Toll’s observation, two techniques, both crafts and delayed Resonance verified.\n'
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
