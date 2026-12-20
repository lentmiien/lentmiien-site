export const STAGES = [
  { id: 'pier', name: 'Sunny Pier', unlock: 0, horizon: 0xc5f9ff, sky: 0x269bff },
  { id: 'dunes', name: 'Dino Dunes', unlock: 0, horizon: 0xffecac, sky: 0xff805d },
  { id: 'frost', name: 'Frost Peak', unlock: 100000, horizon: 0xe5fcff, sky: 0x6566ed },
  { id: 'cosmos', name: 'Cosmic Loop', unlock: 500000, horizon: 0x8542bc, sky: 0x100748 },
  { id: 'blossom', name: 'Blossom Bay', unlock: 5000000, horizon: 0xffe2dc, sky: 0xd870bf },
  { id: 'lava', name: 'Lava Lagoon', unlock: 25000000, horizon: 0xff7845, sky: 0x411f64 },
  { id: 'castle', name: 'Sky Castle', unlock: 100000000, horizon: 0xfffae3, sky: 0x3e9bff },
];

const TAU = 2 * Math.PI;
const gifts = ['rocket', 'spring', 'magnet', 'gold', 'pulse'];
const toys = ['pins', 'crate', 'ball', 'crate', 'ball', 'pins', 'ball'];

// Sample the same routes to place the toys and to draw the road and radar.
function straight(angle) {
  return {
    width: 24, count: 22,
    point: t => [(300 * t - 150) * Math.sin(angle), (300 * t - 150) * Math.cos(angle)],
  };
}

function circuit(width, count, atAngle) {
  return { width, count, loop: true, point: t => atAngle(t * TAU) };
}

function ring(radius, waves = 0, x = 0, width = 20) {
  return circuit(width, Math.round(radius * 0.49), a => {
    const r = radius + 8 * Math.sin(waves * a);
    return [x + r * Math.cos(a), r * Math.sin(a)];
  });
}

export function roads(stage) {
  const start = straight(0);
  switch (stage) {
    case 'dunes':
      // Two touching bowls with a fast outer loop.
      return [start, ring(57, 0, -57), ring(57, 0, 57), ring(124),
        circuit(16, 42, a => [78 * Math.cos(a), 89 * Math.sin(a)])];
    case 'frost':
      // Six spokes and a scalloped outer edge.
      return [start, straight(TAU / 6), straight(-TAU / 6), ring(118, 6), ring(61)];
    case 'cosmos':
      // Intersecting orbital paths.
      return [start, ...[0, TAU / 3, -TAU / 3].map(tilt => circuit(19, 49, a => {
        const x = 127 * Math.cos(a), z = 55 * Math.sin(a);
        return [x * Math.cos(tilt) - z * Math.sin(tilt), x * Math.sin(tilt) + z * Math.cos(tilt)];
      }))];
    case 'blossom':
      // Four petals meeting at the centre, with an outer promenade.
      return [start, ring(126), ...[0, 1, 2, 3].map(i => {
        const tilt = (i + 0.5) * TAU / 4;
        return circuit(17, 26, a => {
          const x = 55 * (1 + Math.cos(a)), z = 36 * Math.sin(a);
          return [x * Math.cos(tilt) - z * Math.sin(tilt), x * Math.sin(tilt) + z * Math.cos(tilt)];
        });
      })];
    case 'lava':
      // A triangular crater rim and a slalom between the two jump lanes.
      return [start, ring(50), circuit(21, 62, a => {
        const r = 104 + 20 * Math.sin(3 * a);
        return [r * Math.cos(a), r * Math.sin(a)];
      }), circuit(16, 50, a => [102 * Math.cos(a), 45 * Math.sin(2 * a)])];
    case 'castle':
      // A winding ribbon inside the crown, with two diagonal shortcuts.
      return [start, straight(0.83), straight(-0.83), ring(108, 8), ring(78),
        circuit(17, 48, a => [37 * Math.sin(3 * a), 116 * Math.cos(a)])];
    default:
      return [ring(65, 4, 0, 16), ring(110, 0, 0, 24), straight(Math.PI / 2), start];
  }
}

export function rampCoords(r, p) {
  const dx = p.x - r.x, dz = p.z - r.z;
  return {
    along: dx * Math.sin(r.heading) + dz * Math.cos(r.heading),
    side: dx * Math.cos(r.heading) - dz * Math.sin(r.heading),
  };
}

function placeRamps(stage, ramp) {
  if (stage === 'dunes') {
    ramp(0, 21, 0);
    for (const sign of [-1, 1]) {
      ramp(sign * 57, 57, -sign * TAU / 4);
      ramp(sign * 57, -57, sign * TAU / 4);
      ramp(sign * 118, 0, sign > 0 ? 0 : Math.PI);
    }
  } else if (stage === 'frost') {
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6;
      const r = i % 2 ? 94 : 37;
      ramp(r * Math.sin(a), r * Math.cos(a), i % 2 ? a + Math.PI : a);
      ramp(61 * Math.cos(a), 61 * Math.sin(a), -a);
    }
  } else if (stage === 'cosmos') {
    ramp(0, 0, 0);
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6;
      ramp(122 * Math.cos(a), 122 * Math.sin(a), -a);
      ramp(55 * Math.sin(a) + 19 * Math.cos(a), 55 * Math.cos(a) - 19 * Math.sin(a), a + TAU / 4);
    }
  } else if (stage === 'blossom') {
    ramp(0, 14, 0);
    for (let i = 0; i < 4; i++) {
      const a = TAU * i / 4;
      ramp(126 * Math.sin(a), 126 * Math.cos(a), a + TAU / 4);
      for (const side of [-1, 1]) {
        const b = a + side * 0.25;
        ramp(65 * Math.sin(b), 65 * Math.cos(b), a + side * 1.13);
      }
    }
  } else if (stage === 'lava') {
    ramp(0, -4, 0);
    for (const side of [-1, 1]) {
      ramp(side * 101, 2, Math.PI);
      ramp(side * 47, -6, 0);
      for (const z of [-44, 44]) ramp(side * 67, z, -side * TAU / 4);
      ramp(side * 91, 68, -side * 0.7);
    }
    ramp(0, -108, Math.PI);
  } else if (stage === 'castle') {
    ramp(0, 4, 0);
    for (let i = 0; i < 8; i++) {
      const a = TAU * i / 8;
      ramp(107 * Math.sin(a), 107 * Math.cos(a), a + TAU / 4);
      if (i % 2) ramp(43 * Math.sin(a), 43 * Math.cos(a), a);
    }
    ramp(0, -89, 0);
  } else {
    ramp(0, 3, 0);
    ramp(75, 0, -Math.PI / 2);
    ramp(-72, 0, Math.PI / 2);
    ramp(-46, -46, Math.PI * 0.75);
    ramp(46, 46, -Math.PI * 0.25);
    ramp(46, -46, Math.PI * 0.25);
    ramp(-46, 46, -Math.PI * 0.75);
    for (const a of [0.4, 0.4 + Math.PI]) {
      ramp(110 * Math.sin(a), 110 * Math.cos(a), a + Math.PI / 2);
    }
  }
}

function pierToys(place, next) {
  // A straight first drive demonstrates scoring, a rocket, a jump and a soft rebound.
  place(0, -41, 'crate');
  place(0, -27, 'gift', 'rocket');
  place(0, -14, 'pins');
  place(-6, -14, 'ball');
  place(6, -14, 'crate');
  place(0, 73, 'ball');
  place(0, 88, 'gift', 'magnet');
  place(0, 108, 'pins');
  place(0, 125, 'crate');
  for (const sign of [-1, 1]) {
    for (let i = 1; i <= 9; i++) {
      next(sign * i * 14, 0, i === 3 ? 'spring' : i === 7 ? 'rocket' : null);
    }
    for (const z of [-126, -105, -85, -31, 31, 50, 65, 96, 118]) next(sign * 7, z);
  }
  for (const z of [-124, -95, -77]) next(0, z, z === -95 ? 'spring' : null);
  // Follow both the wavy inside track and the outer circuit.
  for (const ring of [65, 110, 132, 41, 88]) {
    const n = Math.round(ring / 3.7);
    for (let i = 0; i < n; i++) {
      const a = 2 * Math.PI * (i + 0.43) / n;
      const r = ring === 65 ? 65 + 8 * Math.sin(4 * a) : ring;
      const x = r * Math.cos(a), z = r * Math.sin(a);
      if (Math.abs(x) < 10 || Math.abs(z) < 9) continue;
      next(x, z, i % 5 === 1 ? gifts[(Math.floor(i / 5) + ring) % gifts.length] : null);
      if (i % 3 === 1) next(x + 6 * Math.sin(a), z - 6 * Math.cos(a));
    }
  }
}

export function playground(stage = 'pier') {
  const ramps = [];
  const targets = [];
  placeRamps(stage, (x, z, heading) => {
    ramps.push({ x, z, heading, width: 13, length: 14, height: 4 });
  });
  function place(x, z, type, power = null) {
    const p = { x, z, type, power, active: true, respawn: 0 };
    if (Math.hypot(x, z) > 137 || Math.hypot(x, z + 55) < 9) return;
    if (targets.some(t => Math.hypot(t.x - x, t.z - z) < 5.6) || ramps.some(r => {
      const { along, side } = rampCoords(r, p);
      return along > -4 && along < r.length + 4 && Math.abs(side) < r.width / 2 + 3;
    })) return;
    targets.push(p);
  }
  function next(x, z, gift) {
    if (gift) place(x, z, 'gift', gift);
    else place(x, z, toys[targets.length % toys.length]);
  }

  if (stage === 'pier') {
    pierToys(place, next);
  } else {
    next(0, -42);
    const firstGift = { dunes: 'gold', frost: 'spring', cosmos: 'pulse', blossom: 'magnet', lava: 'rocket', castle: 'spring' };
    next(0, -28, firstGift[stage]);
    next(0, -14);
    let gift = 0;
    for (const { point, count } of roads(stage)) {
      for (let i = 0; i < count; i++) {
        const [x, z] = point((i + 0.5) / count);
        if (Math.abs(x) < 8 && z < -8 && z > -63) continue;
        next(x, z, i % 6 === 2 ? gifts[gift++ % gifts.length] : null);
        if (i % 3 === 0) {
          next(x - 6, z - 3);
          next(x + 6, z + 3);
        }
      }
    }
  }
  return { ramps, targets };
}
