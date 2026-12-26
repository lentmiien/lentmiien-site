'use strict';
const { crc32 } = require('node:zlib');
const { isUtf8 } = require('node:buffer');
const State = require('./state');
const { problem } = require('./repository');

// One deterministic ZIP "store" entry, no optional fields or descriptors.
// Compare the entire framing on import instead of interpreting uploaded paths,
// offsets, sizes or compression instructions. The checkpoint is already bounded.
const name = Buffer.from('emberwake.json');
const start = 30 + name.length;
const trailer = 46 + name.length + 22;
const MAX_ZIP = start + State.MAX_BYTES + trailer;
function archive(raw) {
  const data = Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
  if (data.length > State.MAX_BYTES) throw problem('CHECKPOINT_INVALID');
  const local = Buffer.alloc(start);
  local.writeUInt32LE(0x04034b50);
  local.writeUInt16LE(10, 4); // ZIP 1.0
  local.writeUInt16LE(0x21, 12); // DOS date 1980-01-01
  local.writeUInt32LE(crc32(data), 14);
  local.writeUInt32LE(data.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(name.length, 26);
  name.copy(local, 30);

  const directory = Buffer.alloc(46 + name.length);
  directory.writeUInt32LE(0x02014b50);
  directory.writeUInt16LE(10, 4);
  local.copy(directory, 6, 4, 30);
  name.copy(directory, 46);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(start + data.length, 16);
  return Buffer.concat([local, data, directory, end]);
}

function readArchive(zip, now) {
  try {
    if (!Buffer.isBuffer(zip) || zip.length <= start + trailer || zip.length > MAX_ZIP) throw Error();
    const data = zip.subarray(start, -trailer);
    if (!isUtf8(data) || !archive(data).equals(zip)) throw Error();
    const raw = data.toString();
    // Bound nesting before allocating a tree. JSON.parse checks syntax.
    let depth = 0, quoted = false;
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i];
      if (quoted && c === '\\') i++;
      else if (c === '"') quoted = !quoted;
      else if (!quoted) {
        if (c === '[' || c === '{') depth++;
        if (c === ']' || c === '}') depth--;
        if (depth > 16 || depth < 0) throw Error();
      }
    }
    const save = JSON.parse(raw);
    // Accept only the canonical output of the game. Keep time-based expiry
    // for the next voyage, so restoring a backup preserves its exact payload.
    if (save.version !== State.VERSION || State.encode(save) !== raw ||
        save.crew.some(r => r.data.reviveUntil > now + State.RESCUE_MS)) throw Error();
    return raw;
  } catch {
    throw problem('INVALID_BACKUP');
  }
}
module.exports = { archive, readArchive, MAX_ZIP };
