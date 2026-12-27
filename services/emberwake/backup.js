'use strict';
const State = require('./state');
const { problem } = require('./repository');
const { checkpointZip } = require('../../utils/checkpointZip');
const { archive: pack, unpack, MAX_ZIP } = checkpointZip('emberwake.json', State.MAX_BYTES);

function archive(raw) {
  try {
    return pack(raw);
  } catch {
    throw problem('CHECKPOINT_INVALID');
  }
}

function readArchive(zip, now) {
  try {
    const raw = unpack(zip);
    const save = JSON.parse(raw);
    // Accept only the canonical output of the game. Keep time-based expiry
    // for the next voyage, so restoring a backup preserves its exact payload.
    if (save.version !== State.VERSION || State.encode(save) !== raw || save.arena.expedition.bout?.touched > now ||
        save.crew.some(r => r.data.reviveUntil > now + State.RESCUE_MS)) throw Error();
    return raw;
  } catch {
    throw problem('INVALID_BACKUP');
  }
}
module.exports = { archive, readArchive, MAX_ZIP };
