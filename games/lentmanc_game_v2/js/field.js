'use strict';

(function expose(root) {
  const story = root.AdventureStory || require('./story');
  const radius = 25;
  const layout = {
    wood: [
      ['tower', -16, -16],
      ['mill', 19, -15],
      ['fence', -6, 13],
      ['fence', 6, 11],
      ['fence', 10, 11],
      ['fence', -10, 13],
      ['log', -5, 6],
      ['rock', 12, -6],
    ],
    willow: [
      ['ruin', -9, 7],
      ['ruin', 9, 11],
      ['ruin', -13, -2],
      ['ruin', 13, -7],
      ['house', -9, -11],
      ['tower', 18, -16],
      ['fire', -10, 9],
      ['fire', 9, 9],
      ['cart', 6, -6],
    ],
    green: [
      ['house', -12, 12],
      ['house', 11, 6],
      ['house', -10, -9],
      ['tower', 14, -13],
      ['mill', -18, 0],
      ['cart', -7, 12],
    ],
    ash: [
      ['mill', -10, -7],
      ['house', 12, -11],
      ['ruin', -13, 9],
      ['ruin', 12, 12],
      ['fire', -10, 10],
      ['fire', 12, 10],
      ['tower', 17, -4],
    ],
    cinder: [
      ['rock', -11, 10],
      ['rock', 9, 6],
      ['rock', -9, -8],
      ['rock', 15, -13],
      ['rock', -15, -16],
      ['rock', 5, -18],
      ['rock', -14, 0],
    ],
    city: [
      ['tower', -7, -14],
      ['tower', 15, -15],
      ['house', -14, 11],
      ['house', 14, 11],
      ['house', -13, -8],
      ['house', 14, -8],
      ['cart', -7, 12],
    ],
    frost: [
      ['rock', 14, -12],
      ['rock', -13, -13],
      ['rock', 10, 12],
      ['rock', -12, 13],
    ],
    veyra: [
      ['tower', 13, -11],
      ['tower', -14, -5],
      ['house', 12, 9],
      ['house', -14, 11],
    ],
  };
  function random(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  function terrain(zone, x, z) {
    if (zone === 'city') return 0;
    if (zone === 'green' || zone === 'ash' || zone === 'cinder') {
      return Math.min(1, Math.max(0, (Math.abs(z - 2) - 4) / 5)) * (0.35 + 0.3 * Math.cos(0.4 * x));
    }
    const slope = zone === 'wood' ? 1.5 : 0.55;
    return (
      slope *
      (0.42 * Math.sin(x * 0.26 + z * 0.15) +
        0.35 * Math.cos(z * 0.34) +
        0.21 * Math.sin(x * 0.44 - z * 0.25) -
        (zone === 'wood' ? -0.048 : 0.035) * z)
    );
  }
  const pathX = (zone, z) =>
    ['city', 'ash', 'green', 'cinder'].includes(zone) ? 0 : 2.4 * Math.sin((z - 18) * 0.28);
  const hasRiver = (zone) => ['green', 'ash', 'cinder'].includes(zone);
  function build(facts) {
    const { zone } = facts;
    const sites = story.sites(facts);
    const rand = random(zone.charCodeAt(0) * 67 + zone.length);
    const props = [];
    const barriers = [];
    const buckets = new Map();
    const cell = (x, z) => Math.floor(x / 4) * 100 + Math.floor(z / 4);
    function block(x, z, w, d, h) {
      const b = { x, z, w, d, h };
      barriers.push(b);
      for (let a = Math.floor((x - w - 0.4) / 4); a <= Math.floor((x + w + 0.4) / 4); a++) {
        for (let c = Math.floor((z - d - 0.4) / 4); c <= Math.floor((z + d + 0.4) / 4); c++) {
          const key = a * 100 + c;
          if (!buckets.has(key)) buckets.set(key, []);
          buckets.get(key).push(b);
        }
      }
    }
    function add(kind, x, z, size = 1) {
      props.push({ kind, x, z, size });
      const [w, d, h] = {
        house: [3.15, 2.65, 6],
        ruin: [3.15, 2.65, 2],
        tower: [2.8, 2.8, 10],
        mill: [2.8, 2.8, 9],
        rock: [1.35, 1.1, 2],
        fence: [2.12, 0.2, 1],
        log: [1.7, 0.44, 0.6],
        tree: [0.27, 0.27, 6],
        fire: [0.45, 0.45, 0.4],
        cart: [1.1, 0.75, 1.2],
      }[kind];
      block(x, z, w * size, d * size, h * size);
    }
    for (const [kind, x, z] of layout[zone]) {
      add(kind === 'house' && zone !== facts.first && ['green', 'ash'].includes(zone) ? 'ruin' : kind, x, z);
    }
    if (zone === 'ash') block(-10, -3.4, 1.1, 1.14, 1.3); // Mill steps and rail
    if (hasRiver(zone)) {
      for (const sign of [-1, 1]) block(16 * sign, 2, 14, 2.25, 0);
      for (const sign of [-1, 1]) block(2 * sign, 2, 0.11, 2.8, 1);
    }
    const gates = [];
    if (['city', 'frost', 'willow'].includes(zone)) {
      const dz = { city: 0, frost: 2, willow: -18 }[zone];
      const half = zone === 'willow' ? 3.6 : 5.5;
      for (const sign of [-1, 1]) {
        const point = sites.find((s) => s.z === dz && Math.sign(s.x) === sign);
        gates.push({ x: sign * 7, z: dz, point, half });
        for (const side of [-1, 1]) block(sign * 7, dz + (side * (half + 1.5)) / 2, 0.28, (half - 1.5) / 2, 2);
        if (point.locked) block(sign * 7, dz, 0.28, 1.5, 2);
        // Solid side walls enclose each wing. There is only one entrance.
        for (const side of [-1, 1]) block(sign * 16, dz + side * half, 9.3, 0.25, 2);
      }
    }
    const blocked = (x, z, pad = 0.32, height = 0) =>
      (pad > 0.4 ? barriers : buckets.get(cell(x, z)) || []).some(
        (b) => b.h >= height && Math.abs(x - b.x) < b.w + pad && Math.abs(z - b.z) < b.d + pad
      );
    for (const p of sites) {
      if (p.kind !== 'cap') block(p.x, p.z, 0.43, 0.43, 1.4);
    }
    const circle = { willow: [7, -1], cinder: [0, -12], frost: [0, -15], veyra: [0, -19], city: [0, -19] }[zone];
    if (circle) block(...circle, 1.25, 1.25, 4);
    const barren = ['cinder', 'frost'].includes(zone);
    for (let i = 0; i < (zone === 'wood' ? 180 : 85); i++) {
      const x = rand() * 64 - 32,
        z = rand() * 64 - 32;
      const r = Math.hypot(x, z);
      if (zone === 'willow' && z < -14 && Math.abs(x) < 14) continue;
      if (zone === 'wood' && Math.abs(x) < 4.5 - z * 0.12 && z < 3) continue;
      if (
        r > 32 ||
        (r < 23 &&
          (barren ||
            zone === 'city' ||
            Math.abs(x - pathX(zone, z)) < 4 ||
            blocked(x, z, 2.3) ||
            sites.some((p) => Math.hypot(x - p.x, z - p.z) < 3.4) ||
            (Math.abs(x) < 5 && z > 8)))
      )
        continue;
      if (hasRiver(zone) && Math.abs(z - 2) < 4) continue;
      if (r > 23 && sites.some((p) => Math.hypot(x - p.x, z - p.z) < 3)) continue;
      add(barren ? 'rock' : 'tree', x, z, 0.72 + rand() * 0.68);
    }
    const free = (x, z) => Math.hypot(x, z) < radius && !blocked(x, z);
    // Test the whole segment, including slight grazes between animation frames.
    // Separating axes are X, Z, and the normal of the segment. A straight
    // segment whose endpoints share a grid cell stays within that cell.
    const clearSegment = (x, z, u, v, pad, height) => {
      const candidates = cell(x, z) === cell(u, v) ? buckets.get(cell(x, z)) || [] : barriers;
      const dx = (u - x) / 2,
        dz = (v - z) / 2;
      const ax = Math.abs(dx),
        az = Math.abs(dz);
      for (const b of candidates) {
        if (b.h < height) continue;
        const w = b.w + pad,
          d = b.d + pad;
        const offsetX = x + dx - b.x,
          offsetZ = z + dz - b.z;
        if (Math.abs(offsetX) >= w + ax || Math.abs(offsetZ) >= d + az) continue;
        if ((ax || az) && Math.abs(offsetX * dz - offsetZ * dx) >= w * az + d * ax) continue;
        return false;
      }
      return true;
    };
    const visible = (x, z, u, v, height = 1.5) => clearSegment(x, z, u, v, 0, height);
    const clear = (x, z, u, v) => clearSegment(x, z, u, v, 0.32, 0);
    return { props, barriers, gates, free, blocked, visible, clear, circle, sites, zone };
  }

  // Half-metre navigation lattice. Smooth the path using the same footprint as walking.
  function route(field, x, z, u, v, reach = 1.45) {
    const { clear } = field;
    if (reach < 1 && field.free(u, v) && clear(x, z, u, v)) return [[u, v]];
    const queue = [{ x, z }],
      seen = new Set();
    const neighbours = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ];
    for (let i = 0; i < queue.length; i++) {
      let pt = queue[i];
      if (Math.hypot(pt.x - u, pt.z - v) <= reach && field.visible(pt.x, pt.z, u, v)) {
        const path = [];
        while (pt.parent) {
          path.unshift(pt);
          let prior = pt.parent;
          while (prior.parent && clear(pt.x, pt.z, prior.parent.x, prior.parent.z)) prior = prior.parent;
          pt = prior;
        }
        return path.map((p) => [p.x, p.z]);
      }
      for (const [dx, dz] of neighbours) {
        const a = Math.round(pt.x * 2) / 2 + dx / 2,
          b = Math.round(pt.z * 2) / 2 + dz / 2;
        const key = a * 256 + b;
        if (seen.has(key) || !field.free(a, b) || !clear(pt.x, pt.z, a, b)) continue;
        seen.add(key);
        queue.push({ x: a, z: b, parent: pt });
      }
    }
    return null;
  }
  const api = { build, terrain, pathX, hasRiver, route, random, radius };
  if (typeof module !== 'undefined') module.exports = api;
  else root.AdventureField = api;
})(globalThis);
