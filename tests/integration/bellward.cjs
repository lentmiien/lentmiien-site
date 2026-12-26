// Standalone drill with a fresh, disposable local MongoDB. No site settings,
// production collections or externally supplied database URI are used.
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { Company } = require('../../services/bellward/company');
const { Repository, WORLD } = require('../../services/bellward/repository');
const model = require('../../models/bellward_world');
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' }).trim();
const idle = { x: 0, z: 0, action: '' };
const log = { error() {}, notice() {} };

async function drill() {
  const id = docker(
    'run',
    '--rm',
    '--pull=never',
    '-d',
    '-p',
    '127.0.0.1::27017',
    '--tmpfs',
    '/data/db',
    'mongo:8.0'
  );
  const open = () => new Company({ log });
  try {
    const address = docker('port', id, '27017/tcp');
    assert.match(address, /^127\.0\.0\.1:\d+$/);
    await mongoose.connect('mongodb://' + address + '/bellward_test', { serverSelectionTimeoutMS: 15000 });
    const first = open();
    assert.deepEqual((await first.players()).players, []);
    assert.equal(await model.countDocuments(), 0);
    const a = await first.play('one', { ...idle, action: 'use' });
    assert.equal(a.state.me.marks, 12);
    await first.play('two', idle);
    const competing = open();
    await assert.rejects(competing.play('other', idle), { status: 503 });
    await first.shutdown();

    const second = open();
    const { players } = await second.players('one');
    assert.equal(players.length, 2);
    assert.ok(players.every((p) => !p.online));
    assert.equal(players[0].marks, 12);
    // Each successful edit rotates its reference, including offline edits.
    let courier = players[0];
    async function grant(action, details) {
      const { visit, job, level: from } = courier;
      const result = await second.change('two', action, { visit, job, from, ...details });
      assert.equal(result.status, 200);
      courier = result.state.players.find((player) => player.id === courier.id);
      assert.notEqual(courier.visit, visit);
    }
    await grant('item', { item: 'Coat', amount: 1 });
    await grant('item', { item: 'RookSabre', amount: 1 });
    await grant('level', { to: 10 });
    assert.equal((await second.maintenance('two', true)).paused, true);
    const { zip } = await second.backup();
    await second.shutdown();
    const backup = await model.findById(WORLD).lean();
    assert.equal(backup.writer, null);
    assert.equal(backup.paused, true);

    const third = open();
    assert.equal((await third.play('one', idle)).closed, true);
    await third.maintenance('two', false);
    const back = await third.play('one', idle);
    assert.equal(back.state.me.bag.Coat, 1);
    assert.equal(back.state.me.stage, 1);
    assert.equal(back.state.me.level, 10);
    assert.equal(back.state.me.bag.RookSabre, 1);
    const peer = (await third.play('two', idle)).state.me;
    assert.equal(peer.bag.Coat, undefined);
    assert.equal(peer.level, 1);
    assert.equal(peer.bag.RookSabre, undefined);
    await third.shutdown();

    // Restore into a different empty database and read through the real adapter.
    const restored = mongoose.connection.useDb('bellward_restore').model('BellwardWorld', model.schema);
    await restored.collection.insertOne(backup);
    const recovery = new Company({ repository: new Repository(restored), log });
    assert.equal((await recovery.status()).paused, true);
    await recovery.maintenance('two', false);
    const restoredCourier = (await recovery.play('one', idle)).state.me;
    assert.equal(restoredCourier.bag.Coat, 1);
    assert.equal(restoredCourier.bag.RookSabre, 1);
    assert.equal(restoredCourier.level, 10);
    await recovery.shutdown();
    // The operator ZIP alone must also restore the game into a fresh company.
    const blank = mongoose.connection.useDb('bellward_archive').model('BellwardWorld', model.schema);
    const destination = new Company({ repository: new Repository(blank), log });
    const paused = await destination.maintenance('two', true);
    const result = await destination.restore('two', zip, paused.revision);
    assert.equal(result.status, 200);
    const imported = await blank.findById(WORLD).lean();
    assert.equal(imported.payload, backup.payload);
    assert.equal(imported.revision, paused.revision + 1);
    assert.notEqual(imported.epoch, backup.epoch);
    assert.equal(imported.writer, null);
    assert.equal(imported.paused, true);
    await destination.shutdown();
    const resumed = new Company({ repository: new Repository(blank), log });
    assert.equal((await resumed.play('one', idle)).closed, true);
    await resumed.maintenance('two', false);
    assert.equal((await resumed.play('one', idle)).state.me.bag.RookSabre, 1);
    assert.equal((await resumed.play('two', idle)).state.me.level, 1);
    await resumed.shutdown();
    process.stdout.write(
      'MongoDB writer fence, shutdown, offline grant, maintenance, restart, collection and ZIP restores passed.\n'
    );
  } finally {
    try {
      await mongoose.disconnect();
    } finally {
      docker('rm', '-f', id);
    }
  }
}

drill().catch((error) => {
  process.stderr.write(error.stack + '\n');
  process.exitCode = 1;
});
