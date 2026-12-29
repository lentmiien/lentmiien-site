// An intercepted playtest tab. Position, starting supplies and boss HP are fixtures.
// Roads, doors, quest acceptance, trade offers and crafting use World.play.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');
const { mkdtempSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { World } = require('../../../services/bellward/world');
const { levels } = require('../../../services/bellward/catalog');
const { launch } = require('./launch.cjs');
const app = require('./preview.cjs');

const captures = process.argv.includes('--capture') ? mkdtempSync(join(tmpdir(), 'bellward-court-')) : null;
if (captures) process.stdout.write('Screenshots in ' + captures + '\n');
async function visit(page, server) {
  const errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const world = new World();
  const idle = { action: '', x: 0, z: 0 };
  let now = 10000;
  world.play('one', idle, now);
  const p = world.party[0];
  Object.assign(p, { zone: 'mead', x: 0, z: -34 });
  p.xp.Bulwark = levels.at(-1);
  Object.assign(p.bag, { ore: 3, silk: 1, shell: 1, wax: 1 });
  await page.route('**/bellward/play', async (route) => {
    const reply = world.play('one', route.request().postDataJSON(), (now += 125));
    await route.fulfill({ status: reply.status, json: reply.state });
  });
  const key = (k) => page.keyboard.press(k);
  const until = async (test) => {
    const deadline = Date.now() + 14000;
    while (!test()) {
      if (errors.length || Date.now() > deadline)
        throw Error(test + ' ' + p.zone + ' ' + p.message + ' ' + errors.join(', '));
      await wait(50);
    }
    await wait(260);
  };
  const pose = async (zone, x, z) => {
    Object.assign(p, { zone, x, z, target: null });
    await wait(650);
  };
  const shoot = async (name) => {
    if (captures) await page.screenshot({ path: join(captures, name + '.png') });
    if (['map', 'watch', 'craft', 'nestmap'].includes(name)) {
      const size = page.viewportSize();
      await page.setViewportSize({ width: 390, height: 844 });
      await wait(180);
      const fits = await page.locator('#kit').evaluate((dialog) => {
        const bounds = dialog.getBoundingClientRect();
        const panels = dialog.querySelectorAll('section:not([hidden])');
        return (
          bounds.left >= 0 &&
          bounds.right <= innerWidth + 1 &&
          Array.from(panels).every((panel) => panel.scrollWidth <= panel.clientWidth + 1)
        );
      });
      if (captures) await page.screenshot({ path: join(captures, name + '-small.png') });
      if (name === 'craft') {
        const separated = await page.locator('[data-choice="RookSabre"] .cost span').evaluateAll((nodes) => {
          const boxes = nodes.map((node) => node.getBoundingClientRect());
          return (
            boxes.length === 4 &&
            boxes.every((box, i) => !i || box.top > boxes[i - 1].bottom || box.left > boxes[i - 1].right + 2)
          );
        });
        assert.ok(separated, 'The four material counts must have space between them.');
      }
      assert.ok(fits, name + ' panel overflowed a narrow viewport');
      await page.setViewportSize(size);
    }
    assert.deepEqual(errors, []);
  };
  const view = async (name, yaw = 0, tilt = 0, steps = 0) => {
    if (!captures) return;
    await key('h');
    await page.mouse.move(704, 401);
    await page.mouse.down();
    await page.mouse.move(704 + yaw * 200, 401 + tilt * 200);
    await page.mouse.up();
    for (let i = 0; i < steps; i++) await page.mouse.wheel(0, 190);
    await wait(770);
    await shoot(name);
    await key('h');
    await key('c');
  };
  const openForge = async () => {
    await key('i');
    await page.locator('#pages [data-panel=craft]').click();
    await page.locator('#recipe-count:visible').waitFor();
    return page.locator('#recipe-count').innerText();
  };
  await page.goto('http://127.0.0.1:' + server.address().port + '/bellward/');
  await page.locator('#hud').waitFor();
  if (process.argv.includes('--low')) {
    await key('k');
    await page.locator('#lightweight').check();
    await page.locator('#still').check();
    await key('Escape');
  } else await key('v');
  await shoot('arch');
  await page.keyboard.down('w');
  await until(() => p.zone === 'rookfast');
  await page.keyboard.up('w');
  await shoot('city');
  await view('gatehouse', 0.27, -0.31, 1);
  await key('m');
  await shoot('map');
  await key('Escape');
  if (captures) {
    await pose('rookfast', 43, 17);
    await view('east', -0.29, -0.23);
    await pose('rookfast', 43, -8);
    await view('span', 1.67, -0.22, 1);
  }
  await pose('rookfast', 10, 21);
  await shoot('castle');
  await pose('rookfast', 10, 18.5);
  await key('e');
  await until(() => p.zone === 'court');
  await shoot('court');
  await view('hall', -0.04, -0.03);
  await pose('court', 0, -5);
  await shoot('throne');
  await view('rose', -0.055, -0.24, 3);
  await pose('court', -1.6, -10.9);
  await view('regent', 0.44, -0.125);
  await pose('court', 0, -11);
  await key('e');
  await until(() => p.swifts === 'asked');
  await pose('court', -6, -4);
  await key('e');
  await until(() => p.hunt === 'sentries');
  await key('8');
  await page.locator('#watch-note').waitFor();
  await shoot('watch');
  await key('Escape');
  await pose('court', 0, 14);
  await key('e');
  await until(() => p.zone === 'rookfast');
  await pose('rookfast', -15, 23);
  await shoot('inn');
  await key('e');
  await until(() => p.zone === 'room');
  assert.equal(p.home, 'rookfast');
  await view('window', 0, -0.13);
  await pose('room', 0, 4.5);
  await key('e');
  await until(() => p.zone === 'rookfast');
  await key('c');
  await pose('rookfast', -31, 17);
  await shoot('market');
  await view('arcade', -0.53, -0.06, 3);
  await key('e');
  await page.locator('#market-title').filter({ hasText: 'Lio' }).waitFor();
  await key('Escape');
  await pose('rookfast', -30, -23);
  await shoot('forge');
  await view('smithy', -0.07, -0.08, 3);
  assert.equal(await openForge(), '33 of 33 recipes');
  const button = page.locator('[data-choice="RookSabre"]:visible');
  await button.waitFor();
  await shoot('craft');
  await button.click();
  await until(() => p.bag.RookSabre);
  await pose('city', 6, 2);
  assert.equal(await openForge(), '24 of 24 recipes');
  assert.equal(await button.count(), 0);
  await key('Escape');
  await pose('wood', -48, 0);
  await view('thorns', -Math.PI / 2, -0.1);
  await page.keyboard.down('a');
  await until(() => p.zone === 'nest');
  await page.keyboard.up('a');
  await key('m');
  await shoot('nestmap');
  await key('Escape');
  // Approach from the east. Backing south through the warning can wake the hind.
  await pose('nest', -12, 0);
  await key('c');
  await shoot('nest');
  await view('clearing', -Math.PI / 2, -0.12);
  await pose('nest', -16, 0);
  if (captures) for (let i = 0; i < 3; i++) await page.mouse.wheel(0, 190);
  const boss = world.foes.nest.at(-1);
  await key('f');
  await until(() => p.target === boss.id);
  await key('g');
  await page.locator('#message').filter({
    hasText: /Bells call guards.*66 base damage.*Normal attacks lose 10 damage.*Roots last up to 1s/
  }).waitFor();
  await shoot('boss');
  if (captures) {
    await key('h');
    await wait(720);
    await shoot('bough');
    await key('h');
  }
  // Let the next normal attack trigger the first warning, then dodge while locked.
  boss.hp = 481;
  const alert = page.locator('#alert');
  await alert.filter({ hasText: 'The White Bough · step outside the gold ring' }).waitFor();
  assert.match(await page.locator('#range').textContent(), /Braced .*ring 5\.5\s*m/);
  const before = p.hp;
  await shoot('warning');
  await page.keyboard.down('s');
  try {
    await alert.filter({ hasText: 'Outside the ring' }).waitFor();
  } finally {
    await page.keyboard.up('s');
  }
  await until(() => boss.phase !== 'toll');
  assert.equal(p.hp, before);
  await key('f');
  await until(() => p.target === null);
  await page.locator('#turn[aria-pressed=false]').waitFor();
  await key('g');
  const message = page.locator('#message');
  assert.match(await message.textContent(), /White Bough.*5\.5 m gold ring/);
  await key('Escape');
  await pose('nest', 3, -8);
  await key('g');
  assert.match(await message.textContent(), /Briar hind.*Defends/);
  assert.doesNotMatch(await message.textContent(), /gold ring/);
  await key('c');
  await pose('nest', 30, 0);
  await page.keyboard.down('d');
  await until(() => p.zone === 'wood');
  await page.keyboard.up('d');
  assert.equal(p.home, 'rookfast');
  assert.deepEqual(errors, []);
  process.stdout.write('Gate, audience, inn, market, forge and nest passed.\n');
}
async function run() {
  const server = app.listen(0, '127.0.0.1');
  let browser;
  try {
    await once(server, 'listening');
    browser = await launch();
    await visit(await browser.newPage({ viewport: { width: 1440, height: 900 } }), server);
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}
run().catch((error) => {
  process.stderr.write(error.stack + '\n');
  process.exitCode = 1;
});
