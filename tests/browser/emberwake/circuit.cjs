// In-memory voyage. Stage distance, aim, equipment, idle time and boss HP.
// One sailor plays on a tablet. The other returns on desktop after landing a hit.
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const State = require('../../../services/emberwake/state');
const { understory, addSailor } = require('../../unit/emberwake/lateVoyage');
const { fixture } = require('./fixture.cjs');

async function join(browser, host, user, errors, desktop = false) {
  // Keep a second software WebGL surface small without changing CSS dimensions.
  const context = await browser.newContext({ isMobile: !desktop, hasTouch: !desktop,
    deviceScaleFactor: user === 'alice' && process.env.EVIDENCE_DIR ? 1 : .75, viewport: { width: 1024, height: 680 } });
  const login = await context.request.post(host.origin + '/_fixture/session/' + user, { headers: { 'x-test-key': host.secret } });
  assert.equal(login.status(), 204);
  const page = await context.newPage();
  page.on('pageerror', e => { console.error(e); errors.push(e.message); });
  page.on('console', m => { if (m.type() === 'error') { errors.push(m.text()); console.error(m.text()); } });
  page.setDefaultTimeout(30000);
  await page.route('**/js/boot.js', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: await response.text() +
      '\nwindow.qa={get game(){return game},get scene(){return renderer},sendInput};' });
  });
  const tap = selector => page.locator(selector).tap();
  await page.goto(host.origin + '/emberwake-online/');
  if (desktop) {
    await page.locator('#joinGame').click();
    await page.locator('#resume').click();
    await page.waitForFunction(() => !!document.pointerLockElement);
  } else {
    await tap('#joinGame');
    await tap('#resume');
  }
  const sea = host.room.sea, g = sea.online.get(host.users[user]._id);
  async function stage(x, y, z, pitch = 0, yaw = 0) {
    Object.assign(g.state.player, { x, y: y + .01, z });
    g.resetMotion();
    await page.waitForFunction(([x, z]) => Math.hypot(qa.game.state.player.x - x, qa.game.state.player.z - z) < .2, [x, z]);
    await page.evaluate(([pitch, yaw]) => {
      Object.assign(qa.game.state.player, { pitch, yaw });
      qa.sendInput(true);
    }, [pitch, yaw]);
    await page.waitForTimeout(250);
  }
  async function capture(name) {
    if (process.env.EVIDENCE_DIR) {
      await page.waitForFunction(() => !qa.scene.queue.length);
      await page.screenshot({ path: path.join(process.env.EVIDENCE_DIR, name + '.jpg'), quality: 90 });
    }
    console.log(name);
  }
  async function gate(id, realm) {
    const { x, y, z, destination } = g.world.gates.find(site => site.id === id);
    await stage(x + .5, y, z + 2.5, -.51);
    assert.equal(g.target()?.z, z);
    if (desktop) await page.keyboard.press('e');
    else await tap('#touchUse');
    await page.waitForFunction(name => qa.game.state.realm === name, realm);
    assert.equal(g.state.realm, realm);
    const { pitch, yaw } = g.world.gateArrival(destination.gate);
    const view = await page.evaluate(() => {
      const { pitch, yaw } = qa.game.state.player;
      return { pitch, yaw };
    });
    // Desktop mouse look wraps angles with atan2(sin(a), cos(a)).
    assert(Math.abs(view.pitch - pitch) < 1e-12 && Math.abs(view.yaw - yaw) < 1e-12);
  }
  async function hit(name, finish) {
    const actor = g.encounters.target();
    assert(actor?.species.guardian);
    const record = g.state.expedition.creatures[actor.id];
    const cdp = await context.newCDPSession(page);
    try {
      const b = await page.locator('#touchMine').boundingBox();
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
      await page.waitForFunction(flag => qa.game.state.quest.circuit[flag], name === 'lion' ? 'arenaHit' : 'deltaHit');
      await page.waitForFunction(() => document.querySelector('#objectiveText').textContent.includes('Hit recorded'));
      if (finish) {
        record.health = 1;
        await page.waitForFunction(flag => qa.game.state.quest.circuit[flag].length, name === 'lion' ? 'wins' : 'clears');
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally {
      await cdp.detach();
    }
    assert.equal(record.health === 0, finish);
  }
  return { context, page, tap, stage, capture, gate, hit, g };
}

async function run() {
  const seed = understory();
  seed.state.difficulty = 'easy';
  seed.state.inventory.boneLance = 1;
  // Survive one cast even when software rendering spans the whole warning.
  seed.state.inventory.inkCoat = 1;
  seed.equipArmor('inkCoat');
  seed.state.hotbar[0] = 'boneLance';
  seed.state.settings.view = process.env.EVIDENCE_DIR ? 5 : 3;
  const data = State.decode(seed.sea.checkpoint());
  const host = await fixture({
    status: async () => ({ paused: false, savedAt: 0 }),
    acquire: async () => ({ data, revision: 0, until: Date.now() + 90000, paused: false }),
    save: async op => ({ revision: op.revision + 1, until: Date.now() + 90000, savedAt: Date.now() })
  });
  const errors = [];
  let browser;
  try {
    data.crew[0].user = host.users.alice._id;
    addSailor(data, host.users.bob._id);
    data.crew[1].data.settings.view = 3;
    State.validate(data);
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
      args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-compositing',
        '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
    const { page, tap, stage, capture, gate, hit, g } = await join(browser, host, 'alice', errors);
    const sea = host.room.sea;
    async function fight(name) {
      g.state.player.health = 100;
      const { x, z } = g.world.realm === 'arena' ? g.world.bout : g.world.regions.at(-1);
      await stage(x + .5, 21, z + 26.5, -.03);
      await capture(name);
      await stage(x + .5, 21, z + 10.5, -.03);
      await page.waitForFunction(() => qa.game.encounters.actors.some(a => a.mark && a.species.guardian));
      await capture(name + '-cast');
      await hit(name, true);
    }
    await gate('horizon', 'arena');
    await capture('arrival');
    await stage(.5, 21, 44.5, .23);
    await capture('desk');
    await stage(.5, 21, 39.5, .12);
    await tap('#touchUse');
    await page.locator('.boss-grid').waitFor();
    assert.equal(await page.locator('.boss-card').count(), 10);
    assert.equal(await page.locator('.boss-card button:disabled').count(), 9);
    await page.waitForFunction(() => [...document.querySelectorAll('.boss-card img')].every(img => img.naturalWidth > 0));
    await page.setViewportSize({ width: 1024, height: 820 });
    await capture('register');
    for (const [width, height] of [[390, 844], [667, 375], [1024, 680]]) {
      await page.setViewportSize({ width, height });
      assert(await page.locator('#panelContent').evaluate(c => c.scrollWidth <= c.clientWidth + 1));
    }
    const bob = await join(browser, host, 'bob', errors);
    await bob.gate('horizon', 'arena');
    await bob.stage(-1.5, 21, 39.5, -.36);
    await bob.tap('#touchUse');
    await bob.page.locator('.boss-card button:enabled').waitFor();
    await page.getByText('Practice · 12').tap();
    assert.equal(await page.locator('.boss-card').count(), 12);
    await page.waitForFunction(() => [...document.querySelectorAll('.boss-card img')].every(img => img.naturalWidth > 0));
    await page.locator('.boss-card').filter({ hasText: 'The Hollow Bell' }).getByRole('button').tap();
    await page.waitForFunction(() => qa.game.encounters.actors.some(a => a.species.form === 'bell'));
    await bob.page.locator('#floorHealth').filter({ hasText: 'Hollow Bell' }).waitFor();
    assert.equal(await bob.page.locator('.boss-card button:enabled').count(), 0);
    await tap('#touchUse');
    await page.locator('#floorHealth').waitFor();
    assert.match(await page.locator('#floorHealth').textContent(), /Hollow Bell/);
    assert.equal(await page.locator('.boss-card button:enabled').count(), 0);
    g.state.expedition.bout.touched -= 1800001;
    await page.locator('.boss-card button:enabled').waitFor();
    await page.getByText('Replace boss', { exact: true }).tap();
    await page.waitForFunction(() => qa.game.state.expedition.bout?.id === 'delta');
    await bob.page.locator('#floorHealth').filter({ hasText: 'Aurex' }).waitFor();
    await bob.tap('#resume');
    // The cannon reaches Aurex on both sides of the rim. The boss must
    // start its attack in the outer strip before Bob fires a single shot.
    await bob.stage(.5, 21, 32.5, -.03);
    assert.equal(bob.g.encounters.target()?.cast, null);
    await bob.page.locator('#encounter').filter({ hasText: 'Enter the gold rim' }).waitFor();
    await bob.stage(.5, 21, 30.5, -.03);
    await bob.page.waitForFunction(() => qa.game.encounters.actors.some(a => a.mark && a.species.form === 'lion'));
    await bob.hit('lion', false);
    await bob.context.close();
    await page.waitForFunction(() => !qa.game.peers.length);
    assert(!sea.online.has(host.users.bob._id));
    await fight('lion');
    const returned = await join(browser, host, 'bob', errors, true);
    assert.deepEqual(returned.g.state.quest.circuit.wins, ['delta']);
    await returned.stage(.5, 21, 39.5, 0);
    await returned.page.keyboard.press('e');
    await returned.page.getByRole('button', { name: 'Summon', exact: true }).waitFor();
    assert.equal(await returned.page.locator('.boss-card button:enabled').count(), 1);
    await returned.page.locator('#resume').click();
    await returned.page.waitForFunction(() => !!document.pointerLockElement);
    await returned.gate('stars', 'hub');
    await returned.page.waitForFunction(() => qa.scene.circuit.seals[0].veil.material === qa.scene.circuit.open);
    console.log('offline credit and shared register');
    await gate('stars', 'hub');
    await capture('south-gate');
    await stage(9.5, 21, 28.5, .2, -2.82);
    await capture('first-portal');
    const ice = g.world.gates.find(site => site.route === 2);
    await stage(ice.x + .5 - 14 * Math.sin(ice.angle), 21, ice.z + .5 - 14 * Math.cos(ice.angle), .21, ice.angle - Math.PI);
    await capture('sealed');
    for (const id of ['rime', 'devourer']) {
      const { x, y, z, hint } = g.world.gates.find(site => site.id === id);
      await stage(x + .5, y, z + 2.5, -.51);
      await tap('#touchUse');
      await page.waitForFunction(text => document.querySelector('#panelFoot').textContent.includes(text), hint);
      assert.equal(g.state.realm, 'hub');
    }
    await stage(.5, 21, 33.5, .31);
    await capture('orrery');
    await stage(34.5, 21, .5, .35, Math.PI / 2);
    await page.waitForFunction(() => Math.abs(qa.scene.circuit.core.rotation.y - Math.PI / 2) < .01);
    await tap('#menuButton');
    for (const name of ['Chart', 'Expedition']) await page.getByRole('button', { name, exact: true }).tap();
    await tap('#resume');
    await gate('delta', 'delta');
    await stage(.5, 21, 30.5, .32);
    await page.waitForFunction(() => qa.scene.keyboard.tiles.count > 0);
    await capture('keyboard');
    // The notes come from both players' actual replicated poses. Sharing
    // a tile and holding still must not cause a second attack of the note.
    await returned.gate('delta', 'delta');
    await page.evaluate(() => {
      const keys = qa.scene.keyboard;
      qa.notes = [];
      qa.sound = keys.audio;
      keys.audio = { tone: frequency => qa.notes.push(frequency) };
    });
    await stage(2.5, 21, 1.5);
    await returned.stage(2.5, 21, 1.5);
    await page.waitForFunction(() => qa.game.peers[0]?.z === 1.5 && qa.scene.keyboard.held.size === 1);
    await returned.stage(-2.5, 21, 1.5);
    await page.waitForFunction(() => qa.scene.keyboard.held.size === 2);
    assert.deepEqual(await page.evaluate(() => {
      qa.scene.keyboard.audio = qa.sound;
      return [qa.notes.length, qa.notes[1] > qa.notes[0]];
    }), [2, true]);
    await returned.gate('landing', 'hub');
    console.log('two-player keyboard');
    await stage(-83.5, 21, 94.5, .36);
    await capture('harp');
    await fight('serpent');
    await gate('landing', 'hub');
    await stage(.5, 21, 27.5, .42);
    await page.waitForFunction(() => qa.scene.circuit.seals[0].jewel.material.color.getHex() === 0xfffa94);
    assert.equal(await page.evaluate(() => qa.scene.circuit.seals.filter(s => s.halo.visible).length), 1);
    await capture('first-light');
    await returned.page.waitForFunction(() => qa.game.peers.length === 1);
    assert.equal(await returned.page.evaluate(() => qa.scene.circuit.seals.some(s => s.halo.visible)), false);
    State.decode(sea.checkpoint());
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    await host.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
