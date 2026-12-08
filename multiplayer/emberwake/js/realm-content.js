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

  const names = { home: 'Emberwake Isles', reach: 'Wayfarer’s Reach', light: 'The Auroral Strand', dark: 'The Gloam Hollows' };
  const portalKeys = { home: 'portal', reach: 'echoPortal', light: 'lightPortal', dark: 'darkPortal' };
  const expeditionLimits = { extent: 352, warning: 279, danger: 308, border: 334 };
  function district(id, name, biome, landmark, x, z, surface, species) {
    return { id, name, biome, landmark, x, z, rx: 100, rz: 92, enemies: true, surface,
      color: D.items[surface].color, species };
  }
  const districts = {
    home: D.islands, reach: regions,
    light: [
      district('strandSpires', 'Sundial Field', 'Chalk prairie', 'The Broken Heliostat', -101, 96,
        'aureoleTurf', { name: 'Giltwing', form: 'wings', colors: ['#e1bb70', '#fff2c2'], speed: 3.7,
          health: 17, damage: 22, loot: { lumenShard: 1 } }),
      district('strandMirrors', 'Sea of Mirrors', 'Pearl terraces', 'The Split Lens', 119, 29,
        'chalkPearl', { name: 'Glassback lynx', form: 'ears', colors: ['#b69774', '#d0edec'], speed: 3.4,
          health: 20, damage: 24, loot: { chalkPearl: 2 } }),
      district('strandMeridian', 'High Meridian', 'Sunstone heights', 'The Meridian Crown', -16, -144,
        'sunstone', { name: 'The Meridian Stag', form: 'antlers', colors: ['#bd8351', '#ffe29b'], speed: 2.9,
          health: 560, damage: 30, loot: { sunAntler: 1, lumenShard: 4 }, guardian: true })
    ],
    dark: [
      district('gloamReeds', 'The Veiled Mere', 'Luminous marsh', 'The Choir Pipes', 90, 105,
        'duskMoss', { name: 'Mire shear', form: 'claws', colors: ['#397c81', '#afd9cd'], speed: 3.4,
          health: 19, damage: 23, loot: { duskMoss: 2 } }),
      district('gloamTeeth', 'The Violet Teeth', 'Basalt karst', 'The Fossil Choir', -107, 29,
        'violetTuff', { name: 'Vesper bat', form: 'wings', colors: ['#847498', '#c7a2d7'], speed: 3.9,
          health: 16, damage: 25, loot: { umberShard: 1 } }),
      district('gloamBelfry', 'The Sunken Belfry', 'Nightstone basin', 'The Last Toll', 42, -131,
        'nightstone', { name: 'The Hollow Bell', form: 'bell', colors: ['#6b5978', '#a7cbd0'], speed: 2.4,
          health: 660, damage: 36, loot: { bellClapper: 1, umberShard: 4 }, guardian: true })
    ]
  };
  function regionsFor(realm) { return districts[realm]; }
  function limitsFor(realm) { return realm === 'home' ? D.C : realm === 'reach' ? limits : expeditionLimits; }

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
        destination: { realm: 'reach', gate: 'landing' },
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
        destination: { realm: 'home', gate: 'departure' },
        hint: 'The golden keystone carries you home to the Sundered Causeway.'
      },
      {
        id: 'northDoor',
        name: 'The Hushed Aperture',
        x: -180,
        z: -295,
        future: false,
        destination: { realm: 'dark', gate: 'landing' },
        hint: 'The Equinox expedition key opens this northern crossing to the Gloam Hollows.'
      },
      {
        id: 'eastDoor',
        name: 'The Folded Hour',
        x: 331,
        z: 37,
        future: false,
        destination: { realm: 'light', gate: 'landing' },
        hint: 'The Equinox expedition key turns the two shadows toward the Auroral Strand.'
      }
    ],
    light: [
      { id: 'landing', name: 'First Light', x: -145, z: 137, future: false,
        destination: { realm: 'reach', gate: 'eastDoor' }, hint: 'Return to The Folded Hour in Wayfarer’s Reach.' },
      { id: 'horizon', name: 'The Daybreak Arch', x: -16, z: -160, future: true, guarded: true,
        hint: 'The Meridian Stag guards this sanctuary. Beyond its silent keystone lies an uncharted coast.' }
    ],
    dark: [
      { id: 'landing', name: 'Evening Watch', x: 141, z: 137, future: false,
        destination: { realm: 'reach', gate: 'northDoor' }, hint: 'Return to The Hushed Aperture in Wayfarer’s Reach.' },
      { id: 'horizon', name: 'The Midnight Arch', x: 42, z: -147, future: true, guarded: true,
        hint: 'The Hollow Bell guards this sanctuary. Its keystone awaits a future expedition.' }
    ]
  };
  const expeditionVaults = [
    { id: 'meridianPin', name: 'The Pilot’s Needle', gate: 'landing', dx: -1, dz: 0,
      hint: 'At Crosswind Landing, descend the notch in the west side of the plinth and look under its rim.' },
    { id: 'gloamLens', name: 'The Night Survey', gate: 'northDoor', dx: 0, dz: -1,
      hint: 'Behind the Hushed Aperture, the northern step conceals the surveyor’s last reading.' },
    { id: 'dawnLens', name: 'The First Hour', gate: 'eastDoor', dx: 1, dz: 0,
      hint: 'At the Folded Hour, follow the eastern rim down into the recess below the dial.' }
  ].map((vault) => {
    const gate = gates.reach.find(g => g.id === vault.gate);
    return { ...vault, x: gate.x + vault.dx * 3, z: gate.z + vault.dz * 3, loot: { [vault.id]: 1 } };
  });
  const expeditionFinds = expeditionVaults.map(v => v.id);
  const boundRelics = ['tideSeal', 'starSeal', 'rootSeal', 'reachKey', ...expeditionFinds, 'expeditionKey'];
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
      },
      ...expeditionVaults
    ],
    light: [
      { id: 'strandHeliostat', name: 'The Clockmaker’s Tin', x: -96, z: 75,
        hint: 'In Sundial Field, look under the fractured dial, between its two gold uprights.', loot: { lumenShard: 4, copper: 3 } },
      { id: 'strandLens', name: 'The Glazier’s Measure', x: 127, z: 12,
        hint: 'Walk through the broken lens in the pearl terraces and look inside its base.', loot: { chalkPearl: 6, sunDisk: 4 } }
    ],
    dark: [
      { id: 'gloamPipes', name: 'The Chorister’s Box', x: 87, z: 82,
        hint: 'Listen at the stepped choir pipes. A sheltered box rests beneath the tallest pipe.', loot: { umberShard: 4, iron: 3 } },
      { id: 'gloamChoir', name: 'The Last Echo', x: -119, z: 13,
        hint: 'In the Violet Teeth, stand beneath the fossil ribs and inspect the altar.', loot: { duskMoss: 6, eclipseTile: 4 } }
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
  return { names, portalKeys, boundRelics, expeditionFinds, regionsFor, limitsFor, limits, regions, gates, caches, sacredRadius, homeLayout, validHomeLayout, homeClue };
});
