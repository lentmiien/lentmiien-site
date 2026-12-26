// Draw the same chart for the kit and the design book. No live player data
// is included. Keep the initial atlas separate from the detailed field plan.
const { readFileSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { chart, arches, origins, landmarks, trackPoint, worldPoint, seesKeep } = require('../js/field');
const zones = require('../../../services/bellward/fields');
const {
  cities,
  villages,
  coasts,
  pools,
  streams,
  forests,
  ranges,
  traveled,
  plan,
  randomFrom
} = require('./atlas-data.cjs');

const cream = '#fff1cb',
  gold = '#fac06b',
  teal = '#83cbc3',
  ink = '#14272a';
const mint = '#c2e4cf',
  dim = '#90aba3';
const points = (line) => line.map((pair) => pair.map((value) => +value.toFixed(1)).join(',')).join(' ');
const poly = (shape) => 'M' + points(shape) + 'Z';
const esc = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;');
let art, bounds;
function add(line) {
  art.push(line);
}
function line(coords, colour, weight, more = '') {
  add(`<polyline points="${points(coords)}" fill="none" stroke="${colour}" stroke-width="${weight}" ${more}/>`);
}
function label(x, z, body, size, colour = cream, anchor = 'middle', flags = '') {
  add(
    `<text x="${x}" y="${z}" text-anchor="${anchor}" font-size="${size}" fill="${colour}" ${flags}>${esc(body)}</text>`
  );
}
function icon(key, x, z, s = 1) {
  if (
    x < bounds.left - 120 ||
    x > bounds.left + bounds.width + 120 ||
    z < bounds.top - 120 ||
    z > bounds.top + bounds.height + 120
  )
    return;
  const scale = s === 1 ? '' : ' scale(' + s.toFixed(2) + ')';
  add(`<use xlink:href="#${key}" transform="translate(${Math.round(x)} ${Math.round(z)})${scale}"/>`);
}
const coast = coasts.map(poly).join('');
const inland = pools.map(poly).join('');
const fields = plan();
const defs = `<defs>
<linearGradient id="water" x1="0" y1="0" x2="0.35" y2="1">
  <stop stop-color="#163545"/><stop offset="0.44" stop-color="#0c2530"/><stop offset="1" stop-color="#15363c"/>
</linearGradient>
<linearGradient id="ground" x1="0" y1="0" x2=".18" y2="1">
  <stop stop-color="#79949a"/><stop offset=".14" stop-color="#566f71"/>
  <stop offset=".35" stop-color="#42615a"/><stop offset=".72" stop-color="#4e604d"/><stop offset="1" stop-color="#776648"/>
</linearGradient>
<radialGradient id="pinewood"><stop stop-color="#173e33"/><stop offset=".6" stop-color="#214839" stop-opacity=".8"/><stop offset="1" stop-color="#204737" stop-opacity="0"/></radialGradient>
<radialGradient id="rust"><stop stop-color="#94563a"/><stop offset="1" stop-color="#91583c" stop-opacity="0"/></radialGradient>
<pattern id="wave" patternUnits="userSpaceOnUse" width="147" height="91">
  <path d="M23 22q7 6 14 0q7 6 14 0m34 48q6 6 13 0q6 6 13 0" stroke="#83cbc3" fill="none" opacity=".16" stroke-width="1.6"/>
</pattern>
<pattern id="paper" patternUnits="userSpaceOnUse" width="19" height="26">
  <path d="M4 5l5 -2m8 3l-3 2M8 24l7 -3M2 13l4 1" stroke="#fbe5a1" opacity=".095"/>
</pattern>
<path id="shore" d="${coast}"/>
<clipPath id="banks"><use xlink:href="#shore"/></clipPath>
<path id="inland" d="${inland}"/>
<g id="peak">
  <path fill="#293f3c" d="M-48 9l39 -55l10 -12l15 25l27 32l-29 -5l-8 12l-15 -10l-13 7Z"/>
  <path fill="#a49b76" d="M-47 7l48 -65l-6 27l-17 21l-7 -4Z"/>
  <path fill="#dedcba" d="M-21 -29l22 -29l20 32l-17 -11l-4 9l-5 -7Z"/>
  <path fill="none" stroke="#938968" stroke-width="1.7" d="M8 -29l16 23m-20 -20l13 20m-17 -15l10 15M-6 -16l6 10"/>
</g>
<g id="fir">
  <path d="M-12 2L-5 -10L-9 -10L0 -29L9 -10L6 -10L13 1L2 0V6H-2V1Z" fill="#173c34"/>
  <path d="M-8 -10L0 -29L-1 -15ZM-10 0L-1 -16L-2 -5Z" fill="#6f9273"/>
</g>
<g id="city">
  <circle r="35" fill="#18343a" stroke="#e2c185" stroke-width="3"/>
  <circle r="29" fill="none" stroke="#6c7560" stroke-width="1.8"/>
  <path fill="#e8d3ac" d="M-21 15V-6H-10V-15H-6V-22H5V-13H11V-6H21V15H5V8A5 5 0 0 0-5 8V15Z"/>
  <path fill="#e9a967" d="M-25 -6l9 -13l10 13ZM6 -6l10 -13l9 13ZM-9 -20L0 -37L9 -20Z"/>
  <path fill="#354346" d="M-17 -2h3v8h-3ZM14 -2h3v8h-3ZM-2 -15h4v9h-4Z"/>
</g>
<g id="village">
  <circle r="13" fill="#193236" stroke="#f0e4c6" stroke-width="2.4"/>
  <path fill="#f3e7c8" d="M-7 6V-3L0 -9L7 -3V6H2V0H-2V6Z"/>
</g>
<path id="reserve" fill="#c1c7a3" opacity=".56" d="M0 -5L5 0L0 5L-5 0Z"/>
<g id="gate"><rect x="-8" y="-8" width="16" height="16" fill="#211f22" stroke="#ff996d" stroke-width="2.6" transform="rotate(45)"/>
  <path stroke="#ff996d" d="M-4 3L0 -3L4 3" stroke-width="3"/>
</g>
<g id="compass">
  <circle r="91" fill="#132d34" stroke="#cca964" stroke-width="2"/>
  <circle r="84" fill="none" stroke="#68817b" stroke-width="7" stroke-dasharray="1 6.33"/>
  <circle r="67" fill="none" stroke="#778775" stroke-width="1.7"/>
  ${Array.from(
    { length: 8 },
    (_, i) => `<g transform="rotate(${i * 45}) scale(${i % 2 ? 0.57 : 1})">
    <path fill="#eedbac" d="M0 -109L-18 0H0Z"/><path fill="#bc8647" d="M0 -109L18 0H0Z"/></g>`
  ).join('')}
  <circle r="11" stroke="#d7b979" fill="#1b3438" stroke-width="4"/>
  <text y="-125" text-anchor="middle" font-family="Georgia,serif" font-size="40" fill="#f9d599">N</text>
</g>
</defs>`;

function begin(frame, title, description, scale) {
  bounds = frame;
  const { left, top, width, height } = frame;
  art = [
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${left} ${top} ${width} ${height}" width="${width * scale}" height="${height * scale}" role="img" aria-labelledby="title desc">
<title id="title">${title}</title><desc id="desc">${description}</desc>
${defs}
<g font-family="DejaVu Sans, sans-serif" stroke-linejoin="round" stroke-linecap="round">
<rect x="${left}" y="${top}" width="${width}" height="${height}" fill="url(#water)"/>
<rect x="${left}" y="${top}" width="${width}" height="${height}" fill="url(#wave)"/>
<g stroke="#37616b" stroke-width="1.8" opacity=".6">`
  ];
  for (let x = -2000; x <= 2000; x += 250)
    line(
      [
        [x, top],
        [x, top + height]
      ],
      '#35616a',
      1
    );
  for (let z = -2000; z <= 1250; z += 250)
    line(
      [
        [left, z],
        [left + width, z]
      ],
      '#35616a',
      1
    );
  add(`</g><use xlink:href="#shore" stroke="#2e5861" stroke-width="45"/>
  <use xlink:href="#shore" stroke="#1f474f" stroke-width="41"/>
  <use xlink:href="#shore" stroke="#447475" stroke-width="21"/>
  <use xlink:href="#shore" stroke="#285459" stroke-width="17"/>
  <use xlink:href="#shore" stroke="#c0b78b" stroke-width="5" fill="url(#ground)"/>
  <g clip-path="url(#banks)">
  <ellipse cx="-857" cy="-310" rx="824" ry="550" fill="url(#rust)"/>
  <ellipse cx="1349" cy="-409" rx="584" ry="360" fill="url(#rust)"/>
  <use xlink:href="#shore" fill="url(#paper)"/>`);
  const random = randomFrom(721);
  for (const [x, z, rx, rz] of forests) {
    add(`<ellipse cx="${x}" cy="${z}" rx="${rx * 1.3}" ry="${rz * 1.3}" fill="url(#pinewood)"/>`);
    for (let i = 0; i < (rx * rz) / 445; i++) {
      const t = random() * Math.PI * 2,
        r = Math.sqrt(random());
      icon('fir', x + rx * Math.cos(t) * r, z + rz * Math.sin(t) * r, 0.56 + random() * 0.8);
    }
  }
  for (const [ax, az, cx, cz, bx, bz, n] of ranges) {
    const peaks = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const q = (a, c, b) => (1 - t) ** 2 * a + 2 * t * (1 - t) * c + t * t * b + (random() - 0.5) * 76;
      peaks.push([q(ax, cx, bx), q(az, cz, bz), 0.48 + random() * 0.84]);
    }
    for (const peak of peaks.sort((a, b) => a[1] - b[1])) icon('peak', ...peak);
  }
  icon('peak', landmarks.needles[0] - 32, landmarks.needles[1], 1.9);
  icon('peak', landmarks.needles[0] + 39, landmarks.needles[1] + 17, 1.63);
  for (const shape of streams) {
    line(shape, '#899e8b', 13);
    line(shape, '#2c6371', 9);
    line(shape, '#57919a', 3);
  }
  add(`<use xlink:href="#inland" fill="#265662" stroke="#91b39f" stroke-width="4"/>
    <use xlink:href="#inland" fill="url(#wave)"/></g>`);
}

function roads(detail) {
  // Overlays are direct translations of the live field polygons and tracks.
  for (const { id, outline, x, z } of traveled) {
    const home = id === 'city';
    add(
      `<path d="${poly(outline)}" fill="${home ? '#946143' : '#557254'}" stroke="${gold}" stroke-width="${detail ? 1.5 : 4}"/>`
    );
    if (!home) {
      const zone = zones[id];
      const ends = zone.sites.filter((s) => s.kind === 'trail');
      const a = Math.min(...ends.map((s) => s.z)),
        b = Math.max(...ends.map((s) => s.z));
      const path = [];
      const side = id === 'stair';
      for (let t = side ? -48 : a; t <= (side ? 60 : b); t += 1) {
        const [dx, dz] = trackPoint(id, t);
        path.push([x + dx, z + dz]);
      }
      line(path, '#433632', detail ? 4 : 14);
      line(path, gold, detail ? 2.2 : 9);
    }
    for (const exit of zones[id].sites.filter((s) => s.to && (s.nz < 0 || s.nx < 0))) {
      const u = x + exit.x,
        v = z + exit.z;
      if (exit.deckLength) {
        const deck = [
          [u, v],
          [u + exit.nx * exit.deckLength, v + exit.nz * exit.deckLength]
        ];
        line(deck, ink, detail ? 9 : 18);
        line(deck, cream, detail ? 6 : 12);
        if (detail) line(deck, ink, 4, 'stroke-dasharray="1 3"');
      }
      if (detail)
        line(
          [
            [u + exit.nz * 6, v - exit.nx * 6],
            [u - exit.nz * 6, v + exit.nx * 6]
          ],
          cream,
          2
        );
    }
  }
  for (const id of ['rookfast', 'nest']) {
    const points = zones[id].outline.map(([x, z]) => worldPoint(id, x, z));
    add(
      `<path d="${poly(points)}" fill="${id === 'nest' ? '#573133' : '#946143'}" stroke="${gold}" stroke-width="${detail ? 1.5 : 4}"/>`
    );
  }
  line([origins.wood, origins.nest], gold, detail ? 2 : 7);
  line([landmarks.gate, landmarks.keep], gold, detail ? 2 : 7);
  const [x, z] = origins.downs;
  line(
    [
      [x, z],
      [x - 71, z]
    ],
    gold,
    detail ? 2 : 8
  );
  line([arches.start, arches.end], ink, detail ? 7 : 13);
  line([arches.start, arches.end], cream, detail ? 4 : 7);
  line([arches.start, arches.end], ink, detail ? 4 : 7, 'stroke-dasharray="2 ' + (arches.span - 2) + '"');
  icon('gate', ...landmarks.gate, detail ? 0.82 : 1.8);
}

function frame(rect, weight) {
  for (const i of [11, 19]) {
    add(
      `<rect x="${rect.left + i * weight}" y="${rect.top + i * weight}" width="${rect.width - 2 * i * weight}" height="${rect.height - 2 * i * weight}" fill="none" stroke="#ceb37f" stroke-width="${(i === 11 ? 3 : 1) * weight}"/>`
    );
  }
}
const serif = 'font-family="Georgia,DejaVu Serif,serif"';
const halo = `paint-order="stroke" stroke="${ink}" stroke-width="8"`;
function finish(file) {
  const path = resolve(__dirname, file);
  const svg = [...art, '</g></svg>', ''].join('\n');
  if (process.argv.includes('--check')) {
    if (readFileSync(path, 'utf8').replaceAll('\r\n', '\n') !== svg)
      throw new Error('Chart changed. Rebuild with map-world.cjs and inspect both scales.');
  } else writeFileSync(path, svg);
}

function world() {
  begin(
    chart,
    'Bellward · The Sea of Hours',
    'North up. Amber marks the surveyed road, paper towns and faint diamonds the future world. Reach Rookfast in the north or Thornhush west of Stillwood.',
    1
  );
  for (const [name, x, z] of [
    ['T W I N   N E E D L E S', -162, -1803],
    ['W E S T   R E A C H', -1470, -714],
    ['T H E   E M B E R   H I L L S', -937, -431],
    ['F O U N D R Y   M A R C H', -380, 126],
    ['S U N K E N   V A L E', -421, 943],
    ['T H E   D A W N   C O A S T', 1423, -1057],
    ['F O X F I R E   W O O D', 1213, -264],
    ['W E S T   W I N D   I S L E S', -1793, 1119],
    ['M E R I D I A N', 1527, 675]
  ])
    label(x, z, name, 25, '#efe1bc', 'middle', `${serif} paint-order="stroke" stroke="#344342" stroke-width="5"`);
  add('<g transform="translate(581 61) rotate(-79)">');
  label(0, 0, 'S E A    O F    H O U R S', 56, teal, 'middle', serif);
  add('</g>');
  for (const [x, z, name] of [
    [-436, -499, 'Fox Lake'],
    [168, -581, 'The Weir'],
    [1211, -1154, 'Coldwater'],
    [1557, -252, 'The Eye']
  ])
    label(x, z, name, 24, '#c3e9e4', 'middle', serif + ' font-style="italic"');
  for (const { id, x, z } of fields)
    if (!zones[id]) {
      add(`<use id="${id}" xlink:href="#reserve" x="${x}" y="${z}"><title>${id} · ${x}, ${z} m</title></use>`);
    }
  roads(false);
  for (const [name, x, z] of villages) {
    const start = name === zones.city.name;
    icon('village', x, z, start ? 2 : 1);
    const numbered = /^V\d+$/.test(name);
    label(
      x,
      z + (start ? 72 : 41),
      name,
      start ? 43 : numbered ? 19 : 25,
      start ? gold : numbered ? '#b5ccc0' : mint,
      'middle',
      halo
    );
  }
  for (const { id, x, z, name } of traveled) {
    if (id === 'city') continue;
    const right = ['wood', 'downs', 'mere', 'rush', 'mead'].includes(id);
    const offset = id === 'wood' ? 68 : id === 'stair' ? 0 : right ? 66 : -66;
    label(
      x + offset,
      z + (id === 'stair' ? 62 : 7),
      name,
      23,
      gold,
      id === 'stair' ? 'middle' : right ? 'start' : 'end',
      halo
    );
  }
  label(-133, -368, 'Thornhush', 23, '#ffb394', 'end', halo);
  for (const [name, x, z] of cities) {
    icon('city', x, z);
    label(x, z - 56, name, 39, cream, 'middle', serif + ' ' + halo);
  }
  icon('compass', 1939, -1781, 1.19);
  label(-2049, -1916, 'B E L L W A R D     /     W O R L D    A T L A S', 27, gold, 'start');
  label(-2053, -1815, 'The Sea of Hours', 69, cream, 'start', serif);
  line(
    [
      [-2047, -1767],
      [-1593, -1767]
    ],
    gold,
    3
  );
  label(-2049, -1714, 'Foundry March survey', 33, mint, 'start', serif + ' font-style="italic"');
  const y = 1290;
  add('<rect x="-2178" y="1204" width="4356" height="162" fill="#10252c"/>');
  line(
    [
      [-2178, 1205],
      [2178, 1205]
    ],
    dim,
    2
  );
  icon('city', -2060, y, 0.97);
  label(-1996, y + 11, 'City', 35, cream, 'start');
  icon('village', -1627, y, 1.8);
  label(-1570, y + 11, 'Village', 35, cream, 'start');
  line(
    [
      [-1205, y],
      [-1114, y]
    ],
    gold,
    13
  );
  label(-1064, y + 11, 'Open road', 35, cream, 'start');
  icon('gate', -613, y, 2.15);
  label(-551, y + 11, 'Open gate', 35, cream, 'start');
  icon('reserve', -80, y, 3.8);
  label(-25, y + 11, 'Future field', 35, cream, 'start');
  label(
    463,
    y + 11,
    fields.length + ' field sites   ·   ' + cities.length + ' cities   ·   ' + villages.length + ' villages',
    34,
    teal,
    'start'
  );
  line(
    [
      [1599, y],
      [2099, y]
    ],
    cream,
    5
  );
  for (const x of [1599, 1849, 2099])
    line(
      [
        [x, y - 12],
        [x, y + 12]
      ],
      cream,
      4
    );
  label(1849, y - 22, '500 m', 28, cream);
  frame(chart, 1);
  finish('../assets/sea-of-hours.svg');
}

function march() {
  const local = { left: -468, top: -1032, width: 956, height: 1172 };
  begin(
    local,
    'The Foundry March · Road to Rookfast',
    'Walk north from Larkspire. Rookfast first appears beyond Glassmere. Pass Rushbank and Brasswind Scar to reach the open south gate on Crownmead.',
    2
  );
  roads(true);
  const [x, z] = landmarks.keep;
  const [gx, gz] = landmarks.gate;
  line([landmarks.keep, origins.mere], cream, 1.3, 'stroke-dasharray="3 4"');
  icon('city', x, z, 0.6);
  icon('compass', 402, -954, 0.39);
  const outline = 'paint-order="stroke" stroke="#1e3834" stroke-width="3.4"';
  label(-423, -970, 'B E L L W A R D    /    0 1', 12, gold, 'start', outline);
  label(-424, -929, 'The Foundry March', 27, cream, 'start', serif + ' ' + outline);
  label(-424, -905, 'From the dawn bell to the south gate', 13, mint, 'start', outline);
  label(x, z - 38, 'Rookfast', 24, cream, 'middle', serif + ' ' + outline);
  label(gx - 17, gz + 3, 'Open gate', 12, '#ffc299', 'end', outline);
  label(130, -880, 'Seven Arches', 14, cream, 'start', serif + ' ' + outline);
  label(188, -661, 'The Weir', 21, '#b0dedc', 'middle', serif + ' font-style="italic"');
  label(122, -108, 'Towards Ossa', 14, mint, 'start', serif + ' ' + outline);
  for (const { id, x, z, name } of traveled) {
    const flank = id === 'stair';
    const start = id === 'city';
    const gap = flank ? x - 75 : id === 'downs' ? x - 68 : x - 53;
    const dz = id === 'wood' ? -38 : id === 'downs' ? -50 : 0;
    if (id === 'wood') label(-134, z + 4, 'Thornhush · Nest', 15, '#ffc299', 'end', outline);
    const y = z + dz;
    if (start) icon('village', x, z, 0.8);
    line(
      [
        [gap, y],
        [gap - 14, y]
      ],
      gold,
      1.6
    );
    label(gap - 19, y + 4, name, 16, cream, 'end', serif + ' ' + outline);
    const [u, v] = worldPoint(id, 0, 0);
    if (seesKeep(id, zones[id].outline)) {
      const away = Math.round(Math.hypot(gx - u, gz - v));
      label(gap - 19, y + 21, away + ' m to gate', 11, '#ffe2a9', 'end', outline);
    }
    if (id === 'mere') {
      line(
        [
          [15, z],
          [71, z + 30],
          [116, z + 30]
        ],
        cream,
        1.3
      );
      label(126, z + 30, 'First sight of Rookfast', 14, cream, 'start', serif + ' ' + outline);
    }
  }
  add('<rect x="-439" y="60" width="896" height="54" rx="8" fill="#162e32" opacity=".94"/>');
  label(-421, 91, 'Distances from field centres   ·   8 fields and 1 nest   ·   North up', 13, mint, 'start');
  line(
    [
      [302, 91],
      [402, 91]
    ],
    cream,
    2
  );
  for (const x of [302, 352, 402])
    line(
      [
        [x, 88],
        [x, 94]
      ],
      cream,
      2
    );
  label(352, 82, '100 m', 10, cream);
  frame(local, 0.55);
  finish('../../../documentation/bellward/design/sea-of-hours.svg');
}
world();
march();
