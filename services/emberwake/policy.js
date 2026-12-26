const PLAY = 'emberwake.world.play';
const MANAGE = 'emberwake.world.manage';
const EXPORT = 'emberwake.backup.export';
const RESTORE = 'emberwake.backup.restore';
const BUNDLES = { admin: [PLAY, MANAGE, EXPORT, RESTORE], family: [PLAY], user: [PLAY], other: [PLAY] };
module.exports = { PLAY, MANAGE, EXPORT, RESTORE, BUNDLES };
