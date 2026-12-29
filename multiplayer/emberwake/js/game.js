(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./data.js') : root.EWData, typeof module === 'object' ? require('./world.js') : root.EWWorld);
  if (typeof module === 'object') module.exports = api;else root.EWGame = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D, W) {
  'use strict';

  const homestead = typeof module === 'object' ? require('./homestead.js') : window.EWHomestead;
  const { boxesFor } = typeof module === 'object' ? require('./mesher.js') : window.EWMesh;
  const {
      C,
      items,
      blocks,
      recipes,
      islands,
      ids: B
    } = D,
    {
      World,
      column,
      clamp,
      key,
      decodeKey
    } = W;
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const pickNames = Object.fromEntries(Object.values(items).filter(i => i.tool).map(i => [i.tool, i.name]));
  function total(inv) {
    return Object.values(inv).reduce((a, b) => a + b, 0);
  }
  function chestCapacity(blockId) {
    return blocks[blockId]?.storage || 0;
  }
  function transferLimit(pack, chest, id, toChest, armor, capacity = chestCapacity(B.chest), accessories = []) {
    if (items[id]?.temporary) return 0;
    const source = toChest ? pack : chest;
    const destination = toChest ? chest : pack;
    const available = (source[id] || 0) - (toChest && (armor === id || accessories.includes(id)) ? 1 : 0);
    return Math.max(0, Math.min(available, C.stack - (destination[id] || 0),
      (toChest ? capacity : C.pack) - total(destination)));
  }
  function change(inv, delta, limit = C.pack) {
    const next = {
      ...inv
    };
    for (const [id, n] of Object.entries(delta)) {
      if (!items[id] || !Number.isInteger(n)) return null;
      next[id] = (next[id] || 0) + n;
      if (next[id] < 0 || next[id] > C.stack) return null;
      if (!next[id]) delete next[id];
    }
    return total(next) <= limit ? next : null;
  }
  const houseBonus = homestead.houseBonus;
  function hasHouse(placed, facings, doors, inCamp) {
    // Flood the squares between four block centres. Their edges coincide with
    // thin walls, so an open corner or a turned wall really does let the flood out.
    const visited = new Set(), columns = new Map();
    const east = 1, south = 2, west = 4, north = 8;
    const cube = b => b?.solid && !b.shape && !b.category;
    const frame = b => b.id === B.doorJamb || b.id === B.doorArch;
    function arms(b, k) {
      if (cube(b)) return 15;
      const turns = facings[k] || 0, mask = b?.arms || 0;
      return ((mask << turns) | (mask >> (4 - turns))) & 15;
    }
    // Positive masks are connected wall arms at BOTH heights. Zero means
    // sheltered floor space and -1 means that this room is incomplete.
    function columnAt(x, y, z) {
      const k = key(x, y, z), upper = key(x, y + 1, z);
      if (columns.has(k)) return columns.get(k);
      if (!inCamp(x, y, z) || !inCamp(x, y + 1, z)) return -1;
      const bottom = blocks[placed[k]], top = blocks[placed[upper]];
      const low = arms(bottom, k), high = arms(top, upper);
      let value = -1;
      if (low & high) {
        if ((!frame(bottom) && !frame(top)) || (bottom.id === B.doorJamb && top.id === B.doorArch)) value = low & high;
      } else if (!low && !high && inCamp(x, y - 1, z) && cube(blocks[placed[key(x, y - 1, z)]])) {
        for (let h = y + 2; h <= y + 10 && inCamp(x, h, z); h++) {
          const roof = blocks[placed[key(x, h, z)]];
          if (roof?.roof || cube(roof)) { value = 0; break; }
        }
      }
      columns.set(k, value);
      return value;
    }
    function enclosed(startX, y, startZ) {
      const pending = [[startX, startZ]], floor = new Set();
      let closed = true;
      while (pending.length) {
        const [x, z] = pending.pop(), k = key(x, y, z);
        if (visited.has(k)) continue;
        const nw = columnAt(x, y, z), ne = columnAt(x + 1, y, z);
        const sw = columnAt(x, y, z + 1), se = columnAt(x + 1, y, z + 1);
        if (Math.min(nw, ne, sw, se) < 0) { closed = false; continue; }
        visited.add(k);
        if (!nw) floor.add(k); // Visit each interior column once, as a northwest corner.
        if (!(nw & east) || !(ne & west)) pending.push([x, z - 1]);
        if (!(sw & east) || !(se & west)) pending.push([x, z + 1]);
        if (!(nw & south) || !(sw & north)) pending.push([x - 1, z]);
        if (!(ne & south) || !(se & north)) pending.push([x + 1, z]);
      }
      if (!closed || floor.size < 9) return false;
      for (const k of floor) {
        const [x, , z] = decodeKey(k);
        if ([-1, 0, 1].every(i => [-1, 0, 1].every(j => floor.has(key(x + i, y, z + j))))) return true;
      }
      return false;
    }
    return doors.some(([x, y, z]) => {
      const mask = columnAt(x, y, z);
      if (mask <= 0) return false;
      const dx = mask === (east | west) ? 1 : 0, dz = 1 - dx;
      const a = columnAt(x - dx, y, z - dz), b = columnAt(x + dx, y, z + dz);
      if (a <= 0 || b <= 0 || !(a & (dx ? east : south)) || !(b & (dx ? west : north))) return false;
      return enclosed(x, y, z) || enclosed(x - dz, y, z - dx);
    });
  }
  function campComfort(placed, base, facings = {}) {
    const seen = new Set(),
      categories = new Set(),
      zones = new Set();
    let points = 0,
      builds = 0,
      roof = 0;
    const active = base && placed[base] === B.baseMarker;
    const [cx, cy, cz] = active ? decodeKey(base) : [0, 0, 0];
    const c = { x: cx + .5, y: cy + 1, z: cz + .5 };
    const doors = [];
    const inCamp = (x, y, z) => Math.hypot(x - c.x, z - c.z) <= 24 && Math.abs(y - c.y) <= 14;
    for (const [k, id] of Object.entries(active ? placed : {})) {
      const [x, y, z] = decodeKey(k);
      if (!inCamp(x, y, z)) continue;
      if (id === B.doorJamb) doors.push([x, y, z]);
      const b = blocks[id];
      if (b.category && !seen.has(id)) {
        points += b.quality;
        seen.add(id);
        categories.add(b.category);
        zones.add(`${Math.floor((x - c.x) / 5)},${Math.floor((z - c.z) / 5)}`);
      } else if (!b.category) {
        builds++;
        if (y > c.y + 2) roof++;
      }
    }
    const walls = Math.min(12, Math.floor(builds / 8)), overhead = Math.min(6, Math.floor(roof / 4));
    const architecture = walls + overhead;
    const house = doors.length && hasHouse(placed, facings, doors, inCamp) ? houseBonus : 0;
    points += house + architecture + Math.min(12, Math.max(0, categories.size - 2) * 2) + Math.min(8, zones.size * 2);
    return {
      points,
      designs: [...seen],
      nextBuild: walls < 12 ? 8 - builds % 8 : 0,
      nextHigh: overhead < 6 && c.y + 3 < C.height - 1 ? 4 - roof % 4 : 0,
      varieties: seen.size,
      categories: categories.size,
      architecture,
      house,
      rank: points >= 135 ? 'Tidekeeper sanctuary' : points >= 95 ? 'Island estate' : points >= 60 ? 'Coastal retreat' : points >= 30 ? 'Welcoming homestead' : 'Beach camp'
    };
  }
  function newPassage() {
    return { circuit: { entry: '', wins: [], clears: [], arenaHit: false, hunts: [], finalHit: false, vault: false }, echoes: [], highwaterOpen: [], tuning: { bloom: 0, deep: 0 }, daily: {}, wayfinder: false, legendary: false, starBreaker: false,
      godTide: false, sunMantle: false, eclipseRing: false, nextMiniature: 0,
      ...Object.fromEntries(D.afterglowLegends.map(id => [id, false])) };
  }
  function destinations(quest) {
    return [
      ...(quest.restored ? ['reach'] : []),
      ...(quest.expeditionOpen ? ['light', 'dark'] : []),
      ...quest.frontierOpen, ...quest.highwaterOpen,
      ...(quest.circuit?.entry ? ['arena', 'hub', ...quest.circuit.wins] : [])
    ];
  }
  function shortcuts(quest) {
    return destinations(quest).filter(id => !quest.circuit?.wins.includes(id) || quest.circuit.clears.includes(id));
  }
  const legendCost = { bloomDew: 2, deepDew: 2 };
  const afterglowCost = { spireDew: 1, inkDew: 1 };
  const offerings = {
    ...Object.fromEntries(D.afterglowLegends.map(id => [id, { flag: id, cost: { capDew: 1, boneDew: 1 } }])),
    firstLight: { flag: 'legendary', cost: legendCost },
    starBreaker: { flag: 'starBreaker', cost: { ashDew: 2, frostDew: 2 } },
    sunMantle: { flag: 'sunMantle', cost: afterglowCost },
    godTide: { flag: 'godTide', cost: afterglowCost },
    eclipseRing: { flag: 'eclipseRing', cost: afterglowCost }
  };
  // A later route may add key coffers without changing an earned legend.
  function allTreasures(quest, realm) {
    return W.realms.caches[realm].every(c => c.gate || quest.finds.includes(c.id));
  }
  function legendTasks(quest, victories, id = 'firstLight') {
    if (D.afterglowLegends.includes(id)) return Object.keys(W.realms.understory).flatMap(realm => [
      [quest.wards.includes(realm), 'Open the ward in ' + W.realms.names[realm]],
      [victories.includes(realm), 'Crew victory in ' + W.realms.names[realm]],
      [allTreasures(quest, realm), 'Find all five treasures in ' + W.realms.names[realm]]
    ]);
    const charts = Object.keys(W.realms.afterglow);
    if (id === 'sunMantle') return [
      [quest.starBreaker, 'Claim Starbreaker'],
      ...charts.map(realm => [quest.wards.includes(realm), 'Open the arena ward in ' + W.realms.names[realm]])
    ];
    if (id === 'godTide') return [
      [quest.sunMantle, 'Claim the Mantle of Seven Suns'],
      [charts.some(realm => victories.includes(realm)), 'Crew victory over either Afterglow guardian']
    ];
    if (id === 'eclipseRing') return [
      [quest.godTide, 'Claim Godtide'],
      ...charts.flatMap(realm => [
        [victories.includes(realm), 'Crew victory in ' + W.realms.names[realm]],
        [allTreasures(quest, realm), 'Find every treasure in ' + W.realms.names[realm]]
      ])
    ];
    if (id === 'starBreaker') return [
      [quest.legendary, 'Claim First Light'],
      ...Object.keys(W.realms.solstice).flatMap(realm => [
        [quest.wards.includes(realm), 'Open the arena ward in ' + W.realms.names[realm]],
        [victories.includes(realm), 'Crew victory over ' + W.realms.regionsFor(realm).find(r => r.species.guardian).species.name]
      ])
    ];
    return Object.keys(W.realms.highwater).flatMap(realm => [
      [quest.tuning[realm] === 3, 'Tune all three buds in ' + W.realms.names[realm]],
      [victories.includes(realm), 'Crew victory over ' + W.realms.regionsFor(realm).find(r => r.species.guardian).species.name]
    ]);
  }
  const comfortStep = 20, maxCampLevel = homestead.residents.prospector.level;
  function levelCap(quest) {
    if (quest?.highwaterOpen?.length !== 2) return 11;
    if (Object.keys(W.realms.understory).every(id => quest.frontierOpen?.includes(id))) return maxCampLevel;
    if (Object.keys(W.realms.afterglow).every(id => quest.frontierOpen?.includes(id))) return 28;
    return 16 + 3 * Object.keys(W.realms.solstice).filter(id => quest.frontierOpen?.includes(id)).length;
  }
  function campBonuses(points, quest) {
    const earned = Math.min(levelCap(quest) - 1, Math.floor(points / comfortStep));
    return { level: 1 + earned, maxHealth: 100 + 3 * earned, strength: 3 * earned, resistance: 2 * earned };
  }
  const resonanceSites = {
    glass: { node: 'hourglassGeode', reward: 'chronoSand' },
    loom: { node: 'fulguriteSpool', reward: 'stormFilament' }
  };
  function fresh(seed = 741092) {
    const w = new World(seed),
      p = w.spawn();
    return {
      version: C.version,
      difficulty: 'normal',
      reviveUntil: 0,
      eventProgress: null,
      homestead: homestead.fresh(),
      realm: 'home',
      quest: { restored: false, expeditionOpen: false, finds: [], frontierOpen: [], wards: [], ...newPassage() },
      facings: {},
      sky: D.sky.layoutFor(),
      expedition: { projects: { reed: 0, amber: 0 }, defeated: 0, creatures: {} },
      seed,
      time: 0,
      player: {
        ...p,
        yaw: -.5,
        pitch: -.12,
        health: 100,
        food: 100,
        warmth: 100,
        boat: null
      },
      inventory: { baseMarker: 1 },
      armor: null,
      accessories: [null, null],
      base: null,
      salvaged: [],
      hotbar: ['log', 'plank', 'woodPick', 'torch', 'berry', 'raft', 'stone', 'baseMarker'],
      selected: 0,
      edits: {},
      placed: {},
      crops: {},
      harvests: {},
      boats: [],
      discoveries: [],
      secrets: [],
      caveFinds: [],
      crafted: [],
      stats: {
        mined: 0,
        placed: 0,
        fish: 0,
        harvest: 0,
        sailed: 0
      },
      camp: {
        ...p
      },
      status: 'alive',
      disaster: 0,
      buff: 0,
      settings: {
        sound: false,
        sensitivity: 1,
        view: 4
      }
    };
  }
  class Game {
    constructor(state = fresh(), world) {
      this.state = state;
      this.world = world || new World(state.seed, state.edits, state.sky, state.realm, state.homeLayout, state.eventSite);
      this.world.turnsAt ||= (x, y, z) => state.facings?.[key(x, y, z)] || 0;
      this.encounters = new (typeof module === 'object' ? require('./actors.js') : window.EWActors).Encounters(this);
      this.velocity = 0;
      this.grounded = false;
      this.paused = true;
      this.mineProgress = 0;
      this.mineKey = '';
      this.message = 'Welcome ashore. Gather the driftwood near the beach.';
      this.messageSerial = 0;
      this.fishing = 0;
      this.fishAt = null;
      this.resonance = null;
      this.validatePosition();
      this.lastPortal = this.standingPortal();
    }
    notify(text) {
      this.message = text;
      this.messageSerial++;
      return false;
    }
    validatePosition() {
      const p = this.state.player;
      if (this.collides(p.x, p.y, p.z)) {
        const y = this.world.top(p.x, p.z);
        p.y = y + .02;
        this.notify('Your arrival was moved above a changed block.');
      }
    }
    eye() {
      const p = this.state.player;
      return {
        x: p.x,
        y: p.y + (p.boat !== null ? 1.45 : 1.62),
        z: p.z
      };
    }
    direction() {
      const p = this.state.player;
      return {
        x: -Math.sin(p.yaw) * Math.cos(p.pitch),
        y: Math.sin(p.pitch),
        z: -Math.cos(p.yaw) * Math.cos(p.pitch)
      };
    }
    target() {
      return this.world.ray(this.eye(), this.direction());
    }
    selected() {
      return this.state.hotbar[this.state.selected];
    }
    equipArmor(id) {
      if (id !== null && (!items[id]?.armor || !this.state.inventory[id]))
        return this.notify('Gather or craft this armor before wearing it.');
      this.state.armor = id;
      this.notify(id ? `Wearing ${items[id].name} · ${items[id].armor}% less creature damage.` : 'Armor removed.');
      return true;
    }
    hasAccessory(effect) {
      return this.state.accessories.some(id => this.state.inventory[id] && items[id].accessory === effect);
    }
    equipAccessory(slot, id) {
      const { accessories, inventory } = this.state;
      if (![0, 1].includes(slot) || (id !== null && (!items[id]?.accessory || !inventory[id])))
        return this.notify('Craft this accessory before wearing it.');
      if (id && accessories[1 - slot] === id) return this.notify('Wear two different accessories.');
      accessories[slot] = id;
      this.notify(id ? items[id].name + ' · ' + items[id].effect : 'Accessory removed.');
      return true;
    }
    tuningWindow() {
      const phase = this.state.time % 12;
      return this.state.quest.tuning.deep === 1 ? phase < 3 : phase >= 9;
    }
    wardOpen() {
      if (this.world.realm === 'arena') return !!this.state.quest.circuit.entry;
      if (W.realms.areas.includes(this.world.realm)) return this.state.quest.circuit.wins.includes(this.world.realm);
      return this.state.quest.wards.includes(this.world.realm);
    }
    sealedArenaAt(x, z) {
      return this.world.arenaAt(x, z) && !this.wardOpen();
    }
    canFightGuardian(actor) {
      if (!actor.species.guardian) return true;
      if (actor.species.final) return W.realms.areas.every(id => this.state.quest.circuit.clears.includes(id));
      if (W.realms.highwater[this.world.realm]) return this.state.quest.tuning[this.world.realm] === 3;
      if (!W.realms.wardRoutes[this.world.realm] && !W.realms.courts[this.world.realm]) return true;
      const p = this.state.player;
      return this.wardOpen() && this.world.arenaAt(p.x, p.z) && this.world.arenaAt(actor.x, actor.z);
    }
    lockedGateAt(x, z) {
      return this.sealedArenaAt(x, z) ||
        (!this.state.expedition.guardianDefeated && this.world.guardianGateAt(x, z));
    }
    isSanctuary(x, z) {
      return (this.world.realm === 'hollow' || this.state.expedition.guardianDefeated !== undefined) &&
        this.world.isSacred(x, z) && !this.lockedGateAt(x, z);
    }
    creatureDamage(amount) {
      const { armor, inventory, player } = this.state;
      if (player.health <= 0) return 0;
      const reduction = inventory[armor] ? items[armor]?.armor || 0 : 0;
      const normal = Math.max(1, Math.round(amount * (this.hasAccessory('tideKnot') ? .8 : 1) * (this.hasAccessory('defense') ? .9 : 1) * (1 - reduction / 100) * (1 - this.campStats().resistance / 100)));
      const damage = this.state.difficulty === 'easy' ? normal / 2 : normal;
      player.health = Math.max(this.world.realm === 'home' ? 25 : 0, player.health - damage);
      return damage;
    }
    collides(x, y, z) {
      for (let xx = Math.floor(x - .29); xx <= Math.floor(x + .29); xx++) for (let zz = Math.floor(z - .29); zz <= Math.floor(z + .29); zz++) for (let yy = Math.floor(y + .001); yy <= Math.floor(y + 1.74); yy++) {
        const block = blocks[this.world.get(xx, yy, zz)];
        if (!block.solid) continue;
        for (const b of boxesFor(block, block.rotatable ? this.world.turnsAt(xx, yy, zz) : 0)) if (x + .29 > xx + b[0] && x - .29 < xx + b[3] && y + 1.74 > yy + b[1] && y + .001 < yy + b[4] && z + .29 > zz + b[2] && z - .29 < zz + b[5]) return true;
      }
      return false;
    }
    get portalBlock() {
      return B[W.realms.portalKeys[this.state.realm]] ?? null;
    }
    isPortal(k) {
      return typeof k === 'string' && (k === this.world.eventPortal || this.state.placed[k] === this.portalBlock);
    }
    portalStops() {
      const stops = Object.keys(this.state.placed).filter(k => this.isPortal(k));
      if (this.world.eventPortal) stops.push(this.world.eventPortal);
      return stops;
    }
    standingPortal() {
      const p = this.state.player;
      if (this.state.status !== 'alive' || p.boat !== null) return null;
      const x = Math.floor(p.x), y = Math.floor(p.y), z = Math.floor(p.z);
      const here = key(x, y, z), height = p.y - y;
      return height >= .175 && this.isPortal(here) ? here : null;
    }
    enteredPortal() {
      const here = this.standingPortal(), entered = here && here !== this.lastPortal;
      this.lastPortal = here;
      return entered;
    }
    portalOrigin() {
      const here = this.standingPortal();
      if (here) {
        this.travelEntrance = here;
        return here;
      }
      const origin = this.travelEntrance;
      if (!origin) return null;
      const [x, y, z] = decodeKey(origin), p = this.state.player;
      // Allow a short overshoot while movement stops and the sailor chooses an exit.
      if (this.state.status !== 'alive' || p.boat !== null || !this.isPortal(origin) ||
          Math.abs(p.y - (y + .18)) > 1 || Math.hypot(p.x - x - .5, p.z - z - .5) > 2.5)
        this.travelEntrance = null;
      return this.travelEntrance;
    }
    travelPortal(destination) {
      const origin = this.portalOrigin();
      if (!origin || destination === origin || !this.isPortal(destination)) return this.notify('Stand on a portal and choose another portal.');
      const [x, y, z] = decodeKey(destination);
      const arrival = { x: x + .5, y: y + .18, z: z + .5 };
      if (this.lockedGateAt(arrival.x, arrival.z)) return this.notify('This exit is behind a sealed ward.');
      if (this.world.get(x, y, z) !== this.portalBlock || Math.hypot(arrival.x, arrival.z) >= this.world.limits.warning ||
          this.collides(arrival.x, arrival.y, arrival.z)) return this.notify('Exit obstructed or outside sheltered waters. Choose another portal.');
      Object.assign(this.state.player, arrival);
      this.velocity = 0;
      this.grounded = true;
      this.fishing = 0;
      this.resonance = null;
      this.mineProgress = 0;
      this.travelEntrance = null;
      this.lastPortal = destination;
      this.notify('Arrived through the portal. Step off and back on to travel again.');
      return true;
    }
    stations() {
      const p = this.state.player, revision = this.world.revision;
      const fieldworks = this.state.expedition.fieldworks;
      const cached = this.nearbyStations;
      if (cached && cached.fieldworks === fieldworks && cached.revision === revision && cached.x === p.x && cached.y === p.y && cached.z === p.z) return cached.set;
      const set = new Set();
      for (const [k, v] of Object.entries(this.state.placed)) {
        const [x, y, z] = decodeKey(k);
        if (Math.hypot(x + .5 - p.x, y - p.y, z + .5 - p.z) < 7 && (!this.canBuild || this.canBuild(x,z))) set.add(blocks[v].key);
      }
      for (const [site, stage] of Object.entries(fieldworks || {})) {
        const [x, y, z] = this.world.wayCaches.find(c => c.id === site).chest;
        if (Math.hypot(x + .5 - p.x, y - p.y, z + .5 - p.z) < 7) {
          for (const station of W.realms.fieldworks[site].stations.slice(0, stage)) set.add(station);
        }
      }
      if (set.has('rangeStove')) set.add('galley');
      if (set.has('galley')) set.add('campfire');
      this.nearbyStations = {x:p.x, y:p.y, z:p.z, revision, fieldworks, set};
      return set;
    }
    recipeStatus(recipe, count = 1) {
      if (!recipe) return {
        ok: false,
        reason: 'Unknown recipe'
      };
      if (this.state.status !== 'alive') return {
        ok: false,
        reason: 'This voyage has ended'
      };
      if (!Number.isInteger(count) || count < 1 || count > 20) return {
        ok: false,
        reason: 'Choose 1–20 batches'
      };
      const route = Object.values(W.realms.highwater).find(r => r.key === recipe.out);
      if (route || recipe.out === 'wayfinder') {
        const q = this.state.quest;
        if (route && !q.echoes.includes(route.origin))
          return { ok: false, reason: 'Open the ward and sound a deposit in ' + W.realms.names[route.origin] };
        if (!q.restored) return { ok: false, reason: 'Restore the Sundered Causeway' };
        const installed = route ? q.highwaterOpen.some(id => W.realms.highwater[id] === route) : q.wayfinder;
        if (installed || count !== 1 || this.state.inventory[recipe.out])
          return { ok: false, reason: installed ? 'Already installed' : 'Only one per voyager' };
      }
      const surveyRealm = { strandAstrolabe: 'light', gloamOrgan: 'dark' }[recipe.out];
      if (surveyRealm && !W.realms.surveys[surveyRealm].every(site => this.state.quest.finds.includes(site.record)))
        return { ok: false, reason: 'Complete all four cave surveys in ' + W.realms.names[surveyRealm] };
      if (recipe.station && !this.stations().has(recipe.station)) return {
        ok: false,
        reason: `Place ${items[recipe.station].name} within 7 blocks`
      };
      if (recipe.discovery && !this.state.discoveries.includes(recipe.discovery)) return {
        ok: false,
        reason: `Visit ${D.destinations.find(i => i.id === recipe.discovery).name}`
      };
      for (const [island, stages] of Object.entries(D.projects)) {
        const required = stages.findIndex(stage => stage.unlock === recipe.id);
        if (required >= 0 && this.state.expedition.projects[island] <= required) return { ok: false, reason: `Restore ${islands.find(i => i.id === island).landmark} (Journal → Outer gardens)` };
      }
      const delta = {};
      for (const [id, n] of Object.entries(recipe.cost)) delta[id] = -n * count;
      delta[recipe.out] = (delta[recipe.out] || 0) + recipe.count * count;
      const next = change(this.state.inventory, delta);
      return {
        ok: !!next,
        reason: next ? 'Ready to craft' : 'Missing ingredients or pack is full',
        next
      };
    }
    craft(id, count = 1) {
      const r = recipes.find(r => r.id === id),
        result = this.recipeStatus(r, count);
      if (!result.ok) return this.notify(result.reason);
      this.state.inventory = result.next;
      if (!this.state.crafted.includes(id)) this.state.crafted.push(id);
      if (!this.state.hotbar.includes(id) && !this.state.hotbar.some(k => this.state.inventory[k])) this.state.hotbar[this.state.selected] = id;
      this.notify(`Crafted ${r.count * count} × ${items[id].name}`);
      return true;
    }
    give(delta) {
      const inv = change(this.state.inventory, delta);
      if (!inv) return this.notify('Pack full: use a chest, build, or eat to make room.');
      this.state.inventory = inv;
      return true;
    }
    wildSeedAt(x, z) {
      const seeds = D.provisions.wildSeeds;
      return seeds[W.hash(x, z, this.world.seed) % seeds.length];
    }
    miningSpeed(b, tool) {
      const speed = 1 + (tool?.tool || 0) * .4 + (tool?.axe && b.key === 'log' ? 3 : 0) + (tool?.shovel && ['dirt', 'sand', 'clay', 'grass'].includes(b.key) ? 4 : 0);
      const fracture = this.state.realm === 'cairn' && b.id === B.cairnOre;
      return speed * (fracture ? 2 : 1) * (this.hasAccessory('deepCompass') ? 1.6 : 1);
    }
    mine(dt) {
      if (this.state.status !== 'alive') return false;
      if (this.encounters.hit()) { this.mineProgress = 0; return true; }
      const hit = this.target();
      if (!hit) {
        this.mineProgress = 0;
        return false;
      }
      const b = blocks[hit.id],
        held = items[this.selected()],
        tool = this.state.inventory[this.selected()] ? held : null;
      if (b.tier > (tool?.tool || 0)) {
        this.mineProgress = 0;
        return this.notify(b.key === 'skyCoffer' ? 'Press E to open this courier’s coffer.' : b.tier === 99 ? 'This landmark cannot be mined. Press E to read it.' : `Needs ${pickNames[b.tier]} or better.`);
      }
      const k = key(hit.x, hit.y, hit.z);
      if (this.mineKey !== k) {
        this.mineProgress = 0;
        this.mineKey = k;
      }
      this.mineProgress += dt * this.miningSpeed(b, tool);
      if (this.mineProgress < b.hardness) return false;
      const store = this.state.harvests['chest:' + k];
      if (store && total(store) > 0) return this.notify('Empty this chest before moving it.');
      const drop = b.drop || b.key,
        delta = {
          [drop]: 1
        };
      if (this.state.realm === 'cairn' && b.id === B.cairnOre) delta[drop] = 2;
      if (!this.state.placed[k] && W.realms.areas.includes(this.state.realm) &&
          b.id === (this.state.realm === 'delta' ? B.chordOre : B[this.state.realm + 'Ore']) &&
          this.hasAccessory('cairnCharm')) delta[drop]++;
      if (b.key === 'log') delta.resin = 1;
      if (b.key === 'leaves' || b.key === 'berryBush') {
        delta.fiber = 2;
        delta.seed = 1;
        delta[this.wildSeedAt(hit.x, hit.z)] = 1;
      }
      if (b.seedDrop && !this.state.placed[k] && W.hash(hit.x, hit.z, this.world.seed + hit.y) % 3 === 0)
        delta[b.seedDrop] = 1;
      const inv = change(this.state.inventory, delta);
      if (!inv) return this.notify('Your pack is full.');
      if (!this.world.set(hit.x, hit.y, hit.z, 0)) return this.notify('The shared world has reached its edit limit.');
      this.state.inventory = inv;
      delete this.state.placed[k];
      delete this.state.crops[k];
      delete this.state.harvests['chest:' + k];
      this.state.stats.mined++;
      this.mineProgress = 0;
      this.notify(`Gathered ${items[drop].name}` + (delta[b.seedDrop] ? ' and ' + items[b.seedDrop].name : ''));
      return true;
    }
    place() {
      if (this.state.status !== 'alive') return false;
      const id = this.selected(),
        item = items[id];
      if (!this.state.inventory[id]) return this.notify('Select an item you own in your pack.');
      if (item?.food) return this.eat(id);
      if (item?.boat) return this.launchBoat(id);
      if (id === 'sailMantle') return this.notify('Carry the mantle in your pack and hold Space as you fall to slow your descent.');
      if (item?.armor) return this.equipArmor(id);
      if (item?.accessory) return this.notify('Choose a slot in Pack → Accessories.');
      if (item?.temporary) return this.notify('Take this seasonal find back to Starfall Shoal.');
      if (item?.weapon) return this.notify(`Aim at a creature within ${item.range || 3.2} m and hold left click to attack.`);
      if (!item?.block || blocks[item.block].generatedOnly) return this.notify('This item is used through crafting or E interactions.');
      if (W.realms.immutable(this.state.realm)) return this.notify('No building on this chart.');
      const hit = this.target();
      if (!hit) return this.notify('Aim at a nearby surface (within 5½ blocks).');
      const [x, y, z] = hit.prev,
        p = this.state.player;
      if (this.world.get(x, y, z) || y < 1 || y >= C.height - 1) return this.notify('That space is occupied or outside building height.');
      if (x < p.x + .3 && x + 1 > p.x - .3 && z < p.z + .3 && z + 1 > p.z - .3 && y < p.y + 1.8 && y + 1 > p.y) return this.notify('Step back before placing a block here.');
      if (Math.hypot(x, z) > this.world.limits.warning) return this.notify('Build inside the sheltered archipelago.');
      if (Object.values(W.realms.portalKeys).includes(id) && item.block !== this.portalBlock) return this.notify('This pad belongs on another chart. Place ' + blocks[this.portalBlock].name + ' here.');
      if (item.block === this.portalBlock && (Math.hypot(x + .5, z + .5) >= this.world.limits.warning || this.world.get(x, y + 1, z))) return this.notify('Place portals in sheltered waters with headroom above.');
      if (Object.keys(this.state.placed).length >= 12000) return this.notify('Camp block limit reached (12,000).');
      if (chestCapacity(item.block) && Object.values(this.state.placed).filter(chestCapacity).length >= 64) return this.notify('The archipelago supports 64 storage chests.');
      if (id === 'bambooPlanter' && !Object.hasOwn(this.state.harvests, key(x, y, z)) && Object.keys(this.state.harvests).length >= 4096) return this.notify('Active garden timer limit reached. Harvest existing nurseries first.');
      if (!this.world.set(x, y, z, item.block)) return this.notify('World edit limit reached.');
      this.give({
        [id]: -1
      });
      this.state.placed[key(x, y, z)] = item.block;
      if (id === 'bambooPlanter') this.state.harvests[key(x, y, z)] = this.state.time + 90;
      this.state.stats.placed++;
      this.notify(`Placed ${item.name}`);
      return true;
    }
    rescueFood() {
      const inventory = this.state.inventory;
      return [this.selected(), 'berry', ...Object.keys(inventory)].find(id =>
        inventory[id] && items[id]?.food && (items[id].healing ?? 15) > 0);
    }
    eat(id) {
      if (this.state.status !== 'alive' || !items[id]?.food || !this.state.inventory[id]) return false;
      this.give({
        [id]: -1
      });
      this.state.player.food = clamp(this.state.player.food + items[id].food, 0, 100);
      const healing = items[id].healing ?? 15;
      const bonus = healing > 0 && this.hasAccessory('wispCharm') ? 15 : 0;
      this.state.player.health = clamp(this.state.player.health + healing + bonus, 0, this.campStats().maxHealth);
      if (this.state.player.health > 0) this.state.reviveUntil = 0;
      this.state.buff = Math.max(this.state.buff, items[id].buff || 0);
      this.notify(`Enjoyed ${items[id].name}`);
      return true;
    }
    launchBoat(id) {
      if (W.realms.immutable(this.state.realm)) return this.notify('No vessels on this chart.');
      const p = this.state.player;
      if (p.boat !== null) return this.notify('Moor your current vessel first (E).');
      if (this.state.boats.length >= 64) return this.notify('The harbor supports 64 vessels. Reboard a moored vessel with E.');
      if (p.y > C.sea + .7 || !this.world.waterAt(p.x, C.sea - .5, p.z) || this.world.solid(p.x, C.sea - 1, p.z) || this.world.solid(p.x, C.sea, p.z) || this.world.solid(p.x, C.sea + 1, p.z)) return this.notify('Wade into water, then use the selected raft or cutter.');
      const boat = {
        id: this.state.boats.reduce((m, b) => Math.max(m, b.id), 0) + 1,
        type: id,
        x: p.x,
        z: p.z,
        yaw: p.yaw
      };
      this.state.boats.push(boat);
      p.boat = boat.id;
      p.y = C.sea + .25;
      this.velocity = 0;
      this.give({
        [id]: -1
      });
      this.notify('Under sail · W/S ahead/astern · A/D strafe · mouse steers · E moors');
      return true;
    }
    restoreProject(island) {
      const progress = this.state.expedition.projects[island.id], stage = D.projects[island.id]?.[progress];
      if (!stage) {
        this.state.player.health = this.campStats().maxHealth;
        this.state.player.food = Math.max(80, this.state.player.food);
        this.state.buff = 300;
        return this.notify(`${island.landmark} restored. Rest, refreshment and five minutes of warmth await every visit.`);
      }
      if ((stage.defeats || 0) > this.state.expedition.defeated) return this.notify(`${stage.name}: shoo ${stage.defeats} pebble mites (${this.state.expedition.defeated}/${stage.defeats}). Hold left click; they cannot leave Honeycomb Isle.`);
      const delta = { ...stage.reward };
      for (const [id, n] of Object.entries(stage.cost)) delta[id] = (delta[id] || 0) - n;
      const next = change(this.state.inventory, delta);
      if (!next) return this.notify(`${stage.name}: bring ${Object.entries(stage.cost).map(([id, n]) => `${n} ${items[id].name}`).join(', ')}; leave pack space for the reward.`);
      this.state.inventory = next;
      this.state.expedition.projects[island.id]++;
      this.notify(`${stage.name} complete! ${stage.unlock ? `${items[stage.unlock].name} blueprint unlocked.` : 'Press E for the next restoration step.'}`);
      return true;
    }
    interact() {
      if (this.state.status !== 'alive') return false;
      const p = this.state.player;
      if (p.boat !== null) {
        p.boat = null;
        this.notify('Raft moored. E nearby boards again.');
        return true;
      }
      const hit = this.target(),
        id = hit ? blocks[hit.id].key : null,
        k = hit ? key(hit.x, hit.y, hit.z) : null;
      if (id && id === resonanceSites[this.state.realm]?.node) return this.soundNode(k);
      if (id === 'tideCoffer') {
        const find = this.world.soundings.find(site => site.chest.join(',') === k);
        if (!find || this.state.salvaged.includes(find.id)) return this.notify('Your journal already records this find. Other crew can still open it.');
        if (!this.give(find.loot)) return false;
        this.state.salvaged.push(find.id);
        this.notify(find.name + ' recovered · ' + Object.entries(find.loot).map(([item,n]) => n + ' × ' + items[item].name).join(', '));
        return true;
      }
      if (id === 'skyCoffer') {
        const vault = this.world.sky.vaults.get(k);
        if (!vault) return false;
        if (this.state.sky.finds.includes(vault.id)) return this.notify('You recovered ' + items[vault.reward].name + ' here. The journal keeps its story.');
        if (!this.give({ [vault.reward]: 1, pearl: 3 })) return false;
        this.state.sky.finds.push(vault.id);
        this.notify('Found ' + items[vault.reward].name + ' and three pearls! ' + vault.story);
        return true;
      }
      if (id === 'sunwheel') {
        const destination = this.state.realm !== 'home' ? this.world.gates[0] : this.state.camp;
        const dx = destination.x - p.x, dz = destination.z - p.z;
        const degrees = (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360;
        this.notify('Sunwheel sight · ' + (this.state.realm !== 'home' ? 'return crossing ' : 'camp ') + Math.round(Math.hypot(dx, dz)) + ' m away · bearing ' + (Math.round(degrees) % 360) + '° clockwise from north.');
        return true;
      }
      if (id === 'nightjarChimes') {
        this.notify('Nightjar carillon · five evening notes ring out over the water.');
        return true;
      }
      if (id === 'relic') {
        const cave = this.world.networks.find(c => Math.hypot(c.chamber[0] - hit.x, c.chamber[1] - hit.y, c.chamber[2] + 3 - hit.z) < 1);
        if (cave) {
          const names = ['Singing Rain Chamber', 'Root Library', 'Amber Reservoir', 'Blue Echo Vault', 'Prism Nursery'];
          if (!this.state.caveFinds.includes(cave.island)) {
            if (!this.give(cave.island === 'cinder' ? {
              crystal: 2,
              pearl: 1
            } : {
              coal: 4,
              shell: 3,
              pearl: 1
            })) return false;
            this.state.caveFinds.push(cave.island);
          }
          this.notify(`${islands.find(i => i.id === cave.island).caveName || names[islands.findIndex(i => i.id === cave.island)]} · A sealed tidekeeper cache waits among mineral echoes. Its chart is now recorded in your collection.`);
          return true;
        }
        const i = islands.find(island => {
          const { x, z } = W.realms.sunwake.tablet(island);
          return hit.x === x && hit.z === z;
        });
        if (i && !this.state.secrets.includes(i.id)) {
          if (!this.give({ pearl: 2, shell: 4 })) return false;
          this.state.secrets.push(i.id);
          this.notify(`${i.landmark} · two pearls and four shells. ${D.projects[i.id] ? 'Press E again to help restore this site.' : D.lore[islands.indexOf(i)]}`);
          return true;
        }
        if (i && D.projects[i.id]) return this.restoreProject(i);
        this.notify(i ? D.lore[islands.indexOf(i)] : 'A tidekeeper passed this way.');
        return true;
      }
      if (id === 'berryBush') {
        if ((this.state.harvests[k] || 0) > this.state.time) return this.notify('Berries are regrowing. Return in a minute or two.');
        const seed = this.wildSeedAt(hit.x, hit.z);
        if (!this.give({ berry: 4, fiber: 2, seed: 1, [seed]: 1 })) return false;
        this.state.harvests[k] = this.state.time + 100;
        this.notify(`Picked sunberries and found ${items[seed].name.toLowerCase()}. The bush will regrow.`);
        return true;
      }
      if (id === 'bambooPlanter') {
        if ((this.state.harvests[k] || 0) > this.state.time) return this.notify(`Nursery regrows in ${Math.ceil(this.state.harvests[k] - this.state.time)} seconds.`);
        if (this.give({ bamboo: 2, bambooShoot: 2 })) {
          this.state.harvests[k] = this.state.time + 90;
          this.state.stats.harvest++;
          this.notify('Gathered bamboo and tender shoots. This nursery regrows every 90 seconds of play.');
        }
        return true;
      }
      if (id === 'farmland') {
        const crop = this.state.crops[k];
        if (crop && this.state.time >= crop.ready) {
          if (!this.give({ [crop.type]: 3, [D.provisions.crops[crop.type].seed]: 2 })) return false;
          delete this.state.crops[k];
          this.state.stats.harvest++;
          this.notify('Harvest gathered. E plants the next crop.');
          return true;
        }
        if (crop) {
          if (this.selected() === 'wateringCan' && this.state.inventory.wateringCan && !crop.watered) {
            crop.ready = Math.min(crop.ready, Math.max(this.state.time + 5, crop.ready - 40));
            crop.watered = true;
            this.notify(`Watered. ${items[crop.type].name} will be ready in ${Math.ceil(crop.ready - this.state.time)} seconds.`);
            return true;
          }
          return this.notify(`${items[crop.type].name}: ready in ${Math.ceil(crop.ready - this.state.time)} seconds. Select watering can to tend.`);
        }
        const selected = this.selected();
        const seed = items[selected]?.crop ? selected : 'seed';
        if (!this.state.inventory[seed]) return this.notify('Gather seeds from leaves or bushes. Select a seed in your pack to plant it.');
        if (Object.keys(this.state.crops).length >= 512) return this.notify('Garden limit reached.');
        const type = items[seed].crop || ((hit.x + hit.z) % 2 === 0 ? 'carrot' : 'grain');
        if (!this.give({ [seed]: -1 })) return false;
        this.state.crops[k] = {
          type,
          ready: this.state.time + D.provisions.crops[type].seconds,
          watered: false
        };
        this.notify(`Planted ${items[type].name}. Watering speeds up growth.`);
        return true;
      }
      if (id === 'bed' || id === 'silkBed') {
        p.food = Math.max(60, p.food);
        p.health = this.campStats().maxHealth;
        p.warmth = 100;
        this.notify('Rested and refreshed. Your harbor pennant marks your return point.');
        return true;
      }
      if (hit && chestCapacity(hit.id)) {
        this.openChest = k;
        this.notify('Chest opened. Move items between pack and chest.');
        return true;
      }
      if (id && items[id].category) {
        if (['bath', 'fountain', 'jadeBath', 'basinSink'].includes(id)) {
          p.health = this.campStats().maxHealth;
          p.warmth = 100;
        }
        if (['picnic', 'galley', 'teaTable'].includes(id)) p.food = Math.max(70, p.food);
        this.notify(`${items[id].name} · ${items[id].category} · quality ${items[id].quality}. ${id === 'telescope' ? 'Survey distant islands on the chart.' : ['gramophone', 'reedOrgan', 'gloamOrgan'].includes(id) ? 'A music-box melody drifts over your camp.' : 'Contributes to a varied, thoughtfully arranged camp.'}`);
        return true;
      }
      if (this.selected() === 'rod' && this.state.inventory.rod) {
        if (this.world.realm === 'hollow') return this.notify('No water here. Select a pickaxe and hold Mine at a geode.');
        const d = this.direction(),
          x = p.x + d.x * 4,
          z = p.z + d.z * 4;
        if (!this.world.waterAt(x, C.sea - .5, z) || this.world.solid(x, C.sea, z) || p.y > C.sea + 5) return this.notify('Cast from a low shore toward open water.');
        if (!this.fishing) {
          this.fishing = D.provisions.castSeconds(Object.keys(this.state.homestead.catches).length);
          this.fishAt = {
            x: p.x,
            y: p.y,
            z: p.z,
            depth: C.sea - this.world.surfaceHeight(Math.floor(x), Math.floor(z))
          };
          this.notify('Line cast. Stay close for ' + this.fishing + ' seconds…');
        }
        return true;
      }
      const nearby = this.state.boats.filter(b => Math.hypot(b.x - p.x, b.z - p.z) < 3.5 && !this.lockedGateAt(b.x, b.z));
      const boat = nearby.find(b => !this.boatOccupied?.(b.id));
      if (!boat && nearby.length) return this.notify('Another voyager is at the helm.');
      if (boat) {
        p.boat = boat.id;
        p.x = boat.x;
        p.z = boat.z;
        p.y = C.sea + .25;
        this.notify('Boarded vessel. Mouse steers; E moors.');
        return true;
      }
      if (this.world.realm === 'hollow') return this.notify('Use a crossing or the assay counter. Hold Mine with a pickaxe at a geode.');
      if (p.y < C.sea + .6 && !this.world.solid(p.x, C.sea - 1, p.z) && this.state.inventory[this.selected()] && items[this.selected()]?.boat) return this.launchBoat(this.selected());
      if (p.y < C.sea + 1.5 && p.y > C.sea - 2) {
        const beach = key(Math.floor(p.x / 6), 0, Math.floor(p.z / 6));
        if ((this.state.harvests[beach] || 0) <= this.state.time) {
          if (this.give({
            shell: 1
          })) {
            this.state.harvests[beach] = this.state.time + 180;
            this.notify('Found a tide-washed shell. Try fishing for pearls.');
          }
          return true;
        }
      }
      return this.notify('E: pick berries, garden, fish, read landmarks, use furniture or board a nearby vessel.');
    }
    soundNode(k) {
      const s = this.state, site = resonanceSites[s.realm];
      if (this.selected() !== 'soundingMallet' || !s.inventory.soundingMallet)
        return this.notify('Select a sounding mallet, then press E twice to catch the returning note.');
      if ((s.harvests[k] || 0) > s.time)
        return this.notify(`The node is quiet. Try again in ${Math.ceil(s.harvests[k] - s.time)} seconds.`);
      const attempt = this.resonance;
      if (!attempt || attempt.key !== k || attempt.realm !== s.realm || s.time > attempt.close) {
        // Each node has a distinct response time. Only the server starts and judges the window.
        const [x, , z] = decodeKey(k);
        const open = s.time + 2 + (W.hash(x, z, this.world.seed) % 11) / 10;
        this.resonance = { key: k, realm: s.realm, open, close: open + 1 };
        this.notify('Listen for the returning note. Press E on this node when it rings.');
        return true;
      }
      if (s.time < attempt.open) {
        this.resonance = null;
        return this.notify('Too early. Strike once to sound the node again.');
      }
      if (!Object.hasOwn(s.harvests, k) && Object.keys(s.harvests).length >= 16384)
        return this.notify('Too many active harvests on this chart. Try again after a node has recharged.');
      if (!this.give({ [site.reward]: 3 })) return false;
      s.harvests[k] = s.time + 90;
      this.resonance = null;
      if (this.wardOpen() && !s.quest.echoes.includes(s.realm)) {
        s.quest.echoes.push(s.realm);
        const route = Object.values(W.realms.highwater).find(r => r.origin === s.realm);
        this.notify('Echo recorded · 3 × ' + items[site.reward].name + '. You can now craft the ' + items[route.key].name + '.');
        return true;
      }
      this.notify(`Caught the resonance · 3 × ${items[site.reward].name}. The node recharges in 90 seconds.`);
      return true;
    }
    transfer(k, id, amount, toChest) {
      const capacity = chestCapacity(this.state.placed[k]);
      if (this.state.status !== 'alive' || !Object.hasOwn(items, id) || !capacity) return false;
      const [x, y, z] = decodeKey(k);
      if (distance(this.state.player, {
        x,
        y,
        z
      }) > 7) return false;
      const ck = 'chest:' + k;
      const store = this.state.harvests[ck] || {};
      const limit = transferLimit(this.state.inventory, store, id, toChest, this.state.armor, capacity, this.state.accessories);
      if (amount === 'all') amount = limit;
      if (!Number.isInteger(amount) || amount < 1 || amount > limit)
        return this.notify('Not enough transferable items or destination space.');
      const a = change(this.state.inventory, {
          [id]: toChest ? -amount : amount
        }),
        b = change(store, {
          [id]: toChest ? amount : -amount
        }, capacity);
      if (!a || !b) return this.notify('Not enough items or destination is full.');
      this.state.inventory = a;
      this.state.harvests[ck] = b;
      return true;
    }
    returnCamp() {
      if (this.state.status !== 'alive' || Math.hypot(this.state.player.x, this.state.player.z) > this.world.limits.warning) return this.notify('Camp return is unavailable in warning waters. Turn back now.');
      Object.assign(this.state.player, this.state.camp, {
        boat: null
      });
      this.velocity = 0;
      this.validatePosition();
      this.notify('Returned to camp with your belongings.');
      return true;
    }
    luxury() {
      return this.state.homeComfort || campComfort(this.state.placed, this.state.base, this.state.facings);
    }
    campStats() {
      return campBonuses(this.luxury().points, this.state.quest);
    }
    crossBoundary(nx, nz) {
      if (Math.hypot(nx, nz) < this.world.limits.border) return true;
      if (this.state.status !== 'alive') return false;
      const player = this.state.player, vessel = this.state.boats.find(b => b.id === player.boat);
      if (vessel) {
        // This ring is outside the building limit and well inside the fatal line.
        // A storm cannot strand one of the shared fleet's berths beyond the border.
        const drift = (this.world.limits.warning + 8) / Math.hypot(nx, nz);
        Object.assign(vessel, {x: nx * drift, z: nz * drift});
      }
      Object.assign(player, {x: nx, z: nz, boat: null});
      this.state.status = 'disaster';
      this.state.disaster = 0;
      this.paused = false;
      this.fishing = 0;
      this.notify(this.state.realm !== 'home' ? 'The fracture storm has caught you. Your expedition ends here.' : vessel ? 'Swept overboard! Your vessel drifts back to the warning buoys.' : 'The outer sea has caught you. You will wake at home.');
      return true;
    }
    step(input = {}, dt = 1 / 60) {
      dt = clamp(dt, 0, .05);
      const s = this.state,
        p = s.player;
      if (s.status === 'disaster') {
        s.disaster += dt;
        if (s.disaster >= 6) s.status = 'dead';
        return;
      }
      if (s.status === 'dead' || this.paused) return;
      const previousTime = s.time;
      s.time += dt;
      if (s.time >= (this.nextMaintenance || 0)) {
        this.nextMaintenance = s.time + 30;
        for (const [k, value] of Object.entries(s.harvests)) {
          if (typeof value === 'number' && value <= s.time) delete s.harvests[k];
        }
      }
      s.buff = Math.max(0, s.buff - dt);
      const { maxHealth, resistance } = this.campStats();
      p.health = Math.min(maxHealth, p.health);
      const exposure = 1 - resistance / 100;
      if (this.resonance && (s.time > this.resonance.close || this.selected() !== 'soundingMallet'))
        this.resonance = null;
      const wintertide = this.hasAccessory('wintertide'),
        swimming = this.world.waterAt(p.x, p.y, p.z),
        boat = s.boats.find(b => b.id === p.boat),
        runners = input.sprint && this.hasAccessory('rimeCharm'),
        skate = input.sprint && (s.realm === 'rime' || runners) && this.world.get(p.x, p.y - .2, p.z) === B.rimeGround,
        glide = input.sprint && s.realm === 'bone' && p.y < 17 && this.world.get(p.x, p.y - .2, p.z) === B.boneTile,
        baseSpeed = boat ? items[boat.type].boat * (this.hasAccessory('galeCharm') ? 1.25 : 1) : swimming
          ? 4.2 * (this.hasAccessory('tideKnot') ? 1.5 : 1) * (wintertide ? 1.25 : 1)
          : skate ? 14 : glide ? 12 : runners ? 9 : input.sprint ? 7 : 4.7,
        radius = Math.hypot(p.x, p.z),
        speed = Math.min(baseSpeed, boat && radius > this.world.limits.danger ? 6 : boat && radius > this.world.limits.warning ? 8 : baseSpeed);
      let f = (input.forward ? 1 : 0) - (input.back ? 1 : 0),
        r = (input.right ? 1 : 0) - (input.left ? 1 : 0),
        len = Math.hypot(f, r);
      if (len > 0) {
        f /= len;
        r /= len;
      }
      const dx = (-Math.sin(p.yaw) * f + Math.cos(p.yaw) * r) * speed * dt,
        dz = (-Math.cos(p.yaw) * f - Math.sin(p.yaw) * r) * speed * dt;
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .16));
      for (let n = 0; n < steps; n++) {
        let nx = p.x + dx / steps,
          nz = p.z + dz / steps;
        if (!this.crossBoundary(nx, nz) || s.status === 'disaster') return;
        if (boat) {
          if (!this.lockedGateAt(nx, nz) && !this.world.solid(nx, C.sea, nz) && !this.world.solid(nx, C.sea + 1, nz)) {
            s.stats.sailed += Math.hypot(nx - p.x, nz - p.z);
            p.x = nx;
            p.z = nz;
          }
        } else {
          for (const [axis, v] of [['x', dx / steps], ['z', dz / steps]]) {
            const dest = {
              x: p.x,
              y: p.y,
              z: p.z
            };
            dest[axis] += v;
            if (this.lockedGateAt(dest.x, dest.z)) {
              const warning = this.sealedArenaAt(dest.x, dest.z)
                ? 'The arena ward holds. Consult Expedition, then bring your writ to the ward lock.'
                : 'A guardian seals this sanctuary. Defeat it to enter.';
              if (this.message !== warning) this.notify(warning);
              continue;
            }
            if (!this.collides(dest.x, dest.y, dest.z)) p[axis] += v;else if ((this.grounded || swimming) && !this.collides(dest.x, p.y + 1.01, dest.z) && !this.collides(p.x, p.y + 1.01, p.z)) {
              p[axis] += v;
              p.y += 1.01;
            }
          }
        }
      }
      if (boat) {
        p.y = C.sea + .25;
        boat.x = p.x;
        boat.z = p.z;
        boat.yaw = p.yaw;
        this.velocity = 0;
      } else {
        if (input.jump && (this.grounded || swimming)) {
          if (!swimming && s.realm === 'wisp' && this.world.get(p.x, p.y - .2, p.z) === B.wispLeaf) {
            this.velocity = 18;
          } else if (!swimming && s.realm === 'bloom' && this.world.get(p.x, p.y - .2, p.z) === B.springPetal) {
            this.velocity = 28.5;
            this.pollenUntil = s.time + 30;
          } else {
            // Gravity applies before each 50 ms step. These launches peak at 2.725 and 1.225 blocks.
            this.velocity = swimming ? 4 : this.hasAccessory('jump') ? 10.95 : 7.5;
            // At 20 Hz the upgraded peaks are 3.225 (11 steps) and 4.725 (14 steps).
            if (!swimming && this.hasAccessory('windGreaves')) this.velocity = this.hasAccessory('jump') ? 14.25 : 130.5 / 11;
          }
          this.grounded = false;
        }
        // The seeded shafts catch a falling player and also work from
        // the water. The normal swept collision check still applies.
        const lift = s.realm === 'cap' && this.world.survey.liftAt(p);
        if (lift) {
          // Level out at the lip so releasing Space never drops a sailor
          // back down the shaft while they are trying to step onto the cap.
          this.velocity = input.down ? -7 : p.y >= lift.h + 1 ? 0 : input.jump ? 9 : -2.5;
        } else if (swimming) {
          this.velocity += ((C.sea - .5 - p.y) * 9 - this.velocity * 4) * dt;
          if (input.down) this.velocity = -3;
        } else this.velocity -= 20 * dt;
        const gliding = !swimming && input.jump && (this.state.inventory.sailMantle || s.realm === 'gale' || this.hasAccessory('silkCharm'));
        this.velocity = clamp(this.velocity, gliding ? -3 : -30, 28.5);
        let dy = Math.min(this.velocity * dt, 83 - p.y),
          vs = Math.max(1, Math.ceil(Math.abs(dy) / .15));
        this.grounded = false;
        for (let n = 0; n < vs; n++) {
          if (!this.collides(p.x, p.y + dy / vs, p.z)) p.y += dy / vs;else {
            if (this.velocity < 0) {
              this.grounded = true;
              const landing = this.world.get(p.x, p.y - .2, p.z);
              const cushioned = landing === B.springPetal || s.realm === 'silk' && landing === B.silkLeaf ||
                s.realm === 'wisp' && landing === B.wispLeaf;
              if (this.velocity < -13 && !cushioned && !this.hasAccessory('silkCharm'))
                p.health = Math.max(s.realm === 'home' ? 25 : 0, p.health -
                  Math.abs(this.velocity) * .6 * exposure * (this.hasAccessory('windGreaves') ? .1 : 1) * (this.hasAccessory('feather') ? .25 : 1));
            }
            this.velocity = 0;
            break;
          }
        }
      }
      if (p.health <= 0) { s.status = 'dead'; return; }
      const bi = this.world.islandAt(p.x, p.y, p.z);
      if (bi && p.y > C.sea - 2 && !s.discoveries.includes(bi.id)) {
        s.discoveries.push(bi.id);
        this.notify(bi === this.world.eventIsland ? `Discovered ${bi.name} · protected event island` : `Discovered ${bi.name} · new recipes recorded`);
      }
      p.food = Math.max(0, p.food - dt * .013 * (this.hasAccessory('deepCompass') ? .5 : 1) * (wintertide ? .5 : 1));
      const cold = (bi?.id === 'frost' || s.realm === 'frost') && !s.inventory.coat && !this.hasAccessory('warmth') && s.buff === 0;
      p.warmth = clamp(p.warmth + dt * (cold ? -.5 : .9), 0, 100);
      if (s.difficulty !== 'easy' && (p.food < 10 || p.warmth < 10)) {
        p.health = Math.max(s.realm === 'home' ? 25 : 0, p.health - dt * .1 * exposure);
      } else {
        const recovery = (this.hasAccessory('moonMoth') ? 3 : 1) * (this.hasAccessory('recovery') ? .3 : .2) * (this.hasAccessory('eclipse') ? 2 : 1);
        const rose = s.realm === 'thorn' && this.grounded && this.world.get(p.x, p.y - .2, p.z) === B.thornLeaf;
        p.health = Math.min(maxHealth, p.health + dt * (rose ? 5 : recovery));
      }
      if (s.realm !== 'home') {
        // A single shock on the downbeat. Airborne travellers can clear it with a normal jump.
        if (s.realm === 'deep' && Math.floor(s.time / 12) > Math.floor(previousTime / 12) &&
            !boat && (this.grounded || this.collides(p.x, p.y - .2, p.z)) && !this.isSanctuary(p.x, p.z) && this.world.get(p.x, p.y - .2, p.z) !== B.veilCap) {
          p.health = Math.max(0, p.health - 16 * exposure);
          this.notify('Reef shock! Jump just before the pulse or stand on a luminous cap.');
        }
        const hazard = this.world.hazardAt(p.x, p.y, p.z);
        if (hazard) p.health = Math.max(0, p.health - hazard.damage * dt * exposure);
        if (p.health <= 0) { s.status = 'dead'; return; }
      }
      if (s.status === 'alive' && !this.sharedEncounters) this.encounters.step(dt);
      if (input.mine) this.mine(dt);else this.mineProgress = 0;
      if (this.fishing) {
        if (distance(p, this.fishAt) > 2) {
          this.fishing = 0;
          this.notify('Line reeled in: stay still to catch a fish.');
        } else {
          this.fishing -= dt;
          if (this.fishing <= 0) {
            this.fishing = 0;
            const local = this.hasAccessory('veilCharm') && D.provisions.specialties[s.realm];
            const species = local || D.provisions.catchFish(s.realm, this.fishAt.depth, Math.random());
            const reward = { [species]: 1 };
            const log = s.homestead.catches, first = !log[species];
            const interval = Object.keys(log).length >= D.provisions.pearlThreshold ? 2 : 4;
            if (s.stats.fish % interval === interval - 1) reward.pearl = 1;
            if (!this.give(reward)) return;
            s.stats.fish++;
            const mm = D.provisions.measure(species, Math.random());
            const best = mm > (log[species] || 0);
            if (best) log[species] = mm;
            const leader = this.recordCatch?.(species, mm);
            this.notify(`Caught ${items[species].name} · ${D.provisions.size(mm)}${reward.pearl ? ' + pearl' : ''}` +
              (leader ? ' · Daily record!' : best ? ' · Personal best!' : '') +
              (first ? ' · Angling ' + Object.keys(log).length + '/' + D.provisions.species.length : ''));
          }
        }
      }
    }
  }
  return {
    Game,
    fresh,
    change,
    transferLimit,
    chestCapacity,
    campComfort,
    houseBonus,
    campBonuses,
    comfortStep,
    maxCampLevel,
    levelCap,
    newPassage, shortcuts,
    destinations,
    legendTasks,
    legendCost,
    pickNames,
    offerings,
    resonanceSites,
    total,
    distance
  };
});
