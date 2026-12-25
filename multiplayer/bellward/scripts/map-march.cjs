// Offline field sheet. Rebuild after moving a spawn, resident, road or vane,
// then check the manually placed captions and the eastern survey detour.
const { readFileSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { zones, creatures, rewardRadius } = require('../../../services/bellward/catalog');
const { pathX } = require('../js/field');

const scale = 4.5;
const m = (n) => Math.round(n * scale * 10) / 10;
const project = ([x, z]) => m(x) + ',' + m(z);
const xy = ({ x, z }) => project([x, z]);
const out = [],
  add = (s) => out.push(s);
const gold = '#f8c66c',
  green = '#96dab2',
  red = '#ff9876',
  white = '#f4f0df',
  muted = '#afbfbe',
  blue = '#83daf1',
  black = '#141e24';
const text = (x, y, s, size = 18, colour = white, anchor = 'start', kind = '') => {
  const body = String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  const label = `x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}"`;
  if (kind === 'halo')
    add(`<text ${label} stroke="${black}" stroke-width="5" stroke-linejoin="round">${body}</text>`);
  add(`<text ${label} fill="${colour}"${kind === 'title' ? ' font-family="Georgia,serif"' : ''}>${body}</text>`);
};
const icon = (name, position, angle = 0) =>
  add(`<use xlink:href="#${name}" transform="translate(${position})${angle ? ' rotate(' + angle + ')' : ''}"/>`);
const route = (points, style, tag = 'polyline') =>
  add(`<${tag} points="${points.map(project).join(' ')}" ${style}/>`);
const header = (x, no, name, subtitle) => {
  text(x, 137, no, 21, gold);
  text(x + 44, 138, name, 33, white, 'start', 'title');
  text(x, 169, subtitle, 18, muted);
};
const leader = (s, dx, dy) => {
  const a = m(s.x) + dx,
    b = m(s.z) + dy,
    sign = Math.sign(dx);
  add(`<path d="M${xy(s)} L${a - 11 * sign},${b} h${5 * sign}" stroke="${muted}" fill="none"/>`);
  text(a, b + 6, s.name, 18, s.kind === 'trail' ? red : gold, dx < 0 ? 'end' : 'start', 'halo');
};

add(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1776" height="1060" viewBox="0 0 1776 1060" role="img" aria-labelledby="title desc">
<title id="title">The Foundry March, from Larkspire to Stillwood</title>
<desc id="desc">Three fields at the same scale. Walk north through the Downs to Stillwood. Two example hare kills in the south have overlapping 12 metre reward circles. In the north, walking quietly and going east of the Hart lets a scout reach the Fen vane.</desc>
<defs>
<pattern id="grid" width="45" height="45" patternUnits="userSpaceOnUse"><path d="M0 45V0H45" fill="none" stroke="#899e9f" stroke-width="1.6" opacity=".38"/></pattern>
<linearGradient id="pasture" x2=".3" y2="1"><stop stop-color="#304040"/><stop offset="1" stop-color="#464637"/></linearGradient>
<linearGradient id="forest" x2="0" y2="1"><stop stop-color="#253740"/><stop offset="1" stop-color="#2b4039"/></linearGradient>
<g id="person"><circle r="8" fill="${gold}" stroke="${black}" stroke-width="2"/><circle r="2.5" fill="${black}"/></g>
<g id="ore"><path d="M0 -8L8 0 0 8 -8 0Z" fill="${green}" stroke="${black}" stroke-width="2"/></g>
<g id="reed"><path d="M0 7V-8M0 7L-6 -3M0 7L6 -3" stroke="${green}" stroke-width="3" fill="none"/></g>
<g id="vane"><circle r="12" fill="${black}" stroke="${gold}" stroke-width="2"/><path d="M0 -8 V8 M-7 0H7" stroke="${gold}" stroke-width="3"/></g>
<g id="inn"><path d="M-9 -1L0 -10 9 -1V9H-9Z" stroke="${gold}" stroke-width="3" fill="${black}"/><path d="M-2 8V1h4v7" stroke="${gold}" stroke-width="2"/></g>
<g id="closed"><circle r="11" fill="${black}"/><path d="M-6 -6L6 6M6 -6L-6 6" stroke="${red}" stroke-width="4"/></g>
<g id="passive"><circle r="6" stroke="${white}" stroke-width="3" fill="${black}"/></g>
<g id="sight"><path d="M0 -9L9 7H-9Z" fill="${red}" stroke="${black}" stroke-width="2"/></g>
<g id="sound"><path d="M0 1Q-13 -13 -9 2L-3 6 0 4 3 6 9 2Q13 -13 0 1" fill="#cab1f3" stroke="${black}" stroke-width="2"/></g>
<g id="territory"><path d="M0 8V0L-9 -5V-11 M0 0L9 -5V-11M-4 -3V-9M4 -3V-9" stroke="${red}" stroke-width="3" fill="none"/></g>
<g id="tree"><circle r="5.8" fill="#182e29" stroke="#729c83"/><circle r="2.6" fill="#567960"/></g>
</defs>
<rect width="1776" height="1060" fill="${black}"/>
<g font-family="DejaVu Sans,sans-serif" stroke-linecap="round" stroke-linejoin="round">
<path d="M36 85H1740 M435 106V1024 M1150 106V1024" stroke="#536067"/>
<path d="M1393 54V64H1438V54" fill="none" stroke="${white}" stroke-width="2"/>
<path d="M1714 19L1726 63 1714 55 1702 63Z" fill="${gold}"/>`);
text(36, 58, 'The Foundry March', 44, white, 'start', 'title');
text(518, 55, 'FIELD STUDY    /    ROADS, SENSES AND REWARDS', 20, gold);
text(1415, 42, '10 m', 18, white, 'middle');
text(1472, 55, 'PER SQUARE', 18, muted);
text(1678, 54, 'N', 22, gold);
header(38, '01', zones.city.name, 'The foundry court and north road');
header(466, '02', zones.downs.name, 'Look for the ore above the lake.');
header(1182, '03', zones.wood.name, 'Walk quietly past the wings.');

function terrain(id, zone) {
  const fill = { city: '#423d37', downs: 'url(#pasture)', wood: 'url(#forest)' }[id];
  route(zone.outline, `stroke="#8c9c92" stroke-width="2" fill="${fill}"`, 'polygon');
  route(zone.outline, 'fill="url(#grid)"', 'polygon');
  for (const solid of zone.solids) {
    const { kind, x, z, width, depth, radius } = solid;
    if (kind === 'vane') continue;
    if (kind === 'oak' || kind === 'pine') icon('tree', xy(solid));
    else if (radius) add(`<circle cx="${m(x)}" cy="${m(z)}" r="${m(radius)}" fill="#233039" stroke="#849494"/>`);
    else
      add(
        `<rect x="${m(x - width / 2)}" y="${m(z - depth / 2)}" width="${m(width)}" height="${m(depth)}" fill="#202930" stroke="#998c77"/>`
      );
  }
  const z = zone.outline.map((p) => p[1]);
  const start = Math.min(...z),
    end = Math.max(...z);
  const track = Array.from({ length: end - start + 1 }, (_, i) => [pathX(id, start + i), start + i]);
  const roads = [track];
  if (id === 'city')
    roads.push([
      [0, -8],
      [10, -8],
      [15, -5],
      [17, 0],
      [33, 0]
    ]);
  if (id === 'downs')
    roads.push([
      [-70, 0],
      [-62, 1],
      [-55, 0],
      [-51, -1]
    ]);
  for (const road of roads) {
    route(road, 'stroke="#f1d299" stroke-opacity=".28" stroke-width="10" fill="none"');
    route(road, 'stroke="#f6dfac" stroke-width="2.5" fill="none"');
  }
  for (const s of zone.sites) {
    if (s.route) route(s.route, `stroke="${gold}" stroke-width="2" stroke-dasharray="4 4" fill="none"`, 'polygon');
    if (s.to)
      add(`<path d="M${m(-s.halfWidth)},${m(s.z)}H${m(s.halfWidth)}" stroke="${white}" stroke-width="4"/>`);
  }
}

function attention({ name, angle, x, z }) {
  const { notice, sense } = creatures[name];
  const colour = sense === 'sound' ? '#be9feb' : red;
  const style = `stroke="${colour}" stroke-width="1.6" fill="${colour}" fill-opacity=".14"`;
  const w = (50 * Math.PI) / 180;
  const edge = (a) => project([x + notice * Math.sin(a), z + notice * Math.cos(a)]);
  if (sense === 'sight')
    add(
      `<path d="M${project([x, z])}L${edge(angle - w)} A${m(notice)} ${m(notice)} 0 0 0 ${edge(angle + w)}Z" ${style}/>`
    );
  else if (notice) add(`<circle cx="${m(x)}" cy="${m(z)}" r="${m(notice)}" ${style}/>`);
}

function field(id, x, y) {
  const z = zones[id];
  add(`<g transform="translate(${x} ${y})">`);
  terrain(id, z);
  if (id === 'city') leader({ ...z.solids.find((s) => s.kind === 'tower'), name: 'Bell tower' }, -55, -61);
  for (const spawn of z.spawns) attention(spawn);
  if (id === 'downs') {
    for (const i of [0, 2]) {
      const { x, z: at } = z.spawns[i];
      add(
        `<circle cx="${m(x)}" cy="${m(at)}" r="${m(rewardRadius)}" fill="${blue}" fill-opacity=".09" stroke="${blue}" stroke-width="2.3" stroke-dasharray="6 5"/>`
      );
      text(m(x) + 12, m(at) + (i === 0 ? 19 : -10), i === 0 ? 'A' : 'B', 19, blue, 'start', 'halo');
    }
  }
  if (id === 'wood')
    route(
      [
        [0, -12],
        [0, -25.6],
        [9.22, -25.6],
        [9.22, -41.94],
        [3.95, -41.94],
        [3.95, -48.18],
        [-9.12, -48.18]
      ],
      `fill="none" stroke="${blue}" stroke-width="3" stroke-dasharray="3 6"`
    );
  for (const spawn of z.spawns) {
    const { sense } = creatures[spawn.name];
    const angle = sense === 'sight' ? Math.round(180 - (spawn.angle * 180) / Math.PI) : 0;
    icon(sense, xy(spawn), angle);
  }
  for (const s of z.sites) {
    if (s.to) continue;
    const offset = {
      Sela: [-31, 122],
      Miri: [65, -27],
      'Your room': [31, 57],
      Orrin: [-96, 36],
      Vey: [85, 55],
      Nim: [-76, -26],
      Daro: [70, -10],
      Kes: [-80, 60],
      Toll: [-79, -20],
      'Ossa ferry': [-12, 100],
      Pell: [-47, 19],
      Anet: [37, 26],
      'Salt Stair': [23, -111],
      Glassmere: [18, -29],
      'Salt vane': [52, 16],
      'Weir vane': [31, 22],
      'Fen vane': [-36, -35]
    }[s.name];
    if (offset) leader(s, ...offset);
    icon(s.kind === 'node' ? s.name : { vane: 'vane', npc: 'person', trail: 'closed', inn: 'inn' }[s.kind], xy(s));
  }
  add('</g>');
}
field('city', 213, 384);
field('downs', 792, 548);
field('wood', 1454, 529);

function list(x, y, entries) {
  for (const [i, [symbol, label]] of entries.entries()) {
    icon(symbol, x + ',' + (y + 37 * i - 6));
    text(x + 26, y + 37 * i, label);
  }
}
text(38, 559, 'READING THE SHEET', 18, gold);
list(50, 596, [
  ['person', 'Resident and patrol'],
  ['vane', 'Brass survey vane'],
  ['ore', 'Ore'],
  ['reed', 'Reed bed'],
  ['passive', 'Tuft hare · peaceful'],
  ['sight', 'Copperback · ' + creatures.Copperback.notice + ' m sight'],
  ['sound', 'Hush moth · ' + creatures['Hush moth'].notice + ' m hearing'],
  ['territory', 'Hollow Hart · ' + creatures['Hollow Hart'].notice + ' m territory'],
  ['closed', 'Unfinished crossing']
]);
text(38, 949, 'One square measures ten metres.');
text(38, 978, 'White bars mark open crossings.');
text(38, 1007, 'All three plans share one scale.');

text(258, 224, 'To the Downs', 18, white);
text(835, 213, 'To Stillwood', 18, white);
text(835, 889, 'To Larkspire', 18, white);
text(1497, 803, 'To the Downs', 18, white);
text(466, 919, 'TWO DEFEATS     /     ONE MINUTE EACH', 18, blue);
text(466, 950, 'A and B show possible hare defeats at their nests.');
text(466, 979, 'Each dashed circle reaches ' + rewardRadius + ' m from one defeat.');
text(466, 1008, 'Check the party again for the second hide.');
text(1182, 864, 'EASTERN DETOUR', 18, blue);
text(1182, 895, 'The dotted line skirts the Hart on the way');
text(1182, 922, 'to the Fen vane. Check both directions.');
text(1182, 962, 'The shapes show reach at home. Animals turn');
text(1182, 989, 'and move. Cover can cut a sight line. The');
text(1182, 1016, 'Hart always defends the same clearing.');
add('</g>\n</svg>');
const path = resolve(__dirname, '../../../documentation/bellward/design/foundry-march.svg');
const sheet = out.join('\n') + '\n';
if (process.argv.includes('--check')) {
  if (readFileSync(path, 'utf8').replaceAll('\r\n', '\n') !== sheet) {
    throw new Error('Field sheet changed. Run map-march.cjs and review the captions and sight lines.');
  }
} else writeFileSync(path, sheet);
