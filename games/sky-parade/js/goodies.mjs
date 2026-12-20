import * as T from '../vendor/three.module.min.js';

const tau = 2 * Math.PI;
const ink = 0x221d4d, white = 0xfffefa, yellow = 0xffdc24;
const red = 0xff3246, orange = 0xff8317;
const circle = (count) => Array.from({ length: count }, (_, i) =>
  [Math.cos(tau * i / count), Math.sin(tau * i / count)]);

// Bake the painted highlights into one indexed mesh. This keeps icons bright
// even on the shady side of the course and lets every copy share the buffers.
class Toy {
  positions = [];
  colors = [];
  indices = [];

  vertex(x, y, z, color) {
    const c = new T.Color(color);
    this.positions.push(x, y, z);
    this.colors.push(c.r, c.g, c.b);
  }

  add(geometry, color, x, y, z, angle = 0) {
    const base = this.positions.length / 3;
    geometry.rotateZ(angle).translate(x, y, z);
    const { position } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      this.vertex(position.getX(i), position.getY(i), position.getZ(i), color);
    }
    const index = geometry.index;
    for (let i = 0; i < (index?.count ?? position.count); i++) {
      this.indices.push(base + (index ? index.getX(i) : i));
    }
  }

  // Follow a cross-section from back to front around a closed outline.
  // Independent bands give curved edges a shiny candy-shell finish.
  shell(outline, bands, cx = 0, cy = 0) {
    const n = outline.length;
    for (let k = 0; k < bands.length; k++) {
      const start = this.positions.length / 3;
      const [radius, z, color] = bands[k];
      outline.forEach(([x, y], i) => {
        this.vertex(cx + x * radius, cy + y * radius, z, color);
        if (!k) return;
        const a = start + i, b = start + (i + 1) % n;
        if (bands[k - 1][0]) this.indices.push(a - n, b - n, a);
        if (radius) this.indices.push(a, b - n, b);
      });
    }
  }

  oval(x, y, z, w, h, color, angle = 0) {
    this.add(new T.CircleGeometry(1, 12).scale(w, h, 1), color, x, y, z, angle);
  }

  patch(points, color, x, y, z, angle = 0) {
    const path = new T.Shape(points.map(([u, v]) => new T.Vector2(u, v)));
    this.add(new T.ShapeGeometry(path), color, x, y, z, angle);
  }

  finish() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    const group = new T.Group();
    group.add(new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true })));
    return group;
  }
}

function starOutline() {
  // Round each tip and valley with a short quadratic curve.
  const points = circle(10).map(([x, y], i) => {
    const r = i % 2 ? 0.56 : 1.12;
    return [-y * r, x * r];
  });
  return points.flatMap(([x, y], i) => {
    const [ax, ay] = points[(i + 9) % 10], [bx, by] = points[(i + 1) % 10];
    const bend = i % 2 ? 0.15 : 0.34;
    return [0, 0.33, 0.67, 1].map(t => {
      const a = bend * (1 - t) ** 2, b = bend * t ** 2;
      return [x + a * (ax - x) + b * (bx - x), y + a * (ay - y) + b * (by - y)];
    });
  });
}

function ring(toy) {
  toy.shell(circle(72), [
    [5.92, -0.2, orange], [6.6, -0.54, yellow], [7.16, 0, 0xcb520d],
    [7.02, 0.42, orange], [6.66, 0.56, 0xffef44], [6.27, 0.52, 0xffbf08],
    [6.19, 0.42, orange], [6.12, 0.4, white], [5.92, 0.32, 0xfff8a9],
    [5.79, 0, yellow], [5.92, -0.2, orange],
  ]);
  for (let i = 0; i < 4; i++) {
    const angle = (i + 0.5) * tau / 4;
    for (const offset of [-0.11, 0.11]) {
      toy.add(new T.RingGeometry(6.27, 7, 4, 1, -0.052, 0.104), white, 0, 0, 0.58, angle + offset);
    }
  }
  for (const sign of [-1, 1]) {
    // Two tiered wings with a coral star button fastening each to the rim.
    for (let i = 0; i < 3; i++) {
      const x = sign * (8.38 - i * 0.41), y = 1.03 - i * 0.77;
      const color = [white, 0xe7f7ff, 0xbbeeff][i], depth = 0.34 - 0.16 * i;
      toy.oval(x, y - 0.11, depth - 0.09, 2.04 - i * 0.27, 0.67, 0x2494dc, sign * 0.34);
      toy.oval(x, y, depth, 2 - i * 0.27, 0.6, color, sign * 0.34);
    }
    toy.shell(circle(20), [
      [1.36, 0.04, 0xc0381b], [1.36, 0.49, orange], [1.22, 0.71, yellow],
      [1.07, 0.79, white], [1, 0.8, 0xd61839], [0, 0.86, red],
    ], sign * 6.58);
    toy.patch(starOutline(), yellow, sign * 6.58, 0, 0.9);
  }
}

function face(toy, s, z, wink = false) {
  for (const side of [-1, 1]) {
    const x = side * 0.26 * s;
    toy.oval(x * 1.62, -0.11 * s, z, 0.12 * s, 0.068 * s, wink ? 0xff98a3 : 0xff8355);
    if (wink && side > 0) {
      for (const sign of [-1, 1]) toy.oval(x, s * (0.09 + sign * 0.04), z, s * 0.11, s * 0.042, ink, sign * 0.39);
    } else {
      toy.oval(x, 0.09 * s, z, 0.084 * s, 0.146 * s, ink);
      toy.oval(x - 0.02 * s, 0.15 * s, z + 0.01, 0.032 * s, 0.04 * s, white);
    }
  }
  toy.add(new T.CircleGeometry(0.135 * s, 10, Math.PI, Math.PI), ink, 0, -0.067 * s, z);
  toy.oval(0, -0.155 * s, z + 0.01, 0.077 * s, 0.037 * s, 0xff5961);
}

function star(toy) {
  toy.shell(starOutline(), [
    [0, -0.37, yellow], [1.18, -0.28, orange], [1.36, 0, 0xdc530e],
    [1.33, 0.16, orange], [1.2, 0.32, 0xffed48], [0.92, 0.42, yellow], [0, 0.48, 0xffed58],
  ]);
  face(toy, 1.28, 0.49);
  toy.oval(-0.16, 0.81, 0.42, 0.064, 0.16, white, -0.53);
  toy.oval(-0.85, 0.25, 0.45, 0.135, 0.046, white, 0.1);
}

function balloon(toy) {
  const balloonShape = circle(28).map(([x, y]) => [x * 1.8 * (1 + 0.15 * y), y * 2.07]);
  toy.shell(balloonShape, [
    [0, -1.6, red], [0.84, -1, 0xe91549], [1, 0, 0xbf0e4d],
    [0.96, 0.8, 0xff2350], [0.78, 1.4, red], [0, 1.63, 0xff604d],
  ]);
  face(toy, 2.08, 1.65, true);
  toy.oval(-0.81, 1.14, 1.44, 0.18, 0.43, white, -0.64);
  toy.oval(-1.13, 0.63, 1.45, 0.09, 0.13, white, -0.37);
  toy.add(new T.ConeGeometry(0.28, 0.45, 8), red, 0, -2.19, 0);
  const curl = new T.CatmullRomCurve3([0, 0.2, -0.09, -0.1, 0.22]
    .map((x, i) => new T.Vector3(x, -2.15 - i * 0.4, 0)));
  toy.add(new T.TubeGeometry(curl, 12, 0.048, 4), white, 0, 0, 0);
  toy.oval(0, -2.12, 0.12, 0.24, 0.12, yellow);
}

function gem(toy) {
  const point = (i, radius, y) => [radius * Math.sin(i * tau / 8), y, radius * Math.cos(i * tau / 8)];
  function facet(color, a, b, c) {
    const start = toy.positions.length / 3;
    toy.vertex(...a, color);
    toy.vertex(...b, color);
    toy.vertex(...c, color);
    toy.indices.push(start, start + 1, start + 2);
  }
  for (let i = 0; i < 8; i++) {
    const a = point(i, 2.3, 0.48), b = point(i + 1, 2.3, 0.48);
    const c = point(i + 0.5, 1.42, 1.77), d = point(i + 1.5, 1.42, 1.77);
    const m = point(i + 0.5, 1.12, -1.04);
    facet(i % 2 ? 0x12f89e : 0x06d78a, a, m, b);
    facet(0x008378, a, point(i - 0.5, 1.12, -1.04), m);
    facet(i % 2 ? 0x00c670 : 0x059c73, m, [0, -2.35, 0], point(i + 1.5, 1.12, -1.04));
    facet(i % 2 ? 0xd8fff5 : 0x6bffd1, a, b, c);
    facet(i % 2 ? 0x2fffb5 : 0x00c787, b, d, c);
    facet(0xb4ffce, c, d, [0, 1.77, 0]);
  }
  for (let i = 0; i < 4; i++) {
    const angle = (i * 2 - 0.5) * tau / 8;
    const sparkle = new T.Shape(circle(8).map(([x, y], j) =>
      new T.Vector2(x * (j % 2 ? 0.18 : 0.6), y * (j % 2 ? 0.18 : 0.84))));
    toy.add(new T.ShapeGeometry(sparkle).rotateY(angle), white, 2.2 * Math.sin(angle), 0.81, 2.2 * Math.cos(angle));
  }
}

function rocket(toy) {
  const angle = -0.55;
  const part = (shape, color, x, y, z) =>
    toy.add(shape.translate(x, y, z), color, 0, 0, 0, angle);
  part(new T.ConeGeometry(0.38, 0.91, 8).rotateZ(Math.PI), orange, 0, -1.16, 0.46);
  part(new T.ConeGeometry(0.22, 0.58, 8).rotateZ(Math.PI), yellow, 0, -1.07, 0.61);
  for (const s of [-1, 1]) {
    part(new T.ConeGeometry(0.38, 1.07, 8).rotateZ(-s * 0.37), red, s * 0.61, -0.34, 0.45);
  }
  part(new T.CylinderGeometry(0.56, 0.52, 1.35, 16), white, 0, -0.08, 0.61);
  part(new T.ConeGeometry(0.56, 0.96, 16), red, 0, 1.06, 0.61);
  part(new T.CircleGeometry(0.34, 16), ink, 0, 0.08, 1.19);
  part(new T.CircleGeometry(0.25, 16), 0x4ef6ff, 0, 0.08, 1.21);
  part(new T.CircleGeometry(0.08, 8), white, -0.1, 0.17, 1.23);
}

function magnet(toy) {
  toy.add(new T.RingGeometry(0.48, 1.18, 18, 1, Math.PI, Math.PI), 0xd772ff, 0, -0.16, 0.6);
  for (const sign of [-1, 1]) {
    const x = sign * 0.83;
    toy.add(new T.BoxGeometry(0.7, 0.74, 0.18), 0xd772ff, x, 0.21, 0.51);
    toy.add(new T.BoxGeometry(0.7, 0.5, 0.18), white, x, 0.83, 0.51);
  }
  toy.patch([[0.34, 1.51], [-0.36, 0.43], [-0.04, 0.43], [-0.28, -0.35],
    [0.39, 0.74], [0.09, 0.74]], yellow, 0, 0, 0.62);
}

function doublePoints(toy) {
  const two = new T.Shape();
  two.moveTo(-1.55, 0.44);
  two.bezierCurveTo(-1.46, 1.35, 0.03, 1.32, 0.03, 0.45);
  two.bezierCurveTo(0.03, -0.02, -0.48, -0.29, -0.75, -0.54);
  two.lineTo(0.01, -0.54);
  two.lineTo(0.01, -1);
  two.lineTo(-1.51, -1);
  two.lineTo(-1.51, -0.59);
  two.bezierCurveTo(-1.17, -0.16, -0.51, 0.14, -0.51, 0.44);
  two.bezierCurveTo(-0.51, 0.7, -0.95, 0.73, -1.03, 0.34);
  toy.add(new T.ShapeGeometry(two, 7), yellow, 0, 0, 0.53);
  for (const sign of [-1, 1]) {
    toy.add(new T.PlaneGeometry(0.44, 1.65), white, 0.84, -0.11, 0.52, sign * tau / 8);
  }
}

function powerBadge(toy, kind) {
  const [dark, bright] = {
    boost: [0xd91b41, 0xff543d],
    magnet: [0x7b22e4, 0xc65bff],
    double: [0xec8107, yellow],
  }[kind];
  toy.shell(circle(32), [
    [0, -0.52, bright], [2.11, -0.4, dark], [2.34, 0, dark], [2.28, 0.21, bright],
    [2.01, 0.36, bright], [1.98, 0.37, white], [1.89, 0.4, white], [1.86, 0.38, ink],
    [0, 0.29, 0x434085],
  ]);
  if (kind === 'boost') rocket(toy);
  if (kind === 'magnet') magnet(toy);
  if (kind === 'double') doublePoints(toy);
}

function finishLine(toy) {
  // The banner sits above the entire steering corridor.
  toy.add(new T.BoxGeometry(38, 5, 0.5), yellow, 0, 15, 0);
  for (let column = 0; column < 18; column++) {
    for (let row = 0; row < 2; row++) {
      toy.add(new T.PlaneGeometry(2, 2), (row + column) % 2 ? white : ink,
        2 * column - 17, 14 + 2 * row, 0.27);
    }
  }
  for (const side of [-1, 1]) {
    const x = side * 19;
    for (let i = 0; i < 12; i++) {
      toy.add(new T.CylinderGeometry(0.63, 0.63, 2.5, 8), i % 2 ? red : white, x, 14 - i * 2.5, 0);
    }
    toy.shell(circle(24), [[3.6, 0, orange], [3.4, 1, yellow], [3, 1.3, red], [0, 1.6, red]], x, 15);
    toy.patch(starOutline().map(([u, v]) => [u * 2.65, v * 2.65]), white, x, 15, 1.7);
    toy.oval(x, -16, 0, 1, 1, yellow);
  }
}

export function createGoodie(kind) {
  const toy = new Toy();
  switch (kind) {
    case 'ring': ring(toy); break;
    case 'star': star(toy); break;
    case 'balloon': balloon(toy); break;
    case 'finish': finishLine(toy); break;
    case 'gem': gem(toy); break;
    case 'boost':
    case 'magnet':
    case 'double':
      powerBadge(toy, kind);
      break;
    default: throw new RangeError('Unknown Sky Parade pickup');
  }
  return toy.finish();
}
