import * as T from 'three';
import { Batch, mesh, group, tau } from './geometry.js';
const { random, terrain, hasRiver } = AdventureField;
const timber = 0x93684a;
const iron = 0x3a3937;
const brass = 0xd6a354;

function tree(b, x, y, z, s, rand, zone) {
  const birch = zone === 'wood' && rand() < 0.68;
  const bare = zone === 'willow' || zone === 'ash';
  const alien = zone === 'veyra';
  const bark = birch ? 0xded9bd : bare ? 0x3e342f : 0x74523d;
  const leaves = alien
    ? [0x46869b, 0x42b5a3, 0xa88fc2, 0x8ad8cb]
    : [0x90ac51, 0xbcc960, 0x749c53, 0xcbcc67, 0x618848];
  const height = s * (5.4 + rand() * 3.1);
  const dx = (rand() - 0.5) * 1.3,
    dz = (rand() - 0.5) * 1.1;
  const trunk = (t) => [x + dx * t, y + height * t, z + dz * t];
  b.beam(bark, trunk(-0.16), trunk(1.15), s * 0.22, 0.33, birch ? '' : 'bark');
  for (let j = 0; j < 5; j++) {
    const a = j * 1.257;
    b.beam(bark, trunk(0.065), [x + Math.cos(a) * s * 0.69, y - 0.17, z + Math.sin(a) * s * 0.69], 0.086 * s, 0.25);
  }
  if (birch)
    for (let j = 0; j < 23; j++) {
      const t = rand(),
        [u, v, w] = trunk(t),
        a = rand() * tau,
        r = s * (0.2 - 0.122 * t);
      b.rock(0x4c483c, u + Math.sin(a) * r, v, w + Math.cos(a) * r, r * 0.83, rand() * 0.065 + 0.012, 0.043, [
        0,
        a,
        rand() * 0.32,
      ]);
    }
  for (let j = 0; j < 8; j++) {
    const a = j * 2.4,
      r = s * (0.9 + rand() * 1.6),
      t = j * 0.08 + 0.39;
    const u = x + dx * t + Math.cos(a) * r,
      w = z + dz * t + Math.sin(a) * r,
      v = y + t * height + 1.6 * s;
    b.beam(bark, trunk(t), [u, v, w], s * 0.11, 0.16);
    if (!bare || rand() < 0.17) {
      const tint = bare ? 0x805633 : leaves[Math.floor(rand() * leaves.length)];
      for (let l = 0; l < 7; l++) {
        const size = (1.72 + rand() * 1.25) * s;
        const dir = a + l * 2.4;
        b.put(
          'sprig',
          tint,
          u,
          v - 0.38 * s,
          w,
          size * 1.33,
          size,
          1,
          [0.22 + rand() * 1.29, dir, 0, 'YXZ'],
          'leaves'
        );
      }
    }
  }
}

function house(b, x, y, z, ruined, city) {
  const beam = ruined ? 0x38302b : 0x643f28;
  b.box(0xbba99a, x, y + 0.17, z, 6.1, 1.25, 5, null, 'stone');
  if (!ruined) b.box(city ? 0xfff4cc : 0xe7bd8d, x, y + 1.9, z, 6, 3.4, 4.9, null, 'rock');
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) b.box(beam, x + i * 2.93, y + 1.75, z + j * 2.45, 0.24, 4, 0.24);
    b.box(beam, x, y + 3.45, z + 2.46 * i, 6.25, 0.24, 0.19);
    b.box(beam, x + i * 2.99, y + 2.25, z, 0.2, 0.17, 5);
    if (!ruined) {
      b.box(0x6b422d, x, y + 1.42, z + 2.51 * i, 1.35, 2.6, 0.12, null, 'wood');
      for (const side of [-1, 1]) {
        const u = x + side * 1.9,
          w = z + 2.51 * i;
        b.box(beam, u, y + 2.02, w, 1.19, 1.54, 0.14);
        b.box(0xffd189, u, y + 2.02, w + i * 0.08, 1, 1.29, 0.04, null, 'light');
        b.box(beam, u, y + 2.02, w + i * 0.11, 0.09, 1.43, 0.05);
        b.box(beam, u, y + 2.02, w + i * 0.11, 1.06, 0.09, 0.05);
      }
      b.box(city ? 0x466584 : 0xdc7855, x, y + 4.52, z + i * 1.51, 6.98, 0.24, 4.01, [i * 0.65, 0, 0], 'roof');
      for (let k = 0; k < 10; k++) b.box(beam, x + i * 3.01, y + 3.6 + k * 0.2, z, 0.14, 0.215, 5 - 0.5 * k);
    } else {
      b.beam(beam, [x - 3, y + 0.3, z + i * 2.4], [x + 2, y + 3.6, z + i * 2.4], 0.15);
      b.box(0x4b4140, x, y + 0.86, z + 2.3 * i, 5.8, 1, 0.32, null, 'stone');
    }
  }
  b.box(0x958477, x - 1.7, y + 3, z - 1, 0.85, ruined ? 4.5 : 7.1, 0.85, null, 'stone');
}

function tower(b, x, y, z, size, mill, scene, animate, maps) {
  const h = mill ? 7 : 10 * size;
  b.pole(0xd9d2b7, x, y + h / 2 - 0.65, z, 2.64 * size, h + 1.4, 0.84, 'stone', null, 14);
  b.pole(0x928377, x, y + h, z, 2.35 * size, 0.87, 1.13, 'stone', null, 14);
  b.pole(mill ? 0x99462f : 0x345976, x, y + h + 2.4 * size, z, 3.1 * size, 4.8 * size, 0, 'roof', null, 14);
  b.pole(brass, x, y + h + 4.8 * size, z, 0.12, 1.3, 0.2);
  for (let j = 0; j < 10; j++) {
    const a = (j * tau) / 10;
    b.box(
      0x362f28,
      x + 2.34 * size * Math.sin(a),
      y + h * 0.72,
      z + 2.34 * size * Math.cos(a),
      0.39 * size,
      1.45 * size,
      0.19,
      [0, a, 0]
    );
    b.box(
      0xd6c9ac,
      x + 2.42 * size * Math.sin(a),
      y + h + 0.63,
      z + 2.42 * size * Math.cos(a),
      0.8 * size,
      0.75,
      0.47,
      [0, a, 0],
      'stone'
    );
  }
  if (!mill) {
    b.box(0xb44326, x + size, y + h + 4.5 * size, z, 2 * size, 0.83 * size, 0.08);
    return;
  }
  const wheel = group(scene, x, y + 6, z + 2.96);
  const blades = new Batch(maps);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2,
      c = Math.cos(a),
      s = Math.sin(a);
    blades.box(timber, 2.32 * c, 2.32 * s, 0, 4.85, 0.17, 0.17, [0, 0, a]);
    blades.box(0xffe4b4, 3 * c - 0.54 * s, 3 * s + 0.54 * c, 0, 3.2, 0.9, 0.08, [0, 0, a]);
    for (let j = 0; j < 6; j++)
      blades.box(timber, (1.5 + j * 0.61) * c - 0.55 * s, (1.5 + j * 0.61) * s + 0.55 * c, 0.065, 0.07, 1, 0.07, [
        0,
        0,
        a,
      ]);
  }
  blades.put('ball', iron, 0, 0, 0, 0.42, 0.42, 0.42);
  blades.finish(wheel);
  animate.push((t) => (wheel.rotation.z = t * 0.38));
}

function bridge(b, scene, zone, animate) {
  const lava = zone === 'cinder';
  const liquid = mesh(
    scene,
    new T.PlaneGeometry(86, 4.45, 140, 16).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        a: { value: new T.Color(lava ? 0xd12e12 : 0x19596a) },
        b: { value: new T.Color(lava ? 0xffbd42 : 0x7bc6c6) },
      },
      vertexShader: `
      varying vec3 p;
      void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
      fragmentShader: `
      varying vec3 p;
      uniform float time;
      uniform vec3 a,b;
      void main(){
        float u=p.x+time;
        float r=sin(p.z*13.+sin(u*3.))+sin(u*6.4+p.z*17.+sin(time*2.+p.z*7.));
        float edge=smoothstep(1.62,2.2,abs(p.z)+.08*r);
        gl_FragColor=vec4(mix(a,b,.4+.21*r+edge)+vec4(.42).rgb*step(1.87,r),1.);
        #include <colorspace_fragment>
      }`,
    }),
    0,
    -0.29,
    2
  );
  animate.push((t) => (liquid.material.uniforms.time.value = t * 0.73));
  for (let j = 0; j < 17; j++)
    b.box(lava ? 0x786056 : 0xc5a27b, 0, -0.064, -1.2 + j * 0.4, 4, 0.16, 0.381, null, lava ? 'stone' : 'wood');
  for (const x of [-2, 2]) {
    for (let j = 0; j < 5; j++) b.box(timber, x, 0.18, -0.94 + j * 1.48, 0.22, 2, 0.22);
    for (const h of [0.44, 0.95]) b.box(timber, x, h, 2, 0.155, 0.14, 6.2);
  }
}

function wheelAt(b, x, y, z, r) {
  b.put('wheel', timber, x, y, z, r, r, r);
  for (let j = 0; j < 5; j++) b.box(timber, x, y, z, r * 2, 0.085, 0.12, [0, 0, (j * Math.PI) / 5]);
  b.put('ball', brass, x, y, z, 0.14, 0.14, 0.14);
}

export function landscape(scene, maps, field, animate) {
  const { zone } = field;
  const rand = random(319);
  const b = new Batch(maps);
  for (const { kind, x, z, size: s } of field.props) {
    const y = terrain(zone, x, z);
    switch (kind) {
      case 'tree':
        tree(b, x, y, z, s, rand, zone);
        break;
      case 'rock':
        b.rock(
          zone === 'frost' ? 0xe4ecff : 0x978b79,
          x,
          y + 0.3 * s,
          z,
          1.55 * s,
          2.24 * s,
          1.5 * s,
          [0.28, rand(), 0.22],
          'rock'
        );
        break;
      case 'tower':
      case 'mill':
        tower(b, x, y, z, 1, kind === 'mill', scene, animate, maps);
        break;
      case 'house':
      case 'ruin':
        house(b, x, y, z, kind === 'ruin', zone === 'city');
        break;
      case 'log':
        b.beam(0x9b7952, [x - 1.65, y + 0.3, z], [x + 1.65, y + 0.23, z], 0.36, 0.85, 'bark');
        break;
      case 'fence':
        for (const u of [x - 2, x, x + 2]) b.box(timber, u, terrain(zone, u, z) + 0.47, z, 0.17, 1.47, 0.17);
        for (const h of [0.42, 0.93])
          b.beam(
            0xb69266,
            [x - 2, terrain(zone, x - 2, z) + h, z],
            [x + 2, terrain(zone, x + 2, z) + h, z],
            0.083,
            1,
            'wood'
          );
        break;
      case 'cart':
        b.box(timber, x, y + 0.91, z, 2, 0.77, 1.23, null, 'wood');
        for (const sign of [-1, 1])
          for (const j of [-1, 1]) wheelAt(b, x + sign * 0.69, y + 0.52, z + j * 0.69, 0.49);
        break;
    }
  }
  if (zone === 'city' || zone === 'wood') {
    const center = zone === 'city' ? 0 : -7,
      depth = zone === 'city' ? -31 : -69;
    for (let i = -2; i <= 2; i++) {
      tower(
        b,
        center + i * 5,
        0,
        depth + Math.abs(i) * 1.5,
        (zone === 'city' ? 1.8 : 1.36) - Math.abs(i) * 0.27,
        false,
        scene,
        animate,
        maps
      );
    }
    b.box(0xbdb7a4, center, 3, depth + 4, 29, 10, 3, null, 'stone');
  }
  if (hasRiver(zone)) bridge(b, scene, zone, animate);
  for (const { x, z, half } of field.gates) {
    const sign = Math.sign(x);
    const color = zone === 'city' ? 0xdac7a9 : zone === 'willow' ? 0xaf815b : 0xb3d8fe;
    const surface = zone === 'willow' ? 'wood' : 'stone';
    for (const side of [-1, 1]) {
      b.box(color, x, 0.88, z + (side * (half + 1.5)) / 2, 0.52, 3.55, half - 1.5, null, surface);
      b.box(color, sign * 16, 0.88, z + side * half, 18, 3.55, 0.5, null, surface);
      for (const u of [1.55, half]) {
        b.pole(color, x, 1.5, z + side * u, 0.48, 4.5, 1, 'stone');
        b.pole(brass, x, 3.76, z + side * u, 0.53, 0.26);
        b.put('gem', 0xffcd68, x, 4.43, z + side * u, 0.26, 0.59, 0.26, null, 'light');
      }
    }
    b.box(brass, x, 3.23, z, 0.38, 0.3, 3.26);
  }
  // A low stone rim marks the walkable shelf without enclosing the horizon.
  for (let i = 0; i < 196; i++) {
    const a = (i * tau) / 196,
      x = Math.sin(a) * 25.7,
      z = Math.cos(a) * 25.7;
    if (hasRiver(zone) && Math.abs(z - 2) < 2.4) continue;
    b.rock(
      zone === 'frost' ? 0xe8f5ff : 0xa59d89,
      x,
      terrain(zone, x, z),
      z,
      0.94,
      0.45 + rand() * 0.73,
      0.8,
      [0, a, 0.2],
      'rock'
    );
  }
  b.finish(scene);
}

export function prop(b, p, x, y, z) {
  switch (p.kind) {
    case 'cap': {
      const color = { copper: 0xf9661b, bell: 0x78cbff, fox: 0xffba39 }[p.id];
      for (let j = 0; j < 7; j++) {
        const u = x + Math.sin(j * 2.4) * 0.09 * j,
          w = z + Math.cos(j * 2.4) * 0.08 * j,
          h = 0.36 - j * 0.026;
        b.pole(0xffe1b1, u, y + h * 0.33, w, h * 0.22, h * 1.35, 0.74);
        b.put('ball', color, u, y + h, w, h * 0.75, h * 0.48, h * 0.75);
        for (let k = 0; k < 5; k++)
          b.put(
            'ball',
            0xffe8bb,
            u + Math.sin(k * 1.26) * h * 0.47,
            y + h * 1.33,
            w + Math.cos(k * 1.26) * h * 0.47,
            h * 0.09,
            h * 0.09,
            h * 0.09
          );
      }
      break;
    }
    case 'sign':
    case 'flag':
    case 'rail':
    case 'staff':
      b.pole(timber, x, y + 1, z, 0.1, 2.75);
      if (p.kind === 'staff') {
        for (let j = 0; j < 14; j++)
          b.box(0xffefbd, x, y + 0.34 + j * 0.14, z + 0.1, j % 3 ? 0.09 : 0.18, 0.045, 0.04);
      } else {
        b.box(0xae7144, x, y + 1.8, z, 1.93, 0.19, 0.17);
        if (p.kind === 'sign') {
          b.box(0x684023, x, y + 1.8, z + 0.06, 1.62, 0.52, 0.09);
          b.box(0xffdd8e, x, y + 1.78, z + 0.14, 1.08, 0.075, 0.045);
          for (const sign of [-1, 1])
            b.box(0xffdd8e, x + 0.43, y + 1.78 + 0.082 * sign, z + 0.14, 0.28, 0.07, 0.042, [0, 0, -sign * 0.6]);
          b.put('gem', brass, x, y + 2.4, z, 0.18, 0.36, 0.18);
        } else if (p.kind === 'flag') {
          b.box(0xa22e21, x, y + 1.05, z + 0.12, 1.31, 1.53, 0.055);
          b.box(brass, x, y + 1.12, z + 0.16, 0.43, 0.43, 0.03, [0, 0, 0.785]);
        } else {
          for (let i = -3; i <= 3; i++)
            b.box(0xeee8d4, x + i * 0.24, y + 1.24, z + 0.12, 0.12, 1.07, 0.04, [0, 0, 0.06 * i]);
        }
      }
      break;
    case 'post': {
      // The two postal systems use the same brass wing on different boxes.
      const paint = p.id === 'dispatch' ? 0xb23820 : 0x187a79;
      b.pole(timber, x, y + 0.5, z, 0.135, 1.2, 1, 'wood');
      b.box(paint, x, y + 1.28, z, 0.88, 0.88, 0.56);
      b.box(0x331e15, x, y + 1.47, z + 0.284, 0.65, 0.11, 0.03);
      for (const side of [-1, 1]) {
        b.box(0x633829, x + side * 0.25, y + 1.83, z, 0.62, 0.09, 0.74, [0, 0, -side * 0.42]);
        for (let i = 0; i < 3; i++)
          b.box(brass, x + side * (0.18 - i * 0.025), y + 1.24 - i * 0.07, z + 0.29, 0.27 - i * 0.06, 0.044, 0.03, [
            0,
            0,
            side * 0.27,
          ]);
      }
      b.put('gem', brass, x, y + 1.17, z + 0.31, 0.09, 0.13, 0.06);
      b.box(brass, x, y + 0.89, z, 0.94, 0.06, 0.62);
      break;
    }
    case 'board':
      for (const sign of [-1, 1]) b.pole(timber, x + sign * 0.42, y + 0.79, z, 0.064, 1.94);
      b.box(0x965c39, x, y + 1.25, z, 1.34, 1, 0.14);
      b.box(0x243535, x, y + 1.25, z + 0.084, 1.21, 0.88, 0.04);
      for (let i = 0; i < 4; i++) {
        const length = [0.87, 0.71, 1, 0.46][i];
        b.box(0xeee8d4, x - 0.5 + length / 2, y + 1.52 - i * 0.12, z + 0.11, length, 0.032, 0.013, [
          0,
          0,
          i % 2 ? -0.043 : 0.014,
        ]);
      }
      b.box(0xeee8d4, x + 0.26, y + 0.96, z + 0.11, 0.47, 0.04, 0.015);
      for (const sign of [-1, 1])
        b.box(0xeee8d4, x + 0.41, y + 0.96 + sign * 0.065, z + 0.11, 0.21, 0.04, 0.015, [0, 0, -sign * 0.65]);
      break;
    case 'lamp':
      b.pole(0x454152, x, y + 0.52, z, 0.24, 1.32, 0.47);
      for (const h of [1.06, 1.78]) b.pole(brass, x, y + h, z, 0.47, 0.08);
      for (let i = 0; i < 6; i++)
        b.pole(brass, x + Math.sin((i * tau) / 6) * 0.38, y + 1.43, z + Math.cos((i * tau) / 6) * 0.38, 0.033, 0.71);
      b.pole(0x3f4755, x, y + 1.96, z, 0.54, 0.34, 0.12);
      b.put('ring', brass, x, y + 2.21, z, 0.15, 0.15, 0.15);
      b.put('ball', 0xffc651, x, y + 1.42, z, 0.23, 0.32, 0.23, null, 'light');
      break;
    case 'book':
      b.box(timber, x, y + 0.53, z, 1.3, 1.06, 0.86, null, 'wood');
      for (const sign of [-1, 1])
        b.box(0xffedb6, x + sign * 0.23, y + 1.17, z, 0.46, 0.14, 0.63, [0.15, 0, sign * 0.16]);
      break;
    case 'sigil':
    case 'crystal':
      b.pole(0xaeaca8, x, y + 0.36, z, 0.8, 1.1, 0.74, 'stone');
      for (let j = 0; j < 7; j++)
        b.put(
          'gem',
          0x68ecf5,
          x + Math.sin((j * tau) / 7) * 0.43,
          y + 0.94,
          z + Math.cos((j * tau) / 7) * 0.43,
          0.092,
          0.14,
          0.092,
          null,
          'light'
        );
      b.put('gem', 0x2d97ae, x, y + 1.26, z, 0.21, 0.57, 0.21);
      break;
    case 'leaf':
      for (let i = 0; i < 13; i++)
        b.put(
          'gem',
          i % 2 ? 0xc2f9ff : 0x4fcebe,
          x + 0.33 * Math.sin(i),
          y + 0.46,
          z + 0.33 * Math.cos(i),
          0.14,
          0.66,
          0.14,
          [0.69, i, 0],
          'light'
        );
      break;
    case 'rope':
      for (const side of [-1, 1]) b.box(timber, x + side * 0.77, y + 1.36, z, 0.23, 3.03, 0.26, null, 'wood');
      b.box(timber, x, y + 2.81, z, 2.21, 0.22, 0.32, null, 'wood');
      b.pole(brass, x, y + 2.36, z, 0.52, 0.79, 0.41);
      b.pole(brass, x, y + 1.96, z, 0.57, 0.11);
      b.pole(0xc9985c, x, y + 1.57, z, 0.045, 0.89);
      for (let i = 0; i < 5; i++)
        b.beam(0xd7ad71, [x, y + 1.19, z], [x + (i - 2) * 0.067, y + 0.94 + (i % 2) * 0.1, z], 0.018);
      b.put('ring', 0xc9985c, x + 0.19, y + 0.08, z + 0.21, 0.41, 0.35, 0.37, [1.48, 0, 0]);
      break;
    case 'wheel':
      b.box(timber, x, y + 0.62, z - 0.2, 0.22, 1.4, 0.25);
      wheelAt(b, x, y + 1, z, 0.73);
      break;
    case 'vent':
      for (let i = 0; i < 9; i++) b.rock(0x64504d, x + Math.sin(i * 0.7), y, z + Math.cos(i * 0.7), 0.47, 0.45, 0.44);
      break;
  }
}
