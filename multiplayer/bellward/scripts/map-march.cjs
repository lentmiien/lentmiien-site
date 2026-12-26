// Offline field sheet. Rebuild after moving a spawn, resident, road or vane,
// then check the manually placed captions and the eastern survey detour.
const { readFileSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { zones, creatures, rewardRadius } = require('../../../services/bellward/catalog');
const { trackPoint, freightZ } = require('../js/field');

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

const riseWidth = 530;
function begin(name, title, desc, extra = 0, dividers = [435, 1150]) {
  out.length = 0;
  add(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${1776 + extra}" height="1060" viewBox="0 0 ${1776 + extra} 1060" role="img" aria-labelledby="title desc">
<title id="title">${title}</title>
<desc id="desc">${desc}</desc>
<defs>
<pattern id="grid" width="45" height="45" patternUnits="userSpaceOnUse"><path d="M0 45V0H45" fill="none" stroke="#899e9f" stroke-width="1.6" opacity=".38"/></pattern>
<linearGradient id="pasture" x2=".3" y2="1"><stop stop-color="#304040"/><stop offset="1" stop-color="#464637"/></linearGradient>
<linearGradient id="rise" x2="0" y2="1"><stop stop-color="#253740"/><stop offset="1" stop-color="#464637"/></linearGradient>
<linearGradient id="forest" x2="0" y2="1"><stop stop-color="#253740"/><stop offset="1" stop-color="#2b4039"/></linearGradient>
<g id="person"><circle r="8" fill="${gold}" stroke="${black}" stroke-width="2"/><circle r="2.5" fill="${black}"/></g>
<g id="ore"><path d="M0 -8L8 0 0 8 -8 0Z" fill="${green}" stroke="${black}" stroke-width="2"/></g>
<g id="reed"><path d="M0 7V-8M0 7L-6 -3M0 7L6 -3" stroke="${green}" stroke-width="3" fill="none"/></g>
<g id="mechanism"><path d="M0 -11L11 0 0 11 -11 0Z" fill="${black}" stroke="${gold}" stroke-width="2"/><circle r="3.5" fill="${gold}"/></g>
<g id="vane"><circle r="12" fill="${black}" stroke="${gold}" stroke-width="2"/><path d="M0 -8 V8 M-7 0H7" stroke="${gold}" stroke-width="3"/></g>
<g id="inn"><path d="M-9 -1L0 -10 9 -1V9H-9Z" stroke="${gold}" stroke-width="3" fill="${black}"/><path d="M-2 8V1h4v7" stroke="${gold}" stroke-width="2"/></g>
<g id="closed"><circle r="11" fill="${black}"/><path d="M-6 -6L6 6M6 -6L-6 6" stroke="${red}" stroke-width="4"/></g>
<g id="passive"><circle r="6" stroke="${white}" stroke-width="3" fill="${black}"/></g>
<g id="sight"><path d="M0 -9L9 7H-9Z" fill="${red}" stroke="${black}" stroke-width="2"/></g>
<g id="echo"><circle r="7" fill="#cab1f3" stroke="${black}" stroke-width="2"/><path d="M-4 2Q0 -5 4 1" fill="none" stroke="${black}" stroke-width="2"/></g>
<g id="sound"><path d="M0 1Q-13 -13 -9 2L-3 6 0 4 3 6 9 2Q13 -13 0 1" fill="#cab1f3" stroke="${black}" stroke-width="2"/></g>
<g id="territory"><path d="M0 8V0L-9 -5V-11 M0 0L9 -5V-11M-4 -3V-9M4 -3V-9" stroke="${red}" stroke-width="3" fill="none"/></g>
<g id="tree"><circle r="5.8" fill="#182e29" stroke="#729c83"/><circle r="2.6" fill="#567960"/></g>
</defs>
<rect width="100%" height="1060" fill="${black}"/>
<g font-family="DejaVu Sans,sans-serif" stroke-linecap="round" stroke-linejoin="round">
<path d="M36 85H${1740 + extra} M${dividers[0]} 106V1024 M${dividers[1]} 106V1024${extra ? ' M' + (1150 + extra) + ' 106V1024' : ''}" stroke="#536067"/>
<g transform="translate(${extra} 0)"><path d="M1393 54V64H1438V54" fill="none" stroke="${white}" stroke-width="2"/>
<path d="M1714 19L1726 63 1714 55 1702 63Z" fill="${gold}"/></g>`);
  text(36, 58, name, 44, white, 'start', 'title');
  text(518, 55, 'FIELD STUDY    /    ROADS, SENSES AND REWARDS', 20, gold);
  text(1415 + extra, 42, '10 m', 18, white, 'middle');
  text(1472 + extra, 55, 'PER SQUARE', 18, muted);
  text(1678 + extra, 54, 'N', 22, gold);
}

begin(
  'The Foundry March',
  'The Foundry March, from Larkspire to Stillwood',
  'Four fields at the same scale. Walk north across the Downs and Oakfold Rise to Stillwood. Two example hare kills in the south have overlapping 12 metre reward circles. In the north, walking quietly and going east of the Hart lets a scout reach the Fen vane.',
  riseWidth
);
header(38, '01', zones.city.name, 'The foundry court and north road');
header(466, '02', zones.downs.name, 'Look for the ore above the lake.');
header(1182, '03', zones.rise.name, 'Watch the first pines beyond the fold.');
header(1182 + riseWidth, '04', zones.wood.name, 'Walk quietly past the wings.');

function terrain(id, zone) {
  const fill = {
    city: '#423d37',
    downs: 'url(#pasture)',
    rise: 'url(#rise)',
    wood: 'url(#forest)',
    stair: '#543f33',
    mere: '#273e47',
    rush: '#314649',
    scar: 'url(#rise)',
    mead: 'url(#pasture)',
    rookfast: '#423d37',
    court: '#553935',
    nest: 'url(#forest)'
  }[id];
  route(zone.outline, `stroke="#8c9c92" stroke-width="2" fill="${fill}"`, 'polygon');
  route(zone.outline, 'fill="url(#grid)"', 'polygon');
  if (id === 'rookfast') {
    const keep = zone.solids.filter((o) => o.kind === 'turret').map((o) => [o.x, o.z]);
    route(keep, 'stroke="#c9ad78" stroke-width="2" fill="#212a31"', 'polygon');
    text(m(16), 0, 'Keep', 22, white, 'middle', 'title');
  }
  for (const solid of zone.solids) {
    const { kind, x, z, width, depth, radius } = solid;
    if (kind === 'vane' || kind === 'curtain') continue;
    if (kind === 'oak' || kind === 'pine') icon('tree', xy(solid));
    else if (radius) add(`<circle cx="${m(x)}" cy="${m(z)}" r="${m(radius)}" fill="#233039" stroke="#849494"/>`);
    else
      add(
        `<rect x="${m(x - width / 2)}" y="${m(z - depth / 2)}" width="${m(width)}" height="${m(depth)}" fill="#202930" stroke="#998c77"/>`
      );
  }
  const z = zone.outline.map((p) => p[1]);
  const start = id === 'stair' ? -48 : Math.min(...z),
    end = id === 'stair' ? 60 : Math.max(...z);
  const track = Array.from({ length: end - start + 1 }, (_, i) => trackPoint(id, start + i));
  const roads =
    zone.streets ||
    (id === 'court'
      ? [
          [
            [0, -12],
            [0, 14]
          ]
        ]
      : id === 'nest'
        ? [
            [
              [-30, 0],
              [32, 0]
            ]
          ]
        : [track]);
  if (id === 'city')
    roads.push([
      [0, -8],
      [10, -8],
      [15, -5],
      [17, 0],
      [33, 0]
    ]);
  if (id === 'wood')
    roads.push([
      [-54, 0],
      [0, 0]
    ]);
  if (id === 'downs') roads.push(Array.from({ length: 72 }, (_, i) => [-i, freightZ(-i)]));
  for (const road of roads) {
    route(road, 'stroke="#f1d299" stroke-opacity=".28" stroke-width="10" fill="none"');
    route(road, 'stroke="#f6dfac" stroke-width="2.5" fill="none"');
  }
  for (const s of zone.sites) {
    if (s.route) route(s.route, `stroke="${gold}" stroke-width="2" stroke-dasharray="4 4" fill="none"`, 'polygon');
    if (s.to) {
      const line = s.nx
        ? `M${m(s.x)},${m(-s.halfWidth)}V${m(s.halfWidth)}`
        : `M${m(-s.halfWidth)},${m(s.z)}H${m(s.halfWidth)}`;
      add(`<path d="${line}" stroke="${white}" stroke-width="4"/>`);
    }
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
  const detour = `fill="none" stroke="${blue}" stroke-width="3" stroke-dasharray="3 6"`;
  if (id === 'stair')
    route(
      [
        [46, -2],
        [35, -2],
        [35, 5],
        [30, 5],
        [30, 22],
        [10, 22],
        [10, 23.5],
        [6, 23.5],
        [6, 29],
        [-45, 29],
        [-45, 24],
        [-48, 24],
        [-48, -12]
      ],
      detour
    );
  if (id === 'mere')
    route(
      [
        [-3, 42],
        [6, 42],
        [6, 18],
        [28, 18],
        [0, 18],
        [0, -49],
        [2.2, -49]
      ],
      detour
    );
  if (id === 'rush')
    route(
      [
        [-5, 28],
        [0, 28],
        [0, 11],
        [15, 11],
        [15, 6],
        [26, 6]
      ],
      detour
    );
  if (id === 'nest') {
    const boss = z.spawns.find((s) => creatures[s.name].boss);
    const radius = creatures[boss.name].pulse.radius;
    add(
      `<circle cx="${m(boss.x)}" cy="${m(boss.z)}" r="${m(radius)}" stroke="${gold}" stroke-width="2.5" fill="none"/>`
    );
    leader(boss, -12, -164);
  }
  if (id === 'scar') {
    route(
      [
        [5, 29],
        [0, 29],
        [0, 0],
        [27, 0],
        [27, 1.35],
        [32, 1.35]
      ],
      detour
    );
    const boss = z.spawns.find((e) => creatures[e.name].boss);
    const radius = creatures[boss.name].pulse.radius;
    add(
      `<circle cx="${m(boss.x)}" cy="${m(boss.z)}" r="${m(radius)}" fill="none" stroke="${gold}" stroke-width="2.5"/>`
    );
    leader(boss, -21, -80);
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
      detour
    );
  for (const spawn of z.spawns) {
    const { sense } = creatures[spawn.name];
    const angle = sense === 'sight' ? Math.round(180 - (spawn.angle * 180) / Math.PI) : 0;
    icon(spawn.name === 'Wax eel' ? 'echo' : sense, xy(spawn), angle);
  }
  for (const s of z.sites) {
    if (s.to) continue;
    const offset = {
      Jori: [-48, 72],
      Drawnet: [55, -52],
      Nessa: [46, 57],
      'Watch bell': [24, 95],
      'Guard Aven': [99, 26],
      Senn: [-69, -16],
      Meret: [-66, -9],
      Fara: [-63, 0],
      Lio: [-65, 15],
      'Captain Ren': [23, -23],
      Tavia: [33, -61],
      Bellfounder: [-22, -70],
      'Audience chamber': [30, 128],
      'Swift Court': [33, 64],
      'Regent Elin': [24, -90],
      'Archivist Vale': [73, -29],
      'Marshal Io': [-71, -29],
      Herald: [102, 19],
      Orris: [46, -9],
      Hal: [-89, -65],
      Bess: [54, -50],
      Iven: [37, -66],
      Fen: [74, 93],
      'Cradle lift': [22, -140],
      Counterweight: [-60, 144],
      Una: [-40, 65],
      Rill: [-70, -48],
      'North lamp': [48, -36],
      'East lamp': [30, 17],
      Sela: [-31, 122],
      Miri: [65, -27],
      'Your room': id === 'rookfast' ? [-45, 90] : [31, 57],
      Orrin: [-96, 36],
      Vey: [85, 55],
      Nim: [-76, -26],
      Daro: [70, -10],
      Kes: [-80, 60],
      Toll: [-79, -20],
      'Ossa ferry': [-12, 100],
      Pell: [-47, 19],
      Anet: [37, 26],
      Orla: [73, -21],
      'Salt vane': [52, 16],
      'Weir vane': [31, 22],
      'Fen vane': [-36, -35]
    }[s.name];
    if (offset) leader(s, ...offset);
    icon(
      s.kind === 'node'
        ? s.name
        : {
            mechanism: 'mechanism',
            vane: 'vane',
            npc: 'person',
            door: 'mechanism',
            trail: 'closed',
            inn: 'inn'
          }[s.kind],
      xy(s)
    );
  }
  add('</g>');
}
field('city', 213, 384);
field('downs', 792, 548);
field('rise', 1415, 516);
field('wood', 1454 + riseWidth, 529);
text(1208 + riseWidth, 479, 'Thornhush', 18, white, 'start', 'halo');

function list(x, y, entries) {
  for (const [i, [symbol, label]] of entries.entries()) {
    icon(symbol, x + ',' + (y + 37 * i - 6));
    text(x + 26, y + 37 * i, label);
  }
}
text(38, 559, 'READING THE SHEET', 18, gold);
list(50, 592, [
  ['person', 'Resident and patrol'],
  ['vane', 'Brass survey vane'],
  ['mechanism', 'Cradle landing'],
  ['ore', 'Ore'],
  ['reed', 'Reed bed'],
  ['passive', 'Tuft hare · peaceful'],
  ['sight', 'Copperback · ' + creatures.Copperback.notice + ' m sight'],
  ['sound', 'Hush moth · ' + creatures['Hush moth'].notice + ' m hearing'],
  ['territory', 'Hollow Hart · ' + creatures['Hollow Hart'].notice + ' m territory'],
  ['closed', 'Unfinished crossing']
]);
text(38, 959, 'One square measures ten metres.');
text(38, 988, 'White bars mark open crossings.');
text(38, 1017, 'All four plans share one scale.');

text(258, 224, 'To the Downs', 18, white);
text(457, 510, 'Salt Stair', 18, white, 'start', 'halo');
text(1454, 229, 'To Stillwood', 18, white);
text(1454, 820, 'To the Downs', 18, white);
text(1182, 864, 'THE LAST SHEEPFOLD', 18, blue);
text(1182, 895, 'Go through the gap by the bell for reeds.');
text(1182, 922, 'Hunt moths among the pines for Pell.');
text(1182, 962, 'Miri needs fresh cuts in Linnet Downs.');
text(1182, 989, 'Anet listens for wings in Stillwood.');
text(1182, 1016, 'Both offer work on return visits.');
text(1497 + riseWidth, 254, 'To Glassmere', 18, white);
text(835, 213, 'To Oakfold Rise', 18, white);
text(835, 889, 'To Larkspire', 18, white);
text(1497 + riseWidth, 803, 'To Oakfold Rise', 18, white);
text(466, 919, 'TWO DEFEATS     /     ONE MINUTE EACH', 18, blue);
text(466, 950, 'A and B show possible hare defeats at their nests.');
text(466, 979, 'Each dashed circle reaches ' + rewardRadius + ' m from one defeat.');
text(466, 1008, 'Check the party again for the second hide.');
add(`<g transform="translate(${riseWidth} 0)">`);
text(1182, 864, 'EASTERN DETOUR', 18, blue);
text(1182, 895, 'The dotted line skirts the Hart on the way');
text(1182, 922, 'to the Fen vane. Check both directions.');
text(1182, 962, 'Watch the patrols and check your level.');
text(1182, 989, 'Four levels up, even a sentry lets you pass.');
text(1182, 1016, 'Shapes show the usual reach at each nest.');
add('</g>');
save('foundry-march');

begin(
  'Two roads out',
  'Beyond the March, Salt Stair and Glassmere',
  'At the same scale as the Foundry March. Approach the lift from the south to avoid watching kites. In Glassmere walk quietly between the lamps. The dotted paths show two tested journeys.'
);
header(38, '→', 'Field notes', 'Follow the roads out of the March.');
header(466, '05', zones.stair.name, zones.stair.description);
header(1182, '06', zones.mere.name, zones.mere.description);
field('stair', 807, 520);
field('mere', 1454, 522);
text(1044, 554, 'To Downs', 18, white, 'start', 'halo');
text(1498, 249, 'To Rushbank', 18, white);
text(1498, 777, 'To Stillwood', 18, white);
text(38, 242, 'READING THE SHEET', 18, gold);
list(50, 285, [
  ['person', 'Resident'],
  ['mechanism', 'Mechanism'],
  ['ore', 'Ore'],
  ['reed', 'Reed bed'],
  ['passive', 'Salt hen · peaceful'],
  ['sight', 'Mill kite · ' + creatures['Mill kite'].notice + ' m sight'],
  ['sound', 'Hush moth · ' + creatures['Hush moth'].notice + ' m hearing'],
  ['echo', 'Wax eel · ' + creatures['Wax eel'].notice + ' m hearing']
]);
text(38, 650, 'PATROLS', 18, gold);
text(38, 692, 'Animals turn and roam. The shapes');
text(38, 719, 'show their senses at home. A mill');
text(38, 746, 'blocks sight. A low tray does not.');
text(38, 793, 'Hold Shift to walk quietly through');
text(38, 820, 'hearing range. Stop if an eel turns.');
text(38, 939, 'White bars mark open crossings.');
text(38, 966, 'Both plans use the same scale as');
text(38, 993, 'the Foundry March.');
text(466, 868, 'THE LONG WAY ROUND', 18, blue);
text(466, 908, 'Pin the weight, then keep to the southern lip of the pans.');
text(466, 935, 'Go around the end of the low fence before turning north.');
text(466, 973, 'Test the cradle once to finish the repair. Use it again to');
text(466, 1000, 'go straight to the Salt vane in Linnet Downs.');
text(1182, 868, 'BOTH BANKS', 18, blue);
text(1182, 908, 'Take the request before fighting the first eel.');
text(1182, 935, 'The oil is yours. Friends share one lot for wax.');
text(1182, 973, 'Light the lamps in either order. Walk quietly');
text(1182, 1000, 'back to Una along the old footway.');
save('two-roads');

begin(
  'The south gate',
  'The north road to Rookfast',
  'Three fields to the same scale. Walk from the banks of the Weir to Guard Aven. The watch bell is east of the Scar. The older ram guards the west.',
  0,
  [578, 1170]
);
for (const [i, id] of ['rush', 'scar', 'mead'].entries()) {
  const x = 38 + i * 590;
  header(x, '0' + (7 + i), zones[id].name, zones[id].description);
  field(id, x + 252, 485);
  const below = zones[id].sites.find((site) => site.to && site.nz === 1);
  const above = zones[id].sites.find((site) => site.to && site.nz === -1);
  if (above) text(x + 252, 256, 'To ' + above.name, 18, white, 'middle');
  text(x + 252, 725, 'To ' + below.name, 18, white, 'middle');
}
text(38, 791, 'A NET CAST UPHILL', 18, blue);
list(50, 830, [
  ['person', 'Jori at the drying racks'],
  ['sound', 'Sedge crab · 7 m hearing'],
  ['echo', 'Wax eel · 9 m hearing'],
  ['mechanism', 'East drawnet · use after the hunt']
]);
text(38, 991, 'Bring the float back to the net, then see Jori.');
text(628, 791, 'YESTERDAY’S ECHO', 18, blue);
list(641, 830, [
  ['person', 'Nessa on the south road'],
  ['mechanism', 'Watch bell · follow the dotted path'],
  ['sight', 'Tor ram · 9 m sight'],
  ['territory', 'Old Bellwether · 8 m territory']
]);
text(628, 991, 'Leave the gold ring before each strike.');
text(1218, 791, 'THE NINTH BELL', 18, blue);
list(1231, 830, [
  ['person', 'Hal · hunt the old ram on the Scar'],
  ['passive', 'Salt hen and Giltwing · peaceful'],
  ['ore', 'Ore in the southwest'],
  ['person', 'Aven · report the signal']
]);
text(1218, 991, 'Walk through the arch into Rookfast.');
save('south-gate');

begin(
  'The west watch',
  'Swift Court, the audience chamber and Thornhush',
  'All three places to scale. Enter Rookfast from Crownmead. Use the south doors for the audience chamber. The nest is west of Stillwood, several fields south of the castle.',
  0,
  [669, 1190]
);
header(38, '10', zones.rookfast.name, 'Walk in from Crownmead. The inn is west of the gate.');
field('rookfast', 337, 480);
text(337, 710, 'Crownmead', 18, white, 'middle', 'halo');
header(703, '11', zones.court.name, 'Use the bronze doors on the south face of the keep.');
field('court', 920, 460);
header(1220, '12', zones.nest.name, 'Stillwood’s western trail · Lv. 10–12');
field('nest', 1480, 460);
text(1650, 466, 'Stillwood', 18, white, 'start', 'halo');
text(38, 777, 'SWIFT COURT', 18, blue);
list(50, 819, [
  ['inn', 'Enter the Swift & Crown to change your home.'],
  ['person', 'Lio, Fara and Meret · west arcade'],
  ['person', 'Senn · rooksteel, armour and ivory'],
  ['person', 'Captain Ren · jobs and training paths'],
  ['mechanism', 'Brass doors · enter the keep']
]);
text(703, 777, 'THE REGENT’S PETITIONS', 18, blue);
list(715, 819, [
  ['person', 'Regent Elin · visit Tavia in the orchard'],
  ['person', 'Archivist Vale · seek the Bellfounder'],
  ['person', 'Marshal Io · level 8 to take the watch'],
  ['mechanism', 'Return south to Swift Court']
]);
text(703, 1007, 'Report both sentries before taking the hunt.');
text(1220, 777, 'A CALL IN THE THORNS', 18, blue);
list(1232, 819, [
  ['sound', 'Shroud moth · 8 m hearing'],
  ['sight', 'Cinderback · 8 m sight'],
  ['territory', 'Briar hind · 6 m territory'],
  ['territory', 'The White Bough · 8 m territory']
]);
text(1220, 1007, 'Dodge three gold rings. Retreat east.');
save('west-watch');

function save(name) {
  add('</g>\n</svg>');
  const path = resolve(__dirname, '../../../documentation/bellward/design', name + '.svg');
  const sheet = out.join('\n') + '\n';
  if (process.argv.includes('--check')) {
    if (readFileSync(path, 'utf8').replaceAll('\r\n', '\n') !== sheet) {
      throw new Error('Field sheet changed. Run map-march.cjs and review the captions and sight lines.');
    }
  } else writeFileSync(path, sheet);
}
