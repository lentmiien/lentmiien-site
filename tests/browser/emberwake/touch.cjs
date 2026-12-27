// Real router, socket, simulation and WebGL client. Keep this voyage in memory.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const State = require('../../../services/emberwake/state');
const { fixture } = require('./fixture.cjs');

async function until(test, reason) {
  const start = Date.now();
  while (!test()) {
    if (Date.now() - start > 5000) throw Error(reason);
    await new Promise(resolve => setTimeout(resolve, 25));
  }
}

async function run() {
  const host = await fixture({
    status: async () => ({ paused: false, savedAt: 0 }),
    acquire: async () => ({ data: State.initial(74621), revision: 0, until: Date.now() + 90000, paused: false }),
    save: async op => ({ revision: op.revision + 1, until: Date.now() + 90000, savedAt: Date.now() })
  });
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH,
      args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    });
    const context = await browser.newContext({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
    const login = await context.request.post(host.origin + '/_fixture/session/alice', {
      headers: { 'x-test-key': host.secret }
    });
    assert.equal(login.status(), 204);
    const page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(15000);
    const cdp = await context.newCDPSession(page);
    const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type: 'touch' + type, touchPoints });
    const tap = selector => page.locator(selector).tap();
    const center = async (selector, id = 1) => {
      const box = await page.locator(selector).boundingBox();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2, id };
    };
    const capture = async name => {
      if (process.env.EVIDENCE_DIR)
        await page.screenshot({ path: path.join(process.env.EVIDENCE_DIR, 'touch-' + name + '.jpg') });
    };
    await page.goto(host.origin + '/emberwake-online/');
    await tap('#joinGame');
    await page.locator('#panel').waitFor({ timeout: 40000 });
    const game = host.room.sea.online.get(host.users.alice._id), { player, hotbar } = game.state;
    // Supply two items. The natural spawn faces a nearby sand wall.
    Object.assign(game.state.inventory, { chest: 1, chair: 1 });
    hotbar[1] = 'chest';
    hotbar[2] = 'chair';
    await tap('#resume');
    await page.locator('.hot[title="Cedar chest"]').waitFor();
    assert(!await page.evaluate(() => !!document.pointerLockElement));
    const stick = await center('#moveStick');
    await touch('Start', stick);
    await touch('Start', stick, await center('.hot:nth-child(2)', 2));
    await until(() => game.selected() === 'chest', 'second finger could not select a slot');
    await touch('End');
    await tap('#touchPlace');
    await page.locator('#targetLabel').filter({ hasText: 'Cedar chest' }).waitFor();
    assert.equal(game.state.stats.placed, 1);
    await capture('chest');
    await tap('#touchUse');
    await page.locator('#panelContent h3').filter({ hasText: 'Cedar chest' }).waitFor();
    await tap('#resume');
    await touch('Start', await center('#touchMine'));
    await until(() => game.state.stats.mined === 1 && game.state.inventory.chest === 1, 'held Mine did not recover the chest');
    await touch('End');
    await until(() => !game.inputMask, 'mining continued after release');
    await tap('.hot:nth-child(3)');
    await until(() => game.selected() === 'chair', 'chair was not selected');
    await tap('#touchPlace');
    await page.locator('#targetLabel').filter({ hasText: 'Rotate' }).waitFor();
    await tap('#touchRotate');
    await until(() => Object.values(game.state.facings).includes(1), 'chair did not turn');

    const { x, z, yaw, pitch } = player;
    const forward = { ...stick, y: stick.y - 35 }, look = { x: 280, y: 330, id: 2 };
    await touch('Start', stick);
    await touch('Move', forward);
    await touch('Start', forward, look);
    await touch('Move', forward, { ...look, x: 220, y: 360 });
    await until(() => Math.hypot(player.x - x, player.z - z) > .25 &&
      player.yaw > yaw && player.pitch < pitch, 'could not walk and look simultaneously');
    await touch('Cancel');
    await until(() => game.inputMask === 0, 'movement stuck after cancellation');
    await touch('Start', await center('#touchJump'));
    await until(() => game.inputMask === 16, 'Jump was not held');
    await touch('Start', await center('#touchJump'), await center('#menuButton', 2));
    await page.locator('#panel').waitFor();
    await touch('End');
    await until(() => game.inputMask === 0, 'field notes did not stop input');
    await tap('#resume');
    await tap('#menuButton');
    await page.getByRole('button', { name: 'Statues', exact: true }).tap();
    await page.getByRole('button', { name: 'Pin plan while building' }).tap();
    await tap('#resume');
    await page.getByRole('button', { name: 'Next row' }).tap();
    await page.locator('#blueprint').filter({ hasText: 'Row 2' }).waitFor();

    for (const [width, height] of [[320,568], [568,320], [667,375], [740,390], [800,600], [844,390], [820,1180], [1024,768]]) {
      await page.setViewportSize({ width, height });
      await page.waitForFunction(() => {
        const world = document.querySelector('#world');
        return world.clientWidth === innerWidth && world.clientHeight === innerHeight;
      });
      const blocked = await page.evaluate(() => {
        const controls = document.querySelectorAll('#hud button:not([hidden]), #moveStick, #crosshair');
        return Array.from(controls).filter(node => {
          const r = node.getBoundingClientRect();
          if (!r.width) return false;
          const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || r.top < 0 ||
            (node.id === 'crosshair' ? hit.id !== 'world' : !node.contains(hit));
        }).map(node => node.id || node.title || node.textContent);
      });
      assert.deepEqual(blocked, [], 'unreachable controls at ' + width + ' × ' + height);
      if (width === 844 || width === 820) await capture(width + 'x' + height);
    }
    await touch('Start', await center('#touchDive'));
    await until(() => game.inputMask === 64, 'Dive was not held after resizing');
    await touch('End');
    await until(() => game.inputMask === 0, 'Dive did not stop');

    // A fresh arrival snapshot replaces the game and renderer. No old hold
    // should survive, and the player must still be able to move without a mouse.
    const move = await center('#moveStick');
    await touch('Start', { ...move, y: move.y - 40 });
    await until(() => game.inputMask === 1, 'stick did not engage on tablet');
    host.room.sea.enterRealm(game, 'home');
    await page.waitForFunction(() => !document.querySelector('#moveStick span').style.transform);
    await touch('End');
    await until(() => game.inputMask === 0, 'arrival kept stale movement');
    await touch('Start', { ...move, x: move.x - 40 });
    await until(() => game.inputMask === 4, 'arrival required mouse capture');
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.locator('#panel').waitFor();
    await touch('End');
    await until(() => game.inputMask === 0, 'movement continued after blur');

    // Stage an Easy knockout with the notes open. The rescue must be tappable
    // inside the modal, even though the ordinary game controls are inert.
    game.state.difficulty = 'easy';
    game.state.inventory.berry = 1;
    player.health = 0;
    await tap('#panelRescue button');
    await until(() => player.health > 0 && !game.state.inventory.berry, 'rescue failed');
    assert.deepEqual(errors, []);
    console.log('Touch voyage passed on phone and tablet layouts.');
  } finally {
    await browser?.close();
    await host.close();
  }
}
run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
