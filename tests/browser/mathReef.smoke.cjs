// Optional browser test. Serve only the standalone game, without app startup.
'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { once } = require('node:events');
const express = require('express');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

async function solution(page) {
  const [a, sign, b] = await page.locator('#equation span').allTextContents();
  const value = { '+': Number(a) + Number(b), '−': a - b, '×': a * b, '÷': a / b }[sign];
  const choices = await page.locator('#answers span').allTextContents();
  const index = choices.indexOf(String(value));
  assert.notEqual(index, -1);
  return index;
}

async function checkLayout(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => document.fonts.ready);
  const clipped = await page.evaluate(() => {
    const nodes = document.querySelectorAll('main button, #equation, h1, #feedback');
    return Array.from(nodes).filter(node => {
      const box = node.getBoundingClientRect();
      return box.left < 0 || box.right > innerWidth || box.top < 0 || box.bottom > innerHeight;
    }).map(node => node.id || node.tagName);
  });
  assert.deepEqual(clipped, [], 'Clipped controls at ' + width + ' × ' + height);
}

async function run() {
  const app = express();
  app.use(express.static(path.resolve(__dirname, '../../games/math-reef')));
  const server = app.listen(0, '127.0.0.1');
  let browser;
  try {
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port + '/';
    browser = await chromium.launch();
    const page = await browser.newPage({ hasTouch: true });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {
      if (!request.url().startsWith(url)) errors.push('Unexpected external request');
    });
    await page.goto(url);
    const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('math-reef.v1')));
    const ready = () => page.locator('#unknown.solved').waitFor({ state: 'hidden' });
    await page.click('#mode');
    await page.getByText('Division').click();
    await page.keyboard.press('h');
    assert.match(await page.innerText('#feedback'), /multiplication/);
    for (const size of [[1366, 768], [768, 1024], [667, 375], [320, 568], [390, 844]]) {
      await checkLayout(page, ...size);
    }

    const buttons = page.locator('#answers button');
    await buttons.nth((await solution(page) + 1) % 4).tap();
    await page.keyboard.press(String(await solution(page) + 1));
    await ready();
    assert.equal((await read()).solved, 0);
    await page.tap('#daily');
    await page.tap('#content button');
    for (let i = 0; i < 10; i++) {
      if (i === 4) assert.ok(await page.isVisible('#feedback.tip'));
      const index = await solution(page);
      if (i % 2) await page.keyboard.press(String(index + 1));
      else await buttons.nth(index).tap();
      await ready();
      if (i === 4) await page.tap('#close');
    }
    assert.equal((await read()).xp, 195);
    await page.tap('#content .primary');
    await page.reload();
    assert.equal(await page.getAttribute('#buddy img', 'src'), 'assets/1.webp');
    assert.equal(await page.innerText('#streak'), '10');
    await page.tap('#stats');
    assert.equal(await page.locator('dialog .track').count(), 4);
    await page.tap('#close');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
      get() { throw new Error('Storage blocked'); }
    }));
    await page.reload();
    await page.keyboard.press(String(await solution(page) + 1));
    await ready();
    assert.equal(await page.innerText('#streak'), '1');
    assert.ok(await page.isVisible('#storage'));
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    server.close();
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
