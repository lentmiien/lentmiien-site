import * as THREE from '../vendor/three.module.min.js';
import { roads } from './stages.mjs';

const TAU = 2 * Math.PI;
const cream = 0xfff6dc;
const cherry = 0xff466c;
const mango = 0xffb925;
const aqua = 0x00bfc1;
const blue = 0x3585ed;
const purple = 0x9963f4;
const navy = 0x293d71;
const candy = [cherry, mango, aqua, blue, purple, 0xff81b9];

const tracks = {
  pier: {
    field: ['#62d992', '#70df99'], flecks: ['#49c888', '#a1ee90'], edge: '#40b881',
    pavement: '#656fb0', tyre: '#616aa8', kerb: '#ff6372', bumper: [aqua, cherry],
  },
  dunes: {
    field: ['#ffce76', '#ffd985'], flecks: ['#edaf61', '#ffe89f'], edge: '#e49652',
    pavement: '#c16a4f', tyre: '#b95d47', kerb: '#14c7bf', bumper: [aqua, mango],
  },
  frost: {
    field: ['#d7f6ff', '#e4fdff'], flecks: ['#b0deff', '#ffffff'], edge: '#aceaff',
    pavement: '#5395d9', tyre: '#5089d5', kerb: '#ff528c', bumper: [blue, cherry],
  },
  cosmos: {
    field: ['#552880', '#632c8d'], flecks: ['#8d49bf', '#b571df'], edge: '#ff56b7',
    pavement: '#32306b', tyre: '#29295d', kerb: '#32def2', bumper: [purple, aqua],
  },
  blossom: {
    field: ['#95dfa3', '#86d5a8'], flecks: ['#f7b1c2', '#ffeff3'], edge: '#53b69c',
    pavement: '#b2557b', tyre: '#a64d78', kerb: '#ffa5c1', bumper: [cherry, 0xff8bad],
  },
  lava: {
    field: ['#5e314f', '#522c52'], flecks: ['#e65831', '#f78d37'], edge: '#ff6325',
    pavement: '#343654', tyre: '#2b2a47', kerb: '#ff9924', bumper: [0xff631b, navy],
  },
  castle: {
    field: ['#b3eaff', '#c0f5ff'], flecks: ['#ffffff', '#a2d9ff'], edge: '#51acdd',
    pavement: '#7461c8', tyre: '#6e54c0', kerb: '#ffbe22', bumper: [blue, mango],
  },
};

function randomSource() {
  let seed = 2718;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// All the paint is on a single plane so intersections, stripes and tyre marks
// cannot flicker against one another. Drawing coordinates are world metres.
function makeTrack(scene, random, stage, theme) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 3072;
  const ctx = canvas.getContext('2d');
  const scale = canvas.width / 296;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(scale, scale);
  ctx.fillStyle = theme.field[0];
  ctx.fillRect(-148, -148, 296, 296);
  ctx.save();
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = theme.field[1];
  for (let x = -16; x <= 16; x++) {
    for (let z = -16; z <= 16; z++) {
      if ((x + z) % 2) ctx.fillRect(x * 11, z * 11, 11, 11);
    }
  }
  ctx.restore();

  function circle(x, z, radius) {
    const path = new Path2D();
    path.arc(x, z, radius, 0, TAU);
    return path;
  }
  function line(x, z, endX, endZ) {
    const path = new Path2D();
    path.moveTo(x, z);
    path.lineTo(endX, endZ);
    return path;
  }
  function stripe(path, width, color, dash = []) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.stroke(path);
  }
  for (let i = 0; i < 2100; i++) {
    const x = random() * 296 - 148;
    const z = random() * 296 - 148;
    ctx.fillStyle = theme.flecks[i % 2];
    for (let j = 0; j < 3; j++) {
      ctx.fillRect(x + random() * 2, z + random() * 1.5, 0.48, 0.22);
    }
    if (i % 5 === 0) {
      ctx.fillStyle = stage === 'frost' ? '#a1d8ff' : i % 3 ? '#fffcd6' : '#ffabbb';
      for (let k = 0; k < 4; k++) {
        ctx.fill(circle(x + Math.cos(k * TAU / 4) * 0.32, z + Math.sin(k * TAU / 4) * 0.32, 0.27));
      }
      ctx.fillStyle = stage === 'frost' ? '#ffffff' : '#ffc93b';
      ctx.fill(circle(x, z, 0.22));
    }
  }
  const routes = roads(stage).map(({ point, width, loop }) => {
    const path = new Path2D();
    const steps = loop ? 256 : 1;
    for (let i = 0; i <= steps; i++) path.lineTo(...point(i / steps));
    if (loop) path.closePath();
    return [path, width];
  });
  const hub = circle(0, 0, 24);
  const { pavement } = theme;
  for (const [path, width] of [...routes, [hub, 0]]) {
    stripe(path, width + 6, theme.edge);
    stripe(path, width + 4.2, '#495584');
    stripe(path, width + 3.2, '#fffce6');
    stripe(path, width + 3.2, theme.kerb, [3, 3]);
    stripe(path, width + 0.8, '#495584');
  }
  for (const [path, width] of routes) stripe(path, width, pavement);
  for (const [path, width] of routes) {
    stripe(path, width - 1.6, '#f8f4e3');
    stripe(path, width - 2.3, pavement);
  }
  // Clear the inner lines wherever a track crosses another one.
  for (const [path, width] of routes) stripe(path, width - 2.3, pavement);
  for (const [path, width] of routes) {
    stripe(path, width * 0.64, theme.tyre);
    stripe(path, width * 0.36, pavement);
    stripe(path, 0.42, '#ffdf80', [3.2, 4.8]);
  }
  ctx.fillStyle = pavement;
  ctx.fill(hub);
  stripe(circle(0, 0, 16), 1.1, '#a1b5f1', [4, 1]);
  stripe(circle(0, 0, 13.9), 0.3, '#ffe4a7');
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const radius = k % 2 ? 5.7 : 12;
    ctx.lineTo(radius * Math.sin(k * TAU / 10), radius * Math.cos(k * TAU / 10));
  }
  ctx.fillStyle = '#ffd66b';
  ctx.fill();
  stripe(line(-12, -49, 12, -49), 3.5, '#ffffff');
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = '#323663';
    ctx.fillRect(-12 + i * 1.5, -50.5 + (i % 2) * 1.5, 1.5, 1.5);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const track = new THREE.Mesh(
    new THREE.CircleGeometry(148, 192),
    new THREE.MeshBasicMaterial({ map: texture })
  );
  track.rotation.x = -Math.PI / 2;
  scene.add(track);
  return canvas;
}

function makeLeaf() {
  const geometry = new THREE.BufferGeometry();
  // A ridged leaf that arches up and then curls over, with a tapered tip.
  const vertices = [];
  const indices = [];
  for (const [x, y, w] of [[0, 0, 0.04], [0.25, 0.2, 0.14], [0.61, 0.21, 0.15], [0.9, 0.04, 0.09], [1, -0.12, 0]]) {
    if (vertices.length) {
      const n = vertices.length / 3;
      indices.push(n - 3, n - 2, n, n, n - 2, n + 1, n - 2, n - 1, n + 1, n + 1, n - 1, n + 2);
    }
    vertices.push(x, y - w * 0.5, -w, x, y, 0, x, y - w * 0.5, w);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function makeStar() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 ? 0.5 : 1;
    const a = TAU * i / 10;
    if (!i) shape.moveTo(0, 1);
    else shape.lineTo(Math.sin(a) * radius, Math.cos(a) * radius);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth: 0.24, bevelEnabled: false });
}

// Each primitive needs one draw call per independently moving group. The
// colours and transforms of individual toys are carried by the instances.
function scenery() {
  const shapes = {
    block: new THREE.BoxGeometry(),
    ball: new THREE.SphereGeometry(1, 10, 7),
    rock: new THREE.IcosahedronGeometry(1, 0),
    pipe: new THREE.CylinderGeometry(1, 1, 1, 12),
    post: new THREE.CylinderGeometry(1, 1, 1, 6),
    roof: new THREE.ConeGeometry(1, 1, 4),
    volcano: new THREE.CylinderGeometry(0.24, 1, 1, 16),
    cone: new THREE.ConeGeometry(1, 1, 12),
    island: new THREE.CylinderGeometry(0.94, 1, 1, 64),
    leaf: makeLeaf(),
    star: makeStar(),
    hoop: new THREE.TorusGeometry(1, 0.035, 6, 56),
  };
  const paint = new THREE.MeshLambertMaterial();
  const leaves = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const up = new THREE.Vector3(0, 1, 0);

  return function batch(parent) {
    const sets = new Map();
    const item = new THREE.Object3D();
    function add(shape, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
      if (!sets.has(shape)) sets.set(shape, []);
      item.position.set(x, y, z);
      item.scale.set(sx, sy, sz);
      if (rx.isQuaternion) item.quaternion.copy(rx);
      else item.rotation.set(rx, ry, rz, 'YXZ');
      item.updateMatrix();
      sets.get(shape).push([color, item.matrix.clone()]);
    }
    function beam(color, a, b, width) {
      const direction = new THREE.Vector3().subVectors(b, a);
      const position = a.clone().lerp(b, 0.5);
      const length = direction.length();
      const rotation = new THREE.Quaternion().setFromUnitVectors(up, direction.normalize());
      add('post', color, position.x, position.y, position.z, width, length, width, rotation);
    }
    function finish() {
      const tint = new THREE.Color();
      const output = [];
      for (const [shape, instances] of sets) {
        const material = shape === 'leaf' ? leaves : paint;
        const mesh = new THREE.InstancedMesh(shapes[shape], material, instances.length);
        instances.forEach(([color, matrix], i) => {
          mesh.setMatrixAt(i, matrix);
          mesh.setColorAt(i, tint.setHex(color));
        });
        parent.add(mesh);
        output.push(mesh);
      }
      sets.clear();
      return output;
    }
    return { add, beam, finish };
  };
}

function makeWheel(scene, batch) {
  const base = new THREE.Group();
  base.position.set(76, 41, 148);
  base.rotation.y = Math.atan2(76, 148);
  scene.add(base);
  const frame = batch(base);
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  for (const side of [-1, 1]) {
    for (const foot of [-1, 1]) {
      frame.beam(aqua, v(0, 0, side * 5), v(foot * 18, -42, side * 10), 1.9);
      frame.add('pipe', cream, foot * 18, -38, side * 10, 3.4, 6, 3.4);
    }
    frame.add('pipe', cherry, 0, 0, side * 7, 8.5, 2.6, 8.5, Math.PI / 2);
    frame.add('pipe', cream, 0, 0, side * 8.5, 7.3, 1, 7.3, Math.PI / 2);
    frame.add('star', mango, 0, 0, side * 9, 6.7, 6.7, 5, 0, side < 0 ? Math.PI : 0);
  }
  frame.finish();
  const wheel = new THREE.Group();
  base.add(wheel);
  const rim = batch(wheel);
  for (const side of [-1, 1]) {
    rim.add('hoop', cherry, 0, 0, side * 2.4, 33, 33, 33);
    rim.add('hoop', cream, 0, 0, side * 2.4, 29, 29, 18);
  }
  const cars = [];
  for (let i = 0; i < 12; i++) {
    const angle = i * TAU / 12;
    const x = 33 * Math.cos(angle);
    const y = 33 * Math.sin(angle);
    rim.beam(cream, v(0, 0, 0), v(x, y, 0), 0.9);
    rim.beam(mango, v(x, y, -3), v(x, y, 3), 0.8);
    rim.add('ball', mango, x * 0.94, y * 0.94, -2.4, 1.8, 1.8, 1.8);
    cars.push(v(x, y, 0));
  }
  rim.finish();

  const gondolas = batch(base);
  for (let i = 0; i < cars.length; i++) {
    const color = candy[i % candy.length];
    gondolas.add('pipe', color, 0, -5.4, 0, 3.9, 2.4, 3.9);
    gondolas.add('pipe', cream, 0, -4.3, 0, 4, 0.7, 4);
    gondolas.add('pipe', navy, 0, -2.7, 0, 3.35, 2.7, 3.35);
    gondolas.add('cone', color, 0, -0.5, 0, 4.3, 2, 4.3);
    for (const x of [-1.9, 1.9]) gondolas.add('block', cream, x, -2.7, -2.5, 0.4, 3, 1);
  }
  const parts = gondolas.finish();
  const matrix = new THREE.Matrix4();
  const poses = parts.map((mesh) =>
    Array.from({ length: mesh.count }, (_, i) => {
      mesh.getMatrixAt(i, matrix);
      return matrix.clone();
    })
  );
  for (const mesh of parts) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 44);
  }
  const point = new THREE.Vector3();
  return (time) => {
    wheel.rotation.z = time * 0.12;
    wheel.updateMatrix();
    parts.forEach((mesh, index) => {
      for (let i = 0; i < mesh.count; i++) {
        const car = cars[Math.floor(i * cars.length / mesh.count)];
        point.copy(car).applyMatrix4(wheel.matrix);
        matrix.makeTranslation(point.x, point.y, 0).multiply(poses[index][i]);
        mesh.setMatrixAt(i, matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
  };
}

function makeBalloons(scene, batch) {
  const balloons = [];
  const locations = [
    [-51, 43, 117, 1.1, cherry, mango],
    [155, 60, 73, 1.4, blue, aqua],
    [-92, 56, -108, 1.2, purple, 0xff83af],
    [36, 49, -92, 0.8, aqua, mango],
    [-142, 35, -12, 0.75, blue, cherry],
  ];
  const strands = 12;
  for (const [x, y, z, scale, primary, secondary] of locations) {
    const balloon = new THREE.Group();
    balloon.position.set(x, y, z);
    balloon.scale.setScalar(scale);
    scene.add(balloon);
    const pieces = batch(balloon);
    pieces.add('pipe', 0xa85931, 0, -14.4, 0, 2.2, 2.5, 2.2);
    pieces.add('pipe', mango, 0, -13, 0, 2.4, 0.8, 2.4);
    pieces.add('pipe', primary, 0, -9, 0, 2.5, 1, 2.5);
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        pieces.beam(navy, new THREE.Vector3(side * 1.5, -13, end * 1.5),
          new THREE.Vector3(side * 2, -8, end * 2), 0.16);
      }
    }
    pieces.finish();
    const profile = [[2, -9], [4.8, -6], [7.7, -2], [8.5, 2], [8, 5], [6.4, 7.5], [3.8, 9], [0, 9.6]];
    const shape = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), strands)
      .toNonIndexed();
    const colors = [];
    for (let i = 0; i < strands; i++) {
      const color = new THREE.Color([primary, cream, secondary, cream][i % 4]);
      for (let j = 0; j < (profile.length - 1) * 6; j++) colors.push(color.r, color.g, color.b);
    }
    shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    balloon.add(new THREE.Mesh(shape, new THREE.MeshLambertMaterial({ vertexColors: true })));
    balloons.push({ balloon, x, y });
  }
  return (time) => {
    for (const { balloon, x, y } of balloons) {
      balloon.position.y = y + 2 * Math.sin(time * 0.6 + x);
      balloon.position.x = x + 4 * Math.sin(time * 0.2 + x);
      balloon.rotation.z = 0.04 * Math.sin(time * 0.75 + x);
    }
  };
}

function makeLighthouse(add) {
  const x = -114;
  const z = 136;
  add('island', 0xffd885, x, -2, z, 30, 6, 30);
  add('island', 0x63d883, x, 1, z, 25, 3, 25);
  for (let i = 0; i < 5; i++) {
    const radius = 8 - 0.6 * i;
    add('pipe', i % 2 ? cream : cherry, x, 5 + 6.5 * i, z, radius, 6.6, radius);
    add('block', navy, x + radius * 0.66, 5 + 6.5 * i, z - radius * 0.66, 2, 3.4, 1.8, 0, -0.8);
  }
  add('pipe', navy, x, 35, z, 7.5, 1.4, 7.5);
  add('pipe', mango, x, 39, z, 4.5, 7, 4.5);
  for (let i = 0; i < 8; i++) {
    const angle = TAU * i / 8;
    add('post', navy, x + 4.6 * Math.cos(angle), 39, z + 4.6 * Math.sin(angle), 0.42, 7, 0.42);
  }
  add('cone', cherry, x, 45, z, 7.2, 6.5, 7.2);
  add('ball', mango, x, 48.5, z, 1.2, 1.2, 1.2);
}

function polar(radius, a, y = 0) {
  return new THREE.Vector3(radius * Math.sin(a), y, radius * Math.cos(a));
}

function makeBumper(add, [first, second]) {
  // Soft toy bumper with alternating colour blocks and a white cap.
  const sections = 120;
  const width = 148 * TAU / sections;
  for (let i = 0; i < sections; i++) {
    const a = i * TAU / sections;
    const p = polar(147, a, 0);
    const color = [first, first, cream, second, second, cream][i % 6];
    add('block', color, p.x, 0.63, p.z, width, 1.45, 2, 0, a);
    add('block', cream, p.x, 1.45, p.z, width, 0.25, 2.1, 0, a);
  }
}

function makeBeach({ add, beam }, random) {
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  add('island', 0x23c8db, 0, -5, 0, 750, 3, 750);
  add('island', 0x4ee4e3, 0, -4.2, 0, 205, 3, 205);
  add('island', 0xc0ffef, 0, -3.8, 0, 170, 3, 170);
  add('island', 0xffdb87, 0, -2.6, 0, 174, 5, 174);
  add('island', 0x38b694, 0, -1.5, 0, 158, 2.8, 158);
  for (let i = 0; i < 235; i++) {
    const r = 168 + random() * 128;
    const p = polar(r, random() * TAU, 0);
    add('block', 0xe9ffff, p.x, r < 192 ? -2.6 : -3.4, p.z, 2 + random() * 8, 0.14, 0.8);
  }

  function palm(x, y, z, size) {
    const lean = random() * TAU;
    const offset = polar(size * 0.22, lean, 0);
    let top = v(x, y, z);
    for (let i = 1; i <= 5; i++) {
      const next = v(x, y, z).addScaledVector(offset, Math.pow(i / 5, 1.6));
      next.y += size * i / 5;
      beam(i % 2 ? 0xc57643 : 0xa25738, top, next, size * (0.083 - 0.005 * i));
      top = next;
    }
    for (let j = 0; j < 8; j++) {
      const length = size * (0.48 + 0.11 * random());
      const shade = [0x25bf77, 0x9ee044, 0x03a880, 0x51d449][j % 4];
      add('leaf', shade, top.x, top.y, top.z, length, length, length,
        0, lean + j * TAU / 8, j % 2 ? 0.21 : -0.21);
    }
    for (let j = 0; j < 3; j++) {
      const fruit = polar(size * 0.09, j * TAU / 3, -size * 0.045).add(top);
      add('rock', 0x9f5730, fruit.x, fruit.y, fruit.z, size * 0.085, size * 0.09, size * 0.085);
    }
  }

  // Decorative groups outside the play surface leave gaps for ocean views.
  for (let i = 0; i < 18; i++) {
    const a = (i + 0.38) * TAU / 18;
    const p = polar(158, a, 0);
    const q = polar(155, a + 0.055, 0);
    palm(p.x, -0.5, p.z, 13 + random() * 10);
    palm(q.x, -0.5, q.z, 10 + random() * 6);
    for (let j = 0; j < 6; j++) {
      const bush = polar(151 + random() * 6, a + (random() - 0.4) * 0.14, 0);
      const radius = 2 + random() * 3.5;
      add('rock', j % 2 ? 0x36c080 : 0x6ddb56, bush.x, 1.6, bush.z, radius, radius, radius);
    }
    const pole = polar(152, a + 0.17, 0);
    const color = candy[i % candy.length];
    add('post', cream, pole.x, 6, pole.z, 0.3, 13, 0.3);
    add('ball', mango, pole.x, 12.8, pole.z, 0.6, 0.6, 0.6);
    add('block', color, pole.x + 2.8, 10.3, pole.z, 5.6, 3.5, 0.3);
    add('star', cream, pole.x + 2.8, 10.3, pole.z - 0.22, 1.6, 1.6, 2.1);
  }

  for (let i = 0; i < 17; i++) {
    const p = polar(250 + 74 * random(), TAU * i / 17, 0);
    const radius = 26 + random() * 23;
    const height = 11 + random() * 38;
    add('island', 0xffdf92, p.x, -2.5, p.z, radius, 6, radius);
    add('ball', 0x2ab895, p.x, 0, p.z, radius * 0.87, height, radius * 0.79);
    add('ball', 0x8bdd61, p.x, height * 0.64, p.z, radius * 0.66, height * 0.42, radius * 0.64);
    palm(p.x * 0.91, 0, p.z * 0.91, 15);
    const cloud = polar(234 + 60 * random(), TAU * (i + 0.3) / 17, 48 + 66 * random());
    for (let j = -2; j <= 2; j++) {
      const r = 10 + random() * 13 - Math.abs(j) * 2;
      add('ball', 0xffffff, cloud.x + 15 * j, cloud.y + r * 0.3, cloud.z + 6 * j, r * 1.3, r * 0.82, r);
    }
  }
}

function makeDunes({ add }, random) {
  add('island', 0xffbf67, 0, -4, 0, 760, 7, 760);
  for (let i = 0; i < 26; i++) {
    const a = i * TAU / 26;
    const mesa = polar(230 + 60 * random(), a);
    const h = 18 + 56 * random(), r = 15 + 24 * random();
    for (let j = 0; j < 5; j++) {
      const radius = r * (1 - 0.09 * j);
      add('post', [0xc95140, 0xef8246, 0xfeaf62, 0xef7540, 0xffd77e][j],
        mesa.x, h * (0.1 + j / 5) - 1, mesa.z, radius, h / 5 + 0.2, radius, 0, a);
    }
    const p = polar(163 + random() * 14, a + 0.04);
    const green = i % 2 ? 0x29c698 : 0x94d434;
    const size = 12 + random() * 13;
    add('pipe', green, p.x, size / 2 - 1, p.z, 2.2, size, 2.2);
    add('ball', green, p.x, size - 1, p.z, 2.2, 2.2, 2.2);
    for (const side of [-1, 1]) {
      const y = (0.37 + side * 0.12) * size;
      const dx = side * Math.cos(a), dz = -side * Math.sin(a);
      add('pipe', green, p.x + 3 * dx, y, p.z + 3 * dz, 1.6, 6, 1.6, 0, a, Math.PI / 2);
      for (const lift of [0, 1.6, 3.2, 4.8]) {
        add('ball', green, p.x + 6 * dx, y + lift, p.z + 6 * dz, 1.7, 1.9, 1.7);
      }
      add('ball', cherry, p.x + 6 * dx, y + 6.4, p.z + 6 * dz, 1.2, 1.5, 1.2);
    }
    const rock = polar(160, a - 0.07);
    add('rock', i % 2 ? 0xe66c45 : 0xff984f, rock.x, 1, rock.z, 9, 3 + random() * 8, 8);
  }

  // A family of long-necked dinosaurs overlooking both bowls.
  for (const [x, z, skin] of [[-63, 181, aqua], [83, -169, purple], [185, 40, 0x95d940]]) {
    const sign = x < 0 ? 1 : -1;
    for (const dx of [-10, 10]) {
      for (const dz of [-7, 7]) add('pipe', skin, x + dx, 6, z + dz, 4.5, 14, 4.5);
    }
    add('ball', skin, x, 18, z, 24, 15, 14);
    for (let j = 0; j < 10; j++) {
      const r = 8 - j * 0.36;
      add('ball', skin, x + sign * (16 + j * 1.2), 24 + 4 * j, z, r, r, r);
      add('ball', skin, x - sign * (20 + 3 * j), 17 + j, z, r - 3, r - 3, r - 3);
    }
    for (let i = -2; i <= 2; i++) {
      add('cone', mango, x + i * 7, 33 - i * i, z, 4, 9, 4);
    }
    const head = x + sign * 30;
    add('ball', skin, head, 62, z, 10, 9, 9);
    add('ball', skin, head + sign * 8, 59, z, 9, 5.5, 7);
    for (const side of [-1, 1]) {
      add('ball', cream, head + sign * 3, 65, z + side * 7.5, 3, 3.6, 2);
      add('ball', navy, head + sign * 4, 65, z + side * 9, 1.6, 2, 1.5);
      add('ball', navy, head + sign * 13, 63, z + side * 2, 0.9, 0.6, 0.9);
    }
  }
}

function makeFrost({ add }, random) {
  add('island', 0xefffff, 0, -3, 0, 760, 5, 760);
  for (let i = 0; i < 42; i++) {
    const a = i * TAU / 42;
    const peak = polar(230 + 80 * random(), a);
    const h = 36 + random() * 76;
    add('cone', i % 2 ? 0x719bfb : 0x8588dc, peak.x, h / 2 - 2, peak.z, 53, h, 53);
    add('cone', 0xfaffff, peak.x, h * 0.8 - 2, peak.z, 22, h * 0.4, 22);
    const p = polar(163 + random() * 31, a + 0.067);
    const scale = 0.7 + random();
    add('post', 0xa75545, p.x, 1, p.z, 1.6, 7, 1.6);
    for (let j = 0; j < 3; j++) {
      const radius = (8 - 1.6 * j) * scale;
      const y = (9 + 5 * j) * scale;
      add('cone', j % 2 ? 0x17bcb6 : 0x129294, p.x, y, p.z, radius, 13 * scale, radius);
      add('cone', 0xe8ffff, p.x, y + 2 * scale, p.z, radius * 0.92, 11 * scale, radius * 0.92);
    }
    const drift = polar(157, a - 0.01);
    add('ball', 0xdff9ff, drift.x, 0, drift.z, 12, 8 * random(), 11);
    if (i % 6) continue;
    const { x, z } = polar(161, a);
    const scarf = candy[i / 6 % candy.length];
    add('ball', 0xffffff, x, 9, z, 11, 12, 11);
    add('pipe', scarf, x, 18, z, 8, 3, 8);
    add('ball', 0xffffff, x, 24, z, 8, 8, 8);
    add('pipe', navy, x, 30, z, 9, 1.5, 9);
    add('pipe', navy, x, 34, z, 6, 8, 6);
    add('pipe', scarf, x, 32, z, 6.2, 1.8, 6.2);
    const nose = polar(-10, a);
    add('cone', 0xff7326, x + nose.x, 23, z + nose.z, 1.6, 6, 1.6, -Math.PI / 2, a);
    for (const side of [-1, 1]) {
      const eye = polar(-7.5, a + 0.4 * side);
      add('ball', navy, x + eye.x, 26, z + eye.z, 1, 1, 1);
    }
  }
}

function makeCosmos(scene, batch, { add }, random) {
  add('island', purple, 0, -4, 0, 158, 7, 158);
  for (let i = 0; i < 650; i++) {
    const p = polar(245 + 55 * random(), TAU * random(), random() * 172 - 12);
    const r = i % 9 ? 0.65 : 2.2;
    add('star', i % 3 ? cream : mango, p.x, p.y, p.z, r, r, r, 0, Math.atan2(p.x, p.z));
  }
  for (let i = 0; i < 7; i++) {
    const p = polar(218, i * TAU / 7 - 0.3);
    const r = i % 2 ? 17 : 30, y = 31 + random() * 45;
    add('ball', candy[i % candy.length], p.x, y, p.z, r, r, r);
    for (const size of [1.38, 1.57]) {
      add('hoop', size < 1.5 ? mango : cream, p.x, y, p.z, r * size, r * size, r, 1.26, 0, 0.42);
    }
  }
  // Floating crystals and tiny saucers at the edge of the launch pad.
  for (let i = 0; i < 88; i++) {
    const p = polar(160 + random() * 22, TAU * i / 88);
    const h = random() * 30;
    add('rock', [purple, aqua, blue][i % 3], p.x, 0, p.z, 6, h, 6);
  }
  const fleet = new THREE.Group();
  const ships = batch(fleet);
  scene.add(fleet);
  for (let i = 0; i < 5; i++) {
    const p = polar(133, TAU * i / 5, 48 + i * 5);
    ships.add('ball', aqua, p.x, p.y + 3, p.z, 7, 7, 7);
    ships.add('ball', navy, p.x, p.y, p.z, 16, 4.5, 16);
    ships.add('ball', 0xb7ecff, p.x, p.y + 1, p.z, 15.9, 3, 15.9);
    for (let j = 0; j < 12; j++) {
      const lamp = polar(15, TAU * j / 12).add(p);
      ships.add('ball', j % 2 ? mango : cherry, lamp.x, p.y - 1, lamp.z, 1.3, 1.3, 1.3);
    }
  }
  ships.finish();
  return time => {
    fleet.rotation.y = time * 0.13;
    fleet.position.y = 3 * Math.sin(time);
  };
}

function makeBlossom({ add, beam }, random) {
  add('island', 0x36cfcd, 0, -4, 0, 750, 6, 750);
  add('island', 0xffd698, 0, -2.6, 0, 176, 5, 176);
  for (let i = 0; i < 30; i++) {
    const a = i * TAU / 30;
    const hill = polar(250 + random() * 54, a);
    add('ball', i % 2 ? 0x7b61b6 : 0x4eae9d, hill.x, -10, hill.z, 62, 32 + random() * 68, 53);
    const p = polar(158 + random() * 9, a);
    const h = 10 + random() * 8;
    add('post', 0x77345c, p.x, h / 2, p.z, 1.7, h, 1.7);
    for (let j = 0; j < 6; j++) {
      const blossom = polar(j ? 7 : 0, TAU * j / 5, h + (j ? 0 : 5) + 3 * random()).add(p);
      beam(0x77345c, p.clone().setY(h / 2), blossom, 0.92);
      add('ball', [0xffbfd6, 0xff668b, 0xff8fad][j % 3], blossom.x, blossom.y, blossom.z, 8, 6, 8);
    }
    const lamp = polar(152, a + 0.1);
    add('post', navy, lamp.x, 5, lamp.z, 0.46, 10, 0.46);
    add('ball', cherry, lamp.x, 10, lamp.z, 2.1, 2.5, 2.1);
    for (const y of [7.9, 10, 12.1]) add('pipe', mango, lamp.x, y, lamp.z, 2.16, 0.47, 2.16);
  }

  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5 + 0.28;
    const p = polar(204, a);
    add('island', 0x50bc98, p.x, -2, p.z, 31, 9, 31);
    for (let j = 0; j < 5; j++) {
      const r = 16 - j * 1.8, y = 10 + 13 * j;
      add('block', cream, p.x, y, p.z, 2 * r, 13, 2 * r, 0, a);
      for (let side = 0; side < 4; side++) {
        const angle = a + side * TAU / 4;
        const wall = polar(r, angle, y).add(p);
        add('block', navy, wall.x, y, wall.z, r * 1.68, 6, 1, 0, angle);
        for (let k = -2; k <= 2; k++) {
          const post = polar(k * r * 0.46, angle + TAU / 4).add(wall);
          add('pipe', 0xe4384d, post.x, y, post.z, 0.87, 13, 0.87);
        }
      }
      add('block', cherry, p.x, y + 4, p.z, 2 * r + 8, 1.8, 2 * r + 8, 0, a);
      add('roof', 0x164875, p.x, y + 9, p.z, (r + 6) * 1.42, 10, (r + 6) * 1.42, 0, a + TAU / 8);
    }
    add('post', mango, p.x, 79, p.z, 0.9, 17, 0.9);
    add('ball', mango, p.x, 87, p.z, 2, 2, 2);
  }
}

function makeLava(scene, batch, { add }, random) {
  add('island', 0xff621a, 0, -4, 0, 750, 5, 750);
  const sparks = new THREE.Group();
  scene.add(sparks);
  const embers = batch(sparks);
  for (let i = 0; i < 110; i++) {
    const a = TAU * i / 110;
    const p = polar(160 + random() * 18, a);
    const h = 3 + 30 * random() ** 3;
    const r = 6 + random() * 6;
    add('post', 0x452850, p.x, h / 2 - 2, p.z, r, h, r, 0, a);
    add('post', 0xff9131, p.x, h - 2, p.z, r * 1.01, 1.2, r * 1.01, 0, a);
    add('post', 0x7e375e, p.x, h - 1, p.z, r, 1.2, r, 0, a);
    const pool = polar(185 + random() * 80, a);
    add('ball', 0xffd338, pool.x, -1.5, pool.z, r, 0.36, r * 1.7);
  }
  for (let i = 0; i < 9; i++) {
    const a = (i + 0.4) * TAU / 9;
    const { x, z } = polar(251 + 40 * random(), a);
    const h = i % 2 ? 46 : 79;
    add('volcano', 0x532341, x, h / 2 - 2, z, 81, h, 81);
    add('volcano', 0xff5315, x, h * 0.91 - 2, z, 31, h * 0.2, 31);
    add('pipe', 0xffd339, x, h - 1, z, 17, 3, 17);
    for (let j = 0; j < 9; j++) {
      const angle = j * TAU / 9;
      const flow = polar(51, angle);
      add('block', j % 2 ? mango : 0xff5417, x + flow.x, h * 0.49, z + flow.z, 3.7, 2.6,
        Math.hypot(h, 62), Math.atan2(h, 62), angle);
    }
    for (let j = 0; j < 20; j++) {
      const p = polar(26 * random(), random() * TAU);
      const size = 0.8 + random() * 2.5;
      embers.add('rock', j % 2 ? 0xff6a28 : 0xffdf3b, x + p.x, h + 2 + random() * 38, z + p.z,
        size, size * 1.5, size);
    }
  }
  embers.finish();
  return time => {
    sparks.position.y = 6 * Math.sin(time * 2);
    sparks.position.x = 4 * Math.sin(time * 1.3);
  };
}

function makeCastle({ add }, random) {
  const walls = 0xfff0cf;
  for (let i = 0; i < 84; i++) {
    const a = i * TAU / 84;
    const p = polar(175 + random() * 44, a);
    const h = 7 + random() * 20;
    add('ball', i % 3 ? 0xfcfcff : 0xc5f2ff, p.x, -6, p.z, 27, h, 27);
    const cloud = polar(260, a, 35 + random() * 60);
    add('ball', cream, cloud.x, cloud.y, cloud.z, 30, 12, 18);
    add('ball', 0xffffff, cloud.x + 14, cloud.y + 5, cloud.z, 16, 14, 17);
  }
  for (let i = 0; i < 6; i++) {
    const a = TAU * i / 6 + 0.3;
    const p = polar(224, a);
    const roof = i % 2 ? purple : blue;
    add('island', 0x93dd80, p.x, 6, p.z, 63, 10, 63);
    add('cone', 0x7197ce, p.x, -14, p.z, 62, 36, 62, Math.PI);
    add('block', walls, p.x, 24, p.z, 78, 28, 22, 0, a);
    for (let j = -5; j <= 5; j++) {
      const b = polar(7 * j, a + TAU / 4).add(p);
      add('block', walls, b.x, 40, b.z, 4.6, 6, 22, 0, a);
    }
    for (const j of [-1, 0, 1]) {
      const b = polar(37 * j, a + TAU / 4).add(p);
      const h = j ? 38 : 62, r = j ? 10 : 15;
      add('pipe', walls, b.x, 10 + h / 2, b.z, r, h, r);
      add('pipe', mango, b.x, 9 + h, b.z, r + 2, 4, r + 2);
      add('cone', roof, b.x, 11 + h + r, b.z, r + 4, r * 2, r + 4);
      for (const offset of [-0.7, 0, 0.7]) {
        const window = polar(-r, a + offset).add(b);
        add('block', navy, window.x, h, window.z, 3.5, 9, 1.2, 0, a + offset);
        add('ball', navy, window.x, h + 4.5, window.z, 1.74, 1.74, 1.74);
      }
      const top = 10 + h + 2 * r;
      add('post', mango, b.x, top + 6, b.z, 0.8, 14, 0.8);
      add('block', cherry, b.x + 6, top + 10, b.z, 12, 7, 0.6);
      add('star', mango, b.x + 6, top + 10, b.z, 2.8, 2.8, 4);
    }
  }
}

export function createWorld(scene, stage = 'pier') {
  const random = randomSource();
  const batch = scenery();
  const theme = tracks[stage];
  const track = makeTrack(scene, random, stage, theme);
  const still = batch(scene);
  makeBumper(still.add, theme.bumper);
  const animations = [];
  if (stage === 'dunes') {
    makeDunes(still, random);
    animations.push(makeBalloons(scene, batch));
  } else if (stage === 'frost') {
    makeFrost(still, random);
  } else if (stage === 'cosmos') {
    animations.push(makeCosmos(scene, batch, still, random));
  } else if (stage === 'blossom') {
    makeBlossom(still, random);
  } else if (stage === 'lava') {
    animations.push(makeLava(scene, batch, still, random));
  } else if (stage === 'castle') {
    makeCastle(still, random);
    animations.push(makeBalloons(scene, batch));
  } else {
    makeBeach(still, random);
    makeLighthouse(still.add);
    animations.push(makeWheel(scene, batch), makeBalloons(scene, batch));
  }
  still.finish();
  return {
    track,
    update(time) {
      for (const animate of animations) animate(time);
    },
  };
}
