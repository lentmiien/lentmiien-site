// Inspect both replacement lives and real status snapshots with a stopped
// clock between commands. No override is exposed by the application.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtempSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { World } = require('../../../services/bellward/world');
const { build, gainExperience } = require('../../../services/bellward/inventory');
const { levels } = require('../../../services/bellward/catalog');
const { launch } = require('./launch.cjs');
const app = require('./preview.cjs');

async function inspect(page, url) {
  const captures = process.argv.includes('--capture')
    ? mkdtempSync(join(tmpdir(), 'bellward-status-'))
    : null;
  if (captures) process.stdout.write('Screenshots in ' + captures + '\n');
  const shoot = async (name) => {
    if (!captures) return;
    await page.waitForTimeout(900);
    await page.screenshot({ path: join(captures, name + '.png') });
  };
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const w = new World({ roll: () => 1 });
  let now = 10000;
  w.play('one', { x: 0, z: 0, action: '' }, now);
  const p = w.party[0];
  p.job = 'Kestrel';
  gainExperience(p, levels[5]);
  build(p).sets[0][9] = 'tailwind';
  for (const zone of ['downs', 'mere']) {
    const e = w.foes[zone].find((a) => a.home.rare);
    Object.assign(p, { zone, x: e.x, z: e.z + 3 });
    w.hit(p, e, e.hp, now, 'attack');
  }
  now += 60000;
  w.tick(now);
  const face = (zone) => {
    const rare = w.foes[zone].find((a) => a.home.rare);
    Object.assign(p, { zone, x: rare.x, z: rare.z + 3.6, target: null, last: now, message: '' });
    return rare;
  };
  const hare = face('downs');
  await page.route('**/bellward/play', async (route) => {
    const input = route.request().postDataJSON();
    const state = input.action ? w.play('one', input, (now += 125)).state : w.snapshot(p, now);
    await route.fulfill({ json: state });
  });
  const press = (key) => page.keyboard.press(key);
  const has = (selector, hasText) => page.locator(selector).filter({ hasText }).waitFor();
  await page.goto(url);
  await has('#enemy-name', '★ Mooncrest hare');
  await press('g');
  await has('#message', /Rare.*Attack down.*hide 100%.*Bitterleaf 35%.*silk 20%/);
  await shoot('hare');
  w.hit(p, hare, hare.hp, now, 'attack');
  await has('#message', /hide.*Bitterleaf.*silk/);
  await press('i');
  await page.locator('[data-choice="drink-Bitterleaf"]').click();
  await has('#kit-status', '25% status resistance');
  await press('Escape');
  const moth = face('mere');
  await has('#enemy-name', '★ Lantern moth');
  await press('g');
  await has('#message', /Rare.*Poison.*wax 35%.*quill 20%/);
  await shoot('moth');
  await press('0');
  await page.locator('#status-bar [data-effect="attackUp"]').waitFor();
  w.strike('mere', moth, p, now);
  const bar = page.locator('#status-bar');
  await bar.locator('[data-effect="poison"]').waitFor();
  assert.match(
    await bar.getAttribute('aria-label'),
    /Haste.*Attack up.*Poison · −2 HP every 2s · 6s.*Bitterleaf/
  );
  assert.equal(await bar.locator('svg').count(), 4);
  await shoot('effects');
  await bar.click();
  await has('#resistance', '25%');
  await has('#active-effects', /Attack up.*Poison/);
  assert.equal(
    await page.locator('#stat-lines tr').filter({ hasText: 'Attack' }).locator('td').last().textContent(),
    '16'
  );
  await shoot('stats');
  await page.setViewportSize({ width: 320, height: 568 });
  assert.ok(await page.locator('#kit').evaluate((kit) => kit.scrollWidth <= kit.clientWidth + 1));
  await press('Escape');
  now += 1000;
  w.tick(now);
  await has('.number.poison', '−2');
  now += 4000;
  await has('#status-bar [data-effect="poison"]', '1s');
  assert.equal(await bar.locator('svg').count(), 2);
  now += 120000;
  await bar.waitFor({ state: 'hidden' });
  // The same eligible courier sees personal evidence beside the common
  // material, then only the material once they have the oil.
  const eel = w.foes.mere.find((e) => e.name === 'Wax eel');
  Object.assign(p, {
    x: eel.x,
    z: eel.z + 2,
    mere: { oil: false, north: false, east: false, done: false }
  });
  await has('#enemy-name', 'Wax eel');
  await press('g');
  await has('#message', /Personal · Lamp oil 100%.*wax 90%/);
  w.roll = () => 100;
  w.hit(p, eel, eel.hp, now, 'attack');
  await has('#message', /No materials.*Lamp oil secured/);
  const next = w.foes.mere.find((e) => e.name === 'Wax eel' && e.hp > 0);
  Object.assign(p, { x: next.x, z: next.z + 2 });
  await has('#enemy-name', 'Wax eel');
  await press('g');
  await has('#message', /wax 90%/);
  assert.doesNotMatch(await page.locator('#message').textContent(), /Lamp oil/);
  // A field tonic has the same remaining time on the bar and in the pack.
  // Resume the seat after the two-minute status expiry above.
  w.play('one', { x: 0, z: 0, action: '' }, now);
  p.target = next.id;
  p.bag.Tonic = 2;
  p.hp = 35;
  await press('2');
  const shortcut = '[data-binding="tonic"]';
  await has(shortcut + ' .count', '15s');
  await press('i');
  const drink = '[data-choice="drink-Tonic"]';
  await has(drink, '15s');
  assert.ok(await page.locator(drink).isDisabled());
  await page.locator(drink).scrollIntoViewIfNeeded();
  await shoot('tonic');
  now += 15000;
  await has(drink, 'Drink');
  assert.ok(await page.locator(drink).isEnabled());
  assert.equal(p.bag.Tonic, 1);
  assert.deepEqual(errors, []);
  process.stdout.write(
    'Both rares, drop previews, quest evidence, three awards, drink, buff, poison and expiry passed.\n'
  );
}

async function run() {
  const server = app.listen(0, '127.0.0.1');
  let browser;
  try {
    await once(server, 'listening');
    browser = await launch();
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.setDefaultTimeout(15000);
    await inspect(page, 'http://127.0.0.1:' + server.address().port + '/bellward/');
  } finally {
    await browser?.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((e) => {
  process.stderr.write(e.stack + '\n');
  process.exitCode = 1;
});
