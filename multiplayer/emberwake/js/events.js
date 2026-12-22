/* Real dates are resolved on the server. Clients use the replicated ID and phase. */
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory();
  else root.EWEvents = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const winter26 = {
    id: 'winter26',
    title: 'Starfall Christmas',
    dates: '18 Dec 2026 – 2 Jan 2027 · Japan time',
    start: Date.parse('2026-12-18T00:00:00+09:00'),
    end: Date.parse('2027-01-03T00:00:00+09:00'),
    phases: [
      { id: 'gift', start: Date.parse('2026-12-25T00:00:00+09:00'), end: Date.parse('2026-12-26T00:00:00+09:00') },
      { id: 'fireworks', start: Date.parse('2026-12-31T00:00:00+09:00'), end: Date.parse('2027-01-02T00:00:00+09:00') }
    ],
    gift: { dx: 0, dz: 3, reward: 'snowGlobe' },
    quests: [
      {
        id: 'sugar', npc: 'Pip the baker', dx: -6, dz: 4, title: 'A star for the oven',
        request: 'I need a sugar star from the Stargazer’s Watch to finish the cakes.',
        reward: 'starcake', count: 5,
        finds: [{ item: 'eventToken0', realm: 'home', cache: 'starSeal' }]
      },
      {
        id: 'holly', npc: 'Juniper the wreath maker', dx: 0, dz: -6, title: 'Bind the evergreen',
        request: 'Bring holly from the orchard and a ribbon from the Needle Loom.',
        reward: 'hollyLantern', count: 4,
        finds: [
          { item: 'eventToken1', realm: 'home', cache: 'rootSeal' },
          { item: 'eventToken2', realm: 'reach', cache: 'reachPinesCache' }
        ]
      },
      {
        id: 'bells', npc: 'Noelle the bell keeper', dx: 6, dz: 4, title: 'Chime the new year',
        request: 'Listen beneath the crater, the glacier and the giant oyster. I need all three bells.',
        reward: 'winterCharm', count: 1,
        finds: [
          { item: 'eventToken3', realm: 'ash', cache: 'ashEmbers' },
          { item: 'eventToken4', realm: 'frost', cache: 'frostUnder' },
          { item: 'eventToken5', realm: 'deep', cache: 'deepChime' }
        ]
      }
    ]
  };

  // One island and one pool of temporary slots. Keep past manifests for old saves.
  const calendar = [winter26];
  const byId = id => calendar.find(e => e.id === id);
  const activeAt = now => calendar.find(e => now >= e.start && now < e.end);
  function phaseAt(event, now) {
    return event?.phases.find(p => now >= p.start && now < p.end)?.id || event?.id || '';
  }

  function hostAt(game, hit) {
    const s = game.state, island = game.world.eventIsland, event = byId(s.eventId);
    if (!event || !island) return null;
    const figures = s.eventPhase === 'gift' && event.gift ? [...event.quests, event.gift] : event.quests;
    return figureAt(game, hit, figures, island);
  }

  // Both camp and festival figures stop at the first voxel on the Use ray.
  function figureAt(game, hit, figures, island) {
    if (!figures?.length || game.state.player.boat !== null || game.state.status !== 'alive') return null;
    const eye = game.eye(), dir = game.direction();
    let nearest = hit?.distance ?? game.world.limits.reach, target = null;
    function check(host) {
      const foot = island ? { x: island.x + host.dx, y: island.y, z: island.z + host.dz } : host;
      const height = island && !host.npc ? 1 : 2;
      let near = 0, far = nearest;
      for (const axis of ['x', 'y', 'z']) {
        const offset = foot[axis] - eye[axis], size = axis === 'y' ? height : 1;
        if (Math.abs(dir[axis]) < 1e-8) {
          if (offset > 0 || offset + size < 0) return;
        } else {
          const a = offset / dir[axis], b = (offset + size) / dir[axis];
          near = Math.max(near, Math.min(a, b));
          far = Math.min(far, Math.max(a, b));
          if (near > far) return;
        }
      }
      // Residents yield the Use ray when the player walks into their cell.
      if (!island && near === 0) return;
      target = host;
      nearest = near;
    }
    for (const npc of figures) check(npc);
    return target;
  }

  function findAt(s, cacheId) {
    const event = byId(s.eventId);
    if (!event || s.eventProgress?.id !== event.id) return;
    for (const quest of event.quests) {
      if (!s.eventProgress.active.includes(quest.id)) continue;
      const find = quest.finds.find(f => f.realm === s.realm && f.cache === cacheId && !s.inventory[f.item]);
      if (find) return find;
    }
  }

  return { winter26, byId, activeAt, phaseAt, hostAt, figureAt, findAt };
});
