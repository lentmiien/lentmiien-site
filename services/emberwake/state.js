'use strict';

const D = require('../../multiplayer/emberwake/js/data');
const H = require('../../multiplayer/emberwake/js/homestead');
const Soundings = require('../../multiplayer/emberwake/js/soundings');
const W = require('../../multiplayer/emberwake/js/world');
const G = require('../../multiplayer/emberwake/js/game');

const { guardianWindowMs, recoveryWindow } = require('../../multiplayer/emberwake/js/actors');

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_CREW = 64;
const MAX_ONLINE = 8;
const LEGACY_SHARED = ['placed', 'crops', 'harvests', 'boats', 'expedition'];
const SHARED = [...LEGACY_SHARED, 'facings'];
const VERSION = D.C.version;
const DIFFICULTIES = ['normal', 'easy'];
const RESCUE_MS = 5000;
const HIGHWATER = Object.keys(W.realms.highwater);
const FRONTIERS = Object.keys(W.realms.frontiers);
const SOLSTICE = Object.keys(W.realms.solstice);
const V6_REGIONS = ['reach', 'light', 'dark', ...FRONTIERS, ...HIGHWATER];
const AFTERGLOW = Object.keys(W.realms.afterglow);
const V9_REGIONS = [...V6_REGIONS, ...SOLSTICE];
const V11_REGIONS = [...V9_REGIONS, ...AFTERGLOW];
const UNDERSTORY = Object.keys(W.realms.understory);
const V12_REGIONS = [...V11_REGIONS, ...UNDERSTORY];
const V13_REGIONS = [...V12_REGIONS, 'arena', 'hub', 'delta'];
const V14_REGIONS = [...V13_REGIONS, 'rime', 'wisp', 'cairn', 'silk', 'gale', 'rust', 'veil', 'thorn'];
const DESCENT = ['void', 'ruin', 'treasury', 'hollow'];
const EXPEDITIONS = [...V14_REGIONS, ...DESCENT];
const NEW_FLAGS = [...D.afterglowLegends, 'nextMiniature'];
const AFTERGLOW_FLAGS = ['godTide', 'sunMantle', 'eclipseRing'];
const OLD_PERSONAL = [
  'player',
  'inventory',
  'armor',
  'hotbar',
  'selected',
  'discoveries',
  'secrets',
  'caveFinds',
  'crafted',
  'stats',
  'camp',
  'status',
  'disaster',
  'buff',
  'settings',
  'base',
  'salvaged',
  'realm',
  'quest'
];
const V8_PERSONAL = [...OLD_PERSONAL, 'accessories', 'eventProgress'];
const V10_PERSONAL = [...V8_PERSONAL, 'homestead'];
const PERSONAL = [...V10_PERSONAL, 'difficulty', 'reviveUntil'];
function fields(obj, names) {
  return Object.fromEntries(names.map(key => [key, obj[key]]));
}
function initial(seed) {
  return {
    version: VERSION,
    derby: null,
    mining: null,
    underworldOpen: false,
    statues: 0,
    seed,
    time: 0,
    ...emptyRegion(),
    ...Object.fromEntries(EXPEDITIONS.map(realm => [realm, emptyRegion(realm)])),
    homeLayout: W.realms.homeLayout({}, []),
    eventSite: W.realms.eventSite(),
    crew: []
  };
}
function emptyRegion(realm) {
  return {
    edits: {},
    placed: {},
    facings: {},
    crops: {},
    harvests: {},
    boats: [],
    expedition: {
      projects: Object.fromEntries(Object.keys(D.projects).map(id => [id, 0])),
      defeated: 0,
      creatures: {},
      ...(realm === 'ruin' ? { nextWave: 0, guardianDefeated: false, fieldworks: {} } : {}),
      ...(realm === 'hollow' ? { seams: {} } : {}),
      ...(realm === 'arena' ? { bout: null } : {}),
      ...(W.realms.areas.includes(realm) || W.realms.gates[realm]?.some(g => g.guarded) ? { guardianDefeated: false, fieldworks: {} } : {})
    }
  };
}
function personal(s) {
  return { ...fields(s, PERSONAL), skyFinds: s.sky.finds };
}
function valid(value) {
  if (!value) throw Error('Invalid Emberwake checkpoint');
}
function integer(n, low, high) {
  return Number.isSafeInteger(n) && n >= low && n <= high;
}
function finite(n, low, high) {
  return Number.isFinite(n) && n >= low && n <= high;
}
function plain(v) {
  return v && Object.getPrototypeOf(v) === Object.prototype;
}
function exact(obj, names) {
  valid(plain(obj) && Object.keys(obj).length === names.length && names.every(k => Object.hasOwn(obj, k)));
}
function coords(key) {
  valid(typeof key === 'string' && /^-?\d{1,4},\d{1,2},-?\d{1,4}$/.test(key));
  const [x, y, z] = key.split(',').map(Number);
  valid(
    [x, y, z].join(',') === key && integer(x, -1536, 1535) && integer(z, -1536, 1535) && integer(y, 1, 79)
  );
  return [x, y, z];
}
const boundRelics = new Set([
  ...W.realms.boundRelics,
  ...Object.keys(D.items).filter(id => D.items[id].temporary)
]);
const forbidden = new Set([
  ...D.legends.filter(id => !G.offerings[id]),
  'bedrock',
  'relic',
  'skyCoffer',
  'tideCoffer',
  'wayCoffer',
  'reachGate',
  'dormantGate',
  ...D.blocks.filter(block => block.generatedOnly).map(block => block.key)
]);
function carry(id) {
  return Object.hasOwn(D.items, id) && !forbidden.has(id);
}
// Retired slots may no longer have art or catalog rows. Only personal packs
// with a matching manifest and active quest can hold them until cleanup.
const eventSlots = new Set(Array.from({ length: D.eventCatalog.temporaryCount }, (_, i) => 'eventToken' + i));
function stock(obj, limit, personalPack = false) {
  valid(plain(obj));
  let sum = 0;
  for (const [id, n] of Object.entries(obj)) {
    if (eventSlots.has(id)) valid(personalPack && n === 1);
    else valid(carry(id) && integer(n, 1, D.C.stack));
    sum += n;
  }
  valid(sum <= limit);
}
function list(arr, allowed) {
  valid(
    Array.isArray(arr) &&
      arr.length <= allowed.length &&
      new Set(arr).size === arr.length &&
      arr.every(x => allowed.includes(x))
  );
}
function validateBoundCraft(p, parts, item, spent) {
  if (p.inventory[item]) valid(!spent && p.inventory[item] === 1 && parts.every(id => p.quest.finds.includes(id)));
  for (const id of parts) {
    if (p.inventory[id]) valid(!spent && !p.inventory[item] && p.inventory[id] === 1 && p.quest.finds.includes(id));
  }
}
function position(p) {
  valid(plain(p) && finite(p.x, -1536, 1535.99) && finite(p.y, 0, 84) && finite(p.z, -1536, 1535.99));
}
function migrateArchipelago(s) {
  exact(s, ['version', 'seed', 'time', 'edits', ...LEGACY_SHARED, 'crew']);
  valid(Array.isArray(s.crew) && s.crew.length <= MAX_CREW && plain(s.edits));
  const crew = s.crew.map(r => {
    exact(r, ['user', 'number', 'data']);
    exact(r.data, [...OLD_PERSONAL.filter(k => k !== 'armor' && k !== 'realm' && k !== 'quest'), 'skyFinds']);
    return { ...r, data: { ...r.data, realm: 'home', quest: { finds: [], restored: false } } };
  });
  // Choose the new sites only after validating the old geometry. Legacy builds
  // can legitimately occupy points which will become sacred after this migration.
  valid(integer(s.seed, 0, 2147483647) && finite(s.time, 0, 1e10));
  validateRegion({ ...s, facings: {} }, 'home', s.time, [], D.ids.reachGate - 1);
  const bases = [], positions = [...s.boats];
  for (const { data } of crew) {
    position(data.player);
    positions.push(data.player);
    if (data.base) {
      const [x, , z] = coords(data.base);
      bases.push({ x: x + 0.5, z: z + 0.5 });
    }
  }
  const upgraded = {
    ...s,
    version: 2,
    facings: {},
    reach: emptyRegion(),
    homeLayout: W.realms.homeLayout(s.edits, bases, positions),
    crew
  };
  return upgraded;
}
function migrateReach(s) {
  exact(s, ['version', 'seed', 'time', 'edits', ...SHARED, 'homeLayout', 'reach', 'crew']);
  valid(Array.isArray(s.crew) && s.crew.length <= MAX_CREW);
  const crew = s.crew.map(r => {
    exact(r, ['user', 'number', 'data']);
    exact(r.data, [...OLD_PERSONAL.filter(k => k !== 'armor'), 'skyFinds']);
    exact(r.data.quest, ['finds', 'restored']);
    valid(['home', 'reach'].includes(r.data.realm));
    return { ...r, data: { ...r.data, armor: null, quest: { ...r.data.quest, expeditionOpen: false } } };
  });
  return { ...s, version: 4, light: emptyRegion('light'), dark: emptyRegion('dark'), crew };
}
function migrateGuardianTimers(s, now) {
  const upgraded = { ...s, version: 4 };
  for (const realm of ['light', 'dark']) {
    const region = s[realm], e = region?.expedition;
    exact(e, ['projects', 'defeated', 'creatures', 'guardianDefeated']);
    valid(plain(e.creatures));
    const expedition = { ...e, fieldworks: {}, creatures: { ...e.creatures } };
    upgraded[realm] = { ...region, expedition };
    const guardian = W.realms.regionsFor(realm).find(r => r.species?.guardian);
    const id = guardian.id + ':0';
    if (!Object.hasOwn(e.creatures, id)) continue;
    const old = e.creatures[id];
    exact(old, ['health', 'respawn']);
    valid(integer(old.health, 0, guardian.species.health) && finite(old.respawn, 0, s.time + 301));
    valid(old.health > 0 ? old.respawn === 0 : e.guardianDefeated && old.respawn > 0);
    // No first-hit date existed in v3. Give ongoing encounters a full window.
    const recoveryAt = old.health === guardian.species.health ? 0 : now + guardianWindowMs;
    expedition.creatures[id] = { health: old.health, recoveryAt };
  }
  return upgraded;
}
function migrateFrontiers(s, now) {
  if (s?.version === 1) s = migrateArchipelago(s);
  if (s?.version === 2) s = migrateReach(s);
  if (s?.version === 3) s = migrateGuardianTimers(s, now);
  if (s?.version !== 4) return s;
  exact(s, ['version', 'seed', 'time', 'edits', ...SHARED, 'homeLayout', 'reach', 'light', 'dark', 'crew']);
  valid(Array.isArray(s.crew) && s.crew.length <= MAX_CREW);
  const crew = s.crew.map(r => {
    const q = r.data.quest;
    exact(q, ['finds', 'restored', 'expeditionOpen']);
    return { ...r, data: { ...r.data, quest: { ...q, frontierOpen: [], wards: [] } } };
  });
  return { ...s, version: 5, ...Object.fromEntries(FRONTIERS.map(id => [id, emptyRegion(id)])), crew };
}
function migrateHighwater(s, now) {
  s = migrateFrontiers(s, now);
  if (s?.version !== 5) return s;
  exact(s, ['version', 'seed', 'time', 'edits', ...SHARED, 'homeLayout', 'reach', 'light', 'dark', ...FRONTIERS, 'crew']);
  valid(Array.isArray(s.crew) && s.crew.length <= MAX_CREW);
  const crew = s.crew.map(r => {
    exact(r.data, [...OLD_PERSONAL, 'skyFinds']);
    exact(r.data.quest, ['finds', 'restored', 'expeditionOpen', 'frontierOpen', 'wards']);
    const defaults = G.newPassage();
    delete defaults.starBreaker;
    delete defaults.circuit;
    for (const flag of [...AFTERGLOW_FLAGS, ...NEW_FLAGS]) delete defaults[flag];
    return { ...r, data: { ...r.data, accessories: [null, null], quest: { ...r.data.quest, ...defaults } } };
  });
  return { ...s, version: 6, ...Object.fromEntries(HIGHWATER.map(id => [id, emptyRegion(id)])), crew };
}
function migrate(s, now) {
  s = migrateHighwater(s, now);
  if (s?.version !== 6) return s;
  exact(s, ['version', 'seed', 'time', 'edits', ...SHARED, 'homeLayout', ...V6_REGIONS, 'crew']);
  valid(Array.isArray(s.crew) && s.crew.length <= MAX_CREW);
  const crew = s.crew.map(r => {
    const q = r.data.quest;
    valid(plain(q) && !Object.hasOwn(q, 'starBreaker'));
    return { ...r, data: { ...r.data, quest: { ...q, starBreaker: false } } };
  });
  return { ...s, version: 7, ...Object.fromEntries(SOLSTICE.map(id => [id, emptyRegion(id)])), crew };
}
function addEventSite(s) {
  exact(s, ['version', 'seed', 'time', 'edits', ...SHARED, 'homeLayout', ...V9_REGIONS, 'crew']);
  valid(W.realms.validHomeLayout(s.homeLayout) && Array.isArray(s.crew) && s.crew.length <= MAX_CREW);
  validateRegion(s, 'home', s.time, [], D.ids.cometHearth);
  const bases = [], positions = [...s.boats];
  const crew = s.crew.map(r => {
    exact(r.data, [...OLD_PERSONAL, 'accessories', 'skyFinds']);
    const p = r.data;
    position(p.player);
    if (p.realm === 'home') positions.push(p.player);
    if (p.base) {
      const [x, , z] = coords(p.base);
      bases.push({ x: x + .5, z: z + .5 });
    }
    return { ...r, data: { ...p, eventProgress: null } };
  });
  const eventSite = W.realms.eventSite(s.edits, bases, positions, s.homeLayout);
  return { ...s, version: 8, eventSite, crew };
}
function addHomesteads(s) {
  exact(s, ['version', 'seed', 'time', 'edits', ...SHARED, 'homeLayout', 'eventSite', ...V9_REGIONS, 'crew']);
  valid(Array.isArray(s.crew) && s.crew.length <= MAX_CREW);
  const crew = s.crew.map(r => {
    exact(r.data, [...V8_PERSONAL, 'skyFinds']);
    const homestead = H.fresh();
    delete homestead.credit.prospector;
    delete homestead.stones;
    return { ...r, data: { ...r.data, homestead } };
  });
  return { ...s, version: 9, derby: null, crew };
}
function addAfterglow(s) {
  exact(s, ['version', 'derby', 'seed', 'time', 'edits', ...SHARED, 'homeLayout', 'eventSite', ...V9_REGIONS, 'crew']);
  valid(Array.isArray(s.crew) && s.crew.length <= MAX_CREW);
  const crew = s.crew.map(r => {
    const quest = r.data.quest;
    valid(plain(quest) && AFTERGLOW_FLAGS.every(flag => !Object.hasOwn(quest, flag)));
    const flags = Object.fromEntries(AFTERGLOW_FLAGS.map(flag => [flag, false]));
    return { ...r, data: { ...r.data, quest: { ...quest, ...flags } } };
  });
  return { ...s, version: 10, ...Object.fromEntries(AFTERGLOW.map(id => [id, emptyRegion(id)])), crew };
}
function addDifficulty(s) {
  valid(Array.isArray(s.crew) && s.crew.length <= MAX_CREW);
  const crew = s.crew.map(r => {
    exact(r.data, [...V10_PERSONAL, 'skyFinds']);
    return { ...r, data: { ...r.data, difficulty: 'normal', reviveUntil: 0 } };
  });
  return { ...s, version: 11, crew };
}
function addUnderstory(s) {
  exact(s, ['version', 'derby', 'seed', 'time', 'edits', ...SHARED, 'homeLayout', 'eventSite', ...V11_REGIONS, 'crew']);
  valid(Array.isArray(s.crew) && s.crew.length <= MAX_CREW);
  const crew = s.crew.map(r => {
    const { quest, homestead } = r.data;
    valid(plain(quest) && NEW_FLAGS.every(flag => !Object.hasOwn(quest, flag)));
    exact(homestead.credit, H.workers.filter(id => id !== 'prospector'));
    return { ...r, data: { ...r.data,
      quest: { ...quest, ...fields(G.newPassage(), NEW_FLAGS) },
      homestead: { ...homestead, credit: { ...homestead.credit, prospector: 0 } }
    } };
  });
  return { ...s, version: 12, statues: 0, ...Object.fromEntries(UNDERSTORY.map(id => [id, emptyRegion(id)])), crew };
}
function addCircuit(s) {
  exact(s, ['version', 'derby', 'statues', 'seed', 'time', 'edits', ...SHARED, 'homeLayout', 'eventSite', ...V12_REGIONS, 'crew']);
  valid(Array.isArray(s.crew) && s.crew.length <= MAX_CREW);
  const crew = s.crew.map(r => {
    const { quest } = r.data;
    valid(plain(quest) && !Object.hasOwn(quest, 'circuit'));
    return { ...r, data: { ...r.data, quest: { ...quest, circuit: { entry: '', wins: [], clears: [], arenaHit: false, deltaHit: false } } } };
  });
  return { ...s, version: 13, ...Object.fromEntries(['arena', 'hub', 'delta'].map(id => [id, emptyRegion(id)])), crew };
}
function addOrrery(s) {
  exact(s, ['version', 'derby', 'statues', 'seed', 'time', 'edits', ...SHARED, 'homeLayout', 'eventSite', ...V13_REGIONS, 'crew']);
  valid(Array.isArray(s.crew) && s.crew.length <= MAX_CREW);
  const bout = s.arena?.expedition?.bout;
  if (bout) valid(bout.id === 'delta' || W.realms.opponent(bout.id)?.species.breachRealm);
  const crew = s.crew.map(r => {
    const q = r.data?.quest;
    exact(q?.circuit, ['entry', 'wins', 'clears', 'arenaHit', 'deltaHit']);
    const { deltaHit, ...c } = q.circuit;
    valid(typeof deltaHit === 'boolean');
    list(c.wins, ['delta']);
    return { ...r, data: { ...r.data, quest: { ...q, circuit: { ...c, hunts: deltaHit ? ['delta'] : [] } } } };
  });
  return { ...s, version: 14, ...Object.fromEntries(V14_REGIONS.slice(V13_REGIONS.length).map(id => [id, emptyRegion(id)])), crew };
}
// Sunwake's old surface tablet excluded pennants from this whole site.
// Ordinary digging, loose furnishings and logged-out sailors are still possible.
function uncoverSunwake(s) {
  const { sunwake, gateProtects } = W.realms, { gate } = sunwake;
  const displaced = [];
  let altered = false;
  const edits = { ...s.edits };
  for (const [chunk, pairs] of Object.entries(s.edits)) {
    const [cx, cz] = chunk.split(',').map(Number);
    if (Math.abs(cx * 16 - gate.x) > 56 || Math.abs(cz * 16 - gate.z) > 48) continue;
    const kept = pairs.filter(([i, id]) => {
      const x = cx * 16 + i % 16, y = Math.floor(i / 256), z = cz * 16 + (i >> 4 & 15);
      if (!gateProtects(gate, x, z) && !sunwake.shellCells.has(W.key(x, y, z))) return true;
      valid(id !== D.ids.baseMarker);
      if (id) displaced.push([W.key(x, y, z), id]);
      altered = true;
      return false;
    });
    if (kept.length) edits[chunk] = kept;
    else delete edits[chunk];
  }
  if (altered) s.edits = edits;
  if (displaced.length) {
    // Set loose blocks safely on the western rim. Walk each candidate once,
    // without overwriting another edit or separating a chest from its contents.
    const world = new W.World(s.seed, edits, undefined, 'home', s.homeLayout, s.eventSite);
    for (const field of ['placed', 'facings', 'crops', 'harvests']) s[field] = { ...s[field] };
    let n = 0;
    for (const [from, id] of displaced) {
      let x, y, z;
      do {
        valid(n < 32 * 32 * 48);
        x = gate.x - 26 - (n % 32);
        z = gate.z - 16 + (Math.floor(n / 32) % 32);
        y = world.surfaceHeight(x, z) + 1 + Math.floor(n++ / 1024);
      } while (world.get(x, y, z) || !world.solid(x, y - 1, z) ||
        world.edits.get(world.chunkKey(x, z))?.has(world.index(x, y, z)));
      valid(world.set(x, y, z, id));
      const to = W.key(x, y, z);
      for (const field of ['placed', 'facings', 'crops', 'harvests']) {
        const map = s[field], prefix = field === 'harvests' ? 'chest:' : '';
        if (!Object.hasOwn(map, prefix + from)) continue;
        map[prefix + to] = map[prefix + from];
        delete map[prefix + from];
      }
    }
    s.edits = world.serialize();
  }
  if (altered) validateRegion(s, 'home', s.time, W.realms.homeGates(s.homeLayout));
  let caves;
  for (const { data } of s.crew) {
    const p = data.player;
    if (data.realm !== 'home' || p.boat !== null || p.y < gate.y || p.y > 36) continue;
    const x = Math.floor(p.x), z = Math.floor(p.z);
    if (!W.column(x, z, s.seed).sunwake) continue;
    const [lo, hi] = W.caveColumn(x, z, caves ||= W.caves(s.seed));
    if (p.y >= lo && p.y < hi) continue;
    data.player = { ...p, x: gate.x + .5, y: gate.y + .01, z: gate.z + 7.5, yaw: 0, pitch: .3 };
  }
}

function addDescent(s) {
  exact(s, ['version', 'derby', 'statues', 'seed', 'time', 'edits', ...SHARED, 'homeLayout', 'eventSite', ...V14_REGIONS, 'crew']);
  valid(Array.isArray(s.crew) && s.crew.length <= MAX_CREW && s.arena.expedition.bout?.id !== 'void');
  const crew = s.crew.map(r => {
    const { quest, homestead } = r.data;
    exact(quest.circuit, ['entry', 'wins', 'clears', 'arenaHit', 'hunts']);
    valid(!quest.circuit.wins.includes('void') && !Object.hasOwn(homestead, 'stones'));
    return { ...r, data: { ...r.data, homestead: { ...homestead, stones: {} },
      quest: { ...quest, circuit: { ...quest.circuit, finalHit: false, vault: false } } } };
  });
  return { ...s, version: 15, mining: null, underworldOpen: false,
    ...Object.fromEntries(DESCENT.map(id => [id, emptyRegion(id)])), crew };
}

function validateCircuit(p, world) {
  const q = p.quest, c = q.circuit;
  exact(c, ['entry', 'wins', 'clears', 'arenaHit', 'hunts', 'finalHit', 'vault']);
  valid(typeof c.finalHit === 'boolean' && typeof c.vault === 'boolean');
  if (c.vault) valid(world.ruin.expedition.guardianDefeated);
  if (p.realm === 'treasury' || W.realms.caches.treasury.some(site => q.finds.includes(site.id))) valid(c.vault);
  if (p.inventory.underworldKey) valid(p.inventory.underworldKey === 1 && q.finds.includes('solarKey'));
  valid(c.entry === '' || UNDERSTORY.includes(c.entry) && q.wards.includes(c.entry) &&
    world[c.entry].expedition.guardianDefeated);
  valid(typeof c.arenaHit === 'boolean');
  list(c.wins, c.entry ? W.realms.areas : []);
  list(c.hunts, c.wins);
  list(c.clears, c.wins.filter(id => world[id].expedition.guardianDefeated));
  valid(c.entry || !W.realms.circuit.includes(p.realm));
  if (c.finalHit || c.vault || p.realm === 'ruin') valid(c.clears.length === W.realms.areas.length);
  for (const id of W.realms.areas) {
    if (!c.wins.includes(id)) valid(p.realm !== id && !W.realms.caches[id].some(site => q.finds.includes(site.id)));
  }
  if (c.arenaHit) valid(c.entry && W.realms.areas.includes(world.arena.expedition.bout?.id));
}
function validateHomestead(p) {
  const h = p.homestead;
  exact(h, ['since', 'credit', 'orders', 'catches', 'concert', 'stones']);
  valid(plain(h.stones) && Object.keys(h.stones).length <= p.stats.mined);
  for (const [id, mm] of Object.entries(h.stones))
    valid(Object.hasOwn(D.descent.stones, id) && integer(mm, ...D.descent.stones[id].slice(2)));
  valid(h.since === null || (p.base && integer(h.since, 0, 8640000000000000)));
  exact(h.credit, H.workers);
  // Mica earns one quarter of a credit per millisecond. Preserve the
  // fraction across edits and saves, including at the four-hour boundary.
  for (const [id, value] of Object.entries(h.credit)) {
    valid(finite(value, 0, H.capacity * H.hour) && Number.isSafeInteger(value * (id === 'prospector' ? 4 : 1)));
  }
  valid(plain(h.orders) && integer(h.concert, -1, 100000000));
  for (const [id, day] of Object.entries(h.orders)) valid(H.traders.includes(id) && integer(day, 0, 100000000));
  valid(plain(h.catches) && Object.keys(h.catches).length <= p.stats.fish);
  for (const [id, mm] of Object.entries(h.catches))
    valid(D.provisions.species.includes(id) && integer(mm, ...D.provisions.lengths[id]));
  const charts = G.destinations(p.quest);
  for (const [realm, id] of Object.entries(D.provisions.specialties))
    valid(!h.catches[id] || charts.includes(realm));
}
function validateDerby(board, crew, mining = false) {
  if (board === null) return;
  exact(board, ['day', 'today', 'yesterday', 'paid']);
  valid(integer(board.day, 0, 100000000));
  for (const entries of [board.today, board.yesterday]) {
    valid(plain(entries));
    for (const [id, record] of Object.entries(entries)) {
      exact(record, ['number', 'mm']);
      const owner = crew.find(r => r.number === record.number);
      const limits = mining ? Object.hasOwn(D.descent.stones, id) && D.descent.stones[id].slice(2)
        : D.provisions.species.includes(id) && D.provisions.lengths[id];
      valid(owner && limits && integer(record.mm, ...limits) &&
        owner.data.homestead[mining ? 'stones' : 'catches'][id] >= record.mm);
    }
  }
  list(board.paid, Object.values(board.yesterday).map(r => r.number));
}
function validateRegion(s, realm, time, gates, maxBlock = D.blocks.length - 1) {
  const extent = W.realms.limitsFor(realm).extent;
  const layers = realm === 'hollow' ? D.C.height - 1 : D.C.height;
  valid(plain(s.edits));
  const edits = new Map();
  for (const [key, cells] of Object.entries(s.edits)) {
    const [cx, cz] = key.split(',').map(Number);
    valid(
      integer(cx, -extent / 16, extent / 16 - 1) &&
        integer(cz, -extent / 16, extent / 16 - 1) &&
        key === cx + ',' + cz &&
        Array.isArray(cells)
    );
    const radius = W.realms.sacredRadius;
    const nearby = gates.filter(
      g => g.id === W.realms.sunwake.gate.id ||
        g.x + radius >= cx * 16 &&
        g.x - radius <= cx * 16 + 15 &&
        g.z + radius >= cz * 16 &&
        g.z - radius <= cz * 16 + 15
    );
    for (const pair of cells) {
      valid(Array.isArray(pair) && pair.length === 2);
      const [index, id] = pair;
      valid(integer(index, 256, layers * 256 - 1) && integer(id, 0, maxBlock) &&
        D.blocks[id] && !D.blocks[id].inventoryOnly && !forbidden.has(D.blocks[id].key));
      const x = cx * 16 + (index % 16),
        z = cz * 16 + ((index >> 4) & 15);
      if (realm === 'home' && s.eventSite) {
        const buffer = id === D.ids.baseMarker ? Soundings.baseRadius + 1 : 0;
        valid(Math.hypot(x - s.eventSite[0], z - s.eventSite[1]) > W.realms.eventRadius + buffer);
      }
      valid(!W.realms.isProtectedSite(realm, x, z));
      valid(!nearby.some(g => W.realms.gateProtects(g, x, z)));
      const cell = [x, Math.floor(index / 256), z].join(',');
      valid(!edits.has(cell) && edits.size < D.C.maxEdits);
      edits.set(cell, id);
    }
  }
  valid(plain(s.placed) && Object.keys(s.placed).length <= 12000);
  valid(Object.values(s.placed).filter(id => G.chestCapacity(id)).length <= 64);
  const markers = new Set();
  for (const [key, id] of Object.entries(s.placed)) {
    coords(key);
    valid(id > 0 && edits.get(key) === id);
    if (id === D.ids.baseMarker) markers.add(key);
  }
  valid(realm === 'home' || markers.size === 0);
  valid(plain(s.facings));
  for (const [key, turns] of Object.entries(s.facings)) {
    valid(D.blocks[s.placed[key]]?.rotatable && integer(turns, 1, 3));
  }
  const localPortal = D.ids[W.realms.portalKeys[realm]];
  const portals = new Set(Object.values(W.realms.portalKeys).map(key => D.ids[key]));
  for (const [k, id] of edits) {
    valid(!portals.has(id) || id === localPortal);
    if (id === D.ids.baseMarker) valid(realm === 'home' && markers.has(k));
  }
  valid(plain(s.crops) && Object.keys(s.crops).length <= 512);
  for (const [key, c] of Object.entries(s.crops)) {
    exact(c, ['type', 'ready', 'watered']);
    valid(
      s.placed[key] === D.ids.farmland &&
        typeof c.type === 'string' &&
        Object.hasOwn(D.provisions.crops, c.type) &&
        finite(c.ready, 0, time + D.provisions.crops[c.type].seconds + 1) &&
        typeof c.watered === 'boolean'
    );
  }
  valid(plain(s.harvests) && Object.keys(s.harvests).length <= 16384);
  for (const [key, v] of Object.entries(s.harvests)) {
    if (key.startsWith('chest:')) {
      const capacity = G.chestCapacity(s.placed[key.slice(6)]);
      valid(capacity > 0);
      stock(v, capacity);
      valid(!v.baseMarker && !Object.keys(v).some(id => boundRelics.has(id)));
    } else valid(/^-?\d{1,4},\d{1,2},-?\d{1,4}$/.test(key) && finite(v, 0, time + 181));
  }
  valid(
    Array.isArray(s.boats) && s.boats.length <= 64 && new Set(s.boats.map(b => b.id)).size === s.boats.length
  );
  if (W.realms.immutable(realm) || realm === 'hollow') valid(s.boats.length === 0);
  for (const b of s.boats) {
    exact(b, ['id', 'type', 'x', 'z', 'yaw']);
    valid(
      integer(b.id, 1, 1e9) &&
        ['raft', 'cutter'].includes(b.type) &&
        finite(b.x, -extent, extent) &&
        finite(b.z, -extent, extent) &&
        finite(b.yaw, -Math.PI, Math.PI)
    );
  }
  const e = s.expedition;
  const habitats = [...W.realms.habitatsFor(realm)];
  const guardian = habitats.find(i => i.species?.guardian);
  const expeditionFields = ['projects', 'defeated', 'creatures'];
  if (realm === 'arena') {
    expeditionFields.push('bout');
    if (e.bout !== null) {
      exact(e.bout, ['id', 'touched']);
      const site = W.realms.opponent(e.bout.id);
      valid(site && integer(e.bout.touched, 0, 8640000000000000));
      exact(e.creatures, [site.id + ':0']);
      habitats.push(site);
    }
  }
  if (realm === 'ruin') {
    expeditionFields.push('nextWave');
    valid(finite(e.nextWave, 0, time + D.descent.wave));
  }
  if (realm === 'hollow') {
    expeditionFields.push('seams');
    valid(plain(e.seams));
    for (const [id, due] of Object.entries(e.seams))
      valid(D.descent.seams.some(([x, z]) => id === W.key(x, 21, z)) && finite(due, 0, time + D.descent.refill));
  }
  if (guardian) expeditionFields.push('guardianDefeated', 'fieldworks');
  exact(e, expeditionFields);
  if (guardian) valid(typeof e.guardianDefeated === 'boolean');
  if (guardian) {
    valid(plain(e.fieldworks));
    for (const [id, stage] of Object.entries(e.fieldworks)) {
      valid(W.realms.caches[realm].some(site => site.id === id) && Object.hasOwn(W.realms.fieldworks, id));
      valid(integer(stage, 1, W.realms.fieldworks[id].stages.length));
    }
  }
  exact(e.projects, Object.keys(D.projects));
  for (const [id, n] of Object.entries(e.projects)) valid(integer(n, 0, D.projects[id].length));
  valid(integer(e.defeated, 0, 1e10) && plain(e.creatures));
  const actors = new Map(
    habitats
      .filter(i => i.enemies)
      .flatMap(i => Array.from({ length: i.count || (i.species?.guardian ? 1 : 6) }, (_, n) => [i.id + ':' + n, i.species]))
  );
  const guardianId = guardian && guardian.id + ':0';
  for (const [id, v] of Object.entries(e.creatures)) {
    const species = actors.get(id);
    valid(actors.has(id) && plain(v) && integer(v.health, 0, species?.health || 3));
    if (realm === 'arena') {
      exact(v, ['health']);
      valid(v.health > 0);
    } else if (recoveryWindow(species)) {
      exact(v, ['health', 'recoveryAt']);
      valid(integer(v.recoveryAt, 0, 8640000000000000));
      valid((v.health === species.health) === (v.recoveryAt === 0));
      if (id === guardianId) valid(v.health > 0 || e.guardianDefeated);
    } else {
      exact(v, ['health', 'respawn']);
      valid(finite(v.respawn, 0, time + 301));
      if (species?.sentinel) valid(v.health ? v.respawn === 0 : v.respawn > 0 && v.respawn <= time + D.descent.exposure);
      if (species?.summon) valid(v.respawn === 0);
    }
  }
  if (realm === 'ruin') {
    const boss = e.creatures[guardianId];
    if (boss?.health) valid(!!e.creatures['sunEater:0']);
    else valid(!e.nextWave && Object.keys(e.creatures).every(id => id === guardianId));
  }
  if (guardian && e.guardianDefeated) valid(!!e.creatures[guardianId]);
  return markers;
}
function validatePassage(p, world) {
  const { inventory, quest: q, accessories } = p;
  valid(Array.isArray(accessories) && accessories.length === 2);
  for (const id of accessories) {
    if (id !== null) valid(typeof id === 'string' && inventory[id] > 0 && !!D.items[id]?.accessory);
  }
  valid(!accessories[0] || accessories[0] !== accessories[1]);
  valid(typeof q.wayfinder === 'boolean' && (!q.wayfinder || q.restored));
  if (inventory.wayfinder) valid(inventory.wayfinder === 1 && q.restored && !q.wayfinder);
  list(q.echoes, q.wards.filter(id => FRONTIERS.includes(id)));
  list(q.highwaterOpen, HIGHWATER);
  exact(q.tuning, HIGHWATER);
  for (const realm of HIGHWATER) {
    const { origin, key } = W.realms.highwater[realm];
    const open = q.highwaterOpen.includes(realm);
    valid(integer(q.tuning[realm], 0, open ? 3 : 0));
    if (inventory[key]) valid(inventory[key] === 1 && !open && q.echoes.includes(origin));
    if (open) valid(q.echoes.includes(origin) && world[origin].expedition.guardianDefeated);
    else valid(p.realm !== realm && !W.realms.caches[realm].some(c => q.finds.includes(c.id)));
  }
  valid(plain(q.daily));
  const accessible = ['home', ...G.destinations(q)];
  for (const [realm, day] of Object.entries(q.daily)) valid(accessible.includes(realm) && integer(day, 0, 100000000));
  const victories = [...HIGHWATER, ...SOLSTICE, ...AFTERGLOW, ...UNDERSTORY].filter(realm => world[realm].expedition.guardianDefeated);
  for (const [id, { flag }] of Object.entries(G.offerings)) {
    valid(typeof q[flag] === 'boolean' && (inventory[id] || 0) === Number(q[flag]));
    if (q[flag]) valid(G.legendTasks(q, victories, id).every(([done]) => done));
  }
}
function validateEvent(p) {
  const progress = p.eventProgress;
  const tokens = Object.keys(p.inventory).filter(id => eventSlots.has(id));
  if (progress === null) return valid(!tokens.length);
  exact(progress, ['id', 'active', 'completed', 'gift']);
  const event = D.events.byId(progress.id);
  valid(event && typeof progress.gift === 'boolean' && (!progress.gift || event.gift));
  const ids = event.quests.map(q => q.id);
  list(progress.active, ids);
  list(progress.completed, ids.filter(id => !progress.active.includes(id)));
  const accessible = ['home', ...G.destinations(p.quest)];
  const available = new Set();
  for (const quest of event.quests) {
    for (const { realm, item } of quest.finds) {
      if (progress.completed.includes(quest.id)) valid(accessible.includes(realm));
      if (progress.active.includes(quest.id) && accessible.includes(realm)) available.add(item);
    }
  }
  valid(tokens.every(id => available.has(id) && p.inventory[id] === 1));
}
function validate(s, now = Date.now()) {
  s = migrate(s, now);
  if (s?.version === 7) s = addEventSite(s);
  if (s?.version === 8) s = addHomesteads(s);
  if (s?.version === 9) s = addAfterglow(s);
  if (s?.version === 10) s = addDifficulty(s);
  if (s?.version === 11) s = addUnderstory(s);
  if (s?.version === 12) s = addCircuit(s);
  const uncover = s?.version === 13;
  if (uncover) s = addOrrery(s);
  if (s?.version === 14) s = addDescent(s);
  valid(typeof s.underworldOpen === 'boolean');
  valid(integer(s.statues, 0, D.statues.length));
  exact(s, ['version', 'derby', 'mining', 'underworldOpen', 'statues', 'seed', 'time', 'edits', ...SHARED, 'homeLayout', 'eventSite', ...EXPEDITIONS, 'crew']);
  valid(s.version === VERSION && integer(s.seed, 0, 2147483647) && finite(s.time, 0, 1e10));
  valid(W.realms.validHomeLayout(s.homeLayout) && W.realms.validEventSite(s.eventSite, s.homeLayout));
  const homeGates = W.realms.homeGates(s.homeLayout);
  // Validate old cells and every reference to them *before* the new gate
  // takes possession. A v14 save must already respect the entire reserve.
  const markers = validateRegion(s, 'home', s.time, uncover ? homeGates.slice(0, 1) : homeGates);
  for (const realm of EXPEDITIONS) {
    exact(s[realm], ['edits', ...SHARED]);
    validateRegion(s[realm], realm, s.time, W.realms.gates[realm]);
  }
  valid(Array.isArray(s.crew) && s.crew.length <= MAX_CREW);
  const ids = new Set(),
    numbers = new Set(),
    seats = new Set(),
    ground = D.islands.map(i => i.id),
    salvage = Soundings.sites(s.seed, W.column).map(f => f.id);
  for (const r of s.crew) {
    exact(r, ['user', 'number', 'data']);
    valid(
      typeof r.user === 'string' &&
        /^[0-9a-f]{24}$/.test(r.user) &&
        !ids.has(r.user) &&
        integer(r.number, 1, MAX_CREW) &&
        !numbers.has(r.number)
    );
    ids.add(r.user);
    numbers.add(r.number);
    const p = r.data;
    exact(p, [...PERSONAL, 'skyFinds']);
    exact(p.player, ['x', 'y', 'z', 'yaw', 'pitch', 'boat', 'health', 'food', 'warmth']);
    exact(p.camp, ['x', 'y', 'z']);
    exact(p.settings, ['sound', 'sensitivity', 'view']);
    valid(p.realm === 'home' || EXPEDITIONS.includes(p.realm));
    exact(p.quest, ['restored', 'finds', 'expeditionOpen', 'frontierOpen', 'wards', ...Object.keys(G.newPassage())]);
    valid(integer(p.quest.nextMiniature, 0, s.statues));
    const seals = W.realms.caches.home.map(c => c.id);
    list(p.quest.finds, Object.values(W.realms.caches).flat().map(c => c.id));
    valid(
      typeof p.quest.restored === 'boolean' &&
        (!p.quest.restored || seals.every(id => p.quest.finds.includes(id)))
    );
    valid(p.quest.restored || p.quest.finds.every(id => seals.includes(id)));
    for (const cache of Object.values(W.realms.caches).flat()) {
      if (cache.requires && p.quest.finds.includes(cache.id))
        valid(cache.requires.every(id => p.quest.finds.includes(id)));
    }
    const underground = p.realm === 'hollow' && s.underworldOpen;
    valid(p.realm === 'home' || underground || (p.quest.restored && p.base));
    if (p.realm === 'hollow') valid(underground && p.player.y < D.C.height - 1 &&
      Math.hypot(p.player.x, p.player.z) < D.descent.bedrockRadius + 2);
    valid(typeof p.quest.expeditionOpen === 'boolean');
    if (p.quest.expeditionOpen) valid(p.quest.restored && W.realms.expeditionFinds.every(id => p.quest.finds.includes(id)));
    else {
      valid(p.realm === 'home' || p.realm === 'reach' || underground);
      const deepFinds = [...W.realms.caches.light, ...W.realms.caches.dark];
      valid(!deepFinds.some(c => p.quest.finds.includes(c.id)));
    }
    list(p.quest.frontierOpen, Object.keys(W.realms.wardRoutes));
    list(p.quest.wards, p.quest.frontierOpen);
    stock(p.inventory, D.C.pack, true);
    for (const [realm, frontier] of Object.entries(W.realms.wardRoutes)) {
      if ((SOLSTICE.includes(realm) || AFTERGLOW.includes(realm) || UNDERSTORY.includes(realm)) && p.quest.finds.includes(frontier.keyFinds[1])) {
        valid(s[frontier.origin].expedition.guardianDefeated);
        // A crew victory opens the exit precinct, but each sailor still
        // needs their own writ for the origin chart to reach its key bit.
        if (AFTERGLOW.includes(realm) || UNDERSTORY.includes(realm)) valid(p.quest.wards.includes(frontier.origin));
      }
      validateBoundCraft(p, frontier.keyFinds, frontier.key, p.quest.frontierOpen.includes(realm));
      validateBoundCraft(p, frontier.wardFinds, frontier.writ, p.quest.wards.includes(realm));
      if (p.quest.frontierOpen.includes(realm)) {
        valid(p.quest.expeditionOpen && s[frontier.origin].expedition.guardianDefeated &&
          frontier.keyFinds.every(id => p.quest.finds.includes(id)));
      } else valid(p.realm !== realm && !W.realms.caches[realm].some(c => p.quest.finds.includes(c.id)));
      if (p.quest.wards.includes(realm)) valid(frontier.wardFinds.every(id => p.quest.finds.includes(id)));
      else if (p.realm === realm) valid(!W.realms.inArena(realm, p.player.x, p.player.z));
    }
    validateCircuit(p, s);
    validatePassage(p, s);
    validateEvent(p);
    position(p.player);
    if (p.realm !== 'home') {
      const extent = W.realms.limitsFor(p.realm).extent;
      valid(finite(p.player.x, -extent, extent) && finite(p.player.z, -extent, extent));
    }
    position(p.camp);
    valid(finite(p.player.yaw, -Math.PI, Math.PI) && finite(p.player.pitch, -1.5, 1.5));
    for (const key of ['food', 'warmth']) valid(finite(p.player[key], 0, 100));
    const maxHealth = p.player.health > 100 ? G.campBonuses(G.campComfort(s.placed, p.base, s.facings).points, p.quest).maxHealth : 100;
    valid(finite(p.player.health, 0, maxHealth));
    valid(DIFFICULTIES.includes(p.difficulty) && integer(p.reviveUntil, 0, 8640000000000000));
    if (p.reviveUntil) valid(p.difficulty === 'easy' && p.player.health === 0 && p.status === 'alive');
    valid(
      ['alive', 'disaster', 'dead'].includes(p.status) && finite(p.disaster, 0, 6.1) && finite(p.buff, 0, 320)
    );
    const boat = p.player.boat;
    if (boat !== null) {
      valid(
        (p.realm === 'home' ? s : s[p.realm]).boats.some(
          b => b.id === boat && Math.hypot(b.x - p.player.x, b.z - p.player.z) < 0.2
        ) && !seats.has(p.realm + ':' + boat)
      );
      seats.add(p.realm + ':' + boat);
    }
    if (p.armor !== null) {
      valid(typeof p.armor === 'string' && Object.hasOwn(D.items, p.armor) && D.items[p.armor].armor > 0 && p.inventory[p.armor] > 0);
    }
    valid(p.base === null ? p.inventory.baseMarker === 1 : markers.delete(p.base) && !p.inventory.baseMarker);
    valid(
      Array.isArray(p.hotbar) && p.hotbar.length === 8 && p.hotbar.every(id => typeof id === 'string' && carry(id) && !D.items[id].temporary) && integer(p.selected, 0, 7)
    );
    list(
      p.discoveries,
      [{ id: 'starfall' }, ...D.destinations, ...EXPEDITIONS.flatMap(realm => W.realms.regionsFor(realm))].map(i => i.id)
    );
    list(p.secrets, ground);
    list(p.caveFinds, ground);
    list(p.salvaged, salvage);
    list(
      p.skyFinds,
      D.sky.sites.flatMap(i => i.vaults.map(v => v.id))
    );
    list(
      p.crafted,
      D.recipes.map(r => r.id)
    );
    exact(p.stats, ['mined', 'placed', 'fish', 'harvest', 'sailed']);
    validateHomestead(p);
    valid(
      Object.values(p.stats).every(n => finite(n, 0, 1e10)) &&
        typeof p.settings.sound === 'boolean' &&
        finite(p.settings.sensitivity, 0.25, 3) &&
        integer(p.settings.view, 3, 5)
    );
  }
  const arena = s.arena.expedition, id = arena.bout?.id;
  const wounded = W.realms.areas.includes(id) && arena.creatures['bout-' + id + ':0'].health < W.realms.opponent(id).species.health;
  valid(wounded === s.crew.some(r => r.data.quest.circuit.arenaHit));
  for (const area of W.realms.areas) {
    const boss = s[area].expedition.creatures[area + 'Court:0'];
    valid(!!(boss?.health && boss.recoveryAt) === s.crew.some(r => r.data.quest.circuit.hunts.includes(area)));
  }
  const final = s.ruin.expedition.creatures['devourer:0'];
  valid(!!(final?.health && final.recoveryAt) === s.crew.some(r => r.data.quest.circuit.finalHit));
  valid(s.ruin.expedition.guardianDefeated === s.crew.some(r => r.data.quest.circuit.vault));
  const spent = s.crew.filter(({ data }) => data.quest.finds.includes('solarKey') && !data.inventory.underworldKey);
  valid(spent.length === Number(s.underworldOpen));
  if (!s.underworldOpen) {
    const { edits, expedition } = s.hollow;
    valid(!s.mining && !Object.keys(edits).length && !Object.keys(expedition.seams).length &&
      !Object.keys(expedition.creatures).length && !expedition.defeated &&
      s.crew.every(r => !Object.keys(r.data.homestead.stones).length));
  }
  validateDerby(s.mining, s.crew, true);
  validateDerby(s.derby, s.crew);
  valid(markers.size === 0 && [...numbers].every(n => n <= numbers.size));
  if (uncover) uncoverSunwake(s);
  return s;
}
function encode(s) {
  const raw = JSON.stringify(validate(s));
  valid(Buffer.byteLength(raw) <= MAX_BYTES);
  return raw;
}
function expireEvent(p, eventId) {
  if (!p.eventProgress || p.eventProgress.id === eventId) return;
  for (const quest of D.events.byId(p.eventProgress.id).quests) {
    for (const { item } of quest.finds) delete p.inventory[item];
  }
  p.eventProgress = null;
}
function decode(raw, now = Date.now()) {
  valid(typeof raw === 'string' && Buffer.byteLength(raw) <= MAX_BYTES);
  const s = validate(JSON.parse(raw), now);
  const eventId = D.events.activeAt(now)?.id;
  for (const { data } of s.crew) expireEvent(data, eventId);
  return s;
}
module.exports = {
  VERSION,
  DIFFICULTIES,
  RESCUE_MS,
  expireEvent,
  EXPEDITIONS,
  fields,
  SHARED,
  PERSONAL,
  initial,
  personal,
  encode,
  decode,
  validate,
  coords,
  carry,
  boundRelics,
  integer,
  finite,
  plain,
  MAX_BYTES,
  MAX_CREW,
  MAX_ONLINE
};
