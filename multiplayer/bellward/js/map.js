import './field.js';

const { trackPoint, freightZ, ground, clamp, distance, restored } = globalThis.BellwardField;
const tau = 2 * Math.PI;

function ink() {
  const style = getComputedStyle(document.documentElement);
  return Object.fromEntries(
    [
      'bg',
      'surface-2',
      'surface-3',
      'divider',
      'text',
      'text-secondary',
      'text-muted',
      'accent',
      'accent-tint',
      'success',
      'warning',
      'info',
      'coral'
    ].map((k) => [k, style.getPropertyValue('--' + k).trim()])
  );
}

function path(ctx, points) {
  ctx.beginPath();
  for (const [x, z] of points) ctx.lineTo(x, z);
}

function line(ctx, points, colour, width) {
  path(ctx, points);
  ctx.lineWidth = width;
  ctx.strokeStyle = colour;
  ctx.stroke();
}

function disc(ctx, x, z, r, colour) {
  ctx.beginPath();
  ctx.arc(x, z, r, 0, tau);
  ctx.fillStyle = colour;
  ctx.fill();
}

function diamond(ctx, x, z, r, colour) {
  path(ctx, [
    [x, z - r],
    [x + r, z],
    [x, z + r],
    [x - r, z]
  ]);
  ctx.fillStyle = colour;
  ctx.fill();
}

// Interpolate true contour heights. A pair of triangles per cell removes
// ambiguity at saddles. All coordinates here are horizontal field metres.
function contours(ctx, field, extent, k, colours) {
  const grid = [];
  for (let z = -extent; z <= extent; z += 1) {
    const row = [];
    for (let x = -extent; x <= extent; x += 1) row.push({ x, z, h: ground(field, x, z) });
    grid.push(row);
  }
  const bands = new Map();
  function triangle(a, b, c) {
    const lo = Math.ceil(Math.min(a.h, b.h, c.h)),
      hi = Math.max(a.h, b.h, c.h);
    for (let h = lo; h < hi; h++) {
      if (!bands.has(h)) bands.set(h, new Path2D());
      const trace = bands.get(h);
      let first = true;
      const edge = (from, to) => {
        if (from.h > h === to.h > h) return;
        const t = (h - from.h) / (to.h - from.h);
        const x = from.x + t * (to.x - from.x),
          z = from.z + t * (to.z - from.z);
        if (first) trace.moveTo(x, z);
        else trace.lineTo(x, z);
        first = false;
      };
      edge(a, b);
      edge(b, c);
      edge(c, a);
    }
  }
  for (let j = 1; j < grid.length; j++)
    for (let i = 1; i < grid[j].length; i++) {
      const a = grid[j - 1][i - 1],
        b = grid[j - 1][i],
        c = grid[j][i - 1],
        d = grid[j][i];
      triangle(a, b, c);
      triangle(b, c, d);
    }
  ctx.save();
  for (const [height, trace] of bands) {
    ctx.globalAlpha = height % 5 === 0 ? 0.4 : 0.2;
    ctx.strokeStyle = colours['text-muted'];
    ctx.lineWidth = (height % 5 === 0 ? 2.4 : 1.6) / k;
    ctx.stroke(trace);
  }
  ctx.restore();
}

function survey(id, zone, width, palette) {
  const paper = document.createElement('canvas');
  paper.width = paper.height = width;
  const ctx = paper.getContext('2d');
  const extent = zone.outline.reduce((max, [x, z]) => Math.max(max, Math.abs(x), Math.abs(z)), 0);
  const centre = width / 2,
    k = (centre - 76) / extent;
  const X = (x) => centre + k * x;
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, width);
  ctx.save();
  ctx.translate(centre, centre);
  ctx.scale(k, k);
  ctx.lineJoin = ctx.lineCap = 'round';
  const paperTint = ctx.createLinearGradient(0, -extent, 0, extent);
  paperTint.addColorStop(0, palette['surface-3']);
  paperTint.addColorStop(1, palette['surface-2']);
  path(ctx, zone.outline);
  ctx.closePath();
  ctx.fillStyle = paperTint;
  ctx.fill();
  ctx.lineWidth = 5 / k;
  ctx.strokeStyle = palette['text-muted'];
  ctx.stroke();
  ctx.clip();

  // Square survey grid and elevation lines are cached with the static ink.
  for (let n = -Math.floor(extent / 10) * 10; n <= extent; n += 10) {
    line(
      ctx,
      [
        [n, -extent],
        [n, extent]
      ],
      palette.divider,
      1.1 / k
    );
    line(
      ctx,
      [
        [-extent, n],
        [extent, n]
      ],
      palette.divider,
      1.1 / k
    );
  }
  if (id !== 'city' && !zone.private) contours(ctx, id, extent, k, palette);
  function track(points, w) {
    line(ctx, points, palette.bg, w + 3 / k);
    line(ctx, points, palette['accent-tint'], w);
    ctx.setLineDash([7 / k, 8 / k]);
    line(ctx, points, palette.accent, 2.7 / k);
    ctx.setLineDash([]);
  }
  for (const street of zone.streets || []) track(street, 3);
  if (id === 'wood')
    track(
      [
        [-54, 0],
        [0, 0]
      ],
      2.3
    );
  if (!zone.private && !zone.interior && id !== 'rookfast')
    track(
      Array.from({ length: extent * 2 + 1 }, (_, i) => trackPoint(id, i - extent)).filter(
        ([x]) => id !== 'stair' || x >= -48
      ),
      id === 'city' ? 3.1 : 2.7
    );
  if (id === 'city')
    track(
      [
        [0, -8],
        [10, -8],
        [15, -5],
        [17, 0],
        [33, 0]
      ],
      1.6
    );
  if (id === 'downs')
    track(
      Array.from({ length: 72 }, (_, i) => [-i, freightZ(-i)]),
      2.3
    );
  if (id === 'rookfast') {
    path(
      ctx,
      zone.solids.filter((o) => o.kind === 'turret').map((o) => [o.x, o.z])
    );
    ctx.closePath();
    ctx.fillStyle = palette['surface-3'];
    ctx.fill();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2 / k;
    ctx.stroke();
  }
  for (const o of zone.solids) {
    if (o.kind === 'curtain' || o.kind === 'parapet') continue;
    const { x, z, kind } = o;
    if (o.radius) {
      const tree = kind === 'oak' || kind === 'pine';
      const radius = tree ? Math.max(o.radius * 2.3, 6 / k) : o.radius;
      disc(ctx, x, z, radius, palette.bg);
      if (tree) {
        ctx.globalAlpha = 0.43;
        disc(ctx, x, z, radius * 0.86, palette.success);
        ctx.globalAlpha = 1;
      } else {
        ctx.strokeStyle = kind === 'tower' ? palette['text-muted'] : palette.divider;
        ctx.lineWidth = 1.7 / k;
        ctx.stroke();
        if (kind === 'tower') disc(ctx, x, z, radius * 0.45, palette.divider);
      }
    } else {
      const { width: w, depth: d } = o;
      const a = x - w / 2,
        b = z - d / 2;
      ctx.fillStyle = palette.bg;
      ctx.fillRect(a, b, w, d);
      if (w > 1.3 && d > 1.3) {
        ctx.lineWidth = 1.5 / k;
        ctx.strokeStyle = palette['text-muted'];
        ctx.strokeRect(a, b, w, d);
        const roof =
          w > d
            ? [
                [a, b],
                [a + w * 0.28, z],
                [a + w * 0.72, z],
                [a + w, b + d]
              ]
            : [
                [a, b],
                [x, b + d * 0.28],
                [x, b + d * 0.72],
                [a + w, b + d]
              ];
        line(ctx, roof, palette.divider, 2.3 / k);
      }
    }
  }
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = palette.accent;
  ctx.font = 'bold 27px Georgia';
  ctx.fillText('N', 66, 46);
  diamond(ctx, 66, 85, 24, palette.divider);
  path(ctx, [
    [66, 54],
    [77, 100],
    [66, 89],
    [55, 100]
  ]);
  ctx.fillStyle = palette.accent;
  ctx.fill();
  const span = k * 10;
  line(
    ctx,
    [
      [42, width - 50],
      [42, width - 40],
      [42 + span, width - 40],
      [42 + span, width - 50]
    ],
    palette['text-secondary'],
    3
  );
  ctx.fillStyle = palette['text-secondary'];
  ctx.font = '500 22px system-ui';
  ctx.fillText('10 m', 42 + span / 2, width - 59);
  return { id, paper, X };
}

// Prefer a label above its landmark. In a crowd, move it to free space
// with a short leader, keeping the exact position of the symbol.
function labels(ctx, width, palette) {
  const occupied = [];
  function reserve(x, y, w = 10, h = w) {
    occupied.push({ x, y, w, h });
  }
  function label({ x, y, name, colour, below }) {
    ctx.font = '600 25px system-ui';
    const w = Math.ceil(ctx.measureText(name).width / 2) + 9;
    const h = 17;
    const sign = below ? 1 : -1;
    for (const [u, v] of [
      [0, 34],
      [0, -34],
      [w + 18, 0],
      [-w - 18, 0],
      [w, 32],
      [-w, 32],
      [w, -32],
      [-w, -32],
      [0, 68],
      [0, -68],
      [-w - 23, 67],
      [w + 23, 67],
      [-w - 23, -67],
      [w + 23, -67],
      [0, -102],
      [0, 102]
    ]) {
      const a = clamp(x + u, w + 8, width - w - 8),
        b = clamp(y + v * sign, h + 6, width - h - 6);
      if (occupied.some((t) => Math.abs(a - t.x) < w + t.w && Math.abs(b - t.y) < h + t.h)) continue;
      reserve(a, b, w, h);
      const dx = clamp(x, a - w + 6, a + w - 6) - x,
        dy = clamp(y, b - h + 4, b + h - 4) - y;
      const distance = Math.hypot(dx, dy);
      if (distance > 25)
        line(
          ctx,
          [
            [x + (14 * dx) / distance, y + (14 * dy) / distance],
            [x + dx, y + dy]
          ],
          palette['text-muted'],
          1.6
        );
      ctx.strokeStyle = palette.bg;
      ctx.lineWidth = 6;
      ctx.strokeText(name, a, b);
      ctx.fillStyle = colour;
      ctx.fillText(name, a, b);
      break;
    }
  }
  return { label, reserve };
}

export function fieldMap(canvas, catalog, rules) {
  const ctx = canvas.getContext('2d');
  const palette = ink();
  const size = canvas.width;
  const fallback = palette['text-muted'];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  let cache;
  return function draw({ me, party, enemies, people }, yaw) {
    const zone = catalog.zones[me.zone];
    if (cache?.id !== me.zone) cache = survey(me.zone, zone, size, palette);
    const { paper, X } = cache;
    ctx.drawImage(paper, 0, 0);
    const { label, reserve } = labels(ctx, size, palette);
    const names = [];
    reserve(66, 67, 41, 52);
    reserve(89, size - 63, 98, 46);
    reserve(X(me.x), X(me.z), 21, 22);
    function mark(o, name, colour, shape, below = false) {
      const x = X(o.x),
        y = X(o.z);
      reserve(x, y);
      if (name) names.push({ x, y, name, colour, below });
      switch (shape) {
        case 'predator': {
          const r = catalog.creatures[o.name].boss ? 17 : 10;
          path(ctx, [
            [x, y - r],
            [x + r, y + 0.7 * r],
            [x - r, y + 0.7 * r]
          ]);
          ctx.closePath();
          ctx.strokeStyle = palette.bg;
          ctx.lineWidth = 5;
          ctx.stroke();
          ctx.fillStyle = colour;
          ctx.fill();
          break;
        }
        case 'hare':
          disc(ctx, x, y, 10, palette.bg);
          disc(ctx, x, y, 8.5, colour);
          disc(ctx, x, y, 4.5, palette.bg);
          break;
        case 'vane':
          diamond(ctx, x, y, 17, palette.bg);
          diamond(ctx, x, y, 14, colour);
          diamond(ctx, x, y, 8, palette.bg);
          if (me.survey.heard.includes(o.id)) disc(ctx, x, y, 4, colour);
          break;
        case 'node':
          diamond(ctx, x, y, 13, palette.bg);
          diamond(ctx, x, y, 10, colour);
          break;
        case 'trail':
          diamond(ctx, x, y, 18, palette.bg);
          diamond(ctx, x, y, 14, colour);
          if (!o.to) {
            line(
              ctx,
              [
                [x - 5, y - 5],
                [x + 5, y + 5]
              ],
              palette.bg,
              3
            );
            line(
              ctx,
              [
                [x - 5, y + 5],
                [x + 5, y - 5]
              ],
              palette.bg,
              3
            );
          }
          break;
        default:
          disc(ctx, x, y, 12, palette.bg);
          disc(ctx, x, y, 9, colour);
      }
    }
    for (const s of zone.sites)
      if (s.kind === 'trail') mark(s, s.name, s.to ? palette.text : palette.warning, s.kind, s.z > 0);
    for (const s of zone.sites) {
      if (s.kind === 'mechanism') {
        const done = restored(me, s.id);
        mark(s, (done ? '✓ ' : '') + s.name, done ? palette.success : palette.accent, 'node');
      }
      if (['inn', 'exit', 'chest', 'door'].includes(s.kind))
        mark(s, s.name, palette.accent, 'node', s.kind === 'inn');
    }
    if (me.survey)
      for (const s of zone.sites)
        if (s.kind === 'vane') {
          const heard = me.survey.heard.includes(s.id);
          mark(s, (heard ? '✓ ' : '') + s.name, heard ? palette.success : palette.accent, s.kind);
        }
    if (me.zone === 'rookfast') mark({ x: 16, z: 0 }, 'Rookfast Keep', palette.text);
    for (const p of people)
      mark(
        p,
        p.name + (p.forge ? ' · Forge' : p.trainer ? ' · Jobs' : catalog.merchants[p.name] ? ' · Shop' : ''),
        palette.accent
      );
    for (const f of party)
      if (f.zone === me.zone && f.x !== undefined && f.id !== me.id)
        mark(f, '#' + f.id, palette.info, 'friend', true);
    const wildlife = new Set();
    for (const e of [...enemies].sort((a, b) => distance(me, a) - distance(me, b))) {
      const passive = rules.peaceful(catalog.creatures[e.name], me.level) && !e.focus;
      mark(
        e,
        wildlife.has(e.name) ? '' : (catalog.creatures[e.name].rare ? '★ ' : '') + e.name,
        passive ? fallback : palette.coral,
        passive ? 'hare' : 'predator'
      );
      wildlife.add(e.name);
    }
    for (const s of zone.sites) if (s.kind === 'node') mark(s, s.name, palette.success, s.kind, true);
    for (const name of names) label(name);
    ctx.save();
    ctx.translate(X(me.x), X(me.z));
    ctx.rotate(yaw);
    path(ctx, [
      [0, -22],
      [15, 16],
      [0, 8],
      [-15, 16]
    ]);
    ctx.closePath();
    ctx.strokeStyle = palette.bg;
    ctx.lineWidth = 7;
    ctx.fillStyle = palette.text;
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  };
}
