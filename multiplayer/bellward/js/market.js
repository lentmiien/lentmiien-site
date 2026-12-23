// Street furniture shares the town's material batches. Place everything large
// enough to block a courier from the same footprints the simulation uses.
import * as T from '../vendor/three.module.min.js';
import { randomSequence, sheet } from './geometry.js';

const iron = 0x423c3c,
  edge = 0x777878,
  brass = 0xdaa952,
  oak = 0x895437,
  tar = 0x4d362d;
const clays = [0xae5931, 0x547378, 0x9f7c4c, 0x6f5740];
const tau = Math.PI * 2;

function furnace(b, { x, z }, random) {
  const brick = 0x985d42;
  const x0 = x - 0.49;
  b.stone.box(0x825e52, x, 0.36, z, 1.52, 0.74, 2.27);
  b.stone.box(0xc28f72, x, 0.74, z, 1.68, 0.17, 2.57);
  b.stone.box(brick, x + 0.27, 1.71, z, 0.96, 2.06, 2.23);
  b.stone.box(brick, x + 0.43, 3.98, z, 0.71, 3.35, 1.35);
  b.stone.box(0x764b39, x + 0.41, 5.24, z, 0.84, 0.53, 1.49);
  b.stone.box(0xe2bc8b, x + 0.41, 5.61, z, 0.99, 0.23, 1.66);
  b.stone.box(0x6d4334, x, 2.34, z, 1.18, 0.42, 2.07);
  b.metal.box(iron, x, 2.58, z, 1.31, 0.13, 2.36);
  b.detail.box(0x251716, x - 0.21, 1.45, z, 0.14, 1.37, 1.76);
  for (let j = 0; j < 11; j++) {
    const a = (Math.PI * (j + 0.5)) / 11;
    b.stone.box(
      j % 2 ? 0xd4ae8b : 0xba8667,
      x0,
      1.28 + Math.sin(a) * 0.88,
      z + Math.cos(a) * 0.88,
      0.61,
      0.251,
      j === 5 ? 0.54 : 0.37,
      [-a, 0, 0]
    );
  }
  for (const side of [-1, 1]) {
    b.stone.box(brick, x0, 1.06, z + side * 0.87, 0.6, 0.51, 0.37);
    b.metal.beam(iron, [x0 - 0.225, 0.81, z + side * 0.67], [x0 - 0.225, 1.09, z + side * 0.67], 0.046);
  }
  b.metal.beam(iron, [x0 - 0.23, 0.915, z - 0.68], [x0 - 0.23, 0.915, z + 0.68], 0.023);
  // Hot centre remains visible in the shade of the hood.
  for (let i = 0; i < 42; i++) {
    const u = random() * 1.21 - 0.605;
    const f = 1 - Math.abs(u / 0.68);
    const y = 0.855 + f * random() * 0.17;
    b.heat.add(
      new T.DodecahedronGeometry(0.077 + random() * 0.064),
      [0xb43b19, 0xff6524, 0xfaa334, 0x6b2c22][i % 4],
      x0 - 0.12 + random() * 0.27,
      y,
      z + u,
      [random(), random(), 0]
    );
  }
}

function anvil(b, { x, z }) {
  b.wood.beam(oak, [x, 0, z], [x, 0.59, z], 0.36, 0.28, 11);
  for (const h of [0.087, 0.47])
    b.metal.beam(iron, [x, h, z], [x, h + 0.058, z], 0.368 - h * 0.142, 0.36 - h * 0.142, 11);
  b.metal.box(iron, x, 0.59, z, 0.64, 0.14, 0.49);
  b.metal.box(iron, x, 0.76, z, 0.36, 0.32, 0.29);
  b.metal.box(0x585354, x, 0.94, z, 0.824, 0.204, 0.36);
  b.metal.box(edge, x, 1.045, z, 0.826, 0.028, 0.351);
  b.metal.beam(iron, [x - 0.38, 0.94, z], [x - 0.716, 0.99, z], 0.132, 0.017, 8);
  b.metal.box(iron, x + 0.21, 1.15, z, 0.16, 0.176, 0.321, [0, 0.14, 0]);
  b.wood.beam(oak, [x + 0.23, 1.15, z], [x - 0.27, 1.087, z - 0.04], 0.029, 0.044);
}

function arms(b, { x, z }) {
  for (const side of [-1, 1]) {
    b.wood.box(oak, x, 0.94, z + side * 1.21, 0.143, 1.86, 0.139, [-0.052 * side, 0, 0]);
    b.wood.box(oak, x, 0.092, z + side * 1.28, 0.75, 0.17, 0.162);
  }
  for (const h of [0.38, 1.31]) b.wood.box(tar, x, h, z, 0.16, 0.17, 2.69);
  for (let j = -2; j <= 2; j++) {
    const h = [1.28, 1.72, 1.44, 1.95, 1.16][j + 2];
    const at = z + 0.43 * j;
    b.metal.box(j % 2 ? 0xbcc9ce : 0x8f9ea2, x + 0.138, h / 2 + 0.07, at, 0.046, h, 0.099, [-0.061, 0, 0.05]);
    b.metal.box(brass, x + 0.103, h, at - 0.034, 0.078, 0.061, 0.291);
    b.wood.beam(0x432d25, [x + 0.101, h, at - 0.034], [x + 0.082, h + 0.308, at - 0.034], 0.036);
    b.metal.add(new T.OctahedronGeometry(0.061), brass, x + 0.082, h + 0.31, at - 0.034);
  }
  for (const s of [-1, 1]) {
    const u = x + 0.33,
      v = z + s * 0.85;
    b.wood.beam(s === 1 ? 0x417383 : 0x934334, [u, 0.51, v], [u + 0.095, 0.5, v], 0.49, 0.465, 14);
    b.metal.add(new T.TorusGeometry(0.447, 0.031, 5, 16), brass, u + 0.096, 0.5, v, [0, Math.PI / 2, 0]);
    b.metal.add(new T.SphereGeometry(0.131, 9, 5), edge, u + 0.076, 0.51, v);
  }
}

function cargo(b, { x, z }) {
  for (let i = 0; i < 2; i++) {
    const y = 0.374 + 0.737 * i;
    const at = z + 0.68;
    b.wood.box(oak, x, y, at, 0.927, 0.7, 0.885);
    for (const side of [-1, 1]) {
      for (const s of [-1, 1]) b.wood.box(tar, x + side * 0.43, y, at + 0.405 * s, 0.091, 0.74, 0.084);
      b.wood.box(0xd0a46c, x + side * 0.477, y, at, 0.045, 0.091, 1.064, [0.678, 0, 0]);
      b.wood.box(0xd0a46c, x, y, at + side * 0.448, 1.144, 0.123, 0.046, [0, 0, -0.612]);
    }
  }
  for (const [k, h] of [
    [-0.58, 1.16],
    [0.04, 0.72]
  ]) {
    const w = h * 0.38,
      u = x + k + 0.26,
      v = z + k - 0.35;
    for (const s of [-1, 1]) {
      b.wood.beam(0xa36c40, [u, h * 0.5, v], [u, h * (1 + s) * 0.5, v], w, w * 0.81, 12);
      for (const t of [0.13, 0.401]) {
        const y = h * (0.5 + s * t),
          r = w * (1.03 - t * 0.37);
        b.metal.beam(iron, [u, y - 0.026, v], [u, y + 0.026, v], r, r, 12);
      }
    }
  }
}

function pot(b, x, y, z, w, tint) {
  const shape = [
    [0, 0],
    [0.61, 0],
    [0.94, 0.43],
    [1, 1],
    [0.83, 1.35],
    [0.66, 1.49],
    [0.69, 1.72],
    [0.78, 1.76],
    [0.8, 1.9],
    [0.64, 1.9],
    [0.61, 1.66],
    [0, 1.56]
  ];
  const rim = new T.LatheGeometry(
    shape.map(([a, c]) => new T.Vector2(a * w, c * w)),
    11
  );
  b.detail.add(rim, tint, x, y, z);
  b.detail.add(new T.TorusGeometry(w * 0.971, w * 0.044, 4, 11), 0xe1c491, x, y + w * 1.12, z, [
    Math.PI / 2,
    0,
    0
  ]);
}

function flowers(b, { x, z }, random) {
  const w = 0.346;
  pot(b, x, 0, z, w, clays[Math.floor(random() * clays.length)]);
  const tone = random() > 0.53 ? 0xffd57c : 0xd48778;
  for (let i = 0; i < 24; i++) {
    const a = (i * tau) / 24,
      l = 0.22 + random() * 0.76;
    const dx = Math.sin(a) * l,
      dz = Math.cos(a) * l;
    b.detail.add(
      sheet(2, 4, (u, v) => [
        x + dx * v * 0.66 + dz * (u - 0.5) * 0.28 * Math.sin(Math.PI * v),
        0.53 + l * v * (1.6 - 1.28 * v) + 0.13 * v,
        z + dz * v * 0.66 - dx * (u - 0.5) * 0.28 * Math.sin(Math.PI * v),
        i % 2 ? 0x526530 : 0x7e8e46
      ])
    );
    if (i % 2) continue;
    const tip = [x + dx * 0.42, 0.76 + random() * 0.53, z + dz * 0.42];
    b.detail.beam(0x6e793d, [x, 0.56, z], tip, 0.013, 0.009, 3);
    b.detail.add(new T.IcosahedronGeometry(0.081), i % 4 ? tone : 0xefdfbc, ...tip);
  }
}

export function pottery(b, random) {
  for (let i = 0; i < 9; i++) {
    const x = ((i % 5) - 2 + (i >= 5 ? 0.48 : 0)) * 0.58,
      z = i < 5 ? -0.32 : 0.232;
    const w = 0.174 + random() * 0.081;
    pot(b, x, 1.109, z, w, clays[i % 4]);
  }
}

export function market(b, field) {
  const random = randomSequence(2094);
  const makers = { furnace, anvil, arms, cargo, urn: flowers };
  for (const spot of field.zone.solids) {
    if (!makers[spot.kind]) continue;
    makers[spot.kind](b, spot, random);
    field.shade.blot(spot.x, spot.z, 1.02, 1.4, 0.83);
  }
}

// Rising heat against the dark hearth. Keep it confined to the chimney mouth.
export function hearth(root, field, maps) {
  const { x, z } = field.zone.solids.find((o) => o.kind === 'furnace' || o.kind === 'hearth');
  const time = { value: 0 };
  const fire = new T.Mesh(
    new T.PlaneGeometry(1.34, 1.12),
    new T.ShaderMaterial({
      uniforms: { heat: time, ash: { value: maps.bark } },
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 st;
      uniform sampler2D ash;
      uniform float heat;
      void main(){
        vec2 p=st;
        float t=heat*0.43;
        float lint=texture2D(ash,vec2(st.x*0.67,st.y*0.42-t)).g;
        p.x+=st.y*(0.047*sin(12.*st.y-11.*t)+0.31*(lint-0.21));
        float coal=texture2D(ash,vec2(p.x*1.17,st.y*0.36-1.74*t)).r;
        float f=1.-st.y*1.3-abs(p.x-0.5)*1.14+(coal+lint-0.416)*1.18;
        float skirt=smoothstep(0.,0.146,st.x)*(1.-smoothstep(0.84,1.,st.x));
        float glow=smoothstep(0.,0.577,f)*skirt*smoothstep(0.,0.081,st.y);
        vec3 light=mix(vec3(0.85,0.051,0.009),vec3(1.,0.43,0.045),smoothstep(0.235,0.67,f));
        light+=smoothstep(0.77,1.17,f)*vec3(0.,0.44,0.35);
        gl_FragColor=vec4(light,glow);
        #include <colorspace_fragment>
      }`
    })
  );
  fire.position.set(x - 0.57, field.zone.private ? 0.82 : 1.374, z);
  fire.rotation.y = -Math.PI / 2;
  root.add(fire);
  return (now) => {
    time.value = now;
  };
}
