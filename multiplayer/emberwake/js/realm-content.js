/* Stable, append-only survey names and chart coordinates for the Wayfarer's Reach. */
(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./data.js') : root.EWData);
  if (typeof module === 'object') module.exports = api;
  else root.EWRealms = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D) {
  'use strict';

  const limits = { extent: 544, warning: 440, danger: 487, border: 520 };
  const regions = [
    {
      id: 'reachFen',
      name: 'Lantern Fen',
      biome: 'Floodplain',
      landmark: 'The Lamplighters’ Causeway',
      x: -33,
      z: 90,
      color: '#83a765',
      surface: 'lichenTurf',
      species: {
        name: 'Fen shears',
        form: 'claws',
        colors: ['#436959', '#eac479'],
        speed: 2.4,
        health: 5,
        damage: 9,
        loot: { blueSalt: 1 }
      }
    },
    {
      id: 'reachCopper',
      name: 'Saffron Steps',
      biome: 'Ochre badlands',
      landmark: 'The Sun Escapement',
      x: 202,
      z: 109,
      color: '#cf8e54',
      surface: 'ochreLoam',
      species: {
        name: 'Kiln prowler',
        form: 'ears',
        colors: ['#b75838', '#f6c66e'],
        speed: 2.8,
        health: 7,
        damage: 13,
        loot: { sunOpal: 1 }
      }
    },
    {
      id: 'reachPines',
      name: 'Waxwood March',
      biome: 'Redwood canopy',
      landmark: 'The Needle Loom',
      x: -199,
      z: -113,
      color: '#507a66',
      surface: 'lichenTurf',
      species: {
        name: 'Waxwood glider',
        form: 'wings',
        colors: ['#9a6549', '#b8d791'],
        speed: 3.2,
        health: 6,
        damage: 12,
        loot: { waxleaf: 2 }
      }
    },
    {
      id: 'reachCrown',
      name: 'Crown of Cinders',
      biome: 'Ash highlands',
      landmark: 'The Nine Kilns',
      x: 7,
      z: -238,
      color: '#8c7476',
      surface: 'hearthShale',
      species: {
        name: 'Cinder warden',
        form: 'claws',
        colors: ['#5d5060', '#e9a469'],
        speed: 2.4,
        health: 10,
        damage: 20,
        loot: { wardenHorn: 1 }
      }
    },
    {
      id: 'reachGlass',
      name: 'Saltglass Basin',
      biome: 'Mineral terraces',
      landmark: 'The Broken Orrery',
      x: 236,
      z: -153,
      color: '#80bcb9',
      surface: 'quillChalk',
      species: {
        name: 'Mirrorwing',
        form: 'wings',
        colors: ['#558c9e', '#ccd4f4'],
        speed: 3.1,
        health: 8,
        damage: 15,
        loot: { blueSalt: 2 }
      }
    }
  ].map((region) => ({ ...region, enemies: true, rx: 96, rz: 84 }));

  // Anchors are kept away from existing treasure, spawn and home geography. The
  // checkpoint pins an alternative anchorage when an older crew built here.
  const gates = {
    home: [
      {
        id: 'departure',
        name: 'The Sundered Causeway',
        x: -257,
        z: 150,
        future: false,
        hint: 'Off the southwest shore of Sunwake Cay. Touch the spiral keystone at the foot of the arch.'
      }
    ],
    reach: [
      {
        id: 'landing',
        name: 'Crosswind Landing',
        x: -114,
        z: 205,
        future: false,
        hint: 'The golden keystone carries you home to the Sundered Causeway.'
      },
      {
        id: 'northDoor',
        name: 'The Hushed Aperture',
        x: -180,
        z: -295,
        future: true,
        hint: 'A blind arch faces the northern stars. Its destination is still uncharted.'
      },
      {
        id: 'eastDoor',
        name: 'The Folded Hour',
        x: 331,
        z: 37,
        future: true,
        hint: 'Its two shadows point in opposite directions. This crossing belongs to a future expedition.'
      }
    ]
  };
  const caches = {
    home: [
      {
        id: 'tideSeal',
        name: 'The Keel Bell',
        x: -374,
        z: 121,
        hint: 'Sail west from Sunwake’s Listening Shell, just south of the western islet. Dive between the two turquoise fins and follow the chalk stripe under the arch.',
        loot: { tideSeal: 1 }
      },
      {
        id: 'starSeal',
        name: 'The Stargazer’s Watch',
        x: 205,
        z: -308,
        hint: 'Off the southwest corner of Saffron Atoll, a tilted brass sight rises above the sea. Look behind its lower lens.',
        loot: { starSeal: 1 }
      },
      {
        id: 'rootSeal',
        name: 'The Drifting Orchard',
        x: -246,
        z: -291,
        hint: 'East of Mossbell’s southern shore, three driftwood spars cradle a small orchard. Dive under the orchard’s stern.',
        loot: { rootSeal: 1 }
      }
    ],
    reach: [
      {
        id: 'reachFenCache',
        name: 'The Last Lamplighter',
        x: -33,
        z: 90,
        hint: 'Look under the last lamp at the raised causeway.',
        loot: { blueSalt: 5, torch: 4 }
      },
      {
        id: 'reachCopperCache',
        name: 'The Noon Register',
        x: 202,
        z: 109,
        hint: 'Find the small service door under the teeth of the Sun Escapement.',
        loot: { sunOpal: 5, copper: 3 }
      },
      {
        id: 'reachPinesCache',
        name: 'The Weaver’s Lunch',
        x: -199,
        z: -113,
        hint: 'Follow the warp of the Needle Loom to the wooden gallery above the forest floor.',
        loot: { redwood: 8, waxleaf: 6 }
      },
      {
        id: 'reachCrownCache',
        name: 'The Kilnkeeper’s Ledger',
        x: 7,
        z: -238,
        hint: 'Beyond the Nine Kilns, the mine descends to a lamp beneath the oldest chimney.',
        cave: true,
        loot: { sunOpal: 8, iron: 4 }
      },
      {
        id: 'reachGlassCache',
        name: 'Atlas of Echoes',
        x: 236,
        z: -153,
        hint: 'Follow the pale seam beneath the Broken Orrery. In its deepest chamber a navigator left the original star chart.',
        cave: true,
        loot: { starChart: 1, blueSalt: 6 }
      }
    ]
  };
  const sacredRadius = 8;
  const homeSites = [...gates.home, ...caches.home];
  // The existing fixed sites occupy small reserves that cannot host a new
  // salvage wreck, even when an active base sends it well past its first berth.
  const soundings = typeof module === 'object' ? require('./soundings.js') : window.EWSoundings;
  const oldReserves = soundings.sites(0, () => ({ h: 0 }));
  function openWater(x, z, preceding) {
    if (Math.hypot(x, z) >= D.C.warning - 24) return false;
    if (preceding.some((p) => Math.hypot(p.x - x, p.z - z) < 34)) return false;
    if (oldReserves.some((p) => Math.hypot(p.x - x, p.z - z) < 34)) return false;
    if (D.sky.sites.some((p) => Math.abs(x - p.x) < p.rx + 70 && Math.abs(z - p.z) < p.rz + 70))
      return false;
    if (D.islands.some((p) => Math.hypot((p.x - x) / (p.rx + 14), (p.z - z) / (p.rz + 14)) < 1.07))
      return false;
    return !D.islets.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 15);
  }
  function validHomeLayout(layout) {
    if (!Array.isArray(layout) || layout.length !== homeSites.length) return false;
    const occupied = [];
    return layout.every((pair, i) => {
      if (
        !Array.isArray(pair) ||
        pair.length !== 2 ||
        !pair.every((v) => Number.isInteger(v) && v % 24 === 0 && Math.abs(v) <= 1920)
      )
        return false;
      const x = homeSites[i].x + pair[0],
        z = homeSites[i].z + pair[1];
      if (!openWater(x, z, occupied)) return false;
      occupied.push({ x, z });
      return true;
    });
  }
  function homeLayout(edits = {}, bases = [], positions = []) {
    // Only a few neighbouring buckets need checking per candidate, independent
    // of the total number of voxel edits in an established camp.
    const used = new Map();
    for (const [key, entries] of Object.entries(edits)) {
      const columns = new Set(entries.map(([index]) => index % 256));
      const [cx, cz] = key.split(',').map(Number);
      used.set(
        key,
        [...columns].map((n) => [cx * 16 + (n % 16), cz * 16 + Math.floor(n / 16)])
      );
    }
    function obstructed(x, z) {
      for (let cx = Math.floor((x - 10) / 16); cx <= Math.floor((x + 10) / 16); cx++) {
        for (let cz = Math.floor((z - 10) / 16); cz <= Math.floor((z + 10) / 16); cz++) {
          if (used.get(cx + ',' + cz)?.some(([px, pz]) => Math.abs(px - x) <= 10 && Math.abs(pz - z) <= 10))
            return true;
        }
      }
      return false;
    }
    const reserved = [];
    return homeSites.map((site) => {
      // Prefer the original anchorage, then contiguous rings out across the
      // existing chart. The four independently chosen offsets are persisted.
      for (let ring = 0; ring <= 80; ring++)
        for (let k = -ring; k <= ring; k++) {
          const offsets =
            ring === 0
              ? [[0, 0]]
              : [
                  [k, -ring],
                  [k, ring],
                  ...(Math.abs(k) < ring
                    ? [
                        [-ring, k],
                        [ring, k]
                      ]
                    : [])
                ];
          for (const [i, j] of offsets) {
            const dx = i * 24,
              dz = j * 24,
              x = site.x + dx,
              z = site.z + dz;
            if (
              !openWater(x, z, reserved) ||
              bases.some((p) => Math.hypot(p.x - x, p.z - z) < 85) ||
              positions.some(p => Math.hypot(p.x - x, p.z - z) < 12) ||
              obstructed(x, z)
            )
              continue;
            reserved.push({ x, z });
            return [dx, dz];
          }
        }
      throw new Error('No clear anchorage for the Wayfarer survey sites');
    });
  }
  function homeClue(site, layout) {
    const index = homeSites.findIndex((s) => s.id === site.id);
    const [dx, dz] = layout?.[index] || [0, 0];
    if (!dx && !dz) return site.hint;
    return (
      site.hint +
      ' The surveyor moved this anchorage clear of a previous camp. Its chart coordinates are ' +
      (site.x + dx) +
      ', ' +
      (site.z + dz) +
      '.'
    );
  }
  return { limits, regions, gates, caches, sacredRadius, homeLayout, validHomeLayout, homeClue };
});
