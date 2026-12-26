// Loopback only. Use the actual Games link, active world, CSRF session and
// second window, with no intercepted actions or private state changes.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtempSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { launch } = require('./launch.cjs');
const app = require('./preview.cjs');

const captures = process.argv.includes('--capture') ? mkdtempSync(join(tmpdir(), 'bellward-desk-')) : null;
if (captures) process.stdout.write('Screenshots in ' + captures + '\n');
async function shoot(page, name) {
  if (captures) await page.screenshot({ path: join(captures, name + '.png') });
}

async function run() {
  app.locals.playtestAdmin = true;
  const server = app.listen(0, '127.0.0.1');
  let browser;
  try {
    await once(server, 'listening');
    const address = 'http://127.0.0.1:' + server.address().port;
    browser = await launch();
    const context = await browser.newContext({ viewport: { width: 1320, height: 820 } });
    context.setDefaultTimeout(15000);
    const desk = await context.newPage();
    const errors = [];
    context.on('weberror', (e) => errors.push(e.error().message));
    await context.route('https://**', (route) => route.abort());
    await desk.goto(address + '/games');
    await desk.getByRole('link', { name: /Bellward playtest admin/ }).click();
    await desk.locator('#empty').waitFor();
    assert.ok(await desk.locator('#backups').isHidden());
    const opening = context.waitForEvent('page');
    await desk.locator('#open-game').click();
    const game = await opening;
    await game.locator('#hud').waitFor();
    await game.keyboard.press('8');
    await game.locator('#journal-empty').waitFor();
    assert.equal(await game.locator('#active-quests article').count(), 0);
    await game.keyboard.press('Escape');
    await game.keyboard.press('e');
    await game.locator('#quest').filter({ hasText: 'hares' }).waitFor();
    await game.keyboard.press('8');
    await game.locator('#objective').filter({ hasText: '0/2' }).waitFor();
    assert.equal(await game.locator('#active-quests article').count(), 1);
    assert.doesNotMatch(await game.locator('#journal').innerText(), /Pell|Toll|Salt Stair|Glassmere/);
    await game.keyboard.press('Escape');
    const peer = await browser.newPage({ viewport: { width: 1150, height: 850 } });
    peer.setDefaultTimeout(14000);
    peer.on('pageerror', (e) => errors.push(e.message));
    await peer.goto(address + '/bellward/');
    await peer.locator('#companions .companion').filter({ hasText: 'HP 78' }).waitFor();
    const player = desk.locator('#players article').first();
    await desk.locator('#count').filter({ hasText: '2 / 8' }).waitFor();
    await player.locator('.level select').selectOption('5');
    await Promise.all([
      desk.waitForResponse((r) => r.url().endsWith('/admin/players')),
      desk.locator('#refresh').click()
    ]);
    assert.equal(await player.locator('.level select').inputValue(), '5');
    await shoot(desk, 'roster');
    await player.locator('.level button').click();
    await desk.locator('#status').filter({ hasText: 'raised to level 5' }).waitFor();
    await game.locator('#level').filter({ hasText: 'Lv. 5' }).waitFor();
    await peer.locator('.companion-mp').filter({ hasText: 'MP 46' }).waitFor();
    await game.keyboard.press('8');
    assert.equal(await game.locator('#active-quests article').count(), 1);
    await game.keyboard.press('Escape');

    // Walk south of the cargo, turn east to the inn and change the alias twice.
    const walk = async (key, check) => {
      await game.keyboard.down(key);
      try {
        await game.waitForResponse(
          async (r) => r.url().endsWith('/play') && r.ok() && check((await r.json()).me)
        );
      } finally {
        await game.keyboard.up(key);
      }
    };
    await walk('s', (p) => p.z >= 16);
    await walk('d', (p) => p.x >= 2.65);
    await game.keyboard.press('e');
    await game.locator('#leave-room').waitFor();
    await peer.locator('#companions').waitFor({ state: 'hidden' });
    await game.keyboard.press('e');
    const name = game.locator('#character-name');
    await name.fill('Nia <script>');
    await name.press('Enter');
    assert.equal(await name.evaluate((e) => e.checkValidity()), false);
    for (const alias of ['Eira', '星のミラ']) {
      await name.fill(alias);
      await name.press('Enter');
      await game.locator('#kit-status').filter({ hasText: alias }).waitFor();
    }
    await shoot(game, 'rename');
    await game.keyboard.press('Escape');
    await game.locator('#leave-room').click();
    await peer.locator('#companions').filter({ hasText: '星のミラ' }).waitFor();
    await peer.locator('#company').click();
    await peer
      .locator('#roster')
      .filter({ hasText: '#1 星のミラ · Bulwark Lv. 5 · 122 HP · 46 MP' })
      .waitFor();
    await peer.locator('#company-page [data-panel=journal]').click();
    await peer.locator('#journal-empty').waitFor();
    await peer.keyboard.press('Escape');
    await player.locator('.alias').filter({ hasText: '星のミラ' }).waitFor();
    await shoot(desk, 'named');
    await desk.setViewportSize({ width: 375, height: 740 });
    assert.ok(await desk.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await shoot(desk, 'narrow');
    await player.locator('.level select').selectOption('10');
    await player.locator('.level button').click();
    await player.locator('.cap').waitFor();
    await game.locator('#xp').filter({ hasText: 'Max' }).waitFor();
    await peer.locator('.companion-hp').filter({ hasText: 'HP 162' }).waitFor();
    await game.reload();
    await game.locator('#alias').filter({ hasText: '星のミラ' }).waitFor();
    await game.keyboard.press('i');
    await game.locator('#pages [data-panel="skills-page"]').click();
    assert.ok(await game.locator('[data-choice="art-lampguard"]').isEnabled());
    const choice = (key) => game.locator('[data-choice="' + key + '"]');
    assert.equal(await game.locator('#skills-page .tree-node').count(), 10);
    assert.equal(await game.locator('#mastery .learned').count(), 2);
    await choice('art-citadel').filter({ hasText: 'Learned' }).scrollIntoViewIfNeeded();
    await shoot(game, 'mastery');
    await game.setViewportSize({ width: 390, height: 820 });
    await choice('art-citadel').scrollIntoViewIfNeeded();
    assert.ok(await game.locator('#mastery').evaluate((e) => e.scrollWidth <= e.clientWidth));
    await shoot(game, 'mastery-narrow');
    await game.setViewportSize({ width: 1120, height: 810 });
    await choice('art-citadel').click();
    await choice('key-9').click();
    await choice('bind-citadel').click();
    await choice('key-9').filter({ hasText: 'Citadel' }).waitFor();
    await game.keyboard.press('Escape');
    await game.locator('#slots [data-binding="citadel"]').waitFor();
    await player.locator('summary').click();
    await player.locator('.marks input').fill('325');
    await player.locator('.marks button').click();
    await desk.locator('#status').filter({ hasText: 'received 325 marks' }).waitFor();
    await game.waitForResponse(
      async (r) => r.url().endsWith('/play') && r.ok() && (await r.json()).me.marks === 337
    );
    assert.ok(await desk.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await shoot(desk, 'tools');
    await game.close();
    await desk.locator('#count').filter({ hasText: '1 / 8' }).waitFor();
    assert.equal(await player.locator('.number').textContent(), '#1');
    assert.match(await player.locator('.presence').innerText(), /Offline.*You/);
    await player.locator('.item select').selectOption('ore');
    await player.locator('.item input').fill('4');
    await desk.setViewportSize({ width: 1320, height: 1300 });
    await desk.evaluate(() => scrollTo(0, 0));
    await shoot(desk, 'saved');
    await player.locator('.item button').click();
    await desk.locator('#status').filter({ hasText: 'received 4 ore' }).waitFor();
    const back = await context.newPage();
    await back.goto(address + '/bellward/');
    await back.waitForResponse(
      async (r) => r.url().endsWith('/play') && r.ok() && (await r.json()).me.bag.ore === 4
    );
    await desk.locator('#count').filter({ hasText: '2 / 8' }).waitFor();
    desk.once('dialog', (dialog) => dialog.accept());
    await player.locator('.reset').click();
    await desk.locator('#status').filter({ hasText: 'restarted at level 1' }).waitFor();
    await back.waitForResponse(async (r) => {
      if (!r.url().endsWith('/play') || !r.ok()) return false;
      const { me } = await r.json();
      return me.id === 1 && !me.alias && me.marks === 0 && me.stage === 0 && !me.bag.ore;
    });
    await peer.locator('.companion-hp').filter({ hasText: 'HP 78' }).waitFor();
    desk.once('dialog', (dialog) => dialog.accept());
    await desk.locator('#maintenance').click();
    await desk.locator('#mode').filter({ hasText: 'Play closed' }).waitFor();
    for (const page of [back, peer])
      await page.locator('#load-status').filter({ hasText: 'maintenance' }).waitFor();
    await desk.goto(address + '/games');
    await desk.getByRole('link', { name: /Bellward.*under maintenance/ }).waitFor();
    await desk.getByRole('link', { name: /Bellward playtest admin/ }).click();
    await desk.locator('#count').filter({ hasText: '0 / 8 online · 2 saved' }).waitFor();
    await desk.locator('#backups').waitFor();
    assert.ok(await desk.locator('#replace').isDisabled());
    await desk.setViewportSize({ width: 1120, height: 860 });
    await shoot(desk, 'backups');
    const [download] = await Promise.all([desk.waitForEvent('download'), desk.locator('#download').click()]);
    const nameZip = download.suggestedFilename();
    assert.match(nameZip, /^bellward-[0-9TZ-]+\.zip$/);
    const buffer = readFileSync(await download.path());
    assert.ok(buffer.includes(Buffer.from('bellward.json')));
    await download.delete();
    const select = (data) =>
      desk.locator('#archive').setInputFiles({ name: nameZip, mimeType: 'application/zip', buffer: data });
    await select(buffer);
    await player.locator('.level select').selectOption('6');
    await player.locator('.level button').click();
    await player.locator('.job').filter({ hasText: 'Lv. 6' }).waitFor();
    assert.ok(await desk.locator('#replace').isDisabled());
    await select(buffer.subarray(0, -1));
    desk.once('dialog', (dialog) => dialog.accept());
    await desk.locator('#replace').click();
    await desk.locator('#status').filter({ hasText: 'No changes made' }).waitFor();
    await select(buffer);
    await desk.setViewportSize({ width: 375, height: 740 });
    assert.ok(await desk.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await desk.locator('#backups').scrollIntoViewIfNeeded();
    await shoot(desk, 'backups-narrow');
    desk.once('dialog', (dialog) => dialog.dismiss());
    await desk.locator('#replace').click();
    assert.match(await player.locator('.job').innerText(), /Lv. 6/);
    desk.once('dialog', (dialog) => dialog.accept());
    await desk.locator('#replace').click();
    await desk.locator('#status').filter({ hasText: 'Company restored' }).waitFor();
    await player.locator('.job').filter({ hasText: 'Lv. 1' }).waitFor();
    assert.equal(await desk.locator('#archive').inputValue(), '');
    assert.ok(await desk.locator('#replace').isDisabled());
    await desk.locator('#mode').filter({ hasText: 'Play closed' }).waitFor();
    await desk.locator('#maintenance').click();
    await desk.locator('#mode').filter({ hasText: 'World open' }).waitFor();
    assert.ok(await desk.locator('#backups').isHidden());
    await peer.reload();
    await peer.locator('#party').filter({ hasText: '1/8' }).waitFor();
    assert.deepEqual(errors, []);
    process.stdout.write(
      'Games to playtest admin, two live characters, active quests, room renames, mastery and binding, online marks, offline items, reset, maintenance, ZIP backup, restore and rejoin passed.\n'
    );
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    delete app.locals.playtestAdmin;
  }
}

run().catch((error) => {
  process.stderr.write(error.stack + '\n');
  process.exitCode = 1;
});
