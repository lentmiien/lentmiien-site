const { hasCapabilities } = require('../../utils/authorization');

const PLAY = 'bellward.world.play';
const MANAGE = 'bellward.playtest.manage';
const RESET = 'bellward.courier.reset';
const MAINTAIN = 'bellward.world.maintain';
const EXPORT = 'bellward.world.export';
const RESTORE = 'bellward.world.restore';
const BUNDLES = { admin: [PLAY, MANAGE, RESET, MAINTAIN, EXPORT, RESTORE], family: [PLAY], user: [PLAY] };
// Emergency lock, including the desk. Routine deployment pauses are stored with the company.
const MAINTENANCE = false;
async function listing(req, roleModel, company) {
  if (!req.isAuthenticated?.() || !req.user?._id) return null;
  const options = { roleModel, roleCapabilityBundles: BUNDLES };
  if (!(await hasCapabilities(req.user, [PLAY], options))) return null;
  const manage = !MAINTENANCE && (await hasCapabilities(req.user, [MANAGE], options));
  const maintenance =
    MAINTENANCE || (company && (await company.status().catch(() => ({ paused: true }))).paused);
  return {
    name: 'Bellward · Multiplayer',
    href: '/bellward/',
    adminUrl: manage ? '/bellward/admin' : undefined,
    maintenance: !!maintenance,
    invitation: 'Playtest · 1–8 players'
  };
}

module.exports = { PLAY, MANAGE, RESET, MAINTAIN, EXPORT, RESTORE, BUNDLES, MAINTENANCE, listing };
