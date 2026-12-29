'use strict';
const D = require('../../multiplayer/emberwake/js/data');
const { realms } = require('../../multiplayer/emberwake/js/world');

const vacancyMs = 30 * 60 * 1000;

function atDesk(g, hit) {
  return g.world.realm === 'arena' && g.state.quest.circuit.entry && g.state.player.boat === null &&
    (!!realms.heraldAt(g, hit) || (hit?.id === D.ids.victoryDesk && Math.abs(hit.x) <= 2 && hit.y === 21 && hit.z === 36));
}

// One shared bout. Only this actor can award its current set of receipts.
// Keep credit in personal data so a disconnect or a knockout doesn't erase it.
class Circuit {
  constructor(sea) {
    this.sea = sea;
    this.arena = sea.realms.arena;
    this.state = this.arena.shared.expedition;
    this.arena.world.bout = realms.opponent(this.state.bout?.id);
  }
  eachSailor(fn) {
    for (const crew of this.sea.crew.values()) {
      const sailor = this.sea.online.get(crew.user);
      fn((sailor?.state || crew.data).quest.circuit, sailor);
    }
  }
  status() {
    const { bout } = this.state;
    if (!bout) return { id: null };
    return { id: bout.id, wait: Math.max(0, bout.touched + vacancyMs + 1 - this.sea.now()),
      health: this.state.creatures[this.arena.world.bout.id + ':0'].health };
  }
  clearFloor() {
    const { world } = this.arena;
    if (world.bout) this.sea.habitats.delete(world.bout.id);
    for (const g of this.sea.online.values()) {
      if (g.world === world) g.encounters.actors = [];
    }
    world.bout = null;
    this.state.bout = null;
    this.state.creatures = {};
  }
  summon(g, id, replace) {
    const site = realms.opponent(id);
    if (!site || !atDesk(g, g.target())) return g.notify('Face the challenger’s register at the front desk.');
    const current = this.status();
    if (current.id !== replace || current.wait || current.id === id)
      return g.notify('The floor is occupied or has changed. Check the register again.');
    this.clearFloor();
    this.eachSailor(c => { c.arenaHit = false; });
    this.arena.world.bout = site;
    this.state.bout = { id, touched: this.sea.now() };
    this.state.creatures[site.id + ':0'] = { health: site.species.health };
    for (const sailor of this.sea.online.values()) {
      if (sailor.world === this.arena.world) sailor.notify(site.species.name + ' awaits on the central sand.');
    }
    return true;
  }
  touch() {
    if (this.state.bout) this.state.bout.touched = this.sea.now();
  }
  resetHunt(id) {
    this.eachSailor(c => { c.hunts = c.hunts.filter(area => area !== id); });
  }
  damage(g, actor, killed) {
    const arena = actor.species.arena;
    if (arena && actor.species.breachRealm) {
      if (killed) {
        this.clearFloor();
        g.notify('Practice complete. The register is open again.');
      }
      return;
    }
    const id = arena ? this.state.bout.id : actor.species.area;
    const progress = g.state.quest.circuit;
    if (arena) progress.arenaHit = true;
    else if (!progress.hunts.includes(id)) progress.hunts.push(id);
    if (!killed) return;
    if (arena) this.clearFloor();
    this.eachSailor((c, sailor) => {
      if (arena ? !c.arenaHit : !c.hunts.includes(id)) return;
      if (arena) c.arenaHit = false;
      else c.hunts = c.hunts.filter(area => area !== id);
      const receipts = arena ? c.wins : c.clears;
      if (!receipts.includes(id)) receipts.push(id);
      const gate = realms.gates.hub.find(site => site.id === id);
      sailor?.notify(arena ? 'Victory! Take the north arch to the Orrery. Portal ' + gate.route + ' is open.' :
        realms.names[id] + ' cleared! ' + c.clears.length + '/10 lights on the Devourer.');
    });
  }
}
module.exports = { Circuit, atDesk };
