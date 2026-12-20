import * as T from '../vendor/three.module.min.js';

const TAU = Math.PI * 2;
const cream = 0xfff6d9, red = 0xf14653, gold = 0xffbc28, blue = 0x3579ce;
const plum = 0x423767, cocoa = 0x99502f, mint = 0x27c9a9, rose = 0xff609a;
const skies = {
  cove: {
    sea: [0x10bcdb, 0x13bfde, 0x0fbbd8], foam: 0x6deee2, shore: 0xffdd94,
    rock: 0xad7870, edge: 0x26b784, grass: 0x83df50, hills: [0x46c79a, 0x4bd78e],
  },
  candy: {
    sea: [0xff9cc6, 0xf999c3, 0xff9fc5], foam: 0xffcece, shore: 0xffb255,
    rock: 0xac554a, edge: 0xff6f9e, grass: 0xfff3ce, hills: [0x9960cc, 0xff7191],
  },
  frost: {
    sea: [0x58c4ed, 0x52bce9, 0x57bfea], foam: 0xa7edff, shore: 0xeeffff,
    rock: 0x7684c9, edge: 0x87d7ff, grass: 0xf6ffff, hills: [0x5068bb, 0x6297d6],
  },
};

// Parts with the same shape share a draw call, including across islands.
function batch(parent) {
  const paints = new Map();
  const helper = new T.Object3D();
  let frame = new T.Matrix4();

  function transform(x, y, z, w, h, d, yaw, tilt, pitch) {
    helper.position.set(x, y, z);
    helper.scale.set(w, h, d);
    helper.rotation.set(pitch, yaw, tilt, 'YXZ');
    helper.updateMatrix();
    return helper.matrix.premultiply(frame);
  }

  function part(geo, color, x, y, z, w, h, d, yaw = 0, tilt = 0, pitch = 0) {
    if (!paints.has(geo)) paints.set(geo, []);
    paints.get(geo).push({ color, matrix: transform(x, y, z, w, h, d, yaw, tilt, pitch).clone() });
  }

  function local(x, y, z, scale, yaw, draw, tilt = 0) {
    const saved = frame;
    frame = transform(x, y, z, scale, scale, scale, yaw, tilt, 0).clone();
    draw();
    frame = saved;
  }

  function finish(material) {
    for (const [geo, parts] of paints) {
      const mesh = new T.InstancedMesh(geo, material, parts.length);
      parts.forEach(({ matrix, color }, i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, new T.Color(color));
      });
      mesh.computeBoundingSphere();
      parent.add(mesh);
    }
    paints.clear();
  }

  return { part, local, finish };
}

export function createWorld(stage, route) {
  const root = new T.Group();
  const candy = stage === 'candy', frost = stage === 'frost';
  const theme = skies[stage];
  let seed = 1978;
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const material = new T.MeshLambertMaterial();
  const scenery = batch(root);
  const { part, local } = scenery;
  const box = new T.BoxGeometry();
  const rock = new T.DodecahedronGeometry();
  const puff = new T.SphereGeometry(1, 10, 6);
  const drum = new T.CylinderGeometry(1, 1, 1, 12);
  const taper = new T.CylinderGeometry(0.78, 1, 1, 12);
  const cone = new T.ConeGeometry(1, 1, 9);
  const disc = new T.CircleGeometry(1, 12).rotateX(-Math.PI / 2);
  const rotors = [];

  // A low-contrast mosaic beneath the islands and little broken lines of light.
  const water = [], colors = [];
  const n = 38;
  for (let x = -760; x < 760; x += n) {
    for (let z = -760; z < 760; z += n) {
      water.push(x, 0, z, x, 0, z + n, x + n, 0, z, x + n, 0, z, x, 0, z + n, x + n, 0, z + n);
      for (let i = 0; i < 2; i++) {
        const c = new T.Color(theme.sea[Math.floor(rand() * 3)]);
        for (let j = 0; j < 3; j++) colors.push(c.r, c.g, c.b);
      }
      if (x * x + z * z > 530 * 530) continue;
      const u = x + n * rand(), v = z + n * rand();
      part(disc, theme.foam, u, 0.12, v, 2 + 4 * rand(), 1, 0.45, -0.15);
      part(disc, 0xe6ffff, u + 3, 0.13, v + 2.3, 1 + 2 * rand(), 1, 0.33, -0.15);
    }
  }
  const sea = new T.BufferGeometry();
  sea.setAttribute('position', new T.Float32BufferAttribute(water, 3));
  sea.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  root.add(new T.Mesh(sea, new T.MeshBasicMaterial({ vertexColors: true })));

  function palm() {
    part(taper, cocoa, 0, 5, 0, 0.95, 11, 0.95, 0, -0.16);
    for (let i = 0; i < 7; i++) {
      local(0.8, 10, 0, 1, TAU * i / 7, () => {
        const lift = i % 2 ? 1.4 : 0.4;
        part(rock, i % 2 ? 0x31c86f : 0x179d67, 0, lift, 3, 1.6, 0.65, 4.3, 0, 0, -lift / 4);
        part(rock, 0x12a56b, 0, lift - 0.7, 6.4, 1.25, 0.47, 2.7, 0, 0, 0.85);
      });
    }
    for (let i = -1; i <= 1; i++) part(rock, cocoa, 0.9 + i, 9, 0.5, 0.85, 1, 0.85);
  }

  function pine() {
    part(box, cocoa, 0, 1, 0, 1.3, 3, 1.3);
    for (let i = 0; i < 3; i++) {
      const r = 4.8 - i;
      part(cone, i % 2 ? 0x268b82 : 0x277b74, 0, i * 3.5 + 5, 0, r, 8, r);
      part(cone, 0xf3ffff, 0, i * 3.5 + 6.5, 0, r * 0.9, 7, r * 0.9);
    }
  }

  // A peppermint on a stick. The two interleaved chains twist in from the rim.
  function sweet() {
    part(drum, cream, 0, 6.5, 0, 0.68, 13, 0.68);
    const color = rand() < 0.5 ? red : 0x954ad2;
    part(drum, color, 0, 14, 0, 5.8, 1.4, 5.8, 0, 0, Math.PI / 2);
    for (let i = 0; i < 22; i++) {
      const a = i * 0.4, r = 0.22 * i;
      part(rock, cream, r * Math.sin(a), 14 + r * Math.cos(a), 0, 1.4, 1, 1.3, 0, -a);
    }
  }

  function house() {
    const roof = candy ? rose : rand() < 0.5 ? red : blue;
    part(box, frost ? cocoa : cream, 0, 4.5, 0, 12, 9, 9);
    part(box, roof, 0, 9.8, 0, 10, 10, 10, 0, 0.785);
    for (const side of [-1, 1]) {
      part(box, frost ? 0xf6ffff : roof, side * 3.7, 13.3, 0, 11, 1.4, 12, 0, -0.785 * side);
      part(box, cocoa, 0, 2.9, side * 4.6, 3, 5.8, 0.4);
      for (const dx of [-4, 4]) part(box, frost ? gold : blue, dx, 5, side * 4.6, 2.2, 3, 0.4);
    }
    part(box, cocoa, 4.4, 15, -2.4, 2.2, 6, 2.2);
  }

  function beacon() {
    for (let i = 0; i < 4; i++) {
      const r = 9 - i;
      part(taper, i % 2 ? cream : red, 0, 4 + i * 8, 0, r, 10, r);
    }
    part(drum, plum, 0, 33, 0, 8, 2, 8);
    part(drum, gold, 0, 38, 0, 5, 8, 5);
    for (let i = 0; i < 6; i++) {
      const a = TAU * i / 6;
      part(box, plum, Math.cos(a) * 5, 38, Math.sin(a) * 5, 0.65, 8, 0.65);
      part(box, plum, Math.cos(a) * 7.8, 35.5, Math.sin(a) * 7.8, 0.5, 4, 0.5);
    }
    part(drum, plum, 0, 37.3, 0, 8, 0.6, 8);
    part(cone, red, 0, 45, 0, 8, 7, 8);
    part(puff, gold, 0, 49, 0, 1.7, 1.7, 1.7);
    for (let i = 0; i < 4; i++) {
      local(0, 0, 0, 1, TAU * i / 4, () => {
        part(box, plum, 0, 12, 7.4, 2.6, 4, 0.8);
        part(box, plum, 0, 28, 5.6, 2.3, 3.5, 0.8);
      });
    }
  }

  function mill(x, y, z, scale, yaw) {
    local(x, y, z, scale, yaw, () => {
      part(taper, cream, 0, 12, 0, 10, 26, 10);
      part(cone, red, 0, 31, 0, 11, 13, 11);
      part(drum, cocoa, 0, 10, 0, 11, 1.5, 11);
      part(box, cocoa, 0, 4, 9, 4, 8, 1.5);
      part(puff, gold, 0, 23, 11, 3, 3, 3);
    });
    const pivot = new T.Group();
    pivot.position.set(x + 10 * scale * Math.sin(yaw), y + 23 * scale, z + 10 * scale * Math.cos(yaw));
    pivot.rotation.order = 'YXZ';
    pivot.rotation.y = yaw;
    pivot.scale.setScalar(scale);
    const rotor = batch(pivot);
    for (let i = 0; i < 4; i++) {
      rotor.local(0, 0, 0, 1, 0, () => {
        rotor.part(box, cocoa, 0, 10, 0, 1.7, 20, 1.4);
        rotor.part(box, cream, 2.3, 13, 0, 3.4, 14, 0.6);
        rotor.part(box, red, 2.3, 18, 0, 3.6, 3, 0.8);
      }, i * TAU / 4);
    }
    rotor.finish(material);
    root.add(pivot);
    rotors.push(pivot);
  }

  function cake() {
    for (let i = 0; i < 3; i++) {
      const r = 21 - i * 5;
      part(drum, i === 1 ? rose : cocoa, 0, i * 11 + 6, 0, r, 12, r);
      part(drum, cream, 0, i * 11 + 11, 0, r + 0.7, 3.5, r + 0.7);
      for (let j = 0; j < 12; j++) {
        const angle = TAU * j / 12;
        part(puff, j % 2 ? red : mint, Math.sin(angle) * (r - 2), i * 11 + 13,
          Math.cos(angle) * (r - 2), 2, 2.5, 2);
      }
    }
    part(puff, red, 0, 39, 0, 6, 6, 6);
    part(box, mint, 1, 46, 0, 1.3, 8, 1.3, 0, -0.42);
  }

  function snowman() {
    part(puff, cream, 0, 12, 0, 14, 14, 14);
    part(puff, cream, 0, 30, 0, 10, 10, 10);
    part(drum, red, 0, 22, 0, 10, 4, 10);
    part(box, red, 4, 18, 10, 4, 12, 3, 0, 0.35);
    for (const s of [-1, 1]) {
      part(puff, plum, s * 3.7, 31, 9.2, 1.15, 1.2, 1.2);
      part(box, cocoa, s * 17, 17, 0, 1.9, 18, 2, 0, -s * 0.9);
    }
    part(cone, 0xff8128, 0, 29, 13, 1.8, 9, 1.8, 0, 0, Math.PI / 2);
    part(drum, plum, 0, 38, 0, 12, 1.8, 12);
    part(drum, plum, 0, 43, 0, 8, 10, 8);
    part(drum, red, 0, 41, 0, 8.2, 3, 8.2);
  }

  function boat() {
    part(rock, red, 0, 0.6, 0, 3.5, 2.2, 9);
    part(rock, cream, 0, 1.6, 0, 3.3, 1.7, 8);
    part(box, cocoa, 0, 10, 0, 0.55, 18, 0.55);
    part(cone, cream, 0, 11, -2.4, 0.4, 13, 4.4, 0, 0, 0.3);
    part(cone, gold, 0, 10, 2.8, 0.4, 11, 4.1, 0, 0, -0.35);
    part(box, red, 0, 18, 1.6, 0.35, 2, 3.6);
  }

  // Test every tall landmark against the whole route, including return bends.
  const path = Array.from({ length: 400 }, (_, i) => route(i / 400));
  function clearance(x, z) {
    let best = Infinity;
    for (const point of path) best = Math.min(best, (point.x - x) ** 2 + (point.z - z) ** 2);
    return Math.sqrt(best);
  }

  const islands = [];
  const plant = candy ? sweet : frost ? pine : palm;
  function island(x, z, radius, type) {
    if (clearance(x, z) < radius + 18 || islands.some(i => Math.hypot(i.x - x, i.z - z) < radius + i.radius + 4)) return;
    islands.push({ x, z, radius });
    const h = radius * (0.16 + rand() * 0.14);
    const yaw = rand() * TAU;
    part(disc, theme.foam, x, 0.18, z, radius * 1.13, 1, radius * 1.13, yaw);
    part(taper, theme.shore, x, 0.8, z, radius * 1.08, 4.8, radius * 1.08, yaw);
    part(taper, theme.rock, x, h / 2 + 1, z, radius * 0.85, h + 2, radius * 0.85, yaw);
    part(drum, theme.edge, x, h + 1, z, radius * 0.73, 2.3, radius * 0.73, yaw);
    part(taper, theme.grass, x, h + 2.9, z, radius * 0.74, 1.6, radius * 0.74, yaw);
    const y = h + 3.7;
    const size = radius / 42;
    const facing = Math.atan2(-x, -z + 270);
    if (type === 'tower') local(x, y, z, size, facing, candy ? cake : frost ? snowman : beacon);
    if (type === 'mill') mill(x, y, z, size, facing);
    if (type === 'village') {
      for (const side of [-1, 1]) local(x + 10 * size * side, y, z, size, yaw, house);
    }
    if (type === 'peak') {
      for (let i = 0; i < 3; i++) {
        const height = (frost ? 1.05 : 0.6) * (0.85 + rand()) * radius;
        const dx = x + (i - 1) * radius * 0.26;
        if (frost) {
          part(cone, theme.hills[i % 2], dx, y + height / 2 - 2, z, radius * 0.4, height, radius * 0.44);
          part(cone, cream, dx, y + height * 0.83 - 2, z, radius * 0.15, height * 0.36, radius * 0.17);
        } else {
          part(puff, theme.hills[i % 2], dx, y, z, radius * 0.34, height, radius * 0.33);
          part(puff, theme.grass, dx, y + height * 0.86, z, radius * 0.193, height * 0.16, radius * 0.19);
        }
      }
    }
    for (let i = 0; i < 6; i++) {
      const a = yaw + i * TAU / 6;
      const dx = Math.sin(a) * radius, dz = Math.cos(a) * radius;
      part(rock, theme.rock, x + dx * 0.85, 1, z + dz * 0.85, 4, rand() * 5 + 2, 5, a);
      if (i % 2 || frost) local(x + dx * 0.51, y - 0.5, z + dz * 0.51,
        (0.65 + rand() * 0.48) * size, candy ? facing : rand() * TAU, plant);
    }
  }

  island(72, 187, 38, 'tower');
  island(-75, 151, 36, 'mill');
  island(-50, 211, 23, 'village');
  island(63, 75, 46, 'peak');
  island(-5, -20, 50, 'peak');
  const types = ['peak', 'village', 'mill', 'tower', 'peak', 'village'];
  for (let i = 0; i < 72 && islands.length < 28; i++) {
    const a = TAU * (i * 0.618);
    const r = i < 24 ? 346 + rand() * 50 : 80 + rand() * 260;
    island(Math.cos(a) * r, Math.sin(a) * r, 27 + rand() * 34, types[i % types.length]);
  }
  local(26, 0, 172, 0.85, 1.1, boat);
  for (let i = 0; i < 16; i++) {
    const p = route(i / 16);
    local(p.x, 0, p.z, 0.6 + rand() * 0.5, rand() * TAU, boat);
  }

  // Puffy cloud banks at varied heights keep the flight lane clear.
  function cloud(x, y, z, s) {
    part(puff, 0xecf6ff, x, y, z, 23 * s, 5 * s, 12 * s);
    for (let i = -1; i <= 1; i++) {
      const r = (i ? 7 + rand() * 3 : 13) * s;
      part(puff, 0xfffaff, x + i * 11 * s, y + 3 * s, z, r, r, r);
    }
  }
  cloud(-42, 88, 117, 1.5);
  cloud(70, 103, 100, 1.25);
  for (let i = 0; i < 74; i++) {
    const x = rand() * 940 - 470, z = rand() * 940 - 470;
    const s = 0.7 + rand() * 1.45;
    const y = 50 + rand() * 123;
    if (y > 128 || clearance(x, z) > 24 + 24 * s) cloud(x, y, z, s);
  }

  // Stripe the balloons with alternating coloured gores.
  const gore = new T.SphereGeometry(1, 2, 10, 0, TAU / 12);
  function balloon(x, y, z, color, s) {
    local(x, y, z, s, 0, () => {
      for (let i = 0; i < 12; i++) {
        part(gore, i % 2 ? cream : color, 0, 0, 0, 10, 11.5, 10, i * TAU / 12);
      }
      part(taper, color, 0, -10, 0, 4, 6, 4, 0, Math.PI);
      part(drum, gold, 0, -13, 0, 3.2, 1.3, 3.2);
      for (const sign of [-1, 1]) part(box, cocoa, sign * 1.7, -15, 0, 0.35, 5, 0.35);
      part(box, cocoa, 0, -17.5, 0, 4.7, 3, 4.7);
    });
  }
  balloon(9, 105, 128, red, 1.04);
  balloon(-128, 86, 44, gold, 0.9);
  balloon(105, 112, 67, rose, 0.86);
  for (let i = 0; i < 13; i++) {
    const a = TAU * i / 13;
    const r = 140 + rand() * 210;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if ((z < 0 || Math.abs(x) > 160) && clearance(x, z) > 47) balloon(x, 63 + rand() * 60, z, [blue, red, mint, gold, rose][i % 5], 1 + rand() * 0.5);
  }
  scenery.finish(material);
  return {
    root,
    update(time) {
      for (const rotor of rotors) rotor.rotation.z = time * 0.65;
    },
  };
}
