// Optional Playwright checks against a local static server. No game debug hooks.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = process.env.ROCKET_URL || 'http://127.0.0.1:8766/';
const shots = process.env.ROCKET_SHOTS;
const errors = [];

async function photo(page, name) {
  if (shots) await page.screenshot({ path: path.join(shots, name + '.png') });
}

async function open(browser, mobile) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1024, height: 700 },
    hasTouch: mobile,
    isMobile: mobile,
  });
  page.setDefaultTimeout(45000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('request', request => {
    if (!request.url().startsWith(url)) errors.push('Unexpected request ' + request.url());
  });
  await page.goto(url);
  await page.locator('#play').waitFor();
  return page;
}

async function desktop(browser) {
  const page = await open(browser, false);
  await photo(page, 'garage');
  await page.click('#guide');
  assert.ok(await page.isVisible('#help'));
  await page.keyboard.press('Escape');
  const paint = page.getByRole('button', { name: 'Cherry red' });
  await paint.click();
  assert.equal(await paint.getAttribute('aria-pressed'), 'true');
  await page.click('#sound');
  assert.equal(await page.getAttribute('#sound', 'aria-pressed'), 'false');
  await page.click('#sound');
  await page.click('#play');
  await page.keyboard.down('ArrowUp');
  await page.locator('#rocket').waitFor();
  assert.ok(Number(await page.innerText('#score')) > 0);
  await photo(page, 'rocket');
  await page.locator('#magnet').waitFor();
  await page.waitForFunction(() => document.querySelector('#stars').textContent === '1/5');
  await page.keyboard.up('ArrowUp');
  await page.keyboard.press('KeyP');
  await page.locator('#break').waitFor();
  const score = await page.innerText('#total');
  assert.equal(await page.innerText('#jumps'), '1');
  await page.click('#reminder');
  await page.keyboard.press('KeyP');
  assert.ok(await page.isVisible('#help'));
  await page.click('#closeHelp');
  assert.equal(await page.innerText('#total'), score);
  await page.click('#resume');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => document.querySelector('#count').textContent === '1 / 3');
  await page.click('#cruise');
  await page.waitForFunction(() => Number(document.querySelector('#speed').textContent) > 10);
  await page.locator('#spring').waitFor();
  await photo(page, 'spring');
  await page.keyboard.down('KeyS');
  await page.keyboard.up('KeyS');
  assert.equal(await page.getAttribute('#cruise', 'aria-pressed'), 'false');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.locator('#break').waitFor();
  const finalScore = await page.innerText('#total');
  assert.equal(await page.innerText('#best'), finalScore);
  await page.click('#finish');
  await page.reload();
  await page.click('#scores');
  assert.equal(await page.innerText('#allPoints'), finalScore);
  assert.equal(await page.innerText('#challenges tr:first-child td:first-of-type'), '1/7');
  assert.equal(await page.innerText('#stageRecords tr:first-child td:first-of-type'), finalScore);
  await page.click('#records [data-close]');
  assert.equal(await paint.getAttribute('aria-pressed'), 'true');
  await page.click('#play');
  assert.equal(await page.innerText('#stars'), '0/5');
  assert.equal(await page.innerText('#score'), '0');
  assert.equal(await page.innerText('#speed'), '0');
  await page.close();
  console.log('Desktop controls, powers, pause and restart passed.');
}

async function phone(browser) {
  const page = await open(browser, true);
  await photo(page, 'phone-menu');
  await page.tap('#play');
  const fingers = await page.evaluate(() => ['gas', 'left', 'jump'].map((action, id) => {
    const rect = document.querySelector('[data-drive=' + action + ']').getBoundingClientRect();
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, id };
  }));
  const session = await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers });
  await page.waitForFunction(() => Number(document.querySelector('#speed').textContent) > 28);
  assert.equal(await page.locator('.held').count(), 3);
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForFunction(() => !document.querySelector('.held') && document.querySelector('#speed').textContent === '0');
  await page.tap('#pause');
  await page.waitForFunction(() => document.querySelector('#jumps').textContent === '1');
  await page.tap('#resume');
  await page.setViewportSize({ width: 844, height: 390 });
  await photo(page, 'phone-drive');
  await page.tap('#cruise');
  await page.waitForFunction(() => Number(document.querySelector('#speed').textContent) > 5);
  await page.close();
  console.log('Touch acceleration, simultaneous controls, pause and landscape passed.');
}

async function garage(browser) {
  const page = await open(browser, true);
  await page.tap('#stage');
  assert.equal(await page.locator('#choices button:disabled').count(), 5);
  await page.tap('#choices button:nth-child(2)');
  await page.tap('#car');
  assert.equal(await page.locator('#choices button:disabled').count(), 5);
  await page.tap('#picker [data-close]');
  await page.evaluate(() => {
    const key = 'rocket-rally.v1';
    const data = JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key, JSON.stringify({ ...data, points: 500000, stars: 7 }));
  });
  await page.reload();
  await page.locator('#play').waitFor();
  assert.equal(await page.innerText('#stageName'), 'Dino Dunes');
  await page.tap('#upgrades');
  await page.tap('[data-power=gold]');
  await page.tap('[data-power=gold]');
  assert.equal(await page.innerText('#wallet'), '0 stars to spend');
  await page.tap('#shop [data-close]');
  for (const [stage, car] of [['Frost Peak', 'Monster Truck'], ['Cosmic Loop', 'Dune Buggy']]) {
    await page.tap('#stage');
    await page.getByRole('button', { name: new RegExp(stage) }).tap();
    await page.tap('#car');
    await page.getByRole('button', { name: new RegExp(car) }).tap();
    await page.tap('#play');
    await page.tap('#pause');
    assert.ok((await page.innerText('#runTitle')).includes(stage));
    await page.tap('#finish');
  }
  await page.reload();
  await page.locator('#play').waitFor();
  assert.equal(await page.innerText('#carName'), 'Dune Buggy');
  assert.equal(await page.innerText('#balance'), '0 stars');
  await page.tap('#upgrades');
  assert.equal(await page.getAttribute('[data-power=gold]', 'aria-label'), 'Gold rush upgrade for 11 stars');
  assert.ok(await page.isDisabled('[data-power=gold]'));
  await page.tap('#shop [data-close]');
  await page.tap('#prizes');
  assert.equal(await page.locator('#swatches button:disabled').count(), 6);
  await page.tap('#trails [data-close]');

  // A returning player with all point unlocks and two of the three gems
  // needed for Berry Pop. The opening drive through Sunny Pier finds the third.
  await page.evaluate(() => {
    const key = 'rocket-rally.v1';
    const data = JSON.parse(localStorage.getItem(key));
    data.records.pier.gems = 6;
    localStorage.setItem(key, JSON.stringify({ ...data, stage: 'pier', points: 100000000, stars: 18 }));
  });
  await page.reload();
  await page.tap('#upgrades');
  await page.tap('[data-power=gold]');
  assert.equal(await page.getAttribute('[data-power=gold]', 'aria-label'), 'Gold rush upgrade for 20 stars');
  await page.tap('#shop [data-close]');
  await page.tap('#rings');
  await photo(page, 'course');
  await page.tap('#startRace');
  assert.equal(await page.innerText('#lapTimer'), '0:00.00');
  await page.tap('#cruise');
  await page.waitForFunction(() => document.getElementById('gemCount').textContent === '3/7');
  assert.notEqual(await page.innerText('#lapTimer'), '0:00.00');
  await page.tap('#pause');
  assert.match(await page.innerText('#unlocks'), /Berry Pop unlocked/);
  await page.tap('#finish');
  await page.tap('#prizes');
  await page.getByRole('button', { name: /Berry Pop/ }).tap();
  await page.reload();
  await page.tap('#prizes');
  assert.equal(await page.getByRole('button', { name: /Berry Pop/ }).getAttribute('aria-pressed'), 'true');
  await page.tap('#trails [data-close]');
  for (const [stage, car] of [['Blossom Bay', 'Grand Prix'], ['Lava Lagoon', 'Fire Engine'], ['Sky Castle', 'Reef Shark']]) {
    await page.tap('#stage');
    await page.getByRole('button', { name: new RegExp(stage) }).tap();
    await page.tap('#car');
    await page.getByRole('button', { name: new RegExp(car) }).tap();
    await page.tap('#play');
    assert.ok(await page.isHidden('#ringGuide'));
    assert.equal(await page.innerText('#gemCount'), '0/7');
    await page.tap('#pause');
    assert.ok((await page.innerText('#runTitle')).includes(stage));
    await page.tap('#finish');
  }
  await page.close();
  console.log('Stage and car locks, switching, upgrades and saved preferences passed.');
}

async function run() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  try {
    await desktop(browser);
    await phone(browser);
    await garage(browser);
    assert.deepEqual(errors, []);
    const missing = await browser.newPage();
    await missing.route('**/js/renderer.mjs', route => route.abort());
    await missing.goto(url);
    await missing.getByText(/couldn’t open/).waitFor();
    console.log('Local requests and missing renderer feedback passed.');
  } finally {
    await browser.close();
  }
}
run().catch(error => {
  console.error(error, errors);
  process.exitCode = 1;
});
