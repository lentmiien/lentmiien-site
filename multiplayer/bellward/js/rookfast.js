import * as T from '../vendor/three.module.min.js';
import { Parts, randomSequence } from './geometry.js';
import { weatheredStone } from './horizon.js';
import { standard } from './rampart.js';
import { timber } from './country.js';

const chalk = 0xe1cfaa,
  ash = 0x776957,
  gold = 0xdba34d,
  bronze = 0x85532c;
const red = 0x902f27,
  midnight = 0x1c262f;
const sides = [-1, 1];
const tau = 2 * Math.PI;
const painted = () => new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });

function arch(p, x, y, z, radius, depth, trim) {
  const n = 21;
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * (i + 0.5)) / n;
    p.box(
      i === 10 ? gold : i % 2 ? trim : chalk,
      x + Math.cos(a) * radius,
      y + Math.sin(a) * radius,
      z,
      i === 10 ? 0.65 : 0.42,
      (radius * Math.PI) / n,
      depth,
      [0, 0, a]
    );
  }
}

// A pair of bronze leaves under the same split pennon as Aven's gate.
function doors(p, x, z) {
  p.box(midnight, x, 2.3, z, 4.6, 4.6, 0.3);
  p.beam(midnight, [x, 4.6, z - 0.16], [x, 4.6, z + 0.16], 2.3, 2.3, 32);
  arch(p, x, 4.6, z + 0.15, 2.3, 0.68, ash);
  for (const side of sides) {
    p.box(chalk, x + side * 2.3, 2.3, z + 0.15, 0.44, 4.6, 0.68);
    for (let i = 0; i < 7; i++) {
      const dx = 0.17 + i * 0.3;
      const h = 4.58 + Math.sqrt(2.15 ** 2 - dx ** 2);
      p.box(i % 2 ? 0x61412b : 0x69472e, x + side * dx, h / 2, z + 0.21, 0.29, h, 0.13);
    }
    for (const h of [0.35, 1, 3.7, 4.4]) {
      p.box(bronze, x + side * 1.1, h, z + 0.31, 2, 0.17, 0.09);
      for (let i = 0; i < 5; i++)
        p.add(new T.OctahedronGeometry(0.07), gold, x + side * (0.35 + 0.38 * i), h, z + 0.38);
    }
    p.add(new T.TorusGeometry(0.2, 0.04, 5, 16), gold, x + side * 0.43, 1.8, z + 0.34);
    standard(p, x + side * 3.45, 6.8, z + 0.32, 4.6);
  }
}

export function cityWalls(root, field, maps, zone) {
  const group = new T.Group();
  group.position.set(0, globalThis.BellwardField.ground('rookfast', 0, 0), field.keep[1]);
  root.add(group);
  const stone = new Parts(),
    trim = new Parts();
  // Crenellated parapets run along the west and north. The eastern walk overlooks the Weir.
  for (const { kind, x, z, width, depth, height: h } of zone.solids) {
    if (kind !== 'parapet') continue;
    const along = depth > width,
      length = Math.max(width, depth);
    stone.box(ash, x, h / 2 - 0.5, z, width, h + 1, depth);
    stone.box(chalk, x, h, z, along ? 2.3 : length, 0.45, along ? length : 2.3);
    for (let k = 1; k < length; k += 2.4) {
      const u = x + (along ? 0 : k - length / 2),
        v = z + (along ? k - length / 2 : 0);
      stone.box(chalk, u, h + 0.56, v, 1.45, 1.1, 1.45);
    }
  }
  // The south door is set in the first flat face west of the centre turret.
  const portal = new T.Group();
  portal.position.set(10, 0, 15.96);
  portal.rotation.y = -Math.atan2(16 - 16 * Math.cos(Math.PI / 6), 12);
  const door = new Parts();
  doors(door, 0, 0.36);
  portal.add(door.finish(painted()));
  group.add(portal);
  for (const o of zone.solids.filter((o) => o.kind === 'turret')) {
    stone.beam(ash, [o.x, -0.4, o.z], [o.x, 4, o.z], 1.69, 1.55, 12);
    for (const y of [0.46, 3.5, 4.2]) stone.beam(chalk, [o.x, y, o.z], [o.x, y + 0.23, o.z], 1.76, 1.76, 12);
    const a = Math.atan2(o.x - 16, o.z);
    trim.box(midnight, o.x + 1.53 * Math.sin(a), 7, o.z + 1.53 * Math.cos(a), 0.33, 1.8, 0.31, [0, a, 0]);
  }
  for (const x of [-7, 7]) standard(trim, x, 8, 35.63, 4.2);
  group.add(stone.finish(weatheredStone(maps)), trim.finish(painted()));
}

function rose(glass, trim) {
  const y = 8.6,
    z = -17.46;
  for (const r of [0.78, 3.18, 3.48]) trim.add(new T.TorusGeometry(r, 0.12, 6, 48), gold, 0, y, z + 0.19);
  glass.beam(0xffedc5, [0, y, z], [0, y, z + 0.15], 0.7, 0.7, 24);
  glass.beam(0x78b6cb, [0, y, z - 0.07], [0, y, z], 3.2, 3.2, 48);
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16;
    const u = Math.sin(a),
      v = Math.cos(a);
    const pane = new T.SphereGeometry(1, 10, 6).scale(0.35, 1.17, 0.05);
    glass.add(pane, i % 2 ? 0xffc173 : 0x38768d, 1.91 * u, y + 1.91 * v, z + 0.06, [0, 0, -a]);
    trim.beam(bronze, [0, y, z + 0.1], [3.2 * u, y + 3.2 * v, z + 0.1], 0.054, 0.054, 5);
  }
}

function lanternWheel(trim, glass, x, z) {
  const h = 6.6;
  for (const y of [h, h + 0.24])
    trim.add(new T.TorusGeometry(1.07, 0.052, 5, 20), gold, x, y, z, [Math.PI / 2, 0, 0]);
  trim.beam(bronze, [x, h + 2, z], [x, 14, z], 0.045);
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10,
      u = x + 1.07 * Math.sin(a),
      v = z + 1.07 * Math.cos(a);
    if (i % 2) trim.beam(bronze, [u, h + 0.25, v], [x, h + 2.1, z], 0.024);
    trim.beam(bronze, [u, h - 0.13, v], [u, h + 0.27, v], 0.065, 0.15, 6);
    glass.beam(0xffda8a, [u, h + 0.28, v], [u, h + 0.68, v], 0.13, 0.095, 6);
    trim.beam(bronze, [u, h + 0.68, v], [u, h + 0.84, v], 0.15, 0.018, 6);
  }
}

function throne(stone, trim, wood, glass) {
  // Three steps, a carved walnut seat and a pair of gilt swift wings.
  for (let i = 0; i < 3; i++) {
    const w = 3.55 - i * 0.42,
      d = 2.26 - i * 0.29;
    stone.box(chalk, 0, 0.075 + i * 0.15, -15.2, w, 0.15, d);
    trim.box(bronze, 0, 0.12 + i * 0.15, -15.2 + d / 2, w, 0.036, 0.04);
  }
  wood.box(0x673722, 0, 2.17, -15.68, 1.85, 3.46, 0.33);
  trim.box(0x681e24, 0, 2.28, -15.47, 1.49, 3.05, 0.14);
  wood.box(0x66331a, 0, 0.65, -15.07, 1.76, 0.41, 1.04);
  trim.box(gold, 0, 0.85, -15.07, 1.71, 0.051, 1.08);
  trim.box(red, 0, 0.963, -15.07, 1.42, 0.19, 1.04);
  for (const side of sides) {
    const x = side * 0.82;
    wood.box(0x7d4421, x, 1.02, -15.07, 0.21, 0.6, 1.13);
    trim.box(gold, x, 1.34, -15.07, 0.24, 0.069, 1.17);
    trim.beam(bronze, [x, 0.52, -14.49], [x, 1.39, -14.49], 0.095);
    trim.add(new T.SphereGeometry(0.127, 8, 6), gold, x, 1.44, -14.49);
    trim.beam(gold, [x, 0.53, -15.43], [x, 4, -15.43], 0.08);
    trim.add(new T.OctahedronGeometry(0.18), gold, x, 4.07, -15.43);
    trim.beam(gold, [x, 3.83, -15.42], [0, 4.32, -15.42], 0.052);
    for (let k = 0; k < 4; k++) {
      const a = [0.12 * side, 2.41 + k * 0.075, -15.34];
      const b = [(0.625 - k * 0.04) * side, 2.58 + k * 0.222, -15.34];
      trim.beam(k % 2 ? gold : chalk, a, b, 0.086, 0.005, 5);
    }
    // Two guarded candle stands frame the seat without blocking the aisle.
    const lamp = side * 1.33;
    trim.beam(bronze, [lamp, 0.18, -14.96], [lamp, 1.94, -14.96], 0.09, 0.058);
    trim.beam(bronze, [lamp, 1.72, -14.96], [lamp, 1.94, -14.96], 0.11, 0.26);
    for (const h of [0.3, 1.9, 2.43])
      trim.beam(gold, [lamp, h, -14.96], [lamp, h + 0.075, -14.96], 0.24, 0.24, 8);
    glass.beam(0xffd87b, [lamp, 1.97, -14.96], [lamp, 2.43, -14.96], 0.167, 0.15, 8);
    trim.beam(bronze, [lamp, 2.49, -14.96], [lamp, 2.72, -14.96], 0.23, 0.02, 8);
  }
  for (let i = -3; i <= 3; i++) {
    for (let row = 0; row < 4; row++)
      trim.add(
        new T.OctahedronGeometry(0.03),
        gold,
        0.22 * i,
        1.31 + row * 0.21 + Math.abs(i % 2) * 0.1,
        -15.39
      );
  }
  trim.add(new T.TorusGeometry(0.24, 0.04, 6, 16), gold, 0, 2.54, -15.27);
  trim.add(new T.OctahedronGeometry(0.16), 0x218598, 0, 2.54, -15.25);
  for (let i = -2; i <= 2; i++)
    trim.beam(
      gold,
      [i * 0.126, 3.82, -15.49],
      [i * 0.183, 4.4 - 0.165 * Math.abs(i), -15.49],
      0.084,
      0.014,
      6
    );
}

export function audience(root, maps, zone) {
  const floor = new Parts(),
    stone = new Parts(),
    trim = new Parts(),
    glass = new Parts(),
    wood = new Parts();
  const random = randomSequence(744);
  for (const o of zone.solids) {
    const { x, z } = o;
    if (o.kind === 'wall') stone.box(0x887964, x, 7, z, o.width, 14.4, o.depth);
    if (o.kind !== 'column') continue;
    stone.beam(0xb6a385, [x, 0, z], [x, 9.5, z], 0.65, 0.55, 12);
    for (const h of [0, 0.32, 8.65, 9, 9.38]) {
      trim.beam(h === 9 || h === 0.32 ? gold : chalk, [x, h, z], [x, h + 0.27, z], 0.84, 0.84, 12);
    }
    if (x < 0) {
      for (const side of sides) {
        for (let i = 0; i < 12; i++) {
          const point = (t) => [side * 9 * (1 - t), 9.5 + 4 * Math.sin(t * Math.PI * 0.5), z];
          stone.beam(chalk, point(i / 12), point((i + 1) / 12), 0.25, 0.25, 6);
        }
      }
      wood.box(0x452f26, 0, 13.6, z, 26, 0.42, 0.7);
    }
    standard(trim, x, 8.6, z + 0.69, 5.1);
  }
  // Limestone flags and a woven path to the chair.
  for (let i = 0; i < 17; i++)
    for (let k = 0; k < 13; k++)
      floor.box(
        new T.Color(0xbdb198).multiplyScalar(0.8 + 0.2 * random()),
        -12 + 2 * k,
        -0.12,
        -17 + 2 * i,
        1.99,
        0.24,
        1.99
      );
  wood.box(0x473326, 0, 14, -1, 27, 0.33, 35);
  trim.box(red, 0, 0.013, 0, 5, 0.026, 32);
  for (const side of sides) {
    for (const w of [2.13, 2.37]) trim.box(gold, w * side, 0.03, 0, 0.07, 0.014, 32);
    for (let i = 0; i < 31; i++)
      trim.box(0xcf873d, 1.85 * side, 0.03, i - 15, 0.22, 0.012, 0.22, [0, Math.PI / 4, 0]);
    for (const z of [-16, -9, -1, 7, 14]) {
      // Tall lancets cast warm pools across the side galleries.
      const x = 12.62 * side;
      trim.box(midnight, x, 6, z, 0.12, 10, 4.5);
      for (let i = -2; i <= 2; i++) {
        const h = 8 - 0.45 * i * i;
        glass.box(i % 2 ? 0xffda9d : 0x84bdce, x - side * 0.09, 2 + h / 2, z + i * 0.79, 0.09, h, 0.69);
      }
      for (const y of [2, 4, 7]) trim.box(bronze, x - side * 0.16, y, z, 0.13, 0.12, 4.32);
    }
    standard(trim, side * 6.15, 11, -17.36, 6.4);
    for (const z of [-9, -1, 7]) lanternWheel(trim, glass, side * 5.8, z);
    for (const y of [0.4, 1.65, 11.9, 12.55]) {
      stone.box(chalk, side * 12.5, y, -1, 0.44, 0.3, 34);
      if (side === 1) stone.box(chalk, 0, y, -17.57, 25, 0.3, 0.47);
    }
  }
  rose(glass, trim);
  throne(stone, trim, wood, glass);
  const exit = new Parts();
  doors(exit, 0, 0);
  const back = exit.finish(painted());
  back.rotation.y = Math.PI;
  back.position.z = 15.62;
  const masonry = stone.finish(weatheredStone(maps));
  masonry.castShadow = false;
  const roof = wood.finish(timber(maps.wood));
  roof.castShadow = false;
  root.add(
    floor.finish(painted()),
    masonry,
    roof,
    trim.finish(painted()),
    back,
    glass.finish(new T.MeshBasicMaterial({ vertexColors: true }))
  );
}

// Broken ivory boughs flank the only way out and form a crown around the den.
export function thornhush(root, field, maps) {
  const p = new Parts(),
    random = randomSequence(587);
  function thorn(x, z, lean, h) {
    const y = field.surface(x, z);
    const at = (t) => [x + 0.39 * Math.sin(t * 4), y + t * h, z + lean * t * t];
    for (let i = 0; i < 6; i++) {
      const a = i / 6,
        b = (i + 1) / 6;
      p.beam(0x60473c, at(a), at(b), 0.37 * (1 - a), 0.37 * (1 - b) + 0.01);
      if (i > 0) {
        const [u, v, w] = at(a);
        p.beam(0xc3a67b, [u, v, w], [u + random() - 0.5, v + 0.67, w - lean * 0.43], 0.12, 0.01, 5);
      }
    }
  }
  for (const { kind, x, z, height } of field.zone.solids) {
    if (kind === 'thorn') thorn(x, z, -Math.sign(z) * 3, height);
    if (kind === 'briar') thorn(x, z, Math.sign(z) * 1.4, height);
  }
  root.add(p.finish(timber(maps.wood)));
}
