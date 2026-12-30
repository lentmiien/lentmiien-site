const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

async function run(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(3500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(pathToFileURL(require.resolve('../index.html')).href);
  const tap = selector => page.tap(selector);
  const slot = label => tap('[aria-label="' + label + '"]');
  await page.fill('#seed', '777');
  await page.selectOption('#difficulty', 'hard');
  await page.selectOption('#mapsize', '64');
  await page.selectOption('#aicount', '6');
  await tap('#btn-start');
  await page.evaluate(() => {
    const s = Civ.state, p = s.civs[0], c = p.cities[0];
    for (let i = 0; i < 25; i++) Civ.endTurn();
    p.currentTech = 'writing';
    p.sciProgress = 123;
    c.queue = 'unit:warrior';
    c.progress = 15;
    p.techs.mining = p.techs.bronze = p.techs.ironworking = true;
    c.buildings.forge = true;
    Civ.claimWonder('pyramid', p);
    c.wonder = 'pyramid';
    Civ.buildRoad(p.units[0]);
    const ship = p.units[2];
    ship.type = 'ship';
    ship.x++;
    Civ.tileAt(ship.x, ship.y).terrain = 'ocean';
    Civ.board(p.units[1], ship);
    Civ.ui.refresh();
  });
  await tap('[data-cycle=ready]');
  await tap('#btn-empire');
  await tap('#btn-saves');
  await slot('Save slot 1');
  assert.match(await page.innerText('#save-status'), /Saved turn 26/);
  await slot('Save slot 2');
  await tap('#close-saves');
  await tap('#btn-endturn');
  await page.reload();
  await page.setViewportSize({ width: 844, height: 390 });
  await tap('#btn-resume');
  assert.match(await page.innerText('#slots'), /Turn 26.*hard/);
  await slot('Load slot 1');
  const state = await page.evaluate(() => {
    const s = Civ.state, p = s.civs[0], c = p.cities[0], ship = p.units[2];
    return [s.turn, s.seed, s.W, s.civs.length, Civ.ai.factor, p.currentTech, p.sciProgress,
      c.queue, c.progress, c.buildings.forge, Civ.wonderOwner('pyramid') === p, c.civ === p,
      Civ.tileAt(c.x, c.y).road, p.units[0].moved, Civ.passengerOf(ship) === p.units[1],
      s.selected.id === ship.id, s.reachable instanceof Set, Civ.render.cam.zoom];
  });
  assert.deepEqual(state, [25, 777, 64, 7, 1.15, 'writing', 123, 'unit:warrior', 15,
    true, true, true, true, true, true, true, true, 1.35]);
  const next = await page.evaluate(() => Civ.state.nextId);
  await tap('#btn-endturn');
  assert.equal(await page.evaluate(() => Civ.state.civs[0].units.at(-1).id), next);
  await page.evaluate(() => {
    const key = 'lentmiien.civilization.slot.';
    const bad = JSON.parse(localStorage.getItem(key + 1));
    bad.state.civs[0].cities[0].queue = 'building:unknown';
    localStorage.setItem(key + 3, JSON.stringify(bad));
  });
  await tap('#btn-empire');
  await tap('#btn-saves');
  assert.match(await page.innerText('#slots'), /Damaged/);
  assert.equal(await page.locator('[aria-label="Load slot 3"]').count(), 0);
  page.once('dialog', dialog => dialog.dismiss());
  await slot('Overwrite slot 1');
  assert.match(await page.innerText('#slots section:first-child'), /Turn 26/);
  page.once('dialog', dialog => dialog.accept());
  await slot('Overwrite slot 1');
  assert.match(await page.innerText('#slots section:first-child'), /Turn 27/);
  page.once('dialog', dialog => dialog.accept());
  await slot('Delete slot 3');
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); };
  });
  await slot('Save slot 3');
  assert.match(await page.innerText('#save-status'), /space/);
  assert.match(await page.innerText('#slots section:nth-child(2)'), /Turn 26/);
  assert.deepEqual(errors, []);
  console.log('Save, reload, resume, overwrite, delete, corruption and quota checks passed');
}

(async () => {
  const browser = await chromium.launch();
  try { await run(browser); } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
