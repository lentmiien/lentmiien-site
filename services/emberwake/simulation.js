'use strict';
const D = require('../../multiplayer/emberwake/js/data');
const W = require('../../multiplayer/emberwake/js/world');
const G = require('../../multiplayer/emberwake/js/game');
const { Encounters, castFor, recoverCreature, recoveryWindow } = require('../../multiplayer/emberwake/js/actors');
const { baseRadius } = require('../../multiplayer/emberwake/js/soundings');
const { Circuit } = require('./circuit');
const { Voyager } = require('./voyager');
const { Camps, playMelody } = require('./homestead');
const { Derby } = require('./angling');
const State = require('./state');
const { problem } = require('./repository');
const { controls } = require('./protocol');

const colors = ['#ed9d62', '#69c9b5', '#afa1e5', '#dfbd57', '#69b6d9', '#e298b2', '#a1c581', '#cf9476'];
const names = ['Kingfisher', 'Tern', 'Petrel', 'Heron', 'Puffin', 'Osprey', 'Ibis', 'Gannet'];
function flag(number) {
  const n = number - 1;
  return {
    number,
    name: n < 8 ? names[n] : names[n % 8] + ' ' + (1 + Math.floor(n / 8)),
    color: colors[n % 8]
  };
}
class Simulation {
  constructor(data, now = Date.now) {
    this.now = now;
    this.recoveries = [];
    this.seed = data.seed;
    this.time = data.time;
    this.homeLayout = data.homeLayout;
    this.eventSite = data.eventSite;
    this.online = new Map();
    this.realms = {};
    for (const name of ['home', ...State.EXPEDITIONS]) {
      const saved = name === 'home' ? data : data[name];
      const shared = State.fields(saved, State.SHARED);
      const world = new W.World(data.seed, saved.edits, undefined, name, this.homeLayout, this.eventSite);
      const region = { world, shared, changes: new Map(), cropChanges: new Set(), facingChanges: new Set() };
      this.realms[name] = region;
      for (const { id, species } of world.habitats) {
        if (recoveryWindow(species)) this.recoveries.push({ area: species.final ? 'ruin' : species.area, creatures: shared.expedition.creatures, id: id + ':0', health: species.health });
      }
      world.turnsAt = (x, y, z) => shared.facings[W.key(x, y, z)] || 0;
      world.onEdit = (x, y, z, id) => {
        const k = W.key(x, y, z);
        region.changes.set(k, [x, y, z, id]);
        if (Object.hasOwn(shared.facings, k)) {
          delete shared.facings[k];
          region.facingChanges.add(k);
        }
        if (name === 'home' && Math.hypot(x - this.camps.landing.x, z - this.camps.landing.z) <= 11)
          this.camps.maris = null;
        for (const g of this.online.values()) {
          if (g.world === world && g.mineKey === k) g.mineProgress = 0;
          if (name === 'home') this.camps.invalidate(g, x, z);
        }
      };
    }
    this.shared = this.realms.home.shared;
    this.world = this.realms.home.world;
    for (const name of State.EXPEDITIONS) this.realms[name].shared.expedition.projects = this.shared.expedition.projects;
    this.world.sky.prepare();
    this.treasures = [
      ...this.world.soundings.map(s => s.chest),
      ...this.world.wayCaches.map(s => s.chest),
      ...[...this.world.sky.vaults.keys()].map(W.decodeKey),
      ...this.world.networks.map(c => [c.chamber[0], c.chamber[1], c.chamber[2] + 3]),
      ...D.islands.map(W.realms.sunwake.tablet).map(({ x, z }) => [x, 0, z])
    ].map(([x, , z]) => ({ x: x + 0.5, z: z + 0.5 }));
    // A process may stop after a periodic checkpoint with sailors still aboard.
    // All persisted vessels are moored until a live character boards them again.
    this.crew = new Map(
      data.crew.map(r => [r.user, { ...r, data: { ...r.data, player: { ...r.data.player, boat: null } } }])
    );
    this.circuit = new Circuit(this);
    this.camps = new Camps(this);
    this.statues = data.statues;
    this.derby = new Derby(this, data.derby);
    this.mining = new Derby(this, data.mining, true);
    this.underworldOpen = data.underworldOpen;
    this.habitats = new Map();
    this.order = 0;
    this.refreshRecoveries();
    this.refreshEvent();
  }
  refreshEvent() {
    const now = this.now(), event = D.events.activeAt(now);
    const eventId = event?.id || '', eventPhase = D.events.phaseAt(event, now);
    if (this.eventId === eventId && this.eventPhase === eventPhase) return;
    this.eventId = eventId;
    this.eventPhase = eventPhase;
    for (const crew of this.crew.values()) {
      const sailor = this.online.get(crew.user);
      const state = sailor?.state || crew.data;
      State.expireEvent(state, eventId);
      if (sailor) Object.assign(state, { eventId, eventPhase });
    }
  }
  bases() {
    const bases = [];
    for (const r of this.crew.values()) {
      const base = (this.online.get(r.user)?.state || r.data).base;
      if (base) {
        const [x, y, z] = W.decodeKey(base);
        bases.push({ ...flag(r.number), x: x + 0.5, y, z: z + 0.5 });
      }
    }
    return bases;
  }
  canBuild(number, x, z) {
    return !this.bases().some(
      b =>
        b.number !== number && Math.hypot(Math.floor(x) + 0.5 - b.x, Math.floor(z) + 0.5 - b.z) <= baseRadius
    );
  }
  connect(user) {
    this.refreshEvent();
    if (this.online.has(user)) return this.online.get(user);
    if (this.online.size >= State.MAX_ONLINE) throw problem('ROOM_FULL');
    let crew = this.crew.get(user);
    const state = G.fresh(this.seed);
    if (!crew) {
      if (this.crew.size >= State.MAX_CREW) throw problem('CREW_FULL');
      // Leave room for a new arrival to see the other sailors on the beach.
      if (this.online.size) {
        const p = state.player;
        for (const [dx, dz] of [
          [2, -3],
          [-2, -3],
          [4, -1],
          [-4, -1],
          [3, 2],
          [-3, 2],
          [0, 4],
          [0, -5]
        ]) {
          const x = p.x + dx,
            z = p.z + dz;
          if (
            [...this.online.values()].every(g => Math.hypot(g.state.player.x - x, g.state.player.z - z) > 1)
          ) {
            Object.assign(p, { x, z, y: this.world.top(x, z) + 0.01 });
            break;
          }
        }
      }
      // The cursor skips only awards made before this account joined.
      // No roster sweep or inventory writes are needed at completion.
      state.quest.nextMiniature = this.statues;
      crew = { user, number: this.crew.size + 1, data: State.personal(state) };
      this.crew.set(user, crew);
    }
    Object.assign(state, State.fields(crew.data, State.PERSONAL), this.realms[crew.data.realm].shared, {
      time: this.time,
      homeLayout: this.homeLayout,
      eventSite: this.eventSite,
      eventId: this.eventId,
      eventPhase: this.eventPhase
    });
    state.sky.finds = crew.data.skyFinds;
    const g = new Voyager(state, this, crew);
    this.online.set(user, g);
    if (state.base) this.camps.read(crew);
    if (state.status !== 'alive' || (state.player.health <= 0 && state.reviveUntil <= this.now())) g.respawn();
    this.resetControls(g);
    return g;
  }
  resetControls(g) {
    g.travelEntrance = null;
    g.inputMask = 0;
    g.inputAt = 0;
    g.inputSeq = 0;
    g.mineProgress = 0;
    g.openChest = null;
    g.messageSent = -1;
    g.privateSent = '';
    g.jumpOnce = false;
    g.melody = null;
  }
  disconnect(user) {
    const g = this.online.get(user);
    if (!g) return;
    g.state.player.boat = null;
    g.crew.data = State.personal(g.state);
    this.online.delete(user);
  }
  input(g, p, now) {
    if (p.seq <= g.inputSeq) return;
    if (p.keys & 128 && !(g.inputMask & 128)) g.mineOrder = ++this.order;
    if (p.keys & 16 && !(g.inputMask & 16)) g.jumpOnce = true;
    if (!(p.keys & 128)) g.mineProgress = 0;
    g.inputSeq = p.seq;
    g.inputAt = now;
    g.inputMask = p.keys;
    g.state.player.yaw = p.yaw;
    g.state.player.pitch = p.pitch;
  }
  checkStatue(g, x, y, z) {
    const plan = D.statues[this.statues];
    if (!plan) return;
    // Every newly completed pattern includes this placement. Try each
    // matching pixel as the anchor in both directions along each axis.
    const placed = g.state.placed, block = placed[W.key(x, y, z)];
    for (const anchor of plan.cells) {
      if (D.ids[anchor.key] !== block) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!plan.cells.every(cell => {
          const u = cell.x - anchor.x;
          return placed[W.key(x + u * dx, y + cell.y - anchor.y, z + u * dz)] === D.ids[cell.key];
        })) continue;
        this.statues++;
        for (const sailor of this.online.values())
          sailor.notify(plan.name + ' complete! Collect your miniature in J → Statues.');
        return;
      }
    }
  }
  action(g, a) {
    this.refreshEvent();
    if (g.state.status !== 'alive') return { ok: false, message: 'Wait until you are back on shore.' };
    const s = g.state,
      region = this.realms[s.realm];
    if (s.reviveUntil) {
      if (this.now() >= s.reviveUntil) return { ok: false, message: 'Your rescue time ran out.' };
      if (a.op === 'eat' || (a.op === 'place' && D.items[g.selected()]?.food)) {
        const item = a.op === 'eat' ? g.rescueFood() : g.selected();
        return g.eat(item) ? { ok: true, message: g.message } : { ok: false, message: 'No healing food available.' };
      }
      if (!['select', 'assign', 'closeChest'].includes(a.op))
        return { ok: false, message: 'Press F to eat and recover first.' };
    }
    let ok = true, panel;
    switch (a.op) {
      case 'summon':
        ok = this.circuit.summon(g, a.boss, a.replace);
        break;
      case 'use': {
        const hit = g.target();
        panel = {};
        ok = g.interact(hit, panel);
        if (panel.resident || panel.melody) break;
        if (ok && hit?.id === D.ids.reliquary) panel = { legend: g.exhibitAt(hit) };
        if (ok && hit?.id === D.ids.reachGate && region === this.realms.home && g.world === this.world)
          panel = { compass: true };
        if (hit?.id === D.ids.farmland) region.cropChanges.add(W.key(hit.x, hit.y, hit.z));
        break;
      }
      case 'deliverOrder':
        ok = this.camps.deliver(g, a.role, a.day);
        break;
      case 'playMelody':
        ok = playMelody(g, a.notes);
        break;
      case 'place':
        ok = g.place(a.facing);
        break;
      case 'rotate':
        ok = g.rotate();
        break;
      case 'eat':
        ok = g.eat(D.items[g.selected()]?.food ? g.selected() : 'berry');
        break;
      case 'home':
        ok = g.returnCamp();
        break;
      case 'craft':
        ok = g.craft(a.item, a.count);
        break;
      case 'interpretSurvey':
        ok = g.readCache(g.target(), a.settings);
        break;
      case 'restoreSite':
        ok = g.restoreSite(a.site, a.stage);
        break;
      case 'travel':
        ok = g.travelPortal(a.exit);
        break;
      case 'transfer':
        ok = g.transfer(g.openChest, a.item, a.count, a.deposit);
        break;
      case 'closeChest':
        g.openChest = null;
        break;
      case 'select':
        s.selected = a.slot;
        break;
      case 'installCompass':
        ok = g.installCompass();
        break;
      case 'shortcut':
        ok = g.shortcut(a.realm);
        break;
      case 'claimMiniature': {
        const index = s.quest.nextMiniature;
        if (index >= this.statues) return { ok: false, message: 'No miniature waiting.' };
        const { reward } = D.statues[index];
        if (!g.give({ [reward]: 1 })) return { ok: false, message: g.message };
        s.quest.nextMiniature++;
        g.notify('Collected ' + D.items[reward].name + '. Place it in your camp!');
        break;
      }
      case 'signal': {
        const now = this.now();
        if (g.signal && g.signal.until > now + 50000)
          return { ok: false, message: 'Give your flare ten seconds before firing another.' };
        const { x, y, z } = s.player;
        g.signal = { ...flag(g.crew.number), x: Math.floor(x), y: Math.floor(y), z: Math.floor(z), until: now + 60000 };
        g.notify('Rally flare lit for one minute · your crew can follow it on this chart.');
        break;
      }
      case 'claimLegend':
        ok = g.claimLegend();
        break;
      case 'accessory':
        ok = g.equipAccessory(a.slot, a.item);
        break;
      case 'equip':
        ok = g.equipArmor(a.item);
        break;
      case 'assign':
        if (s.inventory[a.item] && !D.items[a.item].temporary) s.hotbar[a.slot] = a.item;
        else ok = g.notify('Gather this item before equipping it.');
        break;
      case 'settings':
        s.settings = { sound: a.sound, view: a.view, sensitivity: a.sensitivity };
        break;
      default:
        throw problem('INVALID_INPUT');
    }
    return { ok, ...panel, message: g.message, chest: a.op === 'use' ? g.accessibleChest() : null };
  }
  refreshRecoveries() {
    const now = this.now();
    for (const { area, creatures, id, health } of this.recoveries) {
      const record = creatures[id];
      if (record?.recoveryAt && now >= record.recoveryAt && area) this.circuit.resetHunt(area);
      recoverCreature(record, health, now);
    }
  }
  // Each inhabited habitat has a single encounter shared by its visitors.
  wildlife(dt) {
    this.refreshRecoveries();
    const groups = new Map();
    for (const g of this.online.values()) {
      g.encounters.actors = [];
      if (g.state.status !== 'alive') continue;
      const p = g.state.player;
      for (const island of g.world.nearbyHabitats(p.x, p.y, p.z)) {
        if (!groups.has(island)) groups.set(island, []);
        groups.get(island).push(g);
      }
    }
    this.circuit.advanceOrbit(groups.get(this.realms.ruin.world.habitats[0]) || []);
    for (const [island, visitors] of groups) {
      const dist = g => Math.hypot(g.state.player.x - island.x, g.state.player.z - island.z);
      visitors.sort((a, b) => dist(a) - dist(b));
      const actors = this.habitats.get(island.id) || new Encounters(visitors[0]);
      actors.game = visitors[0];
      actors.step(dt, visitors, island);
      this.habitats.set(island.id, actors);
      for (const g of visitors) g.encounters.actors.push(...actors.actors);
    }
    const active = new Set([...groups.keys()].map(i => i.id));
    for (const id of this.habitats.keys()) if (!active.has(id)) this.habitats.delete(id);
  }
  tick(dt, now = this.now()) {
    this.refreshEvent();
    if (!this.online.size) return;
    this.time += dt;
    this.wildlife(dt);
    const miners = [];
    for (const g of this.online.values()) {
      const input = controls(now - g.inputAt < 500 ? g.inputMask : 0);
      input.jump ||= g.jumpOnce;
      g.jumpOnce = false;
      const mining = input.mine;
      input.mine = false;
      // Mining has its own ordered phase after all movement for this tick.
      const progress = g.mineProgress;
      g.state.time = this.time - dt;
      // A downed sailor cannot regenerate, mine, move or use a portal. The
      // original wall-clock deadline survives more hits, takeovers and saves.
      if (g.state.player.health > 0) {
        g.step(input, dt);
        g.portalOrigin();
      }
      g.state.time = this.time;
      if (g.state.player.health <= 0 && g.state.difficulty === 'easy') {
        g.state.status = 'alive';
        if (!g.state.reviveUntil) {
          g.state.reviveUntil = now + State.RESCUE_MS;
          g.resetMotion();
        }
        if (now < g.state.reviveUntil) continue;
      }
      if (g.state.status === 'dead' || g.state.player.health <= 0) {
        g.respawn();
        this.resetControls(g);
      } else if (mining && g.state.status === 'alive') {
        const hit = g.target(),
          block = D.blocks[hit?.id],
          held = g.state.inventory[g.selected()] ? D.items[g.selected()] : null;
        const remaining = block
          ? (block.hardness - (g.mineKey === W.key(hit.x, hit.y, hit.z) ? progress : 0)) /
            g.miningSpeed(block, held)
          : Infinity;
        g.mineProgress = progress;
        miners.push({ g, remaining });
      }
    }
    miners.sort((a, b) => a.remaining - b.remaining || a.g.mineOrder - b.g.mineOrder);
    for (const { g } of miners) g.mine(dt);
    for (const { world } of Object.values(this.realms)) {
      world.dirty.clear();
      const visitors = [...this.online.values()].filter(g => g.world === world);
      if (!visitors.length) {
        world.chunks.clear();
      } else if (world.chunks.size > visitors.length * 25 + 16) {
        const centers = visitors.map(g => [
          Math.floor(g.state.player.x / 16),
          Math.floor(g.state.player.z / 16)
        ]);
        for (const key of world.chunks.keys()) {
          const [x, z] = key.split(',').map(Number);
          if (!centers.some(([cx, cz]) => Math.abs(cx - x) <= 2 && Math.abs(cz - z) <= 2))
            world.chunks.delete(key);
        }
      }
    }
  }
  enterRealm(g, name, gateId) {
    const { shared, world } = this.realms[name];
    g.signal = null;
    g.world = world;
    Object.assign(g.state, shared, { realm: name });
    Object.assign(g.state.player, world.gateArrival(gateId), { boat: null });
    this.resetControls(g);
    g.nearbyStations = null;
    g.encounters.actors = [];
    g.resetMotion();
    g.grounded = false;
    g.pendingArrival = true;
  }
  checkpoint() {
    this.refreshEvent();
    return State.encode({
      eventSite: this.eventSite,
      version: State.VERSION,
      derby: this.derby.current(),
      mining: this.mining.current(),
      underworldOpen: this.underworldOpen,
      statues: this.statues,
      homeLayout: this.homeLayout,
      ...Object.fromEntries(State.EXPEDITIONS.map(name => {
        const { world, shared } = this.realms[name];
        return [name, { edits: world.serialize(), ...shared }];
      })),
      seed: this.seed,
      time: this.time,
      edits: this.world.serialize(),
      ...this.shared,
      crew: [...this.crew.values()].map(r => ({
        user: r.user,
        number: r.number,
        data: this.online.has(r.user) ? State.personal(this.online.get(r.user).state) : r.data
      }))
    });
  }
  utcDay() {
    return Math.floor(this.now() / 86400000);
  }
  passageStatus() {
    return {
      utcDay: this.utcDay(),
      underworldOpen: this.underworldOpen,
      statues: this.statues,
      victories: [...Object.keys(W.realms.highwater), ...Object.keys(W.realms.solstice), ...Object.keys(W.realms.afterglow), ...Object.keys(W.realms.understory)].filter(id => this.realms[id].shared.expedition.guardianDefeated)
    };
  }
  homeStatus(g) {
    return { homeComfort: g.luxury(), campLife: this.camps.status(g), angling: this.derby.standings(g, flag), prospecting: this.mining.standings(g, flag) };
  }
  joined(g) {
    return {
      ...flag(g.crew.number),
      bases: g.state.realm === 'home' ? this.bases() : [],
      residents: this.camps.visible(g),
      state: { ...g.state, ...this.passageStatus(), ...this.homeStatus(g), edits: g.world.serialize(), harvests: {} }
    };
  }
  takeDelta() {
    const collect = region => {
      const { shared, changes, cropChanges, facingChanges } = region;
      const blocks = [...changes.values()].map(c => [...c, shared.placed[W.key(...c.slice(0, 3))] || 0]);
      for (const c of blocks) cropChanges.add(W.key(...c.slice(0, 3)));
      const crops = [...cropChanges].map(k => [k, shared.crops[k] || null]);
      const facings = [...facingChanges].map(k => [k, shared.facings[k] || 0]);
      changes.clear();
      cropChanges.clear();
      facingChanges.clear();
      return { blocks, crops, facings };
    };
    return { ...collect(this.realms.home), ...Object.fromEntries(State.EXPEDITIONS.map(name => [name, collect(this.realms[name])])) };
  }
  frame(g, delta, savedAt) {
    const s = g.state,
      chest = g.accessibleChest();
    g.openChest = chest;
    const self = {
      ...State.fields(s, [
        'difficulty',
        'homestead',
        'eventProgress',
        'eventId',
        'eventPhase',
        'inventory',
        'armor',
        'accessories',
        'hotbar',
        'selected',
        'discoveries',
        'secrets',
        'caveFinds',
        'salvaged',
        'crafted',
        'stats',
        'camp',
        'base',
        'settings',
        'quest'
      ]),
      ...this.passageStatus(),
      ...this.homeStatus(g),
      skyFinds: s.sky.finds,
      chest,
      stock: chest ? s.harvests['chest:' + chest] || {} : {},
      expedition: s.expedition
    };
    const signature = JSON.stringify(self);
    const peers = [...this.online.values()]
      .filter(o => o !== g && o.world === g.world)
      .map(o => ({
        ...flag(o.crew.number),
        armor: o.state.armor,
        ...State.fields(o.state.player, ['x', 'y', 'z', 'yaw', 'pitch', 'boat'])
      }));
    const now = this.now();
    const signals = [...this.online.values()]
      .filter(o => o.world === g.world && o.signal?.until > now)
      .sort((a, b) => b.signal.until - a.signal.until)
      .map(({ signal: { until, ...point } }) => ({ ...point, seconds: Math.ceil((until - now) / 1000) }));
    const frame = {
      signals,
      time: this.time,
      player: s.player,
      status: s.status,
      rescueMs: Math.max(0, s.reviveUntil - this.now()),
      disaster: s.disaster,
      buff: s.buff,
      mining: g.mineProgress,
      fishing: g.fishing,
      resonance: g.resonance,
      pollenUntil: g.pollenUntil || 0,
      peers,
      residents: this.camps.visible(g),
      realm: s.realm,
      quest: s.quest,
      bases: s.realm === 'home' ? this.bases() : [],
      boats: s.boats,
      actors: g.encounters.actors.filter(a => a.alive).map(a => [
        a.id, a.island, a.x, a.y, a.z, !!a.winding || !!a.mark, castFor(a, g) || null, (a.exposedUntil || 0) > this.time
      ]),
      delta: s.realm === 'home' ? State.fields(delta, ['blocks', 'crops', 'facings']) : delta[s.realm],
      savedAt
    };
    if (g.recordFlash) {
      frame.recordFlash = g.recordFlash;
      g.recordFlash = null;
    }
    // A crewmate can win while someone else has the register open. Only
    // send the live countdown to the Colosseum and use the room clock.
    if (s.realm === 'arena') frame.register = this.circuit.status();
    if (g.pendingArrival) {
      frame.arrival = this.joined(g);
      g.pendingArrival = false;
    }
    if (signature !== g.privateSent) {
      g.privateSent = signature;
      frame.self = self;
    }
    if (g.messageSent !== g.messageSerial) {
      g.messageSent = g.messageSerial;
      frame.notice = g.message;
    }
    return frame;
  }
}
module.exports = { Simulation, flag };
