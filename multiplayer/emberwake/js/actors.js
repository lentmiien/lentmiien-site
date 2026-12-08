/* Small bounded encounter system. Runtime positions reset home on load; health and respawn timers persist. */
(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./data.js') : root.EWData);
  if (typeof module === 'object') module.exports = api; else root.EWActors = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D) {
  'use strict';
  const mite = { name: 'Pebble mite', form: 'mite', speed: 1.3, colors: ['#bd9862', '#efd08a'], loot: { fossil: 1, amber: 1 } };
  const sunfallRadius = 2.8, faultWidth = 1.7;
  // A cast fixes its footprint at the warning. The dark fault continues
  // four blocks beyond the marked sailor; either attack reaches every height.
  function insideCast(a, p) {
    if (!a.mark) return false;
    const [x, , z] = a.mark;
    if (a.species.form !== 'bell') return Math.hypot(p.x - x, p.z - z) <= sunfallRadius;
    const dx = x - a.x, dz = z - a.z, length = Math.hypot(dx, dz);
    if (length < .01) return Math.hypot(p.x - x, p.z - z) <= faultWidth;
    const along = ((p.x - a.x) * dx + (p.z - a.z) * dz) / length;
    const across = ((p.x - a.x) * dz - (p.z - a.z) * dx) / length;
    return along >= -1 && along <= length + 4 && Math.abs(across) <= faultWidth;
  }
  class Encounters {
    constructor(game) { this.game = game; this.actors = []; this.nextSwing = 0; }
    homeGround(x, z, island, home) {
      const world = this.game.world, reach = world.realm !== 'home';
      if ((world.realm === 'light' || world.realm === 'dark') && world.isSacred(x, z)) return null;
      if (Math.hypot((x - island.x) / island.rx, (z - island.z) / island.rz) > .72 || Math.hypot(x - home.x, z - home.z) > (reach ? 32 : 13)) return null;
      if (reach) {
        // A canopy or overhead gallery is no reason to put a ground animal
        // on its roof. Test local walkable ground beneath the trees.
        const natural = world.surfaceHeight(x, z) + 1;
        for (const dy of [0, 1, -1, 2, -2, 3, -3]) {
          const y = natural + dy;
          if (y > D.C.sea + 1 && world.solid(x, y - .1, z) && !world.solid(x,y,z) && !world.solid(x,y+1,z)) return y;
        }
        // A guardian can hover over an excavated court or a player-built
        // obstacle. Losing the original floor cannot despawn a living boss.
        return island.species.guardian ? world.top(x, z) : null;
      }
      const y = world.top(x, z);
      if (y <= D.C.sea + 1 || y > D.C.height - 2 || !world.solid(x, y - .1, z) || world.solid(x, y + .5, z)) return null;
      return y;
    }
    step(dt, visitors = [this.game]) {
      const g = this.game, s = g.state, p = s.player;
      const island = g.world.habitatAt(p.x, p.z), reach = g.world.realm !== 'home';
      if (!island) { this.actors = []; return; }
      if (this.actors[0]?.island !== island.id) {
        this.actors = [];
        const guardian = island.species?.guardian;
        for (let n = 0; n < (guardian ? 1 : 6); n++) {
          const spacing = reach ? 19 : 13, depth = reach ? 19 : 10;
          const home = guardian ? { x: island.x + .5, z: island.z + .5 } :
            { x: island.x + (n % 3 - 1) * spacing + .5, z: island.z - depth + Math.floor(n / 3) * depth * 2 + .5 };
          this.actors.push({ id: `${island.id}:${n}`, island: island.id, species: island.species || mite, home, x: home.x, z: home.z, y: 0, alive: false, nextBump: 0 });
        }
      }
      for (const a of this.actors) {
        const maxHealth = a.species.health || 3;
        const record = s.expedition.creatures[a.id] ||= { health: maxHealth, respawn: 0 };
        if (!record.health && s.time >= record.respawn) {
          record.health = maxHealth; record.respawn = 0;
          Object.assign(a, { x: a.home.x, z: a.home.z, mark: null, winding: false, exposedUntil: 0 });
        }
        const floor = this.homeGround(a.x, a.z, island, a.home);
        a.alive = record.health > 0 && floor !== null;
        if (!a.alive) continue;
        a.y = floor;
        const guardian = !!a.species.guardian;
        let targetGame = null, distance = guardian ? 48 : reach ? 23 : 9;
        for (const visitor of visitors) {
          const sailor = visitor.state.player;
          if (visitor.state.status !== 'alive' || sailor.health <= 0 || visitor.isSanctuary(sailor.x, sailor.z)) continue;
          if (!guardian && (sailor.boat !== null || Math.abs(sailor.y - a.y) > (reach ? 4 : 2))) continue;
          const d = Math.hypot(a.x - sailor.x, a.z - sailor.z);
          if (d < distance) { targetGame = visitor; distance = d; }
        }
        const chase = !!targetGame, dest = chase ? targetGame.state.player : a.home;
        if (guardian && this.guardianCast(a, targetGame, visitors)) continue;
        const len = Math.hypot(dest.x - a.x, dest.z - a.z);
        if (len > (chase ? 1.15 : .2)) {
          const nx = a.x + (dest.x - a.x) / len * dt * a.species.speed, nz = a.z + (dest.z - a.z) / len * dt * a.species.speed;
          const ny = this.homeGround(nx, nz, island, a.home);
          if (ny !== null && Math.abs(ny - a.y) <= 1.05) { a.x = nx; a.z = nz; a.y = ny; }
        }
        if (reach && (!chase || distance > 2.3)) a.winding = false;
        if (chase && distance < 1.3 && Math.abs(dest.y - a.y) < 4 && s.time >= a.nextBump) {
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
            const damage = targetGame.creatureDamage(a.species.damage || 2);
            targetGame.notify(reach ? `${a.species.name} struck you (−${damage}). Step back or strike with a staff.` : `${a.species.name} nudged you (−2). Hold left click to shoo it.`);
          }
          a.winding = false;
          a.nextBump = s.time + (reach ? 1.45 : 2);
        }
      }
    }
    guardianCast(a, target, visitors) {
      const now = this.game.state.time, bell = a.species.form === 'bell';
      if (!target) {
        a.mark = null;
        return false;
      }
      if (a.mark) {
        if (now >= a.impactAt) {
          for (const visitor of visitors) {
            const p = visitor.state.player;
            if (visitor.state.status !== 'alive' || p.health <= 0 || visitor.isSanctuary(p.x, p.z) || !insideCast(a, p)) continue;
            const damage = visitor.creatureDamage(a.species.damage);
            visitor.notify(`${bell ? 'The rupture' : 'Sunfall'} struck you (−${damage}). The guardian is exposed!`);
          }
          a.mark = null;
          a.exposedUntil = now + (bell ? 2.1 : 1.7);
          a.nextCast = a.exposedUntil + 1.3;
        }
        return true;
      }
      if (now < (a.exposedUntil || 0)) return true;
      if (now < (a.nextCast || 0)) return false;
      const p = target.state.player;
      a.mark = [p.x, p.y, p.z];
      a.winding = false;
      a.impactAt = now + (bell ? 1.25 : 1.05);
      target.notify(bell ? 'The Hollow Bell sounds. Sidestep the violet fault!' : 'A sunfall circles your feet. Run beyond the ring!');
      return true;
    }
    target() {
      const g = this.game, o = g.eye(), d = g.direction();
      if (!this.actors.length) return null;
      const held = g.selected(), range = (g.state.inventory[held] && D.items[held]?.range) || 3.2;
      let best = null, distance = Math.min(range, g.world.ray(o, d, range)?.distance ?? range);
      for (const a of this.actors) {
        if (!a.alive) continue;
        let near = 0, far = distance;
        const scale = a.species.guardian ? 2.5 : 1;
        for (const [axis, lo, hi] of [['x', a.x - .55 * scale, a.x + .55 * scale], ['y', a.y, a.y + scale], ['z', a.z - .55 * scale, a.z + .55 * scale]]) {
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
      const record = s.expedition.creatures[a.id], held = g.selected();
      const weapon = s.inventory[held] && D.items[held];
      this.nextSwing = s.time + (weapon?.swing || .55);
      const damage = (weapon?.weapon || 1) * (s.time < a.exposedUntil ? 2 : 1);
      if (!record || record.health <= 0) return true;
      if (record.health <= damage) {
        const gathered = g.give(a.species.loot);
        if (!gathered && !a.species.guardian) return true;
        record.health = 0; record.respawn = s.time + 300; a.alive = false;
        if (a.species.guardian) {
          s.expedition.guardianDefeated = true;
          g.notify(`${a.species.name} defeated. The portal sanctuary is open to the crew.` +
            (gathered ? '' : ' Your pack was full.'));
          return true;
        }
        if (a.island === 'amber') s.expedition.defeated++;
        g.notify(`${a.species.name} shooed! Found ${Object.entries(a.species.loot).map(([id, n]) => n + ' × ' + D.items[id].name).join(', ')}.`);
      } else {
        record.health -= damage;
        g.notify(`${a.species.name} · ${record.health}/${a.species.health || 3} health`);
      }
      return true;
    }
  }
  return { Encounters, mite, insideCast, sunfallRadius, faultWidth };
});
