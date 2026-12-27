// Long journeys, supplies, the first three cave readings and the last guardian hit are staged.
// Players claim the final cave's ledger, solve its instrument and deliver supplies through the UI.
const assert = require('node:assert/strict');
const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const H = require('../../../multiplayer/emberwake/js/homestead');
const { guardianWindowMs } = require('../../../multiplayer/emberwake/js/actors');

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
    // Reacquiring pointer lock can change aim even if a previous crossing
    // left the server looking straight at the newly staged target.
    await aim(page, x + .5, y + .5, z + .5);
    const before = g.inputSeq;
    await until(() => g.inputSeq > before, 'no fresh aiming input');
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
  async function openExpedition() {
    await page.keyboard.press('j');
    await page.getByRole('button', { name: 'Expedition', exact: true }).click();
    await page.getByRole('heading', { name: 'Cave surveys' }).waitFor();
  }
  async function crossFrontier(arch) {
    const realm = arch.destination.realm;
    const f = W.realms.frontiers[realm];
    const claim = async id => {
      const c = g.world.wayCaches.find(c => c.id === id);
      await approach(...c.chest);
      assert((await act({ op: 'use' })).ok, id);
    };
    async function craftAtStation(id, earned) {
      const r = D.recipes.find(recipe => recipe.out === id);
      const [x, z] = [36, 40], y = g.world.top(x, z);
      assert(g.world.set(x, y, z, D.ids[r.station]));
      g.state.placed[W.key(x, y, z)] = D.ids[r.station];
      for (const [item, n] of Object.entries(r.cost)) if (!earned.includes(item)) assert(g.give({ [item]: n }));
      await shift(x + .5, y + 1, z + .5);
      assert((await act({ op: 'craft', item: id, count: 1 })).ok, id);
    }
    for (const id of f.keyFinds) await claim(id);
    await craftAtStation(f.key, f.keyFinds);
    await gate(arch, realm);
    await page.keyboard.press('j');
    await page.getByRole('button', { name: 'Expedition', exact: true }).click();
    await page.getByRole('heading', { name: 'The arena ward' }).waitFor();
    await capture(page, realm + '-field-notes');
    await play();
    await approach(...g.world.wardLock);
    assert.equal((await act({ op: 'use' })).ok, false);
    for (const id of f.wardFinds) await claim(id);
    await craftAtStation(f.writ, f.wardFinds);
    await approach(...g.world.wardLock);
    assert((await act({ op: 'use' })).ok);
    assert(g.wardOpen());
    await capture(page, realm + '-ward');
    // Stage the previous hunt and the mallet echo. Craft, cross and inspect the real plinths.
    const horizon = g.world.gates.find(gate => gate.guarded);
    const next = horizon.destination.realm;
    const boss = g.world.regions.find(r => r.species.guardian);
    g.state.expedition.guardianDefeated = true;
    g.state.expedition.creatures[boss.id + ':0'] = { health: 0, recoveryAt: Date.now() + guardianWindowMs };
    g.state.quest.echoes.push(realm);
    await craftAtStation(W.realms.highwater[next].key, []);
    await gate(horizon, next);
    await approach(...g.world.dewWell);
    await page.keyboard.press('e');
    await until(() => g.state.inventory[next + 'Dew'], 'personal dew not gathered');
    await page.keyboard.press('m');
    await page.getByText(/Gold numbers/).waitFor();
    await capture(page, next + '-chart');
    await play();
    const exhibit = g.world.exhibits[next === 'bloom' ? 0 : 3];
    await shift(exhibit.x + .5, exhibit.y - 1, exhibit.z + 4.5);
    await target(exhibit.x, exhibit.y, exhibit.z);
    await until(async () => (await page.evaluate(() => crewQA.scene.stats().chunks)) > 30, 'vault did not stream');
    await capture(page, next + '-treasury');
    await page.keyboard.press('e');
    await page.locator('.legend').waitFor();
    await capture(page, next + '-legend');
    await play();

    // Stage the Highwater victory and prior treasure receipts. Collect both
    // new fragments under the plinths, then use the actual crafting and travel commands.
    const exit = g.world.gates[1], destination = exit.destination.realm;
    const route = W.realms.solstice[destination], guardian = g.world.regions.at(-1);
    g.state.expedition.guardianDefeated = true;
    g.state.expedition.creatures[guardian.id + ':0'] = { health: 0, recoveryAt: Date.now() + guardianWindowMs };
    for (const [i, id] of route.keyFinds.entries()) {
      g.state.quest.finds.push(g.world.wayCaches[i].id);
      const { chest, dx } = g.world.wayCaches.find(c => c.id === id);
      const [x, y, z] = chest;
      await shift(x + .5 + dx * 2, y, z + .5);
      await target(...chest);
      assert((await act({ op: 'use' })).ok, id);
    }
    await craftAtStation(route.key, route.keyFinds);
    await gate(exit, destination);
    await page.keyboard.press('j');
    await page.getByRole('button', { name: 'Expedition', exact: true }).click();
    await page.getByRole('heading', { name: 'The Comet fox' }).waitFor();
    await capture(page, destination + '-expedition');
    await page.keyboard.press('m');
    await page.getByText(W.realms.names[destination], { exact: true }).first().waitFor();
    await capture(page, destination + '-chart');
    await play();
    await approach(...g.world.wardLock);
    assert.equal((await act({ op: 'use' })).ok, false);
    await capture(page, destination + '-ward');

    // Stage the Solstice writ, previous finds and crew victory. Use both
    // fragments, a crafted key, the gallery and the return gate on each branch.
    const after = g.world.gates[1].destination.realm, chart = W.realms.afterglow[after];
    g.state.quest.finds.push(...route.wardFinds);
    g.state.quest.wards.push(destination);
    g.state.expedition.guardianDefeated = true;
    g.state.expedition.creatures[g.world.regions.at(-1).id + ':0'] = { health: 0, recoveryAt: Date.now() + guardianWindowMs };
    for (const id of chart.keyFinds) {
      const { chest, dx } = g.world.wayCaches.find(c => c.id === id);
      await shift(chest[0] + .5 + dx * 2, chest[1], chest[2] + .5);
      await target(...chest);
      assert((await act({ op: 'use' })).ok, id);
    }
    await craftAtStation(chart.key, chart.keyFinds);
    await gate(g.world.gates[1], after);
    await page.keyboard.press('m');
    await page.getByText(/Inspect seven legends/).waitFor();
    await capture(page, after + '-chart');
    await page.getByRole('button', { name: 'Expedition', exact: true }).click();
    await page.getByText('Two galleries').waitFor();
    await capture(page, after + '-journal');
    await play();
    const plinth = g.world.exhibits[after === 'spire' ? 0 : 6];
    await shift(plinth.x + .5, plinth.y - 1, plinth.z + 4.5);
    await target(plinth.x, plinth.y, plinth.z);
    await page.keyboard.press('e');
    await page.locator('.legend').getByText(/Understory offering/).waitFor();
    assert(await page.locator('.legend button').isDisabled());
    await capture(page, after + '-legend');
    await play();
    const under = g.world.gates[1].destination.realm, passage = W.realms.understory[under];
    g.state.quest.finds.push(...chart.wardFinds);
    g.state.quest.wards.push(after);
    g.state.expedition.guardianDefeated = true;
    g.state.expedition.creatures[g.world.regions.at(-1).id + ':0'] = { health: 0, recoveryAt: Date.now() + guardianWindowMs };
    for (const id of passage.keyFinds) {
      const { chest, dx } = g.world.wayCaches.find(c => c.id === id);
      await shift(chest[0] + .5 + dx * 2, chest[1], chest[2] + .5);
      await target(...chest);
      assert((await act({ op: 'use' })).ok, id);
    }
    await craftAtStation(passage.key, passage.keyFinds);
    await gate(g.world.gates[1], under);
    await page.keyboard.press('j');
    await page.getByRole('button', { name: 'Expedition', exact: true }).click();
    await page.getByRole('heading', { name: 'Two more treasures' }).waitFor();
    await capture(page, under + '-journal');
    await page.keyboard.press('m');
    await page.getByText(W.realms.names[under], { exact: true }).first().waitFor();
    await capture(page, under + '-chart');
    await play();
    for (const c of g.world.wayCaches) await claim(c.id);
    await craftAtStation(passage.writ, passage.wardFinds);
    await approach(...g.world.wardLock);
    assert((await act({ op: 'use' })).ok);
    g.state.expedition.guardianDefeated = true;
    g.state.expedition.creatures[g.world.regions.at(-1).id + ':0'] = { health: 0, recoveryAt: Date.now() + guardianWindowMs };
    await gate(g.world.gates[0], after);
    if (g.state.quest.wards.includes('cap') && g.state.quest.wards.includes('bone')) {
      await shift(plinth.x + .5, plinth.y - 1, plinth.z + 4.5);
      await target(plinth.x, plinth.y, plinth.z);
      await page.keyboard.press('e');
      await page.locator('.legend button').click();
      await page.getByText(/Yours to carry/).waitFor();
      await capture(page, 'understory-award');
      await play();
    }
    await gate(g.world.gates[0], destination);
    await gate(g.world.gates[0], next);
    await gate(g.world.gates[0], realm);
    await gate(g.world.gates[0], f.origin);
    assert(Math.hypot(g.state.player.x - arch.x, g.state.player.z - arch.z) < 5);
  }
  async function explore(realm) {
    const field = g.world.wayCaches.find(c => W.realms.fieldworks[c.id]);
    const project = W.realms.fieldworks[field.id];
    assert(g.give(project.stages[0]));
    await approach(...field.chest);
    await page.keyboard.press('e');
    await until(() => g.state.quest.finds.includes(field.id), 'landmark coffer not recorded');
    const pack = { ...g.state.inventory };
    await openExpedition();
    await page.getByRole('button', { name: 'Deliver supplies' }).click();
    await until(() => g.state.expedition.fieldworks[field.id] === 1, 'field restoration missing');
    for (const [id, n] of Object.entries(project.stages[0])) assert.equal(g.state.inventory[id] || 0, pack[id] - n);
    assert(g.stations().has(project.stations[0]));
    await page.getByText(project.name + ' · 1/2', { exact: true }).waitFor();
    await capture(page, realm + '-restoration');
    await play();

    const sites = W.realms.surveys[realm];
    // Seed earlier visits, including their side-ledger prerequisites. Both final caches are live claims.
    for (const site of sites.slice(0, 3)) g.state.quest.finds.push(site.id + 'Sketch', site.record);
    const last = sites.at(-1);
    const sketch = g.world.wayCaches.find(c => c.id === last.id + 'Sketch');
    const vault = g.world.wayCaches.find(c => c.id === last.record);
    assert(g.give({ [vault.tool]: 1 }));
    await approach(...sketch.chest);
    await page.keyboard.press('e');
    await until(() => g.state.quest.finds.includes(sketch.id), 'last cave ledger missing');
    await approach(...vault.chest);
    await page.keyboard.press('e');
    await openExpedition();
    const entries = await page.getByText(/^Recorded (bearing|note) · /).allTextContents();
    assert.equal(entries.length, 3);
    for (const [i, entry] of entries.entries()) {
      await page.getByLabel(sites[i].name + ' reading').selectOption({ label: entry.split(' · ')[1] });
    }
    await capture(page, realm + '-survey-puzzle');
    await page.getByRole('button', { name: 'Submit readings' }).click();
    await until(() => g.state.quest.finds.includes(vault.id), 'final survey design missing');
    await page.getByText(/^✓ Design recovered/).waitFor();
    await play();
    return { restored: field.id, finalLedger: sketch.id, interpreted: vault.id };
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
  const surveys = {};
  for (const route of routes) {
    const realm = route.destination.realm;
    await gate(route, realm);
    assert(g.state.quest.expeditionOpen);
    assert(!g.state.inventory.expeditionKey);
    await page.keyboard.press('m');
    await page.getByText(W.realms.names[realm], { exact: true }).first().waitFor();
    await capture(page, realm + '-chart');
    await play();
    surveys[realm] = await explore(realm);
    const guardian = g.world.regions.find(r => r.species.guardian);
    // Stage a rested sailor for the live spell and the finishing blow below.
    g.state.player.health = 100;
    await shift(guardian.x + .5, g.world.surfaceHeight(guardian.x, guardian.z + 15) + 1, guardian.z + 15.5);
    await until(() => g.encounters.actors.some(a => a.alive && a.species.guardian), 'guardian did not appear');
    const enemy = g.encounters.actors.find(a => a.species.guardian);
    const [spell] = await Promise.all([
      page.evaluate(id => new Promise((resolve, reject) => {
        let start;
        // Observe decoded socket frames independently of the software renderer's FPS.
        function receive() {
          const a = crewQA.game.encounters.actors.find(a => a.id === id);
          if (a?.mark && !a.cast.landed) start = a.cast.start;
          if (a?.cast?.landed && a.cast.start === start && a.exposed) {
            clearTimeout(timeout);
            crewQA.socket.off('state', receive);
            resolve({ bell: a.cast.bell, areas: EWActors.castShapes(a.cast).length });
          }
        }
        const timeout = setTimeout(() => {
          crewQA.socket.off('state', receive);
          reject(Error('Guardian warning and impact did not arrive'));
        }, 15000);
        crewQA.socket.on('state', receive);
        receive();
      }), enemy.id),
      until(async () => {
        await aim(page, enemy.x, enemy.y + 1.35, enemy.z);
        return g.encounters.target()?.id === enemy.id;
      }, 'guardian out of sight')
    ]);
    assert.equal(spell.bell, realm === 'dark');
    assert(spell.areas >= 2);
    await capture(page, realm + '-guardian');
    Object.assign(g.state.expedition.creatures[enemy.id], { health: 1, recoveryAt: Date.now() + guardianWindowMs });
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
    await crossFrontier(finalGate);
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
  // Supply a level floor, additional craftable decorations and four hours of
  // work after opening both routes. Aim at the actual resident to collect.
  for (let x = 94; x <= 106; x++) for (let z = -6; z <= 6; z++)
    if (!sea.world.get(x, 60, z)) sea.world.set(x, 60, z, D.ids.sand);
  const art = D.blocks.filter(b => b.quality && D.recipes.some(r => r.out === b.key));
  for (let i = 0; g.luxury().points < 660; i++) {
    const pos = [108 + i % 10, 61, Math.floor(i / 10)];
    assert(sea.world.set(...pos, art[i].id));
    sea.shared.placed[W.key(...pos)] = art[i].id;
  }
  assert.equal(g.campStats().level, 34);
  assert.equal(g.state.inventory.lastHorizon, 1);
  const village = sea.camps.status(g), mica = village.people.find(p => p.role === 'prospector');
  assert(mica);
  assert.equal(village.stock.prospector.count, 0);
  g.state.homestead.since -= 4 * H.hour;
  const rareCount = () => H.residents.prospector.pool.reduce((sum, k) => sum + (g.state.inventory[k] || 0), 0);
  const before = rareCount();
  await play();
  await shift(mica.x + 3.5, mica.y, mica.z + 1.5);
  await aim(page, mica.x + .5, mica.y + 1.1, mica.z + .5);
  await page.locator('#targetLabel').filter({ hasText: H.residents.prospector.name }).waitFor();
  await page.waitForFunction(() => !document.querySelector('#notice').textContent);
  await capture(page, 'mica');
  await page.keyboard.press('e');
  await until(() => rareCount() === before + 1, 'prospector delivery missing');
  assert.equal(sea.camps.status(g).stock.prospector.count, 0);
  // Stage crafted accessories and upgrade parts after the boundary respawn.
  assert(g.give({ wayfinder: 1, larkAnklet: 1, downPin: 1 }));
  await play();
  await page.keyboard.press('i');
  await page.getByLabel('Accessory 1').selectOption('larkAnklet');
  await until(() => g.state.accessories[0] === 'larkAnklet', 'first accessory missing');
  await page.getByLabel('Accessory 2').selectOption('downPin');
  await until(() => g.state.accessories[1] === 'downPin', 'second accessory missing');
  await capture(page, 'accessories');
  await play();
  const home = g.world.gates[0];
  await approach(home.x, home.y, home.z);
  await page.keyboard.press('e');
  await page.getByRole('button', { name: 'Install Wayfinder compass' }).click();
  await page.getByRole('button', { name: /Hanging Orchard/ }).waitFor();
  await capture(page, 'wayfinder');
  await page.getByRole('button', { name: /Hanging Orchard/ }).click();
  await page.waitForFunction(() => crewQA.game.state.realm === 'bloom');
  await page.keyboard.press('j');
  return { highwater: g.state.quest.highwaterOpen, wayfinder: g.state.quest.wayfinder, sealsRecovered: 3, craftedKeyAndDrawer: true, quarterTurnSeenByPeer: true, localPeers: true,
    vault: cache.id, expeditionKey: true, armored: true, surveys, guardians: routes.length,
    understory: { offering: 'lastHorizon', campLevel: 34, collectedRareMaterial: true },
    frontiers: g.state.quest.frontierOpen, wards: g.state.quest.wards, roundTrip: true, ashFrontRespawn: true, metrics };
};
