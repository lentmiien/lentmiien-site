/* Optional actual WebGL/UI checks. No production test hooks; fixture instrumentation lives here only. */
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const sharp = require('sharp');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.ISLAND_URL || 'http://127.0.0.1:8765/';
const output = process.env.ISLAND_SCREENSHOT_DIR || path.join(__dirname, '../docs/validation');
fs.mkdirSync(output, { recursive: true });
const checks = [];
const check = (name, condition) => {
  assert.ok(condition, name);
  checks.push(name);
};
(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
      deviceScaleFactor: 1,
    });
    const errors = [];
    const requests = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error' && msg.text().includes('THREE')) errors.push(msg.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => requests.push(r.url()));
    await page.addInitScript(() => {
      Object.defineProperty(window, 'IslandSimulation', {
        configurable: true,
        set(value) {
          const Original = value.Simulation;
          value.Simulation = class extends Original {
            constructor(...args) {
              super(...args);
              window.__driveFixture = this;
            }
          };
          Object.defineProperty(window, 'IslandSimulation', { value, configurable: true });
        },
      });
    });
    await page.goto(base);
    await page.locator('#start:enabled').waitFor({ timeout: 60000 });
    check('WebGL island loads', await page.locator('#failure').isHidden());
    await page.screenshot({ path: path.join(output, '01-selection.png') });
    const easy = page.locator('#easyMode');
    const speed = page.locator('[data-car="rover"] .car-speed');
    check('Easy mode is selected by default', await easy.isChecked());
    check('Cards show easy speeds', (await speed.innerText()) === '67 km/h');
    await easy.uncheck();
    check('Cards show original speeds', (await speed.innerText()) === '79 km/h');
    await page.locator('[data-car="sport"]').click();
    check(
      'Car selection updates',
      (await page.locator('[data-car="sport"]').getAttribute('aria-pressed')) === 'true'
    );
    await page.locator('#welcome').click();
    await page.waitForFunction(() => !document.querySelector('#audioCaption').hidden);
    check(
      'Local narration decodes',
      await page.evaluate(async () => {
        const audio = new Audio('assets/audio/welcome.wav');
        await new Promise((yes, no) => {
          audio.onloadedmetadata = yes;
          audio.onerror = no;
          audio.load();
        });
        return audio.duration > 8.8 && audio.duration < 8.9;
      })
    );
    await page.locator('[data-car="prism"]').click();
    await page.locator('#start').click();
    check(
      'Selected Prism GT starts with its driving profile',
      await page.evaluate(() => window.__driveFixture.car.id === 'prism' && !window.__driveFixture.easy)
    );
    await page.locator('#wayfinding').click();
    await page.getByRole('button', { name: /Skywatch/ }).click();
    await page.locator('#closeMap').click();
    check(
      'Selected route shows first turn',
      (await page.locator('#waypoint').innerText()).includes('Right in 45 m')
    );
    await page.waitForTimeout(800);
    const townShot = await page.screenshot({ path: path.join(output, '02-town-drive.png') });
    const pixels = await sharp(townShot).removeAlpha().raw().toBuffer();
    let black = 0;
    for (let i = 0; i < pixels.length; i += 3)
      if (Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) < 8) black++;
    check(
      'Terrain renders with visible colour instead of a black texture',
      black / (pixels.length / 3) < 0.15
    );
    await page.keyboard.down('ArrowUp');
    await page.waitForFunction(() => Number(document.querySelector('#speed').textContent) > 5);
    await page.keyboard.up('ArrowUp');
    check('Keyboard accelerates car', Number(await page.locator('#speed').innerText()) > 5);
    check(
      'Clean distance accumulates',
      await page.evaluate(() => window.__driveFixture.state.clean > 0)
    );
    await page.keyboard.press('KeyP');
    const paused = await page.evaluate(() => window.__driveFixture.state.elapsed);
    await page.waitForTimeout(300);
    check(
      'Pause freezes simulation',
      (await page.evaluate(() => window.__driveFixture.state.elapsed)) === paused
    );
    await page.locator('#help').click();
    await page.keyboard.press('KeyP');
    await page.waitForTimeout(150);
    check(
      'Pause shortcut cannot resume behind the help modal',
      await page.evaluate(() => window.__driveFixture.state.paused)
    );
    check(
      'Help displays scoring rule',
      (await page.locator('#helpDialog').innerText()).includes('5 per collision')
    );
    await page.locator('#closeHelp').click();
    await page.locator('#pauseMap').click();
    await page.screenshot({ path: path.join(output, '03-island-map.png') });
    await page.locator('#closeMap').click();
    await page.locator('#resume').click();
    // Start a controlled braking pass on the harbour straight.
    await page.evaluate(() => {
      const sim = window.__driveFixture;
      Object.assign(sim.state, sim.world.spawn, { speed: 32, vx: 0, vz: -32 });
    });
    await page.keyboard.down('Space');
    await page.waitForFunction(
      () => window.__driveFixture.state.braking && window.__driveFixture.state.speed < 22
    );
    await page.screenshot({ path: path.join(output, 'braking.png') });
    await page.keyboard.up('Space');
    check('Brake slows the car', await page.evaluate(() => window.__driveFixture.state.speed < 22));
    // Move the instrumented instance to an actual authored highland road to inspect terrain/camera.
    await page.evaluate(() => {
      const sim = window.__driveFixture;
      const r = sim.world.roads.find((r) => r.name === 'North ridge');
      const a = r.points[Math.floor(r.points.length * 0.7)],
        b = r.points[Math.floor(r.points.length * 0.7) + 1];
      Object.assign(sim.state, {
        x: a.x,
        z: a.z,
        heading: Math.atan2(b.x - a.x, b.z - a.z),
        speed: 0,
        vx: 0,
        vz: 0,
      });
    });
    await page.waitForTimeout(1300);
    await page.screenshot({ path: path.join(output, '04-highland-drive.png') });
    await page.evaluate(() => {
      const sim = window.__driveFixture;
      const r = sim.world.roads[0];
      const a = r.points.find((p) => p.x > 790 && p.z > 0);
      const i = r.points.indexOf(a),
        b = r.points[i + 1];
      Object.assign(sim.state, {
        x: a.x,
        z: a.z,
        heading: Math.atan2(b.x - a.x, b.z - a.z),
        speed: 0,
        vx: 0,
        vz: 0,
      });
    });
    await page.waitForTimeout(1300);
    await page.screenshot({ path: path.join(output, '05-coast-drive.png') });
    await page.evaluate(() => {
      const sim = window.__driveFixture;
      const stop = sim.world.stops[1];
      Object.assign(sim.state, { x: stop.x, z: stop.z, speed: 0, vx: 0, vz: 0 });
    });
    await page.waitForFunction(() =>
      document.querySelector('#stopCount').textContent.startsWith('1 /')
    );
    await page.keyboard.press('KeyM');
    check('Map stamps the visited stop', await page.locator('#destinations .visited').isVisible());
    await page.getByRole('button', { name: /Free drive/ }).click();
    await page.locator('#closeMap').click();
    check('Free drive hides directions', await page.locator('#wayfinding').isHidden());
    await page.keyboard.press('KeyJ');
    await page.screenshot({ path: path.join(output, 'ramp.png') });
    check(
      'Ramp launches the selected car',
      await page.evaluate(() => {
        const sim = window.__driveFixture;
        for (let i = 0; i < 80 && sim.state.airTime < 0.9; i++) sim.update(0.1, { throttle: 1 });
        sim.pause(true);
        return sim.state.airborne && sim.state.y - sim.world.height(sim.state.x, sim.state.z) > 6;
      })
    );
    await page.waitForFunction(() => !document.querySelector('#flight').hidden);
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(output, 'jump.png') });
    await page.evaluate(() => {
      const sim = window.__driveFixture;
      sim.pause(false);
      for (let i = 0; i < 60 && sim.state.airborne; i++) sim.update(0.1);
    });
    check(
      'Landing records distance',
      await page.evaluate(() => window.__driveFixture.state.bestJump > 60)
    );
    await page.locator('#sound').click();
    await page.evaluate(() => {
      const sim = window.__driveFixture;
      const lamp = sim.world.obstacles.find((o) => o.type === 'lamp');
      sim.moveCar({ x: lamp.x, z: lamp.z - 5, heading: 0 });
      Object.assign(sim.state, { damage: 52, speed: 34, vz: 34 });
    });
    await page.waitForFunction(() => window.__driveFixture.broken.size === 1);
    check(
      'Impact updates damage',
      await page.evaluate(() => window.__driveFixture.state.damage > 52)
    );
    await page.screenshot({ path: path.join(output, 'impact.png') });
    await page.locator('#sound').click();
    await page.evaluate(() => {
      const sim = window.__driveFixture;
      const o = sim.world.obstacles.find((o) => o.type === 'crate');
      sim.moveCar({ x: o.x, z: o.z - 5, heading: 0 });
      Object.assign(sim.state, { damage: 96, speed: 40, vz: 40 });
    });
    await page.locator('#endDialog[open]').waitFor();
    check(
      'Wreck offers recovery',
      (await page.locator('#recoveryTitle').innerText()).includes('wrecked')
    );
    await page.screenshot({ path: path.join(output, 'wreck.png') });
    await page.locator('#respawn').click();
    check(
      'Fresh car keeps debris, visits and jump record',
      await page.evaluate(() => {
        const sim = window.__driveFixture;
        return (
          sim.broken.size >= 2 &&
          sim.state.damage === 0 &&
          sim.state.jumps === 1 &&
          sim.visited.size === 1 &&
          sim.state.onRoad
        );
      })
    );
    // Check the complete water -> summary -> restart UI using the real simulation.
    await page.evaluate(() => {
      const s = window.__driveFixture.state;
      s.x = 1230;
      s.z = 0;
      s.speed = 2;
      s.vx = 2;
      s.vz = 0;
    });
    await page.locator('#endDialog[open]').waitFor();
    check(
      'Water shows session summary',
      (await page.locator('#endStats').innerText()).includes('On-road distance')
    );
    await page.screenshot({ path: path.join(output, '06-water-summary.png') });
    await page.locator('#respawn').click();
    check(
      'Water recovery preserves smashed objects and stats',
      await page.evaluate(() => {
        const sim = window.__driveFixture;
        return (
          sim.broken.size >= 2 && sim.state.respawns === 2 && sim.state.onRoad && !sim.state.ended
        );
      })
    );
    await page.locator('#pause').click();
    await page.locator('#restart').click();
    check(
      'Restart clears distance and collisions',
      await page.evaluate(() => {
        const s = window.__driveFixture.state;
        return (
          window.__driveFixture.broken.size === 0 &&
          s.distance === 0 &&
          s.collisions === 0 &&
          s.collected === 0 &&
          !s.ended
        );
      })
    );
    check(
      'Restart clears the route and visits',
      (await page.locator('#stopCount').innerText()).startsWith('0 /') &&
        (await page.locator('#wayfinding').isVisible())
    );
    check('Restart keeps original handling', await page.evaluate(() => !window.__driveFixture.easy));
    await page.locator('#pause').click();
    await page.locator('#changeCar').click();
    await easy.check();
    await page.locator('#start').click();
    check('Easy mode starts with reduced speed', await page.evaluate(() => {
      const sim = window.__driveFixture;
      return sim.easy && sim.car.top === 48 * 0.85;
    }));
    // The second ramp faces east. It should appear above the car on the minimap
    // and to its right on the north-up island map.
    await page.locator('#ramps').click();
    await page.locator('#ramps').click();
    check(
      'Minimap shows the eastbound ramp straight ahead and north to the left',
      await page.evaluate(() => {
        const map = document.querySelector('#minimap');
        const centre = map.width / 2;
        const y = Math.round(centre - (86 * map.width) / 370);
        const ctx = map.getContext('2d');
        const ramp = ctx.getImageData(centre, y, 1, 1).data;
        const tip = ctx.getImageData(centre, centre - 6, 1, 1).data;
        const north = new DOMMatrix(getComputedStyle(document.querySelector('#northArrow')).transform);
        return ramp[0] > 240 && ramp[1] < 140 && tip.slice(0, 3).every((v) => v > 240) && north.c > 0.99;
      })
    );
    await page.locator('#minimapButton').click();
    check(
      'Island map keeps the car pointing east',
      await page.evaluate(() => {
        const map = document.querySelector('#bigMap');
        const { state, world } = window.__driveFixture;
        const x = Math.round(map.width * (0.5 + state.x / world.size));
        const y = Math.round(map.height * (0.5 + state.z / world.size));
        const tip = map.getContext('2d').getImageData(x + 8, y, 1, 1).data;
        return tip.slice(0, 3).every((v) => v > 240);
      })
    );
    await page.locator('#closeMap').click();
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    check('Focus loss pauses', await page.locator('#pauseDialog').isVisible());
    await page.locator('#resume').click();
    await page.locator('#sound').click();
    check(
      'Optional synthesized engine can be enabled',
      (await page.locator('#sound').getAttribute('aria-pressed')) === 'true'
    );
    check('No page script errors', errors.length === 0);
    check(
      'All requests stay local',
      requests.every((url) => url.startsWith(base))
    );
    // A required missing asset must produce a readable error.
    const missing = await browser.newPage();
    await missing.route('**/assets/images/terrain.png', (route) => route.abort());
    await missing.goto(base);
    await missing.locator('#failure:not([hidden])').waitFor();
    check('Missing texture fails visibly', await missing.locator('#failureMessage').isVisible());
    await missing.close();
    const noGL = await browser.newPage();
    await noGL.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return /webgl/.test(type) ? null : get.call(this, type, ...args);
      };
    });
    await noGL.goto(base);
    await noGL.locator('#failure:not([hidden])').waitFor();
    check('Missing WebGL fails visibly', await noGL.locator('#failureMessage').isVisible());
    await noGL.close();
    await page.close();
    // New contexts ensure touch/viewport behavior is checked independently.
    const mobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1,
    });
    const phone = await mobile.newPage();
    await phone.goto(base);
    await phone.locator('#start:enabled').waitFor({ timeout: 60000 });
    await phone.locator('[data-car="prism"]').tap();
    await phone.screenshot({ path: path.join(output, '07-mobile-selection.png') });
    await phone.locator('#start').click();
    await phone.locator('#mapButton').tap();
    await phone.getByRole('button', { name: /Old farm/ }).tap();
    await phone.screenshot({ path: path.join(output, 'mobile-map.png') });
    await phone.locator('#closeMap').tap();
    check(
      'Touch route selection',
      (await phone.locator('#wayDistance').textContent()).includes('Old farm')
    );
    check('Touch controls are visible', await phone.locator('#touchControls').isVisible());
    check(
      'Mobile has no horizontal overflow',
      await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    );
    const pedal = await phone.locator('[data-input="forward"]').boundingBox();
    const cdp = await mobile.newCDPSession(phone);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: pedal.x + pedal.width / 2, y: pedal.y + pedal.height / 2 }],
    });
    await phone.waitForFunction(
      () => Number(document.querySelector('#speed').textContent) > 5,
      {},
      { timeout: 10000 }
    );
    check(
      'Holding the touch accelerator moves the car',
      Number(await phone.locator('#speed').innerText()) > 5
    );
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check(
      'Touch release clears the pressed state',
      !((await phone.locator('[data-input="forward"]').getAttribute('class')) || '').includes(
        'pressed'
      )
    );
    check('Mobile game has no failure overlay', await phone.locator('#failure').isHidden());
    await phone.screenshot({ path: path.join(output, '08-mobile-drive.png') });
    await phone.locator('#ramps').tap();
    check(
      'Mobile jump shortcut lines up the car',
      (await phone.locator('#toast').innerText()).includes('Harbour flight')
    );
    await phone.locator('#pause').tap();
    check('Touch pause is usable', await phone.locator('#pauseDialog').isVisible());
    await mobile.close();
    fs.writeFileSync(
      path.join(output, 'browser-results.json'),
      JSON.stringify(
        {
          checks: checks.length,
          passed: checks,
          errors,
          renderer: 'Chromium / SwiftShader WebGL2',
          viewport: '1440 × 1000 and 390 × 844',
        },
        null,
        2
      ) + '\n'
    );
    console.log(JSON.stringify({ passed: checks.length, checks, errors }, null, 2));
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
