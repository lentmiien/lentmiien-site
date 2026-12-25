// Horizontal metres. X points east, Z points south. Shared by the simulation and camera.
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory();
  else root.BellwardField = factory();
})(globalThis, function () {
  'use strict';

  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function smooth(t) {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  }

  // The last pasture runs from the Downs in the south to the pines in the north.
  // The same gradient drives cover, turf, sunlight, mist and the sound of the wind.
  const woodland = (z) => smooth((58 - z) / 116);

  // Continue each neighbour's exact grade and road for the first few steps.
  function blendRise(x, z, center, sample) {
    if (Math.abs(z) < 41) return center;
    const edge = z > 0 ? sample('downs', x, z - 66 - 76) : sample('wood', x, z + 66 + 59);
    return center + smooth((Math.abs(z) - 41) / 17) * (edge - center);
  }

  function ground(id, x, z) {
    const y = relief(id, x, z);
    // Grade the last few metres across the width of each timber deck.
    if (id === 'downs' && x < -62 && Math.abs(z) < 10)
      return y + (8.1 - y) * clamp((-x - 62) / 8, 0, 1) * clamp((10 - Math.abs(z)) / 6, 0, 1);
    if (id === 'wood' && z < -53 && Math.abs(x) < 12)
      return y + (-3.7 - y) * clamp((-z - 53) / 6, 0, 1) * clamp((12 - Math.abs(x)) / 5, 0, 1);
    if (id === 'stair' && x > 53) return y + (0.89 - y) * clamp((x - 53) / 6, 0, 1);
    // Carry the dry abutment beyond the whole party's arrival line.
    if (id === 'mere' && z > 40)
      return y + (0.59 - y) * clamp((z - 40) / 14, 0, 1) * clamp((11 - Math.abs(x)) / 6, 0, 1);
    return y;
  }

  function relief(id, x, z) {
    if (id === 'city' || id === 'room') return 0;
    if (id === 'rise') {
      const knoll = 2.8 - 0.022 * z + 1.17 * Math.cos(x / 13 + z / 16) + 0.51 * Math.sin(z / 7 - x / 12);
      const fold = 1 - smooth((Math.hypot(x + 12, z - 15) - 6) / 12);
      return blendRise(x, z, knoll + fold * (3.51 - knoll), relief);
    }
    if (id === 'stair') {
      // Three low shelves lifted out of the brine. Keep the ramps walkable.
      const rise = (edge) => Math.tanh((edge - x + 1.4 * Math.sin(z * 0.13)) / 7);
      return 5.7 + 1.68 * (rise(35) + rise(4) + rise(-28)) + 0.31 * Math.cos(z * 0.28 + x * 0.09);
    }
    if (id === 'mere') {
      // A raised footway through shallow channels, with high ground under the western pines.
      const ridge = Math.exp(-(((x - pathX(id, z)) / 3.7) ** 2));
      return (
        0.19 +
        ridge * 0.46 +
        Math.max(0, -x - 12) * 0.07 +
        0.23 * Math.cos(x * 0.31 + z * 0.18) +
        0.22 * Math.sin(z * 0.36 - x * 0.1)
      );
    }
    if (id === 'wood') {
      return (
        0.043 * z + 1.38 * Math.sin(x / 13 + z / 25) - 0.85 * Math.cos(z / 11) + 0.38 * Math.cos(x / 5 + z / 9)
      );
    }
    // The south ridge descends into the basin, then rises towards the forest.
    return (
      0.073 * z +
      0.137 * Math.max(z + 14, 0) -
      0.064 * x +
      1.3 * Math.sin(x / 15 + z / 24) +
      0.96 * Math.sin(z / 13) +
      0.41 * Math.cos(x / 6 - z / 8) +
      0.0013 * Math.min(z + 12, 0) ** 2
    );
  }

  function pathX(id, z) {
    if (id === 'city' || id === 'room') return 0;
    if (id === 'rise') return blendRise(0, z, -2.65 * Math.sin(z / 11), (field, x, v) => pathX(field, v));
    if (id === 'mere') return 6 * Math.sin((z - 55) * 0.059) - 2.1 * Math.cos(z / 7);
    if (id === 'wood') return 3.5 * Math.sin((z * Math.PI) / 59) * Math.cos(z / 10);
    return (
      5.8 * Math.sin(((z + 1) * Math.PI) / 75) * Math.cos((z - 35) / 14) - 2.4 * Math.exp(-((z - 65) ** 2) / 45)
    );
  }

  function trackPoint(id, t) {
    if (id === 'stair') return [t, 2.4 * Math.sin((t - 60) / 10) - 0.68 * Math.max(0, -t - 27)];
    return [pathX(id, t), t];
  }

  // The freight lane bends north of the old fold on its way to the bridge.
  function freightZ(x) {
    return -2.4 * Math.exp(-(((x + 37) / 10) ** 2)) + 0.65 * Math.sin(x * 0.18);
  }

  function trackDistance(id, x, z) {
    if (id === 'stair') return Math.abs(z - trackPoint(id, x)[1]);
    const main = Math.abs(x - pathX(id, z));
    return id === 'downs' && x < 0 ? Math.min(main, Math.abs(z - freightZ(x))) : main;
  }

  function inside(outline, x, z) {
    let result = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const [ax, az] = outline[i],
        [bx, bz] = outline[j];
      if (az > z !== bz > z && x < ax + ((bx - ax) * (z - az)) / (bz - az)) result = !result;
    }
    return result;
  }

  // Author outlines clockwise on the map. Step along their outward side
  // leaving the full approach to each road, ferry and closed trail clear.
  function perimeter(zone) {
    const sides = [];
    const routes = zone.sites.filter((site) => site.kind === 'trail');
    for (const [i, [ax, az]] of zone.outline.entries()) {
      const [bx, bz] = zone.outline[(i + 1) % zone.outline.length];
      const length = Math.hypot(bx - ax, bz - az),
        count = Math.ceil(length / 2.54);
      const nx = (bz - az) / length,
        nz = (ax - bx) / length;
      const span = length / count;
      for (let j = 0; j < count; j++) {
        const x = ax - nz * span * (j + 0.5),
          z = az + nx * span * (j + 0.5);
        if (routes.some((s) => distance(s, { x, z }) < (s.halfWidth || 3.7) + span * 0.5)) continue;
        sides.push({ x, z, nx, nz, span, angle: Math.atan2(-nx, -nz) });
      }
    }
    return sides;
  }

  function touches(o, x, z, radius) {
    if (o.radius) return (o.x - x) ** 2 + (o.z - z) ** 2 < (o.radius + radius) ** 2;
    return Math.abs(o.x - x) < o.width / 2 + radius && Math.abs(o.z - z) < o.depth / 2 + radius;
  }

  function free(zone, x, z, radius = 0.34) {
    return inside(zone.outline, x, z) && !zone.solids.some((o) => touches(o, x, z, radius));
  }

  function clearLine(zone, a, b) {
    // Trunks and boulders can block sight. Only standing-height cover counts.
    const count = Math.ceil(distance(a, b) / 0.32);
    for (let i = 1; i < count; i++) {
      const x = a.x + ((b.x - a.x) * i) / count,
        z = a.z + ((b.z - a.z) * i) / count;
      if (zone.solids.some((o) => o.height >= 1 && touches(o, x, z, 0.04))) return false;
    }
    return true;
  }

  // Never jump over a narrow fence, even after a delayed packet. Slide on one free axis.
  function walk(zone, p, dx, dz, opponent, separation) {
    // Keep the focused pair an arm's length apart. An already overlapping character
    // can always step away. Other players and unengaged wildlife never block a road.
    function allowed(x, z) {
      if (opponent && Math.hypot(x - opponent.x, z - opponent.z) < Math.min(separation, distance(p, opponent)))
        return false;
      return free(zone, x, z);
    }
    const count = Math.ceil(Math.hypot(dx, dz) / 0.23);
    for (let i = 0; i < count; i++) {
      const x = p.x + dx / count,
        z = p.z + dz / count;
      if (allowed(x, p.z)) p.x = x;
      if (allowed(p.x, z)) p.z = z;
    }
  }

  function stride(zone, position, dx, dz, player, enemies, creatures) {
    const opponent = enemies.find(
      (e) =>
        e.hp > 0 && e.focus && (e.focus === player.id || e.id === player.target) && distance(position, e) < 3.6
    );
    walk(zone, position, dx, dz, opponent, opponent ? creatures[opponent.name].space : 0);
  }

  function restored(me, id) {
    if (id === 'lift' || id === 'landing') return me.stair === 'done';
    if (id === 'weight') return me.stair === 'secured' || me.stair === 'done';
    return !!me.mere?.[id];
  }

  function interaction(p, sites) {
    let best = null,
      range = 3;
    for (const site of sites) {
      const d = distance(site, p);
      if (d <= range) {
        best = site;
        range = d;
      }
    }
    return best;
  }

  function direction(x, z, yaw) {
    const length = Math.max(1, Math.hypot(x, z));
    const cos = Math.cos(yaw) / length,
      sin = Math.sin(yaw) / length;
    return { x: clamp(x * cos - z * sin, -1, 1), z: clamp(x * sin + z * cos, -1, 1) };
  }

  // Movement uses the exact bearing, independently of the camera's shoulder
  // offset. Ease the last (at most 250 ms) step so holding forward never
  // passes through a peaceful target and flips the view through 180 degrees.
  function lockedDirection(x, z, me, target, space, walk) {
    const gap = distance(me, target);
    const yaw = Math.atan2(target.x - me.x, me.z - target.z);
    if (z < 0) z = Math.max(z, -Math.max(0, gap - space) / (0.25 * (walk ? 1.65 : 6)));
    return direction(x, z, yaw);
  }

  return {
    lockedDirection,
    distance,
    clamp,
    woodland,
    ground,
    pathX,
    trackPoint,
    freightZ,
    trackDistance,
    inside,
    perimeter,
    touches,
    free,
    clearLine,
    walk,
    stride,
    interaction,
    restored,
    direction
  };
});
