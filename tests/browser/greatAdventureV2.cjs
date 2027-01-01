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
    await page.locator('.quest').click();
    assert.equal(await page.locator('.tabs [aria-pressed=true]').innerText(), 'Story');
    assert.match(await page.locator('.now').innerText(), /courier/);
    assert.doesNotMatch(await page.locator('#content').innerText(), /Edric|Veyra/);
    await press('j');
    const walkFromMap = async (id) => {
      await press('m');
      const index = await page.evaluate((id) => {
        const state = Journey.restore(localStorage.getItem(Journey.storageKey));
        return AdventureStory.sites(state.facts).findIndex((p) => p.id === id);
      }, id);
      assert.ok(index >= 0, 'missing ' + id);
      await page.locator('#content .row').nth(index).click();
    };
    const dialogue = () => page.waitForSelector('#conversation:not([hidden])', { timeout: 90000 });
    const pathIds = [
      'copper',
      'bell',
      'fox',
      'sigil',
      'ridge',
      'home',
      'dispatch',
      'banner',
      'bram',
      'cael',
      'reed',
      'gauge',
      'mira',
      'secondAsh',
      'rope',
      'marker',
      'refuge',
      'fire',
      'west',
      'vents',
      'king',
      'palm',
      'ada',
      'lucen',
      'desk',
      'truth',
      'mara',
      'beacon',
      'chime',
      'eclipse',
      'leaf',
      'outbox',
      'keeper',
      'mercy',
    ];
    const choose = { truth: 'Keep the gate', eclipse: /answering light|Let Edric cross/, mara: 'Let Mira' };
    for (const id of pathIds) {
      if (id === 'gauge') {
        await walkFromMap('mira');
        await dialogue();
        for (let i = 0; i < 6 && (await page.isVisible('#options .advance')); i++) await press('e');
        await page.locator('#asideAction .detour').click();
        await page.waitForFunction(() => document.querySelector('#speaker').textContent === 'Tide staff', null, {
          timeout: 90000,
        });
        assert.equal((await saved()).mira, undefined);
      } else if (id === 'ada' || id === 'beacon') {
        await press('j');
        assert.equal(await page.locator('.gate .lit').count(), 6);
        if (id === 'ada') assert.match(await page.locator('.now .side-trip').innerText(), /Deliver Kit/);
        await shot('journal-' + id);
        await page.locator('.now .side-trip').click();
      } else if (id === 'mira') {
        await press('j');
        await page.locator('.follow-story').click();
      } else {
        await walkFromMap(id);
      }
      await dialogue();
      console.log('Arrived at', id);
      if (id === 'copper') {
        await press('Escape');
        assert.equal((await saved()).copper, undefined);
        await press('e');
        await page.waitForSelector('#conversation:not([hidden])');
      }
      if (id === 'reed') {
        assert.match(await page.locator('#options').innerText(), /Travel to Greenwake/);
        await page.locator('#asideAction button').click();
        assert.equal((await saved()).zone, 'willow');
        await press('e');
        await dialogue();
      }
      if (['bram', 'cael', 'mira', 'marker', 'king', 'lucen', 'mara', 'eclipse', 'keeper'].includes(id))
        await shot(id);
      let count = 0;
      while (await page.isVisible('#conversation')) {
        assert.ok(++count < 30, 'stalled in ' + id);
        const label = await page.locator('#line').innerText();
        if (id === 'mira' && label === 'Where do I put the others?')
          assert.match(await page.locator('#options .unlock').textContent(), /Tide staff/);
        if (label.startsWith('See the two lights')) await shot('willow-circle');
        if (/^(Cut the forward|No more choices|You read the staff)/.test(label)) await shot('event-' + id);
        const buttons = page.locator('#options button:enabled');
        const choice = choose[id] && buttons.filter({ hasText: choose[id] });
        if (choice && (await choice.count())) await choice.click();
        else await press('e');
      }
      assert.equal((await saved())[id], true);
      if (id === 'ada') assert.equal((await saved()).relief, true);
      if (id === 'eclipse') assert.equal((await saved()).answered, true);
      if (id === 'fox') {
        await page.reload();
        await ready();
        assert.equal((await saved()).fox, true);
      }
      if (['ridge', 'reed', 'secondAsh', 'west', 'palm', 'mara', 'eclipse', 'mercy'].includes(id))
        await shot('after-' + id);
    }
    assert.equal(await page.locator('#ending').textContent(), 'The Open Sky');
    assert.match(await page.locator('#letter').innerText(), /backwards K/);
    assert.match(await page.locator('#letter').innerText(), /He remembers/);
    await page.click('#rewind');
    assert.match(
      await page.locator('.decision').filter({ hasText: 'Crown City · Sir Cael' }).innerText(),
      /Keep the gate intact/
    );
    await page.getByText('Crown City · Sir Cael', { exact: true }).click();
    assert.equal((await saved()).oath, undefined);
    await press('j');
    assert.equal(await page.locator('.page').count(), 6);
    assert.match(await page.locator('.page').first().innerText(), /Birchwood/i);
    assert.doesNotMatch(await page.locator('#content').innerText(), /answering light|Iven/);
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
