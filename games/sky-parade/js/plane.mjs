// Toy aeroplanes face -Z. Batch the painted parts of each moving piece together.
import * as T from '../vendor/three.module.min.js';

const navy = 0x142044, ink = 0x190f1d, silver = 0xb8dcf2, white = 0xfffbeb;
const gold = 0xffb008, lemon = 0xffea57, red = 0xff2920, aqua = 0x02e4eb, blue = 0x0360d6;
const halfPi = Math.PI / 2;
const sides = [-1, 1];

function parts() {
  const points = [], normals = [], colors = [], indices = [];

  function add(geometry, paint, x = 0, y = 0, z = 0) {
    geometry.translate(x, y, z);
    const { position, normal } = geometry.attributes;
    const first = points.length / 3;
    points.push(...position.array);
    normals.push(...normal.array);
    const color = new T.Color();
    const bands = Array.isArray(paint);
    if (!bands) color.set(paint);
    for (let i = 0; i < position.count; i++) {
      if (bands) color.set(paint[Math.floor(i * paint.length / position.count)]);
      colors.push(color.r, color.g, color.b);
    }
    if (geometry.index) {
      for (const i of geometry.index.array) indices.push(first + i);
    } else {
      for (let i = 0; i < position.count; i++) indices.push(first + i);
    }
    geometry.dispose();
  }

  function ball(color, x, y, z, w, h = w, d = w, detail = 12) {
    add(new T.SphereGeometry(1, detail, detail / 2).scale(w, h, d), color, x, y, z);
  }

  function line(color, r, ...knots) {
    const path = new T.CatmullRomCurve3(knots.map(p => new T.Vector3(...p)));
    add(new T.TubeGeometry(path, (knots.length - 1) * 3, r, 6), color);
  }

  function finish(unlit = false) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    return new T.Mesh(g, unlit ? new T.MeshBasicMaterial({ vertexColors: true }) :
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 }));
  }
  return { add, ball, line, finish };
}

// Sweep elliptical cross-sections around the Z axis. Keep normals smooth
// across stripes, then split the vertices to give each band a crisp edge.
function shell(profile, steps = 16) {
  const vertices = [], triangles = [];
  for (const [z, width, height = width, y = 0] of profile) {
    const row = vertices.length / 3;
    for (let i = 0; i < steps; i++) {
      const t = 2 * Math.PI * i / steps;
      vertices.push(Math.cos(t) * width, y + Math.sin(t) * height, z);
      if (row) {
        const a = row + i, b = row + (i + 1) % steps;
        triangles.push(a - steps, b - steps, a, a, b - steps, b);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  g.setIndex(triangles);
  g.computeVertexNormals();
  return g.toNonIndexed();
}

function star(size) {
  const shape = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI * i / 5, r = i % 2 ? size * 0.53 : size;
    const x = Math.sin(a) * r, y = Math.cos(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new T.ShapeGeometry(shape);
}

function wing(body, paint, x, y, z, span, jet, bee) {
  const sweep = jet ? 1.46 : 0.33;
  const chord = bee ? 0.54 : jet ? 1.23 : 0.82;
  const profile = [
    [0, chord, 0.21], [0.29, chord, 0.19], [0.58, chord * 0.89, 0.16],
    [0.7, chord * 0.82, 0.15], [0.77, chord * 0.77, 0.14], [0.82, chord * 0.74, 0.13],
    [0.87, chord * 0.69, 0.12], [0.94, chord * 0.59, 0.1], [0.983, chord * 0.39, 0.073], [1, 0, 0],
  ].map(([u, w, h]) => [u * span, w * (jet ? 1 - u * 0.56 : 1), h, u * u * (jet ? 0.52 : 0.33)]);
  const g = shell(profile);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, pos.getX(i) - x * sweep * pos.getZ(i) / span);
  }
  g.rotateY(x * halfPi);
  body.add(g, [paint, paint, paint, white, paint, white, gold, gold, gold], 0, y, z);
  const sx = x * span * 0.461, sy = y + 0.24, sz = z + sweep * 0.461;
  body.ball(white, sx, sy, sz, 0.405, 0.043, 0.405, 20);
  body.ball(blue, sx, sy + 0.025, sz, 0.36, 0.04, 0.36, 20);
  body.add(star(0.319).rotateX(-halfPi), white, sx, sy + 0.069, sz);
}

function undercarriage(body, side, paint) {
  const x = 0.84 * side;
  body.line(navy, 0.075, [0.29 * side, -0.49, -1.06], [x, -1, -0.88]);
  body.line(silver, 0.055, [0.38 * side, -0.45, -0.12], [x, -1, -0.88]);
  body.add(new T.TorusGeometry(0.245, 0.13, 8, 20).rotateY(halfPi), navy, x, -1, -0.88);
  body.add(new T.CylinderGeometry(0.19, 0.19, 0.22, 20).rotateZ(halfPi), silver, x, -1, -0.88);
  body.ball(paint, x + side * 0.1, -1, -0.88, 0.065, 0.141, 0.141);
  body.ball(gold, x + side * 0.16, -1, -0.88, 0.036, 0.065, 0.065);
}

function airframe(paint, bee, jet) {
  const body = parts();
  const stripe = bee ? navy : white;
  const nose = jet ? [-2.84, 0] : [-2.13, 0];
  body.add(shell([
    nose, [jet ? -2.63 : -2.1, jet ? 0.33 : 0.61], [-1.98, jet ? 0.53 : 0.75],
    [-1.79, jet ? 0.62 : 0.8], [-1.64, 0.77], [-1.48, 0.81], [-1.35, 0.84],
    [-0.82, 0.88], [-0.26, 0.87], [0.38, 0.75], [0.92, 0.58, 0.58, 0.04],
    [1.12, 0.505, 0.505, 0.068], [1.26, 0.457, 0.457, 0.086],
    [1.39, 0.42, 0.42, 0.093], [2.23, 0.24, 0.24, 0.13],
    [2.57, 0.19, 0.19, 0.13], [2.7, 0, 0, 0.13],
  ], 28), [
    navy, jet ? navy : gold, gold, gold, stripe, paint,
    paint, bee ? navy : paint, paint, bee ? navy : paint,
    stripe, paint, stripe, paint, gold, gold,
  ]);

  // Rolled cockpit rim and a little blue windscreen.
  body.ball(navy, 0, 0.706, -0.01, 0.671, 0.215, 0.845, 24);
  body.add(new T.TorusGeometry(0.633, 0.077, 8, 30).rotateX(halfPi).scale(1, 1, 1.18), gold, 0, 0.79, 0);
  body.ball(blue, 0, 0.842, -0.594, 0.48, 0.291, 0.232, 20);
  body.ball(aqua, 0, 0.863, -0.613, 0.457, 0.257, 0.239, 20);
  body.ball(white, 0.167, 0.981, -0.808, 0.098, 0.036, 0.023);

  for (const s of sides) {
    wing(body, paint, s, bee ? -0.413 : -0.188, jet ? -0.26 : -0.54, 3.5, jet, bee);
    if (bee) {
      wing(body, paint, s, 0.58, -0.85, 3.35, false, true);
      for (const delta of [-0.3, 0.3]) {
        body.line(navy, 0.065, [s * 2.38, -0.3, delta - 0.31], [s * 2.38, 0.84, delta - 0.62]);
      }
    }
    if (!jet) undercarriage(body, s, paint);

    // Scoops and rivets in the engine cowling.
    for (const z of [-1.24, -1.07, -0.9]) {
      body.ball(navy, s * (z + 1.24) * 0.073 + s * 0.81, 0.222, z, 0.065, 0.156, 0.054);
    }
    for (const v of [-0.55, 0, 0.55]) {
      body.ball(white, 0.787 * s * Math.cos(v), 0.787 * Math.sin(v), -1.82, 0.046);
    }

    body.add(shell([[0, 0.53, 0.11], [0.97, 0.39, 0.093], [1.15, 0.34, 0.087],
      [1.31, 0.235, 0.07], [1.4, 0, 0]]).rotateY(s * halfPi).rotateZ(0.115 * s),
    [paint, white, gold, gold], 0, 0.14, 2.03);

    if (jet || s === 1) {
      const finX = jet ? s * 0.58 : 0;
      body.add(shell([[0, 0.12, 0.647, 0], [0.51, 0.117, 0.564, -0.103],
        [0.843, 0.101, 0.45, -0.188], [1.015, 0.079, 0.346, -0.259],
        [1.097, 0.053, 0.21, -0.28], [1.115, 0, 0, -0.29]]).rotateX(-halfPi).rotateZ(-finX * 0.4),
      [paint, paint, white, gold, gold], finX, 0.12, 2.03);
      for (const side of sides) {
        body.add(star(0.307).rotateY(halfPi * side).rotateZ(-finX * 0.4),
          white, finX * 1.186 + side * 0.127, 0.602, 2.137);
      }
    }
  }
  return body.finish();
}

function propeller(paint) {
  const prop = parts();
  for (let i = 0; i < 3; i++) {
    prop.add(shell([
      [0, 0.08, 0.043], [0.59, 0.156, 0.063], [0.965, 0.149, 0.052],
      [1.06, 0.14, 0.046], [1.18, 0.132, 0.041], [1.24, 0.109, 0.033], [1.276, 0],
    ], 10).rotateX(-halfPi).rotateZ(i * Math.PI * 2 / 3), [navy, navy, white, gold, gold, gold]);
  }
  prop.ball(silver, 0, 0, 0.031, 0.349, 0.349, 0.126, 20);
  prop.ball(paint, 0, 0, -0.02, 0.316, 0.316, 0.331, 20);
  prop.ball(gold, 0, 0, -0.301, 0.162, 0.162, 0.095, 16);
  const mesh = prop.finish();
  mesh.position.z = -2.201;
  return mesh;
}

function pilot() {
  const head = parts();
  const fur = 0xd67c2a, honey = 0xffb446, muzzle = 0xffe6ab, leather = 0x653025;
  head.ball(fur, 0, 0, 0, 0.645, 0.601, 0.588, 28);
  head.ball(honey, 0, -0.006, -0.082, 0.622, 0.574, 0.565, 28);
  head.add(new T.TorusGeometry(0.555, 0.094, 6, 24).rotateX(halfPi).scale(1, 1, 0.955), leather, 0, 0.178, -0.008);
  for (const s of sides) {
    head.ball(fur, s * 0.499, 0.389, 0.023, 0.255, 0.25, 0.178, 16);
    head.ball(leather, s * 0.51, 0.406, -0.077, 0.163, 0.169, 0.114, 16);
    head.ball(0xff9a78, s * 0.515, 0.412, -0.102, 0.141, 0.142, 0.099);

    // Flash of sky reflected in the goggles resting on the forehead.
    const angle = -s * 0.435;
    const lens = (geometry, color, depth) => head.add(
      geometry.translate(0, 0, -depth).rotateX(0.559).rotateY(angle), color, 0, -0.011, -0.084);
    lens(new T.CylinderGeometry(0.25, 0.255, 0.131, 20).rotateX(halfPi), leather, 0.555);
    lens(new T.TorusGeometry(0.216, 0.032, 6, 22), gold, 0.624);
    lens(new T.SphereGeometry(1, 20, 10).scale(0.198, 0.198, 0.094), blue, 0.617);
    lens(new T.SphereGeometry(1).scale(0.158, 0.099, 0.029).translate(0, 0.057, 0), aqua, 0.677);
    lens(new T.SphereGeometry(1, 10, 6).scale(0.068, 0.03, 0.023).translate(0.05, 0.088, 0), white, 0.701);

    head.ball(ink, s * 0.253, -0.066, -0.598, 0.061, 0.087, 0.043);
    head.ball(white, s * 0.253 + 0.014, -0.029, -0.634, 0.022);
    head.ball(0xff7a55, s * 0.386, -0.157, -0.497, 0.087, 0.05, 0.051);
  }
  head.ball(muzzle, 0, -0.22, -0.557, 0.265, 0.197, 0.156, 20);
  head.ball(ink, 0, -0.155, -0.714, 0.089, 0.059, 0.046, 16);
  head.line(ink, 0.016, [-0.096, -0.258, -0.702], [0, -0.301, -0.699], [0.096, -0.258, -0.702]);
  const mesh = head.finish();
  mesh.position.set(0, 1.519, 0.036);
  return mesh;
}

function scarf() {
  const collar = parts();
  collar.add(new T.TorusGeometry(0.432, 0.113, 8, 20).rotateX(halfPi), aqua, 0, 1.008, 0.135);
  for (const s of sides) {
    collar.ball(0xffb446, s * 0.48, 0.89, -0.324, 0.123, 0.122, 0.152);
  }
  collar.ball(aqua, 0.4, 1.005, 0.462, 0.151);
  const cloth = parts();
  cloth.add(shell([
    [0, 0.042, 0.074], [0.45, 0.054, 0.121, 0.059], [0.91, 0.053, 0.152, -0.044],
    [1.1, 0.048, 0.158], [1.232, 0.041, 0.155, 0.071], [1.368, 0.022, 0.156, 0.126],
    [1.408, 0, 0.146, 0.135],
  ], 8), [aqua, aqua, aqua, white, aqua, aqua]);
  const ribbon = cloth.finish();
  ribbon.position.set(0.4, 1.005, 0.462);
  return { collar: collar.finish(), ribbon };
}

function rockets(jet) {
  const pods = parts(), fire = parts();
  for (const side of sides) {
    const x = side * (jet ? 0.902 : 1.54), y = jet ? -0.196 : -0.47;
    pods.add(shell([[-1.51, 0], [-1.38, 0.263], [-1.19, 0.353], [-1.06, 0.382],
      [-0.45, 0.378], [-0.278, 0.382], [-0.142, 0.359], [-0.043, 0.319], [0, 0.282], [0, 0]]),
    [gold, gold, white, red, white, navy, silver, gold, red], x, y);
    fire.add(shell([[0, 0.282], [0.417, 0.263], [1.65, 0], [1, 0.169], [0.012, 0.245]], 10),
      [lemon, gold, red, red], x, y);
  }
  const engine = pods.finish(), flame = fire.finish(true);
  engine.position.z = flame.position.z = jet ? 1.58 : 0.986;
  return { engine, flame };
}

function magnet() {
  const horseshoe = parts();
  horseshoe.add(new T.TorusGeometry(0.45, 0.152, 8, 18, Math.PI), red);
  for (const s of sides) {
    horseshoe.add(new T.CylinderGeometry(0.152, 0.152, 0.256, 10), red, 0.45 * s, -0.128);
    horseshoe.add(new T.CylinderGeometry(0.152, 0.152, 0.211, 10), white, 0.45 * s, -0.361);
  }
  const mesh = horseshoe.finish();
  mesh.position.set(0, 0.719, 2.831);
  return mesh;
}

function crown() {
  const prize = parts();
  prize.add(new T.CylinderGeometry(0.401, 0.328, 0.234, 15), gold);
  for (let i = 0; i < 5; i++) {
    const angle = 2 * Math.PI * i / 5;
    prize.add(new T.ConeGeometry(0.205, 0.372, 6).scale(1, 1, 0.53)
      .rotateX(0.245).translate(0, 0.237, 0.376).rotateY(angle), gold);
    prize.ball(lemon, Math.sin(angle) * 0.42, 0.421, Math.cos(angle) * 0.42, 0.071);
    prize.ball(red, Math.sin(angle) * 0.399, 0.076, Math.cos(angle) * 0.399, 0.064);
  }
  const mesh = prize.finish();
  mesh.position.y = 0.58;
  return mesh;
}

export function createPlane(model = 'puff', paint = '#ff443f') {
  const root = new T.Group();
  const jet = model === 'comet';
  const prop = jet ? null : propeller(paint);
  const bear = pilot(), prize = crown(), grab = magnet();
  const { collar, ribbon } = scarf();
  const { engine, flame } = rockets(jet);
  root.add(airframe(paint, model === 'bee', jet), bear, collar, ribbon, engine, flame, grab);
  if (prop) root.add(prop);
  bear.add(prize);

  function update(time, powers = {}) {
    const boost = powers.boost > 0;
    if (prop) prop.rotation.z = time * 13.6;
    bear.rotation.y = Math.sin(time * 1.54) * 0.204;
    bear.rotation.z = Math.cos(time * 2.43) * 0.071;
    ribbon.rotation.y = 0.278 + Math.sin(time * 5.63) * 0.142;
    ribbon.rotation.x = Math.sin(time * 9.4) * 0.08;
    engine.visible = flame.visible = jet || boost;
    flame.scale.z = (boost ? 1.32 : 0.32) * (1 + Math.sin(time * 26.7) * 0.116);
    grab.visible = powers.magnet > 0;
    grab.rotation.z = 0.218 * Math.sin(time * 5.4);
    prize.visible = powers.double > 0;
  }
  update(0);
  return { root, update };
}
