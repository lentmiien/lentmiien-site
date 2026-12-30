// PLAYWRIGHT_MODULE=/path/to/playwright node tests/browser/fossilQuest.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const { once } = require('node:events');
const express = require('express');
const gzip = require('express-static-gzip');
const playwright = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

async function campaign() {
  const check = (ok, message) => {
    if (!ok) throw new Error(message + ' ' + panel.innerText);
  };
  const click = (parent, text) => {
    const target = [...parent.querySelectorAll('button')].find(b => !b.disabled && b.innerText.includes(text));
    check(target, 'Missing button ' + text);
    target.click();
  };
  const tick = () => new Promise(resolve => requestAnimationFrame(resolve));
  let puzzles = 0;
  async function solve() {
    let steps = 0;
    while (panel.classList.contains('puzzle') && ++steps < 400) {
      if (document.querySelector('.sequence') && document.querySelector('.puzzle-tools button').disabled) {
        await new Promise(resolve => setTimeout(resolve, 700));
      } else click(actions, 'Hint');
    }
    check(steps < 400, 'Puzzle did not finish');
    puzzles++;
  }

  for (const d of collection) {
    if (d.region !== save.region) {
      $('#maps').click();
      click(actions, 'Expeditions');
      click(content, expeditions[d.region].name);
    }
    check(save.region === d.region, 'Wrong region');
    if (d.index % 5 === 0) {
      for (let i = 0; i < 3; i++) {
        document.querySelector('.shell').click();
        check(panel.open, 'Shell missing');
        $('#close').click();
      }
      check(save.shells[save.region] === 7, 'Missing field note');
    }
    const dig = points.find(p => p.label.startsWith('Dig ' + (d.index % 5 + 1)));
    dig.node.click();
    for (let i = 0; i < 3; i++) {
      await tick();
      await tick();
      check(panel.classList.contains('puzzle'), 'Missing puzzle for ' + d.name);
      await solve();
      check(save.stages[d.index] === i + 1, 'Wrong stage');
      click(actions, i === 2 ? 'Go to lab' : 'Next fossil');
    }
    await tick();
    await tick();
    click(content, 'Rebuild scene');
    await solve();
    check(save.stages[d.index] === 4 && $('#title').textContent === d.name, 'Expected reconstruction');
    click(actions, 'Spot it');
    const image = $('.search');
    await image.querySelector('img').decode();
    for (const [, x, y] of details[d.id]) {
      const box = image.getBoundingClientRect();
      image.dispatchEvent(new MouseEvent('click', {
        detail: 1, clientX: box.left + box.width * x / 100, clientY: box.top + box.height * y / 100
      }));
    }
    check(save.stars[d.index] === 7, 'Missing star for ' + d.name);
    click(actions, 'Quiz');
    click(content, d.choices[1]);
    click(content, d.choices[0]);
    check(save.stages[d.index] === 5, 'Question did not finish');
    if (d.index % 5 === 4) {
      click(actions, 'Field challenge');
      for (let j = 0; j < 5; j++) {
        const answer = collection.find(a => a.clues.join(' ') === content.querySelector('.story').textContent);
        click(content, answer.name);
      }
      check(save.badges[d.region], 'Badge missing');
    }
    $('#close').click();
  }
  $('#mission').click();
  check($('#title').textContent === finale.title, 'Ending missing');
  return { puzzles, progress: JSON.stringify(save) };
}

async function run() {
  const root = path.resolve(__dirname, '../..');
  const app = express();
  app.use('/css', express.static(path.join(root, 'public/css')));
  app.use('/fossil-quest', gzip(path.join(root, 'games/fossil-quest'), { enableBrotli: true }));
  const server = app.listen(0, '127.0.0.1');
  let browser;
  try {
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port;
    browser = await playwright[process.env.PLAYWRIGHT_ENGINE || 'chromium'].launch({
      executablePath: process.env.PLAYWRIGHT_EXECUTABLE || undefined
    });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (response.status() >= 400 || !response.url().startsWith(url + '/')) errors.push(response.url());
    });
    await page.goto(url + '/fossil-quest/');
    await page.tap('#mission');
    await page.waitForSelector('.brush');
    await page.tap('.brush .cell');
    assert.notEqual(await page.textContent('.feedback'), '0% uncovered');
    await page.tap('#close');
    await page.tap('#sound');
    await page.evaluate(() => {
      // Accelerate only game timers. Movement uses the normal reduced-motion option.
      const timer = window.setTimeout.bind(window);
      window.setTimeout = (fn, delay) => timer(fn, Math.min(delay, 1));
    });
    const { puzzles, progress } = await page.evaluate(campaign);
    assert.equal(puzzles, 160);
    await page.reload();
    assert.equal(await page.evaluate(() => JSON.stringify(save)), progress);
    await page.tap('#timeline');
    assert.equal(await page.locator('.timeline .award').count(), 40);
    await page.tap('#close');
    await page.tap('#help');
    await page.tap('.reset');
    await page.getByText('Erase progress').tap();
    await page.reload();
    assert.equal(await page.evaluate(() => save.stages.reduce((a, b) => a + b)), 0);
    assert.deepEqual(errors, []);
    console.log('Fossil Quest campaign, save, and reset passed.');
  } finally {
    await browser?.close();
    server.close();
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
