// Original coupe, modelled in metres. +Z is the nose; wheel groups rotate around X.
import * as T from '../vendor/three.module.min.js';

const clamp = T.MathUtils.clamp;
const lerp = T.MathUtils.lerp;
const axle = 1.42;
const stops = [
  '#5119ae',
  '#703ed1',
  '#243eab',
  '#005caa',
  '#007c87',
  '#4ca740',
  '#cedb22',
  '#ffd420',
  '#ff9318',
  '#f74915',
  '#db2820',
].map((c) => new T.Color(c));

function wrap(x, z) {
  const t = clamp((z + 2.4 - x * 0.96) / 5, 0, 0.9999) * (stops.length - 1);
  return stops[Math.floor(t)].clone().lerp(stops[Math.ceil(t)], t % 1);
}

// Collect static trim of the same finish into one draw call, including all of each wheel's spokes.
function batch(group) {
  const bins = new Map();
  function add(geometry, material, transform = null, painted = false) {
    if (transform) geometry.applyMatrix4(transform);
    if (!bins.has(material)) bins.set(material, { pos: [], norm: [], colors: [], indices: [] });
    const bin = bins.get(material);
    const pos = geometry.attributes.position;
    const base = bin.pos.length / 3;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      bin.pos.push(x, y, z);
      const normal = geometry.attributes.normal;
      bin.norm.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      if (painted) {
        const c = wrap(x, z);
        bin.colors.push(c.r, c.g, c.b);
      }
    }
    if (geometry.index) for (const idx of geometry.index.array) bin.indices.push(base + idx);
    else for (let i = 0; i < pos.count; i++) bin.indices.push(base + i);
    geometry.dispose();
  }
  function finish() {
    for (const [mat, b] of bins) {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(b.norm, 3));
      if (b.colors.length) geo.setAttribute('color', new T.Float32BufferAttribute(b.colors, 3));
      geo.setIndex(b.indices);
      group.add(new T.Mesh(geo, mat));
    }
    bins.clear();
  }
  return { add, finish };
}

function patch(n, m, fn, reverse = false) {
  const p = [],
    idx = [];
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) p.push(...fn(i / n, j / m));
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i,
        b = a + 1,
        c = a + n + 1,
        d = c + 1;
      idx.push(...(reverse ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function tools(builder) {
  function ellipsoid(pos, scale, mat) {
    const g = new T.SphereGeometry(1, 20, 12);
    g.scale(...scale).translate(...pos);
    builder.add(g, mat);
  }
  function line(points, r, mat) {
    const curve = new T.CatmullRomCurve3(
      points.map((p) => new T.Vector3(...p)),
      false,
      'centripetal'
    );
    builder.add(new T.TubeGeometry(curve, Math.max(4, points.length * 3), r, 6, false), mat);
  }
  return { ellipsoid, line };
}

// A small synthetic panorama gives the clearcoat and smoked glass broad sky and skyline reflections.
function studioSky() {
  const width = 128,
    height = 64,
    data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const u = x / width,
        v = y / height;
      let c = v > 0.5 ? [158, 195, 217] : [64, 70, 75];
      if (v > 0.42 && v < 0.54 + 0.085 * Math.sin(u * 17) ** 2 + 0.022 * Math.sin(u * 93))
        c = [46, 56, 66];
      if (v > 0.54 && v < 0.59 + 0.04 * Math.sin(u * 27) && u > 0.3 && u < 0.8) c = [193, 201, 202];
      if (v > 0.59 && v < 0.72 && ((u > 0.05 && u < 0.36) || (u > 0.65 && u < 0.84)))
        c = [255, 255, 255];
      data.set([...c, 255], (y * width + x) * 4);
    }
  const texture = new T.DataTexture(data, width, height);
  texture.mapping = T.EquirectangularReflectionMapping;
  texture.colorSpace = T.SRGBColorSpace;
  texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function buildPrismGT(car) {
  const envMap = studioSky();
  function finish(color, metalness, roughness, extra = {}) {
    return new T.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      envMap,
      side: T.DoubleSide,
      ...extra,
    });
  }
  const paint = new T.MeshPhysicalMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    metalness: 0.48,
    roughness: 0.26,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    envMap,
  });
  const glass = finish(0x647c89, 0.8, 0.07),
    black = finish(0x151b21, 0.45, 0.23),
    rubber = finish(0x1d2023, 0.03, 0.83);
  const alloy = finish(0xbcc4c9, 0.87, 0.22),
    rotor = finish(0x71777e, 0.7, 0.42),
    red = finish(0x8e1018, 0.35, 0.2);
  const lens = finish(0x283743, 0.55, 0.14),
    led = finish(0xd8f1ff, 0.15, 0.18, { emissive: 0xc1e2ff, emissiveIntensity: 0.7 });
  const tail = finish(0xfb2737, 0.25, 0.17, { emissive: 0xde0b16, emissiveIntensity: 0.65 });
  const body = batch(car),
    { ellipsoid, line } = tools(body);
  // [z, half-width, shoulder, centre height]. The lower side edge sweeps up over each tyre.
  const stations = [
    [-2.32, 0.87, 0.79, 0.89],
    [-2.19, 0.99, 0.93, 1.0],
    [-1.72, 1.025, 1.0, 1.045],
    [-1.42, 1.035, 1.025, 1.06],
    [-0.98, 1.0, 1.01, 1.055],
    [0, 0.975, 0.995, 1.045],
    [0.73, 0.992, 1.0, 1.075],
    [1.42, 1.025, 0.975, 1.015],
    [1.85, 0.995, 0.905, 0.955],
    [2.17, 0.945, 0.82, 0.865],
    [2.3, 0.87, 0.755, 0.805],
  ];
  function profile(z, k) {
    let i = 1;
    while (i < stations.length - 1 && z > stations[i][0]) i++;
    const a = stations[i - 1],
      b = stations[i];
    return lerp(a[k], b[k], clamp((z - a[0]) / (b[0] - a[0]), 0, 1));
  }
  function arch(z) {
    const dz = Math.abs(Math.abs(z) - axle);
    if (dz >= 0.473) return 0.185;
    return 0.185 + Math.sqrt(1 - (dz / 0.473) ** 2) * 0.677;
  }
  function sidePoint(s, z, t) {
    const y = lerp(arch(z), profile(z, 2), t);
    const x = s * (profile(z, 1) - 0.055 * (1 - t) + 0.023 * Math.sin(t * Math.PI * 3));
    return [x, y, bodyZ(x, y, z)];
  }
  function deck(x, z) {
    const u = Math.abs(x) / profile(z, 1);
    return (
      lerp(profile(z, 3), profile(z, 2), u ** 2) + 0.026 * Math.exp(-((u - 0.72) ** 2) / 0.012)
    );
  }
  body.add(
    patch(
      34,
      82,
      (u, v) => {
        const z = lerp(-2.32, 2.3, v),
          x = (u * 2 - 1) * profile(z, 1);
        const y = deck(x, z);
        return [x, y, bodyZ(x, y, z)];
      },
      true
    ),
    paint,
    null,
    true
  );
  for (const s of [-1, 1]) {
    body.add(
      patch(140, 12, (u, v) => sidePoint(s, lerp(-2.32, 2.3, u), v), s > 0),
      paint,
      null,
      true
    );
    for (const center of [-axle, axle]) {
      const pts = Array.from({ length: 31 }, (_, i) => {
        const a = (i / 30) * Math.PI,
          z = center + 0.473 * Math.cos(a);
        return [s * (profile(z, 1) - 0.052), 0.185 + 0.677 * Math.sin(a), z];
      });
      line(pts, 0.012, black);
    }
    line(
      [
        [s * 0.96, 0.21, -0.93],
        [s * 0.99, 0.18, -0.6],
        [s * 0.99, 0.18, 0.61],
        [s * 0.97, 0.22, 0.92],
      ],
      0.036,
      black
    );
  }
  // Rounded bumper faces with black recesses placed directly on the curved surface.
  function bodyZ(x, y, z) {
    const end = z > 0 ? 2.3 : 2.32;
    const fade = clamp((Math.abs(z) - end + 0.44) / 0.44, 0, 1);
    const lip = 0.045 * Math.exp(-((y - 0.26) ** 2) / 0.006);
    return (
      z +
      Math.sign(z) *
        fade *
        (0.05 - 0.26 * (Math.abs(x) / 0.94) ** 3 - 0.065 * ((y - 0.53) / 0.4) ** 2 + lip)
    );
  }
  function face(s, x, y) {
    return bodyZ(x, y, s * (s > 0 ? 2.3 : 2.32));
  }
  for (const s of [-1, 1]) {
    const end = s > 0 ? 2.3 : -2.32,
      w = profile(end, 1);
    body.add(
      patch(
        48,
        22,
        (u, v) => {
          const edge = sidePoint(1, end, v)[0];
          const x = (2 * u - 1) * edge,
            y = lerp(0.185, deck(x, end), v);
          return [x, y, face(s, x, y)];
        },
        s < 0
      ),
      paint,
      null,
      true
    );
  }
  // Subdivide the trim over the curved fascia so wide intakes cannot disappear into it.
  function insert(s, outline, mat) {
    const shape = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y)));
    const template = new T.ShapeGeometry(shape);
    const positions = [],
      indices = [];
    const points = template.attributes.position,
      index = template.index.array;
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = Array.from(
        index.slice(i, i + 3),
        (k) => new T.Vector2(points.getX(k), points.getY(k))
      );
      const rows = [];
      for (let row = 0; row <= 12; row++) {
        rows[row] = [];
        for (let col = 0; col <= 12 - row; col++) {
          const x = a.x + ((b.x - a.x) * row) / 12 + ((c.x - a.x) * col) / 12;
          const y = a.y + ((b.y - a.y) * row) / 12 + ((c.y - a.y) * col) / 12;
          rows[row].push(positions.length / 3);
          positions.push(x, y, face(s, x, y) + s * 0.008);
        }
      }
      for (let r = 0; r < 12; r++)
        for (let k = 0; k < 12 - r; k++) {
          indices.push(rows[r][k], rows[r + 1][k], rows[r][k + 1]);
          if (k < 11 - r) indices.push(rows[r + 1][k], rows[r + 1][k + 1], rows[r][k + 1]);
        }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    body.add(g, mat);
    template.dispose();
  }
  function faceLine(s, xy, r, mat, offset = 0.022) {
    line(
      xy.map(([x, y]) => [x, y, face(s, x, y) + s * offset]),
      r,
      mat
    );
  }
  for (const sign of [-1, 1]) {
    const mirror = (pts) => pts.map(([x, y]) => [x * sign, y]);
    const kidney = mirror([
      [0.028, 0.744],
      [0.38, 0.727],
      [0.367, 0.608],
      [0.302, 0.562],
      [0.108, 0.566],
      [0.045, 0.608],
    ]);
    insert(1, kidney, black);
    faceLine(1, [...kidney, kidney[0]], 0.012, alloy);
    for (let i = 0; i < 7; i++) {
      const x = sign * (0.08 + i * 0.042);
      faceLine(
        1,
        [
          [x, 0.706],
          [x * 0.97, 0.598],
        ],
        0.007,
        rotor
      );
    }
    insert(
      1,
      mirror([
        [0.382, 0.731],
        [0.848, 0.786],
        [0.822, 0.678],
        [0.73, 0.632],
        [0.414, 0.646],
      ]),
      lens
    );
    for (const x of [0.5, 0.68])
      faceLine(
        1,
        mirror([
          [x - 0.062, 0.71],
          [x - 0.047, 0.665],
          [x + 0.031, 0.667],
          [x + 0.059, 0.715],
        ]),
        0.011,
        led
      );
    faceLine(
      1,
      mirror([
        [0.408, 0.73],
        [0.64, 0.743],
        [0.834, 0.762],
      ]),
      0.009,
      led
    );
    insert(
      1,
      mirror([
        [0.55, 0.436],
        [0.815, 0.5],
        [0.846, 0.28],
        [0.586, 0.26],
      ]),
      black
    );
    insert(
      -1,
      mirror([
        [0.42, 0.853],
        [0.843, 0.887],
        [0.843, 0.765],
        [0.7, 0.718],
        [0.42, 0.757],
      ]),
      red
    );
    faceLine(
      -1,
      mirror([
        [0.45, 0.802],
        [0.68, 0.772],
        [0.809, 0.804],
        [0.824, 0.851],
      ]),
      0.017,
      tail
    );
    faceLine(
      -1,
      mirror([
        [0.48, 0.837],
        [0.67, 0.813],
        [0.786, 0.836],
      ]),
      0.009,
      tail
    );
  }
  insert(
    1,
    [
      [-0.52, 0.26],
      [-0.438, 0.412],
      [0.438, 0.412],
      [0.52, 0.26],
    ],
    black
  );
  for (let i = 0; i < 3; i++)
    faceLine(
      1,
      [
        [-0.42, 0.287 + i * 0.041],
        [-0.22, 0.287 + i * 0.041],
        [0, 0.287 + i * 0.041],
        [0.22, 0.287 + i * 0.041],
        [0.42, 0.287 + i * 0.041],
      ],
      0.006,
      rotor
    );
  for (const s of [-1, 1])
    faceLine(
      s,
      [
        [-0.86, 0.23],
        [-0.65, 0.201],
        [0, 0.185],
        [0.65, 0.201],
        [0.86, 0.23],
      ],
      0.029,
      black
    );
  insert(
    -1,
    [
      [-0.75, 0.24],
      [-0.52, 0.36],
      [0.52, 0.36],
      [0.75, 0.24],
    ],
    black
  );
  insert(
    -1,
    [
      [-0.235, 0.69],
      [0.235, 0.69],
      [0.225, 0.573],
      [-0.225, 0.573],
    ],
    alloy
  );
  for (const x of [-0.66, -0.52, 0.52, 0.66]) {
    ellipsoid([x, 0.254, -2.388], [0.061, 0.054, 0.05], alloy);
    ellipsoid([x, 0.254, -2.412], [0.047, 0.04, 0.043], black);
  }
  // One continuous glazed greenhouse, subdivided by painted A/C pillars and a dark roof.
  const cabin = [
    [-1.79, 0.82, 1.043],
    [-1.58, 0.79, 1.19],
    [-1.19, 0.73, 1.48],
    [-0.91, 0.711, 1.565],
    [-0.38, 0.715, 1.58],
    [-0.17, 0.73, 1.54],
    [0.12, 0.77, 1.395],
    [0.63, 0.843, 1.075],
  ];
  function cab(z, k) {
    let i = 1;
    while (i < cabin.length - 1 && z > cabin[i][0]) i++;
    const a = cabin[i - 1],
      b = cabin[i];
    return lerp(a[k], b[k], clamp((z - a[0]) / (b[0] - a[0]), 0, 1));
  }
  function roof(x, z) {
    return cab(z, 2) + 0.038 * (1 - (x / cab(z, 1)) ** 2);
  }
  function topPanel(a, b, mat) {
    body.add(
      patch(
        16,
        24,
        (u, v) => {
          const z = lerp(a, b, v),
            x = (2 * u - 1) * cab(z, 1);
          return [x, roof(x, z), z];
        },
        true
      ),
      mat
    );
  }
  topPanel(-1.79, -1.18, glass);
  topPanel(-1.18, -0.18, black);
  topPanel(-0.18, 0.63, glass);
  for (const s of [-1, 1]) {
    function windowPoint(z, t) {
      return [s * lerp(0.914, cab(z, 1), t), lerp(deck(0.914, z) + 0.01, cab(z, 2), t), z];
    }
    body.add(
      patch(64, 8, (u, v) => windowPoint(lerp(-1.79, 0.63, u), v), s > 0),
      glass
    );
    const upper = Array.from({ length: 35 }, (_, i) => windowPoint(lerp(-1.79, 0.63, i / 34), 1));
    const trim = new T.CatmullRomCurve3(upper.map((p) => new T.Vector3(...p)));
    body.add(new T.TubeGeometry(trim, 70, 0.032, 8, false), paint, null, true);
    body.add(
      patch(
        16,
        8,
        (u, v) =>
          windowPoint(lerp(-1.79, -1.49 + 0.14 * v, u), v).map((a, i) =>
            i === 0 ? a + s * 0.008 : a
          ),
        s > 0
      ),
      paint,
      null,
      true
    );
    line([windowPoint(-0.83, 0), windowPoint(-0.76, 1)], 0.021, black);
    line([windowPoint(-1.75, 0), windowPoint(-0.68, 0), windowPoint(0.6, 0)], 0.014, alloy);
    const seam = [
      [-0.85, 0.97],
      [-0.93, 0.83],
      [-0.89, 0.41],
      [-0.68, 0.33],
      [0.62, 0.34],
      [0.79, 0.43],
      [0.81, 0.86],
      [0.63, 0.98],
    ];
    line(
      seam.map(([z, y]) => {
        const t = (y - arch(z)) / (profile(z, 2) - arch(z));
        const p = sidePoint(s, z, t);
        p[0] += s * 0.003;
        return p;
      }),
      0.007,
      black
    );
    ellipsoid([s * 1.0, 0.901, -0.68], [0.022, 0.026, 0.1], black);
    line(
      [
        [s * 0.9, 1.05, 0.42],
        [s * 1.02, 1.1, 0.39],
      ],
      0.031,
      black
    );
    ellipsoid([s * 1.045, 1.12, 0.38], [0.107, 0.059, 0.145], black);
  }
  // Bonnet shut lines and a swept side vent pick up the reference's long front wings.
  for (const s of [-1, 1]) {
    const hoodLine = [
      [0.745, 0.64],
      [0.773, 1.02],
      [0.792, 1.47],
      [0.76, 1.8],
      [0.69, 2.06],
      [0.52, 2.22],
    ];
    line(
      hoodLine.map(([x, z]) => [s * x, deck(x, z) + 0.001, bodyZ(x, deck(x, z), z)]),
      0.004,
      black
    );
    function flank(z, y, offset = 0.007) {
      const t = (y - arch(z)) / (profile(z, 2) - arch(z));
      const p = sidePoint(s, z, t);
      p[0] += s * offset;
      return p;
    }
    body.add(
      patch(12, 4, (u, v) =>
        flank(lerp(0.76, 1.04, u), lerp(0.76 + 0.071 * u, 0.87 + 0.023 * u, v))
      ),
      black
    );
    line(
      [flank(0.8, 0.84, 0.015), flank(0.91, 0.854, 0.015), flank(1.02, 0.865, 0.015)],
      0.008,
      alloy
    );
    const wiper = [
      [-0.66, 0.485],
      [-0.38, 0.51],
      [-0.06, 0.55],
    ].map(([x, z]) => [s * x, roof(x, z) + 0.012, z]);
    line(wiper, 0.009, black);
  }
  ellipsoid([0, 0.834, 2.231], [0.052, 0.009, 0.048], alloy);
  body.finish();

  const wheels = [];
  for (const s of [-1, 1])
    for (const z of [-axle, axle]) {
      const wheel = new T.Group(),
        spin = new T.Group();
      wheel.position.set(s * 0.932, 0.404, z);
      wheel.add(spin);
      car.add(wheel);
      const b = batch(spin),
        detail = tools(b);
      const cylinder = (radius, length, x, mat) =>
        b.add(
          new T.CylinderGeometry(radius, radius, length, 48)
            .rotateZ(Math.PI / 2)
            .translate(s * x, 0, 0),
          mat
        );
      const ring = (radius, thick, x, mat) =>
        b.add(
          new T.TorusGeometry(radius, thick, 10, 56).rotateY(Math.PI / 2).translate(s * x, 0, 0),
          mat
        );
      cylinder(0.397, 0.196, 0, rubber);
      ring(0.347, 0.046, 0.089, rubber);
      cylinder(0.316, 0.012, 0.1, black);
      cylinder(0.255, 0.02, 0.114, rotor);
      ring(0.31, 0.014, 0.129, alloy);
      cylinder(0.069, 0.049, 0.132, alloy);
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5;
        const polar = (r, angle, x) => [s * x, r * Math.cos(angle), r * Math.sin(angle)];
        for (const branch of [-1, 1]) {
          const spoke = [
            polar(0.057, a, 0.158),
            polar(0.165, a + 0.06, 0.14),
            polar(0.298, a + 0.07 + branch * 0.105, 0.133),
          ];
          detail.line(spoke, 0.0095, alloy);
        }
      }
      detail.ellipsoid([s * 0.153, 0, 0], [0.015, 0.043, 0.043], black);
      b.finish();
      wheels.push({ wheel, spin, front: z > 0, radius: 0.404 });
    }
  return { wheels, envMap, tail };
}
