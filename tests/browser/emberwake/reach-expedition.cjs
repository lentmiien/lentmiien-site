// Long journeys, a workbench, supplies and the last hit of each boss fight are staged. Personal
// claims, crafting, gate travel, facing changes and the border run on the live server.
const assert = require('node:assert/strict');
const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');

module.exports = async function expedition({ page, observer, host, aim, until, capture }) {
  const sea = host.room.sea, g = sea.online.get(host.users.alice._id);
  const act = action => page.evaluate(a => new Promise(resolve => crewQA.socket.emit('act', a, resolve)), action);
  async function play() {
    await page.bringToFront();
    if (await page.locator('#panel').evaluate(p => p.open)) await page.locator('#resume').click();
    if (!await page.evaluate(() => !!document.pointerLockElement)) await page.locator('#world').click({ position: { x: 30, y: 310 }, force: true });
    await page.waitForFunction(() => !!document.pointerLockElement);
  }
  async function shift(x, y, z) {
    Object.assign(g.state.player, { x, y: y + .01, z, boat: null });
    g.resetMotion();
    await page.waitForFunction(([x, z]) => Math.hypot(crewQA.game.state.player.x - x, crewQA.game.state.player.z - z) < .2, [x, z]);
  }
  async function target(x, y, z) {
    await play();
    // The swimmers can settle vertically after a staged move. Track the
    // coffer with ordinary mouse input until the server confirms the ray.
    await until(async () => {
      const h = g.target();
      if (h?.x === x && h.y === y && h.z === z) return true;
      await aim(page, x + .5, y + .5, z + .5);
      return false;
    }, 'missed expedition target ' + [x, y, z]);
  }
  async function approach(x, y, z) {
    await shift(x + .5, y, z + 2.5);
    await target(x, y, z);
  }
  async function gate(site, realm) {
    await approach(site.x, site.y, site.z);
    await page.keyboard.press('e');
    await page.waitForFunction(r => crewQA.game.state.realm === r && crewQA.scene.game === crewQA.game, realm);
  }

  await page.bringToFront();
  await page.getByRole('button', { name: 'Expedition', exact: true }).click();
  await capture(page, 'restoration-journal');
  for (const cache of g.world.wayCaches) {
    const [x, y, z] = cache.chest;
    // The Stargazer’s brass lens hangs between the coffer and its southern doorway.
    await shift(x + 2.5, y, z + .5);
    await target(x, y, z);
    await page.keyboard.press('e');
    await until(() => g.state.quest.finds.includes(cache.id), 'missing personal seal ' + cache.id);
  }
  await shift(100.5, 61, 2.5);
  sea.world.set(98, 61, 0, D.ids.bench);
  sea.shared.placed[W.key(98, 61, 0)] = D.ids.bench;
  g.give({ copper: 2, resin: 1, plank: 2 });
  await page.keyboard.press('b');
  await page.locator('[data-recipe="reachKey"]').click();
  await page.locator('[data-recipe="nightstand"]').click();
  await until(() => g.state.inventory.reachKey && g.state.inventory.nightstand, 'crafts not delivered');
  await approach(99, 60, 1);
  assert((await act({ op: 'assign', item: 'nightstand', slot: 0 })).ok);
  assert((await act({ op: 'select', slot: 0 })).ok);
  // Aim down onto the shelf so the top face is the placement face.
  await shift(99.5, 61, 2.7);
  await target(99, 60, 1);
  assert.deepEqual(g.target().prev, [99, 61, 1]);
  await page.waitForFunction(() => crewQA.game.selected() === 'nightstand');
  await page.mouse.down({ button: 'right' });
  await page.mouse.up({ button: 'right' });
  await until(() => g.world.get(99, 61, 1) === D.ids.nightstand, 'nightstand placement failed');
  await target(99, 61, 1);
  const facing = g.world.turnsAt(99, 61, 1), next = (facing + 1) % 4;
  await page.keyboard.press('r');
  await observer.waitForFunction(n => crewQA.game.world.turnsAt(99, 61, 1) === n, next);
  assert.equal(g.world.turnsAt(99, 61, 1), next);
  const departure = g.world.gates[0];
  await gate(departure, 'reach');
  await observer.waitForFunction(() => crewQA.peers.length === 0);
  assert(g.state.quest.restored);
  assert(!g.state.inventory.reachKey);
  await until(async () => (await page.evaluate(() => crewQA.scene.stats().chunks)) > 30, 'terrain did not stream');
  // Step back from the keystone for a view of the arrival arch and the surrounding floodplain.
  const landing = g.world.gates[0];
  await shift(landing.x + 2.5, g.world.top(landing.x + 2, landing.z + 10), landing.z + 10.5);
  await aim(page, landing.x, landing.y + 3, landing.z);
  await capture(page, 'reach-landing');
  await page.keyboard.press('m');
  await page.getByText('Wayfarer’s Reach', { exact: true }).first().waitFor();
  await capture(page, 'reach-chart');
  const metrics = await page.evaluate(() => crewQA.scene.stats());
  await play();
  const cache = g.world.wayCaches.find(c => c.id === 'reachGlassCache');
  const [cx, cy, cz] = cache.chest;
  await shift(cx + .5, cy, cz - 2.5);
  await target(cx, cy, cz);
  await page.keyboard.press('e');
  await until(() => g.state.quest.finds.includes(cache.id), 'Reach vault claim missing');
  await capture(page, 'reach-vault');
  const routes = g.world.gates.filter(s => s.destination.realm !== 'home');
  await approach(routes[0].x, routes[0].y, routes[0].z);
  assert.equal((await act({ op: 'use' })).ok, false);
  for (const site of g.world.wayCaches.filter(c => W.realms.expeditionFinds.includes(c.id))) {
    const [x, y, z] = site.chest;
    await shift(x + .5 + site.dx * 2, y, z + .5 + site.dz * 2);
    await target(x, y, z);
    await page.keyboard.press('e');
    await until(() => g.state.quest.finds.includes(site.id), 'missing expedition relic ' + site.id);
  }
  await gate(landing, 'home');
  await shift(100.5, 61, 2.5);
  g.give({ blueSalt: 2, reedBow: 1, rivetedJack: 1 });
  await page.keyboard.press('b');
  await page.locator('[data-recipe="expeditionKey"]').click();
  await until(() => g.state.inventory.expeditionKey, 'expedition key not crafted');
  await page.getByRole('button', { name: 'Pack', exact: true }).click();
  await page.getByRole('button', { name: /Wear Riveted jack/i }).click();
  await until(() => g.state.armor === 'rivetedJack', 'armor not equipped');
  assert((await act({ op: 'assign', item: 'reedBow', slot: 0 })).ok);
  assert((await act({ op: 'select', slot: 0 })).ok);
  await gate(departure, 'reach');
  for (const route of routes) {
    const realm = route.destination.realm;
    await gate(route, realm);
    assert(g.state.quest.expeditionOpen);
    assert(!g.state.inventory.expeditionKey);
    await page.keyboard.press('m');
    await page.getByText(W.realms.names[realm], { exact: true }).first().waitFor();
    await capture(page, realm + '-chart');
    await play();
    const guardian = g.world.regions.find(r => r.species.guardian);
    await shift(guardian.x + .5, g.world.surfaceHeight(guardian.x, guardian.z + 15) + 1, guardian.z + 15.5);
    await until(() => g.encounters.actors.some(a => a.alive && a.species.guardian), 'guardian did not appear');
    const enemy = g.encounters.actors.find(a => a.species.guardian);
    await until(async () => {
      await aim(page, enemy.x, enemy.y + 1.35, enemy.z);
      return g.encounters.target()?.id === enemy.id;
    }, 'guardian out of sight');
    await capture(page, realm + '-guardian');
    g.state.expedition.creatures[enemy.id].health = 1;
    await page.mouse.down();
    try {
      await until(async () => {
        if (g.state.expedition.guardianDefeated) return true;
        await aim(page, enemy.x, enemy.y + 1.35, enemy.z);
        return false;
      }, 'guardian did not yield');
    } finally {
      await page.mouse.up();
    }
    const finalGate = g.world.gates.find(s => s.guarded);
    await approach(finalGate.x, finalGate.y, finalGate.z);
    assert(g.isSanctuary(g.state.player.x, g.state.player.z));
    assert.equal((await act({ op: 'use' })).ok, false);
    assert.equal(g.state.realm, realm);
    await gate(g.world.gates[0], 'reach');
    assert(Math.hypot(g.state.player.x - route.x, g.state.player.z - route.z) < 5);
  }
  const border = g.world.limits.border;
  await shift(border - .18, Math.max(D.C.sea, g.world.top(border, 0)), 0);
  await aim(page, border + 5, g.eye().y, 0);
  await page.keyboard.down('w');
  try {
    await page.locator('#lossTitle').getByText('Expedition lost').waitFor({ timeout: 12000 });
  } finally {
    await page.keyboard.up('w');
  }
  await capture(page, 'reach-front');
  await page.waitForFunction(() => crewQA.game.state.realm === 'home' && crewQA.game.state.status === 'alive');
  assert(g.state.quest.restored);
  assert(Math.hypot(g.state.player.x - 100.5, g.state.player.z - .5) < 3);
  return { sealsRecovered: 3, craftedKeyAndDrawer: true, quarterTurnSeenByPeer: true, localPeers: true,
    vault: cache.id, expeditionKey: true, armored: true, guardians: routes.length, dormantArches: true, roundTrip: true, ashFrontRespawn: true, metrics };
};
