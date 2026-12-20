// Optional end-to-end test against the static game in a WebGL 2 browser.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = process.env.PARADE_URL || 'http://127.0.0.1:8767/';
const shots = process.env.PARADE_SHOTS;
const errors = [];

async function photo(page, name) {
  if (shots) await page.screenshot({ path: path.join(shots, name + '.png') });
}

async function open(browser, mobile = false) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 880, height: 550 },
    isMobile: mobile, hasTouch: mobile,
  });
  page.setDefaultTimeout(30000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('request', request => {
    if (!request.url().startsWith(url)) errors.push('Unexpected request ' + request.url());
  });
  await page.goto(url);
  await page.locator('#play').waitFor();
  await page.evaluate(() => document.fonts.ready);
  return page;
}

const action = (page, name) => page.getByRole('button', { name, exact: true });
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('sky-parade.v1')));

async function desktop(browser) {
  const page = await open(browser);
  await photo(page, 'home');
  await page.click('#help');
  await action(page, 'Got it').click();
  await action(page, 'Ocean').click();
  await page.click('#sound');
  assert.equal((await saved(page)).sound, false);
  await page.click('#sound');
  await page.click('#play');
  await page.waitForSelector('#trick.ready');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => document.querySelector('#target').textContent === '1 / 5');
  await page.getByText('Rocket boost', { exact: true }).waitFor();
  await page.keyboard.down('ArrowRight');
  await page.waitForFunction(() => document.querySelector('#stageGems').textContent === '1/7');
  await page.keyboard.up('ArrowRight');
  await photo(page, 'boost');
  await page.keyboard.press('KeyP');
  await action(page, 'Resume').waitFor();
  const paused = await saved(page);
  assert.equal(paused.records.cove.gems, 1);
  assert.ok(paused.points > 0);
  await photo(page, 'paused');
  assert.deepEqual(await saved(page), paused);
  await page.keyboard.press('Escape');
  await page.locator('dialog').waitFor({ state: 'hidden' });
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await action(page, 'Resume').click();
  console.log('Steering, spin, gem, boost, pause, resume and loss of focus passed. Flying to the finish.');
  await action(page, 'Fly again').waitFor({ timeout: 300000 });
  await photo(page, 'finish');
  const done = await saved(page);
  assert.equal(done.flights, 1);
  assert.equal(done.records.cove.medal, 1);
  assert.ok(done.points >= 15000);
  assert.ok(done.stars >= 20);
  await action(page, 'Fly again').click();
  await page.keyboard.press('Escape');
  await action(page, 'End flight').click();
  await page.click('#hangar');
  await page.getByRole('button', { name: /Bumble Bee/ }).click();
  await page.click('#upgrades');
  await action(page, 'Upgrade Magnet for 20 stars').click();
  await page.click('#close');
  const log = await saved(page);
  assert.equal(log.levels.magnet, 1);
  assert.equal(log.flights, 1);
  await page.reload();
  await page.locator('#play').waitFor();
  assert.equal(await action(page, 'Ocean').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.innerText('#bank'), String(log.stars - 20));
  assert.equal((await saved(page)).plane, 'bee');
  await page.click('#records');
  assert.match(await page.innerText('#contents'), /Bronze.*1\/7 gems/);
  await page.close();
  console.log('Finish, rewards, replay, upgrade and reload passed.');
}

async function touch(browser) {
  const page = await open(browser, true);
  await photo(page, 'phone');
  await page.tap('#islands');
  assert.equal(await page.locator('#contents button:disabled').count(), 1);
  await page.getByRole('button', { name: /Candy Clouds/ }).tap();
  await page.tap('#play');
  const fingers = await page.evaluate(() => ['stick', 'trick'].map((id, i) => {
    const box = document.getElementById(id).getBoundingClientRect();
    return { x: box.x + box.width * (i ? 0.5 : 0.8), y: box.y + box.height / 2, id: i };
  }));
  const session = await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers });
  await page.waitForFunction(() => document.querySelector('#stick span').style.translate &&
    document.querySelector('#trick').classList.contains('cooling'));
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForFunction(() => !document.querySelector('#stick span').style.translate);
  await page.tap('#pause');
  await action(page, 'Resume').tap();
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(() => Number(document.querySelector('#stars').textContent) > 0);
  await photo(page, 'landscape');
  await page.tap('#pause');
  await action(page, 'End flight').tap();
  await page.reload();
  await page.locator('#play').waitFor();
  assert.equal(await page.innerText('#destination'), 'Candy Clouds');
  await page.close();
  console.log('Island selection, touch steering and spin, pause, orientation and saving passed.');
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    await touch(browser);
    await desktop(browser);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error, errors);
  process.exitCode = 1;
});
