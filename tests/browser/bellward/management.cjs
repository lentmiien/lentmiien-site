// Loopback only. Use the actual Games link, active world, CSRF session and
// second window, with no intercepted actions or private state changes.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtempSync } = require('node:fs');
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
    await player.locator('select').selectOption('5');
    await Promise.all([
      desk.waitForResponse((r) => r.url().endsWith('/admin/players')),
      desk.locator('#refresh').click()
    ]);
    assert.equal(await player.locator('select').inputValue(), '5');
    await shoot(desk, 'roster');
    await player.locator('button').click();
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
        await game.waitForResponse(async (r) => r.url().endsWith('/play') && r.ok() && check((await r.json()).me));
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
    await peer.locator('#roster').filter({ hasText: '#1 星のミラ · Bulwark Lv. 5 · 122 HP · 46 MP' }).waitFor();
    await peer.locator('#company-page [data-panel=journal]').click();
    await peer.locator('#journal-empty').waitFor();
    await peer.keyboard.press('Escape');
    await player.locator('.alias').filter({ hasText: '星のミラ' }).waitFor();
    await shoot(desk, 'named');
    await desk.setViewportSize({ width: 375, height: 740 });
    assert.ok(await desk.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await shoot(desk, 'narrow');
    await player.locator('select').selectOption('7');
    await player.locator('button').click();
    await player.locator('.cap').waitFor();
    await game.locator('#xp').filter({ hasText: 'Max' }).waitFor();
    await peer.locator('.companion-hp').filter({ hasText: 'HP 138' }).waitFor();
    await game.reload();
    await game.locator('#alias').filter({ hasText: '星のミラ' }).waitFor();
    await game.keyboard.press('i');
    await game.locator('#pages [data-panel="skills-page"]').click();
    assert.ok(await game.locator('[data-choice="art-lampguard"]').isEnabled());
    await game.close();
    await desk.locator('#count').filter({ hasText: '1 / 8' }).waitFor();
    assert.equal(await player.locator('.number').textContent(), '#2');
    assert.deepEqual(errors, []);
    process.stdout.write(
      'Games to playtest admin, two live characters, active quests, room renames, job increases, cap, reload and expiry passed.\n'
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
