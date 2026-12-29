/* Reproducible original pixel atlas, inventory illustrations and cartographic cover. */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const D = require('../js/data.js');
const { itemArt } = require('./inventory-art.cjs');
const { legendArt } = require('./legend-art.cjs');
const out = path.join(__dirname, '../assets');
fs.mkdirSync(path.join(out, 'icons'), {
  recursive: true
});
const { portrait } = require('./boss-art.cjs');
for (const { species } of require('../js/realm-content').roster)
  fs.writeFileSync(path.join(out, 'icons', 'boss-' + species.form + '.svg'), portrait(species));
function crc(b) {
  let c = 0xffffffff;
  for (const n of b) {
    c ^= n;
    for (let j = 0; j < 8; j++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const t = Buffer.from(type),
    b = Buffer.alloc(data.length + 12);
  b.writeUInt32BE(data.length);
  t.copy(b, 4);
  data.copy(b, 8);
  b.writeUInt32BE(crc(Buffer.concat([t, data])), data.length + 8);
  return b;
}
const size = D.atlas.width, height = D.atlas.height,
  raw = Buffer.alloc((size * 4 + 1) * height);
const rainbow = ['poppyStone1', 'poppyStone2', 'sundialStone1', 'fernStone1', 'irisStone0', 'irisStone1', 'irisStone2'].map(id => D.items[id].color);
// Each new material has a legible 16-pixel motif, also at oblique angles.
function skyGrain(grain, x, y) {
  switch (grain) {
    case 'pitted': return (x * 13 + y * 7) % 29 < 4 ? -43 : (x + y * 9) % 19 < 3 ? 19 : 0;
    case 'rift': return (y + Math.round(1.7 * Math.sin(.39 * x))) % 7 === 0 ? -19 : 0;
    case 'obsidian': return (x * 2 + y) % 13 === 1 ? 23 : (x - y) % 7 === 1 ? -16 : 0;
    case 'bond': return y % 4 === 0 || (x + 4 * Math.floor(y / 4)) % 8 === 0 ? -37 : y % 4 === 1 ? 13 : 0;
    case 'sod': return (x + y * 3) % 13 < 2 && y % 5 < 3 ? 22 : 0;
    case 'bedded': return (y + Math.floor(x / 5)) % 7 === 0 ? -20 : 0;
    case 'mica': return (x + y * 2) % 11 < 3 ? 25 : (x + y) % 8 < 2 ? -25 : 0;
    case 'spar': return (x - y + 16) % 9 < 2 ? 31 : (x + y) % 10 === 0 ? -22 : 0;
    case 'pipes': return x % 6 === 0 ? -28 : x % 6 === 1 ? 15 : 0;
    case 'weave': return (x + (Math.floor(x / 8) % 2 ? y : 16 - y)) % 7 === 0 ? -38 : 0;
    case 'sail': return x % 8 < 3 ? -36 : 4;
    case 'coffer': return y === 9 || x === 3 || x === 12 ? -58 : y === 8 ? 36 : 0;
    default: return 0;
  }
}
function reachColor(block, x, y, radius) {
  const diagonal = Math.abs(x - 7.5) + Math.abs(y - 7.5);
  switch (block.grain) {
    case 'rimeFoliage': return x === 7 || y % 5 === Math.abs(x - 7) % 5 ? '#bafff0' : null;
    case 'wispFoliage': {
      const row = Math.floor(y / 8);
      const dx = Math.abs((x + row * 4) % 8 - 3.5), dy = Math.abs(y % 8 - 3.5);
      return dx + dy * .5 > 3.8 ? '#d78021' : dy === 2.5 ? '#ffe68b' : null;
    }
    case 'cairnFoliage': return (Math.round(radius) + (x > y ? 1 : 0)) % 4 === 0 ? '#437f5c' : null;
    case 'silkFoliage': return (x + y) % 8 === 0 || (x - y) % 8 === 0 ? '#ffe0f2' : null;
    case 'galeFoliage': return y === 1 || x === 1 ? '#ffb596' : x === 0 || y === 0 ? '#a03541' : null;
    case 'rustFoliage': return y % 4 === 1 ? '#33777b' : y % 4 === 2 ? '#9bdec4' : null;
    case 'veilFoliage': return (x - y) % 11 === 0 || x === 1 ? '#e6faff' : null;
    case 'voidFoliage': return radius < 2 ? '#84ffff' : Math.abs(x - y) <= 1 || Math.abs(x + y - 15) <= 1 ? '#ffb8df' : null;
    case 'thornFoliage': return radius < 2 ? '#ffdb69' : radius < 5 + Math.cos(5 * Math.atan2(x - 8, y - 8)) ? '#dc265e' : null;
    case 'sealPad':
      if (radius > 7) return block.inlay;
      if (radius > 6) return '#ffe8a8';
      return block.rows[(y - 1) >> 1]?.[(x - 1) >> 1] === '.' ? null : '#ffefdc';
    case 'inclusion':
      return diagonal < 6 && Math.abs(x - y) < 4 || (x === 3 || x === 12) && y >= 5 && y <= 10 ?
        block.mineral : null;
    case 'motif': {
      const cell = block.rows[(y - 1) >> 1]?.[(x - 1) >> 1];
      return cell === 'O' ? '#fff4b5' : cell === 'T' || cell === 'G' ? block.inlay : null;
    }
    case 'chord': return Math.abs(x - 8) + Math.abs(y - 8) < 6 && x % 3 ? '#e7baff' : null;
    case 'stars': return (x * 7 + y * 11) % 101 === 1 ? '#b28a68' : x + y === 15 ? '#403661' : null;
    case 'score': return (y >= 4 && y <= 12 && y % 2 === 0) || (x === 9 && y > 2 && y < 11) ||
      Math.hypot(x - 7, y - 10) < 2 ? '#593149' : null;
    case 'register': return x === 0 || y === 0 || x === 15 || y === 15 ? '#ffd785' :
      Math.abs(x - 7.5) + Math.abs(y - 7.5) < 5 ? '#fff4b8' : '#982842';
    case 'spots': return Math.hypot(x - 5, y - 4) < 2.2 || Math.hypot(x - 12, y - 11) < 3 ? '#ffe0af' : null;
    case 'wildGills': return (x + Math.floor(y / 4)) % 4 === 0 ? '#21a996' : null;
    case 'foxFire': return diagonal < 3 || Math.abs(diagonal - 6) < 1 && x % 4 ? '#85ffcf' : null;
    case 'cinnabar': return (x + y * 3) % 13 < 3 ? '#ff652f' : (x + y) % 7 === 0 ? '#ffae54' : null;
    case 'goldCrack':
    case 'craze': {
      const seam = (x + Math.abs(y - 8) + Math.floor(y / 3)) % 12 === 0 || y === 4 + (x >> 2) && x > 6;
      return seam ? block.grain === 'goldCrack' ? '#ffcd57' : '#b79a9d' : null;
    }
    case 'jetstream': {
      const wave = (y + 8 + Math.round(1.5 * Math.sin(Math.PI * x / 8))) % 8;
      return wave === 2 ? '#a5b8b5' : wave === 3 ? '#4c657a' : null;
    }
    case 'tidepool': {
      const facet = (x + 2 * y + (y >> 2) * 4) % 16;
      return facet === 2 ? '#686398' : facet === 3 || facet === 7 ? '#2e3052' : null;
    }
    case 'stormBrass': {
      const bolt = Math.abs(x - (y < 8 ? 10 : 13) + Math.floor(y / 2));
      return bolt === 0 || y === 8 && x > 5 && x < 9 ? '#fff4b2' :
        bolt < 3 || (2 * x + 3 * y) % 17 === 1 ? '#ffb428' : null;
    }
    case 'irisOpal': {
      const facet = Math.min(Math.abs(x - 5) + Math.abs(y - 5) * .7, Math.abs(x - 11) + Math.abs(y - 10) * .75);
      return facet < 1.6 ? '#fff9e4' : facet < 2.7 ? '#74fce2' : facet < 4 ? '#f799f6' : null;
    }
    case 'flare': return (2 * x + y) % 13 < 2 ? '#ffdb67' : (x + y * 5) % 17 < 3 ? '#ad3c28' : null;
    case 'frond': return (x + Math.floor(y / 2)) % 6 === 0 ? '#96fbd4' : (x + y * 7) % 19 < 3 ? '#146f7c' : null;
    case 'compassRose':
    case 'windPad': {
      const u = Math.abs(x - 7.5), v = Math.abs(y - 7.5);
      if (radius > 7 && block.grain === 'windPad') return '#7b4932';
      return radius < 1 ? '#fffbea' : Math.min(u, v) + .33 * Math.max(u, v) < 3 ? '#ffca55' :
        diagonal === 7 ? '#ffea9f' : '#2d6d72';
    }
    case 'nautilus':
    case 'inkPad': {
      const angle = Math.atan2(y - 7.5, x - 7.5);
      const d = (radius + 6 - angle * 2 / Math.PI) % 4;
      if (radius > 7 && block.grain === 'inkPad') return '#312745';
      return d < 1.25 || radius < 1 ? '#aafde5' : d < 2 ? '#ac81cf' : '#513a82';
    }
    case 'candle': return diagonal < 3 || (x === 7 || x === 8) && diagonal < 7 ? '#fffbea' :
      diagonal < 5 ? '#fff4a6' : diagonal > 10 ? '#d7642b' : null;
    case 'snowfall': {
      const d = Math.abs(x - 7.5);
      if (y >= 14 - (x > 10 ? 1 : 0)) return '#eafaff';
      if (y === 13 && d < 1) return '#95503c';
      if (y < 4 && d < (y === 2 ? 2 : 1)) return '#ffeb8b';
      if (y >= 4 && y <= 12 && d < 1 + Math.floor((y - 4) / 3) + (y - 4) % 3) {
        return (x + y) % 5 === 1 ? '#ff6f6e' : y % 3 === 0 ? '#14544f' : '#18886e';
      }
      return (5 * x + y * 7) % 23 === 4 ? '#ffffff' : y < 4 ? '#4487c2' : null;
    }
    case 'magma': return (x + 2 * y) % 11 === 0 ? '#ffec88' : Math.abs(x - 6 + Math.round(3 * Math.cos(.8 * y))) < 2 ? '#ff6526' : null;
    case 'starlit': return diagonal < 4 ? '#fffaff' : diagonal === 4 || (x - 2 * y) % 9 === 0 ? '#6cf5ff' : null;
    case 'iceLens': return (x + y) % 13 < 2 ? '#a0e0f1' : (2 * y - x) % 17 === 0 ? '#5697c5' : null;
    case 'corona': return radius < 3 || radius < 7 && Math.cos(8 * Math.atan2(x - 7.5, y - 7.5)) > .1 ? '#ffe482' : radius > 7 ? '#963b29' : null;
    case 'snowStar': return x === y || x + y === 15 || diagonal === 6 || diagonal < 3 ? '#ceffff' : radius > 7 ? '#303d72' : null;
    case 'limewash': return (3 * x + 7 * y) % 37 < 2 ? '#e3c28f' : (9 * x + y) % 31 === 0 ? '#fff0c7' : null;
    case 'oak': return (x + Math.round(Math.sin(y * Math.PI / 8))) % 5 === 0 ? '#925b3e' : null;
    case 'clapboard': return y % 4 === 0 ? '#753b30' : y % 4 === 1 ? '#d59060' : null;
    case 'mortar': return y % 4 === 0 || (x + 4 * Math.floor(y / 4)) % 8 === 0 ? '#edce9a' : null;
    case 'parquet': {
      const grain = (x < 8) === (y < 8) ? x : y;
      const [edge, joint, light] = block.key === 'smokeBoards' ? ['#482e36', '#693d39', '#b07961'] :
        block.key === 'firBoards' ? ['#5c536c', '#8d7880', '#eccabe'] : ['#925b37', '#b47946', '#e8b571'];
      return x % 8 === 0 || y % 8 === 0 ? edge : grain % 4 === 0 ? joint : grain % 4 === 1 ? light : null;
    }
    case 'fishScale': {
      const tile = (x + 4 * Math.floor(y / 8)) % 8;
      const edge = y % 8 - Math.round(Math.sqrt(16 - (tile - 3.5) ** 2));
      return edge === 2 || tile === 0 && edge < 2 ? '#253c54' : edge === 1 ? '#7eabb5' : null;
    }
    case 'starfire': return diagonal < 5 ? '#fffcbb' : diagonal < 7 ? '#bdffe1' : diagonal > 10 ? '#368ef5' : null;
    case 'gilt': return diagonal === 6 || diagonal === 9 || y === 1 || y === 14 ? '#fff2bf' :
      diagonal < 5 ? '#1f6071' : '#b37745';
    case 'spring': return diagonal < 4 ? '#ffffe5' : radius < 6 ? '#acfff5' : null;
    case 'leap': {
      // Four arrowheads point inward from the edge of every launch tile.
      const u = Math.abs(x - 7.5), v = Math.abs(y - 7.5);
      if (radius < 2) return '#fffed4';
      if (Math.max(u, v) >= 7) return '#a02a66';
      if (Math.abs(u - v) >= 3 && Math.abs(u - v) <= 4) return '#fffbb4';
      return diagonal < 6 ? '#ffac8e' : null;
    }
    case 'gills': {
      const spot = Math.min(Math.hypot(x - 3, y - 4), Math.hypot(x - 12, y - 7), Math.hypot(x - 7, y - 12));
      return spot < 1.5 ? '#e2ffcb' : spot < 2.5 ? '#9efbd5' :
        (x + Math.round(2 * Math.sin(y * Math.PI / 8))) % 8 === 1 ? '#31bdb9' : null;
    }
    case 'blossom':
    case 'blossomPad': {
      if (block.grain === 'blossomPad' && radius > 6) return radius < 7 ? '#ffe3a5' : '#8e3758';
      const petals = Math.cos(5 * Math.atan2(y - 7.5, x - 7.5));
      return radius < 2 ? '#ffdb66' : radius < 4.4 + 1.6 * petals ? '#ffe1cf' : diagonal > 11 ? '#f0b76e' : null;
    }
    case 'reefPad': return radius > 7 ? '#284768' : radius > 6 ? '#80f8e0' :
      radius < 1.6 || Math.abs(y - 7.5 - 3 * Math.sin(x * Math.PI / 4)) < 1.5 ? '#c7ffc6' : '#216583';
    case 'clover': return (x * 3 + y) % 13 < 2 ? '#a6cd69' : (y * 7 + x) % 17 === 5 ? '#4c9255' : null;
    case 'rosewood': {
      const bark = (x + Math.round(1.5 * Math.sin(y * Math.PI / 8 + x))) % 7;
      return bark === 0 ? '#7d4053' : bark === 1 ? '#d57867' : null;
    }
    case 'nectar': return diagonal < 4 ? '#fff6a7' : diagonal < 6 ? '#ffbd45' :
      diagonal > 11 ? '#ffd877' : '#b15a48';
    case 'hyphae': return (x + Math.round(Math.sin(y * Math.PI / 4))) % 12 === 3 ||
      (x + 2 * y) % 13 === 0 ? '#9269a6' : (3 * x + 5 * y) % 41 === 4 ? '#eb9acf' : null;
    case 'current': return (y + Math.round(Math.cos(x * Math.PI / 8))) % 8 === 4 ? '#345469' : null;
    case 'nightOpal': return diagonal < 3 ? '#ebfff2' : diagonal < 5 ? '#83f4dc' :
      diagonal === 6 || diagonal === 10 ? '#7cb4f9' : '#2b5377';
    case 'scale': return (y + Math.floor(Math.abs(7.5 - x) * .5)) % 8 === 4 ? '#7ccac4' : null;
    case 'evaporite': return (y + Math.round(1.5 * Math.sin(x * Math.PI / 8))) % 6 === 0 ? '#f3d7bf' : null;
    case 'ripple': return (y + Math.round(2 * Math.sin(x * Math.PI / 8))) % 7 === 0 ? block.key === 'amberDune' ? '#be895a' : '#79849b' : null;
    case 'ammonite': {
      const angle = Math.atan2(y - 7.5, x - 7.5);
      const ring = radius - angle / Math.PI * 1.65;
      return radius < 7 && Math.abs(ring - Math.round(ring / 3.3) * 3.3) < .72 ? '#b4c2a4' : null;
    }
    case 'halite': return x >= 4 && x <= 10 && (y === 6 || y === 12) ||
      y >= 6 && y <= 12 && (x === 4 || x === 10) || x >= 9 && y < 6 && (y === 2 || x === 13) ? '#d6e8c9' : null;
    case 'heather': return (x + y * 3) % 13 === 1 ? '#b2a3b5' : (x * 2 + y) % 11 === 0 ? '#3b716e' : null;
    case 'lightning': return x === (y < 7 ? 10 - Math.floor(y / 2) : 13 - Math.floor(y / 2)) ||
      y > 6 && y < 11 && x === y - 1 ? '#ddd0fe' : null;
    case 'coil': return diagonal >= 8 && diagonal <= 10 || y % 4 === 1 && diagonal < 7 ? '#d9cfff' : null;
    case 'brocade': return diagonal % 7 === 0 ? '#ccb580' : diagonal % 7 === 1 ? '#817da5' : null;
    case 'wardLatch': return diagonal === 9 || x >= 6 && x <= 9 && y >= 6 && y <= 10 ? '#f9d49c' :
      diagonal < 7 ? '#39515c' : null;
    case 'hourglass':
    case 'hourglassPad': {
      if (block.grain === 'hourglassPad' && radius >= 7) return '#366c68';
      const width = Math.abs(y - 7.5);
      if (y >= 3 && y <= 12 && (Math.abs(x - 7.5) === width || (y === 3 || y === 12) && Math.abs(x - 7.5) < width)) return '#ffdab0';
      return block.grain === 'hourglassPad' ? '#548e86' : null;
    }
    case 'thunderPad': return radius > 7 ? '#485171' : radius > 6 ? '#cac4e8' :
      y >= 3 && y <= 12 && Math.abs(x - (y < 8 ? 12 - y / 2 : 15 - y / 2)) < 1.7 ? '#f7dfae' : '#786e9f';
    case 'liveGate':
    case 'sealedGate': {
      const lit = block.grain === 'liveGate';
      if (diagonal < 2) return lit ? '#fff1b3' : '#53556a';
      if (diagonal === 5 || diagonal === 9) return lit ? '#edb870' : '#8d91a8';
      return x === y || x === 15 - y ? '#84788b' : '#555a70';
    }
    case 'sunburst': return radius < 2 || (radius > 3 && radius < 5) || diagonal > 9 && (x === y || x === 15 - y) ? '#fff0aa' : null;
    case 'geode': return diagonal < 3 ? '#e3cff4' : diagonal < 5 ? '#9078bd' : diagonal === 6 ? '#637998' : null;
    case 'crescent': return radius <= 6 && Math.hypot(x - 10, y - 6) > 5 ? '#c6c5dc' : null;
    case 'rosette': return (x + 2*y) % 11 === 3 || (x + 14 - y) % 9 === 4 ? '#f9d786' : null;
    case 'vesper': return (x + Math.floor(y / 3) * 2) % 9 === 3 || y % 6 === 1 && x % 5 === 0 ? '#a2d1c7' : null;
    case 'sunPad': return radius > 7 ? '#88694b' : radius < 3 || radius > 5 && radius < 6 || x === y || x === 15 - y ? '#fff0b2' : '#db964b';
    case 'moonPad': return radius > 7 ? '#4c425c' : radius > 6 ? '#94a4bb' :
      radius <= 4.5 && Math.hypot(x - 9.5, y - 6) > 3.8 ? '#d8d6ef' : '#655883';
    case 'incision': return diagonal === 5 || x % 8 === 0 && y % 8 < 4 ? '#625e6d' : null;
    case 'opal': return (y + Math.floor(x / 3)) % 11 < 2 ? '#f4ae71' : diagonal < 3 ? '#ffe3aa' : null;
    case 'salt': return (x - Math.floor(y / 3) + 16) % 9 < 2 ? '#bcdef2' : null;
    case 'opalTile': return diagonal < 3 ? '#f7df92' : diagonal === 5 || diagonal === 9 ? '#689fa8' : null;
    case 'planks': return y % 5 === 0 || (x + Math.floor(y / 5) * 4) % 16 === 0 ? '#875e4e' : null;
    case 'ember': return diagonal + Math.floor(y / 3) === 7 || (x * 2 + y) % 17 < 2 ? '#ffaf57' : '#6c5559';
    case 'echo': return radius > 7 ? '#474158' : diagonal === 8 || diagonal === 6 ? '#fcd984' :
      radius > 5.5 ? '#8f78be' : radius < 1.6 ? '#fff0ac' : '#adbcdf';
    default: return null;
  }
}
for (let y = 0; y < height; y++) for (let x = 0; x < size; x++) {
  const id = Math.floor(y / 16) * D.atlas.columns + Math.floor(x / 16),
    b = D.blocks[id],
    px = x % 16,
    py = y % 16;
  if (!b) continue;
  const radius = Math.hypot(px - 7.5, py - 7.5);
  const portalColor = radius > 7 ? '#35445a' : radius > 6 ? '#e4bb80' : radius > 4.5 ? '#8effe6' : radius > 3 ? '#336489' : '#72c4ea';
  const inlay = ['#e7d99f', '#c18aa2', '#5b5377', '#e9bd69'];
  const band = Math.floor((Math.abs(px - 7.5) + Math.abs(py - 7.5)) / 2) % inlay.length;
  // The salvager's coffer has brass ribs, a pearl clasp and a dark lid seam.
  const brass = px === 3 || px === 12 || (py > 7 && py < 12 && px > 6 && px < 10);
  const salvage = px === 8 && py === 9 ? '#fff1c5' : brass ? '#d6ac60' : py === 8 ? '#24565a' : '#5aaca6';
  const hex = reachColor(b, px, py, radius) || (b.key === 'tideCoffer' ? salvage : b.grain === 'inlay' ? inlay[band] : b.key === 'portal' ? portalColor : b.key === 'spectrumTile' ? rainbow[Math.floor((px + py) / 3) % rainbow.length] : b.color || '#000000'),
    rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  // Seed grain on the original eight-column grid even when the atlas widens.
  const gx = id % 8 * 16 + px, gy = Math.floor(id / 8) * 16 + py;
  let n = (gx * 1537 + gy * 317 + id * 17 ^ (gx + gy) * 191) % 19 - 9;
  if (/plank|wood|log|bench|shelf|chest|bamboo/i.test(b.key)) n += py % 5 === 0 ? -32 : px % 8 === 0 ? 10 : 0;
  if (/brick|cobble|tile|marble|sandstone/i.test(b.key)) n += py % 8 === 0 || (px + Math.floor(py / 8) % 2 * 8) % 16 === 0 ? -34 : 0;
  if (/Ore|Seam/.test(b.key) && (px * 3 + py * 7) % 17 < 5) n += b.key === 'coalOre' ? -45 : 45;
  if (b.key === 'glass') n += px === 0 || py === 0 || px === 15 || py === 15 ? 30 : -6;
  if (b.grain) n += skyGrain(b.grain, px, py);
  const k = y * (size * 4 + 1) + 1 + x * 4;
  for (let i = 0; i < 3; i++) raw[k + i] = Math.max(0, Math.min(255, rgb[i] + n));
  raw[k + 3] = 255;
}
const ih = Buffer.alloc(13);
ih.writeUInt32BE(size);
ih.writeUInt32BE(height, 4);
ih[8] = 8;
ih[9] = 6;
fs.writeFileSync(path.join(out, 'atlas.png'), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
// Sculpture supplies share the world palette, with distinct silhouettes in the pack.
function quarryIcon(item) {
  const region = D.islands.find(i => i.shades && item.key.startsWith(i.id));
  if (item.key === 'spectrumTile') {
    return '<g transform="translate(9 10)">' + rainbow.map((color, n) => `<path fill="${color}" d="M0 ${n * 6}h46v6H0z"/>`).join('') + '</g>';
  }
  if (item.key === 'portal') return '<path fill="#344658" d="M4 33l28-18 28 18v7L32 56 4 40z"/><ellipse cx="32" cy="33" rx="24" ry="13" fill="#dcbb80"/><ellipse cx="32" cy="33" rx="20" ry="10" fill="#86f4db"/><ellipse cx="32" cy="33" rx="12" ry="6" fill="#42739a"/>';
  if (item.key === 'echoPortal') return '<path fill="#514761" d="M4 33l28-18 28 18v7L32 56 4 40z"/><path fill="#bdadd9" d="M6 32l26-15 26 15-26 16z"/><path fill="#ffdb92" d="M13 32l19-11 19 11-19 12z"/><path fill="#7a679c" d="M18 32l14-8 14 8-14 9z"/><path fill="#f8e8b6" d="M26 32l6-4 6 4-6 4z"/>';
  if (item.key === 'glassPortal' || item.key === 'loomPortal') {
    const glass = item.key === 'glassPortal';
    const seal = glass ? '<path d="M-9-11H9L-6 9H6z" fill="none" stroke="#ffe3af" stroke-width="3"/>'
      : '<path d="M4-14L-10 2h9l-4 12L11-4H3z" fill="#ffe0ab"/>';
    return '<path fill="' + (glass ? '#356761' : '#494765') + '" d="M3 33l29-17 29 17v7L32 57 3 40z"/>' +
      '<path fill="' + item.color + '" d="M3 32l29-17 29 17-29 17z"/><g transform="translate(32 32) scale(1 .55)">' +
      '<circle r="19" fill="' + (glass ? '#568f85' : '#746791') + '"/>' + seal + '</g>';
  }
  if (item.key === 'lightPortal' || item.key === 'darkPortal') {
    const sun = item.key === 'lightPortal';
    const symbol = sun ? '<circle r="8"/><path fill="none" stroke="#ffe7aa" stroke-width="3" d="M0-16v5m0 22v5m-16-16h5m22 0h5m-27-11 4 4m14 14 4 4m0-22-4 4m-14 14-4 4"/>'
      : '<path d="M8-11A14 14 0 1 0 10 10Q-7 13-6 0q0-7 14-11z"/>';
    return '<path fill="' + (sun ? '#8a6547' : '#4d455e') + '" d="M4 32l28-15 28 15v9L32 56 4 41z"/>' +
      '<ellipse cx="32" cy="32" rx="26" ry="14" fill="' + item.color + '"/><ellipse cx="32" cy="32" rx="20" ry="10" fill="' +
      (sun ? '#c28c47' : '#635984') + '"/><g transform="translate(32 32) scale(1 .55)" fill="' + (sun ? '#ffe7aa' : '#e1def3') + '">' + symbol + '</g>';
  }
  if (!region) return null;
  const base = region.colors[0][1], bright = region.colors[1][1], trim = region.colors[4][1];
  const suffix = item.key.slice(region.id.length);
  switch (suffix) {
    case 'Pigment': return `<path fill="${base}" d="M7 46l13-16 10 3 8-14 20 26-21 9z"/><path fill="${bright}" d="M15 43l8-10 8 4 8-12 10 17-16 6z"/><path fill="${trim}" d="M17 20h4v4h-4zm18-9h5v5h-5z"/>`;
    case 'Seam': return `<path fill="${base}" d="M8 21L32 8l24 14v23L32 58 8 44z"/><path fill="none" stroke="${bright}" stroke-width="5" d="M10 34l9-5 7 12 12-16 9 4 8-7"/>`;
    case 'Lamp': return `<path stroke="${base}" stroke-width="4" fill="none" d="M24 17v-4a8 8 0 0 1 16 0v4"/><path fill="${base}" d="M15 17h34l-3 36H18z"/><path fill="${trim}" d="M21 23h9v22h-8zm13 0h9l-1 22h-8z"/><path fill="${bright}" d="M16 49h32v5H16z"/>`;
    case 'Slab': return `<path fill="${base}" d="M7 31l25-13 25 13v10L32 54 7 41z"/><path fill="${bright}" d="M7 31l25-13 25 13-25 13z"/>`;
    case 'Stair': return `<path fill="${base}" d="M7 40l12-7v-9l13-7V9l23 9v28L33 57z"/><path fill="${bright}" d="M7 40l12-7 25 10-12 7zm12-16l13-7 23 9-12 8z"/>`;
    case 'Brick': return `<path fill="${bright}" d="M7 16h50v34H7z"/><path fill="none" stroke="${base}" stroke-width="3" d="M7 32h50M25 16v16m14 0v18"/><path fill="none" stroke="${trim}" d="M9 19h14m5 0h26"/>`;
    default: return null;
  }
}
const skyShapes = require('../js/mesher').shapes;
function furnitureIcon(item) {
  const shapes = skyShapes[item.shape];
  if (!shapes) return null;
  // View the front (-Z) of a newly placed cabinet so its doors and fittings are legible.
  const point = (x,y,z) => [32 + 24 * (x+z-1), 41 + 12 * (x-z) - 27 * y].map(n => Number(n.toFixed(2)));
  const depth = ([x,y,z,X,Y,Z]) => (x+X) - (z+Z) + (y+Y)*.8;
  // A thin back panel must paint behind its handles and shelves even when their centres
  // suggest the opposite order. Sort disjoint boxes along view axes before the depth tie-break.
  const behind = (a,b) => a[3] <= b[0] || a[4] <= b[1] || a[2] >= b[5];
  const pending = [...shapes].sort((a,b) => depth(a)-depth(b));
  const ordered = [];
  while (pending.length) {
    const i = pending.findIndex(b => !pending.some(a => a !== b && behind(a,b) && !behind(b,a)));
    ordered.push(pending.splice(Math.max(i,0),1)[0]);
  }
  let svg = '';
  for (const [x,y,z,X,Y,Z,material] of ordered) {
    const color = material ? D.items[material].color : item.color;
    for (const [corners, tint, opacity] of [
      [[[x,y,z],[X,y,z],[X,Y,z],[x,Y,z]], '#000', .11],
      [[[X,y,z],[X,y,Z],[X,Y,Z],[X,Y,z]], '#000', .3],
      [[[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]], '#fff', .15]
    ]) {
      const points = corners.map(c => point(...c)).join(' ');
      svg += `<polygon points="${points}" fill="${color}"/><polygon points="${points}" fill="${tint}" opacity="${opacity}"/>`;
      // Keep the lantern light and the tiny fir legible on both glass faces.
      if (!material && tint === '#000' && (item.grain === 'snowfall' || item.grain === 'candle')) {
        const [left, top] = point(...corners[3]);
        const [right, edge] = point(...corners[2]);
        const motif = item.grain === 'snowfall'
          ? '<path fill="#14544f" d="M8 3l3 4h-1l3 3h-2l3 4H2l3-4H3l3-3H5z"/><path fill="#fff4a6" d="M7 1h2v3H7z"/>'
          : '<path fill="#fffbea" d="M8 1l2 5 4 2-4 2-2 5-2-5-4-2 4-2z"/>';
        svg += `<g transform="matrix(${(right-left)/16} ${(edge-top)/16} 0 ${27*(Y-y)/16} ${left} ${top})">${motif}</g>`;
      }
    }
  }
  return svg;
}
// Draw the actual atlas grain, grouped into scanline paths. SVG references are internal.
function tileIcon(item) {
  const tx = (item.block % D.atlas.columns) * 16, ty = Math.floor(item.block / D.atlas.columns) * 16;
  const pixels = new Map();
  for (let y = 0; y < 16; y += 2) for (let x = 0; x < 16; x += 2) {
    const k = (ty + y) * (size * 4 + 1) + 1 + (tx + x) * 4;
    const color = '#' + [...raw.subarray(k, k + 3)].map(v => (v >> 3 << 3).toString(16).padStart(2, '0')).join('');
    pixels.set(color, (pixels.get(color) || '') + `M${x} ${y}h2v2h-2z`);
  }
  const tile = [...pixels].map(([color, d]) => `<path fill="${color}" d="${d}"/>`).join('');
  return `<defs><g id="t"><rect width="16" height="16" fill="${item.color}"/>${tile}</g></defs>` +
    '<use href="#t" transform="matrix(1.5 .75 -1.5 .75 32 7)"/><use href="#t" transform="matrix(1.5 .75 0 1.5 8 19)"/>' +
    '<use href="#t" transform="matrix(1.5 -.75 0 1.5 32 31)"/><path fill="#000" opacity=".15" d="M8 19l24 12v24L8 43z"/>' +
    '<path fill="#000" opacity=".32" d="M32 31l24-12v24L32 55z"/>';
}
function equipmentIcon(item) {
  const c = item.color;
  if (item.key === 'sailMantle') return '<path d="M24 10l8 5 8-5 18 40-13-4-13 9-13-9-13 4z" fill="#e9c879"/><path d="M24 10l8 12 8-12-8 41z" fill="#4a8294"/><path d="M13 44l10-8m18 0l10 8" stroke="#fff0c9" stroke-width="3"/>';
  if (item.key === 'bambooStaff') return '<path stroke="#aab67e" stroke-width="5" stroke-linecap="round" d="M13 53l37-42"/><path stroke="#6e7459" stroke-width="3" d="M21 43l4 3m9-17 4 3m6-14 4 3"/>';
  if (item.weapon) return `<path d="M18 53l6-13 20-28 9-4-1 10-21 27-8 11z" fill="${c}"/><path d="M20 35l15 12" stroke="#e8d6a2" stroke-width="5"/>`;
  if (item.tool) return `<path d="M21 54l19-35" stroke="#b89363" stroke-width="7"/><path d="M12 26Q30 5 54 23l-4 9Q33 19 14 32z" fill="${c}"/>`;
  if (item.boat) return `<path d="M6 38h52l-11 14H19z" fill="${c}"/><path d="M29 9v29m4-26 18 21H33z" stroke="#ede3c7" fill="#ede3c7" stroke-width="3"/>`;
  return null;
}
for (const item of Object.values(D.items)) {
  const legendary = D.legends.includes(item.key) || D.afterglowLegends.includes(item.key);
  const shape = legendary ? legendArt(item.key) : itemArt(item) || quarryIcon(item) || equipmentIcon(item) ||
    (item.block && (furnitureIcon(item) || tileIcon(item)));
  if (!shape) throw new Error('Missing inventory art for ' + item.key);
  // Vault displays also load these plates into WebGL. Give the browser an intrinsic raster size.
  const dimensions = legendary ? ' width="512" height="512"' : '';
  fs.writeFileSync(path.join(out, 'icons', item.key + '.svg'), `<svg xmlns="http://www.w3.org/2000/svg"${dimensions} viewBox="0 0 64 64"><title>${item.name.replace(/&/g, '&amp;')}</title>${shape}</svg>`);
}
let art = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 800"><defs><radialGradient id="o"><stop stop-color="#397a83"/><stop offset="1" stop-color="#122c39"/></radialGradient><pattern id="p" width="42" height="42" patternUnits="userSpaceOnUse"><path d="M5 24q9-6 18 0" fill="none" stroke="#e5d8b2" opacity=".1"/></pattern></defs><rect width="1000" height="800" fill="url(#o)"/><rect width="1000" height="800" fill="url(#p)"/><circle cx="500" cy="395" r="350" fill="none" stroke="#daba78" stroke-dasharray="2 8" opacity=".35"/>';
for (const [j, i] of D.islands.entries()) {
  const x = 500 + i.x * .34,
    y = 390 + i.z * .27;
  art += `<g transform="translate(${x} ${y}) scale(.65)"><ellipse cy="16" rx="${i.rx * .98}" ry="${i.rz * .72}" fill="#73b5a5" opacity=".35"/><path d="M-75 20L-59-25L-15-50L43-40L79-2L61 37L4 55L-56 45Z" fill="#dbcba3"/><path d="M-65 13L-46-22L-12-41L37-30L66-2L51 31L2 44L-47 35Z" fill="${i.color}"/><path d="M-15 18L12-38L47 18Z" fill="#394854" opacity=".35"/><path d="M-15 7L12-49L47 7Z" fill="${j === 3 ? '#dfebdf' : j === 4 ? '#756280' : '#8db484'}"/><circle cx="-32" cy="21" r="4" fill="#ffc247"/></g>`;
}
for (const site of D.sky.sites) {
  const contour = loop => 'M' + loop.map(p => p.join(' ')).join('L') + 'Z';
  const outline = contour(site.outline) + (site.window ? contour(site.window) : '');
  art += `<g transform="translate(${500 + site.x * .34} ${390 + site.z * .27}) scale(.65)" fill-rule="evenodd"><path d="${outline}" transform="translate(4 13)" fill="#182f46" opacity=".45"/><path d="${outline}" transform="translate(0 5)" fill="${D.items[site.materials[2]].color}"/><path d="${outline}" fill="${site.color}" stroke="#eee5c3"/></g>`;
}
art += '<path d="M275 470Q210 270 350 210T635 250T715 440T510 620" fill="none" stroke="#f4d79a" opacity=".6" stroke-dasharray="5 8"/><g transform="translate(815 645)" fill="none" stroke="#e4c789"><circle r="44"/><path d="M0-65V65M-65 0H65M0-40L10 0L0 40L-10 0Z"/></g><text x="815" y="565" text-anchor="middle" fill="#e4c789" font-family="serif" font-size="20">N</text></svg>';
fs.writeFileSync(path.join(out, 'chart.svg'), art);
console.log(`Generated atlas, chart and ${Object.keys(D.items).length} icons.`);
