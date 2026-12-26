import * as T from '../vendor/three.module.min.js';
import { Parts, randomSequence, sheet, cells } from './geometry.js';
import { timber } from './country.js';
import { market, pottery, hearth } from './market.js';
import { leadedGlass, flowerBox, hangStandard, standardSilk } from './facades.js';

const tau = 2 * Math.PI;
const dark = 0x42312a,
  oak = 0x96603c,
  iron = 0x38303b,
  brass = 0xcf9445,
  glass = 0x273136,
  plank = 0xbf8a50;
const colours = [0x7c4240, 0x405467, 0x40605a, 0x754a39, 0x6b7753];
const chalk = [0xeacfa2, 0xddb994, 0xcca77b, 0xe3d3b9, 0xe1c39c];

function shop() {
  return {
    wood: new Parts(),
    slate: new Parts(),
    walls: new Parts(),
    stone: new Parts(),
    metal: new Parts(),
    detail: new Parts(),
    panes: new Parts(),
    silk: new Parts()
  };
}

function place(batch, local, o, angle = 0, y = 0) {
  for (const name of Object.keys(local)) {
    for (const geometry of local[name].geometries) {
      if (angle) geometry.rotateY(angle);
      geometry.translate(o.x, y, o.z);
      batch[name].geometries.push(geometry);
    }
  }
}

function lantern(b, x, y, z) {
  b.metal.beam(iron, [x, y + 0.3, z], [x, y + 0.47, z], 0.019);
  b.detail.beam(0xffce76, [x, y, z], [x, y + 0.27, z], 0.125, 0.162, 5);
  b.metal.beam(iron, [x, y + 0.26, z], [x, y + 0.35, z], 0.2, 0.065, 5);
  b.metal.beam(iron, [x, y - 0.04, z], [x, y, z], 0.055, 0.14, 5);
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5;
    b.metal.beam(
      iron,
      [x + 0.122 * Math.sin(a), y, z + 0.122 * Math.cos(a)],
      [x + 0.162 * Math.sin(a), y + 0.27, z + 0.162 * Math.cos(a)],
      0.011,
      0.011,
      4
    );
  }
}

function windowFrame(b, x, y, z, shade, detail, random) {
  b.wood.box(dark, x, y, z, 1.17, 1.68, 0.143);
  const tint = random() < 0.17 ? 0x92532e : random() < 0.58 ? 0x475258 : 0x373e41;
  b.panes.add(new T.PlaneGeometry(0.96, 1.46), tint, x, y, z + 0.094);
  b.wood.box(0xb99367, x, y, z + 0.103, 0.061, 1.47, 0.054);
  b.wood.box(oak, x, y + 0.15, z + 0.11, 0.998, 0.07, 0.049);
  b.wood.box(oak, x, y - 0.83, z + 0.032, 1.37, 0.13, 0.31);
  if (!detail) return;
  if (y > 3 && random() < 0.42) flowerBox(b, x, y - 0.684, z + 0.218, random);
  for (const s of [-1, 1]) {
    const closed = y < 3 && random() < 0.14;
    const u = x + (closed ? 0.26 : 0.79) * s,
      depth = z + (closed ? 0.19 : 0.07);
    const turn = [0, s * (closed ? -0.09 : -0.16), 0];
    b.wood.box(shade, u, y, depth, closed ? 0.5 : 0.42, 1.45, 0.07, turn);
    for (const sign of [-1, 1]) b.wood.box(dark, u, y + sign * 0.47, depth + 0.053, 0.42, 0.085, 0.046, turn);
  }
}

function doorway(b, shade, z) {
  b.wood.box(dark, 0, 1.27, z + 0.017, 1.98, 2.68, 0.19);
  for (let i = -3; i <= 3; i++) b.wood.box(shade, i * 0.225, 1.22, z + 0.126, 0.219, 2.44, 0.092);
  for (const h of [0.47, 1.95]) b.metal.box(iron, -0.36, h, z + 0.19, 1.06, 0.092, 0.038);
  b.metal.add(new T.TorusGeometry(0.097, 0.025, 5, 12), brass, 0.56, 1.13, z + 0.205);
  b.stone.box(0xddcfb8, 0, 0.07, z + 0.19, 2.33, 0.14, 0.39);
  b.wood.box(oak, 0, 2.68, z + 0.31, 2.53, 0.125, 0.83, [0.16, 0, 0]);
  for (const s of [-1, 1]) {
    b.wood.beam(oak, [s * 1.08, 2.18, z + 0.06], [s * 1.08, 2.54, z + 0.59], 0.071, 0.068, 5);
  }
  lantern(b, 0, 2.09, z + 0.515);
}

// A front faces local +Z. Reuse joinery on all four sides and turn the complete house toward its street.
function frontage(b, w, d, h, shade, door, gable, trim) {
  const z = d / 2;
  const band = h * 0.5;
  for (const level of [0.43, band, h - 0.18]) {
    b.wood.box(dark, 0, level, z, w + 0.19, 0.21, 0.26);
    b.wood.box(oak, 0, level + 0.12, z, w + 0.22, 0.062, 0.29);
  }
  for (const s of [-1, 1]) {
    for (const x of [w / 2, w * 0.183]) b.wood.box(oak, s * x, h / 2, z, 0.195, h, 0.205);
    b.wood.beam(
      dark,
      [s * w * 0.18, h - 1.06, z + 0.052],
      [s * (w * 0.18 + 0.78), h - 0.22, z + 0.052],
      0.115,
      0.115,
      4
    );
    const k = w * 0.344;
    windowFrame(b, s * k, band * 0.54, z + 0.033, shade, door, trim);
    windowFrame(b, s * k, h * 0.75, z + 0.033, shade, gable, trim);
  }
  windowFrame(b, 0, h * 0.75, z + 0.04, shade, door, trim);
  if (door) doorway(b, shade, z);
  else b.wood.box(oak, 0, band / 2, z, 0.15, band, 0.18);
}

function tiledSlope(b, width, depth, h, rise, tint) {
  const span = width / 2 + 0.61;
  for (const side of [1, -1]) {
    const face = sheet(1, 1, (u, v) => [
      side * (1 - v) * span,
      h - 0.41 + v * (rise + 0.41),
      (u - 0.5) * (depth + 1.04),
      tint
    ]);
    const uv = face.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (uv.getX(i) * (depth + 1.04)) / 3.5, (uv.getY(i) * Math.hypot(span, rise)) / 3.4);
    if (side === 1) face.setIndex([...face.index.array].reverse()).computeVertexNormals();
    b.slate.add(face);
    b.wood.box(dark, side * span, h - 0.44, 0, 0.16, 0.23, depth + 1.17);
    for (const s of [-1, 1])
      b.wood.box(
        oak,
        side * span * 0.5,
        h + rise * 0.5 - 0.205,
        s * (depth * 0.5 + 0.49),
        Math.hypot(span, rise + 0.41) + 0.15,
        0.23,
        0.16,
        [0, 0, -side * Math.atan2(rise + 0.41, span)]
      );
  }
  b.wood.box(dark, 0, h + rise, 0, 0.24, 0.25, depth + 1.62);
}

function house(batch, o, random) {
  const b = shop();
  const east = Math.abs(o.x) > Math.abs(o.z);
  const yaw = east ? (-Math.sign(o.x) * Math.PI) / 2 : o.z < 0 ? 0 : Math.PI;
  const w = east ? o.depth : o.width,
    d = east ? o.width : o.depth,
    h = o.height;
  const rise = 1 + w * 0.232;
  const trim = randomSequence(8771 * o.x + 123 * o.z);
  const plaster = chalk[Math.floor(random() * chalk.length)];
  const inn = o.inn || (o.kind === 'house' && o.x === 4 && o.z === 21);
  const paint =
    o.kind === 'hall' ? 0x436b74 : o.kind === 'forge' ? 0x984732 : colours[Math.floor(random() * colours.length)];
  const shade = inn ? 0x30688a : paint;
  b.stone.box(0xeedac2, 0, 0.38, 0, w + 0.115, 1.02, d + 0.115);
  b.walls.box(plaster, 0, h * 0.5 + 0.26, 0, w, h - 0.52, d);
  for (let i = 0; i < 4; i++) {
    const local = shop();
    frontage(local, i % 2 ? d : w, i % 2 ? w : d, h, shade, i === 0, i % 2 === 0, trim);
    place(b, local, { x: 0, z: 0 }, (i * Math.PI) / 2);
  }
  for (const side of [1, -1]) {
    const z = (side * d) / 2;
    const panel = sheet(1, 1, (u, v) => [(1 - v) * (u - 0.5) * w, h + rise * v, z, plaster]);
    if (side < 0) panel.setIndex([...panel.index.array].reverse()).computeVertexNormals();
    b.walls.add(panel);
    for (const t of [0, 0.225, -0.225]) {
      const beamH = (1 - Math.abs(t) * 2) * rise;
      b.wood.box(dark, t * w, h + beamH / 2, z, 0.194, beamH + 0.15, 0.169);
    }
  }
  if (inn) {
    // The golden bell above the blue door matches the latch on the room chest.
    const edge = d / 2 + 0.19;
    b.wood.box(dark, 0, 3.45, edge, 2.04, 1.22, 0.16);
    b.wood.box(shade, 0, 3.45, edge + 0.09, 1.89, 1.06, 0.04);
    b.metal.add(new T.TorusGeometry(0.42, 0.026, 5, 24), brass, 0, 3.45, edge + 0.14);
    b.metal.beam(0xffdd8a, [0, 3.33, edge + 0.15], [0, 3.65, edge + 0.15], 0.22, 0.095, 8);
    b.metal.add(new T.SphereGeometry(0.077, 8, 5), brass, 0, 3.26, edge + 0.17);
    for (const sign of [-1, 1]) {
      b.wood.box(oak, sign * 1.44, 2.48, edge, 0.134, 0.127, 0.61);
      lantern(b, sign * 1.44, 2.01, edge + 0.22);
    }
  }
  tiledSlope(b, w, d, h, rise, new T.Color(0xadb9c7).multiplyScalar(1.27 + random() * 0.68));
  const chimneyHeight = h + rise + random() * 1.25;
  b.stone.box(0xc0aa96, -0.26 * w, h + 1, -0.23 * d, 0.88, 2 * (chimneyHeight - h), 0.86);
  b.stone.box(0xfbe5d2, -0.26 * w, chimneyHeight + 0.95, -0.23 * d, 1.06, 0.32, 1.16);
  if (o.kind === 'hall' || o.kind === 'forge') {
    // Hanging trade sign. Crossed blades for Orrin, a hammer for Vey.
    const px = o.kind === 'hall' ? -1.46 : 1.46;
    b.wood.box(oak, px, 3.71, d / 2 + 0.8, 0.127, 0.15, 1.93);
    b.wood.add(new T.CylinderGeometry(0.61, 0.61, 0.12, 10), shade, px, 2.99, d / 2 + 1.22, [0, 0, Math.PI / 2]);
    for (const s of [-1, 1]) {
      const x = px + s * 0.072;
      b.metal.add(new T.TorusGeometry(0.57, 0.044, 5, 12), brass, x, 2.99, d / 2 + 1.22, [0, Math.PI / 2, 0]);
      if (o.kind === 'hall') {
        for (const k of [-1, 1]) {
          b.metal.box(0xf7d492, x, 2.99, d / 2 + 1.22, 0.052, 0.86, 0.087, [k * 0.67, 0, 0]);
          b.metal.box(brass, x, 2.81, d / 2 + 1.22 - k * 0.15, 0.065, 0.065, 0.32, [k * 0.67, 0, 0]);
        }
      } else {
        b.metal.box(brass, x, 2.94, d / 2 + 1.22, 0.081, 0.77, 0.11, [0.62, 0, 0]);
        b.metal.box(0xffdc8b, x, 3.17, d / 2 + 1.37, 0.091, 0.23, 0.58, [0.62, 0, 0]);
      }
    }
  }
  place(batch, b, o, yaw);
}

function belfry(batch, o, root) {
  const b = shop();
  const stone = 0xe5d4bd;
  for (const [y, h, r, r2] of [
    [-0.08, 0.89, 3.41, 3.24],
    [0.8, 6.62, 3.18, 2.84],
    [7.3, 0.69, 2.98, 3.27],
    [7.9, 0.32, 3.37, 3.37],
    [11.91, 0.52, 3.02, 3.38]
  ]) {
    b.stone.beam(stone, [0, y, 0], [0, y + h, 0], r, r2, 8);
  }
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8;
    const edge = shop();
    edge.stone.box(0xf1e3cf, 0, 3.65, 3.11, 0.47, 7.3, 0.48);
    edge.wood.box(dark, 0, 10, 2.79, 0.47, 4, 0.51);
    edge.wood.box(oak, 0, 11.69, 2.78, 0.71, 0.58, 0.68);
    edge.metal.box(brass, 0, 8.61, 2.79, 0.52, 0.17, 0.58);
    if (root && i % 2 === 0) hangStandard(edge);
    place(b, edge, { x: 0, z: 0 }, a);
    const alcove = shop();
    alcove.detail.box(glass, 0, 5.35, 2.754, 0.61, 1.83, 0.16);
    alcove.metal.box(brass, 0, 5.35, 2.86, 0.063, 1.83, 0.069);
    place(b, alcove, { x: 0, z: 0 }, a + tau / 16);
  }
  b.wood.box(oak, 0, 11.73, 0, 5.83, 0.49, 0.51);
  const brassBell = new T.LatheGeometry(
    [
      [0.22, 2.48],
      [0.52, 2.38],
      [0.68, 2.09],
      [0.79, 1.87],
      [0.91, 1],
      [1.07, 0.62],
      [1.38, 0.34],
      [1.42, 0.24],
      [1.31, 0.19],
      [1.16, 0.29],
      [0.81, 0.75],
      [0.39, 2.2]
    ].map((pair) => new T.Vector2(...pair)),
    32
  );
  const shell = root ? new Parts() : b.metal,
    striker = root ? new Parts() : b.metal;
  shell.add(brassBell, brass, 0, 9, 0);
  striker.beam(iron, [0, 9, 0], [0, 11.8, 0], 0.094);
  striker.add(new T.SphereGeometry(0.28, 10, 7), 0x73472c, 0, 9.01, 0);
  shell.add(new T.TorusGeometry(1.02, 0.055, 5, 22), 0xf2cd78, 0, 9.78, 0, [Math.PI / 2, 0, 0]);
  b.slate.beam(0x869db3, [0, 12.35, 0], [0, 13.39, 0], 3.78, 2.39, 8);
  b.slate.beam(0x8ca5c2, [0, 13.39, 0], [0, 18.35, 0], 2.49, 0.116, 8);
  b.metal.beam(brass, [0, 18, 0], [0, 19.67, 0], 0.12, 0.035);
  b.metal.add(new T.TorusGeometry(0.41, 0.072, 6, 16), brass, 0, 19.24, 0);
  place(batch, b, o);
  if (!root) return;
  const bronze = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.21,
    roughness: 0.47,
    side: T.DoubleSide
  });
  const bell = shell.finish(bronze),
    hammer = striker.finish(bronze);
  for (const part of [bell, hammer]) {
    part.geometry.translate(0, -11.57, 0);
    part.position.set(o.x, 11.57, o.z);
    root.add(part);
  }
  return (time) => {
    bell.rotation.z = 0.313 * Math.sin(2.36 * time);
    hammer.rotation.z = -0.104 * Math.sin(2.36 * time);
  };
}

function well(batch, o) {
  const b = shop();
  b.detail.beam(0x2c4f57, [0, 0, 0], [0, 0.62, 0], 0.89, 0.89, 16);
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 14; i++) {
      const a = ((i + 0.49 * j) * tau) / 14;
      b.stone.box(
        j === 2 ? 0xf5e9df : 0xbdb4ad,
        Math.sin(a) * 0.88,
        0.176 + j * 0.321,
        Math.cos(a) * 0.88,
        0.391,
        0.303,
        j === 2 ? 0.41 : 0.32,
        [0, a, 0]
      );
    }
  for (const s of [-1, 1]) b.wood.box(oak, s * 0.94, 1.26, 0, 0.168, 2.45, 0.176);
  b.wood.beam(oak, [-1.18, 1.82, 0], [1.18, 1.82, 0], 0.086);
  b.wood.beam(plank, [0, 1.9, 0], [0, 0.63, 0], 0.021);
  b.wood.beam(plank, [0.57, 0.97, 0.68], [0.57, 1.49, 0.68], 0.18, 0.25, 10);
  tiledSlope(b, 1.25, 0.86, 2.57, 0.55, 0x9fabb5);
  place(batch, b, o);
}

function stall(batch, o, random) {
  const b = shop();
  const cloth =
    { flasks: 0x2a5e4e, cloth: 0x394574, iron: 0x883b30 }[o.wares] || (o.x < 0 ? 0x883b30 : 0x336561);
  for (const x of [-1.55, 1.55])
    for (const z of [-0.74, 0.74]) {
      b.wood.box(oak, x, 1.2, z, 0.128, 2.4, 0.136);
    }
  b.wood.box(oak, 0, 0.52, 0, 3.17, 1.04, 1.56);
  b.wood.box(plank, 0, 1.05, 0, 3.53, 0.125, 1.82);
  for (let i = -6; i <= 6; i++) b.wood.box(i % 2 ? 0xa57444 : 0xa3663a, i * 0.244, 0.5, 0.81, 0.225, 0.96, 0.086);
  for (const h of [0.19, 0.856]) {
    b.wood.box(dark, 0, h, 0.873, 3.27, 0.118, 0.07);
    for (let i = -3; i <= 3; i++) b.metal.add(new T.OctahedronGeometry(0.031), brass, i * 0.473, h, 0.92);
  }
  if (o.wares === 'cloth') {
    // Rolled bolts on the trestle, each with its own pair of brass ties.
    for (let i = 0; i < 6; i++) {
      const x = i * 0.47 - 1.16;
      const tint = [0xd89646, 0xc7ba8f, 0x5c6377, 0x3b6452, 0x985144, 0x602d33][i];
      b.detail.beam(tint, [x, 1.31, -0.68], [x, 1.31, 0.68], 0.19, 0.19, 10);
      for (const z of [-0.44, 0.44]) b.metal.beam(brass, [x, 1.31, z], [x, 1.31, z + 0.053], 0.2, 0.2, 10);
    }
  } else if (o.wares === 'iron') {
    for (const x of [-1, 0, 1]) {
      for (let i = 0; i < 3; i++) {
        const u = x + (i === 2 ? 0 : i ? 0.21 : -0.21);
        b.metal.box(iron, u, i === 2 ? 1.47 : 1.23, 0, 0.4, 0.24, 1.05);
        b.metal.box(0x8f9fa1, u, i === 2 ? 1.59 : 1.35, 0, 0.32, 0.024, 0.98);
      }
    }
  } else if (o.x > 0 || o.wares === 'flasks') pottery(b, random);
  else
    for (const x of [-1, 0, 1]) {
      b.wood.box(0xb99866, x, 1.16, 0, 0.94, 0.2, 1.21);
      for (let j = 0; j < 19; j++) {
        const tint = [0xc99d31, 0x9a3922, 0x838d31][x + 1];
        b.detail.add(
          new T.IcosahedronGeometry(0.109, 0),
          tint,
          x + random() * 0.75 - 0.375,
          1.287 + random() * 0.11,
          random() - 0.5
        );
      }
    }
  for (let i = 0; i < 9; i++) {
    const tone = o.x > 0 ? (i === 1 || i === 7 ? 0xbe8c46 : cloth) : i % 2 ? 0xe0c898 : cloth;
    const u0 = -1.935 + i * 0.43;
    const high = o.x > 0 ? 0.23 : 0;
    b.detail.add(
      sheet(4, 8, (u, v) => [
        u0 + 0.43 * u,
        2.24 + high + Math.sin(v * Math.PI) * 0.55 - 0.047 * Math.sin(u * Math.PI),
        1.12 - v * 2.24,
        tone
      ])
    );
    for (const s of [-1, 1])
      b.detail.add(
        sheet(8, 1, (u, v) => [
          u0 + 0.43 * u,
          2.255 +
            high -
            0.047 * Math.sin(u * Math.PI) -
            (1 - v) * (o.x > 0 ? 0.38 - 0.24 * Math.abs(u - 0.5) : 0.154 + 0.135 * Math.sin(u * Math.PI)),
          s * 1.12,
          tone
        ])
      );
  }
  for (const s of [-1, 1]) b.wood.box(oak, 0, 2.22, 1.02 * s, 3.81, 0.125, 0.126);
  lantern(b, 1.5, 1.7, 1.06);
  place(batch, b, o, o.wares ? Math.PI / 2 : 0);
}

function finish(batch, group, maps, wind) {
  // Wrap six complete courses round the octagonal tower. Map the other
  // stones along each face so diagonal walls don't stretch into stripes.
  for (const geometry of batch.stone.geometries) {
    const { position, normal, uv } = geometry.attributes;
    const tower = geometry.type === 'CylinderGeometry';
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i);
      if (Math.abs(normal.getY(i)) > 0.9) uv.setXY(i, x * 0.289, z * 0.289);
      else {
        const across = x * normal.getZ(i) - z * normal.getX(i);
        uv.setXY(i, tower ? uv.getX(i) * 6 : across * 0.289, y * 0.289);
      }
    }
  }
  const masonry = new T.MeshLambertMaterial({ map: maps.stone, vertexColors: true });
  const walls = new T.MeshLambertMaterial({ map: maps.rock, vertexColors: true });
  for (const material of [masonry, walls]) {
    const stone = material === masonry;
    material.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 point;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
      #include <begin_vertex>
      point = ${stone ? 'vec3(uv.x,position.y,uv.y)' : 'position'};
      `
        );
      shader.fragmentShader =
        'varying vec3 point;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        vec2 p = ${stone ? 'point.xz' : 'vec2(point.x+point.z,point.y)*0.615'};
        vec3 patina = texture2D(map,p).rgb;
        float stain=texture2D(map,p*0.37).g;
        diffuseColor.rgb *= ${stone ? 'vec3(0.32,0.30,0.28)+patina*1.53' : '0.35+1.26*patina.r+0.84*stain'};
        diffuseColor.rgb *= 0.59+0.41*smoothstep(-0.13,1.2,point.y+stain*0.61);
      `
        );
    };
    material.customProgramCacheKey = () => (stone ? 'masonry' : 'walls');
  }
  const materials = {
    wood: timber(maps.wood),
    stone: masonry,
    walls,
    heat: new T.MeshBasicMaterial({ vertexColors: true }),
    detail: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    slate: new T.MeshLambertMaterial({ map: maps.roof, vertexColors: true, side: T.DoubleSide }),
    metal: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2, side: T.DoubleSide })
  };
  if (batch.panes.geometries.length) materials.panes = leadedGlass(maps.sky);
  if (batch.silk.geometries.length) materials.silk = standardSilk(wind);
  for (const [name, parts] of Object.entries(batch)) {
    if (!parts.geometries.length) continue;
    // Detailed buildings surround the court. Keep the distant roofline (no wind) in one draw per material.
    if (wind && (name === 'wood' || name === 'detail')) {
      // Use a vertex as a cheap sorting hint. Three computes bounds from
      // every vertex of the merged mesh, including beams across cells.
      const partitions = cells(parts.geometries, 18, ({ attributes: { position } }) => ({
        x: position.getX(0),
        z: position.getZ(0)
      }));
      for (const cluster of partitions) {
        const local = new Parts();
        local.geometries = cluster;
        group.add(local.finish(materials[name]));
      }
      parts.geometries.length = 0;
    } else group.add(parts.finish(materials[name]));
  }
}

function terrace(batch, relief) {
  for (const { x, z, nx, nz, span, angle } of relief.rim) {
    const u = x + nx * 0.47,
      v = z + nz * 0.47;
    const turn = [0, angle, 0];
    batch.stone.box(0xd0b79f, u, -0.52, v, span + 0.34, 2.62, 0.59, turn);
    batch.stone.box(0xfaebcb, u, 0.84, v, span + 0.24, 0.18, 0.74, turn);
    batch.stone.box(0xe8d8ba, u, 0.43, v, 0.33, 0.93, 0.88, turn);
    relief.shade.blot(u, v, 1.8, 1.54, 0.48);
  }
  // Leave the road open. The paired rails continue to the first pasture.
  for (const side of [-1, 1]) {
    let post;
    for (let j = 0; j < 9; j++) {
      const z = -39 - j * 2.66;
      const x = side * (6.7 + 0.14 * j) + Math.sin((-z - 34) * 0.101) * 3.1;
      const y = relief.surface(x, z);
      batch.wood.box(oak, x, y + 0.41, z, 0.15, 1.48, 0.16);
      relief.shade.blot(x - 0.51, z - 0.32, 0.88, 1.98, 0.36);
      if (post)
        for (const h of [0.48, 0.93])
          batch.wood.beam(
            0x997554,
            post.map((v, i) => (i === 1 ? v + h : v)),
            [x, y + h, z],
            0.081,
            0.082,
            4
          );
      post = [x, y, z];
    }
  }
}

export function* larkspire(group, relief, maps) {
  const random = randomSequence(577);
  if (relief.id === 'rookfast') {
    const streets = new T.Group();
    streets.position.y = relief.surface(0, 0);
    group.add(streets);
    group = streets;
  }
  const batch = shop();
  let ring;
  for (const o of relief.zone.solids) {
    if (o.kind === 'well') well(batch, o);
    if (relief.id === 'city' && o.kind === 'tower') ring = belfry(batch, o, group);
    if (o.kind === 'stall') stall(batch, o, random);
    if (['forge', 'hall', 'house'].includes(o.kind)) {
      house(batch, o, random);
      yield;
    }
    const w = o.radius || o.width / 2,
      d = o.radius || o.depth / 2;
    relief.shade.blot(o.x, o.z, w * 1.7, d * 1.84, 0.75);
    relief.shade.blot(o.x - o.height * 0.39, o.z - o.height * 0.21, w + o.height * 0.63, d + o.height * 0.4, 0.46);
  }
  if (relief.id === 'city') {
    terrace(batch, relief);
    yield;
    suburbs(group, relief, maps);
  }
  yield;
  batch.heat = new Parts();
  market(batch, relief);
  yield;
  const wind = { value: 0 };
  finish(batch, group, maps, wind);
  const flame = hearth(group, relief, maps);
  return (time, me) => {
    wind.value = time;
    flame(time);
    ring?.(me.pin ? time : 0);
  };
}

// Seen across the last field. Reuse the tower and roofline, skip interior street detail.
export function distantTown(group, relief, maps) {
  const random = randomSequence(562);
  const town = shop();
  const { project, landmarks } = globalThis.BellwardField;
  const [u, v] = project(relief.id, landmarks.tower);
  const base = relief.surface(u, v);
  const tower = shop();
  belfry(tower, { x: 0, z: 0 });
  place(town, tower, { x: u, z: v }, 0, base - 0.3);
  for (const side of [-1, 1])
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 4; col++) {
        if (side < 0 && col === 0 && row === 1) continue;
        const x = side * (9 + col * 10) + random() * 2;
        const z = v + 8 + row * 11 + random() * 2;
        roofline(town, relief, x, z, 0, random);
      }
  addDistant(town, group, maps);
}

// Keep the courtyard beyond the inn window as distant geometry only.
export function foundryView(group, maps) {
  const town = shop();
  const random = randomSequence(216);
  const court = { surface: () => -5.85 };
  const tower = shop();
  belfry(tower, { x: 0, z: 0 });
  place(town, tower, { x: -9.5, z: -52 }, 0, -7.45);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      roofline(town, court, side * (8 + i * 8.4) - 1, -23 + random() * 4, 0, random);
      roofline(town, court, side * (6 + i * 8.8), -38 + random() * 5, 0, random);
    }
  }
  town.detail.box(0x9d8967, 0, -5.97, -33, 100, 0.2, 60);
  addDistant(town, group, maps);
}

// The foundry terrace overlooks the rest of the city. Keep silhouettes
// behind the parapet and well outside the camera arm.
function suburbs(group, relief, maps) {
  const town = shop();
  const random = randomSequence(8576);
  for (let i = 0; i < 6; i++) roofline(town, relief, -49 + random() * 3, -28 + i * 11, Math.PI / 2, random);
  for (let i = 0; i < 7; i++) roofline(town, relief, -33 + i * 10, 43 + random() * 3, Math.PI, random);
  for (let i = 0; i < 5; i++) roofline(town, relief, -30 + i * 12, 54 + random() * 2, Math.PI, random);
  for (let i = 0; i < 3; i++) roofline(town, relief, -39 + i * 11, -46 + random() * 2, 0, random);
  addDistant(town, group, maps);
}

function roofline(town, relief, x, z, yaw, random) {
  const y = relief.surface(x, z);
  const w = 6.5 + random() * 2,
    d = 7.8;
  const h = (relief.city ? 5.7 : 4) + random() * 3;
  const home = shop();
  const plaster = chalk[Math.floor(random() * chalk.length)];
  home.walls.box(plaster, 0, h / 2 - 1.65, 0, w, h + 3.3, d);
  home.stone.box(0xd8cab7, 0, -0.41, 0, w + 0.21, 2.62, d + 0.1);
  for (const s of [-1, 1]) {
    const edge = s * (d / 2 + 0.065);
    const panel = sheet(1, 1, (u, v) => [(1 - v) * (u - 0.5) * w, h + 2.5 * v, edge, plaster]);
    if (s < 0) panel.setIndex([...panel.index.array].reverse()).computeVertexNormals();
    home.walls.add(panel);
    home.wood.box(dark, 0, h, edge, w, 0.31, 0.23);
    for (const u of [-w * 0.29, 0, w * 0.29]) home.detail.box(glass, u, h - 1.16, edge, 0.93, 1.21, 0.11);
    home.wood.box(oak, w * 0.49 * s, h / 2, -d / 2, w * 0.045, h, 0.37);
  }
  if (relief.city) {
    const face = d / 2 + 0.111;
    const paint = colours[Math.floor(random() * colours.length)];
    for (const sign of [-1, 1]) {
      const u = sign * w * 0.49;
      home.wood.box(dark, u, h / 2, face, 0.21, h, 0.21);
      home.wood.box(oak, u * 0.43, 0.5 * h, face, 0.15, h, 0.17);
      home.wood.beam(oak, [u * 0.46, h - 2.21, face], [u * 0.95, h - 1.81, face], 0.1, 0.11, 4);
      home.wood.box(dark, sign * (w / 2), h - 2.31, 0, 0.2, 0.23, d + 0.26);
      for (const side of [-1, 1])
        home.detail.box(glass, sign * w * 0.5, h - 1.37, side * d * 0.25, 0.12, 1.3, 1.03);
      windowFrame(home, sign * w * 0.315, 1.85, face, paint, false, random);
    }
    for (const y of [h - 2.33, 0.69]) home.wood.box(dark, 0, y, face, w + 0.1, 0.23, 0.26);
    for (const u of [-w * 0.29, 0, w * 0.29]) {
      home.wood.box(0xb2926c, u, h - 1.8, face, 1.37, 0.11, 0.36);
      home.panes.add(new T.PlaneGeometry(0.85, 1.13), glass, u, h - 1.16, face + 0.016);
      home.wood.box(oak, u, h - 1.16, face + 0.056, 0.07, 1.26, 0.06);
    }
    home.wood.box(dark, 0, 1.37, face, 2, 2.77, 0.32);
    home.wood.box(paint, 0, 1.31, face + 0.169, 1.67, 2.49, 0.12);
    home.wood.box(oak, 0, 2.83, face + 0.29, 2.52, 0.17, 0.78, [0.16, 0, 0]);
    home.stone.box(0xc7b18e, 0, 0.11, face + 0.45, 2.53, 0.29, 0.98);
    home.detail.box(glass, 0, h + 0.77, face, 0.62, 0.7, 0.08);
  }
  tiledSlope(home, w, d, h, 2.5, 0x8799ae);
  home.stone.box(0xe4ccb2, -w * 0.27, h + 1.37, 0, 0.95, 3.68, 1.13);
  place(town, home, { x, z }, yaw + (random() - 0.5) * 0.24, y);
  relief.shade?.blot(x, z, w * 1.13, d * 1.12, 0.89);
}

function addDistant(town, group, maps) {
  const model = new T.Group();
  finish(town, model, maps);
  for (const child of model.children) child.castShadow = child.receiveShadow = false;
  group.add(model);
}
