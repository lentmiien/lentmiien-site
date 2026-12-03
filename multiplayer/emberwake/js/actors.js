/* Small bounded encounter system. Runtime positions reset home on load; health and respawn timers persist. */
(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./data.js') : root.EWData);
  if (typeof module === 'object') module.exports = api; else root.EWActors = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D) {
  'use strict';
  const mite = { name: 'Pebble mite', form: 'mite', speed: 1.3, colors: ['#bd9862', '#efd08a'], loot: { fossil: 1, amber: 1 } };
  class Encounters {
    constructor(game) { this.game = game; this.actors = []; this.nextSwing = 0; }
    homeGround(x, z, island, home) {
      const world = this.game.world, reach = world.realm === 'reach';
      if (Math.hypot((x - island.x) / island.rx, (z - island.z) / island.rz) > .72 || Math.hypot(x - home.x, z - home.z) > (reach ? 32 : 13)) return null;
      if (reach) {
        // A canopy or overhead gallery is no reason to put a ground animal
        // on its roof. Test local walkable ground beneath the trees.
        const natural = world.surfaceHeight(x, z) + 1;
        for (const dy of [0, 1, -1, 2, -2, 3, -3]) {
          const y = natural + dy;
          if (y > D.C.sea + 1 && world.solid(x, y - .1, z) && !world.solid(x,y,z) && !world.solid(x,y+1,z)) return y;
        }
        return null;
      }
      const y = world.top(x, z);
      if (y <= D.C.sea + 1 || y > D.C.height - 2 || !world.solid(x, y - .1, z) || world.solid(x, y + .5, z)) return null;
      return y;
    }
    step(dt, visitors = [this.game]) {
      const g = this.game, s = g.state, p = s.player;
      const island = g.world.habitatAt(p.x, p.z), reach = g.world.realm === 'reach';
      if (!island) { this.actors = []; return; }
      if (this.actors[0]?.island !== island.id) {
        this.actors = [];
        for (let n = 0; n < 6; n++) {
          const spacing = reach ? 19 : 13, depth = reach ? 19 : 10;
          const home = { x: island.x + (n % 3 - 1) * spacing + .5, z: island.z - depth + Math.floor(n / 3) * depth * 2 + .5 };
          this.actors.push({ id: `${island.id}:${n}`, island: island.id, species: island.species || mite, home, x: home.x, z: home.z, y: 0, alive: false, nextBump: 0 });
        }
      }
      for (const a of this.actors) {
        const maxHealth = a.species.health || 3;
        const record = s.expedition.creatures[a.id] ||= { health: maxHealth, respawn: 0 };
        if (!record.health && s.time >= record.respawn) { record.health = maxHealth; record.respawn = 0; a.x = a.home.x; a.z = a.home.z; }
        const floor = this.homeGround(a.x, a.z, island, a.home);
        a.alive = record.health > 0 && floor !== null;
        if (!a.alive) continue;
        a.y = floor;
        let targetGame = null, distance = reach ? 23 : 9;
        for (const visitor of visitors) {
          const sailor = visitor.state.player;
          if (visitor.state.status !== 'alive' || sailor.health <= 0 || sailor.boat !== null || Math.abs(sailor.y - a.y) > (reach ? 4 : 2)) continue;
          const d = Math.hypot(a.x - sailor.x, a.z - sailor.z);
          if (d < distance) { targetGame = visitor; distance = d; }
        }
        const chase = !!targetGame, dest = chase ? targetGame.state.player : a.home;
        const len = Math.hypot(dest.x - a.x, dest.z - a.z);
        if (len > (chase ? 1.15 : .2)) {
          const nx = a.x + (dest.x - a.x) / len * dt * a.species.speed, nz = a.z + (dest.z - a.z) / len * dt * a.species.speed;
          const ny = this.homeGround(nx, nz, island, a.home);
          if (ny !== null && Math.abs(ny - a.y) <= 1.05) { a.x = nx; a.z = nz; a.y = ny; }
        }
        if (reach && (!chase || distance > 2.3)) a.winding = false;
        if (chase && distance < 1.3 && s.time >= a.nextBump) {
          if (reach && !a.winding) {
            a.winding = true;
            a.nextBump = s.time + .72;
            targetGame.notify(`${a.species.name} draws back. Step out of reach!`);
            continue;
          }
          // Even a Reach predator cannot hit through a wall or floor.
          const eye = targetGame.eye(), target = { x: a.x, y: a.y + .5, z: a.z };
          const d = Math.hypot(target.x - eye.x, target.y - eye.y, target.z - eye.z);
          const wall = g.world.ray(eye, { x: (target.x - eye.x) / d, y: (target.y - eye.y) / d, z: (target.z - eye.z) / d }, d);
          if (!wall) {
            const damage = a.species.damage || 2;
            dest.health = Math.max(reach ? 0 : 25, dest.health - damage);
            targetGame.notify(reach ? `${a.species.name} struck you (−${damage}). Step back or strike with a staff.` : `${a.species.name} nudged you (−2). Hold left click to shoo it.`);
          }
          a.winding = false;
          a.nextBump = s.time + (reach ? 1.45 : 2);
        }
      }
    }
    target() {
      const g = this.game, o = g.eye(), d = g.direction();
      let best = null, distance = Math.min(3.2, g.target()?.distance ?? 3.2);
      for (const a of this.actors) {
        if (!a.alive) continue;
        let near = 0, far = distance;
        for (const [axis, lo, hi] of [['x', a.x - .55, a.x + .55], ['y', a.y, a.y + 1], ['z', a.z - .55, a.z + .55]]) {
          if (Math.abs(d[axis]) < 1e-8) { if (o[axis] < lo || o[axis] > hi) far = -1; }
          else { const t1 = (lo - o[axis]) / d[axis], t2 = (hi - o[axis]) / d[axis]; near = Math.max(near, Math.min(t1, t2)); far = Math.min(far, Math.max(t1, t2)); }
        }
        if (near <= far && near < distance) { best = a; distance = near; }
      }
      return best;
    }
    hit() {
      const g = this.game, s = g.state, a = this.target();
      if (!a || s.status !== 'alive' || g.paused) return false;
      if (s.time < this.nextSwing) return true;
      this.nextSwing = s.time + .55;
      const record = s.expedition.creatures[a.id], held = g.selected();
      const damage = s.inventory[held] ? D.items[held].weapon || 1 : 1;
      if (!record || record.health <= 0) return true;
      if (record.health <= damage) {
        if (!g.give(a.species.loot)) return true;
        record.health = 0; record.respawn = s.time + 300; a.alive = false;
        if (a.island === 'amber') s.expedition.defeated++;
        g.notify(`${a.species.name} shooed! Found ${Object.entries(a.species.loot).map(([id, n]) => n + ' × ' + D.items[id].name).join(', ')}.`);
      } else {
        record.health -= damage;
        g.notify(`${a.species.name} · ${record.health}/${a.species.health || 3} health`);
      }
      return true;
    }
  }
  return { Encounters, mite };
});
