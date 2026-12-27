// A prepared hunt through an intercepted tab. Positions, starting equipment
// and elapsed rest are fixtures. Every decision and reward goes through play.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');
const { mkdtempSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { World } = require('../../../services/bellward/world');
const { build, stats } = require('../../../services/bellward/inventory');
const { levels } = require('../../../services/bellward/catalog');
const { launch } = require('./launch.cjs');
const app = require('./preview.cjs');

const captures = process.argv.includes('--capture') ? mkdtempSync(join(tmpdir(), 'bellward-scar-')) : null;
if (captures) process.stdout.write('Screenshots in ' + captures + '\n');
async function hunt(page, server) {
  const errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const world = new World({ roll: () => 25 });
  const idle = { action: '', x: 0, z: 0 };
  let now = 10000,
    friend,
    vote;
  function prepare(owner, job, alias, outfit) {
    world.play(owner, idle, now);
    const p = world.characters.get(owner);
    Object.assign(p, { job, alias });
    p.xp[job] = levels[6];
    build(p).outfit = outfit;
    for (const key of Object.values(outfit)) p.bag[key] = 1;
    p.hp = stats(p).hp;
    p.mp = stats(p).mp;
    return p;
  }
  const p = prepare('one', 'Kestrel', 'Sorrel', { weapon: 'Bow', body: 'Coat', offhand: 'Quiver' });
  Object.assign(p.bag, { ore: 1, hide: 1, silk: 1 });
  await page.route('**/bellward/play', async (route) => {
    now += 125;
    if (friend) {
      const reply = world.play('two', vote || idle, now);
      vote = null;
      assert.equal(reply.status, 200);
    }
    const reply = world.play('one', route.request().postDataJSON(), now);
    await route.fulfill({ status: reply.status, json: reply.state || {} });
  });
  const press = (k) => page.keyboard.press(k);
  const shoot = async (id) => {
    if (!captures) return;
    await wait(245);
    await page.screenshot({ path: join(captures, id + '.png') });
  };
  const until = async (rule) => {
    const deadline = Date.now() + 25500;
    while (!rule()) {
      if (Date.now() > deadline)
        throw Error('Timeout ' + rule + ' · ' + p.zone + ' · ' + p.message + ' · ' + errors.join(', '));
      await wait(60);
    }
  };
  const visit = async (zone, name) => {
    const site = world.sites[zone].find((s) => s.id === name || s.name === name);
    Object.assign(p, { zone, x: site.x, z: site.z + 1.7 });
    await wait(530);
    await press('e');
    await wait(360);
  };
  const journal = async (name, task) => {
    await press('8');
    const entries = page.locator('#active-quests article');
    if (!name) await page.locator('#journal-empty').waitFor();
    else await entries.filter({ hasText: task }).waitFor();
    assert.equal(await entries.count(), name ? 1 : 0);
    if (name) await shoot(name);
    await press('Escape');
  };
  const aim = async (zone, species, n = 0) => {
    now += 35000;
    p.hp = stats(p).hp;
    p.mp = stats(p).mp;
    const e = world.foes[zone].filter((e) => e.name === species)[n];
    Object.assign(e, { ...e.home, wait: now + 6000 });
    Object.assign(p, { zone, x: e.x, z: e.z + 6.7 });
    await page.locator('#foe[data-target="' + e.key + '"]').waitFor();
    await press('r');
    await press('g');
    await wait(380);
    return e;
  };
  async function take(zone, species, name, n) {
    const e = await aim(zone, species, n);
    await shoot(name);
    await press('1');
    await until(() => !e.hp);
    assert.equal(p.zone, zone);
    await press('c');
    process.stdout.write(p.message + '\n');
  }
  await page.goto('http://127.0.0.1:' + server.address().port + '/bellward/');
  await page.locator('#hud').waitFor();
  await press('v');
  await journal();
  await visit('rush', 'Jori');
  await journal('float', 'Sedge crab');
  await take('rush', 'Sedge crab', 'crab');
  assert.equal(p.bag.shell, 1);
  await journal('net', 'drawnet');
  await visit('rush', 'net');
  assert.equal(p.net, 'raised');
  await shoot('raised');
  await visit('rush', 'Jori');
  assert.equal(p.bag.Ether, 1);
  assert.equal(p.marks, 42);
  await journal();
  await take('rush', 'Tor ram', 'ram');
  await take('mead', 'Giltwing', 'gilt');
  await take('mead', 'Giltwing', 'gilt-west', 1);
  // Look past the curtain wall at the east landing from the market's edge.
  if (captures) {
    Object.assign(p, { x: 42, z: -2 });
    await wait(710);
    await press('h');
    await page.mouse.move(704, 401);
    await page.mouse.down();
    await page.mouse.move(766, 380);
    await page.mouse.up();
    await page.mouse.wheel(0, 190);
    await wait(400);
    await shoot('arches');
    await press('c');
    await press('h');
  }
  await visit('mead', 'Hal');
  await journal('flock', 'Old Bellwether');
  // Check the ridge on the map before approaching the boss.
  Object.assign(p, { zone: 'scar', x: 0, z: 1 });
  await press('m');
  await page.locator('#map-title').filter({ hasText: 'Brasswind Scar' }).waitFor();
  await shoot('scar-map');
  await press('Escape');
  const boss = await aim('scar', 'Old Bellwether');
  await shoot('bellwether');
  friend = prepare('two', 'Bulwark', 'Fenwick', { weapon: 'Sabre', body: 'Coat', offhand: 'Buckler' });
  Object.assign(friend, { zone: p.zone, x: boss.x, z: boss.z + 2.15 });
  vote = { ...idle, action: 'skill', target: boss.key };
  await until(() => boss.focus === friend.id);
  await press('1');
  for (const [index, hp] of [157, 58].entries()) {
    await until(() => boss.phase === 'toll' && boss.hp === hp);
    await page.locator('#alert').filter({ hasText: 'Outside' }).waitFor();
    await shoot('wave-' + index);
    await until(() => boss.phase !== 'toll');
  }
  await until(() => !boss.hp);
  assert.ok(friend.zone === 'scar' && p.zone === 'scar');
  assert.equal(p.flock, 'return');
  assert.equal(friend.flock, undefined);
  assert.equal(p.bag.curl, undefined);
  await press('6');
  await page.locator('#drops li').nth(1).waitFor();
  const drops = world.snapshot(friend, now).loot.open;
  assert.deepEqual(
    drops.map((d) => d.item),
    ['curl', 'fleece']
  );
  for (const drop of drops) {
    const curl = drop.item === 'curl';
    vote = { ...idle, action: curl ? 'pass' : 'roll', drop: drop.id };
    await page
      .locator('#drops li')
      .filter({ hasText: drop.item })
      .locator(curl ? '.roll' : '.pass')
      .click();
    await until(() => !vote);
  }
  await shoot('horn-lots');
  await press('Escape');
  await visit('mead', 'Hal');
  assert.equal(p.marks, 42 + 72);
  assert.equal(p.bag.fleece, 2);
  await journal();
  now += 61000;
  await until(() => p.bag.curl === 1);
  assert.equal(friend.bag.fleece, 1);
  await visit('city', 'Vey');
  const choose = (id) => page.locator('[data-choice="' + id + '"]:visible').click();
  const tab = (id) => page.locator('#pages [data-panel=' + id + ']').click();
  for (const [slot, id] of [
    ['charm', 'Clasp'],
    ['feet', 'Brogues'],
    ['charm', 'Whorl']
  ]) {
    await press('i');
    await tab('craft');
    await choose(id);
    await until(() => p.bag[id] === 1);
    await press('i');
    await tab('kit-page');
    await choose('slot-' + slot);
    await choose('equip-' + id);
    await until(() => build(p).outfit[slot] === id);
    if (id === 'Whorl') await shoot('whorl');
    await press('Escape');
  }
  assert.deepEqual(errors, []);
  process.stdout.write('Net, hunt, two waves, separate loot votes, all three crafts and equips verified.\n');
}
async function run() {
  const server = app.listen(0, '127.0.0.1');
  let browser;
  try {
    await once(server, 'listening');
    browser = await launch();
    await hunt(await browser.newPage({ viewport: { width: 1440, height: 900 } }), server);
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
