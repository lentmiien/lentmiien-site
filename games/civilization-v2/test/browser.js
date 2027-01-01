// Real pointer, keyboard and touch input, including a reload between orientations.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium, webkit } = require('playwright');

const url = pathToFileURL(require.resolve('../index.html')).href;
const errors = [];

async function open(browser, viewport, mobile = false) {
  const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
  page.setDefaultTimeout(4000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('requestfailed', req => errors.push(req.url()));
  await page.goto(url);
  await page.waitForFunction(() => ['terrainAtlas', 'unitAtlas', 'cityAtlas', 'resources']
    .every(name => Civ.render[name]?.naturalWidth));
  return page;
}

async function desktop(browser) {
  const page = await open(browser, { width: 1280, height: 800 });
  const state = () => page.evaluate(() => {
    const p = Civ.state.civs[0], c = p.cities[0];
    return [p.plan.research, p.plan.production, p.plan.goal, p.currentTech, c.queue, c.focus, c.delegated];
  });
  await page.selectOption('#approach', 'knowledge');
  await page.click('#btn-start');
  assert.deepEqual(await state(), ['knowledge', 'knowledge', null, 'writing', 'building:monument', null, true]);
  await page.keyboard.press('p');
  await page.selectOption('#production', 'trade');
  await page.selectOption('#study', 'growth');
  assert.match(await page.innerText('#forecast'), /Pottery.*Irrigation/);
  await page.click('#plan-cancel');
  assert.equal((await state())[0], 'knowledge');
  await page.keyboard.press('r');
  assert.equal(await page.locator('.node').count(), 61);
  await page.selectOption('#tree-style', 'growth');
  assert(await page.isVisible('#research'));
  assert.equal((await state())[3], 'pottery');
  await page.selectOption('#browse-tech', 'ironworking');
  assert.equal(await page.locator('.node.ancestor').count(), 2);
  await page.click('#set-goal');
  assert.deepEqual((await state()).slice(2, 4), ['ironworking', 'mining']);
  await page.click('#btn-plan');
  await page.selectOption('#study', 'defense');
  await page.selectOption('#production', 'defense');
  assert.match(await page.innerText('#forecast'), /Mining.*Bronze Working.*Iron Working/);
  await page.click('#apply-plan');
  assert.deepEqual(await state(), ['defense', 'defense', 'ironworking', 'mining', 'building:wall', null, true]);
  await page.click('#btn-research');
  await page.click('#release-goal');
  assert.deepEqual((await state()).slice(2, 4), [null, 'archery']);
  await page.click('#open-tree');
  await page.selectOption('#next-tech', 'writing');
  await page.click('#start-research');
  await page.click('[data-project]');
  await page.selectOption('#city-focus', 'knowledge');
  await page.click('.catalog summary');
  await page.click('[data-build="unit:warrior"]');
  assert.deepEqual(await state(), ['defense', 'defense', 'writing', 'writing', 'unit:warrior', 'knowledge', false]);
  await page.evaluate(() => {
    const p = Civ.state.civs[0];
    p.sciProgress = Civ.TECH_BY_ID.writing.cost - 1;
    p.cities[0].progress = Civ.UNIT_TYPES.warrior.cost - 1;
  });
  await page.click('#btn-endturn');
  const after = await state();
  assert.deepEqual(after.slice(0, 4), ['defense', 'defense', null, 'archery']);
  assert.equal(after[4], 'building:library');
  assert.equal(after[6], true);
  assert.match(await page.innerText('#selbox'), /discovers Writing/);
  assert.match(await page.innerText('#selbox'), /finishes a Warrior/);
  await page.click('[data-cycle=city]');
  await page.click('.catalog summary');
  await page.click('[data-build="unit:settler"]');
  await page.click('[data-act=delegate]');
  assert.equal((await state())[4], 'building:library');
  await page.close();
}

async function phone(browser) {
  const page = await open(browser, { width: 390, height: 844 }, true);
  const tap = selector => page.tap(selector);
  const slot = label => tap('[aria-label="' + label + '"]');
  const map = page.locator('#map');
  await page.evaluate(() => localStorage.setItem('lentmiien.civilization.slot.1', 'v1 untouched'));
  await page.selectOption('#approach', 'manual');
  await tap('#world-options summary');
  await page.fill('#seed', '777');
  await page.selectOption('#mapsize', '64');
  await page.selectOption('#aicount', '6');
  await tap('#btn-start');
  assert((await map.boundingBox()).height > 660);
  assert.equal(await page.textContent('[data-cycle=idle] span'), '1');
  await tap('[data-cycle=idle]');
  await page.selectOption('#city-focus', 'defense');
  await tap('.catalog summary');
  await tap('[data-build="unit:warrior"]');
  assert(await page.isDisabled('[data-cycle=idle]'));
  await tap('#btn-plan');
  await page.selectOption('#study', 'trade');
  await page.selectOption('#production', 'growth');
  await tap('#apply-plan');
  await tap('#btn-research');
  await page.selectOption('#browse-tech', 'computers');
  await tap('#set-goal');
  await tap('[data-cycle=unit]');
  await tap('#btn-selection');
  await tap('[data-act=hold]');
  await tap('[data-cycle=ready]');
  await tap('#btn-selection');
  await tap('[data-act=explore]');
  assert.equal(await page.textContent('[data-cycle=ready] span'), '1');
  await tap('#btn-world');
  const chart = await page.locator('#world').boundingBox();
  await page.touchscreen.tap(chart.x + chart.width / 4, chart.y + chart.height / 4);
  assert(await page.evaluate(() => {
    const r = Civ.render;
    const center = r.screenToTile(r.width / 2, r.height / 2);
    return Math.abs(center.x - 16) <= 1 && Math.abs(center.y - 16) <= 1 &&
      Civ.state.civs[0].units.every(u => !u.moved);
  }));
  await tap('#btn-world');
  await tap('#home');
  await tap('#in');
  const zoom = await page.evaluate(() => Civ.render.cam.zoom);
  assert(zoom > 1.5);
  await tap('#btn-empire');
  await tap('#btn-saves');
  await slot('Save slot 1');
  assert.match(await page.innerText('#save-status'), /Saved turn 1/);
  await page.reload();
  await page.setViewportSize({ width: 844, height: 390 });
  await tap('#btn-resume');
  await slot('Load slot 1');
  assert((await map.boundingBox()).height > 270);
  const saved = await page.evaluate(() => {
    const p = Civ.state.civs[0], c = p.cities[0];
    return [p.plan, c.focus, c.queue, c.delegated, p.units[0].order, p.units[1].order,
      p.units[1].id === Civ.state.selected.id, Civ.render.cam.zoom, localStorage.getItem('lentmiien.civilization.slot.1')];
  });
  assert.deepEqual(saved, [{ research: 'trade', production: 'growth', goal: 'computers' },
    'defense', 'unit:warrior', false, 'hold', 'explore', true, zoom, 'v1 untouched']);
  await tap('#btn-endturn');
  assert.equal(await page.textContent('[data-cycle=ready] span'), '1');
  await tap('[data-cycle=unit]');
  await tap('#btn-selection');
  await tap('[data-act=hold]');
  assert.equal(await page.textContent('[data-cycle=ready] span'), '2');
  await tap('[data-cycle=unit]');
  // Moving an exploring unit by hand takes back control immediately.
  const point = await page.evaluate(() => {
    const r = Civ.render, rect = r.canvas.getBoundingClientRect();
    const [x, y] = [...Civ.state.reachable][0].split(',').map(Number);
    const size = r.baseTile * r.cam.zoom;
    return [rect.x + size * (x + .5) - r.cam.x, rect.y + size * (y + .5) - r.cam.y];
  });
  await page.touchscreen.tap(...point);
  assert(await page.evaluate(() => {
    const u = Civ.state.civs[0].units[1];
    return u.moved && !u.order;
  }));
  await page.evaluate(() => {
    const base = 'lentmiien.civilization.v2.slot.';
    const bad = JSON.parse(localStorage.getItem(base + 1));
    bad.state.civs[0].plan.research = '__proto__';
    localStorage.setItem(base + 2, JSON.stringify(bad));
    bad.state.civs[0].plan.research = 'trade';
    bad.state.civs[0].plan.goal = 'unknown';
    localStorage.setItem(base + 3, JSON.stringify(bad));
  });
  await tap('#btn-empire');
  await tap('#btn-saves');
  assert.equal(await page.locator('#slots section:has-text("Damaged")').count(), 2);
  assert.equal(await page.locator('#slots [aria-label^="Load"]').count(), 1);
  await page.close();
}

async function settlement(browser) {
  const page = await open(browser, { width: 390, height: 844 }, true);
  await page.selectOption('#approach', 'growth');
  await page.tap('#world-options summary');
  await page.fill('#seed', '777');
  await page.tap('#btn-start');
  await page.evaluate(() => {
    const p = Civ.state.civs[0], u = p.units[0];
    Object.assign(u, { x: 5, y: 5 });
    for (let y = 2; y <= 8; y++) for (let x = 2; x <= 8; x++) {
      Object.assign(Civ.tileAt(x, y), { terrain: 'grassland', resource: null });
      p.explored[Civ.idx(x, y)] = true;
    }
    Civ.tileAt(8, 5).resource = 'wheat';
  });
  await page.tap('[data-cycle=ready]');
  await page.tap('#btn-selection');
  await page.tap('[data-act=site]');
  assert.deepEqual(await page.evaluate(() => {
    const p = Civ.state.civs[0];
    return [p.units[0].x, p.units[0].moved, p.cities.length];
  }), [7, true, 1]);
  await page.tap('#btn-selection');
  await page.tap('[data-act=found]');
  assert.match(await page.innerText('#site-info'), /Wheat.*\+2 food/);
  await page.tap('#cancel-found');
  assert.equal(await page.evaluate(() => Civ.state.civs[0].cities.length), 1);
  await page.tap('[data-act=found]');
  await page.tap('#confirm-found');
  assert.equal(await page.evaluate(() => Civ.state.civs[0].cities[1].queue), 'unit:settler');
  await page.close();
}

async function layouts(browser) {
  for (const [width, height] of [[320, 568], [568, 320], [1024, 768], [1025, 700]]) {
    const page = await open(browser, { width, height }, true);
    for (const selector of ['#overlay .dialog', '#topbar', '#commands', '#plan', '#tree-tools', '#research header']) {
      if (selector === '#topbar') await page.tap('#btn-start');
      if (selector === '#plan') await page.tap('#btn-plan');
      if (selector === '#tree-tools') {
        await page.tap('#apply-plan');
        await page.tap('#btn-research');
      }
      const overflow = await page.locator(selector).evaluate(el => el.scrollWidth - el.clientWidth);
      assert(overflow <= 1, selector + ' overflowed by ' + overflow + 'px at ' + width);
    }
    await page.selectOption('#tree-style', 'defense');
    await page.selectOption('#browse-tech', 'nuclear');
    await page.tap('#set-goal');
    assert.equal(await page.evaluate(() => Civ.state.civs[0].plan.goal), 'nuclear');
    await page.close();
  }
}

(async () => {
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const browser = await engine.launch();
  try {
    await desktop(browser);
    await phone(browser);
    await settlement(browser);
    await layouts(browser);
    assert.deepEqual(errors, []);
    console.log('Desktop, phone, research, production, unit orders and isolated save checks passed');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
