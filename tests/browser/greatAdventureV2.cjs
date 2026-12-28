// Run with Playwright on NODE_PATH. Only the local static mounts are needed.
const { chromium } = require('playwright');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const path = require('node:path');
const express = require('express');
const { THREE_ADDONS_PATH, THREE_BUILD_PATH } = require('../../utils/threeVendor');
const game = path.resolve(__dirname, '../../games/lentmanc_game_v2');

async function play() {
  const app = express();
  app.use('/games/lentmanc_game_v2', express.static(game));
  app.use('/vendor/three/build', express.static(THREE_BUILD_PATH));
  app.use('/vendor/three/addons', express.static(THREE_ADDONS_PATH));
  app.use('/css', express.static(path.resolve(__dirname, '../../public/css')));
  const server = app.listen(0, '127.0.0.1');
  let browser;
  try {
    await once(server, 'listening');
    browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
    const page = await browser.newPage({ viewport: { width: 768, height: 500 } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('response', (response) => {
      if (!response.ok() && response.status() !== 304) errors.push(response.url());
    });
    await page.goto('http://127.0.0.1:' + server.address().port + '/games/lentmanc_game_v2/');
    const ready = () => page.waitForSelector('#loading[hidden]', { state: 'attached', timeout: 60000 });
    await ready();
    const shot = async (name) => {
      if (process.env.ADVENTURE_CAPTURES) {
        await page.waitForTimeout(750);
        await page.screenshot({ path: path.join(process.env.ADVENTURE_CAPTURES, name + '.jpg') });
      }
    };
    await shot('opening');
    const press = (key) => page.keyboard.press(key);
    const saved = () => page.evaluate(() => Journey.restore(localStorage.getItem(Journey.storageKey)).facts);
    const pathIds = [
      'copper',
      'bell',
      'fox',
      'sigil',
      'ridge',
      'home',
      'banner',
      'bram',
      'cael',
      'reed',
      'gauge',
      'mira',
      'secondAsh',
      'rope',
      'marker',
      'fire',
      'west',
      'vents',
      'king',
      'palm',
      'lucen',
      'desk',
      'truth',
      'mara',
      'chime',
      'eclipse',
      'leaf',
      'keeper',
      'mercy',
    ];
    const choose = { truth: 'Keep the gate', eclipse: 'Let Edric cross', mara: 'Let Mira' };
    for (const id of pathIds) {
      await press('m');
      const index = await page.evaluate((id) => {
        const state = Journey.restore(localStorage.getItem(Journey.storageKey));
        return AdventureStory.sites(state.facts).findIndex((p) => p.id === id);
      }, id);
      assert.ok(index >= 0, 'missing ' + id);
      await page.locator('#content .row').nth(index).click();
      await page.waitForSelector('#conversation:not([hidden])', { timeout: 90000 });
      console.log('Arrived at', id);
      if (id === 'copper') {
        await press('Escape');
        assert.equal((await saved()).copper, undefined);
        await press('e');
        await page.waitForSelector('#conversation:not([hidden])');
      }
      if (['bram', 'cael', 'mira', 'marker', 'king', 'lucen', 'mara', 'eclipse', 'keeper'].includes(id))
        await shot(id);
      let count = 0;
      while (await page.isVisible('#conversation')) {
        assert.ok(++count < 30, 'stalled in ' + id);
        const label = await page.locator('#line').innerText();
        if (/^(Cut the forward|No more choices|You read the staff)/.test(label)) await shot('event-' + id);
        const buttons = page.locator('#options button:enabled');
        const choice = choose[id] && buttons.filter({ hasText: choose[id] });
        if (choice && (await choice.count())) await choice.click();
        else await press('e');
      }
      assert.equal((await saved())[id], true);
      if (id === 'fox') {
        await page.reload();
        await ready();
        assert.equal((await saved()).fox, true);
      }
      if (['ridge', 'reed', 'secondAsh', 'west', 'palm', 'mara', 'eclipse', 'mercy'].includes(id))
        await shot('after-' + id);
    }
    assert.equal(await page.locator('#ending').textContent(), 'The Open Sky');
    await page.click('#rewind');
    await page.getByText('Crown City · Sir Cael', { exact: true }).click();
    assert.equal((await saved()).oath, undefined);
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    await new Promise((resolve) => server.close(resolve));
  }
}
play().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
