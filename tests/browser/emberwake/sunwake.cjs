// A disposable home world with the real touch controls, client ray and socket.
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const D = require('../../../multiplayer/emberwake/js/data');
const State = require('../../../services/emberwake/state');
const { fixture } = require('./fixture.cjs');

(async () => {
  const data = State.initial(123);
  const host = await fixture({
    status: async () => ({ paused: false, savedAt: 0 }),
    acquire: async () => ({ data, revision: 0, until: Date.now() + 90000, paused: false }),
    save: async op => ({ revision: op.revision + 1, until: Date.now() + 90000, savedAt: Date.now() })
  });
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
      args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-compositing'] });
    const context = await browser.newContext({ isMobile: true, hasTouch: true, viewport: { width: 1180, height: 720 } });
    const login = await context.request.post(host.origin + '/_fixture/session/alice', { headers: { 'x-test-key': host.secret } });
    assert.equal(login.status(), 204);
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => { console.error(e); errors.push(e.message); });
    page.on('console', m => { if (m.type() === 'error') { errors.push(m.text()); console.error(m.text()); } });
    await page.route('**/js/boot.js', async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body: await response.text() +
        '\nwindow.qa={get game(){return game},get scene(){return renderer},sendInput};' });
    });
    const tap = selector => page.locator(selector).tap();
    await page.goto(host.origin + '/emberwake-online/');
    await tap('#joinGame');
    await tap('#resume');
    const sea = host.room.sea, g = sea.online.get(host.users.alice._id);
    async function stage(x, z, pitch) {
      Object.assign(g.state.player, { x: x + .5, y: g.world.top(x, z) + .01, z: z + .5 });
      g.resetMotion();
      await page.waitForFunction(([x, z]) => Math.hypot(qa.game.state.player.x - x, qa.game.state.player.z - z) < .2, [x + .5, z + .5]);
      await page.evaluate(pitch => {
        Object.assign(qa.game.state.player, { pitch, yaw: 0 });
        qa.sendInput(true);
      }, pitch);
      await page.waitForFunction(() => !qa.scene.queue.length && qa.scene.underworld.root.visible);
    }
    async function capture(name) {
      if (process.env.EVIDENCE_DIR) {
        if (name === 'sunwake-descent' || name === 'sunwake-night')
          await page.waitForFunction(() => !document.querySelector('#notice').textContent);
        await page.screenshot({ path: path.join(process.env.EVIDENCE_DIR, name + '.jpg'), quality: 90 });
      }
      console.log(name);
    }
    await tap('#menuButton');
    const tab = name => page.getByRole('button', { name, exact: true }).tap();
    await tab('Expedition');
    await page.getByText(/On Sunwake Cay, look for lanterns/).waitFor();
    await tab('Chart');
    await page.getByText(/Dormant arch · The Underworld Gate/).waitFor();
    await capture('sunwake-chart');
    await tab('Mark the Underworld stairs');
    await page.getByText('Waypoint · -145, 91', { exact: true }).waitFor();
    await tab('Clear waypoint');
    await tap('#resume');
    await stage(-145, 90, -.29);
    await capture('sunwake-descent');
    await stage(-145, 78, .22);
    await capture('sunwake-gate');
    await stage(-145, 70, .36);
    await page.waitForFunction(() => document.querySelector('#targetLabel').textContent.includes('Locked · Use to inspect'));
    await tap('#touchUse');
    await page.waitForFunction(() => document.querySelector('#notice').textContent.includes('whole crew'));
    assert.equal(g.state.realm, 'home');
    assert.equal(g.target().id, D.ids.coalGlass);
    await capture('sunwake-locked');
    await page.setViewportSize({ width: 844, height: 390 });
    await tap('#touchUse');
    await page.waitForFunction(() => document.querySelector('#notice').textContent.includes('whole crew'));
    await capture('sunwake-phone');
    await page.setViewportSize({ width: 1180, height: 720 });
    await stage(-114, 50, -.23);
    await page.waitForFunction(() => qa.game.target()?.id === EWData.ids.relic);
    await tap('#touchUse');
    await page.waitForFunction(() => qa.game.state.secrets.includes('tropic'));
    assert.deepEqual(g.state.secrets, ['tropic']);
    await capture('sunwake-shell');
    sea.time = 750;
    await stage(-145, 83, -.04);
    await page.waitForFunction(() => qa.game.state.time >= 750 && qa.scene.lamps.some(l => l.visible));
    await capture('sunwake-night');
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    await host.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
