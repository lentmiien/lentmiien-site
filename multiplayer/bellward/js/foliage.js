import * as T from '../vendor/three.module.min.js';
import './field.js';
import { Cards, Parts, sheet, randomSequence, instances } from './geometry.js';

const tau = 2 * Math.PI;
function canvas(size) {
  const image = document.createElement('canvas');
  image.width = image.height = size;
  return image.getContext('2d');
}

function stroke(ctx, x, y, toX, toY, w, colour) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(toX, toY);
  ctx.strokeStyle = colour;
  ctx.lineWidth = w;
  ctx.stroke();
}

// Draw a reusable cutout of a twig. The cards carrying these twigs grow from real limbs.
function broadleaf() {
  const random = randomSequence(416);
  const ctx = canvas(512);
  function leaf(x, y, size, a) {
    const light = 0.36 + random() * 0.64;
    ctx.fillStyle = 'rgb(' + [light * 246, light * 255, light * 234].join(',') + ')';
    ctx.beginPath();
    ctx.ellipse(x, y, size, size * (0.28 + random() * 0.33), a, 0, tau);
    ctx.fill();
  }
  for (let i = 0; i < 7; i++) {
    const t = (i / 6) * 2 - 1;
    const x = 256 + 158 * t,
      y = 81 + 156 * t * t + random() * 32;
    const ox = 256 + (x - 256) * 0.19,
      oy = 417 - random() * 46;
    stroke(ctx, 256, 510, ox, oy, 7, '#806246');
    stroke(ctx, ox, oy, x, y, 4, '#806246');
    for (let j = 0; j < 10; j++) {
      const k = 0.28 + random() * 0.71;
      const px = ox * (1 - k) + x * k,
        py = oy * (1 - k) + y * k;
      const tx = px + (j % 2 ? 1 : -1) * random() * 53,
        ty = py - random() * 54;
      stroke(ctx, px, py, tx, ty, 2, '#765940');
      for (let q = 0; q < 16; q++) {
        const a = random() * tau;
        const d = random() * 34;
        leaf(tx + d * Math.cos(a), ty + d * Math.sin(a), 5 + random() * 10, a * 0.7);
      }
    }
  }
  return ctx.canvas;
}
function evergreen() {
  const ctx = canvas(512),
    random = randomSequence(996);
  function sprig(x, y, u, v, light) {
    const angle = Math.atan2(v - y, u - x);
    stroke(ctx, x, y, u, v, 2.8, '#786446');
    for (let j = 0; j < 91; j++) {
      const k = random(),
        a = angle + (0.23 + random() * 0.85) * (j % 2 ? 1 : -1);
      const sx = x + k * (u - x),
        sy = y + k * (v - y),
        size = 4 + (1.18 - k) * random() * 21;
      const b = (0.53 + random() * 0.45) * light;
      stroke(
        ctx,
        sx,
        sy,
        sx + size * Math.cos(a),
        sy + size * Math.sin(a),
        1.7 + random() * 2.1,
        'rgb(' + [b * 225, b * 255, b * 224].join(',') + ')'
      );
    }
  }
  const stem = (x) => 256 + Math.sin(8 * x) * 8;
  let last = [256, 512];
  for (let i = 0; i < 21; i++) {
    const t = 0.14 + i * 0.039;
    const x = stem(t),
      y = 511 - 487 * t;
    stroke(ctx, ...last, x, y, 12 - 10 * t, '#725637');
    last = [x, y];
    const s = i % 2 ? 1 : -1;
    const u = x + s * (1.17 - t) * (103 + random() * 97),
      v = y - 32 - random() * 72;
    sprig(x, y, u, v, 0.71 + t * 0.23);
    for (let j = 1; j <= 5; j++) {
      const k = 0.05 + j * 0.173;
      const m = x + (u - x) * k,
        n = y + (v - y) * k;
      const a = Math.atan2(v - y, u - x) + s * (j % 2 ? -1 : 1) * (0.37 + random() * 0.67);
      const length = (1.17 - t) * (24 + random() * 42);
      sprig(m, n, m + Math.cos(a) * length, n + Math.sin(a) * length, 0.8 + random() * 0.21);
    }
  }
  sprig(...last, 271, 16, 0.96);
  return ctx.canvas;
}

// Render the actual tree once from eye level. The two cutouts stay in GPU memory across trips.
// Their silhouettes agree with the nearby geometry, including the branch spacing.
function treeProfile(renderer, maps, kind) {
  const { stem, bark, cards, material } = treeGeometry(maps, kind);
  const scene = new T.Scene();
  const crown = new T.Mesh(cards, material),
    trunk = new T.Mesh(stem, bark);
  const key = new T.DirectionalLight(0xffe9ca, 2.55);
  key.position.set(27, 32, 15);
  scene.add(trunk, crown, key, new T.HemisphereLight(0xdbe9ff, 0xb7aaa1, 1.65));
  const lens = new T.OrthographicCamera(-0.6, 0.6, 0.6, -0.6, 0.1, 5);
  lens.position.set(0, 0.535, 2);
  const target = new T.WebGLRenderTarget(384, 384, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    colorSpace: T.SRGBColorSpace
  });
  const background = renderer.getClearColor(new T.Color()),
    alpha = renderer.getClearAlpha();
  renderer.setClearColor(0, 0);
  renderer.setRenderTarget(target);
  renderer.render(scene, lens);
  renderer.setRenderTarget(null);
  renderer.setClearColor(background, alpha);
  for (const value of [stem, bark, cards, material]) value.dispose();
  return target.texture;
}

function foliageMap(image) {
  const map = new T.CanvasTexture(image);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function foliageMaterial(map, alpha = 0.27) {
  const mat = new T.MeshLambertMaterial({
    map,
    vertexColors: true,
    alphaTest: alpha,
    alphaToCoverage: true,
    side: T.DoubleSide
  });
  mat.onBeforeCompile = (program) => {
    // A leaf cluster shares a soft outward normal on both faces.
    program.fragmentShader = program.fragmentShader
      .replace(
        '#include <map_fragment>',
        '#include <map_fragment>\n diffuseColor.rgb*=1.0/(0.48+0.52*diffuseColor.a);\n'
      )
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n if (!gl_FrontFacing) normal = -normal;\n'
      );
  };
  return mat;
}

// One set of procedurally painted maps survives a crossing. No remote texture requests.
export function makeLeaves(renderer, maps) {
  const twigs = { oak: foliageMap(broadleaf()), pine: foliageMap(evergreen()), bark: maps.bark };
  for (const kind of ['pine', 'oak']) twigs[kind + 'Profile'] = treeProfile(renderer, twigs, kind);
  return twigs;
}

function oak(wood, leaves) {
  const random = randomSequence(654);
  const line = [
    [-0.01, -0.07, 0],
    [0, 0.11, 0],
    [0.022, 0.32, 0.005],
    [-0.016, 0.52, 0.02],
    [0.012, 0.71, -0.005]
  ];
  for (let i = 1; i < line.length; i++) {
    wood.beam(
      0xe3dfd5,
      line[i - 1],
      line[i],
      [0, 0.067, 0.046, 0.039, 0.031][i],
      [0, 0.047, 0.044, 0.03, 0.017][i],
      9
    );
  }
  for (let j = 0; j < 9; j++) {
    const a = (j * tau) / 9,
      r = 0.11 + random() * 0.045;
    wood.beam(0xbeb1a2, [0, 0.089, 0], [r * Math.sin(a), -0.028, r * Math.cos(a)], 0.028, 0.008, 5);
  }
  // Open irregular windows in the crown. A tilted cluster of small twigs
  // hangs over each fork so the exposed limbs taper into the leaves.
  for (let j = 0; j < 12; j++) {
    const t = j / 12,
      a = 2.4 * j;
    const span = (0.184 + random() * 0.13) * (1 - 0.81 * t * t);
    const x = span * Math.sin(a),
      z = span * Math.cos(a),
      y = 0.369 + 0.454 * t + random() * 0.061;
    const base = [0, 0.246 + t * 0.445, 0];
    const elbow = [x * 0.54, y - 0.073, z * 0.5];
    wood.beam(0xc5bda9, base, elbow, 0.022 - 0.012 * t, 0.011, 6);
    for (let i = 0; i < 2; i++) {
      const dir = a + (i ? 0.33 : -0.29) * (0.48 + random() * 1.21);
      const end = [Math.sin(dir) * span, y + random() * 0.052, Math.cos(dir) * span];
      wood.beam(0xbfb499, elbow, end, 0.012, 0.003, 5);
      for (let k = 0; k < 6; k++) {
        const b = k * 2.4 + dir,
          c = Math.cos(b),
          s = Math.sin(b);
        const h = 0.122 + random() * 0.172;
        const d = h * (0.12 + 0.81 * random());
        const top = [end[0] + c * d, end[1] + h - (k % 3) * 0.066, end[2] + s * d];
        const from = [end[0], end[1] - 0.04, end[2]];
        const normal = new T.Vector3(top[0] * 2.9, 0.32 + t * 0.81, top[2] * 2.9).normalize().toArray();
        const width = h * (0.57 + 0.26 * random());
        const tint = new T.Color(0x9faa66).multiplyScalar(0.49 + random() * 0.63 + t * 0.49);
        leaves.append(from, top, [-s * width, (random() - 0.5) * h * 0.93, c * width], 0x273a1d, tint, normal);
      }
    }
  }
}

function pine(wood, leaves) {
  const random = randomSequence(945);
  // Continuous bark and flared root ridges on a very low triangle trunk.
  const rings = [
    [-0.05, 0.068],
    [0.011, 0.05],
    [0.096, 0.034],
    [0.38, 0.026],
    [0.71, 0.012],
    [0.965, 0.002]
  ];
  const trunk = sheet(13, rings.length - 1, (u, v, i, j) => {
    const [y, r] = rings[j],
      a = u * tau;
    const root = r * (1 + ((i % 13) % 2 ? 0.21 : -0.14) * Math.max(0, 1 - j * 0.34));
    const tint = [0x61503e, 0x928673, 0xc3b8a5, 0xdeddd4, 0xafa28b, 0x827057][j];
    return [root * Math.sin(a) + 0.009 * y, y, root * Math.cos(a) - 0.013 * y * y, tint];
  });
  for (let i = 0; i < trunk.attributes.uv.count; i++) {
    trunk.attributes.uv.setY(i, trunk.attributes.position.getY(i) * 3.25);
  }
  wood.add(trunk);
  for (let j = 0; j < 9; j++) {
    const a = j * 2.4,
      y = 0.14 + random() * 0.15,
      r = 0.028 + random() * 0.044;
    wood.beam(0xbbaf90, [0, y, 0], [Math.sin(a) * r, y + random() * 0.06, Math.cos(a) * r], 0.009, 0.002, 4);
  }
  for (let j = 0; j < 60; j++) {
    const t = j / 60;
    const a = j * 2.4 + random() * 0.5;
    const x = Math.sin(a),
      z = Math.cos(a),
      y = 0.341 + 0.59 * t + random() * 0.065;
    const r = (0.191 * (1 - t) + 0.044) * (0.74 + random() * 0.45);
    const rise = 0.14 * t - 0.064 + random() * 0.041;
    const base = [0.009 * y, y, -0.013 * y * y];
    if (j < 9) wood.beam(0xa68369, base, [x * r * 0.65, y + rise * 0.5, z * r * 0.65], 0.005, 0.002, 4);
    const normal = new T.Vector3(x, 1.1, z).normalize().toArray();
    const shade = new T.Color(0x93b271).multiplyScalar(0.51 + t * 0.45 + random() * 0.52);
    const tilt = random() * 0.22 - 0.11;
    leaves.append(
      base,
      [x * r, y + rise, z * r],
      [z * r * 0.54, r * tilt, -x * r * 0.54],
      0x39422f,
      shade,
      normal
    );
    const cx = x * r * 0.26,
      cz = z * r * 0.26;
    // Crossing boughs sag under their own weight. Gaps keep the trunks visible through them.
    const droop = r * (0.19 + 0.21 * random());
    leaves.append(
      [cx, y + rise * 0.28, cz],
      [0.87 * x * r, y + rise - droop, 0.87 * z * r],
      [z * r * 0.28, r * (j % 2 ? 0.28 : -0.37), -x * r * 0.28],
      0x323f31,
      shade,
      normal
    );
  }
}

function treeGeometry(maps, kind) {
  const trunk = new Parts(),
    leaves = new Cards();
  if (kind === 'pine') pine(trunk, leaves);
  else oak(trunk, leaves);
  const bark = new T.MeshLambertMaterial({ map: maps.bark, vertexColors: true });
  const stem = trunk.finish(bark).geometry;
  return { stem, bark, cards: leaves.build(), material: foliageMaterial(maps[kind]) };
}

function silhouettes(texture) {
  const material = new T.MeshBasicMaterial({ map: texture, alphaTest: 0.39, side: T.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      // Turn only around the trunk. Roots do not lift when the camera looks down.
      vec3 base=(modelMatrix*instanceMatrix[3]).xyz;
      vec2 toEye=normalize(cameraPosition.xz-base.xz);
      vec2 across=vec2(toEye.y,-toEye.x);
      vec2 offset=position.x*across*length(instanceMatrix[0].xyz);
      vec4 mvPosition=viewMatrix*vec4(base+vec3(offset.x,position.y*instanceMatrix[1].y,offset.y),1.);
      gl_Position=projectionMatrix*mvPosition;
    `
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      '#include <map_fragment>\n diffuseColor.rgb/=max(0.33,diffuseColor.a);\n'
    );
  };
  return { plane: new T.PlaneGeometry(1.2, 1.2).translate(0, 0.535, 0), profile: material };
}

function trees(group, close, far, maps, kind, levels) {
  const { plane, profile } = silhouettes(maps[kind + 'Profile']);
  instances(group, plane, profile, far, false);
  if (!close.length) return;
  const { stem, bark, cards, material } = treeGeometry(maps, kind);
  // Each stand switches as a unit. A band of overlap prevents flicker on a winding path.
  const batches = new Map();
  const size = 21;
  for (const o of close) {
    const x = (Math.floor(o.x / size) + 0.5) * size,
      z = (Math.floor(o.z / size) + 0.5) * size;
    const key = x + ':' + z;
    if (!batches.has(key)) batches.set(key, { x, z, batch: [] });
    batches.get(key).batch.push({ ...o, x: o.x - x, z: o.z - z });
  }
  for (const { x, z, batch } of batches.values()) {
    const lod = new T.LOD(),
      model = new T.Group(),
      distant = new T.Group();
    lod.position.set(x, 0, z);
    instances(model, stem, bark, batch);
    instances(model, cards, material, batch);
    instances(distant, plane, profile, batch, false);
    lod.addLevel(model, 0);
    lod.addLevel(distant, 53, 0.1);
    levels.push(lod);
    group.add(lod);
  }
}

// A single batch for low, walk-through scrub at the margins of each field.
// It never substitutes for solid cover, and never screens a nest or a site.
function scrub(group, relief, map) {
  const random = randomSequence(3294);
  const foliage = new Cards();
  for (let i = 0; i < 19; i++) {
    const a = i * 2.4,
      s = Math.sin(a),
      c = Math.cos(a);
    const d = 0.19 + random() * 0.59;
    const h = 0.67 + random() * 0.66 - 0.48 * d;
    const w = 0.29 + random() * 0.21;
    const tint = new T.Color(0xa2b457).multiplyScalar(0.55 + random() * 0.52);
    const n = new T.Vector3(s * d, 0.82, c * d).normalize();
    foliage.append(
      [s * 0.13, 0, c * 0.13],
      [d * s, h, d * c],
      [c * w, w * (random() - 0.5) * 0.94, -s * w],
      0x29301b,
      tint,
      n.toArray()
    );
  }
  const plants = [];
  const { zone, surface, shade } = relief;
  const avoid = [...zone.sites, ...zone.spawns];
  const { pathX } = globalThis.BellwardField;
  function cluster(x, z, spread, h) {
    for (let i = 0; i < 3; i++) {
      const a = random() * tau,
        d = spread * random();
      const xx = x + Math.sin(a) * d,
        zz = z + Math.cos(a) * d;
      if (Math.abs(xx - pathX(relief.id, zz)) < 2.9 || Math.abs(xx) < 2.7 || (xx < -52 && Math.abs(zz) < 2.8))
        continue;
      if (avoid.some((p) => (xx - p.x) ** 2 + (zz - p.z) ** 2 < 7)) continue;
      const y = surface(xx, zz);
      if (y < relief.water + 0.1) continue;
      const size = h * (0.42 + random() * 0.63);
      const w = size * (1.34 + random() * 0.68);
      const tint = new T.Color().setHSL(0.147 + random() * 0.086, 0.26, 0.64 + random() * 0.27);
      plants.push({ x: xx, y: y - 0.096, z: zz, h: size, w, d: w * 0.85, tint, angle: a });
      shade.blot(xx, zz, w, w, 0.79);
    }
  }
  // Thorn stands occupy sheltered cuts. Do not screen the three trails.
  for (const { x, z, nx, nz } of relief.rim) {
    if (relief.id === 'mead' && z < -35) continue;
    if (relief.city) {
      if (x < 25 && Math.sin(x - z * 0.41) > -0.34) cluster(x + nx * 3.1, z + nz * 3.1, 2.2, 1.57);
      continue;
    }
    if ((!relief.wood && z > 26) || (x < -57 && Math.abs(z) < 7) || Math.cos(0.19 * x - 0.245 * z) > 0.44)
      continue;
    cluster(x + 1.75 * nx, z + 1.75 * nz, 1.2, relief.wood ? 2.2 : 1.34);
  }
  if (relief.id === 'downs')
    for (const o of zone.solids) {
      if (o.kind === 'rock' || o.kind === 'oak') {
        const a = random() * tau;
        const r = o.radius + 0.8;
        cluster(o.x + Math.sin(a) * r, o.z + Math.cos(a) * r, 1.86, 0.64 + random() * 0.38);
      }
      if (o.kind === 'rail') cluster(o.x, o.z, 2.1, 0.84);
    }
  if (relief.id === 'downs')
    for (let j = 0; j < 55; j++) {
      const x = random() * 121 - 61,
        z = random() * 145 - 75;
      if (relief.outside(x, z) < 4) cluster(x, z, 2.18, 0.57 + random() * 0.192);
    }
  instances(group, foliage.build(), foliageMaterial(map), plants);
}

// Project the neighbour's first trees beyond the boundary with their own
// orientation and tint. Only static trees cross over. The trunks are outside
// the playable polygon and the server still owns the actual crossing.
function groveTrees(close, far, relief, id, zone, road) {
  const random = randomSequence(id === 'wood' ? 423 : id === 'city' ? 990 : 2317);
  for (const s of zone.solids) {
    if (!close[s.kind]) continue;
    const angle = random() * tau;
    const tint = new T.Color().setHSL(0.14 + random() * 0.05, 0.25, 0.73 + random() * 0.21);
    const z = road ? s.z - road.offset : s.z;
    if (road && !road.includes(s.x, z)) continue;
    const scale = s.kind === 'pine' ? 0.035 : 0.048;
    const stand = road && road.along(z) > 34 ? far : close;
    stand[s.kind].push({
      x: s.x,
      y: relief.surface(s.x, z),
      z,
      h: s.height,
      w: Math.min(s.height * 1.3, Math.max(s.height * 0.73, s.radius / scale)),
      angle,
      tint
    });
  }
  return random;
}

export function forest(group, relief, maps) {
  const { zone, wood, city, outside, water, lanes } = relief;
  const close = { pine: [], oak: [] },
    far = { pine: [], oak: [] };
  const random = groveTrees(close, far, relief, relief.id, zone);
  for (const road of lanes) groveTrees(close, far, relief, road.to, road.next, road);

  for (let i = 0; i < 6500; i++) {
    const a = random() * tau,
      r = 30 + 248 * Math.sqrt(random());
    const x = r * Math.sin(a),
      z = r * Math.cos(a);
    const d = outside(x, z);
    if (relief.id === 'stair' && (d < 30 || Math.abs(z) < 9)) continue;
    if (d < 2 || (Math.abs(x) < 7 && d < 33)) continue;
    if (lanes.some((road) => road.includes(x, z))) continue;
    if (
      city &&
      ((x > 28 && Math.abs(z) < 8) ||
        (x < -40 && x > -55 && Math.abs(z) < 34) ||
        (Math.abs(x) < 39 && z > 38 && z < 63) ||
        (x < -10 && x > -46 && z > -53 && z < -39))
    )
      continue;
    if (
      !city &&
      !wood &&
      x < -66 &&
      (Math.abs(z) < 6 || (x > -177 && Math.abs(z) < 31 && Math.sin(x * 0.09 + z * 0.04) < 0.61))
    )
      continue;
    const y = relief.surface(x, z);
    if (y < water + 0.5 || relief.reserved(x, z)) continue;
    if (!wood && Math.sin(x * 0.085 + z * 0.012) + Math.sin(z * 0.149 - x * 0.034) < 0.21) continue;
    if (d > 15 && (Math.abs(y - relief.surface(x + 2, z)) > 0.85 || Math.abs(y - relief.surface(x, z + 2)) > 0.85))
      continue;
    const kind = wood || relief.id === 'mere' || (z < -55 && x < 25) || random() < 0.28 ? 'pine' : 'oak';
    const h = 2.31 + random() * (wood ? 9.3 : 5.9);
    const tint = new T.Color(wood ? 0xb6cbc4 : 0xd4d8c2).multiplyScalar(0.73 + random() * 0.71);
    if (d < 10) {
      close[kind].push({ x, y, z, h, w: h * (0.67 + random() * 0.42), angle: random() * tau });
    } else far[kind].push({ x, y, z, h, w: h * (0.82 + random() * 0.51), tint });
  }
  if (relief.view && !city) {
    const [kx, kz] = relief.keep;
    for (let j = 0; j < 195; j++) {
      const a = tau * random(),
        r = 0.9 + 0.36 * random();
      const x = kx + Math.sin(a) * 28 * r,
        z = kz + Math.cos(a) * 19 * r;
      if (z > kz + 5 && z < kz + 13 && x > kx + 14) continue;
      const y = relief.surface(x, z);
      if (y < 10.5 || Math.abs(x) < 9) continue;
      const h = 2.48 + random() * 4.46;
      far.pine.push({ x, y: y - 0.43, z, h, w: h * (0.58 + random() * 0.46), tint: new T.Color(0xb4c3c7) });
    }
  }
  scrub(group, relief, maps.oak);
  const levels = [];
  for (const kind of ['pine', 'oak']) {
    for (const o of [...close[kind], ...far[kind]]) {
      const { x, z, h } = o;
      relief.shade.blot(x, z, h * 0.33, h * 0.33, 0.54);
      relief.shade.blot(x - h * 0.56, z - h * 0.31, h * 0.52, h * 0.29, 0.43, 0.51);
    }
    trees(group, close[kind], far[kind], maps, kind, levels);
  }
  return (low) => {
    for (const lod of levels) lod.levels[1].distance = low ? 34 : 53;
  };
}
