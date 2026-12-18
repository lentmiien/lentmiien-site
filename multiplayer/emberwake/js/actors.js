/* Small bounded encounter system. Runtime positions reset home on load; health and respawn timers persist. */
(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./data.js') : root.EWData);
  if (typeof module === 'object') module.exports = api; else root.EWActors = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D) {
  'use strict';
  const mite = { name: 'Pebble mite', form: 'mite', speed: 1.3, colors: ['#bd9862', '#efd08a'], loot: { fossil: 1, amber: 1 } };
  const sunfallRadius = 4.15, faultWidth = 2.7, guardRadius = 3.55;
  // Ground warnings and authoritative hits use the same horizontal footprints.
  // The point of impact stays fixed during the final dodge window.
  function castShapes(cast) {
    const [ox, oy, oz] = cast.origin, [x, y, z] = cast.aim;
    const angle = Math.atan2(x - ox, z - oz);
    const sx = Math.sin(angle), cz = Math.cos(angle);
    const shapes = [{ kind: 'disc', x: ox, y: oy, z: oz, radius: guardRadius }];
    if (cast.form === 'ram') {
      // The ram leaves two hot rails and strikes the strip between them.
      for (const side of [-1, 1])
        shapes.push({ kind: 'fault', x: x + 6 * side * cz, y, z: z - 6 * side * sx, angle, length: 26, width: 4 });
      if (cast.double) shapes.push({ kind: 'fault', x, y, z, angle: angle + Math.PI / 2, length: 24, width: 4 });
      else shapes.push({ kind: 'disc', x, y, z, radius: 7, clearance: .9 });
    } else if (cast.form === 'owl') {
      // The outer two stars leave a channel along the owl’s sight line.
      for (const side of [-1, 1])
        shapes.push({ kind: 'disc', x: x + 7 * side * cz, y, z: z - 7 * side * sx, radius: 5 });
      shapes.push({ kind: 'disc', x, y, z, radius: cast.double ? 12 : 4, inner: cast.double ? 2 : 0 });
    } else if (cast.form === 'phoenix') {
      if (cast.double) {
        // The second fan reaches all heights. Strafing across its ribs is safe.
        for (const tilt of [-.48, 0, .48])
          shapes.push({ kind: 'fault', x, y, z, angle: angle + tilt, length: 21, width: 4.2 });
      } else {
        // A normal jump clears the low wave for about a quarter of a second.
        shapes.push({ kind: 'disc', x, y, z, radius: 9, clearance: .8 });
      }
    } else if (cast.form === 'nautilus') {
      // A second inhalation shifts the eye four metres toward the shell.
      const shift = cast.double ? 4 : 0;
      const bands = cast.double ? [[2.4, 5.8], [9, 12], [15, 18]] : [[0, 2.6], [5.8, 8.9], [12.1, 15.2]];
      for (const [inner, radius] of bands)
        shapes.push({ kind: 'disc', x: x - shift * sx, y, z: z - shift * cz, inner, radius });
    } else if (cast.form === 'scarab') {
      // The scarab folds its fan sideways on alternate casts.
      const sideX = cast.double ? cz : sx, sideZ = cast.double ? -sx : cz;
      for (const offset of [-4.8, 0, 4.8])
        shapes.push({ kind: 'disc', x: x + offset * sideX, y, z: z + offset * sideZ, radius: 4.35 });
    } else if (cast.form === 'manta') {
      // A lightning warp runs toward the sailor; two cross-threads cut off a retreat.
      shapes.push({ kind: 'fault', x, y, z, angle, length: 25, width: 5.2 });
      const tilt = cast.double ? Math.PI / 4 : Math.PI / 2;
      for (const offset of [-5.8, 5.8])
        shapes.push({ kind: 'fault', x: x + sx * offset, y, z: z + cz * offset,
          angle: angle + tilt, length: 20, width: 3.2 });
    } else if (cast.bell) {
      const length = Math.hypot(x - ox, z - oz) + 9;
      shapes.push({ kind: 'fault', angle, x: ox + sx * (length / 2 - 1), y, z: oz + cz * (length / 2 - 1), length, width: faultWidth * 2 });
      if (cast.double) shapes.push({ kind: 'fault', angle: angle + Math.PI / 2, x, y, z, length: 24, width: faultWidth * 2 });
    } else {
      shapes.push({ kind: 'disc', x, y, z, radius: sunfallRadius });
      if (cast.double) {
        for (const side of [-7, 7]) shapes.push({ kind: 'disc', x: x + side * cz, y, z: z - side * sx, radius: sunfallRadius });
      }
    }
    return shapes;
  }
  function insideCast(actor, p) {
    if (!actor.mark || !actor.cast) return false;
    return castShapes(actor.cast).some(shape => {
      const dx = p.x - shape.x, dz = p.z - shape.z;
      if (shape.kind === 'disc') {
        if (shape.clearance && p.y >= shape.y + shape.clearance) return false;
        const r = Math.hypot(dx, dz);
        return r >= (shape.inner || 0) && r <= shape.radius;
      }
      const sin = Math.sin(shape.angle), cos = Math.cos(shape.angle);
      return Math.abs(dx * sin + dz * cos) <= shape.length / 2 &&
        Math.abs(dx * cos - dz * sin) <= shape.width / 2;
    });
  }
  function castWarning(cast) {
    if (cast.form === 'ram') return cast.double ? 'Crossbar! Run along the gap between the rails.' : 'Hammerfall! Jump between the rails.';
    if (cast.form === 'owl') return cast.double ? 'Midnight! Stay in the central eye.' : 'Falling stars! Run toward or away from the owl.';
    if (cast.form === 'phoenix') return cast.double ? 'Rising tail! Dodge sideways across the feathers.' : 'Brushfire! Jump as the ring closes.';
    if (cast.form === 'nautilus') return cast.double ? 'Conch! Step toward the shell into the clear eye.' : 'Undertow! Slip between the bright rings.';
    if (cast.form === 'scarab') return cast.double ? 'Salt fan! Move through its narrow edge.' : 'Fossil wake! Step across the line of shells.';
    if (cast.form === 'manta') return cast.double ? 'Slant weave! Find a gap between the lightning threads.' : 'Thunder warp! Slip sideways between the cross-threads.';
    if (cast.bell) return cast.double ? 'Crossing faults! Cut diagonally between the lanes.' : 'Resonant fault! Break to the side.';
    return cast.double ? 'Three suns! Cross the row of crowns.' : 'Sunfall! Break away from the crown.';
  }
  const guardianWindowMs = 24 * 60 * 60 * 1000;

  function recoveryWindow(species) {
    return species?.roamer ? 7 * guardianWindowMs : species?.guardian ? guardianWindowMs : 0;
  }
  function recoverCreature(record, maxHealth, now) {
    if (record?.recoveryAt && now >= record.recoveryAt) {
      record.health = maxHealth;
      record.recoveryAt = 0;
    }
  }

  function visibleTo(a, game) {
    const eye = game.eye(), x = a.x - eye.x, y = a.y + (a.species.scale || 1) / 2 - eye.y, z = a.z - eye.z;
    const d = Math.hypot(x, y, z);
    return d === 0 || !game.world.ray(eye, { x: x / d, y: y / d, z: z / d }, d);
  }

  // A skimming flight above the surface follows a figure eight on the shared
  // clock, even when the last sailor leaves this realm and its actors unload.
  function roam(a, game, visitors, dt) {
    const { world, state: { time } } = game;
    const phase = time * .075 + (world.realm === 'frost' ? Math.PI / 2 : 0);
    const routeX = 130 * Math.sin(phase), routeZ = 12 + 95 * Math.sin(2 * phase);
    const distance = p => Math.hypot(p.x - a.x, p.z - a.z);
    function skim() {
      // Do not bring distant chunks into the server's cache just for a fox.
      const near = visitors.some(v => distance(v.state.player) < 70);
      a.y = near ? world.top(a.x, a.z) : world.surfaceHeight(Math.floor(a.x), Math.floor(a.z)) + 1;
    }
    if (!a.alive) {
      Object.assign(a, { x: routeX, z: routeZ, alive: true, winding: false, lunge: null, attacks: 0, restUntil: 0, fleeUntil: 0 });
      skim();
    }
    if (time < a.restUntil) return;
    const eligible = v => {
      const p = v.state.player;
      return v.state.status === 'alive' && p.health > 0 && p.boat === null &&
        !v.isSanctuary(p.x, p.z) && !world.arenaAt(p.x, p.z) && Math.abs(p.y - a.y) <= 4;
    };
    const flee = () => {
      a.attacks = 0;
      a.fleeUntil = Math.max(time, a.restUntil) + 12;
    };
    if (!a.lunge) {
      let target, nearest = 16;
      if (time >= a.fleeUntil) for (const v of visitors) {
        const p = v.state.player, range = distance(p);
        // Keep even a sequence of dodged lunges clear of both precincts.
        if (range < nearest && p.z > -89 && p.z < 134 && eligible(v) && visibleTo(a, v)) {
          target = v;
          nearest = range;
        }
      }
      if (!target) {
        if (a.attacks) flee();
        const d = Math.hypot(routeX - a.x, routeZ - a.z);
        const step = Math.min(1, dt * a.species.speed / (d || 1));
        a.x += (routeX - a.x) * step;
        a.z += (routeZ - a.z) * step;
        skim();
        return;
      }
      const p = target.state.player;
      a.lunge = { start: time - dt, target, x: p.x, z: p.z, angle: Math.atan2(a.x - p.x, a.z - p.z), range: nearest };
      a.winding = true;
      target.notify(`Comet fox · lunge ${a.attacks + 1}/3. Sidestep now!`);
    }
    // Circle a locked point and dive, counting misses toward the same three
    // attempts for the whole party. Recheck the victim and cover on impact.
    const lunge = a.lunge, t = Math.min(1, (time - lunge.start) / 1.55);
    const angle = lunge.angle + (a.attacks % 2 ? -1 : 1) * t * 1.5;
    const r = lunge.range * (1 - t * t) + 1.3 * t * t + 3 * Math.sin(Math.PI * t);
    a.x = lunge.x + r * Math.sin(angle);
    a.z = lunge.z + r * Math.cos(angle);
    skim();
    if (t < 1) return;
    const v = lunge.target;
    if (visitors.includes(v) && eligible(v) && distance(v.state.player) <= 2.7 && visibleTo(a, v)) {
      const damage = v.creatureDamage(a.species.damage);
      v.notify(`Comet fox struck you (−${damage}).`);
    }
    a.lunge = null;
    a.winding = false;
    // Leave a counterattack window even after a miss or the final lunge.
    a.restUntil = time + 1.5;
    if (++a.attacks === 3) flee();
  }

  class Encounters {
    constructor(game) { this.game = game; this.actors = []; this.nextSwing = 0; }
    homeGround(x, z, island, home) {
      const world = this.game.world, reach = world.realm !== 'home';
      if (reach && world.realm !== 'reach' && world.isSacred(x, z)) return null;
      if (island.species?.guardian && world.arenaAt(island.x, island.z) && !world.arenaAt(x, z)) return null;
      if (island.posts) {
        if (Math.hypot(x - home.x, z - home.z) > 22) return null;
        for (const dy of [0, 1, -1, 2, -2, 3, -3]) {
          const y = home.y + dy;
          if (world.solid(x, y - .1, z) && !world.solid(x, y, z) && !world.solid(x, y + 1, z)) return y;
        }
        return null;
      }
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
    step(dt, visitors = [this.game], habitat) {
      const g = this.game, s = g.state, p = s.player;
      const island = habitat || g.world.habitatAt(p.x, p.z), reach = g.world.realm !== 'home';
      if (!island) { this.actors = []; return; }
      if (this.actors[0]?.island !== island.id) {
        this.actors = [];
        const guardian = island.species?.guardian;
        for (let n = 0; n < (island.count || (guardian ? 1 : 6)); n++) {
          const spacing = island.layer ? 7 : reach ? 19 : 13, depth = island.layer ? 8 : reach ? 19 : 10;
          const home = guardian || island.species?.roamer ? { x: island.x + .5, z: island.z + .5 } :
            { x: island.x + (n % 3 - 1) * spacing + .5, z: island.z - depth + Math.floor(n / 3) * depth * 2 + .5 };
          if (island.posts) {
            const [x, y, z] = island.posts[n];
            Object.assign(home, { x: x + .5, y, z: z + .5 });
          }
          this.actors.push({ id: `${island.id}:${n}`, island: island.id, species: island.species || mite, home, x: home.x, z: home.z, y: 0, alive: false, nextBump: 0 });
        }
      }
      for (const a of this.actors) {
        const maxHealth = a.species.health || 3;
        const guardian = !!a.species.guardian;
        const windowMs = recoveryWindow(a.species);
        const record = s.expedition.creatures[a.id] ||= windowMs
          ? { health: maxHealth, recoveryAt: 0 }
          : { health: maxHealth, respawn: 0 };
        if (windowMs && !g.sharedEncounters) recoverCreature(record, maxHealth, Date.now());
        if (a.species.roamer) {
          if (record.health) roam(a, g, visitors, dt);
          else a.alive = false;
          continue;
        }
        if (!guardian && !record.health && s.time >= record.respawn) {
          record.health = maxHealth;
          record.respawn = 0;
          a.alive = false;
        }
        if (!a.alive && record.health) {
          Object.assign(a, { x: a.home.x, z: a.home.z, winding: false, nextBump: 0 });
          if (guardian) Object.assign(a, { mark: null, cast: null, sample: null, castTarget: null,
            nextDouble: false, nextCast: 0, exposedUntil: 0 });
        }
        const floor = this.homeGround(a.x, a.z, island, a.home);
        a.alive = record.health > 0 && floor !== null;
        if (!a.alive) continue;
        a.y = floor;
        let targetGame = null, distance = guardian ? 48 : reach ? 23 : 9;
        for (const visitor of visitors) {
          const sailor = visitor.state.player;
          if (visitor.state.status !== 'alive' || sailor.health <= 0 || visitor.isSanctuary(sailor.x, sailor.z)) continue;
          if (guardian && !visitor.canFightGuardian(a)) continue;
          if (!guardian && (sailor.boat !== null || Math.abs(sailor.y - a.y) > (reach ? 4 : 2))) continue;
          const d = Math.hypot(a.x - sailor.x, a.z - sailor.z);
          // A second sailor crossing the guardian's line cannot steal an
          // ongoing wind-up. It follows the initial target until aim locks.
          if (a.mark && a.castTarget === visitor && d < 48) { targetGame = visitor; distance = d; break; }
          if (d < distance) { targetGame = visitor; distance = d; }
        }
        const chase = !!targetGame;
        let dest = chase ? targetGame.state.player : a.home;
        if (!chase && island.layer === 'approach') {
          const phase = s.time / 10 + a.home.x;
          dest = { x: a.home.x + 9 * Math.cos(phase), z: a.home.z + 7 * Math.sin(phase) };
        }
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
          if (visibleTo(a, targetGame)) {
            const damage = targetGame.creatureDamage(a.species.damage || 2);
            targetGame.notify(reach ? `${a.species.name} struck you (−${damage}). Step back or strike with a staff.` : `${a.species.name} nudged you (−2). Hold left click to shoo it.`);
          }
          a.winding = false;
          a.nextBump = s.time + (reach ? 1.45 : 2);
        }
      }
    }
    guardianCast(a, target, visitors) {
      const now = this.game.state.time, form = a.species.form;
      const bell = form === 'bell' || form === 'manta' || form === 'nautilus' || form === 'owl';
      if (a.cast?.landed && now - a.cast.impactAt > .75) a.cast = null;
      const p = target?.state.player, previous = a.sample;
      a.sample = p ? { target, x: p.x, z: p.z, time: now } : null;
      if (a.mark) {
        const cast = a.cast;
        if (p && target === a.castTarget && now <= cast.lockAt) {
          // Infer velocity from real server positions. Ignore warps and stale samples.
          let leadX = 0, leadZ = 0;
          const elapsed = now - (previous?.time ?? now);
          if (previous?.target === target && elapsed > 0 && elapsed <= .15) {
            const vx = (p.x - previous.x) / elapsed, vz = (p.z - previous.z) / elapsed;
            if (Math.hypot(vx, vz) <= 18) {
              const lead = Math.min(.56, 4 / (Math.hypot(vx, vz) || 1));
              leadX = vx * lead;
              leadZ = vz * lead;
            }
          }
          cast.aim = a.mark = [p.x + leadX, p.y, p.z + leadZ];
        }
        if (now >= cast.impactAt) {
          for (const visitor of visitors) {
            const sailor = visitor.state.player;
            if (visitor.state.status !== 'alive' || sailor.health <= 0 || visitor.isSanctuary(sailor.x, sailor.z) || !insideCast(a, sailor)) continue;
            if (!visitor.canFightGuardian(a)) continue;
            const damage = visitor.creatureDamage(a.species.damage);
            const strike = {
              ram: cast.double ? 'Crossbar' : 'Hammerfall', owl: cast.double ? 'Midnight' : 'Falling stars',
              phoenix: cast.double ? 'Rising tail' : 'Brushfire',
              nautilus: cast.double ? 'Conch' : 'Undertow',
              manta: 'The thunder warp', scarab: 'The fossil wake', bell: 'The rupture'
            }[form] || 'Sunfall';
            visitor.notify(`${strike} struck you (−${damage}). The guardian is exposed!`);
          }
          cast.landed = true;
          a.mark = null;
          a.castTarget = null;
          a.exposedUntil = now + (bell ? 1.15 : 1);
          a.nextCast = a.exposedUntil + .95;
        }
        return true;
      }
      if (!target) return false;
      if (now < (a.exposedUntil || 0)) return true;
      if (now < (a.nextCast || 0)) return false;
      a.mark = [p.x, p.y, p.z];
      a.winding = false;
      a.castTarget = target;
      a.cast = { form, bell, double: !!a.nextDouble, origin: [a.x, a.y, a.z], aim: a.mark,
        start: now, lockAt: now + .4, impactAt: now + (bell ? 1.4 : 1.35), landed: false };
      a.nextDouble = !a.nextDouble;
      target.notify(castWarning(a.cast));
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
        const scale = a.species.guardian ? 2.5 : a.species.scale || 1;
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
      if (g.isSanctuary(s.player.x, s.player.z)) {
        const message = 'Leave the sanctuary to attack creatures.';
        if (g.message !== message) g.notify(message);
        return true; // Consume the swing so it cannot mine through the creature.
      }
      if (a.species.guardian && !g.canFightGuardian(a)) {
        const message = g.world.realm === 'bloom' || g.world.realm === 'deep'
          ? 'Tune all three buds before challenging this guardian.'
          : 'Cross the unlocked ward to challenge this guardian.';
        if (g.message !== message) g.notify(message);
        return true;
      }
      if (s.time < this.nextSwing) return true;
      const record = s.expedition.creatures[a.id], held = g.selected();
      const weapon = s.inventory[held] && D.items[held];
      this.nextSwing = s.time + (weapon?.swing || .55);
      const armored = a.species.guardian && ['glass', 'loom', 'bloom', 'deep', 'ash', 'frost'].includes(g.world.realm);
      const resisted = armored && weapon?.breach !== 'all' && weapon?.breach !== g.world.realm;
      const power = (weapon?.weapon || 1) * (s.time < a.exposedUntil ? 2 : 1) / (resisted ? 3 : 1);
      const strength = power * (1 + g.campStats().strength / 100) * (g.hasAccessory('attack') ? 1.1 : 1);
      // Fractional strength gains grant a proportional chance at one extra point
      // so a new camp level benefits even a small weapon. Saved HP stays integral.
      const whole = Math.floor(strength);
      const damage = Math.max(1, whole + (strength > whole && Math.random() < strength - whole ? 1 : 0));
      if (!record || record.health <= 0) return true;
      const windowMs = recoveryWindow(a.species);
      if (windowMs) {
        const now = g.sea ? g.sea.now() : Date.now();
        recoverCreature(record, a.species.health, now);
        if (!record.recoveryAt) record.recoveryAt = now + windowMs;
      }
      if (record.health <= damage) {
        const gathered = g.give(a.species.loot);
        if (!gathered && !a.species.guardian) return true;
        record.health = 0;
        if (!windowMs) record.respawn = s.time + 300;
        a.alive = false;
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
        g.notify(`${a.species.name} · ${record.health}/${a.species.health || 3} health` +
          (resisted ? ' · Its shell resists this weapon.' : ''));
      }
      return true;
    }
  }
  return { Encounters, mite, insideCast, castShapes, castWarning, guardianWindowMs, recoverCreature, recoveryWindow };
});
