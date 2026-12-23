const { hasCapabilities } = require('../../utils/authorization');

const PLAY = 'bellward.world.play';
const BUNDLES = { admin: [PLAY], family: [PLAY], user: [PLAY] };
const MAINTENANCE = false;
async function listing(req, roleModel) {
  if (!req.isAuthenticated?.() || !req.user?._id) return null;
  if (!(await hasCapabilities(req.user, [PLAY], { roleModel, roleCapabilityBundles: BUNDLES }))) return null;
  return {
    name: 'Bellward · Multiplayer',
    href: '/bellward/',
    maintenance: MAINTENANCE,
    invitation: 'Playtest · 1–8 players'
  };
}

module.exports = { PLAY, BUNDLES, MAINTENANCE, listing };
