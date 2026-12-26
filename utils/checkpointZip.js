'use strict';
const { crc32 } = require('node:zlib');
const { isUtf8 } = require('node:buffer');

// One deterministic ZIP "store" entry, no optional fields or descriptors.
// Compare the entire framing on import instead of interpreting uploaded paths,
// offsets, sizes or compression instructions. The checkpoint is already bounded.
function checkpointZip(filename, maxBytes) {
  const name = Buffer.from(filename);
  const start = 30 + name.length;
  const trailer = 46 + name.length + 22;
  const MAX_ZIP = start + maxBytes + trailer;
  function archive(raw) {
    const data = Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
    if (data.length > maxBytes) throw new RangeError('Checkpoint too large');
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

  function unpack(zip, maxStructures = Infinity) {
    if (!Buffer.isBuffer(zip) || zip.length <= start + trailer || zip.length > MAX_ZIP) throw Error();
    const data = zip.subarray(start, -trailer);
    if (!isUtf8(data) || !archive(data).equals(zip)) throw Error();
    const raw = data.toString();
    // Bound nesting and the number of containers and properties before
    // allocating a tree. Long arrays of numeric deadlines remain inexpensive.
    let depth = 0,
      quoted = false;
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i];
      if (quoted && c === '\\') i++;
      else if (c === '"') quoted = !quoted;
      else if (!quoted) {
        if ((c === '[' || c === '{' || c === ':') && --maxStructures < 0) throw Error();
        if (c === '[' || c === '{') depth++;
        if (c === ']' || c === '}') depth--;
        if (depth > 16 || depth < 0) throw Error();
      }
    }
    return raw;
  }
  return { archive, unpack, MAX_ZIP };
}

module.exports = { checkpointZip };
