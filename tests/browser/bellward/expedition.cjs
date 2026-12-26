// Exercise the actual preview router with eight independent session cookies.
// No browser renderer, synthetic clock or access to simulation internals.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');
const app = require('./preview.cjs');
const { visitor } = require('./principal.cjs');

async function play(url) {
  const clients = await Promise.all(Array.from({ length: 8 }, () => visitor(url)));
  let states = [];
  const start = Date.now();
  const log = (message) => process.stdout.write(Math.round((Date.now() - start) / 1000) + 's · ' + message + '\n');
  async function step(command = () => ({}), ms = 130) {
    await wait(ms);
    states = await Promise.all(clients.map((client, i) => client(command(i, states[i]?.me))));
  }
  async function until(ready, command, timeout = 12000, interval = 130) {
    const deadline = Date.now() + timeout;
    while (!ready()) {
      if (Date.now() > deadline)
        throw Error(
          'Timeout waiting for ' +
            ready +
            ' at ' +
            JSON.stringify(states.map(({ me }) => [me.zone, me.x, me.z, me.message]))
        );
      await step(command, interval);
    }
  }
  async function align(axis, destination, walk = false) {
    const offset = (i, p) => destination(i) - p[axis];
    await until(
      () => states.every(({ me }, i) => Math.abs(offset(i, me)) < 0.55),
      (i, p) => ({ [axis]: Math.abs(offset(i, p)) < 0.55 ? 0 : Math.sign(offset(i, p)), walk }),
      walk ? 75000 : 12000
    );
  }
  async function hunt(i) {
    const { me, enemies } = states[i];
    const target = enemies.find((e) => e.name === 'Tuft hare' && Math.hypot(e.x - me.x, e.z - me.z) <= 2.9);
    assert.ok(target, 'No hare at the planned nest');
    await step((j) => (j === i ? { action: 'skill', target: target.key } : {}));
    await until(() => !states[i].enemies.some((e) => e.key === target.key));
    await step();
  }
  const ids = () => states.map((s) => s.me.id);
  const lots = () => states.map((s) => s.loot.open.map((e) => e.lot));
  const participants = (entry) => entry.choices.map((c) => c.id).sort();
  await step();
  await step();
  assert.equal(new Set(ids()).size, 8);
  assert.ok(states.every((s) => s.party.length === 8));
  const spare = await visitor(url);
  await spare({}, 409);
  await align('x', () => 0);
  await until(
    () => states.every((s) => s.me.zone === 'downs'),
    (i, p) => (p.zone === 'city' ? { z: -1 } : {})
  );
  if (process.argv.includes('--lamps') || process.argv.includes('--gate')) {
    // Start with the same eight fresh accounts. Nobody has trained, equipped
    // extra gear or taken Sela's request. One friend skips a personal quest.
    const walk = (axis, to) => align(axis, () => to, true);
    const use = () => ({ action: 'use' });
    for (const next of ['rise', 'wood', 'mere']) {
      await until(
        () => states.every((s) => s.me.zone === next),
        (i, p) => (p.zone === next ? {} : { z: -1 }),
        35000
      );
      if (next === 'wood') {
        await align('z', () => -2.6);
        await walk('z', -12);
        await align('z', () => -25.5);
        await align('x', () => 9.25);
        await align('z', () => -42.6);
        await align('x', () => 0);
      }
    }
    if (process.argv.includes('--gate')) {
      const go = (axis, n) => align(axis, () => n);
      const cross = (next) =>
        until(
          () => states.every((s) => s.me.zone === next),
          (i, p) => (p.zone === next ? {} : { z: -1 }),
          35000
        );
      await walk('z', -47);
      await cross('rush');
      await go('z', 28);
      await go('x', -4);
      await step((i) => (i === 7 ? {} : use()));
      assert.ok(states.every(({ me }, i) => !!me.net === (i !== 7) && me.hp === 78));
      log('Eight at Jori’s racks, seven looking for a float.');
      await go('x', 0);
      await go('z', 11);
      await walk('x', 15);
      const crab = states[0].enemies.find((e) => e.name === 'Sedge crab');
      assert.ok(states.every(({ me }) => Math.hypot(me.x - crab.x, me.z - crab.z) < 3));
      await step(() => ({ action: 'skill', target: crab.key }));
      await until(() => states.every((s) => s.loot.open.length === 1));
      const lot = states[0].loot.open[0];
      assert.equal(lot.item, 'shell');
      assert.deepEqual(participants(lot), ids().sort());
      assert.ok(states.every(({ me }, i) => me.xp.Bulwark === 120 && (me.net === 'found') === (i !== 7)));
      await step((i) => ({ action: i === 7 ? 'roll' : 'pass', drop: lot.id }));
      await go('z', 6);
      await go('x', 25);
      await step(use);
      assert.ok(states.slice(0, 7).every((s) => s.me.net === 'raised'));
      await go('x', 0);
      await go('z', 28);
      await go('x', -4);
      await step(use);
      for (const [i, { me }] of states.entries()) {
        assert.equal(me.net, i === 7 ? 'hunting' : 'done');
        assert.equal(me.marks, i === 7 ? 0 : 42);
        assert.equal(me.bag.shell || 0, 0);
      }
      log('Seven net rewards while the shell is still up for a roll.');
      await go('x', 0);
      for (const next of ['scar', 'mead']) await cross(next);
      await go('z', 0);
      await go('z', -39.8);
      await step(use);
      assert.ok(
        states.every(
          ({ me, party }) => party.length === 8 && me.message.includes('Guard Aven') && me.zone === 'mead'
        )
      );
      await go('z', -43);
      await step(use);
      assert.ok(states.every(({ me }) => me.zone === 'rookfast' && me.home === 'city'));
      await until(() => states.every((s) => !s.loot.open.length), undefined, 30000, 350);
      for (const [i, { me, loot }] of states.entries()) {
        assert.equal(me.bag.shell || 0, i === 7 ? 1 : 0);
        assert.equal(loot.results[0].winner, states[7].me.id);
      }
      log('All eight crossed the gate. The late starter won the shell and still needs a float.');
      await go('z', 21);
      await go('x', -15);
      await go('z', 24);
      await step((i) => (i === 7 ? {} : use()));
      await step((i) => (i === 0 ? { action: 'store', item: 'Ether', amount: 1 } : {}));
      for (const [i, { me, party, looks }] of states.entries()) {
        assert.equal(me.home, i === 7 ? 'city' : 'rookfast');
        assert.equal(me.zone, i === 7 ? 'rookfast' : 'room');
        assert.equal(me.storage?.Ether, i === 0 ? 1 : undefined);
        assert.equal(looks.length, 1);
        assert.ok(party.every((other) => other.id === me.id || (!('x' in other) && !('storage' in other))));
      }
      await step((i) => (i === 7 ? {} : { action: 'leave' }));
      log('Seven private rooms, one deposit and one friend still bound to Larkspire.');
      await go('z', 21);
      await go('x', 10);
      await go('z', 18);
      await step(use);
      await step();
      assert.ok(states.every(({ me, looks }) => me.zone === 'court' && looks.length === 8));
      await go('z', -11);
      await step((i) => (i === 7 ? {} : use()));
      await go('z', -6);
      await go('x', -6);
      await step(use);
      for (const [i, { me, party }] of states.entries()) {
        assert.equal(me.swifts, i === 7 ? undefined : 'asked');
        assert.equal(me.hunt, undefined);
        assert.match(me.message, /level 8/);
        assert.ok(party.every((other) => !('swifts' in other)));
      }
      await go('x', 0);
      await go('z', 14);
      await step(use);
      await go('x', 0);
      await go('z', 40);
      await step(use);
      assert.ok(states.every(({ me }, i) => me.zone === 'mead' && me.home === (i === 7 ? 'city' : 'rookfast')));
      log('A shared audience, seven independent requests, eight level checks and the return to Crownmead.');
      return;
    }
    await align('z', () => 42);
    await align('x', () => -3);
    await step((i) => (i === 7 ? {} : use()));
    assert.ok(states.every(({ me }, i) => !!me.mere === (i !== 7) && me.hp === 78));
    log('Eight in Glassmere, seven requests. No damage on the detour.');
    await align('x', () => 6);
    await align('z', () => 36.6);
    await walk('z', 25);
    const eel = states[0].enemies.find((e) => e.name === 'Wax eel');
    assert.ok(states.every(({ me }) => Math.hypot(me.x - eel.x, me.z - eel.z) < 3));
    await step(() => ({ action: 'skill', target: eel.key }));
    await until(() => states.every((s) => s.loot.open.length === 1));
    const lot = states[0].loot.open[0];
    assert.equal(lot.item, 'wax');
    assert.deepEqual(participants(lot), ids().sort());
    assert.ok(states.every(({ me }, i) => me.xp.Bulwark === 120 && !!me.mere?.oil === (i !== 7)));
    // The courier without a quest takes the only wax. The other seven
    // should be able to light both lamps while settlement is pending.
    await step((i) => ({ action: i === 7 ? 'roll' : 'pass', drop: lot.id }));
    await walk('z', 18);
    await walk('x', 28);
    await step(use);
    assert.ok(states.slice(0, 7).every((s) => s.me.mere.east));
    log('One lot, eight shares of EXP and seven east lamps.');
    await walk('x', 0);
    await walk('z', -49);
    await walk('x', 2.2);
    await step(use);
    assert.ok(states.slice(0, 7).every((s) => s.me.mere.north));
    await walk('x', 0);
    await walk('z', 42);
    await walk('x', -3);
    await step(use);
    for (const [i, { me, loot }] of states.entries()) {
      assert.equal(me.mere.done, i !== 7);
      assert.equal(me.marks, i === 7 ? 0 : 56);
      assert.equal(me.bag.wax || 0, i === 7 ? 1 : 0);
      assert.equal(loot.results[0].winner, states[7].me.id);
      assert.equal(me.stage, 0);
    }
    log('Seven rewards, one late acceptance and one wax confirmed.');
    return;
  }
  // Four friends in the south, three to the east and a lone courier to the west.
  await align('z', (i) => (i < 4 ? 59.8 : i === 7 ? 47 : 44));
  await align('x', (i) => (i < 4 ? 1.15 : i === 7 ? -9 : 11));
  await hunt(0);
  assert.deepEqual(lots(), [[1], [1], [1], [1], [], [], [], []]);
  const first = states[0].loot.open[0];
  assert.deepEqual(participants(first), ids().slice(0, 4).sort());
  assert.ok(states.every((s) => !s.me.bag.hide));
  log('First four share lot 1. Four other clients have no claim.');
  // One of the original four now joins the eastern group.
  await align('x', (i) => (i < 3 ? 1.15 : i === 3 ? 0 : i === 7 ? -9 : 11));
  await align('z', (i) => (i < 3 ? 59.8 : i === 7 ? 47 : 44));
  await align('x', (i) => (i < 3 ? 1.15 : i === 7 ? -9 : 11));
  await hunt(4);
  await hunt(7);
  assert.deepEqual(lots(), [[1], [1], [1], [1, 2], [2], [2], [2], []]);
  const [old, second] = states[3].loot.open;
  assert.equal(old.id, first.id);
  assert.deepEqual(participants(second), ids().slice(3, 7).sort());
  assert.ok(old.seconds < second.seconds && old.seconds > 0 && second.seconds <= 60);
  assert.deepEqual(
    states.map((s) => s.me.xp.Bulwark),
    [40, 40, 40, 80, 40, 40, 40, 100]
  );
  assert.deepEqual(
    states.map((s) => s.me.bag.hide || 0),
    [0, 0, 0, 0, 0, 0, 0, 1]
  );
  log(
    'Lot 1 has ' +
      old.seconds +
      's left, lot 2 has ' +
      second.seconds +
      's. The third hide is already in the solo pack.'
  );
  // The solo hunter cannot vote in either hunt, even given the true IDs.
  for (const entry of [old, second]) {
    await wait(135);
    await clients[7]({ action: 'roll', drop: entry.id }, 404);
  }
  await step((i) =>
    i < 3 ? { drop: old.id, action: i === 1 ? 'pass' : 'roll' } : i < 6 ? { action: 'pass', drop: second.id } : {}
  );
  await step();
  const rolls = states[3].loot.open[0].choices.filter((c) => c.roll > 0);
  assert.equal(rolls.length, 2);
  assert.equal(
    rolls.every((c) => Number.isInteger(c.roll) && c.roll >= 1 && c.roll <= 100),
    true
  );
  const high = Math.max(...rolls.map((c) => c.roll));
  const leaders = rolls.filter((c) => c.roll === high).map((c) => c.id);
  await until(() => states[3].loot.results.length === 1, undefined, 65000, 550);
  assert.deepEqual(
    states[3].loot.open.map((e) => e.id),
    [second.id]
  );
  log('Lot 1 settled while lot 2 is still open.');
  await until(() => states.every((s) => !s.loot.open.length), undefined, 18000, 480);
  await step();
  const [fallback, highest] = states[3].loot.results;
  assert.ok(leaders.includes(highest.winner));
  assert.equal(highest.score, high);
  assert.equal(fallback.score, null);
  assert.equal(fallback.winner, states[6].me.id);
  for (const [i, s] of states.entries()) {
    const results = i < 3 ? [highest] : i === 3 ? [fallback, highest] : i === 7 ? [] : [fallback];
    assert.deepEqual(s.loot.results, results);
    assert.equal(s.me.bag.hide || 0, Number(i === 7 || results.some((r) => r.winner === s.me.id)));
  }
  log('Eligible winners and private receipts confirmed. Three hunts, three hides, eight sessions.');
}

async function check() {
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    await play('http://127.0.0.1:' + server.address().port + '/bellward/');
  } finally {
    await new Promise((resolve) => {
      server.close(resolve);
    });
  }
}
check().catch((error) => {
  process.stderr.write(error.stack + '\n');
  process.exitCode = 1;
});
