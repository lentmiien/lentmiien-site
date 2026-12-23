// The temporary ends of the three surveyed routes. Open roads have no portal model.
import * as T from '../vendor/three.module.min.js';
import { Parts, sheet, randomSequence } from './geometry.js';
import { timber } from './country.js';

const pale = 0xc49e68,
  brown = 0x745038,
  timberGrey = 0x887864,
  cord = 0xd6b77c,
  iron = 0x524444;

function rope(p, from, to, dip) {
  let last = from;
  for (let j = 1; j <= 8; j++) {
    const t = j / 8;
    const next = from.map((coord, k) => coord + (to[k] - coord) * t - (k === 1 ? 4 * t * (1 - t) * dip : 0));
    p.beam(cord, last, next, 0.028, 0.028, 4);
    last = next;
  }
}

function wharf(p, relief, random) {
  const plank = 0x9f7758;
  // Quay being dismantled. Two timbers still reach the downstream pair of piles.
  for (let j = 0; j < 18; j++) {
    const x = 32.96 + j * 0.345;
    if ([5, 6, 11, 12, 13].includes(j)) continue;
    p.box(j % 2 ? plank : pale, x, 0.027 - (j > 9 ? 0.016 * j : 0), 0, 0.326, 0.134, 3.86, [
      0,
      (random() - 0.5) * (j > 7 ? 0.2 : 0.03),
      0
    ]);
  }
  for (const z of [-1.7, 1.7]) {
    p.box(brown, 36.7, -0.221, z, 7.45, 0.18, 0.22, [0, 0, -0.04]);
    for (let j = 0; j < 3; j++) {
      const x = 33.47 + 3.39 * j;
      const top = 0.92 - j * 0.24;
      p.beam(brown, [x, -2.75, z], [x, top, z], 0.23, 0.17);
      for (const off of [0.16, 0.232, 0.306])
        p.beam(off < 0.29 ? cord : iron, [x, top - off, z], [x, top - off + 0.066, z], 0.188, 0.196, 9);
      if (j) rope(p, [x - 3.39, top, z], [x, top - 0.25, z], j === 2 ? 1.32 : 0.39);
    }
    relief.shade.blot(33.47, z, 1.1, 1, 0.9);
  }
  for (let i = 0; i < 6; i++) {
    p.box(pale, 33.27, 0.08 + 0.111 * i, -3.16, 0.42, 0.11, 2.4, [0, (random() - 0.5) * 0.2, 0]);
  }
  // A single derrick, brass pulley and loose line on the riverbank.
  const x = 33.68,
    z = 3.21;
  p.beam(brown, [x, -1, z], [x, 4.05, z], 0.22, 0.167);
  p.beam(timberGrey, [x - 0.84, 2.87, z], [x + 3.31, 3.98, z], 0.123);
  p.beam(brown, [x, 1.2, z], [x + 2, 3.59, z], 0.13);
  p.add(new T.CylinderGeometry(0.18, 0.18, 0.13, 10), iron, x + 3.21, 3.84, z, [Math.PI / 2, 0, 0]);
  p.beam(cord, [x + 3.32, 3.81, z], [x + 3.32, 1.18, z], 0.026);
  p.add(new T.TorusGeometry(0.168, 0.033, 5, 11, 5), iron, x + 3.32, 1.07, z, [0, 0, 1.83]);
  // A flat-bottomed ferry, moored out of service, seen across the broken landing.
  for (const side of [-1, 1])
    for (let j = 0; j < 4; j++) {
      p.add(
        sheet(8, 1, (u, v) => {
          const bow = 1 - Math.pow(Math.abs(2 * u - 1), 3);
          return [
            43 + side * bow * (1.06 + 0.13 * (v + j)),
            relief.water - 0.19 + (v + j) * 0.21 + 0.28 * (1 - bow),
            6.9 - 8 * u,
            [iron, 0x69412c, 0x793f33, pale][j]
          ];
        })
      );
    }
  for (let j = 0; j < 6; j++) {
    p.box(
      timberGrey,
      43,
      relief.water + 0.43,
      0.56 + 0.95 * j,
      2.8 * (1 - Math.pow(Math.abs(j - 2.5) / 4, 3)),
      0.15,
      0.39
    );
  }
  p.beam(brown, [43, relief.water, 4], [43, 3.36, 4], 0.104, 0.063);
  p.beam(brown, [43, 2.99, 1.14], [43, 2.99, 5.32], 0.078);
  p.beam(0xe2c59a, [43, 2.87, 1.19], [43, 2.87, 5.23], 0.111, 0.21);
  for (let i = 0; i < 5; i++)
    p.beam(cord, [43, 2.87, 1.33 + 0.93 * i], [43, 2.87, 1.42 + 0.93 * i], 0.135 + i * 0.024);
  rope(p, [40.25, 0.09, 1.67], [43, -0.96, -0.97], 0.59);
}

function washout(p, relief, random) {
  // The deck has slipped into the cut. Loose suspension lines stop short of the missing middle.
  for (const side of [-1, 1]) {
    const start = side > 0 ? -71.56 : -108;
    const y = relief.surface(start, 0) + 0.17;
    const step = -side * 0.374;
    for (let j = 0; j < 11; j++) {
      if (j === 7) continue;
      p.box(j % 3 ? pale : timberGrey, start + step * j, y - 0.011 * j * j, random() * 0.09, 0.347, 0.114, 3.19, [
        (random() - 0.5) * 0.15,
        random() * 0.1,
        side * j * 0.064
      ]);
    }
    for (const z of [-1.33, 1.33]) {
      p.beam(brown, [start, y - 1.33, z], [start, y + 1.22, z], 0.122);
      p.beam(iron, [start, y + 0.84, z], [start, y + 1.1, z], 0.138, 0.135);
      p.beam(brown, [start, y - 0.134, z], [start + step * 13, y - 1.26, z], 0.113);
      const tip = [start + step * 15, y - 1.28 - random() * 3, z + 0.16];
      rope(p, [start, y + 0.98, z], tip, -0.76);
    }
  }
  for (let i = 0; i < 17; i++) {
    const x = -82 - random() * 9,
      z = -3 + random() * 7;
    p.box(i % 2 ? pale : timberGrey, x, relief.water, z, 0.33, 0.21, 3.3, [random() * 0.34, random() * 4.5, 0]);
  }
}

function marsh(p, relief, random) {
  const y = relief.water;
  // Paired stones and stumps mark the submerged trail. Reed beds break up the waterline.
  for (let i = 0; i < 32; i++) {
    const z = -61 - i * 0.65,
      x = Math.sin(z * 0.23) * 0.66;
    const h = Math.max(relief.surface(x, z), y - 0.31) + 0.11;
    if (i < 11 || random() < 0.47)
      p.box(i % 2 ? 0x707263 : 0x97907c, x, h - 0.15, z, 2.14 + random() * 0.26, 0.31, 0.57, [
        (random() - 0.5) * 0.18,
        random() * 0.08,
        (random() - 0.5) * 0.066
      ]);
    if (i % 5 === 0)
      for (const s of [-1, 1]) {
        const end = [x + s * 1.32, h + 0.74 - i * 0.012, z];
        p.beam(timberGrey, [end[0] - 0.11, h - 1.4, z], end, 0.121, 0.094, 6);
        p.beam(cord, end, [end[0], end[1] + 0.095, z], 0.106, 0.111, 6);
      }
  }
  for (let j = 0; j < 68; j++) {
    const x = (j % 2 ? 1 : -1) * (2.8 + random() * 23),
      z = -62 - random() * 18;
    const h = relief.surface(x, z);
    if (h > y + 0.73) continue;
    const base = Math.max(y, h);
    for (let k = 0; k < 9; k++) {
      const u = x + (random() - 0.5) * 1.84,
        v = z + (random() - 0.5) * 1.81;
      const s = 0.32 + random() * 1.44;
      const end = [u + (random() - 0.5) * 0.62, base + s, v];
      p.add(
        sheet(1, 2, (a, b) => [
          u + (a - 0.5) * (1 - b) * 0.19 + (end[0] - u) * b * b,
          base - 0.28 + b * (s + 0.28),
          v + 0.154 * b,
          b > 0.6 ? 0xac9e56 : 0x455031
        ])
      );
      if (k === 3) p.beam(0x86714c, [u, base - 0.17, v], end, 0.03, 0.008, 4);
    }
  }
}

export function crossings(group, relief, maps) {
  const batch = new Parts();
  const build = { city: wharf, downs: washout, wood: marsh }[relief.id];
  if (!build) return;
  build(batch, relief, randomSequence(167));
  const material = timber(maps.wood);
  material.side = T.DoubleSide;
  group.add(batch.finish(material));
}
