// Horizontal metres. X points east, Z points south. Shared by the simulation and camera.
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory();
  else root.BellwardField = factory();
})(globalThis, function () {
  'use strict';

  const targetRange = 24;
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function smooth(t) {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Metres from the foundry court. The western and northern timber spans
  // occupy their full lengths on the chart, even though the server crosses
  // them in one step. The inn has no public position.
  const origins = {
    city: [0, 0],
    rookfast: [0, -894],
    court: [16, -894],
    nest: [-86, -375],
    downs: [0, -108],
    stair: [-169, -108],
    rise: [0, -250],
    wood: [0, -375],
    mere: [0, -532],
    rush: [0, -633],
    scar: [0, -721],
    mead: [0, -809]
  };
  const landmarks = {
    keep: [16, -894],
    gate: [0, -853],
    needles: [-155, -1660],
    tower: [-8, -22]
  };
  // The same banks cut the terrain and ink the atlas. Each section gives
  // southing, west bank and east bank, from the ice to Ossa's tidal flats.
  const weir = [
    [-1660, -155, -155],
    [-1520, -47, -34],
    [-1340, 114, 128],
    [-1240, 95, 114],
    [-1160, 142, 158],
    [-1050, 88, 113],
    [-973, 103, 131],
    [-922, 57, 97],
    [-885, 42, 109],
    [-839, 53, 187],
    [-748, 61, 281],
    [-690, 48, 274],
    [-610, 37, 320],
    [-521, 32, 233],
    [-448, 64, 212],
    [-365, 65, 104],
    [-285, 78, 112],
    [-207, 86, 118],
    [-108, 80, 108],
    [-54, 64, 88],
    [0, 43, 68],
    [96, 88, 122],
    [153, 136, 169],
    [239, 253, 291],
    [310, 284, 341]
  ];
  function banks(z) {
    const i = weir.findIndex(([v]) => v > z);
    if (i < 1) return null;
    const a = weir[i - 1],
      b = weir[i];
    const t = (z - a[0]) / (b[0] - a[0]);
    // Bow the banks a few metres at a time between the surveyed stations.
    const current = Math.min((b[0] - a[0]) / 22, 3) * Math.sin(2 * Math.PI * t);
    return [a[1] + t * (b[1] - a[1]) + current, a[2] + t * (b[2] - a[2]) + current];
  }
  const chart = { left: -2200, top: -2070, width: 4400, height: 3460 };

  // Seven east-going spans. Use both ends for the chart and the abutments.
  const arches = {
    start: [landmarks.keep[0] + 19, landmarks.keep[1] + 9],
    span: 12,
    count: 7
  };
  arches.end = [arches.start[0] + arches.span * arches.count, arches.start[1]];
  const worldPoint = (id, x, z) => [origins[id][0] + x, origins[id][1] + z];
  const project = (id, [x, z]) => [x - origins[id][0], z - origins[id][1]];

  function edge(outline, x, z) {
    if (inside(outline, x, z)) return 0;
    let d = Infinity;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const [ax, az] = outline[j],
        [bx, bz] = outline[i];
      const dx = bx - ax,
        dz = bz - az;
      const k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
      d = Math.min(d, (x - ax - dx * k) ** 2 + (z - az - dz * k) ** 2);
    }
    return Math.sqrt(d);
  }

  // Select the distant model if the keep is within view of the field.
  // The inner wood and the southern shore are separated by the causeway.
  function seesKeep(id, outline) {
    if (!origins[id] || id === 'court') return false;
    const [x, z] = project(id, landmarks.keep);
    return edge(outline, x, z) <= 395;
  }

  // Distance along the city road from the north end of Glassmere. The
  // grade, track, grass and air run continuously through three fields.
  const northRoad = (id) => id === 'rush' || id === 'scar' || id === 'mead';
  const mile = (id, z) => origins.mere[1] - 57 - (origins[id][1] + z);
  const dryLand = (id, z) => smooth((mile(id, z) - 8) / 157);

  function way(d) {
    const curve = 4.1 * Math.sin((d * Math.PI) / 44) * Math.cos((d - 9) / 41);
    if (d >= 14) return curve * (1 - smooth((d - 222) / 23));
    const shore = pathX('mere', -57 - d);
    return shore + smooth((d - 6) / 8) * (curve - shore);
  }

  function highRoad(x, d) {
    const bank = smooth((d - 11) / 78);
    const climb = smooth((d - 77) / 126);
    const meadow = smooth((d - 192) / 61);
    const slope = 0.43 + 3.04 * bank + 9.03 * climb + meadow;
    const roll = 0.55 * Math.sin(d / 9 + x / 14) + 0.36 * Math.cos((x - d) / 6);
    const knoll = Math.exp(-(((x + 21) / 17) ** 2 + ((d - 141) / 30) ** 2));
    const edge = smooth((Math.abs(x - way(d)) - 1) / 7);
    const shelf = (1 - bank) * Math.min(1.08, Math.max(-1.3, (x - 5) * 0.088));
    let y = slope + (roll * (0.52 + bank * 0.78) + 4.9 * knoll - edge * shelf) * (1 - meadow);
    // A pair of reed-fringed eel pools, one on either side of the causeway.
    // Keep the east flats shallow enough to see the feet of a wading crab.
    if (d < 72) {
      const bay = Math.min(Math.hypot((x + 22) / 12, (d - 28) / 13), Math.hypot((x - 24) / 14, (d - 52) / 15));
      y -= (y + 0.22) * (1 - smooth((bay - 0.36) / 0.72));
      if (y < 0) y = 0.16 * Math.tanh(y / 0.16);
    }
    if (d >= 21) return y;
    const shore = relief('mere', x, -57 - d);
    return shore + smooth((d - 6) / 15) * (y - shore);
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
    if (id === 'city' || id === 'room' || id === 'court') return 0;
    if (id === 'rookfast') return 13.5;
    if (id === 'nest') {
      const inside = -1.4 + 0.5 * Math.cos(x / 6) + 0.38 * Math.sin(z / 4);
      return inside + smooth((x - 19) / 10) * (relief('wood', x - 86, z) - inside);
    }
    if (northRoad(id)) return highRoad(x, mile(id, z));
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
    if (id === 'city' || id === 'room' || id === 'court') return 0;
    if (northRoad(id)) return way(mile(id, z));
    if (id === 'rise') return blendRise(0, z, -2.65 * Math.sin(z / 11), (field, x, v) => pathX(field, v));
    if (id === 'mere') return 6 * Math.sin((z - 55) * 0.059) - 2.1 * Math.cos(z / 7);
    if (id === 'wood') return 3.5 * Math.sin((z * Math.PI) / 59) * Math.cos(z / 10);
    return (
      5.8 * Math.sin(((z + 1) * Math.PI) / 75) * Math.cos((z - 35) / 14) - 2.4 * Math.exp(-((z - 65) ** 2) / 45)
    );
  }

  function trackPoint(id, t) {
    if (id === 'nest') return [t, 0];
    if (id === 'stair') return [t, 2.4 * Math.sin((t - 60) / 10) - 0.68 * Math.max(0, -t - 27)];
    return [pathX(id, t), t];
  }

  // The freight lane bends north of the old fold on its way to the bridge.
  function freightZ(x) {
    return -2.4 * Math.exp(-(((x + 37) / 10) ** 2)) + 0.65 * Math.sin(x * 0.18);
  }

  function trackDistance(id, x, z) {
    if (id === 'nest') return Math.abs(z);
    if (id === 'wood' && x < -10) return Math.min(Math.abs(z), Math.abs(x - pathX(id, z)));
    if (id === 'rookfast') {
      const lane = Math.max(Math.abs(x - 8) - 35, Math.abs(z + 2.5) - 23.5);
      return Math.min(Math.abs(lane), Math.hypot(x, Math.min(0, z - 21)));
    }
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
    if (id === 'net') return me.net === 'raised' || me.net === 'done';
    if (id === 'rope') return me.signal === 'rung' || me.signal === 'done';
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
    // A courier up against the bars can still speak to the sentry if the
    // sentry is within the normal conversation radius. Never talk remotely.
    if (best?.guard)
      return sites.find((s) => s.kind === 'npc' && s.name === best.guard && distance(s, p) <= 3) || best;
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
    targetRange,
    distance,
    clamp,
    woodland,
    origins,
    landmarks,
    banks,
    weir,
    chart,
    arches,
    worldPoint,
    project,
    seesKeep,
    edge,
    northRoad,
    mile,
    dryLand,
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
