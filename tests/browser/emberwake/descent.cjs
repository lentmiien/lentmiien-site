// Touch play through the last crossing, individual treasury and stone board.
// Prior seals, positions, supplies, first wave timer, runner kill and last HP are staged.
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const State = require('../../../services/emberwake/state');
const { realms } = require('../../../multiplayer/emberwake/js/world');
const { understory } = require('../../unit/emberwake/lateVoyage');
const { fixture } = require('./fixture.cjs');
const { join } = require('./circuit.cjs');

async function run() {
  const seed = understory(), q = seed.state.quest;
  q.circuit.entry = 'cap';
  for (const id of realms.areas) {
    q.circuit.wins.push(id);
    q.circuit.clears.push(id);
    const e = seed.sea.realms[id].shared.expedition;
    e.guardianDefeated = true;
    e.creatures[id + 'Court:0'] = { health: 0, recoveryAt: Date.now() + 300000 };
  }
  seed.give({ voidBow: 1, ironPick: 1, inkCoat: 1 });
  seed.equipArmor('inkCoat');
  seed.state.difficulty = 'easy';
  seed.state.hotbar[0] = 'voidBow';
  seed.state.settings.view = 4;
  seed.sea.enterRealm(seed, 'hub');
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
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
      args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-compositing'] });
    const { page, tap, stage, capture, gate, g, context } = await join(browser, host, 'alice', errors);
    const sea = host.room.sea;
    const tab = name => page.getByRole('button', { name, exact: true }).tap();
    async function mine(until) {
      const cdp = await context.newCDPSession(page);
      const b = await page.locator('#touchMine').boundingBox();
      try {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
        await page.waitForFunction(until);
      } finally {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await cdp.detach();
      }
    }
    await gate('devourer', 'ruin');
    await page.waitForFunction(() => qa.game.encounters.actors.some(a => a.species.sentinel));
    await capture('orbit');
    const records = g.state.expedition.creatures;
    records['devourer:0'].health = 1;
    g.state.expedition.nextWave = sea.time + .1;
    await stage(.5, 21, 8.5, -.14);
    await page.waitForFunction(() => qa.game.encounters.actors.filter(a => a.species.summon).length === 2 &&
      qa.game.encounters.actors.some(a => a.cast?.stage === 3));
    await page.locator('#miniChart.court').waitFor();
    await capture('totality');
    Object.assign(records['sunEater:0'], { health: 0, respawn: sea.time + 25 });
    await page.waitForFunction(() => qa.game.encounters.actors.some(a => a.species.final && a.exposed));
    await mine(() => qa.game.state.quest.circuit.vault);
    await gate('vault', 'treasury');
    await capture('dawn-vault');
    await stage(.5, 21, -5.5, -.51);
    await tap('#touchUse');
    await page.waitForFunction(() => qa.game.state.inventory.underworldKey);
    await tap('#menuButton');
    await tap('#emergencyHome');
    await page.waitForFunction(() => qa.game.state.realm === 'home');
    await stage(-144.5, 16, 70.5, .36);
    await tap('#touchUse');
    await page.waitForFunction(() => qa.game.state.realm === 'hollow');
    await capture('hollow');
    for (const [width, height] of [[390, 844], [667, 375]]) {
      await page.setViewportSize({ width, height });
      await page.locator('#miniChart.cave').waitFor();
      const visible = await page.evaluate(() => {
        const rect = s => document.querySelector(s).getBoundingClientRect();
        const map = rect('#miniChart');
        return map.left > rect('#objective').right && map.top >= rect('.topbar').bottom &&
          map.bottom < rect('.touch-actions').top && map.right <= innerWidth;
      });
      assert(visible, 'Cave map at ' + width + 'px');
      await capture('hollow-' + width);
    }
    await page.setViewportSize({ width: 1024, height: 680 });
    await tap('#menuButton');
    await tab('Chart');
    await page.getByText(/Teal marks the main/).waitFor();
    await capture('hollow-chart');
    await tab('Expedition');
    await page.getByText(/Watch for bats/).waitFor();
    await tap('#resume');
    g.state.hotbar[0] = 'ironPick';
    await stage(-4.5, 21, 121.5, -.35);
    await page.waitForFunction(() => qa.game.target()?.id === EWData.ids.hollowSeam);
    await capture('geode');
    await mine(() => Object.keys(qa.game.state.homestead.stones).length > 0);
    await page.waitForFunction(() => qa.scene.descent.geodes[0].spent.visible);
    await page.locator('#targetLabel').filter({ hasText: 'Geode reforms in' }).waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll('#hotbar img')].every(img => img.complete && img.naturalWidth));
    await capture('geode-mined');
    await tap('#menuButton');
    await tab('Mining');
    // The live leaderboard replaces its rows when a world update arrives.
    await page.locator('.angling .leading').evaluate(row => row.scrollIntoView({ block: 'nearest' }));
    await capture('mining-board');
    await tap('#resume');
    for (const site of g.world.gates.filter(gate => gate.future)) {
      await stage(site.x + .5, site.y, site.z + 2.5, -.51);
      await page.locator('#targetLabel').filter({ hasText: site.name + ' · Sealed · The' }).waitFor();
      await tap('#touchUse');
      await page.locator('#notice').filter({ hasText: site.hint }).waitFor();
      assert.equal(g.state.realm, 'hollow');
    }
    await gate('landing', 'home');
    await page.waitForFunction(() => qa.scene.underworld.passage.visible);
    await page.waitForFunction(() => document.querySelector('#miniCaption').textContent.includes('128 m'));
    await stage(-144.5, 16, 73.5, .28);
    await capture('sunwake-open');
    State.decode(sea.checkpoint());
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    await host.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
