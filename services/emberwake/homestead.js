'use strict';
const D = require('../../multiplayer/emberwake/js/data');
const W = require('../../multiplayer/emberwake/js/world');
const G = require('../../multiplayer/emberwake/js/game');
const H = require('../../multiplayer/emberwake/js/homestead');
const { baseRadius } = require('../../multiplayer/emberwake/js/soundings');

function inClaim(base, x, z) {
  const [cx, , cz] = W.decodeKey(base);
  return (x - cx) ** 2 + (z - cz) ** 2 <= baseRadius ** 2;
}

// Cache up to four open squares. Only an edit to one of those columns can
// disqualify a fishing camp. For inland camps check just the edited column.
function openWater(world, x, z) {
  return world.waterAt(x, D.C.sea - .5, z) && !world.solid(x, D.C.sea, z);
}
function fishingSpots(world, cx, cz) {
  const water = new Set();
  for (let dx = -baseRadius; dx <= baseRadius; dx++) {
    const span = Math.floor(Math.sqrt(baseRadius ** 2 - dx ** 2));
    for (let dz = -span; dz <= span; dz++) {
      const x = cx + dx, z = cz + dz;
      if (openWater(world, x, z)) water.add(x + ',' + z);
      if (water.size === H.minWater) return water;
    }
  }
  return water;
}

// Seeded order keeps everyone in place across reconnects and unrelated edits.
// Prefer separated, walkable spots, then allow a tighter fit on small platforms.
function positions(world, base, number, roles) {
  const [cx, cy, cz] = W.decodeKey(base);
  const offsets = [];
  for (let dx = -9; dx <= 9; dx++) for (let dz = -9; dz <= 9; dz++) {
    const radius = Math.hypot(dx, dz);
    if (radius && radius <= 9) offsets.push({ x: cx + dx, z: cz + dz,
      score: Math.abs(radius - 4) + W.rand(cx + dx, cz + dz, world.seed) * 5 });
  }
  offsets.sort((a, b) => a.score - b.score);
  const people = [], spare = [];
  const add = spot => people.push({ ...spot, role: roles[people.length], number });
  for (const { x, z } of offsets) {
    for (const y of [cy, cy + 1, cy - 1, cy + 2, cy - 2, cy + 3, cy - 3]) {
      if (y < D.C.sea || y + 1 >= D.C.height) continue;
      const floor = D.blocks[world.get(x, y - 1, z)];
      if (!floor.solid || floor.shape || floor.category || world.get(x, y, z) || world.get(x, y + 1, z)) continue;
      if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) =>
        !world.get(x + dx, y, z + dz) && !world.get(x + dx, y + 1, z + dz))) continue;
      const spot = { x, y, z };
      if (people.every(p => Math.hypot(x - p.x, z - p.z) >= 3)) add(spot);
      else spare.push(spot);
      break;
    }
    if (people.length === roles.length) break;
  }
  for (const spot of spare) {
    if (people.length === roles.length) break;
    add(spot);
  }
  return people;
}

// Credits are milliseconds of work at one item/hour. Bank fractions at the
// old rates before an edit, so adding beds never accelerates past hours.
function earned(h, rates, now) {
  const elapsed = h.since === null ? 0 : Math.max(0, now - h.since);
  return Object.fromEntries(H.workers.map(id => [id,
    Math.min(H.capacity * H.hour, h.credit[id] + elapsed * rates[id])]));
}
function bank(h, rates, now) {
  h.credit = earned(h, rates, now);
  h.since = Math.max(h.since ?? 0, now);
}
function describe(items) {
  return Object.entries(items).map(([id, count]) => count + ' × ' + D.items[id].name).join(', ');
}

class Camps {
  constructor(sea) {
    this.sea = sea;
    this.cache = new Map();
    this.waters = new Map();
    this.landing = sea.world.spawn();
  }
  judge() {
    if (!this.maris) {
      const p = this.landing;
      const base = W.key(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
      // If the entire starter beach was excavated, use protected Starfall sand.
      const site = this.sea.world.eventIsland;
      this.maris = positions(this.sea.world, base, 0, ['weighmaster'])[0] ||
        { number: 0, role: 'weighmaster', x: site.x - 10, y: site.y, z: site.z + 8 };
    }
    return this.maris;
  }
  settle(g) {
    if (!g.state.base) return;
    bank(g.state.homestead, this.read(g.crew).rates, this.sea.now());
    this.cache.delete(g.crew.number);
  }
  invalidate(g, x, z) {
    const { base } = g.state, number = g.crew.number;
    if (!base || !inClaim(base, x, z)) return;
    if (this.cache.get(number)?.base === base) this.settle(g);
    else this.cache.delete(number);
    const water = this.waters.get(number), key = x + ',' + z;
    if (!water) return;
    if (water.has(key)) {
      if (!openWater(this.sea.world, x, z)) this.waters.delete(number);
    } else if (water.size < H.minWater && openWater(this.sea.world, x, z)) water.add(key);
  }
  read(crew) {
    const { number } = crew;
    const g = this.sea.online.get(crew.user);
    const s = g?.state || crew.data;
    const { base } = s, { shared, world } = this.sea;
    // Existing v8 bases start earning at the owner's first visit after upgrade.
    if (g && base) s.homestead.since ??= this.sea.now();
    const cached = this.cache.get(number);
    const levelCap = G.levelCap(s.quest);
    if (cached?.base === base && cached.levelCap === levelCap) return cached;
    if (cached?.base === base && base) bank(s.homestead, cached.rates, this.sea.now());
    const rating = G.campComfort(shared.placed, base, shared.facings);
    const camp = { base, rating, levelCap, beds: 0, water: 0, people: [], rates: Object.fromEntries(H.workers.map(id => [id, 0])) };
    if (base && shared.placed[base] === D.ids.baseMarker) {
      const [cx, , cz] = W.decodeKey(base);
      const { level } = G.campBonuses(rating.points, s.quest);
      for (const [k, id] of Object.entries(shared.placed)) {
        if (id !== D.ids.farmland) continue;
        const [x, , z] = W.decodeKey(k);
        if ((x - cx) ** 2 + (z - cz) ** 2 <= baseRadius ** 2) camp.beds++;
      }
      if (level >= H.residents.fisher.level) {
        if (!this.waters.has(number)) this.waters.set(number, fishingSpots(world, cx, cz));
        camp.water = this.waters.get(number).size;
      }
      const roles = Object.keys(H.residents).filter(id => level >= H.residents[id].level &&
        (id !== 'gardener' || camp.beds) && (id !== 'fisher' || camp.water >= H.minWater));
      camp.people = positions(world, base, number, roles);
      if (roles.includes('gardener')) camp.rates.gardener = Math.min(camp.beds, H.maxBeds);
      if (roles.includes('gatherer')) camp.rates.gatherer = 2;
      if (roles.includes('prospector')) camp.rates.prospector = .25;
      if (roles.includes('fisher')) camp.rates.fisher = 1;
    } else this.waters.delete(number);
    this.cache.set(number, camp);
    return camp;
  }
  visible(g) {
    if (g.state.realm !== 'home') return [];
    const p = g.state.player, result = [];
    const judge = this.judge();
    if (Math.hypot(judge.x - p.x, judge.z - p.z) < 104) result.push(judge);
    for (const crew of this.sea.crew.values()) {
      const base = (this.sea.online.get(crew.user)?.state || crew.data).base;
      if (!base) continue;
      const [x, , z] = W.decodeKey(base);
      if (Math.hypot(x - p.x, z - p.z) < 104) result.push(...this.read(crew).people);
    }
    return result;
  }
  status(g, now = this.sea.now()) {
    const { beds, water, rates, people } = this.read(g.crew);
    const credit = earned(g.state.homestead, rates, now), stock = {};
    for (const id of H.workers) {
      const count = Math.floor(credit[id] / H.hour);
      const minutes = rates[id] && count < H.capacity ?
        Math.ceil((H.hour - credit[id] % H.hour) / rates[id] / 60000) : 0;
      stock[id] = { count, minutes, rate: rates[id] };
    }
    return { beds, water, people, stock };
  }
  target(g, hit) {
    return D.events.figureAt(g, hit, this.visible(g));
  }
  talk(g, person, panel) {
    if (person.role === 'weighmaster') return this.sea.derby.claim(g);
    if (person.number !== g.crew.number) return g.notify('These residents work for the owner of this base.');
    const id = person.role, role = H.residents[id];
    if (!role.pool) {
      panel.resident = id;
      g.notify(role.name + ' · ' + role.help);
      return true;
    }
    const camp = this.read(g.crew), h = g.state.homestead;
    const now = this.sea.now();
    const { count, minutes } = this.status(g, now).stock[id];
    if (!count) return g.notify(role.name + ' · My next delivery will be ready in ' + minutes + ' min.');
    const haul = {};
    const draw = () => Math.floor(Math.random() * role.pool.length);
    let index = draw();
    for (let i = 0; i < count; i++) {
      if (i && id === 'prospector') index = draw();
      const item = role.pool[index++ % role.pool.length];
      haul[item] = (haul[item] || 0) + 1;
    }
    if (!g.give(haul)) return false;
    bank(h, camp.rates, now);
    h.credit[id] -= count * H.hour;
    g.notify(role.name + ' · ' + describe(haul));
    return true;
  }
  deliver(g, role, day) {
    const person = this.target(g, g.target()), h = g.state.homestead;
    if (person?.number !== g.crew.number || person.role !== role || !H.traders.includes(role))
      return g.notify('Face the resident at your own camp to deliver supplies.');
    if (day !== this.sea.utcDay() || h.orders[role] >= day)
      return g.notify('That order has closed. Check Camp for today’s requests.');
    const { title, cost, reward } = H.order(role, day);
    const delta = { ...reward };
    for (const [id, n] of Object.entries(cost)) {
      if (!(g.state.inventory[id] >= n)) return g.notify('Bring ' + describe(cost) + '.');
      delta[id] = (delta[id] || 0) - n;
    }
    if (!g.give(delta)) return false;
    h.orders[role] = day;
    g.notify(title + ' complete · ' + describe(reward));
    return true;
  }
}

function instrument(g, hit) {
  const s = g.state;
  if (s.realm !== 'home' || s.player.boat !== null || !s.base || D.blocks[hit?.id]?.category !== 'music') return null;
  const k = W.key(hit.x, hit.y, hit.z);
  return s.placed[k] === hit.id && inClaim(s.base, hit.x, hit.z) && g.canBuild(hit.x, hit.z) ? k : null;
}
function startMelody(g, key) {
  const notes = Array.from({ length: H.melodyLength }, () => Math.floor(Math.random() * H.notes.length));
  g.melody = { key, notes, day: g.sea.utcDay() };
  return notes;
}
function playMelody(g, notes) {
  const hit = g.target(), tune = g.melody, h = g.state.homestead;
  if (!tune || tune.key !== instrument(g, hit) || g.sea.camps.target(g, hit) ||
      tune.day !== g.sea.utcDay())
    return g.notify('Face an instrument in your base and press E to start a new tune.');
  if (!tune.notes.every((n, i) => n === notes[i])) return g.notify('A missed note! Listen again and retry.');
  if (h.concert < tune.day) {
    if (!g.give(H.concertReward)) return false;
    h.concert = tune.day;
    g.notify('Perfect echo · ' + describe(H.concertReward));
  } else g.notify('Perfect echo! Tomorrow brings a fresh reward.');
  g.melody = null;
  return true;
}
module.exports = { Camps, instrument, startMelody, playMelody };
