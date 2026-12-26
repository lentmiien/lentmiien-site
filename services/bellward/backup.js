const { checkpointZip } = require('../../utils/checkpointZip');
const { VERSION, MAX_BYTES, decode } = require('./checkpoint');
const { WORLD } = require('./repository');

// The envelope belongs to this game, world and schema. Keep the stored
// checkpoint verbatim, including inactive owners and absolute lot deadlines.
const prefix =
  '{"format":"bellward-v1","world":"' + WORLD + '","schemaVersion":' + VERSION + ',"checkpoint":';
const { archive, unpack, MAX_ZIP } = checkpointZip('bellward.json', MAX_BYTES + prefix.length + 1);

function backup(payload) {
  return archive(prefix + payload + '}');
}

function readBackup(zip, now) {
  // Even a full roster, all 256 lots and 10,000 spawns fit this limit.
  const raw = unpack(zip, 131072);
  if (!raw.startsWith(prefix) || !raw.endsWith('}')) throw new Error('Invalid Bellward backup');
  const payload = raw.slice(prefix.length, -1);
  const world = decode(payload, now, { strict: true });
  return { payload, world };
}

module.exports = { backup, readBackup, MAX_ZIP };
