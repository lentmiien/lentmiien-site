/* Small bounded encounter system. Runtime positions reset home on load; health and respawn timers persist. */
(function (root, factory) {
  const api = factory(typeof module === 'object' ? require('./data.js') : root.EWData,
    typeof module === 'object' ? require('./orrery-combat.js') : root.EWOrreryCombat);
  if (typeof module === 'object') module.exports = api; else root.EWActors = api;
})(typeof window !== 'undefined' ? window : globalThis, function (D, combat) {
  'use strict';
  const mite = { name: 'Pebble mite', form: 'mite', speed: 1.3, colors: ['#bd9862', '#efd08a'], loot: { fossil: 1, amber: 1 } };
  const sunfallRadius = 4.15, faultWidth = 2.7, guardRadius = 3.55;
  // A 3.2-block swing can still reach the near face of a guardian's hit box.
  const guardianSpacing = 4.25;
  const dodgeSeconds = .5, dodgeMargin = .75, exposedMultiplier = 2, easyShieldFraction = .15;
  // The actor and its clock belong to the whole party. Only the viewer's
  // warning and their own outstanding dodge can get extra time.
  function castFor(a, game) {
    const cast = a.cast;
    if (!cast || game.state.difficulty !== 'easy') return cast;
    const pending = !cast.landed || a.pendingDodges?.has(game);
    return { ...cast, easy: true, landed: !pending, impactAt: cast.impactAt + (pending ? dodgeSeconds : 0) };
  }
  // Ground warnings and authoritative hits use the same horizontal footprints.
  // The point of impact stays fixed during the final dodge window.
  function castShapes(cast) {
    const shapes = footprints(cast);
    if (!cast.easy) return shapes;
    for (const shape of shapes) {
      if (shape.kind === 'disc') {
        const margin = shape.safe ? dodgeMargin : -dodgeMargin;
        shape.radius = Math.max(.1, shape.radius + margin);
        if (shape.inner) shape.inner = Math.max(0, shape.inner - margin);
        if (shape.leap) shape.leap *= .65;
        if (shape.clearance) shape.clearance *= .65;
      } else {
        shape.width = Math.max(.1, shape.width - 2 * dodgeMargin);
        shape.length = Math.max(.1, shape.length - 2 * dodgeMargin);
      }
    }
    return shapes;
  }
  function footprints(cast) {
    if (cast.beat !== undefined) return combat.shapes(cast);
    const [ox, oy, oz] = cast.origin, [x, y, z] = cast.aim;
    if (cast.form === 'devourer') {
      const shapes = [{ kind: 'disc', x, y, z, radius: 5 }];
      const angle = Math.atan2(x - ox, z - oz);
      if (cast.stage >= 2) shapes.push({ kind: 'fault', x, y, z, angle, length: 92, width: 5 });
      if (cast.stage === 3) shapes.push({ kind: 'fault', x, y, z, angle: angle + Math.PI / 2, length: 92, width: 5 });
      return shapes;
    }
    // Afterglow shows the refuge instead of flooding the entire arena with
    // warning geometry. Both the shot check and the impact use this footprint.
    if (cast.form === 'lion') {
      return [{ kind: 'disc', safe: true, x, y, z, radius: cast.fierce ? 1.55 : 2.25, leap: cast.double ? .62 : 0 }];
    }
    if (cast.form === 'serpent') {
      const width = cast.fierce ? 1.25 : 2;
      // The first note is a hollow ring. Its echo splits into two small pools.
      if (!cast.double) return [{ kind: 'disc', safe: true, x, y, z, inner: 13 - width, radius: 13 + width }];
      return [cast.aim, cast.twin].map(([x, y, z]) => ({ kind: 'disc', safe: true, x, y, z, radius: width + .35 }));
    }
    if (cast.form === 'moth') {
      // Two blooms straddle the target's bearing. Either can shelter the party.
      return [cast.aim, cast.twin].map(([x, y, z]) =>
        ({ kind: 'disc', safe: true, x, y, z, radius: cast.fierce ? 1.7 : 2.5 }));
    }
    if (cast.form === 'whale') {
      const width = cast.fierce ? 1.5 : 2.5;
      return [{ kind: 'disc', safe: true, x, y, z, inner: 12 - width, radius: 12 + width,
        leap: cast.double ? .55 : 0 }];
    }
    if (cast.form === 'roc') {
      return [{ kind: 'disc', safe: true, x, y, z, radius: cast.fierce ? 1.8 : 2.4 }];
    }
    if (cast.form === 'kraken') {
      const center = cast.double ? 17 : 10, width = cast.fierce ? 1 : 2;
      return [{ kind: 'disc', safe: true, x, y, z, inner: center - width, radius: center + width }];
    }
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
    return !!actor.mark && !!actor.cast && castHits(actor.cast, p);
  }
  function castHits(cast, p, firing = false) {
    const shapes = castShapes(cast);
    const misses = shape => {
      const distance = Math.hypot(p.x - shape.x, p.z - shape.z);
      const height = p.y - shape.y;
      const wrongHeight = shape.leap ? height < shape.leap || height > 6 : Math.abs(height) > (cast.easy ? 1 : .6);
      return wrongHeight || distance < (shape.inner || 0) || distance > shape.radius;
    };
    return (shapes[0].safe && shapes.every(shape => !shape.safe || misses(shape))) ||
      shapes.some(shape => !shape.safe && dangerHits(shape, p)) ||
      (cast.beat !== undefined && !firing && (!combat.facing(cast, p) ||
        cast.shot && !cast.primed && !['shoot', 'doubleShot'].includes(cast.action)));
  }
  function dangerHits(shape, p) {
    const dx = p.x - shape.x, dz = p.z - shape.z;
    if (shape.kind === 'disc') {
      if (shape.clearance && p.y >= shape.y + shape.clearance) return false;
      const r = Math.hypot(dx, dz);
      return r >= (shape.inner || 0) && r <= shape.radius;
    }
    const sin = Math.sin(shape.angle), cos = Math.cos(shape.angle);
    return Math.abs(dx * sin + dz * cos) <= shape.length / 2 &&
      Math.abs(dx * cos - dz * sin) <= shape.width / 2;
  }
  function castWarning(cast) {
    if (cast.beat !== undefined) return cast.name + ' · ' + combat.instruction(cast);
    if (cast.form === 'devourer') return ['Falling star · leave the red disc!', 'Sun cleaver · dodge sideways!', 'Totality · dodge diagonally!'][cast.stage - 1];
    if (cast.form === 'lion') return cast.double ? 'Solar leap! Jump on the gold beacon at impact.' :
      'Pierce the sun! Shoot from the turquoise beacon and hold it.';
    if (cast.form === 'serpent') return cast.double ? 'Echo! Run to either turquoise pool.' : 'Aria! Return to the turquoise ring.';
    if (cast.form === 'moth') return 'Twin bloom! Shelter in either turquoise flower.';
    if (cast.form === 'whale') return cast.double ? 'Breach! Jump inside the ring at impact.' : 'Ballast! Land inside the ring.';
    if (cast.form === 'roc') return 'Ground the bolt! Stand in the turquoise beacon when it strikes.';
    if (cast.form === 'kraken') return cast.primed ? 'Ink seal pierced! Hold the turquoise ring.' :
      'Enter the turquoise ring and shoot the Kraken before impact!';
    if (cast.form === 'ram') return cast.double ? 'Crossbar! Run along the gap between the rails.' : 'Hammerfall! Jump between the rails.';
    if (cast.form === 'owl') return cast.double ? 'Midnight! Stay in the central eye.' : 'Falling stars! Run toward or away from the owl.';
    if (cast.form === 'phoenix') return cast.double ? 'Rising tail! Dodge sideways across the feathers.' : 'Brushfire! Jump as the ring closes.';
    if (cast.form === 'nautilus') return cast.double ? 'Conch! Step toward the shell into the clear eye.' : 'Undertow! Slip between the bright rings.';
    if (cast.form === 'scarab') return cast.double ? 'Salt fan! Move through its narrow edge.' : 'Fossil wake! Step across the line of shells.';
    if (cast.form === 'manta') return cast.double ? 'Slant weave! Find a gap between the lightning threads.' : 'Thunder warp! Slip sideways between the cross-threads.';
    if (cast.bell) return cast.double ? 'Crossing faults! Cut diagonally between the lanes.' : 'Resonant fault! Break to the side.';
    return cast.double ? 'Three suns! Cross the row of crowns.' : 'Sunfall! Break away from the crown.';
  }
  // In Sunfall, canFightGuardian checks the gold rim for both targeting
  // and outgoing hits. Only the original world encounters need a closer approach.
  function inChallengeRange(actor, distance) {
    return actor.species.arena || distance <= 25;
  }
  function tacticalHint(actor, p, now) {
    if (!actor.species.timedShield || (actor.exposed && !actor.mark)) return '';
    if (!actor.mark) {
      if (!inChallengeRange(actor, Math.hypot(p.x - actor.x, p.z - actor.z))) return 'Approach within 25 m to challenge';
      return actor.species.form === 'whale' ? 'Shielded · watch for the ring' : 'Shielded · watch for turquoise';
    }
    const cast = actor.cast, zones = castShapes(cast);
    if (cast.beat !== undefined) return combat.hint(cast, p, now, zones, !castHits(cast, p),
      zones.some(shape => !shape.safe && dangerHits(shape, p)));
    const range = s => Math.hypot(s.x - p.x, s.z - p.z);
    const zone = zones.length === 2 && range(zones[1]) < range(zones[0]) ? zones[1] : zones[0];
    const dx = zone.x - p.x, dz = zone.z - p.z, distance = Math.hypot(dx, dz);
    if (cast.form === 'lion' && distance <= zone.radius) {
      if (zone.leap) return cast.impactAt - now > .52 ? 'Solar leap · get ready…' : 'Solar leap · JUMP NOW!';
      if (!insideCast(actor, p)) return cast.primed ? 'Sun pierced · hold still!' : 'Shoot Aurex now!';
    }
    if (cast.form === 'whale' && distance >= zone.inner && distance <= zone.radius) {
      if (!zone.leap) return 'Ballast · keep both feet on the ring!';
      return cast.impactAt - now > .52 ? 'Breach · get ready to jump…' : 'Breach · JUMP NOW!';
    }
    if (!insideCast(actor, p)) {
      if (cast.form === 'serpent') return 'In tune · hold still until impact!';
      if (cast.form === 'moth') return 'In bloom · hold still until impact!';
      if (cast.form === 'roc') return 'Hold the beacon until impact!';
      return cast.primed ? 'Seal pierced · hold this ring!' : 'Shoot the Kraken now!';
    }
    if (Math.abs(p.y - zone.y) > (cast.easy ? 1 : .6)) return 'Return to the arena floor!';
    if (zone.inner) {
      const direction = distance < zone.inner ? 'Move out' : 'Move in';
      return `${direction} to the ${zone.leap ? 'gold' : 'turquoise'} ring · ${distance.toFixed(1)} m / ${zone.inner}–${zone.radius} m`;
    }
    // In the first-person camera the beacon can start just outside the FOV.
    const bearing = Math.atan2(dx, -dz) + p.yaw;
    const arrow = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][Math.round(bearing * 4 / Math.PI) & 7];
    if (cast.form === 'lion' || cast.form === 'serpent')
      return `${zone.leap ? 'Jump at impact' : cast.form === 'lion' ? 'Move then fire' : 'Echo'} ${arrow} ${distance.toFixed(1)} m`;
    if (cast.form === 'moth') return `Nearest bloom ${arrow} ${distance.toFixed(1)} m`;
    return `Ground the bolt · beacon ${arrow} ${distance.toFixed(1)} m`;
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

  function strikeName(cast) {
    if (cast.name) return cast.name;
    return {
      lion: cast.double ? 'Solar leap' : 'Sun lance', serpent: cast.double ? 'Echo' : 'Aria',
      moth: 'Spore burst', whale: cast.double ? 'Breach' : 'Ballast',
      roc: 'Thunderbolt', kraken: 'Ink tide',
      ram: cast.double ? 'Crossbar' : 'Hammerfall', owl: cast.double ? 'Midnight' : 'Falling stars',
      phoenix: cast.double ? 'Rising tail' : 'Brushfire',
      nautilus: cast.double ? 'Conch' : 'Undertow',
      manta: 'The thunder warp', scarab: 'The fossil wake', bell: 'The rupture'
    }[cast.form] || 'Sunfall';
  }

  // Resolve everyone at the normal impact. Easy sailors who still need
  // to dodge (or fire from the ring) can finish during the next half second.
  // Keep visitor references on the actor, never in the replicated cast.
  function requiresShot(cast) {
    return cast.shot || cast.form === 'kraken' || cast.form === 'lion' && !cast.double;
  }
  function landCast(a, visitors, now) {
    const cast = a.cast, shield = a.species.timedShield;
    const first = !cast.landed;
    if (first) {
      a.pendingDodges = new Map();
      if (a.species.final) {
        a.nextCast = now + 2.4 - cast.stage * .35;
      } else {
        a.exposedUntil = now + (shield ? 0 : cast.bell ? 1.15 : 1);
        a.nextCast = a.exposedUntil + (shield ? .85 : .95);
      }
    }
    const pending = a.pendingDodges, holders = [];
    const deadline = cast.impactAt + dodgeSeconds;
    const needsShot = requiresShot(cast) && !cast.primed;
    for (const v of first ? visitors : [...pending.keys()]) {
      const p = v.state.player, held = pending.get(v);
      pending.delete(v);
      if (!visitors.includes(v) || v.state.status !== 'alive' || p.health <= 0 ||
          !v.canFightGuardian(a) || v.isSanctuary(p.x, p.z)) continue;
      if (a.species.arena) v.sea.circuit.touch();
      const easy = v.state.difficulty === 'easy';
      // A sailor who already held the ring owes only the shot.
      const safe = held || ((first || now <= deadline) && !castHits(castFor(a, v), p));
      if (easy && now < deadline && (!safe || needsShot)) {
        pending.set(v, safe);
      } else if (!safe) {
        const damage = v.creatureDamage(a.species.damage);
        v.notify(`${strikeName(cast)} struck you (−${damage}).` + (shield || a.species.final ? '' : ' The guardian is exposed!'));
      } else if (shield) holders.push(v);
    }
    if (holders.length) {
      const success = !needsShot;
      if (success && now >= a.exposedUntil) {
        a.exposedUntil = now + 2.2;
        a.nextCast = a.exposedUntil + .85;
      }
      for (const v of holders) v.notify(success ? 'Shield broken! Strike now!' : 'Shoot from the safe zone before impact to break the seal.');
    }
    cast.landed = true;
    a.mark = a.castTarget = null;
  }

  function challenge(a, target, visitors, now, health) {
    const form = a.species.form;
    if (a.mark) {
      if (now >= a.cast.impactAt) landCast(a, visitors, now);
      return;
    }
    if (!target || now < a.nextCast) return;
    const p = target.state.player;
    const dx = p.x - a.x, dz = p.z - a.z, distance = Math.hypot(dx, dz);
    if (!inChallengeRange(a, distance)) return;
    const fierce = health <= a.species.health / 2;
    if (combat.tactics[form]) {
      a.castTarget = target;
      a.cast = combat.begin(a, p, now, fierce);
      a.mark = a.cast.aim;
      // Each viewer reads the live cast. A one-off notice can go stale
      // the instant a crewmate moves a relay or finishes a pair of shots.
      return;
    }
    const origin = [a.x, a.y, a.z];
    const alternate = a.nextDouble ?? (form === 'kraken' && distance > 13.5);
    let twin;
    if (form === 'lion' || form === 'serpent' && alternate) {
      const angle = Math.atan2(dx, dz), sin = Math.sin(angle), cos = Math.cos(angle);
      const radius = form === 'lion' ? Math.max(8, Math.min(15, distance)) : 8;
      const side = form === 'lion' ? (alternate ? -6 : 7) : 8;
      a.mark = [a.x + radius * sin + side * cos, a.y, a.z + radius * cos - side * sin];
      if (form === 'serpent') twin = [a.x + radius * sin - side * cos, a.y, a.z + radius * cos + side * sin];
    } else if (form === 'moth') {
      const angle = Math.atan2(dx, dz), sin = Math.sin(angle), cos = Math.cos(angle);
      const radius = Math.min(16, Math.max(8, distance)), step = alternate ? 8 : 6;
      const bloom = d => [a.x + radius * sin + d * cos, a.y, a.z + radius * cos - d * sin];
      a.mark = bloom(step);
      twin = bloom(-step);
    } else if (form === 'roc') {
      // A lateral leap in alternating directions. Limit the radius so even
      // the outer edge stays clear of the northern sealed gate.
      const angle = Math.atan2(dx, dz), sin = Math.sin(angle), cos = Math.cos(angle);
      const radius = Math.min(15, Math.max(8, distance)), step = alternate ? -6 : 6;
      a.mark = [a.x + radius * sin + step * cos, a.y, a.z + radius * cos - step * sin];
    } else a.mark = origin;
    a.castTarget = target;
    a.cast = { form, fierce, double: alternate, bell: form === 'kraken', primed: false,
      origin, aim: a.mark, start: now, lockAt: now, impactAt: now + (fierce ? 2 : 2.5), landed: false };
    if (twin) a.cast.twin = twin;
    a.nextDouble = !alternate;
    target.notify(castWarning(a.cast));
  }

  // Comet foxes patrol a figure eight and skimmers trace three lobes. Both
  // use the shared clock, so unloading the realm never resets their patrol.
  function roam(a, game, visitors, dt) {
    const { world, state: { time } } = game;
    const skimmer = a.species.form === 'skimmer', passes = skimmer ? 4 : 3;
    const phase = time * .075 + (world.realm === 'frost' || world.realm === 'ink' ? Math.PI / 2 : 0);
    const radius = 78 + 34 * Math.sin(3 * phase);
    const routeX = skimmer ? 1.08 * radius * Math.cos(phase) : 130 * Math.sin(phase);
    const routeZ = skimmer ? 20 + .89 * radius * Math.sin(phase) : 12 + 95 * Math.sin(2 * phase);
    const distance = p => Math.hypot(p.x - a.x, p.z - a.z);
    function skim() {
      // Do not bring distant chunks into the server's cache just for a patrol.
      const near = visitors.some(v => distance(v.state.player) < 70);
      a.y = near ? world.top(a.x, a.z) : world.surfaceHeight(Math.floor(a.x), Math.floor(a.z)) + 1;
      if (skimmer) a.y = Math.max(D.C.sea, a.y);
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
      const low = skimmer && a.attacks % 2 === 1;
      a.lunge = { start: time - dt, target, x: p.x, y: p.y, z: p.z, low, angle: Math.atan2(a.x - p.x, a.z - p.z), range: nearest };
      a.winding = true;
      target.notify(`${a.species.name} · lunge ${a.attacks + 1}/${passes}. ${low ? 'Low sweep! Jump as it dives!' : 'Sidestep now!'}`);
    }
    // Circle a locked point and dive, counting misses toward the same
    // attempts for the whole party. Recheck the victim and cover on impact.
    const lunge = a.lunge, t = Math.min(1, (time - lunge.start) / (skimmer ? 1.2 : 1.55));
    const angle = lunge.angle + (a.attacks % 2 ? -1 : 1) * t * (skimmer ? .65 : 1.5);
    const r = lunge.range * (1 - t * t) + (skimmer ? 2.1 : 1.3) * t * t + 3 * Math.sin(Math.PI * t);
    a.x = lunge.x + r * Math.sin(angle);
    a.z = lunge.z + r * Math.cos(angle);
    skim();
    if (skimmer) a.y += (lunge.low ? .45 : 2.8) * Math.sin(Math.PI * t);
    if (t < 1) return;
    const v = lunge.target;
    const struck = lunge.low ? distance(v.state.player) <= 6 && v.state.player.y < lunge.y + .8 : distance(v.state.player) <= 2.7;
    if (visitors.includes(v) && eligible(v) && struck && visibleTo(a, v)) {
      const damage = v.creatureDamage(a.species.damage);
      v.notify(`${a.species.name} struck you (−${damage}).`);
    }
    a.lunge = null;
    a.winding = false;
    // Leave a counterattack window even after a miss or the final lunge.
    a.restUntil = time + 1.5;
    if (++a.attacks === passes) flee();
  }

  class Encounters {
    constructor(game) { this.game = game; this.actors = []; this.nextSwing = 0; }
    homeGround(x, z, island, home) {
      const world = this.game.world, reach = world.realm !== 'home';
      if (world.realm === 'ruin') return 21;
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
          if (island.species?.summon) {
            const angle = 2 * Math.PI * n / island.count;
            Object.assign(home, { x: .5 + 9 * Math.sin(angle), z: .5 + 9 * Math.cos(angle) });
          }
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
        if ((a.species.sentinel || a.species.summon) && (!s.expedition.creatures['devourer:0']?.health ||
            a.species.summon && !s.expedition.creatures[a.id]?.health)) {
          a.alive = false;
          continue;
        }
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
        if (a.species.sentinel) {
          // Constant arc speed regardless of player position, including
          // while everyone is sheltering at the entrance.
          const radius = D.descent.track, angle = s.time * a.species.speed / radius;
          Object.assign(a, { x: .5 + radius * Math.cos(angle), z: .5 + radius * Math.sin(angle),
            y: 21, alive: record.health > 0 });
          continue;
        }
        if (!a.alive && record.health) {
          Object.assign(a, { x: a.home.x, z: a.home.z, winding: false, nextBump: 0 });
          if (guardian) Object.assign(a, { mark: null, cast: null, sample: null, castTarget: null,
            beat: 0, lastFierce: undefined, nextDouble: null, nextCast: 0, exposedUntil: 0, pendingDodges: null });
        }
        const floor = this.homeGround(a.x, a.z, island, a.home);
        a.alive = record.health > 0 && floor !== null;
        if (!a.alive) continue;
        a.y = floor;
        // A moving practice boss can be more than 48 m from the opposite rim.
        const detection = a.species.arena || a.species.final || a.species.summon ? Infinity : guardian ? 48 : reach ? 23 : 9;
        let targetGame = null, distance = detection;
        for (const visitor of visitors) {
          const sailor = visitor.state.player;
          if (visitor.state.status !== 'alive' || sailor.health <= 0 || visitor.isSanctuary(sailor.x, sailor.z)) continue;
          if (guardian && !visitor.canFightGuardian(a)) continue;
          if (!guardian && (sailor.boat !== null || Math.abs(sailor.y - a.y) > (reach ? 4 : 2))) continue;
          const d = Math.hypot(a.x - sailor.x, a.z - sailor.z);
          // A second sailor crossing the guardian's line cannot steal an
          // ongoing wind-up. It follows the initial target until aim locks.
          if (a.mark && a.castTarget === visitor && d < detection) { targetGame = visitor; distance = d; break; }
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
        const stop = chase ? (guardian ? guardianSpacing : 1.15) : .2;
        if (len > stop) {
          const step = Math.min(dt * a.species.speed, guardian ? len - stop : len) / len;
          const nx = a.x + (dest.x - a.x) * step, nz = a.z + (dest.z - a.z) * step;
          if (guardian && visitors.some(v => Math.hypot(v.state.player.x - nx, v.state.player.z - nz) < guardianSpacing - 1e-6)) continue;
          const ny = this.homeGround(nx, nz, island, a.home);
          if (ny !== null && Math.abs(ny - a.y) <= 1.05) { a.x = nx; a.z = nz; a.y = ny; }
        }
        if (guardian) continue;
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
            targetGame.notify(reach ? `${a.species.name} struck you (−${damage}). Step back or strike with a staff.` : `${a.species.name} nudged you (−${damage}). Hold left click to shoo it.`);
          }
          a.winding = false;
          a.nextBump = s.time + (reach ? 1.45 : 2);
        }
      }
    }
    guardianCast(a, target, visitors) {
      const now = this.game.state.time, form = a.species.form;
      const bell = form === 'bell' || form === 'manta' || form === 'nautilus' || form === 'owl';
      if (a.pendingDodges?.size) landCast(a, visitors, now);
      if (a.cast?.landed && now - a.cast.impactAt > .75) a.cast = null;
      if (a.species.final) {
        const records = this.game.state.expedition.creatures;
        const sentinel = records['sunEater:0'];
        a.exposedUntil = sentinel?.health === 0 ? sentinel.respawn : 0;
        if (a.mark) {
          if (now >= a.cast.impactAt) landCast(a, visitors, now);
        } else if (target && now >= a.nextCast) {
          const stage = finalStage(records[a.id].health, a.species.health);
          const p = target.state.player;
          a.mark = [p.x, a.y, p.z];
          a.castTarget = target;
          a.cast = { form, stage, origin: [a.x, a.y, a.z], aim: a.mark, name: ['Falling star', 'Sun cleaver', 'Totality'][stage - 1],
            start: now, lockAt: now, impactAt: now + 2.4 - stage * .25, landed: false };
          target.notify(castWarning(a.cast));
        }
        return true;
      }
      if (a.species.timedShield) {
        challenge(a, target, visitors, now, this.game.state.expedition.creatures[a.id].health);
        return true;
      }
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
        if (now >= cast.impactAt) landCast(a, visitors, now);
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
        const message = a.species.arena ? 'Enter the gold rim to fight.' : g.world.realm === 'bloom' || g.world.realm === 'deep'
          ? 'Tune all three buds before challenging this guardian.'
          : 'Cross the unlocked ward to challenge this guardian.';
        if (g.message !== message) g.notify(message);
        return true;
      }
      if (s.time < this.nextSwing) return true;
      const record = s.expedition.creatures[a.id], held = g.selected();
      const windowMs = recoveryWindow(a.species);
      const hitAt = windowMs && !a.species.arena ? (g.sea ? g.sea.now() : Date.now()) : 0;
      // The wall-clock hunt may expire between simulation and this swing.
      // A fresh Devourer always starts shielded, with no pending credit.
      if (a.species.final && record?.recoveryAt && hitAt >= record.recoveryAt) {
        g.sea.refreshRecoveries();
        return true;
      }
      const weapon = s.inventory[held] && D.items[held];
      const quick = weapon?.weapon && g.hasAccessory('rustCharm');
      this.nextSwing = s.time + (weapon?.swing || .55) * (quick ? .85 : 1);
      const sentinel = s.expedition.creatures['sunEater:0'];
      const exposed = a.species.final ? sentinel?.health === 0 && s.time < sentinel.respawn : s.time < a.exposedUntil;
      if (a.species.final && !exposed) {
        g.notify('Invulnerable · hunt the turquoise Sun Eater first.');
        return true;
      }
      if (a.species.arena) g.sea.circuit.touch();
      if (a.species.timedShield && !exposed) {
        const cast = castFor(a, g);
        if (cast && requiresShot(cast) && !cast.primed && !cast.landed &&
            s.time < cast.impactAt && weapon?.weapon && !castHits(cast, s.player, true)) {
          // The authoritative cast is shared, even for an Easy viewer's
          // delayed shot. A second sailor may finish a two-shot counter.
          if (a.cast.remaining) a.cast.remaining--;
          a.cast.primed = !a.cast.remaining;
        }
        if (s.difficulty !== 'easy') {
          if (!combat.tactics[a.species.form]) {
            const hint = tacticalHint(a, s.player, s.time);
            if (hint !== g.message) g.notify(hint);
          }
          return true;
        }
      }
      const armorRealm = a.species.arena ? a.species.breachRealm : g.world.realm;
      const armored = a.species.guardian && (a.species.area || ['glass', 'loom', 'bloom', 'deep', 'ash', 'frost', 'spire', 'ink', 'cap', 'bone'].includes(armorRealm));
      const resisted = armored && weapon?.breach !== 'all' && weapon?.breach !== armorRealm;
      // An Easy hit through the shield never grants exposure to the party.
      const multiplier = exposed ? exposedMultiplier : a.species.timedShield ? exposedMultiplier * easyShieldFraction : 1;
      const power = (weapon?.weapon || 1) * multiplier / (resisted ? 3 : 1);
      const strength = power * (g.hasAccessory('starCrown') ? 1.35 : 1) * (1 + g.campStats().strength / 100) * (g.hasAccessory('attack') ? 1.1 : 1) * (g.hasAccessory('eclipse') ? 1.25 : 1);
      // Fractional strength gains grant a proportional chance at one extra point
      // so a new camp level benefits even a small weapon. Saved HP stays integral.
      const whole = Math.floor(strength);
      const damage = Math.max(1, whole + (strength > whole && Math.random() < strength - whole ? 1 : 0));
      if (!record || record.health <= 0) return true;
      if (exposed && a.species.guardian && s.player.health > 0 && g.hasAccessory('thornCharm'))
        s.player.health = Math.min(g.campStats().maxHealth, s.player.health + 2);
      if (a.species.final && g.hasAccessory('voidCharm'))
        s.player.health = Math.min(g.campStats().maxHealth, s.player.health + 1);
      if (windowMs && !a.species.arena) {
        if (a.species.area && record.recoveryAt && hitAt >= record.recoveryAt) g.sea.circuit.resetHunt(a.species.area);
        recoverCreature(record, a.species.health, hitAt);
        if (!record.recoveryAt) record.recoveryAt = hitAt + windowMs;
      }
      if (a.species.final) s.quest.circuit.finalHit = true;
      const circuit = a.species.arena || a.species.area;
      if (circuit && record.health > damage) g.sea.circuit.damage(g, a, false);
      if (record.health <= damage) {
        if (a.species.final || a.species.summon || a.species.sentinel) {
          a.alive = false;
          record.health = 0;
          if (a.species.final) {
            s.expedition.guardianDefeated = true;
            record.recoveryAt = g.sea.now() + 300000;
            g.sea.circuit.resetOrbit(true);
          } else if (a.species.sentinel) {
            record.respawn = s.time + D.descent.exposure;
            g.notify('Sun Eater down · fire at the Devourer for ' + D.descent.exposure + ' seconds!');
          } else g.notify('Cinder imp defeated.');
          return true;
        }
        const gathered = a.species.arena || g.give(a.species.loot);
        if (!gathered && !a.species.guardian) return true;
        record.health = 0;
        if (!windowMs) record.respawn = s.time + 300;
        a.alive = false;
        if (circuit) {
          if (!a.species.arena) {
            s.expedition.guardianDefeated = true;
            record.recoveryAt = g.sea.now() + 300000;
          }
          g.sea.circuit.damage(g, a, true);
          if (!gathered) g.notify('Area cleared! Your pack was full. The guardian returns in five minutes.');
          return true;
        }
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
  function finalStage(health, max) {
    return health > max * 2 / 3 ? 1 : health > max / 3 ? 2 : 3;
  }
  return { finalStage, tactics: combat.tactics, finale: combat.finale, Encounters, mite, insideCast, castFor, castShapes, castWarning, tacticalHint, guardianWindowMs, recoverCreature, recoveryWindow };
});
