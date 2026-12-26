import * as T from '../vendor/three.module.min.js';
import { Parts, sheet, randomSequence } from './geometry.js';
import { timber } from './country.js';

const stone = 0xb5a890,
  cap = 0xe0d0af,
  shadow = 0x796653,
  roof = 0x303e53;
const iron = 0x322f33,
  oak = 0x794a31,
  brass = 0xe7ac4f,
  flag = 0x823428;
const tau = Math.PI * 2;

// A bell inside a split pennon. These colours recur on the drovers' tents
// and on the guard's mantle.
function standard(p, x, y, z, size) {
  const w = size * 0.48;
  p.beam(brass, [x - w * 0.7, y, z], [x + w * 0.7, y, z], 0.055);
  p.add(
    sheet(8, 7, (u, v) => {
      const tip = v * (1 - 0.17 * (1 - Math.abs(2 * u - 1)));
      return [
        x + (u - 0.5) * w,
        y - tip * size,
        z + 0.06 * Math.sin(u * tau + v) * v,
        u < 0.1 || u > 0.9 || v > 0.94 ? brass : flag
      ];
    })
  );
  const h = y - size * 0.39;
  p.beam(brass, [x, h + 0.13 * size, z + 0.07], [x, h - 0.09 * size, z + 0.07], w * 0.12, w * 0.2, 8);
  p.box(brass, x, h - 0.09 * size, z + 0.08, w * 0.51, size * 0.028, 0.13);
  p.beam(brass, [x, h - 0.1 * size, z + 0.12], [x, h - 0.15 * size, z + 0.12], w * 0.056);
}

function bastion(p, x, y, z, r, height, near) {
  const top = y + height;
  const tower = (c, b, h, w, d = w) => p.beam(c, [x, b, z], [x, b + h, z], w, d, 14);
  tower(shadow, y - 7, 9, r * 1.1, r);
  tower(stone, y + 2, height - 2, r, r * 0.96);
  tower(shadow, top - 1.3, 0.85, r, r * 1.16);
  tower(cap, top - 0.46, 0.53, r * 1.17);
  tower(stone, top, 0.86, r * 1.12);
  tower(roof, top + 0.86, r * 1.57, r * 1.13, 0.14);
  tower(brass, top + r * 1.57, 0.96, 0.29, 0.08);
  for (let i = 0; i < 14; i++) {
    const a = (i * tau) / 14;
    const u = x + Math.sin(a) * r * 0.976,
      v = z + Math.cos(a) * r * 0.976;
    p.box(cap, u, top + 0.98, v, 1.08, 1.35, 1.24, [0, a, 0]);
    if (i % 2) continue;
    p.box(iron, u, top - 3.43, v, 0.38, 1.79, 0.38, [0, a, 0]);
    if (near) {
      p.box(shadow, u, top - 4.39, v, 0.78, 0.2, 0.78, [0, a, 0]);
      p.box(iron, u, top - 7.9, v, 0.25, 1.6, 0.32, [0, a, 0]);
    }
  }
  if (near) {
    tower(cap, y + 1.92, 0.31, r * 1.03);
    tower(shadow, y + 2.23, 0.18, r * 1.016);
    tower(cap, top - 5.32, 0.21, r * 1.027);
  }
}

function cityRoofs(p, x, y, z) {
  const random = randomSequence(6709);
  for (let i = 0; i < 28; i++) {
    const u = x - 42 + random() * 69,
      v = z - 9 - random() * 31;
    const h = 6 + random() * 10,
      w = 4 + random() * 4,
      d = 3 + random() * 5;
    p.box(i % 2 ? shadow : stone, u, y + h / 2, v, w, h, d);
    p.add(
      new T.CylinderGeometry(0.03, 1, 4, 4).rotateY(Math.PI / 4).scale(w * 0.79, 1, d * 0.79),
      i % 4 ? roof : 0x824b38,
      u,
      y + h + 2,
      v
    );
    p.box(shadow, u + w * 0.33, y + h + 2.4, v, 0.72, 3, 0.72);
  }
}

// Keep even the distant arch the same size and height as the final door.
function gate(p, x, y, z, near) {
  for (const side of [-1, 1]) {
    p.box(stone, x + side * 23.2, y + 2, z - 1.61, 40, 16, 3);
    p.box(cap, x + side * 23.2, y + 9.9, z - 1.6, 40.2, 0.5, 3.46);
    p.box(shadow, x + side * 23.2, y + 8.8, z - 1.6, 40.2, 0.42, 3.21);
    p.box(shadow, x + side * 23.2, y + 0.7, z - 1.59, 40, 1.5, 3.7);
    p.box(cap, x + side * 23.2, y + 1.57, z - 1.59, 40, 0.35, 3.82);
    for (let i = 0; i < 15; i++) {
      const dx = side * (10.72 + i * 2.16);
      p.box(stone, x + dx, y + 10.78, z - 0.62, 1.22, 1.63, 1.16);
      p.box(cap, x + dx, y + 11.62, z - 0.62, 1.4, 0.22, 1.3);
      if (i % 3 === 0) {
        p.box(shadow, x + dx, y + 3.9, z - 0.4, 1.49, 10, 2.3);
        p.box(stone, x + dx, y + 3.7, z - 0.2, 1.31, 9.85, 2.32);
      }
    }
    bastion(p, x + side * 7, y, z - 1, 4.3, 14, near);
    bastion(p, x + side * 41, y, z - 2, 3.2, 11, false);
  }
  p.box(stone, x, y + 9.9, z - 1.54, 10, 4.86, 3.2);
  p.box(cap, x, y + 11.97, z - 1.46, 10.2, 0.53, 3.69);
  p.box(shadow, x, y + 11.32, z - 1.52, 10.2, 0.32, 3.42);
  p.box(roof, x, y + 12.62, z - 1.43, 9.7, 1.08, 4.04);
  // The black reveal behind the voussoirs masks the door's square corners.
  p.box(iron, x, y + 3.74, z - 0.72, 6.52, 7.72, 0.54);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++)
      p.box(i % 2 ? stone : cap, x + side * 2.95, y + 0.32 + i * 0.77, z - 0.21, 0.83, 0.75, 1.04);
  }
  const n = 17;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) * Math.PI) / n;
    const key = i === (n - 1) / 2;
    p.box(
      key ? cap : i % 2 ? stone : cap,
      x + 2.95 * Math.cos(a),
      y + 4.56 + 2.95 * Math.sin(a),
      z - 0.19,
      key ? 1.36 : 0.93,
      0.59,
      key ? 1.48 : 1.07,
      [0, 0, a]
    );
  }
  for (let i = -2; i <= 2; i++) p.box(iron, x + i * 1.62, y + 10.09, z + 0.065, 0.38, 1.36, 0.15);
}

function portcullis(group, x, y, z, maps) {
  const wood = new Parts(),
    fixings = new Parts(),
    lights = new Parts();
  for (let i = -7; i <= 7; i++) {
    const u = i * 0.32;
    const h = 4.53 + Math.sqrt(2.52 ** 2 - u * u);
    wood.box(i % 2 ? oak : 0x66402e, x + u, y + h / 2 - 0.04, z - 0.385, 0.304, h + 0.14, 0.17);
    if (i % 2 === 0) continue;
    fixings.box(iron, x + u, y + h / 2 + 0.12, z - 0.135, 0.126, h - 0.2, 0.14);
    fixings.beam(iron, [x + u, y + 0.39, z - 0.135], [x + u, y + 0.056, z - 0.135], 0.119, 0.011, 4);
  }
  for (let i = 0; i < 9; i++) {
    const h = 0.69 + i * 0.72;
    const w = 2 * Math.sqrt(2.53 ** 2 - Math.max(0, h - 4.56) ** 2);
    fixings.box(iron, x, y + h, z - 0.104, w, 0.106, 0.152);
    for (let j = -7; j <= 7; j += 2) {
      if (Math.abs(j * 0.32) >= w / 2) continue;
      fixings.beam(brass, [x + j * 0.32, y + h, z - 0.04], [x + j * 0.32, y + h, z + 0.035], 0.052, 0.029, 6);
    }
  }
  for (const side of [-1, 1]) {
    standard(fixings, x + side * 6.99, y + 8.3, z + 3.41, 5.1);
    const a = x + side * 3.4;
    fixings.beam(iron, [a, y + 2.28, z + 0.34], [a, y + 3.2, z + 1.23], 0.111);
    fixings.beam(iron, [a, y + 3, z + 1.25], [a, y + 3.3, z + 1.25], 0.26, 0.42, 8);
    lights.beam(0xffbb65, [a, y + 3.31, z + 1.25], [a, y + 4.04, z + 1.25], 0.28, 0.19, 8);
    fixings.beam(iron, [a, y + 4.04, z + 1.25], [a, y + 4.32, z + 1.25], 0.42, 0.09, 8);
    for (const dx of [-0.18, 0.18]) fixings.box(iron, a + dx, y + 3.66, z + 1.43, 0.045, 0.76, 0.045);
  }
  const painted = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  group.add(
    wood.finish(timber(maps.wood)),
    fixings.finish(painted),
    lights.finish(new T.MeshBasicMaterial({ vertexColors: true }))
  );
}

export function rampart(group, relief, maps, material) {
  const { ground, project, landmarks } = globalThis.BellwardField;
  const [x, z] = relief.gate,
    y = ground('mead', ...project('mead', landmarks.gate));
  const near = relief.id === 'mead';
  const p = new Parts();
  cityRoofs(p, x, y, z);
  gate(p, x, y, z, near);
  const mesh = p.finish(material);
  mesh.name = 'Rookfast · South gate';
  mesh.receiveShadow = mesh.castShadow = near;
  group.add(mesh);
  if (near) {
    relief.shade.blot(x, z, 15, 5, 0.78);
    for (const s of [-1, 1]) relief.shade.blot(x + s * 7, z - 1, 7, 7, 0.9);
  }
  if (near || relief.id === 'scar') portcullis(group, x, y, z, maps);
  else {
    const cloth = new Parts();
    for (const s of [-1, 1]) standard(cloth, x + 6.99 * s, y + 8.3, z + 3.41, 5.1);
    group.add(cloth.finish(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })));
  }
}
