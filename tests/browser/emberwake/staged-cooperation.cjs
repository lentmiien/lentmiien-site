// The long-distance camera positions, two work platforms and the chest stock
// in this scenario are explicit server fixtures. All rewards and interactions
// go through the live game protocol in two separate, authenticated browsers.
const assert = require('node:assert/strict');
const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const H = require('../../../multiplayer/emberwake/js/homestead');
module.exports = async function staged({ a, b, host, aim, until, wait, capture }) {
  const sea = host.room.sea,
    ga = sea.online.get(host.users.alice._id),
    gb = sea.online.get(host.users.bob._id);
  const act = (page, action) =>
    page.evaluate(
      action =>
        new Promise((resolve, reject) => {
          crewQA.socket
            .timeout(4000)
            .emit('act', action, (err, result) =>
              err ? reject(Error('Missing action acknowledgement')) : resolve(result)
            );
        }),
      action
    );
  const shift = async (page, g, x, y, z) => {
    Object.assign(g.state.player, { x, y: y + 0.01, z, boat: null });
    g.resetMotion();
    await page.waitForFunction(
      ([x, z]) => Math.hypot(crewQA.game.state.player.x - x, crewQA.game.state.player.z - z) < 0.2,
      [x, z]
    );
  };
  const steer = async (page, g, x, y, z) => {
    await page.bringToFront();
    if (await page.locator('#panel').evaluate(el => el.open)) await page.locator('#resume').click();
    else if (!(await page.evaluate(() => document.pointerLockElement === document.querySelector('#world'))))
      await page.locator('#world').click({ position: { x: 30, y: 310 }, force: true });
    await page.waitForFunction(() => document.pointerLockElement === document.querySelector('#world'));
    await aim(page, x + 0.5, y + 0.5, z + 0.5);
    await until(
      () => {
        const h = g.target();
        return h && h.x === x && h.y === y && h.z === z;
      },
      'staged view did not acquire ' + [x, y, z]
    );
  };
  const site = sea.world.soundings.find(r => r.id === 'oyster'),
    [x, y, z] = site.chest;
  for (const [page, g, dx] of [
    [a, ga, 0],
    [b, gb, -1]
  ]) {
    await shift(page, g, x + 0.5 + dx, 5.6, z + 3.5);
    await steer(page, g, x, y, z);
    const initial = g.state.inventory.pearl || 0;
    await page.keyboard.press('e');
    await until(() => g.state.salvaged.includes('oyster'), 'personal salvage missing');
    await page.keyboard.press('e');
    await wait(180);
    assert.equal(g.state.inventory.pearl, initial + site.loot.pearl);
  }
  await capture(b, 'drowned-coffer');
  const shelf = (x, z) => {
    for (let dx = -3; dx <= 4; dx++)
      for (let dz = -3; dz <= 3; dz++) sea.world.set(x + dx, 60, z + dz, D.ids.sand);
  };
  const block = (x, z, id) => {
    sea.world.set(x, 61, z, D.ids[id]);
    sea.shared.placed[W.key(x, 61, z)] = D.ids[id];
  };
  // Stage the foundation and all but one pixel. Use the live outline,
  // place the final plank, then collect from the non-building account.
  shelf(-120, -80);
  shelf(-120, -71);
  block(-120, -80, 'plank');
  await shift(a, ga, -119.5, 61, -76.5);
  await steer(a, ga, -120, 61, -80);
  await a.keyboard.press('j');
  await a.getByRole('button', { name: 'Crew build · Prospector’s pickaxe' }).click();
  await a.getByRole('button', { name: 'Pin plan while building' }).click();
  await steer(a, ga, -120, 61, -80);
  await a.keyboard.press('v');
  await a.locator('#blueprint').getByText('1 / 18 placed', { exact: false }).waitFor();
  await a.keyboard.press(']');
  await shift(a, ga, -122.5, 61, -70.5);
  await aim(a, -119.5, 64, -79.5);
  await a.waitForFunction(() => crewQA.scene.trace?.geometry.drawRange.count === 17 * 24);
  assert.equal(await a.locator('#blueprint .filled').count(), 1);
  sea.world.set(-120, 62, -80, D.ids.sand);
  await a.locator('#blueprint .blocked').waitFor();
  sea.world.set(-120, 62, -80, 0);
  await a.locator('#blueprint .blocked').waitFor({ state: 'detached' });
  await capture(a, 'statue-outline');
  for (const cell of D.statues[0].cells.filter(c => c.y > 1)) {
    const pos = [-123 + cell.x, 61 + cell.y, -80];
    assert(sea.world.set(...pos, D.ids[cell.key]));
    sea.shared.placed[W.key(...pos)] = D.ids[cell.key];
  }
  await a.locator('#blueprint').getByText('17 / 18 placed', { exact: false }).waitFor();
  await shift(a, ga, -119.5, 61, -76.5);
  await steer(a, ga, -120, 61, -80);
  await aim(a, -119.5, 62, -79.5);
  await until(() => ga.target()?.prev?.[1] === 62, 'missing plank top face');
  assert.deepEqual(ga.target().prev, [-120, 62, -80]);
  assert((await act(a, { op: 'place' })).ok);
  await b.locator('#recordFlash').getByText(/CREW BUILD COMPLETE/).waitFor();
  await capture(a, 'statue-complete');
  await b.bringToFront();
  await b.keyboard.press('j');
  await b.getByRole('button', { name: 'Statues · 1 miniature waiting' }).click();
  await b.getByRole('button', { name: /Collect Miniature/ }).click();
  await until(() => gb.state.inventory.littlePick === 1, 'peer award missing');
  await capture(b, 'next-statue');
  await b.getByText('Finished plans · 1').click();
  await b.locator('.statue-archive').getByText('Prospector’s pickaxe').waitFor();
  shelf(-100, -90);
  shelf(100, 0);
  block(-100, -90, 'chest');
  const cedar = 'chest:-100,61,-90';
  sea.shared.harvests[cedar] = { shell: 4, emberBeet: 1112, dawnKoi: 2 };
  for (const [page, g, dx] of [
    [a, ga, 0],
    [b, gb, 1]
  ]) {
    await shift(page, g, -99.5 + dx, 61, -87.5);
    await steer(page, g, -100, 61, -90);
    await page.keyboard.press('e');
    await page.getByRole('heading', { name: 'Cedar chest' }).waitFor();
  }
  const take = a.getByRole('heading', { name: 'Withdraw from chest' }).locator('..');
  assert.deepEqual(await take.locator('.chest-item span').allTextContents(), ['Dawn koi', 'Ember beet', 'Pearl shell']);
  assert.equal(await take.locator('.chest-item img').count(), 3);
  for (const amount of [1, 10, 100, 1000, 'All']) {
    await a.getByRole('group', { name: 'Transfer quantity' }).getByRole('button', { name: String(amount), exact: true }).click();
    if (amount === 10) await capture(a, 'cedar-chest');
    const before = sea.shared.harvests[cedar].emberBeet;
    const count = amount === 'All' ? before : amount;
    await take.getByRole('button', { name: 'Take ' + count + ' Ember beet', exact: true }).click();
    await until(() => (sea.shared.harvests[cedar].emberBeet || 0) === before - count, 'chest withdrawal missing');
  }
  await a.getByRole('button', { name: 'Store 1112 Ember beet', exact: true }).click();
  await until(() => sea.shared.harvests[cedar].emberBeet === 1112, 'bulk deposit missing');
  const withdraw = { op: 'transfer', item: 'shell', count: 'all', deposit: false };
  const receipts = await Promise.all([act(a, withdraw), act(b, withdraw)]);
  assert.equal(receipts.filter(r => r.ok).length, 1);
  assert.equal((ga.state.inventory.shell || 0) + (gb.state.inventory.shell || 0), 4);
  await shift(a, ga, 100.5, 61, 2.5);
  await steer(a, ga, 100, 60, 0);
  assert((await act(a, { op: 'select', slot: 7 })).ok);
  assert((await act(a, { op: 'place' })).ok);
  assert.equal(ga.state.base, '100,61,0');
  await shift(b, gb, 101.5, 61, 2.5);
  await steer(b, gb, 100, 61, 0);
  assert.equal((await act(b, { op: 'use' })).ok, false);
  await b.mouse.down();
  await wait(1200);
  await b.mouse.up();
  assert.equal(sea.world.get(100, 61, 0), D.ids.baseMarker);
  await b.keyboard.press('j');
  await b.getByRole('button', { name: 'Unstuck · Return to starter island' }).click();
  const spawn = sea.world.spawn();
  await until(() => Math.hypot(gb.state.player.x - spawn.x, gb.state.player.z - spawn.z) < 1,
    'visitor could not return to the starter island from a protected base');
  await b.waitForFunction(() => !document.querySelector('#panel').open);
  // On this seed Kit stands on the east edge of the platform. Stage the
  // furnishings, then use the real conversation and instrument controls.
  const furnishings = ['cometHearth', 'farmland', 'windchime', 'snowGlobe', 'owlGlobe'];
  furnishings.forEach((id, i) => block(97, 2 - i, id));
  await a.bringToFront();
  await shift(a, ga, 102.5, 61, 1.5);
  if (await a.locator('#panel').evaluate(el => el.open)) await a.locator('#resume').click();
  await a.waitForFunction(() => document.pointerLockElement === document.querySelector('#world') &&
    crewQA.game.residents.length === 6);
  const people = sea.camps.read(ga.crew).people;
  const kit = people.find(p => p.role === 'builder');
  await aim(a, kit.x + .5, kit.y + 1.2, kit.z + .5);
  await a.locator('#targetLabel').filter({ hasText: 'Kit the builder' }).waitFor();
  await capture(a, 'camp-visit');
  await a.keyboard.press('e');
  await a.getByText(/new designs/).waitFor();
  assert.equal(await a.locator('.route-choice').filter({ hasText: 'Garden bed' }).count(), 0);
  await capture(a, 'camp-advice');
  await a.getByRole('button', { name: 'Camp', exact: true }).click();
  await a.locator('.residents .settled').nth(5).waitFor();
  await capture(a, 'camp-roster');
  // Stage three hours of earned stock and the ingredients for today's order.
  ga.state.homestead.since -= 3 * H.hour;
  for (const role of ['gardener', 'cook']) {
    const person = people.find(p => p.role === role);
    await shift(a, ga, person.x + .5, person.y, person.z + 2.5);
    if (role === 'cook') ga.give(H.order(role, sea.utcDay()).cost);
    if (await a.locator('#panel').evaluate(el => el.open)) await a.locator('#resume').click();
    await a.waitForFunction(() => document.pointerLockElement === document.querySelector('#world'));
    await aim(a, person.x + .5, person.y + 1.2, person.z + .5);
    await a.locator('#targetLabel').filter({ hasText: H.residents[role].name }).waitFor();
    await a.keyboard.press('e');
    if (role === 'gardener') await until(() => !sea.camps.status(ga).stock.gardener.count, 'basket was not emptied');
    else {
      await a.getByRole('button', { name: 'Deliver supplies' }).click();
      await a.getByText(/Come back tomorrow/).waitFor();
    }
  }
  await shift(a, ga, 99.5, 61, .5);
  await steer(a, ga, 97, 61, 0);
  await a.keyboard.press('e');
  await a.getByRole('button', { name: 'Play tune' }).click();
  await a.getByText(/Your turn/).waitFor();
  for (const n of ga.melody.notes) await a.locator('.melody-keys button').nth(n).click();
  await a.getByRole('heading', { name: /Perfect echo/ }).waitFor();
  await capture(a, 'camp-music');
  furnishings.forEach((id, i) => {
    sea.world.set(97, 61, 2 - i, 0);
    delete sea.shared.placed[W.key(97, 61, 2 - i)];
  });

  // Stage a deep-water cast on the preceding UTC day and return to the beach.
  const clock = sea.now, oldSlot = ga.state.hotbar[0];
  try {
    sea.now = () => clock() - 86400000;
    sea.world.set(650, 12, 100, D.ids.sand);
    ga.state.inventory.rod = 1;
    ga.state.hotbar[0] = 'rod';
    ga.state.selected = 0;
    await shift(a, ga, 650.5, 13, 100.5);
    await a.locator('#resume').click();
    await a.waitForFunction(() => document.pointerLockElement === document.querySelector('#world'));
    await aim(a, 650.5, 13, 94);
    await a.keyboard.press('e');
    await a.waitForFunction(() => {
      const flash = document.getElementById('recordFlash');
      return flash && getComputedStyle(flash).opacity === '1';
    });
    assert(await a.locator('#recordFlash').evaluate(el => el.scrollWidth <= el.clientWidth));
    await capture(a, 'daily-record');
    await a.keyboard.press('j');
    await a.getByRole('button', { name: 'Angling', exact: true }).click();
    await a.locator('.angling .leading').waitFor();
    await capture(a, 'angling');
  } finally {
    sea.now = clock;
    ga.state.hotbar[0] = oldSlot;
    ga.state.selected = 7;
  }
  await a.getByText(/Collect 1 prize/).waitFor();
  const judge = sea.camps.judge();
  await shift(a, ga, judge.x + .5, judge.y, judge.z + 2.5);
  await a.locator('#resume').click();
  await a.waitForFunction(() => document.pointerLockElement === document.querySelector('#world'));
  await aim(a, judge.x + .5, judge.y + 1.1, judge.z + .5);
  await a.locator('#targetLabel').filter({ hasText: 'Maris' }).waitFor();
  await a.keyboard.press('e');
  await until(() => sea.derby.current()?.paid.includes(ga.crew.number), 'missing record payout');
  block(102, 0, 'portal');
  block(-98, -90, 'portal');
  await shift(b, gb, -97.5, 61.175, -89.5);
  await b.getByRole('heading', { name: 'Portal crossings' }).waitFor();
  await capture(b, 'protected-portals');
  await b.getByRole('button', { name: /102, 61, 0/ }).click();
  await until(() => Math.abs(gb.state.player.x - 102.5) < 0.1, 'crew portal travel failed');
  assert(!sea.canBuild(gb.crew.number, 102, 0));
  // Stage the approach only. Ordinary forward movement commits the crossing.
  await shift(a, ga, D.C.border - 0.12, 12, 0);
  await a.bringToFront();
  if (await a.locator('#panel').evaluate(el => el.open)) await a.locator('#resume').click();
  await aim(a, D.C.border + 10, ga.eye().y, 0);
  await a.keyboard.down('w');
  try {
    await until(() => ga.state.status === 'disaster', 'crossing did not trigger the storm');
  } finally {
    await a.keyboard.up('w');
  }
  await a.locator('#storm').waitFor({ state: 'visible' });
  await until(
    () => ga.state.status === 'alive' && Math.abs(ga.state.player.x - 100.5) < 2,
    'sailor did not respawn at their pennant'
  );
  assert.equal(ga.state.salvaged.length, 1);
  return {
    setup: 'Staged locations, platforms, 17 of 18 statue blocks, storage stock and portal pads',
    pickaxe: 'Pinned a plan, traced the statue, cleared an obstruction, placed the final plank and collected from the other account.',
    activities: 'Staged furnishings, stock, ingredients, melody answer, rod, clock and approaches. Met Kit, collected crops, filled an order, played a concert, caught a daily record and claimed yesterday’s prize.',
    personalClaims: 2,
    sharedWithdrawals: receipts.filter(r => r.ok).length,
    protectedBase: ga.state.base,
    visitorPortal: true,
    stormRespawn: true
  };
};
