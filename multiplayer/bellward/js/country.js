import * as T from '../vendor/three.module.min.js';
import { Parts, instances, randomSequence, sheet, cells } from './geometry.js';

const tau = 2 * Math.PI;

function stoneShape(seed, detail, coarse = false) {
  const lump = coarse ? new T.IcosahedronGeometry(1) : new T.DodecahedronGeometry(1, detail);
  const points = lump.attributes.position;
  const tint = [];
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getY(i),
      z = points.getZ(i);
    const warp = 0.91 + Math.sin(4 * x + seed + 5 * y) * 0.087 + 0.105 * Math.cos(5 * z + 2 * x + 3 * y);
    const square = (n) => Math.sign(n) * Math.pow(Math.abs(n), 0.76);
    points.setXYZ(i, square(x) * warp - 0.164 * y, square(y) * warp, square(z) * warp + 0.15 * x);
    const tone = new T.Color(y > 0.63 && x + z * 1.5 < 0.7 ? 0xa9ae78 : 0xebe5dd).multiplyScalar(0.72 + 0.34 * y);
    tint.push(...tone.toArray());
  }
  lump.setAttribute('color', new T.Float32BufferAttribute(tint, 3));
  lump.computeVertexNormals();
  return lump;
}

function granite(maps) {
  const mat = new T.MeshLambertMaterial({ map: maps.rock, vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    // Project by the dominant face. Diagonal UVs stretch badly on a side slope.
    shader.vertexShader =
      'varying vec3 rockPoint; varying vec3 axes;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      rockPoint = (instanceMatrix*vec4(transformed,1.)).xyz;
      axes = abs(mat3(instanceMatrix)*normal);
    `
      );
    shader.fragmentShader =
      'varying vec3 rockPoint; varying vec3 axes;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec3 w=axes*axes;
      w/=max(0.0001,w.x+w.y+w.z);
      vec3 p=rockPoint*0.26;
      vec3 rock = texture2D(map,p.zy).rgb*w.x + texture2D(map,p.xz).rgb*w.y + texture2D(map,p.xy).rgb*w.z;
      float facet=dot(rock,vec3(0.4,0.49,0.11));
      diffuseColor.rgb*=vec3(1.06,1.04,1.03)*facet;
    `
      );
  };
  return mat;
}

function outcrops(group, relief, maps, random) {
  const { surface, water, zone, shade, city } = relief;
  const large = [],
    small = [],
    far = [];
  // Repeat only the silhouette of the next rock, in its exact position.
  // Get the orientation from local coordinates so neighbouring stones do
  // not rotate or move when a new field takes over.
  if (relief.view)
    for (const o of relief.nearby.filter((o) => o.kind === 'rock')) {
      large.push({
        x: o.x,
        y: surface(o.x, o.z) + o.height * 0.16,
        z: o.z,
        h: o.height * 0.9,
        w: o.radius,
        d: o.radius * 0.92,
        angle: o.x
      });
    }
  for (const o of zone.solids.filter((o) => o.kind === 'rock')) {
    large.push({
      x: o.x,
      y: surface(o.x, o.z) + o.height * 0.16,
      z: o.z,
      h: o.height * 0.9,
      w: o.radius,
      d: o.radius * 0.92,
      angle: relief.view ? o.x : random() * tau
    });
    shade.blot(o.x, o.z, o.radius * 1.8, o.radius * 1.8, 0.92);
    for (let j = 0; j < 4; j++) {
      const a = random() * tau;
      const x = o.x + Math.sin(a) * o.radius * 0.88,
        z = o.z + Math.cos(a) * o.radius * 0.88;
      const w = o.radius * (0.12 + random() * 0.35);
      small.push({ x, y: surface(x, z), z, w, h: w * (0.46 + random() * 0.58), angle: random() * tau });
      shade.blot(x, z, w * 1.63, w * 1.63, 0.68);
    }
  }
  // Chips on the approach to rises and a few around the roots.
  for (let i = 0; i < 230; i++) {
    const o = zone.solids[Math.floor(random() * zone.solids.length)];
    if (o.kind !== 'oak' && o.kind !== 'rock' && o.kind !== 'pine') continue;
    const a = random() * tau,
      r = 1 + random() * 3;
    const x = o.x + r * Math.sin(a),
      z = o.z + r * Math.cos(a),
      w = 0.1 + random() * 0.28;
    small.push({ x, y: surface(x, z) - 0.04, z, w, h: w * 0.58, angle: random() * tau });
    shade.blot(x, z, w * 1.8, w * 1.8, 0.63);
  }

  // Shelves occur in broken runs on a contour. Leave stretches of open hillside between them.
  for (let i = 0; i < 340; i++) {
    const x = random() * 437 - 217,
      z = random() * 419 - 220;
    const d = relief.outside(x, z);
    if (d < 9 || (city && d < 16) || (Math.abs(x) < 7 && d < 40)) continue;
    const y = surface(x, z);
    if (y < water - 3 || relief.reserved(x, z)) continue;
    const dx = surface(x + 4, z) - surface(x - 4, z),
      dz = surface(x, z + 4) - surface(x, z - 4);
    const steep = Math.hypot(dx, dz);
    if (steep < 3.3 && random() < 0.87) continue;
    const a = Math.atan2(dx, dz);
    const w = Math.min(5.5, 1.2 + random() * 2.2 + steep * 0.24);
    for (let j = 0; j < 4; j++) {
      const drift = (j - 1.5) * w * 1.07;
      const u = x + Math.cos(a) * drift + random(),
        v = z - Math.sin(a) * drift + random();
      const h = (0.33 + random() * 0.64) * (w + Math.min(steep, 7) * 0.25);
      const base = surface(u, v);
      if (
        base < water - h ||
        relief.reserved(u, v) ||
        relief.outside(u, v) < w ||
        (city && u > 28 && Math.abs(v) < 12)
      )
        continue;
      far.push({
        x: u,
        y: base - h * 0.37,
        z: v,
        h,
        w: w * (0.55 + random() * 0.83),
        d: w * (0.45 + random() * 0.28),
        angle: a + random() * 0.65,
        pitch: random() * 0.47,
        roll: (random() - 0.5) * 0.19
      });
      shade.blot(u, v, w * 1.62, w * 1.23, 0.62);
    }
  }
  if (relief.view) {
    // Fractures in the lake escarpment. Large faces follow the descending
    // grade of the eastern shoulder with a little scree at the waterline.
    const [kx, kz] = relief.keep;
    const basalt = randomSequence(211);
    for (let j = 0; j < 47; j++) {
      const a = -1.65 + j * 0.073;
      const out = 0.93 + basalt() * 0.31;
      const x = kx + Math.sin(a) * 40 * out,
        z = kz + Math.cos(a) * 31 * out;
      const y = surface(x, z);
      if (y <= water - 4 || relief.reserved(x, z)) continue;
      const h = 4.9 + basalt() * 6.8;
      const w = 2.05 + basalt() * 4.1;
      const top = Math.min(18.7, y + 3 + basalt() * 6);
      far.push({
        x,
        y: top - h,
        z,
        h,
        w,
        d: w * 0.92,
        angle: a,
        pitch: 0.18 + basalt() * 0.25,
        roll: basalt() * 0.27 - 0.12
      });
      shade.blot(x, z, w * 1.4, w * 1.6, 0.57);
    }
    // Follow the high-water line with broken, irregular buttresses. On a
    // steep slope a large boulder centred on the sampled terrain is buried.
    for (let x = kx + 7; x < kx + 71; x += 2.5 + basalt() * 3.7) {
      let z = kz + 7;
      while (z < kz + 103 && surface(x, z) > water + 3.1) z += 1.4;
      if (z >= kz + 103 || surface(x, z - 14) < water + 7) continue;
      for (let i = 0; i < 4; i++) {
        const u = x + basalt() * 3,
          v = z + basalt() * 2 - i * 3.7;
        const w = 2.6 + basalt() * 3;
        const h = w * (0.91 + basalt() * 0.49);
        if (relief.reserved(u, v)) continue;
        const y = surface(u, v);
        far.push({
          x: u,
          y: y - 0.47 * h,
          z: v,
          h,
          w,
          d: w * 0.88,
          angle: basalt() * 0.9,
          roll: basalt() * 0.28 - 0.14
        });
        shade.blot(u, v, w * 1.6, w * 1.8, 0.58);
      }
    }
  }
  // Broken granite shelves and gorse alternate with the old field rails.
  // Vary the distance from the path so the outline never reads as a wall.
  if (!city) {
    const split = randomSequence(11408);
    for (const { x, z, nx, nz, angle, span } of relief.rim) {
      if ((relief.id === 'downs' && z > 26) || (relief.id === 'mead' && z < -35)) continue;
      const wet = surface(x + nx * 4, z + nz * 4) < water;
      if (wet || (Math.cos(0.19 * x - 0.245 * z) < 0.31 && split() < 0.72)) continue;
      const r = 1.23 + split() * 1.43;
      const u = x + nx * (r + 0.34),
        v = z + nz * (r + 0.34);
      const y = surface(u, v);
      const h = (relief.wood ? 1.52 : 1.04) + split() * 1.63;
      far.push({
        x: u,
        y: y - h * 0.43,
        z: v,
        w: span * (0.61 + split() * 0.34),
        h,
        d: r,
        angle,
        roll: split() * 0.34 - 0.17
      });
      shade.blot(u, v, 2.23, r * 1.53, 0.65);
      const x2 = x + nx * 0.89 + nz * (split() - 0.5) * 2,
        z2 = z + nz * 0.89 - nx * (split() - 0.5) * 2;
      small.push({ x: x2, y: surface(x2, z2) - 0.21, z: z2, w: 0.96, h: 0.62 + split() * 0.57, d: 0.7, angle });
    }
  }
  const rock = granite(maps);
  instances(group, stoneShape(4, 1), rock, large);
  // The city occupies much of the distant view. Use fewer faces on the
  // loose chips and far shelves there. Preserve the blocking rocks.
  instances(group, stoneShape(19, 0, relief.view), rock, small);
  // The far shelves surround the field. Keep nearby rubble in one draw.
  const cliff = stoneShape(92, 0, relief.view);
  for (const batch of cells(far, 108)) instances(group, cliff, rock, batch, false);
}

export function timber(map) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, map });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 plank;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      plank=position;
    `
      );
    shader.fragmentShader =
      'varying vec3 plank;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      float grain=texture2D(map,vMapUv*vec2(1.37,0.8)).r;
      float weather=texture2D(map,vec2(plank.x-plank.z,plank.y+plank.z*0.34)*0.55).r;
      float wear=clamp(0.14+grain*7.86+weather*5.45,0.36,1.29);
      diffuseColor.rgb*=wear*(0.57+0.43*smoothstep(0.,0.49,plank.y));
    `
      );
  };
  return mat;
}

// Keep the far landmarks on the same ground as their detailed models.
// Batch just the major shapes with the fences until the player crosses.
function distantLandmark(parts, relief, o, z) {
  const { x, kind, width, height, depth } = o;
  const y = relief.surface(x, z);
  if (kind === 'fold') {
    parts.box(0x928977, x, y + 0.35, z, width, height + 0.45, depth);
    const across = width > depth;
    const n = Math.ceil(Math.max(width, depth) / 0.75);
    for (let i = 0; i < n; i++) {
      const offset = ((i + 0.5) / n - 0.5) * Math.max(width, depth);
      const h = 0.18 + (i % 3) * 0.053;
      parts.box(
        i % 3 === 0 ? 0x7c8053 : 0xb6ae93,
        x + (across ? offset : 0),
        y + 1.04,
        z + (across ? 0 : offset),
        0.74,
        h,
        0.74
      );
    }
  } else if (kind === 'bellpost') {
    parts.box(0x886348, x, y + 1.61, z, 0.29, 3.65, 0.31);
    parts.box(0xb88c57, x, y + 3.17, z - 0.54, 0.25, 0.21, 1.83);
    parts.beam(0xbb8446, [x, y + 2.07, z - 1.06], [x, y + 2.93, z - 1.06], 0.44, 0.17, 7);
  }
}

function rails(group, relief, maps, random) {
  const p = new Parts();
  if (relief.id === 'downs') {
    const worn = randomSequence(212);
    for (const { x, z, nx, nz, span } of relief.rim) {
      if (z <= 26) continue;
      const end = (side) => {
        const u = x + 0.46 * nx + side * nz * span * 0.5;
        const v = z + 0.46 * nz - side * nx * span * 0.5;
        return [u, relief.surface(u, v), v];
      };
      const [x0, y0, z0] = end(1),
        [x1, y1, z1] = end(-1);
      p.box(0x9d7c56, x0, y0 + 0.44, z0, 0.18, 1.45, 0.18, [0.08 * worn(), 0.1, 0.09 * worn()]);
      for (const h of [0.43, 0.94]) {
        if (h < 0.5 && worn() < 0.22) continue;
        p.beam(0xb1926a, [x0, y0 + h, z0], [x1, y1 + h, z1], 0.09, 0.084, 4);
      }
      relief.shade.blot(x, z, 1.32, 1.32, 0.49);
    }
  }
  // Continue the next pasture's fences to the foot of the slope.
  const rails = relief.zone.solids.filter((o) => o.kind === 'rail');
  for (const road of relief.lanes) {
    for (const o of road.next.solids) {
      const z = o.z - road.offset;
      if (!road.includes(o.x, z)) continue;
      if (o.kind === 'rail') rails.push({ ...o, z });
      else if (o.kind === 'fold' || o.kind === 'bellpost') distantLandmark(p, relief, o, z);
    }
  }
  for (const o of rails) {
    const along = o.width > o.depth;
    const length = Math.max(o.width, o.depth);
    const sections = Math.ceil(length / 2.9);
    let last;
    for (let i = 0; i <= sections; i++) {
      const delta = (i / sections) * length - length / 2;
      const x = o.x + (along ? delta : 0),
        z = o.z + (along ? 0 : delta);
      const base = relief.surface(x, z);
      const top = base + 1 + random() * 0.24;
      const lean = (random() - 0.5) * 0.19;
      p.box(0xc79e69, x, (base + top) / 2 - 0.09, z, 0.17, top - base + 0.22, 0.174, [lean, 0.12, lean / 2]);
      p.box(0x685342, x, base + 0.17, z, 0.188, 0.053, 0.193, [lean, 0.12, lean / 2]);
      relief.shade.blot(x, z, 0.64, 0.52, 0.93);
      if (last) {
        const h = top - last.top;
        const tilt = Math.atan2(h, length / sections);
        for (const drop of [0.22, 0.65]) {
          const w = Math.hypot(length / sections, h) + random() * 0.19;
          p.box(
            0xd1ad7f,
            (x + last.x) / 2 + (along ? 0 : 0.122),
            (top + last.top) / 2 - drop,
            (z + last.z) / 2 + (along ? 0.114 : 0),
            w,
            0.135,
            0.075,
            [0, along ? 0 : -Math.PI / 2, tilt + random() * 0.02]
          );
        }
      }
      last = { x, z, top };
    }
  }
  if (p.geometries.length) group.add(p.finish(timber(maps.wood)));
}

function deposits(group, relief, random, maps) {
  const p = new Parts();
  const ore = new Parts();
  for (const { kind, name, x, z } of relief.zone.sites) {
    if (kind !== 'node') continue;
    const y = relief.surface(x, z);
    relief.shade.blot(x, z, 1.33, 1.41, 0.81);
    if (name === 'ore') {
      // Copper and pale quartz seams breaking out of a dark, weathered matrix.
      for (let j = 0; j < 7; j++) {
        const w = 0.23 + random() * 0.29;
        const a = (j * tau) / 7;
        const u = x + Math.sin(a) * 0.4,
          v = z + Math.cos(a) * 0.4;
        const b = relief.surface(u, v);
        ore.add(new T.DodecahedronGeometry(w), [0x61534a, 0x554a43, 0x545058][j % 3], u, b, v, [0, a, 0]);
      }
      ore.add(
        new T.DodecahedronGeometry(0.52, 1).scale(1.02, 0.84, 0.96),
        0x746152,
        x,
        y + 0.26,
        z,
        [0, 1.3, 0.42]
      );
      for (let j = 0; j < 18; j++) {
        const a = (tau * j) / 18,
          s = Math.sin(a),
          c = Math.cos(a),
          r = 0.06 + random() * 0.07;
        const d = 0.16 + random() * 0.5,
          h = 0.88 - d * 0.75 + (random() - 0.5) * 0.26;
        const tip = [x + s * d, y + h, z + c * d];
        const tint = [0xd49761, 0x855236, 0xe6ba88, 0xb66938, 0xbb7850][j % 5];
        ore.beam(tint, [x + s * d * 0.73, y + 0.16, z + c * d * 0.73], tip, r * 1.48, r, 5);
        ore.beam(
          j % 3 ? 0xe7b077 : 0xe9d3ab,
          tip,
          [tip[0] + s * 0.07, tip[1] + r * 0.8, tip[2] + c * 0.03],
          r,
          0.008,
          5
        );
      }
    } else {
      for (let i = 0; i < 24; i++) {
        const a = random() * tau,
          r = random() * 0.57;
        const u = x + Math.sin(a) * r,
          v = z + Math.cos(a) * r;
        const h = 0.51 + random() * 0.88;
        const end = [u + Math.sin(a) * 0.2, y + h, v + Math.cos(a) * 0.2];
        p.beam(0xa8a658, [u, y - 0.16, v], end, 0.022, 0.008, 4);
        if (i % 2) p.beam(0xae6237, end, [end[0], end[1] + 0.19, end[2]], 0.048, 0.034, 6);
        p.add(
          sheet(1, 4, (u1, t) => {
            const lean = t * t * 0.29;
            return [
              u + (u1 - 0.5) * (1 - t) * 0.14 + Math.sin(a) * lean,
              y + h * t * 0.81 - 0.05,
              v + Math.cos(a) * lean,
              t > 0.6 ? 0xadbd4d : 0x426441
            ];
          })
        );
      }
    }
  }
  if (ore.geometries.length) {
    const mineral = new T.MeshLambertMaterial({ map: maps.rock, vertexColors: true });
    mineral.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 vOutcrop;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        vOutcrop=position;`
        );
      shader.fragmentShader =
        'varying vec3 vOutcrop;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        vec2 p=vec2(vOutcrop.x+vOutcrop.z*0.5,vOutcrop.y-vOutcrop.z*0.76);
        float chips=texture2D(map,p*1.7).r;
        float seam=sin(p.y*47.+p.x*19.+texture2D(map,p*0.39).r*4.);
        diffuseColor.rgb*=clamp(0.26+chips*5.1,0.39,1.47);
        diffuseColor.rgb+=vec3(0.48,0.21,0.074)*smoothstep(0.87,1.,seam)*smoothstep(0.07,0.2,chips);`
        );
    };
    group.add(ore.finish(mineral));
  }
  if (p.geometries.length)
    group.add(p.finish(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })));
}

export function country(group, relief, maps) {
  const random = randomSequence(712);
  outcrops(group, relief, maps, random);
  rails(group, relief, maps, random);
  deposits(group, relief, random, maps);
}
