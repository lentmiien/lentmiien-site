/* Real touch dispatch in headless Chromium. Run with node test/mobile.js. */
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

async function run(browser) {
  const page = await browser.newPage({
    isMobile: true, hasTouch: true, deviceScaleFactor: 3,
    viewport: { width: 390, height: 844 },
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(4500);
  await page.goto(pathToFileURL(require.resolve('../index.html')).href);
  await page.fill('#seed', '777');
  await page.tap('#btn-start');
  const map = page.locator('#map');
  const tap = selector => page.tap(selector);
  const box = await map.boundingBox();
  assert.equal(box.width, 390);
  assert(box.height > 660);
  const x = box.width / 2, y = box.y + box.height / 2;
  const selection = () => page.evaluate(() => Civ.state.selected?.id);
  const position = () => page.evaluate(() => {
    const r = Civ.render;
    return r.screenToTile(r.width / 2, r.height / 2);
  });
  const center = await position();
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await touch('touchStart', { x, y });
  await page.waitForSelector('#tooltip');
  await touch('touchEnd');
  assert.equal(await selection(), undefined, 'long press does not move/select');
  await touch('touchStart', { x: x - 40, y }, { x: x + 40, y });
  await touch('touchMove', { x: x - 64, y }, { x: x + 64, y });
  await touch('touchEnd');
  assert(await page.evaluate(() => Civ.render.cam.zoom > 2));
  assert.deepEqual(await position(), center);
  await touch('touchStart', { x, y });
  await touch('touchMove', { x: x + 100, y });
  // Pause before lifting so Chromium does not classify this as a fling.
  await page.waitForTimeout(200);
  await touch('touchEnd');
  assert.notDeepEqual(await position(), center);
  assert.equal(await selection(), undefined, 'pan and pinch do not select');

  await tap('[data-cycle=ready]');
  await page.waitForFunction(() => Civ.state.selected);
  const settler = await selection();
  assert.deepEqual(await position(), center);
  await page.touchscreen.tap(x, y);
  await tap('[data-act=found]');
  assert.equal(await page.isVisible('#confirm-found'), false, 'invalid site');
  await tap('#cancel-found');
  await tap('#btn-selection');
  const dest = await page.evaluate(() => {
    const [tx, ty] = [...Civ.state.reachable][0].split(',').map(Number);
    const r = Civ.render, size = r.baseTile * r.cam.zoom;
    return { tx, ty, x: (tx + 0.5) * size - r.cam.x, y: (ty + 0.5) * size - r.cam.y };
  });
  await page.touchscreen.tap(dest.x, dest.y + box.y);
  assert.deepEqual(await page.evaluate(() => {
    const u = Civ.unitById(Civ.state.selected.id);
    return [u.x, u.y, u.moved];
  }), [dest.tx, dest.ty, true]);
  await tap('[data-cycle=ready]');
  assert.notEqual(await selection(), settler);
  await tap('#btn-selection');
  await tap('[data-act=skip]');
  assert.equal(await page.textContent('[data-cycle=ready] span'), '1');
  await tap('[data-cycle=idle]');
  await tap('[data-build="unit:warrior"]');
  assert(await page.isDisabled('[data-cycle=idle]'));
  await tap('#btn-endturn');
  assert.equal(await page.textContent('[data-cycle=ready] span'), '3');

  await page.evaluate(() => {
    const u = Civ.state.civs[0].units[0];
    Object.assign(u, { x: 3, y: 3 });
    for (let j = 2; j < 5; j++) for (let i = 2; i < 5; i++) {
      Object.assign(Civ.tileAt(i, j), { terrain: 'grassland', resource: null });
      Civ.state.civs[0].explored[Civ.idx(i, j)] = true;
    }
    Civ.tileAt(3, 3).resource = 'gold';
    Object.assign(Civ.tileAt(4, 4), { terrain: 'ocean', resource: 'fish' });
  });
  await tap('[data-cycle=unit]');
  await tap('#btn-selection');
  await tap('[data-act=found]');
  const info = await page.innerText('#site-info');
  assert.match(info, /Gold.*\+2 gold/);
  assert.match(info, /Fish.*\+2 food/);
  assert.match(info, /19 food · 9 shields · 1 science · 2 gold/);
  await tap('#cancel-found');
  assert.equal(await selection(), settler);
  await tap('[data-act=found]');
  await tap('#confirm-found');
  const founded = await selection();
  assert.equal(await page.textContent('[data-cycle=city] span'), '2');
  await tap('[data-cycle=city]');
  assert.notEqual(await selection(), founded);
  await tap('[data-cycle=idle]');
  assert.equal(await selection(), founded);
  await tap('#btn-selection');

  await tap('#btn-research');
  assert.equal(await page.locator('.node').count(), 61);
  assert.equal(await page.locator('#tree-map path').count(),
    await page.evaluate(() => Civ.TECHS.reduce((n, t) => n + t.req.length, 0)));
  await tap('#tree-overview');
  assert(await page.evaluate(() => {
    const map = document.getElementById('tree-map').getBoundingClientRect();
    const view = document.getElementById('tree-scroll').getBoundingClientRect();
    return map.width <= view.width + 1 && map.height <= view.height + 1;
  }));
  await page.selectOption('#browse-tech', 'satellites');
  assert.equal(await page.isVisible('#start-research'), false);
  assert.match(await page.innerText('#tech-detail'), /Computers.*Rocketry/s);
  await page.focus('#tree-scroll');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => Civ.state.turn), 1);
  await page.selectOption('#next-tech', 'writing');
  await tap('#start-research');
  assert.equal(await page.evaluate(() => Civ.state.civs[0].currentTech), 'writing');
  await page.evaluate(() => { Civ.state.civs[0].sciProgress = 274; });
  await tap('#btn-endturn');
  await tap('#btn-research');
  assert(await page.isVisible('.node.known[data-tech=writing]'));
  assert(await page.isVisible('.node.available[data-tech=law]'));
  await tap('#close-tree');

  const before = await position();
  for (const [width, height] of [[844, 390], [568, 320], [320, 568], [667, 375]]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(w => Civ.render.width === w, width);
    assert.deepEqual(await position(), before);
    const bounds = await map.boundingBox();
    assert(bounds.height > height * 0.65);
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    await tap('#btn-empire');
    await tap('#btn-help');
    await tap('#help-close');
    await tap('#rightpanel .back');
    await tap('#btn-research');
    await page.selectOption('#next-tech', 'law');
    await tap('#close-tree');
  }
  assert.deepEqual(errors, []);
  console.log('Touch, rotation, navigation, founding and technology viewer passed');
}

(async () => {
  const browser = await chromium.launch();
  try { await run(browser); } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
