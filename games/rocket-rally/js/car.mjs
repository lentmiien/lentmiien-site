// Chunky toy rally cars. Local +Z is the nose, +X the driver's left.
import * as T from '../vendor/three.module.min.js';

const blue = 0x06d6da, teal = 0x008ba7, cream = 0xfff5d4;
const gold = 0xffb719, orange = 0xff590d, navy = 0x142343, rubber = 0x10182c;
const alloy = 0xb7d8ef, sky = 0x61ceff;
const halfPi = Math.PI / 2;

// Merge trim, tread and decals into one vertex-coloured mesh per moving part.
function parts() {
  const positions = [], normals = [], colors = [], indices = [], paintRanges = [];
  function add(geometry, paint, x = 0, y = 0, z = 0) {
    geometry.translate(x, y, z);
    const { position, normal } = geometry.attributes;
    const start = positions.length / 3;
    const color = new T.Color(paint);
    if (paint === blue || paint === teal) paintRanges.push([start, position.count, paint === teal]);
    for (let i = 0; i < position.count; i++) {
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      colors.push(color.r, color.g, color.b);
    }
    for (const index of geometry.index.array) indices.push(start + index);
    geometry.dispose();
  }
  function box(paint, x, y, z, w, h, d, radius = 0, pitch = 0) {
    const r = Math.min(radius, w / 2, h / 2, d / 2);
    const n = r ? 3 : 1;
    const g = new T.BoxGeometry(w, h, d, n, n, n);
    if (r) {
      // Pull the box's two inner rows up to the bevel, then round each edge.
      const { position, normal } = g.attributes;
      const inner = new T.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
      const sign = new T.Vector3(), bevel = new T.Vector3();
      for (let i = 0; i < position.count; i++) {
        sign.fromBufferAttribute(position, i);
        bevel.set(Math.abs(sign.x) > w / 3 ? Math.sign(sign.x) : 0,
          Math.abs(sign.y) > h / 3 ? Math.sign(sign.y) : 0,
          Math.abs(sign.z) > d / 3 ? Math.sign(sign.z) : 0).normalize();
        normal.setXYZ(i, bevel.x, bevel.y, bevel.z);
        sign.set(Math.sign(sign.x), Math.sign(sign.y), Math.sign(sign.z));
        sign.multiply(inner).addScaledVector(bevel, r);
        position.setXYZ(i, sign.x, sign.y, sign.z);
      }
    }
    add(g.rotateX(pitch), paint, x, y, z);
  }
  function panel(paint, ...corners) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(corners.flat(), 3));
    const triangles = [];
    for (let i = 2; i < corners.length; i++) triangles.push(0, i - 1, i);
    g.setIndex(triangles);
    g.computeVertexNormals();
    add(g, paint);
  }
  function mesh(material) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    const result = new T.Mesh(g, material);
    result.castShadow = !material.isMeshBasicMaterial;
    result.userData.paintRanges = paintRanges;
    return result;
  }
  return { add, box, panel, mesh };
}

function disc(radius, depth) {
  return new T.CylinderGeometry(radius, radius, depth, 24);
}

function buildWheel(material) {
  const { add, mesh } = parts();
  add(disc(0.67, 0.48).rotateZ(halfPi), rubber);
  for (const side of [-1, 1]) {
    add(new T.TorusGeometry(0.554, 0.121, 6, 28).rotateY(halfPi), rubber, side * 0.17);
  }
  for (let i = 0; i < 24; i++) {
    const tread = new T.BoxGeometry(0.42, 0.064, 0.135);
    add(tread.rotateY(i % 2 ? 0.15 : -0.15).translate(0, 0.663, 0).rotateX(i * Math.PI / 12),
      0x1b2640);
  }
  add(disc(0.465, 0.075).rotateZ(halfPi), navy, 0.234);
  add(new T.TorusGeometry(0.425, 0.042, 6, 28).rotateY(halfPi), gold, 0.275);
  for (let i = 0; i < 5; i++) {
    add(new T.BoxGeometry(0.08, 0.33, 0.125).rotateX(0.21)
      .translate(0.286, 0.249, 0).rotateX(i * Math.PI * 0.4), gold);
  }
  add(disc(0.163, 0.08).rotateZ(halfPi), orange, 0.315);
  add(disc(0.092, 0.1).rotateZ(halfPi), cream, 0.321);
  return mesh(material);
}

function canopy({ box, panel }) {
  // Outside pillars and continuous glass wrap around a high cab.
  const profile = [
    [-1.62, 1.35, 1.08], [-0.99, 2.15, 0.88], [-0.77, 2.24, 0.8575],
    [0.18, 2.24, 0.8575], [0.43, 2.14, 0.8825], [1.24, 1.35, 1.08],
  ];
  for (let i = 1; i < profile.length; i++) {
    const [z, y, w] = profile[i - 1], [z2, y2, w2] = profile[i];
    const glass = i === 1 || i === profile.length - 1;
    function strip(a, b, color) {
      panel(color, [a * w, y, z], [a * w2, y2, z2], [b * w2, y2, z2], [b * w, y, z]);
    }
    if (glass) {
      strip(-1, -0.89, blue);
      strip(-0.89, 0.89, navy);
      strip(0.89, 1, blue);
      const point = (u, t) => [
        u * T.MathUtils.lerp(w, w2, t),
        T.MathUtils.lerp(y, y2, t) + 0.006,
        T.MathUtils.lerp(z, z2, t),
      ];
      panel(0x134373, point(-0.85, 0.06), point(-0.85, 0.94), point(0.85, 0.94), point(0.85, 0.06));
      const front = i !== 1;
      const a = front ? 0.06 : 0.6, b = front ? 0.4 : 0.94;
      const shine = (u, t) => {
        const p = point(u, t);
        p[1] += 0.007;
        return p;
      };
      panel(0x287cb0, shine(-0.85, a), shine(-0.85, b), shine(0.85, b), shine(0.85, a));
      for (const u of [-0.61, -0.42]) {
        const shift = front ? 0.35 : -0.22;
        const width = u === -0.61 ? 0.12 : 0.045;
        panel(sky, shine(u, a), shine(u + shift, b), shine(u + shift + width, b),
          shine(u + width, a));
      }
    } else {
      strip(-1, -0.32, blue);
      strip(-0.32, -0.055, cream);
      strip(-0.055, 0.055, blue);
      strip(0.055, 0.32, cream);
      strip(0.32, 1, blue);
    }
  }
  for (const s of [-1, 1]) {
    const wall = (z, y, offset) => [s * (1.08 - (y - 1.35) * 0.25 + offset), y, z];
    panel(blue, ...profile.map(([z, y]) => wall(z, y, 0)));
    const pane = (paint, offset, ...points) => panel(paint, ...points.map(([z, y]) => wall(z, y, offset)));
    pane(navy, 0.008, [-1.43, 1.41], [-0.9, 2.1], [0.36, 2.1], [1.05, 1.41]);
    pane(0x19487b, 0.016, [-1.32, 1.46], [-0.87, 2.05], [-0.56, 2.05], [-0.56, 1.46]);
    pane(0x164b80, 0.016, [-0.44, 1.46], [-0.44, 2.05], [0.32, 2.05], [0.91, 1.46]);
    pane(0x257eb2, 0.024, [-0.44, 1.75], [-0.44, 2.05], [0.32, 2.05], [0.62, 1.75]);
    pane(sky, 0.032, [0.21, 1.75], [-0.07, 2.05], [0.07, 2.05], [0.35, 1.75]);
    box(navy, s * 1.125, 1.51, 0.78, 0.27, 0.09, 0.14, 0.04);
    box(gold, s * 1.299, 1.58, 0.78, 0.31, 0.2, 0.23, 0.08);
    box(0x277799, s * 1.3, 1.58, 0.666, 0.223, 0.11, 0.03, 0.01);
  }
}

function bodywork(material, lit) {
  const body = parts(), lights = parts();
  const { box, add, panel } = body;
  // Lower dark chassis, main shell, rockers and wheel arches.
  box(navy, 0, 0.59, 0, 2.36, 0.53, 4.98, 0.18);
  box(blue, 0, 1.03, 0, 2.48, 0.81, 5.15, 0.24);
  for (const side of [-1, 1]) {
    box(teal, side * 1.226, 0.68, 0, 0.14, 0.29, 2.13, 0.066);
    box(gold, side * 1.29, 0.64, 0, 0.14, 0.1, 2.06, 0.045);
    for (const z of [-1.56, 1.56]) {
      add(new T.TorusGeometry(0.837, 0.105, 8, 22, Math.PI)
        .rotateY(halfPi).scale(2.25, 0.94, 1), blue, side * 1.312, 0.678, z);
    }
    // Round number plaques with a forward-raked 7.
    add(disc(0.315, 0.061).rotateZ(halfPi), teal, side * 1.25, 1.055, -0.032);
    add(disc(0.267, 0.065).rotateZ(halfPi), cream, side * 1.26, 1.055, -0.032);
    const decal = (z, y) => [side * 1.296, 1.055 + (y - 1.055) * 0.9, -0.032 - side * z];
    panel(navy, decal(-0.16, 1.24), decal(0.16, 1.24), decal(0.16, 1.145), decal(-0.16, 1.145));
    panel(navy, decal(0.052, 1.15), decal(0.16, 1.15), decal(-0.017, 0.853), decal(-0.14, 0.853));
    // Carry the roof stripes down over the rounded nose and tail.
    for (const end of [-1, 1]) {
      const path = [[end > 0 ? 1.02 : 1.33, 1.441], [2.335, 1.441], [2.51, 1.37], [2.581, 1.195]];
      for (let i = 1; i < path.length; i++) {
        const [z, y] = path[i - 1], [z2, y2] = path[i];
        panel(cream, [side * 0.05, y, end * z], [side * 0.282, y, end * z],
          [side * 0.282, y2, end * z2], [side * 0.05, y2, end * z2]);
      }
    }
  }
  canopy(body);

  // A smiling front intake below round rally lights.
  box(navy, 0, 0.604, 2.49, 2.48, 0.32, 0.34, 0.119);
  box(gold, 0, 0.485, 2.511, 2.525, 0.128, 0.391, 0.056);
  box(teal, 0, 0.625, -2.48, 2.52, 0.34, 0.33, 0.14);
  box(navy, 0, 0.53, -2.546, 2.45, 0.24, 0.237, 0.095);
  const smile = (x, y) => [x, y, 2.582];
  panel(navy, smile(-0.56, 1.034), smile(-0.365, 0.826), smile(0.365, 0.826), smile(0.56, 1.034));
  box(alloy, 0, 0.927, 2.591, 0.722, 0.041, 0.02, 0.01);
  box(navy, 0, 1.023, -2.543, 2.265, 0.451, 0.177, 0.086);
  box(gold, 0, 1.014, -2.649, 0.588, 0.27, 0.086, 0.04);
  box(navy, 0, 1.014, -2.692, 0.463, 0.163, 0.023, 0.011);
  for (const x of [-0.11, 0, 0.11]) {
    box(cream, x, 1.014, -2.707, 0.052, 0.106, 0.015);
  }
  for (const s of [-1, 1]) {
    add(disc(0.326, 0.204).rotateX(halfPi), navy, s * 0.837, 1.122, 2.492);
    add(disc(0.263, 0.194).rotateX(halfPi), gold, s * 0.837, 1.122, 2.52);
    lights.add(disc(0.209, 0.121).rotateX(halfPi), 0xfffee2, s * 0.837, 1.122, 2.564);
    lights.box(orange, s * 0.957, 0.688, 2.668, 0.332, 0.09, 0.032, 0.016);
    for (const x of [0.606, 0.94]) {
      lights.add(disc(0.143, 0.091).rotateX(halfPi), 0xff2951, s * x, 1.035, -2.614);
      lights.add(disc(0.074, 0.094).rotateX(halfPi), 0xffbe8f, s * x, 1.035, -2.623);
    }
    add(disc(0.115, 0.16).rotateX(halfPi), alloy, s * 0.824, 0.556, -2.64);
    add(disc(0.076, 0.169).rotateX(halfPi), rubber, s * 0.824, 0.556, -2.65);
    box(navy, s * 0.81, 1.626, -2.175, 0.109, 0.51, 0.245, 0.042, -0.28);
    box(orange, s * 1.386, 1.956, -2.256, 0.116, 0.39, 0.706, 0.056, -0.14);
    box(cream, s * 1.03, 1.998, -2.245, 0.146, 0.019, 0.489, 0, 0.13);
  }
  box(gold, 0, 1.914, -2.25, 2.786, 0.165, 0.574, 0.071, 0.13);
  box(orange, 0, 1.957, -2.516, 2.739, 0.105, 0.084, 0.04);
  return [body.mesh(material), lights.mesh(lit)];
}

function truckBody(material, lit) {
  const body = parts(), lights = parts();
  const { box, add } = body;
  // Raised chassis, chunky bonnet and a tall wraparound cab.
  box(navy, 0, 0.94, 0, 2.13, 0.58, 4.85, 0.2);
  box(blue, 0, 1.5, 0, 2.58, 0.75, 5.09, 0.16);
  box(blue, 0, 2.24, 0.29, 2.28, 1.23, 1.88, 0.19);
  box(navy, 0, 2.32, 0.31, 2.31, 0.78, 1.95, 0.15);
  box(0x185685, 0, 2.33, 0.31, 2.33, 0.64, 1.98, 0.14);
  box(0x2693c3, 0, 2.51, 0.31, 2.34, 0.28, 2, 0.1);
  box(blue, 0, 2.78, 0.29, 2.42, 0.26, 2.08, 0.12);
  box(navy, 0, 2.95, 0.89, 2.06, 0.18, 0.31, 0.06);
  for (let i = -2; i <= 2; i++) {
    add(disc(0.182, 0.22).rotateX(halfPi), gold, i * 0.4, 3.04, 0.94);
    lights.add(disc(0.137, 0.2).rotateX(halfPi), cream, i * 0.4, 3.04, 0.97);
  }
  // Ribbed load bed and chequered tailgate.
  box(navy, 0, 1.87, -1.48, 2.27, 0.12, 1.66, 0.06);
  for (let i = -3; i <= 3; i++) box(0x344465, i * 0.29, 1.93, -1.46, 0.1, 0.04, 1.45, 0.02);
  box(blue, 0, 1.92, -2.39, 2.54, 0.48, 0.32, 0.08);
  box(teal, 0, 1.73, -2.56, 1.64, 0.48, 0.06, 0.03);
  box(alloy, 0, 1.88, -2.61, 0.41, 0.08, 0.05, 0.02);
  for (let i = -3; i <= 3; i++) box(cream, i * 0.22, 1.62 + (i & 1) * 0.21, -2.6, 0.22, 0.21, 0.03);
  box(navy, 0, 1.5, 2.54, 1.38, 0.64, 0.18, 0.085);
  for (const y of [1.33, 1.5, 1.67]) box(alloy, 0, y, 2.64, 1.16, 0.063, 0.05, 0.024);
  for (const s of [-1, 1]) {
    box(blue, s * 1.12, 1.94, -1.45, 0.31, 0.44, 1.84, 0.075);
    box(blue, s * 1.086, 2.32, 1.19, 0.21, 0.92, 0.24, 0.07);
    box(blue, s * 1.086, 2.32, -0.566, 0.21, 0.92, 0.3, 0.07);
    box(navy, s * 1.167, 2.32, 0.024, 0.07, 0.82, 0.094);
    box(gold, s * 1.325, 2.15, 1.05, 0.45, 0.32, 0.23, 0.093);
    box(cream, s * 0.35, 1.88, 1.8, 0.31, 0.018, 1.17);
    box(cream, s * 0.35, 2.913, 0.29, 0.31, 0.018, 1.87);
    for (let i = -1; i <= 1; i++) box(cream, s * 1.3, 1.36 + (i & 1) * 0.23, 0.23 * i, 0.03, 0.23, 0.23);
    box(gold, s * 1.286, 1.03, 0, 0.45, 0.14, 1.18, 0.06);
    box(navy, s * 0.99, 1.52, 2.53, 0.55, 0.54, 0.14, 0.065);
    lights.box(cream, s * 0.99, 1.58, 2.61, 0.44, 0.25, 0.06, 0.03);
    lights.box(orange, s * 0.99, 1.36, 2.61, 0.44, 0.084, 0.06, 0.03);
    lights.box(0xff204a, s * 1.025, 1.73, -2.55, 0.28, 0.61, 0.16, 0.078);
    lights.box(cream, s * 1.025, 1.63, -2.633, 0.25, 0.12, 0.03);
    box(navy, 0, 1.035, s * 2.49, 2.75, 0.38, 0.4, 0.12);
    box(gold, 0, 0.935, s * 2.63, 2.45, 0.094, 0.16, 0.04);
    for (const z of [-1.49, 1.49]) {
      add(new T.TorusGeometry(1.057, 0.11, 6, 22, Math.PI)
        .rotateY(halfPi).scale(2.3, 1, 1), teal, s * 1.366, 0.982, z);
    }
  }
  return [body.mesh(material), lights.mesh(lit)];
}

function buggyBody(material, lit) {
  const body = parts(), lights = parts();
  const { box, add, panel } = body;
  function tube(color, radius, from, to) {
    const a = new T.Vector3(...from), b = new T.Vector3(...to);
    const center = a.clone().lerp(b, 0.5);
    const rod = new T.CylinderGeometry(radius, radius, a.distanceTo(b), 10);
    rod.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize()));
    add(rod, color, center.x, center.y, center.z);
  }
  // Low open tub, sloped nose and exposed suspension.
  box(navy, 0, 0.52, 0, 1.72, 0.33, 4.53, 0.15);
  box(blue, 0, 0.84, -0.31, 1.99, 0.56, 4.29, 0.2);
  box(blue, 0, 1.03, 1.46, 1.75, 0.47, 1.97, 0.19, 0.22);
  box(gold, 0, 1.27, 1.46, 0.47, 0.02, 1.72, 0, 0.22);
  box(navy, 0, 0.67, 2.39, 2.2, 0.21, 0.27, 0.1);
  box(blue, 0, 1.17, -1.73, 2.11, 0.58, 1.68, 0.19);
  box(navy, 0, 1.08, -2.54, 2.12, 0.39, 0.17, 0.082);
  for (let i = -2; i <= 2; i++) box(alloy, i * 0.18, 1.48, -1.61, 0.085, 0.1, 0.81, 0.04);
  for (const s of [-1, 1]) {
    box(navy, 0, 0.66, s * 1.56, 3.12, 0.22, 0.23);
    box(blue, s * 0.956, 1.026, -0.05, 0.27, 0.61, 1.96, 0.1);
    box(gold, s * 1.08, 1.09, -0.05, 0.09, 0.14, 1.74, 0.04);
    tube(alloy, 0.081, [s * 0.64, 1.36, 1.38], [s * 1.48, 0.65, 1.56]);
    add(disc(0.284, 0.21).rotateX(halfPi), navy, s * 0.74, 1.12, 2.24);
    lights.add(disc(0.218, 0.21).rotateX(halfPi), cream, s * 0.74, 1.12, 2.27);
    lights.box(0xff2444, s * 0.77, 1.09, -2.63, 0.42, 0.2, 0.09, 0.04);
    add(disc(0.125, 0.19).rotateX(halfPi), alloy, s * 0.21, 1.07, -2.63);
    add(disc(0.085, 0.2).rotateX(halfPi), rubber, s * 0.21, 1.07, -2.64);
    // Bucket seats, roll bars and a raised rear wing.
    box(navy, s * 0.434, 1.386, -0.549, 0.75, 0.84, 0.38, 0.16, -0.19);
    box(orange, s * 0.434, 1.475, -0.424, 0.59, 0.49, 0.19, 0.09, -0.19);
    box(gold, s * 0.434, 1.834, -0.647, 0.48, 0.26, 0.31, 0.12);
    const rear = [s * 0.805, 2.18, -0.76], front = [s * 0.805, 2.18, 0.24];
    tube(navy, 0.083, [s * 0.915, 1.29, -1.73], rear);
    tube(navy, 0.083, [s * 0.915, 1.29, -0.76], rear);
    tube(navy, 0.083, rear, front);
    tube(navy, 0.083, front, [s * 0.913, 1.28, 0.93]);
    box(navy, s * 0.748, 1.76, -2.153, 0.124, 0.915, 0.181, 0.06, -0.39);
    box(orange, s * 1.462, 2.255, -2.341, 0.115, 0.48, 0.782, 0.055, 0.21);
    box(cream, s * 1.152, 2.29, -2.34, 0.145, 0.02, 0.512, 0, 0.21);
  }
  box(navy, 0, 2.18, 0.24, 1.766, 0.166, 0.166, 0.08);
  box(navy, 0, 2.18, -0.76, 1.766, 0.166, 0.166, 0.08);
  box(blue, 0, 2.194, -2.34, 2.895, 0.18, 0.685, 0.082, 0.21);
  box(gold, 0, 2.277, -2.646, 2.863, 0.12, 0.133, 0.06);
  // Whip flag behind the passenger seat.
  tube(navy, 0.027, [0.93, 1.38, -1.21], [0.93, 3.05, -1.54]);
  panel(orange, [0.93, 3.05, -1.54], [0.93, 2.53, -1.437], [1.53, 2.78, -2.06]);
  return [body.mesh(material), lights.mesh(lit)];
}

// Clip-on booster pods sit below the wing. The bright cores are unlit so
// flames stay readable even on the shaded side of the car.
function rockets(material, lit) {
  const housing = parts(), plume = parts();
  for (const s of [-1, 1]) {
    const x = s * 0.814;
    const collar = (color, radius, depth, z) => {
      housing.add(disc(radius, depth).rotateX(halfPi), color, x, 1.071, z);
    };
    collar(navy, 0.464, 0.47, -2.709);
    collar(gold, 0.499, 0.314, -2.797);
    collar(orange, 0.519, 0.101, -2.887);
    housing.add(new T.CylinderGeometry(0.3, 0.44, 0.53, 20).rotateX(halfPi), navy, x, 1.071, -3.139);
    collar(alloy, 0.47, 0.135, -3.374);
    collar(orange, 0.387, 0.121, -3.411);
    for (let i = 0; i < 8; i++) {
      housing.add(new T.BoxGeometry(0.081, 0.089, 0.296).translate(0, 0.392, 0)
        .rotateZ(Math.PI / 4 * i), alloy, x, 1.071, -3.143);
    }
    // A succession of tapered jets ending in a bright, pointed tip.
    for (const [z, length, radius, end, color] of [
      [0, 0.38, 0.332, 0.437, 0xfe510b],
      [0.38, 0.65, 0.437, 0.261, gold],
      [1.03, 0.72, 0.261, 0.172, 0xfffc9b],
      [1.75, 0.78, 0.172, 0, cream],
    ]) {
      plume.add(new T.CylinderGeometry(radius, end, length, 10, 1, true)
        .rotateX(halfPi), color, x, 1.071, -z - length / 2);
    }
  }
  const pods = housing.mesh(material), flames = plume.mesh(lit);
  flames.position.z = -3.464;
  pods.add(flames);
  pods.visible = false;
  return { pods, flames };
}

function accessories(paint) {
  const magnet = parts();
  magnet.box(navy, 0, 2.27, -0.37, 1.08, 0.13, 0.51, 0.05);
  magnet.add(new T.TorusGeometry(0.47, 0.17, 8, 18, Math.PI).rotateZ(Math.PI),
    0xf82858, 0, 2.89, -0.37);
  for (const side of [-1, 1]) {
    magnet.add(disc(0.17, 0.25), 0xf82858, side * 0.47, 3.01, -0.37);
    magnet.add(disc(0.18, 0.23), cream, side * 0.47, 3.25, -0.37);
  }
  const shocks = parts();
  for (const side of [-1, 1]) {
    shocks.box(navy, 0, 0.5, side * 1.56, 2.6, 0.22, 0.33);
    shocks.box(navy, 0, 0.49, side * 2.37, 2.08, 0.18, 0.38, 0.06);
    for (const x of [-0.73, 0.73]) {
      shocks.box(navy, x, 0.5, side * 1.98, 0.23, 0.17, 0.94);
      shocks.add(disc(0.092, 0.82), navy, x, 0.87, side * 2.38);
      for (let i = 0; i < 4; i++) {
        shocks.add(new T.TorusGeometry(0.19, 0.066, 6, 12).rotateX(halfPi - 0.19),
          0x18ffd7, x, 0.64 + i * 0.155, side * 2.38);
      }
    }
  }
  return { magnet: magnet.mesh(paint), shocks: shocks.mesh(paint) };
}

export function createCar(id = 'racer') {
  const car = new T.Group();
  const paint = new T.MeshPhongMaterial({
    vertexColors: true, side: T.DoubleSide, shininess: 35, specular: 0x262c38,
  });
  const lit = new T.MeshBasicMaterial({ vertexColors: true });
  const truck = id === 'truck', buggy = id === 'buggy';
  const buildBody = truck ? truckBody : buggy ? buggyBody : bodywork;
  const [body, lamps] = buildBody(paint, lit);
  const { pods, flames } = rockets(paint, lit);
  const { magnet, shocks } = accessories(paint);
  if (truck) {
    magnet.position.set(0, 0.66, 0.34);
    pods.position.y = 0.31;
    shocks.position.y = 0.29;
  } else if (buggy) {
    magnet.position.z = -0.39;
  }
  magnet.visible = shocks.visible = false;
  body.add(lamps, pods, magnet);
  car.add(body, shocks);
  const wheels = [];
  const rim = buildWheel(paint);
  const axle = truck ? 1.49 : 1.56;
  const track = truck ? 1.61 : buggy ? 1.437 : 1.332;
  const tyreWidth = truck ? 1.6 : buggy ? 1.29 : 1;
  for (const s of [-1, 1]) {
    for (const z of [-axle, axle]) {
      const wheel = rim.clone();
      const size = truck ? 1.37 : buggy && z < 0 ? 1.17 : 1;
      wheel.position.set(s * track, 0.695 * size, z);
      wheel.scale.set(s * tyreWidth, size, size);
      wheel.rotation.order = 'YXZ';
      wheels.push(wheel);
      car.add(wheel);
    }
  }
  car.userData.rally = { body, wheels, pods, flames, magnet, shocks, last: 0 };
  return car;
}

export function setPaint(car, hex) {
  const { body } = car.userData.rally;
  const colors = body.geometry.attributes.color;
  const primary = new T.Color(hex);
  const shaded = primary.clone().multiplyScalar(0.45);
  for (const [start, count, dark] of body.userData.paintRanges) {
    const color = dark ? shaded : primary;
    for (let i = start; i < start + count; i++) colors.setXYZ(i, color.r, color.g, color.b);
  }
  colors.needsUpdate = true;
}

export function updateCar(car, {
  time = 0, speed = 0, steer = 0, boost = false, airborne = false, magnet = false, spring = false,
}) {
  const rally = car.userData.rally;
  const { body, wheels, pods, flames } = rally;
  const dt = T.MathUtils.clamp(time - rally.last, 0, 0.1);
  rally.last = time;
  const movement = Math.min(1, Math.abs(speed) / 12);
  for (const wheel of wheels) {
    wheel.rotation.x += speed * dt / wheel.position.y;
    wheel.rotation.y = wheel.position.z > 0 ? -steer * 0.35 : 0;
  }
  rally.magnet.visible = magnet;
  rally.shocks.visible = spring;
  const lift = spring ? 0.71 + 0.08 * Math.sin(time * 10) : 0;
  body.position.y = lift + (airborne ? 0.061 : Math.sin(time * 16) * movement * 0.018);
  body.rotation.z = -steer * movement * 0.033;
  body.rotation.x = boost ? -0.016 : 0;
  pods.visible = Boolean(boost);
  if (boost) flames.scale.z = 1.06 + Math.sin(time * 42) * 0.135 + Math.sin(time * 20) * 0.09;
}
