'use strict';
const D = require('../../multiplayer/emberwake/js/data');
const { atDesk } = require('./circuit');
const { boundRelics } = require('./state');
const { boxesFor } = require('../../multiplayer/emberwake/js/mesher');
const { instrument, startMelody } = require('./homestead');
const { Game, chestCapacity, shortcuts, legendTasks, offerings } = require('../../multiplayer/emberwake/js/game');
const { baseRadius, treasureBuffer } = require('../../multiplayer/emberwake/js/soundings');
const { key, decodeKey, realms } = require('../../multiplayer/emberwake/js/world');

class Voyager extends Game {
  constructor(state, sea, crew) {
    super(state, sea.realms[state.realm].world);
    this.sea = sea;
    this.crew = crew;
    this.paused = false;
    this.sharedEncounters = true;
    this.canBuild = (x, z) =>
      !this.world.isProtected(x, z) && !this.sealedArenaAt(x, z) &&
      (this.state.realm !== 'home' || sea.canBuild(crew.number, x, z));
    this.boatOccupied = id =>
      [...sea.online.values()].some(
        other => other !== this && other.world === this.world && other.state.player.boat === id
      );
  }
  luxury() {
    return this.sea.camps.read(this.crew).rating;
  }
  recordCatch(species, mm) {
    return this.sea.derby.record(this, species, mm);
  }
  denied(x, z) {
    if (realms.immutable(this.state.realm)) return this.notify('No building or mining on this chart.');
    if (this.sealedArenaAt(x, z)) return this.notify('The arena ward is sealed. Bring your writ to the ward lock.');
    if (this.world.isSacred(x, z))
      return this.notify('Sacred crossing ground. Its stones and surroundings are protected.');
    if (realms.isOrreryLandmark(this.state.realm, x, z)) return this.notify('Keep the treasure route clear for the crew.');
    if (this.world.isProtected(x, z)) return this.notify('The guardian court must stay clear.');
    return this.notify('A crew base protects this spot. Visitors can explore and take portals.');
  }
  prospect(hit, dt) {
    const s = this.state, k = key(hit.x, hit.y, hit.z);
    if (s.status !== 'alive' || s.player.health <= 0 || s.player.boat !== null) return false;
    const held = s.inventory[this.selected()] && D.items[this.selected()];
    const wait = s.expedition.seams[k] - s.time;
    if (!held?.tool || wait > 0) {
      this.mineProgress = 0;
      const message = wait > 0 ? 'Geode reforms in ' + Math.ceil(wait) + ' s.' : 'Select a pickaxe to mine the geode.';
      if (this.message !== message) this.notify(message);
      return false;
    }
    if (this.mineKey !== k) {
      this.mineProgress = 0;
      this.mineKey = k;
    }
    const block = D.blocks[hit.id];
    this.mineProgress += dt * this.miningSpeed(block, held);
    if (this.mineProgress < block.hardness) return false;
    this.mineProgress = 0;
    const pool = D.descent.pools[s.realm], id = pool[Math.floor(Math.random() * pool.length)];
    const [, , min, max] = D.descent.stones[id];
    const mm = min + Math.floor(Math.random() * (max - min + 1));
    if (!this.give({ [id]: 1 })) return false;
    s.stats.mined++;
    s.expedition.seams[k] = s.time + D.descent.refill;
    const log = s.homestead.stones;
    log[id] = Math.max(log[id] || 0, mm);
    const lead = this.sea.mining.record(this, id, mm);
    this.notify(D.items[id].name + ' · ' + D.provisions.size(mm) + (lead ? ' · Daily record!' : ''));
    return true;
  }
  mine(dt) {
    const hit = this.target(),
      actor = this.encounters.target();
    // The ray-selected creature is hit before anything behind it. A protected
    // arch behind a valid target must not block an outgoing shot.
    const target = actor || hit;
    if (this.state.realm === 'hollow' && !actor && hit?.id === D.ids.hollowSeam) return this.prospect(hit, dt);
    if (actor && (this.state.realm === 'ruin' || this.state.realm === 'hollow')) return super.mine(dt);
    // Shielded guardian courts cannot be excavated, even after the ward is open.
    // An aimed attack there still uses the normal ward and sanctuary checks.
    const courtFight = actor && (realms.courts[this.state.realm] || realms.afterglow[this.state.realm] || realms.understory[this.state.realm]) && this.world.arenaAt(actor.x, actor.z) &&
      this.wardOpen() && !this.world.isSacred(actor.x, actor.z);
    const landmark = target && realms.isOrreryLandmark(this.state.realm, target.x, target.z);
    if (target && !courtFight && !(actor && landmark) && !this.canBuild(target.x, target.z)) {
      this.mineProgress = 0;
      const message = landmark ? 'Treasure route · no mining.' : this.world.isSacred(target.x, target.z)
        ? 'Sacred crossing ground · viewing only.'
        : this.world.isProtected(target.x, target.z) ? 'Guardian court · no mining.' : 'Protected base · viewing only.';
      if (this.message !== message) this.notify(message);
      return false;
    }
    const ok = super.mine(dt);
    if (
      ok &&
      this.state.realm === 'home' &&
      hit &&
      key(hit.x, hit.y, hit.z) === this.state.base &&
      !this.world.get(hit.x, hit.y, hit.z)
    ) {
      this.state.base = null;
      this.state.homestead.since = null;
      this.state.camp = this.world.spawn();
      this.notify('Pennant recovered. The land is shared again.');
    }
    if (ok && this.state.realm === 'home')
      this.state.player.health = Math.min(this.state.player.health, this.campStats().maxHealth);
    return ok;
  }
  place(facing = 0) {
    const item = this.selected();
    if (realms.immutable(this.state.realm) && (D.items[item]?.boat || D.items[item]?.block))
      return this.denied();
    if (item === 'baseMarker' && this.state.realm !== 'home')
      return this.notify('Your pennant belongs in the home archipelago.');
    if (!D.items[item]?.block || D.items[item].inventoryOnly) return super.place();
    const hit = this.target();
    if (!hit) return super.place();
    const [x, y, z] = hit.prev;
    if (!this.canBuild(x, z)) return this.denied(x, z);
    if (!this.canBuild(hit.x, hit.z)) return this.denied(hit.x, hit.z);
    for (const other of this.sea.online.values()) {
      const p = other.state.player;
      if (
        other !== this &&
        other.world === this.world &&
        x < p.x + 0.3 &&
        x + 1 > p.x - 0.3 &&
        z < p.z + 0.3 &&
        z + 1 > p.z - 0.3 &&
        y < p.y + 1.8 &&
        y + 1 > p.y
      )
        return this.notify('Another voyager is standing there.');
    }
    if (item === 'baseMarker') {
      if (this.state.base) return this.notify('Recover your current pennant first.');
      if (
        y < D.C.sea ||
        y > D.C.height - 4 ||
        !this.world.solid(x, y - 1, z) ||
        this.world.get(x, y + 1, z) ||
        this.world.get(x, y + 2, z)
      )
        return this.notify('Set the pennant on a dry solid floor with clear headroom.');
      const near = (p, r) => Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z) <= r;
      if (near(this.world.spawn(), baseRadius + 20))
        return this.notify('Leave the landing beach open. Move farther from the shared arrival point.');
      const shoal = this.world.eventIsland;
      if (Math.hypot(x - shoal.x, z - shoal.z) <= baseRadius + realms.eventRadius + 1)
        return this.notify('Keep Starfall Shoal open to every voyager.');
      if (this.world.gates.some(g => near(g, baseRadius + 9)))
        return this.notify('Keep the sacred crossing accessible to every voyager.');
      if (this.sea.treasures.some(p => near(p, baseRadius + treasureBuffer)))
        return this.notify('A treasure reserve is nearby. Choose a spot farther away.');
      if (this.sea.bases().some(p => near(p, 2 * baseRadius)))
        return this.notify('Base territories must have 128 metres between their pennants.');
    }
    if (!super.place()) return false;
    this.sea.checkStatue(this, x, y, z);
    if (D.items[item].rotatable && facing) this.setFacing(key(x, y, z), facing);
    if (item === 'baseMarker') {
      this.state.base = key(x, y, z);
      this.state.camp = { x: x + 0.5, y: y + 1, z: z + 0.5 };
      this.notify('Base founded · 64 m protected. Find Kit nearby or open Camp to meet your residents.');
    }
    if (this.state.realm === 'home' && this.state.base)
      this.state.player.health = Math.min(this.state.player.health, this.campStats().maxHealth);
    return true;
  }
  setFacing(k, turns) {
    const region = this.sea.realms[this.state.realm];
    if (turns) region.shared.facings[k] = turns;
    else delete region.shared.facings[k];
    region.facingChanges.add(k);
  }
  rotate() {
    const hit = this.target();
    if (!hit) return this.notify('Aim at placed furniture or steps to turn them.');
    const { x, y, z, id } = hit,
      k = key(x, y, z);
    if (!this.canBuild(x, z)) return this.denied(x, z);
    if (this.state.placed[k] !== id || !D.blocks[id].rotatable)
      return this.notify('This block has no adjustable facing.');
    const turns = (this.world.turnsAt(x, y, z) + 1) % 4;
    if (D.blocks[id].solid) {
      const boxes = boxesFor(D.blocks[id], turns);
      for (const g of this.sea.online.values()) {
        if (g.world !== this.world) continue;
        const p = g.state.player;
        if (
          boxes.some(
            b =>
              p.x + 0.29 > x + b[0] &&
              p.x - 0.29 < x + b[3] &&
              p.y + 1.74 > y + b[1] &&
              p.y + 0.001 < y + b[4] &&
              p.z + 0.29 > z + b[2] &&
              p.z - 0.29 < z + b[5]
          )
        )
          return this.notify('Give the furniture room to turn.');
      }
    }
    this.setFacing(k, turns);
    // Only the owner can turn blocks inside a camp. A broken wall may
    // immediately lower the health cap, including on a same-tick checkpoint.
    if (this.state.realm === 'home' && D.blocks[id].arms) {
      this.sea.camps.invalidate(this, x, z);
      this.state.player.health = Math.min(this.state.player.health, this.campStats().maxHealth);
    }
    this.notify('Turned ' + D.blocks[id].name + ' a quarter turn.');
    return true;
  }
  useCrossing(hit) {
    const gate = this.world.gates.find(g => g.x === hit.x && g.y === hit.y && g.z === hit.z);
    if (!gate) return this.notify('The crossing is out of reach.');
    const s = this.state;
    if (s.realm === 'home' && gate.id === 'underworld') {
      if (!this.sea.underworldOpen) {
        if (!s.quest.circuit.vault || !s.quest.finds.includes('solarKey') || !s.inventory.underworldKey)
          return this.notify(gate.hint);
        if (!this.give({ underworldKey: -1 })) return false;
        this.sea.underworldOpen = true;
        for (const sailor of this.sea.online.values()) sailor.notify('The Underworld Gate on Sunwake Cay is open to all!');
      }
      this.sea.enterRealm(this, 'hollow', 'landing');
      this.notify('The Prism Hollows · The Sunwake passage is open to everyone.');
      return true;
    }
    if (this.sealedArenaAt(gate.x, gate.z)) return this.denied(gate.x, gate.z);
    if (gate.guarded && !s.expedition.guardianDefeated)
      return this.notify('The guardian still holds this crossing. Your crew has 24 hours from the first wound to defeat it.');
    const circuit = s.quest.circuit;
    if (realms.circuitSealed(gate, circuit)) {
      const count = gate.id === 'devourer' ? circuit.clears.length + '/10 lights · ' : '';
      return this.notify(count + gate.hint);
    }
    if (!gate.destination) return this.notify('The far shore has yet to appear.');
    const destination = gate.destination;
    if (s.realm === 'arena' && realms.understory[destination.realm] &&
        (!s.quest.wards.includes(destination.realm) || !this.sea.realms[destination.realm].shared.expedition.guardianDefeated))
      return this.notify('Open that ward and defeat its guardian before returning through this stair.');
    const frontier = realms.wardRoutes[destination.realm];
    const route = realms.highwater[destination.realm];
    const outbound = s.realm === 'home' || (s.realm === 'reach' && destination.realm !== 'home') || !!frontier || !!route;
    if (outbound && (!s.base || this.sea.world.get(...decodeKey(s.base)) !== D.ids.baseMarker))
      return this.notify('Plant your own harbor pennant in the archipelago before making the crossing.');
    if (s.realm === 'home' && s.quest.restored && (s.quest.wayfinder || s.inventory.wayfinder)) return true;
    if (s.realm === 'home' && !s.quest.restored) {
      if (!realms.caches.home.every(cache => s.quest.finds.includes(cache.id)))
        return this.notify('Find the tide, star and root seals yourself. Their bearings are in your journal.');
      if (!s.inventory.reachKey)
        return this.notify('Craft a restoration keystone at a bench with your seals and two copper.');
      if (!this.give({ reachKey: -1 })) return false;
      s.quest.restored = true;
    }
    if (s.realm === 'reach' && outbound && !s.quest.expeditionOpen) {
      if (!s.quest.restored || !realms.expeditionFinds.every(id => s.quest.finds.includes(id)))
        return this.notify('Find the three expedition relics in the Reach. Open Expedition for their clues.');
      if (!s.inventory.expeditionKey)
        return this.notify('Bring the three relics to a workbench and craft the expedition key.');
      if (!this.give({ expeditionKey: -1 })) return false;
      s.quest.expeditionOpen = true;
    }
    if (frontier && !s.quest.frontierOpen.includes(destination.realm)) {
      if (!s.quest.expeditionOpen || !frontier.keyFinds.every(id => s.quest.finds.includes(id)))
        return this.notify('Trace both key fragments in your Expedition journal before opening this arch.');
      if (!s.inventory[frontier.key]) return this.notify('Bring the crafted ' + D.items[frontier.key].name + ' to this keystone.');
      if (!this.give({ [frontier.key]: -1 })) return false;
      // Settle the old rates before unlocking Mica, even if the owner
      // disconnects before receiving the first frame of the next chart.
      if (realms.understory[destination.realm]) this.sea.camps.settle(this);
      s.quest.frontierOpen.push(destination.realm);
    }
    if (route && !s.quest.highwaterOpen.includes(destination.realm)) {
      if (!s.quest.echoes.includes(s.realm))
        return this.notify('With your ward open, sound a deposit with the mallet to learn the crossing key.');
      if (!s.inventory[route.key]) return this.notify('Craft the ' + D.items[route.key].name + ' and return to this arch.');
      if (!this.give({ [route.key]: -1 })) return false;
      s.quest.highwaterOpen.push(destination.realm);
    }
    if (destination.realm === 'arena' && realms.understory[s.realm]) circuit.entry = s.realm;
    this.sea.enterRealm(this, destination.realm, destination.gate);
    this.notify('Crossed to ' + realms.names[destination.realm] + ' · ' +
      this.world.gates.find(g => g.id === destination.gate).name + '.');
    return true;
  }
  atCauseway() {
    const s = this.state;
    if (s.realm !== 'home' || !s.quest.restored || !s.base || s.player.boat !== null ||
        this.world.get(...decodeKey(s.base)) !== D.ids.baseMarker) return false;
    const hit = this.target(), gate = this.world.gates[0];
    return hit?.id === D.ids.reachGate && gate.x === hit.x && gate.y === hit.y && gate.z === hit.z;
  }
  installCompass() {
    const s = this.state;
    if (!this.atCauseway() || s.quest.wayfinder || !s.inventory.wayfinder)
      return this.notify('Face the restored Causeway keystone with a Wayfinder compass in your pack.');
    if (!this.give({ wayfinder: -1 })) return false;
    s.quest.wayfinder = true;
    this.notify('Compass installed. Choose any chart you have opened.');
    return true;
  }
  shortcut(realm) {
    const q = this.state.quest;
    if (!this.atCauseway() || (!q.wayfinder && realm !== 'reach') || !shortcuts(q).includes(realm))
      return this.notify('Face the Causeway keystone and choose a route you have opened.');
    this.sea.enterRealm(this, realm, realm === 'arena' ? q.circuit.entry : 'landing');
    this.notify('Arrived at ' + realms.names[realm] + '.');
    return true;
  }
  gatherDew(hit) {
    const { realm, quest } = this.state;
    if (this.world.dewWell?.join(',') !== key(hit.x, hit.y, hit.z)) return false;
    const day = this.sea.passageStatus().utcDay;
    if (quest.daily[realm] >= day) return this.notify('Your share returns at midnight UTC. Try another chart.');
    const id = realm + 'Dew';
    if (!this.give({ [id]: 1 })) return false;
    quest.daily[realm] = day;
    this.notify('Gathered ' + D.items[id].name + ' · your next drop forms at midnight UTC.');
    return true;
  }
  tuneBud(hit) {
    const { realm, quest, time } = this.state;
    const count = quest.tuning[realm];
    const bud = this.world.trials?.[count];
    if (!bud) return this.notify('All three buds are singing. You can challenge the guardian.');
    if (bud.x !== hit.x || bud.y !== hit.y || bud.z !== hit.z)
      return this.notify('Next tune ' + bud.name + ' at ' + bud.x + ', ' + bud.z + '.');
    if (realm === 'bloom' && !(this.pollenUntil > time))
      return this.notify('Jump from a pink spring petal, then carry its pollen here within 30 seconds.');
    if (realm === 'deep' && !this.tuningWindow())
      return this.notify(count === 1 ? 'Strike the second bud just after the pulse.' : 'Strike during the three-second pulse warning.');
    this.pollenUntil = 0;
    quest.tuning[realm]++;
    this.notify(count === 2 ? 'The third note awakens the guardian. Seek it in the north.' :
      bud.name + ' sings. Next find ' + this.world.trials[count + 1].name + '.');
    return true;
  }
  exhibitAt(hit) {
    if (this.state.player.boat !== null || hit?.id !== D.ids.reliquary) return null;
    const i = this.world.exhibits?.findIndex(e => e.x === hit.x && e.y === hit.y && e.z === hit.z);
    const gallery = realms.afterglow[this.state.realm] ? D.afterglowLegends : D.legends;
    return gallery[i] || null;
  }
  claimLegend() {
    const q = this.state.quest, id = this.exhibitAt(this.target()), offer = offerings[id];
    if (!offer || q[offer.flag]) return this.notify('Face an unclaimed legend on its plinth.');
    if (!legendTasks(q, this.sea.passageStatus().victories, id).every(([done]) => done))
      return this.notify('Complete the tasks on this plinth before making an offering.');
    const delta = { [id]: 1 };
    for (const [dew, count] of Object.entries(offer.cost)) {
      if (!(this.state.inventory[dew] >= count)) return this.notify('Bring the required dew from both charts.');
      delta[dew] = -count;
    }
    if (!this.give(delta)) return false;
    q[offer.flag] = true;
    this.notify(D.items[id].name + ' answers your call. ' + (D.items[id].weapon ? 'Assign it to a hotbar slot in Pack.' : 'Equip it in Pack.'));
    return true;
  }
  unlockWard(hit) {
    const s = this.state, frontier = realms.wardRoutes[s.realm];
    if (!frontier || this.world.wardLock?.join(',') !== key(hit.x, hit.y, hit.z)) return false;
    if (this.wardOpen()) return this.notify('The ward already recognizes you. You may enter the arena.');
    if (!frontier.wardFinds.every(id => s.quest.finds.includes(id)))
      return this.notify('The lock awaits three witnesses. Follow the treasure clues in Expedition.');
    if (!s.inventory[frontier.writ]) return this.notify('Fit the crafted ' + D.items[frontier.writ].name + ' to this lock.');
    if (!this.give({ [frontier.writ]: -1 })) return false;
    s.quest.wards.push(s.realm);
    this.notify('Your writ releases the arena ward. The guardian awaits inside.');
    return true;
  }
  restoreSite(id, expectedStage) {
    const s = this.state, hit = this.target();
    const site = hit?.id === D.ids.wayCoffer && this.world.wayCaches.find(c =>
      c.id === id && c.chest.join(',') === key(hit.x, hit.y, hit.z));
    const project = site && realms.fieldworks[id];
    if (!project || !s.quest.finds.includes(id) || s.player.boat !== null)
      return this.notify('Find the landmark’s coffer, then face it on foot to deliver supplies.');
    const progress = s.expedition.fieldworks;
    const stage = progress[id] || 0;
    if (stage !== expectedStage || stage >= project.stages.length)
      return this.notify('The crew has already made this delivery.');
    const delta = Object.fromEntries(Object.entries(project.stages[stage]).map(([item, n]) => [item, -n]));
    if (!this.give(delta)) return this.notify('Bring all the supplies listed in Expedition for this delivery.');
    s.expedition.fieldworks = { ...progress, [id]: stage + 1 };
    // Each visitor holds the same expedition object. Replace the stage map to invalidate cached stations.
    this.notify(project.name + ' · ' + D.items[project.stations[stage]].name + ' now available to the crew.');
    return true;
  }
  visitHost(host) {
    const s = this.state, event = D.events.byId(s.eventId);
    const progress = s.eventProgress || { id: event.id, active: [], completed: [], gift: false };
    if (host === event.gift) {
      if (progress.gift) return this.notify('You already opened your Christmas present.');
      if (!this.give({ [host.reward]: 1 })) return false;
      progress.gift = true;
      this.notify('Merry Christmas! Unwrapped a ' + D.items[host.reward].name + '.');
    } else if (progress.completed.includes(host.id)) {
      return this.notify(host.npc + ' · Thank you for helping with ' + host.title + '!');
    } else if (!progress.active.includes(host.id)) {
      progress.active.push(host.id);
      this.notify(host.npc + ' · ' + host.request + ' See J → Festival.');
    } else {
      const missing = host.finds.filter(f => !s.inventory[f.item]);
      if (missing.length) return this.notify(host.npc + ' · Still needed: ' +
        missing.map(f => D.items[f.item].name).join(', ') + '. See J → Festival.');
      const cost = Object.fromEntries(host.finds.map(f => [f.item, -1]));
      if (!this.give({ ...cost, [host.reward]: host.count })) return false;
      progress.active.splice(progress.active.indexOf(host.id), 1);
      progress.completed.push(host.id);
      this.notify(host.title + ' complete · ' + host.count + ' × ' + D.items[host.reward].name);
    }
    s.eventProgress = progress;
    return true;
  }
  interact(hit = this.target(), panel = {}) {
    this.openChest = null;
    this.melody = null;
    const p = this.state.player;
    if (atDesk(this, hit)) {
      panel.register = this.sea.circuit.status();
      return true;
    }
    const person = this.sea.camps.target(this, hit);
    if (person) return this.sea.camps.talk(this, person, panel);
    const music = instrument(this, hit);
    if (music) {
      panel.melody = startMelody(this, music);
      this.notify('Play back the tune to earn a daily prize.');
      return true;
    }
    const host = D.events.hostAt(this, hit);
    if (host) return this.visitHost(host);
    if (p.boat === null && this.state.realm === 'home' && realms.sunwake.doorAt(hit))
      return this.useCrossing(realms.sunwake.gate);
    if (p.boat === null && hit && [D.ids.reachGate, D.ids.dormantGate].includes(hit.id))
      return this.useCrossing(hit);
    if (this.state.realm === 'hollow' && hit?.id === D.ids.assayDesk && p.boat === null)
      return this.sea.mining.claim(this);
    if (p.boat === null && hit?.id === D.ids.dewWell) return this.gatherDew(hit);
    if (p.boat === null && hit?.id === D.ids.tuningBud) return this.tuneBud(hit);
    if (hit?.id === D.ids.reliquary) return !!this.exhibitAt(hit);
    if (p.boat === null && hit?.id === D.ids.wardLock) return this.unlockWard(hit);
    if (p.boat === null && hit?.id === D.ids.wayCoffer) return this.readCache(hit);
    if (p.boat === null && !this.canBuild(hit?.x ?? p.x, hit?.z ?? p.z))
      return this.denied(hit?.x ?? p.x, hit?.z ?? p.z);
    if (hit?.id === D.ids.baseMarker) return this.notify('Your base pennant · mine it to move your claim.');
    return super.interact();
  }
  readCache(hit, settings) {
    if (this.state.realm === 'treasury' && !this.state.quest.circuit.vault) return this.notify('The vault is sealed.');
    const cache = this.state.player.boat === null && hit?.id === D.ids.wayCoffer &&
      this.world.wayCaches.find(c => c.chest.join(',') === key(hit.x, hit.y, hit.z));
    const surveys = realms.surveys[this.state.realm];
    const finalVault = surveys && cache && cache.id === surveys.at(-1).record;
    if (!cache || (settings && !finalVault)) return this.notify('Face the final survey coffer on foot to take a reading.');
    if (this.lockedGateAt(hit.x, hit.z)) return this.notify('This coffer lies behind the sealed precinct.');
    // A seasonal compartment remains accessible even in an already looted coffer.
    const find = !settings && D.events.findAt(this.state, cache.id);
    if (find) {
      if (!this.give({ [find.item]: 1 })) return false;
      this.notify('Found ' + D.items[find.item].name + ' · J → Festival.' +
        (this.state.quest.finds.includes(cache.id) ? '' : ' Press E again for the usual treasure.'));
      return true;
    }
    const { finds } = this.state.quest;
    if (finds.includes(cache.id))
      return this.notify(realms.fieldworks[cache.id] ? 'Open Expedition while facing this coffer to see the crew’s restoration.' : 'Your journal already records this cache.');
    const missing = cache.requires?.find(id => !finds.includes(id));
    if (missing) return this.notify('First record ' + this.world.wayCaches.find(c => c.id === missing).name + ' in your survey.');
    if (cache.tool && !this.state.inventory[cache.tool]) return this.notify('Bring the ' + D.items[cache.tool].name + ' to read this survey.');
    if (finalVault) {
      if (!settings) return this.notify('Keep facing the coffer and open Expedition to combine your three readings.');
      if (!surveys.slice(0, 3).every((site, i) => this.world.surveyReading(site) === settings[i]))
        return this.notify('The readings disagree. Check the order of the three entries in Expedition.');
    }
    if (!this.give(cache.loot)) return false;
    finds.push(cache.id);
    this.notify(cache.name + ' · recovered ' + Object.entries(cache.loot)
      .map(([id, n]) => n + ' × ' + D.items[id].name).join(', '));
    return true;
  }
  accessibleChest() {
    if (!this.openChest || this.state.status !== 'alive') return null;
    const hit = this.target();
    return chestCapacity(hit?.id) &&
      key(hit.x, hit.y, hit.z) === this.openChest &&
      this.canBuild(hit.x, hit.z)
      ? this.openChest
      : null;
  }
  transfer(k, id, n, deposit) {
    if (boundRelics.has(id)) return this.notify('Personal crossing relics stay with their finder.');
    if (!k || this.accessibleChest() !== k || id === 'baseMarker')
      return this.notify('Use an accessible storage chest. Your pennant stays with you.');
    return super.transfer(k, id, n, deposit);
  }
  arriveHome() {
    if (this.state.realm !== 'home') this.sea.enterRealm(this, 'home');
    const p = this.state.player,
      origin = this.state.base ? decodeKey(this.state.base) : null;
    const home = origin ? { x: origin[0] + 0.5, y: origin[1] + 1, z: origin[2] + 0.5 } : this.world.spawn();
    // A roof or new stairs can change a berth. Prefer a clear solid landing by the flag.
    for (const [dx, dz] of [
      [0, 0],
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2]
    ]) {
      const x = home.x + dx,
        z = home.z + dz;
      for (const y of [home.y, home.y - 1, home.y + 1, home.y + 2, this.world.top(x, z)]) {
        if (this.world.solid(x, y - 0.06, z) && !this.collides(x, y + 0.01, z)) {
          Object.assign(p, { x, y: y + 0.01, z, boat: null });
          this.resetMotion();
          return;
        }
      }
    }
    Object.assign(p, { x: home.x, y: this.world.top(home.x, home.z) + 0.02, z: home.z, boat: null });
    this.resetMotion();
  }
  resetMotion() {
    this.velocity = 0;
    this.mineProgress = 0;
    this.fishing = 0;
    this.resonance = null;
    this.melody = null;
    this.pollenUntil = 0;
    this.openChest = null;
    this.travelEntrance = null;
    this.lastPortal = this.standingPortal();
  }
  returnCamp() {
    if (this.state.status !== 'alive') return this.notify('Wait until you are back on shore.');
    this.arriveHome();
    this.notify(this.state.base ? 'Returned to your harbor pennant.' : 'Returned to the landing beach.');
    return true;
  }
  respawn() {
    const lostExpedition = this.state.realm !== 'home';
    Object.assign(this.state, { status: 'alive', disaster: 0, buff: 0, reviveUntil: 0 });
    Object.assign(this.state.player, { health: this.campStats().maxHealth, food: 100, warmth: 100, boat: null });
    this.arriveHome();
    this.notify(
      lostExpedition
        ? 'Expedition lost. You woke beside your archipelago pennant with your pack.'
        : this.state.base
          ? 'You woke at your base with your pack.'
          : 'You woke at the landing beach with your pack.'
    );
  }
}
module.exports = { Voyager };
