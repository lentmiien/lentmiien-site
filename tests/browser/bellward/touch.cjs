// Exercise the actual canvas and HTML controls in a touch-enabled Chromium
// viewport. The name over a stationary speaker gives us a visible zoom check.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtempSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { launch } = require('./launch.cjs');
const app = require('./preview.cjs');

async function crowdedControls(page) {
  const captures = process.argv.includes('--capture') ? mkdtempSync(join(tmpdir(), 'bellward-touch-')) : null;
  if (captures) process.stdout.write('Screenshots in ' + captures + '\n');
  // Simulate pending awards on the test client while keeping the real
  // target, touch controls and field rendering active.
  await page.route('**/bellward/play', async (route) => {
    const response = await route.fetch();
    if (!response.ok()) return route.fulfill({ response });
    const state = await response.json();
    state.me.alias = 'Wren Underhill';
    state.me.statuses = ['guard', 'haste', 'attackUp', 'attackDown', 'poison', 'ward'].map((id) => ({
      id, magnitude: id === 'ward' ? 25 : 2, seconds: id === 'ward' ? 120 : 5
    }));
    for (let i = 2; i <= 8; i++) {
      state.party.push({
        ...state.party[0],
        id: i,
        x: i * 3 - 15,
        z: 51,
        hp: i === 4 ? 15 : 78,
        mp: (i - 2) * 5,
        alias: ['Fenn', 'Rosalind', '星のミラ', 'Sable', 'Nell', 'Rowan', 'Wilhelmina Marsh'][i - 2]
      });
      state.looks.push({ ...state.looks[0], id: i });
    }
    state.me.extra = { total: 1, seconds: 86400 };
    state.loot.open = [
      {
        id: 'test-lot',
        lot: 3,
        item: 'hide',
        source: 'Tuft hare',
        seconds: 42,
        choices: [
          { id: state.me.id, roll: null },
          { id: 2, roll: null }
        ]
      }
    ];
    await route.fulfill({ response, json: state });
  });
  await page.locator('#quiet').tap();
  await page.locator('#pace').waitFor();
  await page.locator('#overflow-warning').waitFor();
  await page.locator('#loot-jump').waitFor();
  await page.locator('#companions .wounded').waitFor();
  assert.equal(await page.locator('#companions .companion').count(), 7);
  assert.equal(await page.locator('#companions .wounded').innerText(), 'HP 15');
  for (const [width, height] of [
    [320, 568],
    [320, 640],
    [360, 740],
    [390, 844],
    [414, 896],
    [568, 320],
    [640, 360],
    [667, 375],
    [844, 390],
    [768, 1024],
    [1024, 768]
  ]) {
    await page.setViewportSize({ width, height });
    const conflicts = await page.evaluate(async () => {
      await new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      });
      const ids = [
        'stick',
        'hotbar',
        'touch',
        'commands',
        'overflow-warning',
        'character',
        'status-bar',
        'foe',
        'pace',
        'companions',
        'location',
        'tools'
      ];
      const boxes = ids.map((id) => document.getElementById(id).getBoundingClientRect());
      const errors = [];
      for (const [i, rect] of boxes.entries()) {
        if (
          !rect.width ||
          rect.left < 0 ||
          rect.right > innerWidth + 1 ||
          rect.top < 0 ||
          rect.bottom > innerHeight + 1
        )
          errors.push(ids[i]);
        for (let j = 0; j < i; j++) {
          const other = boxes[j];
          if (
            rect.left < other.right - 1 &&
            rect.right > other.left + 1 &&
            rect.top < other.bottom - 1 &&
            rect.bottom > other.top + 1
          )
            errors.push(ids[j] + ' and ' + ids[i]);
        }
      }
      return errors;
    });
    if (captures) await page.screenshot({ path: join(captures, width + 'x' + height + '.png') });
    assert.deepEqual(conflicts, [], 'Controls clipped or covered at ' + width + '×' + height + ': ' + conflicts);
  }
  await page.locator('#status-bar').tap();
  await page.locator('#active-effects [data-effect="poison"]').waitFor();
  assert.equal(await page.locator('#active-effects [data-effect]').count(), 6);
  await page.locator('#close').tap();
  await page.locator('#overflow-warning').tap();
  await page.locator('#storage-page').waitFor();
  assert.match(await page.locator('#extra-space').innerText(), /Return home/);
}

async function check() {
  const server = app.listen(0, '127.0.0.1');
  let browser;
  try {
    await once(server, 'listening');
    browser = await launch();
    const page = await browser.newPage({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(40000);
    const errors = [];
    let atlases = 0;
    page.on('request', (r) => {
      if (r.url().endsWith('/assets/sea-of-hours.svg')) atlases++;
    });
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (response) => {
      if (!response.ok()) errors.push(response.status() + ' ' + response.url());
    });
    const session = await page.context().newCDPSession(page);
    const touch = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
    const point = (x, y, id = 1) => ({ x, y, id });
    const tap = (selector) => page.locator(selector).tap();
    await page.goto('http://127.0.0.1:' + server.address().port + '/bellward/');
    await page.locator('#stick').waitFor();
    await page.evaluate(() => {
      window.activations = [];
      document.getElementById('hud').addEventListener('click', (event) => {
        const button = event.target.closest('button');
        if (button) window.activations.push(button.id);
      });
    });
    await tap('#interact');
    await page.locator('#quest').filter({ hasText: 'Defeat two tuft hares' }).waitFor();

    const marker = page.locator('#labels .marker').filter({ hasText: 'Sela' });
    await marker.waitFor();
    const original = (await marker.boundingBox()).x;
    await touch('touchStart', point(153, 402), point(237, 402, 2));
    await touch('touchMove', point(118, 402), point(272, 402, 2));
    await touch('touchEnd');
    await page.waitForFunction(
      (x) => document.querySelector('#labels .active')?.getBoundingClientRect().x > x + 15,
      original
    );
    assert.equal(await page.evaluate(() => visualViewport.scale), 1);
    await touch('touchStart', point(33, 420));
    await touch('touchMove', point(347, 420));
    await touch('touchEnd');
    const bearing = () => page.locator('#north').textContent();
    await page.waitForFunction(() => document.getElementById('north').textContent === 'E');
    await tap('#reset');
    await page.waitForFunction(
      (x) => Math.abs(document.querySelector('#labels .active')?.getBoundingClientRect().x - x) < 3,
      original
    );
    assert.equal(await bearing(), 'N');

    const stick = await page.locator('#stick').boundingBox();
    const x = stick.x + stick.width / 2,
      y = stick.y + stick.height / 2;
    const walk = await page.locator('#quiet').boundingBox();
    const thumb = point(walk.x + walk.width / 2, walk.y + walk.height / 2, 2);
    // Drag off a button to cancel, then tap it with the stick held.
    await touch('touchStart', thumb);
    await touch('touchMove', point(183, 375, 2));
    await touch('touchEnd');
    await touch('touchStart', point(x, y));
    await touch('touchStart', point(x, y), thumb);
    await touch('touchEnd');
    await page.locator('#pace').waitFor();
    await tap('#quiet');
    await page.locator('#pace').waitFor({ state: 'hidden' });
    assert.deepEqual(await page.evaluate(() => window.activations), ['interact', 'reset', 'quiet', 'quiet']);
    await touch('touchStart', point(x, y));
    await touch('touchMove', point(x, y - 43));
    await page.locator('#place').filter({ hasText: 'Linnet Downs' }).waitFor();
    await touch('touchEnd');
    const idle = await page.waitForRequest(
      (request) => request.url().endsWith('/play') && request.postDataJSON().z === 0
    );
    assert.equal(idle.postDataJSON().x, 0);
    await tap('#next');
    await page.locator('#foe').waitFor();
    await tap('#pack');
    await page.locator('#items').waitFor();
    await page.setViewportSize({ width: 844, height: 390 });
    await tap('#pages [data-panel="map-page"]');
    await page.locator('#map-title').filter({ hasText: 'Linnet Downs' }).waitFor();
    assert.ok(await page.locator('#kit').evaluate((node) => node.scrollWidth <= node.clientWidth + 1));
    const charts = process.argv.includes('--capture') ? mkdtempSync(join(tmpdir(), 'bellward-atlas-')) : null;
    if (charts) process.stdout.write('Atlas captures in ' + charts + '\n');
    assert.equal(atlases, 0, 'The local map should not request the atlas');
    await tap('#world-chart');
    await page.waitForFunction(() => document.querySelector('#atlas-sheet').naturalWidth === 4400);
    assert.ok(await page.locator('#kit').evaluate((node) => node.scrollWidth <= node.clientWidth + 1));
    await tap('#atlas-road');
    await page.waitForFunction(() => parseFloat(document.querySelector('#atlas-sheet').style.width) > 200);
    assert.ok(await page.locator('#atlas-key').evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight));
    if (charts) await page.screenshot({ path: join(charts, 'landscape.png') });
    await page.setViewportSize({ width: 375, height: 740 });
    await tap('#atlas-fit');
    const view = page.locator('#atlas-view');
    await view.scrollIntoViewIfNeeded();
    const rect = await view.boundingBox();
    assert.ok(rect.width > 250 && rect.x > 0 && rect.x + rect.width < 375);
    const middle = Math.round(rect.x + rect.width / 2),
      row = Math.round(rect.y + rect.height / 2);
    await touch('touchStart', point(middle - 36, row), point(middle + 36, row, 2));
    await touch('touchMove', point(middle - 80, row), point(middle + 80, row, 2));
    await page.waitForFunction(() => parseFloat(document.querySelector('#atlas-sheet').style.width) > 150);
    // Slide the midpoint without changing the distance between the fingers.
    const position = () => page.locator('#atlas-marker').evaluate((m) => parseFloat(m.style.left));
    const start = await position();
    await touch('touchMove', point(middle - 42, row), point(middle + 118, row, 2));
    await touch('touchEnd');
    assert.ok(Math.abs((((await position()) - start) * rect.width) / 100 - 38) < 2);
    await page.evaluate(() => {
      window.atlasTaps = [];
      document.getElementById('atlas-tools').addEventListener('click', (e) => window.atlasTaps.push(e.target.id));
    });
    await tap('#atlas-here');
    assert.ok(Math.abs((await position()) - 50) < 0.5);
    await touch('touchStart', point(middle, row));
    await touch('touchMove', point(middle + 69, row));
    await touch('touchEnd');
    assert.ok((await position()) > 60);
    await tap('#atlas-here');
    await page.locator('#atlas-locator').filter({ hasText: 'Linnet Downs' }).waitFor();
    await page.waitForFunction(
      () => Math.abs(parseFloat(document.querySelector('#atlas-marker').style.left) - 50) < 0.5,
      undefined,
      { timeout: 3000 }
    );
    assert.deepEqual(await page.evaluate(() => window.atlasTaps), ['atlas-here', 'atlas-here']);
    if (charts) await page.screenshot({ path: join(charts, 'portrait.png') });
    await tap('#local-chart');
    await page.locator('#map').waitFor();
    assert.equal(atlases, 1, 'One chart covers every zoom and orientation');
    if (charts) await page.screenshot({ path: join(charts, 'field.png') });
    assert.ok(await page.locator('#kit').evaluate((node) => node.scrollWidth <= node.clientWidth + 1));
    await tap('#close');
    await crowdedControls(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    await new Promise((resolve) => {
      server.close(resolve);
    });
  }
}
check().catch((error) => {
  process.stderr.write(error.stack + '\n');
  process.exitCode = 1;
});
