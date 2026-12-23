const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const State = require('../../../services/emberwake/state');
const { Simulation } = require('../../../services/emberwake/simulation');
const alice = 'a'.repeat(24);

function face(g, site, along = 0) {
  const [x, y, z] = Array.isArray(site) ? site : [site.x, site.y, site.z];
  Object.assign(g.state.player, {
    x: x + .5 + along * 2, y: y + .01, z: z + (along ? .5 : 2.5),
    yaw: along * Math.PI / 2, pitch: Math.atan2(-1.13, 2)
  });
  expect(g.target()).toMatchObject({ x, y, z });
}
function use(g, site, along) {
  face(g, site, along);
  return g.sea.action(g, { op: 'use' }).ok;
}
function craft(g, id) {
  const recipe = D.recipes.find(r => r.out === id);
  // Supply ordinary ingredients only. Quest items must come from the real caches.
  g.give(Object.fromEntries(Object.entries(recipe.cost).filter(([key]) => !W.realms.boundRelics.includes(key))));
  g.world.set(42, 70, 42, D.ids[recipe.station]);
  g.state.placed['42,70,42'] = D.ids[recipe.station];
  Object.assign(g.state.player, { x: 42.5, y: 71, z: 42.5 });
  g.nearbyStations = null;
  expect(g.craft(id, 2)).toBe(false);
  expect(g.craft(id)).toBe(true);
}
function highwater() {
  const sea = new Simulation(State.initial(123)), g = sea.connect(alice);
  g.world.set(100, 61, 0, D.ids.baseMarker);
  g.state.base = '100,61,0';
  g.state.placed[g.state.base] = D.ids.baseMarker;
  delete g.state.inventory.baseMarker;
  const finds = ['home', 'reach', 'light', 'dark', 'glass', 'loom'].flatMap(id => W.realms.caches[id].map(c => c.id));
  Object.assign(g.state.quest, { restored: true, expeditionOpen: true, finds,
    frontierOpen: ['glass', 'loom'], wards: ['glass', 'loom'], echoes: ['glass', 'loom'],
    highwaterOpen: ['bloom', 'deep'], tuning: { bloom: 3, deep: 3 }, legendary: true });
  g.give({ firstLight: 1 });
  for (const realm of ['light', 'dark', 'glass', 'loom', 'bloom', 'deep']) {
    const { world, shared } = sea.realms[realm], guardian = world.regions.at(-1);
    shared.expedition.creatures[guardian.id + ':0'] = { health: 0, recoveryAt: sea.now() + 86400000 };
    shared.expedition.guardianDefeated = true;
  }
  return g;
}
module.exports = { face, use, craft, highwater, alice };
