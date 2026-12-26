const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtempSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const app = require('./preview.cjs');
const { launch } = require('./launch.cjs');

// Walk the real roads and respect the same cooldowns, perception and inventory as a player.
// With --capture, save checkpoints outside the repository for visual comparison.
const capture = process.argv.includes('--capture') ? mkdtempSync(join(tmpdir(), 'bellward-')) : null;
if (capture) process.stdout.write('Screenshots in ' + capture + '\n');
const server = app.listen(0, '127.0.0.1');
let browser, page, s;
const { setTimeout: wait } = require('node:timers/promises');
const log = (...notes) =>
  process.stdout.write(
    [
      new Date().toISOString().slice(11, 19),
      s?.me.zone,
      s?.me.x.toFixed(1),
      s?.me.z.toFixed(1),
      s?.me.hp,
      s?.me.message,
      ...notes
    ].join(' ') + '\n'
  );
const shoot = async (name) => {
  await wait(250);
  if (capture) await page.screenshot({ path: join(capture, 'journey-' + name + '.png') });
  log(name);
};
const press = (k) => page.keyboard.press(k);
const hold = (k) => page.keyboard.down(k),
  release = (k) => page.keyboard.up(k);
async function until(rule, sec = 6) {
  const start = Date.now();
  while (Date.now() - start < sec * 1000) {
    if (s && rule(s.me, s)) return;
    await wait(35);
  }
  throw new Error('timeout ' + rule + ' ' + JSON.stringify(s?.me));
}
async function move(key, rule, sec) {
  await hold(key);
  try {
    await until(rule, sec);
  } finally {
    await release(key);
  }
  await wait(157);
}
async function axis(key, to, delta = 0.55, rate = 5) {
  if (Math.abs(s.me[key] - to) < delta) return;
  const f = s.me[key] > to ? -1 : 1;
  const button = key === 'x' ? (f > 0 ? 'd' : 'a') : f > 0 ? 's' : 'w';
  const sec = 3 + Math.abs(s.me[key] - to) / rate;
  await move(button, (p) => (to - p[key]) * f < delta, sec);
}
const cross = async (key, field) => {
  await move(key, (p) => p.zone === field, 37);
  log('crossed');
};
async function choose(type, item) {
  await press('i');
  await page.locator('#pages [data-panel=' + type + ']').click();
  await page
    .locator('#' + type + ' button[data-choice="' + item + '"]:not(:disabled)')
    .first()
    .click();
  await wait(390);
  log('kit', type, item);
}
async function fight(name, key) {
  const target = () => s.enemies.filter((e) => e.name === name).sort((a, b) => distance(a) - distance(b))[0];
  const distance = (e) => Math.hypot(e.x - s.me.x, e.z - s.me.z);
  let now = Date.now();
  while (distance(target()) > 2.51) {
    const e = target();
    if (e.name === 'Hollow Hart' && e.focus === s.me.id) {
      await until(() => distance(target()) < 2.55, 3);
      break;
    }
    await axis('x', e.x);
    if (distance(target()) > 2.51) await axis('z', e.z + 1.62);
    if (Date.now() - now > 9000) throw new Error('cannot approach ' + name);
  }
  const e = target();
  log('begin', key, e.key, e.phase, distance(e));
  await press('r');
  await wait(180);
  await press(s.me.cooldowns.skill ? 'f' : '1');
  await shoot(key);
  now = Date.now();
  const live = () => s.enemies.find((c) => c.key === e.key);
  let notes = 0,
    braced = false;
  while (live()) {
    if (s.me.zone === 'city') throw new Error('defeat ' + name);
    if (live().pulse && !braced) {
      braced = true;
      notes++;
      await until(() => live().pulse.ms < 2450);
      assert.match(await page.locator('#alert').textContent(), /gold ring/);
      await shoot('toll' + notes);
      if (notes === 1) {
        // Evade the first pulse, hold position for the second.
        await move('s', () => distance(live()) > 4.69, 1.9);
        assert.match(await page.locator('#alert').textContent(), /Outside/);
        await shoot('evade');
        const hp = s.me.hp;
        await until(() => !live().pulse);
        assert.ok(s.me.hp >= hp);
        await until(() => distance(live()) < 2.7);
        assert.equal(await page.locator('#turn').getAttribute('aria-pressed'), 'true');
        await press('f');
        await wait(280);
      }
    }
    if (!live()) break;
    if (!live().pulse) braced = false;
    if (s.me.hp < s.me.maxHp - 34 && s.me.bag.Tonic) await press('2');
    else if (!s.me.cooldowns.skill && !braced) await press('1');
    if (Date.now() - now > 30000) throw new Error('battle timeout ' + name);
    await wait(245);
  }
  if (name === 'Hollow Hart') assert.equal(notes, 2);
  log('win', key);
  await press('c');
}
async function visitPell(result) {
  const pell = () => s.people.find((p) => p.name === 'Pell');
  await axis('z', 60.3);
  await axis('x', -6.2);
  for (let i = 0; i < 4 && Math.hypot(s.me.x - pell().x, s.me.z - pell().z) > 2.75; i++) await axis('z', pell().z);
  await press('e');
  await until((p) => p.thread === result);
  log('Pell', result);
  if (result === 'done') {
    await press('u');
    await press('u');
    await press('j');
    await press('j');
    await shoot('kite');
    await press('c');
  }
  await axis('x', 0);
}
async function toll() {
  const close = () => s.people.some((n) => n.name === 'Toll' && Math.hypot(n.x - s.me.x, n.z - s.me.z) < 2.93);
  await axis('z', -13.61);
  await axis('x', -7.54);
  await until(close, 10);
  await press('e');
}
async function tour() {
  await toll();
  await until((p) => p.survey);
  assert.deepEqual(s.me.survey.heard, []);
  await shoot('toll');
  await axis('x', 0);
  await cross('w', 'downs');
  await press('m');
  await page.locator('#vane-key').waitFor();
  await shoot('chart');
  await press('Escape');
  // Walk the open shelf south of the first sentry, keeping the rope bridge in view.
  await axis('z', 13.05);
  await axis('x', -60.64);
  await axis('z', 7.45);
  await frameVane('salt', -1.37);
  await axis('z', 13.05);
  await axis('x', 39.32);
  await axis('z', -5.72);
  await frameVane('weir', 0.39, true);
  await page.locator('#quest').filter({ hasText: 'Fen vane in Stillwood · 2/3' }).waitFor();
  await axis('z', 1);
  await axis('x', 0);
  await cross('w', 'rise');
  await cross('w', 'wood');
  await skirtHart();
  await axis('x', -9.12);
  await frameVane('fen', 0.03);
  await press('i');
  await page.locator('#pages [data-panel=journal]').click();
  assert.match(await page.locator('#survey-status').innerText(), /Return to Toll/);
  assert.equal(await page.locator('#survey-notes li').count(), 3);
  await shoot('notes');
  await press('Escape');
  await axis('x', 3.86);
  await axis('z', -41.91);
  await axis('x', 9.25);
  await axis('z', -25.5);
  await axis('x', 0);
  await axis('z', -11.74);
  await hold('Shift');
  await axis('z', -2.19, 0.32, 1.5);
  await release('Shift');
  await cross('s', 'rise');
  await cross('s', 'downs');
  await cross('s', 'city');
  await toll();
  await until((p) => p.survey.returned);
  assert.equal(s.me.xp.Bulwark, 0);
  assert.equal(s.me.stage, 0);
  assert.equal(s.me.bag.hide, 1);
  await shoot('reward');
  await clearedJournal();
}
async function clearedJournal() {
  await press('8');
  await page.locator('#journal-empty').waitFor({ timeout: 5000 });
  assert.equal(await page.locator('#active-quests article').count(), 0);
  await press('Escape');
}
async function frameVane(id, yaw, quick = false) {
  await page.mouse.move(704, 401);
  await page.mouse.down();
  await page.mouse.move(704 + yaw * 200, 401);
  await page.mouse.up();
  await press('e');
  await until((p) => p.survey.heard.includes(id));
  await shoot(id);
  if (!quick) await wait(980);
  await press('c');
}
async function skirtHart() {
  await axis('z', -2.54);
  await hold('Shift');
  await axis('z', -11.77, 0.32, 1.5);
  await release('Shift');
  await axis('z', -25.6);
  // The east side leaves room to skirt the seven metre territory.
  await axis('x', 9.22);
  await axis('z', -41.94);
  await axis('x', 3.95);
  await axis('z', -48.18);
}
// No seeded levels, quest flags or inventory. Scout both branches in one
// outing, walking back across each new boundary before trying the lift.
async function view(name, yaw, tilt = 0, steps = 0) {
  await page.mouse.move(704, 401);
  await page.mouse.down();
  await page.mouse.move(704 + yaw * 200, 401 + tilt * 200);
  await page.mouse.up();
  for (let i = 0; i < steps; i++) await page.mouse.wheel(0, 190);
  await wait(steps ? 640 : 320);
  await shoot(name);
  await press('c');
}

// Visit the fold on foot. Compare both sides of both entrances and make
// sure a new courier can stay on the lane without starting a fight.
async function rise() {
  await cross('w', 'downs');
  await axis('z', -55);
  await shoot('last-oaks');
  await axis('z', -71);
  await shoot('rise-approach');
  await cross('w', 'rise');
  await shoot('first-meadow');
  await view('downs-return', Math.PI);
  await axis('z', 28);
  await view('fold', -0.69);
  await axis('z', 17);
  await axis('x', -5.52);
  await until((p, s) => s.people.some((o) => o.name === 'Orla' && Math.hypot(o.x - p.x, o.z - p.z) <= 2.9));
  await press('e');
  await until((p) => p.message.startsWith('Orla'));
  await view('gate', -1.43);
  await press('m');
  await page.locator('#map-title').filter({ hasText: 'Oakfold Rise' }).waitFor();
  assert.match(await page.locator('#routes').innerText(), /Stillwood/);
  assert.match(await page.locator('#routes').innerText(), /Linnet Downs/);
  await shoot('rise-map');
  await press('Escape');
  await axis('x', 0);
  await axis('z', 1);
  await shoot('mixed');
  await axis('z', -35);
  await shoot('first-pines');
  await axis('z', -59);
  await shoot('wood-approach');
  await cross('w', 'wood');
  await shoot('listening');
  await view('rise-return', Math.PI);
  await cross('s', 'rise');
  await view('south', Math.PI);
  await axis('z', 55);
  await view('downs-approach', Math.PI);
  await cross('s', 'downs');
  await view('last-meadow', Math.PI);
  assert.equal(s.me.stage, 0);
  assert.equal(s.me.hp, 78);
  assert.equal(s.me.mp, 30);
  assert.equal(s.me.xp.Bulwark, 0);
}

async function scout() {
  await cross('w', 'downs');
  await axis('z', 13.05);
  await axis('x', -60);
  await axis('z', 0);
  await axis('x', -66);
  await view('span', -Math.PI / 2);
  await cross('a', 'stair');
  await view('stair', -Math.PI / 2);
  await view('return-span', Math.PI / 2);
  await cross('d', 'downs');
  await cross('a', 'stair');
  await axis('x', 46);
  await axis('z', -2);
  await press('e');
  await until((p) => p.stair === 'started');
  await press('m');
  await shoot('stair-map');
  await press('Escape');
  await axis('x', 35);
  await axis('z', 5);
  await view('hens', -1.4);
  await axis('x', 30);
  await axis('z', 22);
  await axis('x', 10);
  await axis('z', 23.5);
  await press('e');
  await until((p) => p.stair === 'secured');
  await view('weight', Math.PI);
  await axis('x', 6);
  await axis('z', 29);
  await axis('x', -45);
  await axis('z', 24);
  await axis('x', -48);
  await axis('z', -12);
  await press('e');
  await until((p) => p.stair === 'done');
  await view('cradle', -1.5);
  await press('e');
  await until((p) => p.zone === 'downs');
  assert.equal(s.me.marks, 40);
  await view('landing', Math.PI / 2);
  await axis('z', 13.05);
  await axis('x', 0);
  await cross('w', 'rise');
  await cross('w', 'wood');
  await skirtHart();
  await axis('x', 0);
  await axis('z', -54);
  await shoot('boardwalk');
  await cross('w', 'mere');
  await shoot('mere');
  await view('return-boardwalk', Math.PI);
  await axis('z', 42);
  await axis('x', -3);
  await press('e');
  await until((p) => p.mere);
  await press('m');
  await shoot('mere-map');
  await press('Escape');
  await press('8');
  assert.match(await page.locator('#mere-note').innerText(), /Wax eel/);
  await shoot('frontier-notes');
  await press('Escape');
  await cross('s', 'wood');
  assert.equal(s.me.hp, 78);
  assert.equal(s.me.xp.Bulwark, 0);
  assert.equal(s.me.stage, 0);
  assert.equal(s.me.survey, undefined);
}

// No inventory, level or location fixture. Start in the court, cross the
// causeway quietly and carry a signal from the ridge to the closed gate.
async function rookfast() {
  await cross('w', 'downs');
  await shoot('downs-north');
  await cross('w', 'rise');
  await axis('z', -55);
  await shoot('rise-north');
  await cross('w', 'wood');
  await view('wood-south', Math.PI);
  await skirtHart();
  await axis('x', 0);
  await axis('z', -53);
  await shoot('wood-north');
  await cross('w', 'mere');
  await shoot('first-spires');
  await hold('Shift');
  await axis('z', -47, 0.5, 1.5);
  await release('Shift');
  await shoot('mere-north');
  await cross('w', 'rush');
  await view('rush-south', Math.PI);
  await shoot('hanging-nets');
  await axis('z', -38);
  await shoot('rush-north');
  await cross('w', 'scar');
  await shoot('brasswind');
  await axis('z', 29);
  await axis('x', 4.5);
  await press('e');
  await until((p) => p.signal === 'waiting');
  await axis('x', 0);
  await axis('z', -0.24, 0.35);
  await axis('x', 27);
  await axis('z', 1.35);
  await axis('x', 30.6);
  await press('e');
  await until((p) => p.signal === 'rung');
  await shoot('signal');
  await press('8');
  assert.match(await page.locator('#signal-note').innerText(), /Guard Aven/);
  await press('Escape');
  await axis('x', 26);
  await view('watch-bell', 1.16, -0.19, 2);
  await axis('z', -0.1, 0.32);
  await axis('x', 0);
  await axis('z', -39);
  await shoot('scar-north');
  await cross('w', 'mead');
  await shoot('crownmead');
  await view('ramparts', 0.05, -0.18, 2);
  await axis('z', -8);
  await shoot('drovers');
  await press('m');
  await page.locator('#map-title').filter({ hasText: 'Crownmead' }).waitFor();
  assert.match(await page.locator('#routes').innerText(), /Rookfast gate.*closed/i);
  await shoot('gate-map');
  await page.locator('#world-chart').click();
  await page.waitForFunction(() => document.getElementById('atlas-sheet').naturalWidth === 4400);
  await shoot('atlas');
  await page.locator('#atlas-road').click();
  await shoot('north-road');
  await page.locator('#atlas-here').click();
  await page.locator('#atlas-view').focus();
  await press('ArrowDown');
  await press('=');
  const offset = () => page.locator('#atlas-marker').evaluate((m) => parseFloat(m.style.top));
  assert.ok((await offset()) < 40);
  await page.locator('#atlas-here').click();
  assert.ok(Math.abs((await offset()) - 50) < 0.5);
  assert.match(await page.locator('#atlas-locator').innerText(), /Crownmead.*Closed/);
  await page.locator('#local-chart').click();
  await page.locator('#map').waitFor();
  await press('Escape');
  await axis('z', -39.4);
  await press('e');
  await until((p) => p.signal === 'done');
  assert.equal(s.me.marks, 36);
  await shoot('guard');
  await clearedJournal();
  await hold('w');
  await wait(1600);
  await release('w');
  await press('e');
  await until((p) => p.message.includes('can’t let anyone'));
  assert.equal(s.me.zone, 'mead');
  assert.ok(s.me.z > -44 && s.me.z < -43);
  await axis('z', -31);
  await view('gate-return', Math.PI);
  for (const field of ['scar', 'rush', 'mere']) {
    await cross('s', field);
    await view(field + '-home', Math.PI);
  }
  await hold('Shift');
  await axis('z', 44, 0.5, 1.5);
  await release('Shift');
  await cross('s', 'wood');
  assert.equal(s.me.signal, 'done');
  assert.equal(s.me.marks, 36);
  assert.equal(s.me.hp, 78);
  assert.equal(s.me.xp.Bulwark, 0);
}

async function run() {
  await once(server, 'listening');
  browser = await launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(0, 200));
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', async (r) => {
    if (r.url().endsWith('/play') && r.ok()) {
      try {
        const next = await r.json();
        s = next;
      } catch (error) {
        if (!page.isClosed()) errors.push(error.message);
      }
    } else if (!r.ok()) errors.push(r.url() + ': ' + r.status());
  });
  await page.goto('http://127.0.0.1:' + server.address().port + '/bellward/');
  await until(() => true, 18);
  await page.locator('#hud').waitFor();
  if (process.argv.includes('--sound')) await press('v');
  if (process.argv.includes('--gate')) {
    await rookfast();
    assert.deepEqual(errors, []);
    log('south gate and return complete');
    return;
  }
  if (process.argv.includes('--rise')) {
    await rise();
    assert.deepEqual(errors, []);
    log('pasture complete');
    return;
  }
  if (process.argv.includes('--scout')) {
    await scout();
    assert.deepEqual(errors, []);
    log('scouting complete');
    return;
  }
  if (process.argv.includes('--survey')) {
    await tour();
    assert.deepEqual(errors, []);
    log('survey complete');
    return;
  }
  await press('e');
  await until((p) => p.stage === 1);
  await shoot('start');
  await axis('z', 2.68);
  await axis('x', -5.3);
  await until((p) => p.x < -4.6);
  await choose('jobs', 'Kestrel');
  assert.equal(s.me.job, 'Kestrel');
  await shoot('archer');
  await choose('jobs', 'Bulwark');
  await axis('x', 0);
  await cross('w', 'downs');
  await shoot('pasture');
  await visitPell('active');
  await axis('z', 61);
  await fight('Tuft hare', 'hare1');
  await axis('x', 6);
  await axis('z', 54);
  await press('e');
  await until((p) => p.bag.reed);
  await shoot('reed');
  await axis('z', 46);
  await axis('x', 11);
  await fight('Tuft hare', 'hare2');
  await axis('x', -8.9);
  await fight('Tuft hare', 'hare3');
  await axis('x', 21);
  await axis('z', 31);
  await press('e');
  await until((p) => p.bag.ore);
  await shoot('lookout');
  await fight('Copperback', 'copperback');
  await until((p) => p.bag.ore === 2);
  await axis('x', 0);
  await cross('s', 'city');
  await axis('z', 2.5);
  await press('e');
  await until((p) => p.stage === 3);
  await axis('x', 5.7);
  await choose('craft', 'Coat');
  await choose('craft', 'Sabre');
  assert.equal(s.me.kit.outfit.body, undefined);
  assert.equal(s.me.kit.outfit.weapon, 'TrainingSabre');
  assert.equal(s.me.bag.Sabre, 1);
  await press('i');
  await page.locator('[data-choice="equip-Sabre"]').click();
  await until((p) => p.kit.outfit.weapon === 'Sabre');
  await page.locator('[data-choice="slot-body"]').click();
  await page.locator('[data-choice="equip-Coat"]').click();
  await until((p) => p.kit.outfit.body === 'Coat');
  await shoot('loadout');
  await press('Escape');
  await shoot('equipped');
  await axis('x', 0);
  await cross('w', 'downs');
  await cross('w', 'rise');
  await cross('w', 'wood');
  await shoot('grove');
  await axis('z', 21);
  await hold('Shift');
  await axis('x', -7.55, 0.55, 1.5);
  await wait(1350);
  assert.ok(s.enemies.filter((e) => e.name === 'Hush moth').every((e) => e.phase === 'roam'));
  assert.ok(s.enemies.some((e) => e.name === 'Hush moth' && Math.hypot(s.me.x - e.x, s.me.z - e.z) < 6));
  await shoot('stealth');
  await release('Shift');
  await axis('x', -9.5);
  await fight('Hush moth', 'moth');
  await axis('x', 0);
  await axis('z', -26.6);
  await shoot('glade');
  await axis('z', -31);
  await until((p, s) => s.enemies.some((e) => e.name === 'Hollow Hart' && e.watch === p.id));
  await shoot('notice');
  await until((p, s) => s.enemies.some((e) => e.name === 'Hollow Hart' && e.focus === p.id));
  await shoot('pursuit');
  await fight('Hollow Hart', 'hart');
  assert.equal(s.me.stage, 4);
  await shoot('hart-done');
  await axis('x', 0);
  await cross('s', 'rise');
  await cross('s', 'downs');
  await visitPell('done');
  await cross('s', 'city');
  await axis('z', 2);
  await press('e');
  await until((p) => p.stage === 5 && p.pin);
  await shoot('done');
  await clearedJournal();
  assert.deepEqual(errors, []);
  log('complete');
}
run()
  .catch(async (e) => {
    process.stderr.write(e.stack + '\n');
    if (page && capture) await shoot('error').catch(() => {});
    process.exitCode = 1;
  })
  .finally(async () => {
    await browser?.close();
    await new Promise((resolve) => {
      server.close(resolve);
    });
  });
