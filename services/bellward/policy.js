const { hasCapabilities } = require('../../utils/authorization');

const PLAY = 'bellward.world.play';
const MANAGE = 'bellward.playtest.manage';
const BUNDLES = { admin: [PLAY, MANAGE], family: [PLAY], user: [PLAY] };
const MAINTENANCE = false;
async function listing(req, roleModel) {
  if (!req.isAuthenticated?.() || !req.user?._id) return null;
  const options = { roleModel, roleCapabilityBundles: BUNDLES };
  if (!(await hasCapabilities(req.user, [PLAY], options))) return null;
  const manage = !MAINTENANCE && (await hasCapabilities(req.user, [MANAGE], options));
  return {
    name: 'Bellward · Multiplayer',
    href: '/bellward/',
    adminUrl: manage ? '/bellward/admin' : undefined,
    maintenance: MAINTENANCE,
    invitation: 'Playtest · 1–8 players'
  };
}

module.exports = { PLAY, MANAGE, BUNDLES, MAINTENANCE, listing };
