'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const share = 'LentmiienBackup';
const mount = '/mnt/lentmiien-backup';

function nasRoot(host, platform = process.platform, readMounts = () => fs.readFileSync('/proc/self/mountinfo', 'utf8')) {
  if (!host || host.length > 128 || !host.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))) {
    throw new Error('Expected a NAS hostname or IPv4 address');
  }
  if (platform === 'win32') return path.win32.join('\\\\' + host, share);
  if (platform !== 'linux') throw new Error('Unsupported platform');

  // Never report success by writing into an unmounted local directory.
  const matches = readMounts().split('\n').filter(line => line.split(' ')[4] === mount);
  const [type, source] = matches.length === 1 ? matches[0].split(' - ')[1].split(' ') : [];
  if (!['cifs', 'smb3'].includes(type) || source !== `//${host}/${share}`) {
    throw new Error('Missing or unexpected SMB mount');
  }
  return mount;
}

function testRoundTrip(root, io = fs) {
  const id = randomUUID();
  const file = path.join(root, `lentmiien-test-${id}.txt`);
  const expected = Buffer.from(`Lentmiien NAS test ${id}\n`);
  // Start cleanup only once we own this file.
  const writer = io.openSync(file, 'wx', 0o600);
  try {
    try {
      io.writeFileSync(writer, expected);
      io.fsyncSync(writer);
    } finally {
      io.closeSync(writer);
    }

    const reader = io.openSync(file, 'r');
    try {
      const actual = Buffer.alloc(expected.length + 1);
      let offset = 0;
      while (offset < actual.length) {
        const count = io.readSync(reader, actual, offset, actual.length - offset, null);
        if (!count) break;
        offset += count;
      }
      if (!actual.subarray(0, offset).equals(expected)) {
        throw Object.assign(new Error('NAS content mismatch'), { code: 'MISMATCH' });
      }
    } finally {
      io.closeSync(reader);
    }
  } finally {
    io.unlinkSync(file);
  }
}

if (require.main === module) {
  let stage = 'checking NAS address and share mount';
  try {
    const root = nasRoot(process.argv[2]);
    stage = 'testing file access';
    testRoundTrip(root);
    process.stdout.write('PASS: NAS write, read, exact content check and deletion succeeded.\n');
  } catch (error) {
    process.exitCode = 1;
    const code = error.code || 'INVALID_TARGET';
    const operation = error.syscall || stage;
    require('../utils/logger').error(`NAS test failed during ${operation} (${code})`, { category: 'backup:nas' });
  }
}

module.exports = { nasRoot, testRoundTrip };
