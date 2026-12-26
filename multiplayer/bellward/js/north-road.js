import * as T from '../vendor/three.module.min.js';
import { Parts, randomSequence, sheet } from './geometry.js';
import { timber } from './country.js';
import { weatheredStone } from './horizon.js';
import { wall } from './fold.js';
import { shore } from './frontier.js';

const pole = 0x90643e,
  pale = 0xddbd8e,
  rope = 0xb19161,
  band = 0x41312b,
  red = 0x973c2c,
  gold = 0xd9a047;
const { restored } = globalThis.BellwardField;

// The same construction supports the drying racks and the larger drawnet.
// Lift the cords and show the returned red float for the owner only.
function fishing(group, wood, detail, field, o) {
  const { x, z, height: h, depth } = o;
  const net = o.kind === 'net',
    y = field.surface(x, z),
    half = depth / 2 - 0.22;
  for (const side of [-1, 1]) {
    const v = z + half * side;
    for (const s of [-1, 1]) {
      wood.beam(pole, [x + 0.64 * s, y - 1.2, v], [x - 0.11 * s, y + h, v], 0.125, 0.09);
      if (side === 1) wood.beam(pale, [x + 0.41 * s, y + 1.1, v], [x + 0.41 * s, y + 1.1, z - half * side], 0.052);
    }
    detail.beam(band, [x, y + h - 0.47, v], [x, y + h - 0.22, v], 0.19);
  }
  wood.beam(pole, [x, y + h - 0.31, z - half - 0.39], [x, y + h - 0.31, z + half + 0.39], 0.12);
  field.shade.blot(x, z, 1.6, depth * 0.75, 0.75);
  if (!net) {
    for (let j = -4; j <= 4; j++) {
      const v = z + (half * j) / 4.8;
      const drop = h - 0.67 - (j % 3) * 0.13;
      detail.beam(rope, [x, y + h - 0.31, v], [x, y + drop, v], 0.016);
      detail.add(
        new T.OctahedronGeometry(0.2).scale(0.29, 1.54, 0.77),
        j % 2 ? 0x647c77 : 0xa99979,
        x,
        y + drop - 0.26,
        v
      );
      detail.beam(0x625c48, [x, y + drop - 0.17, v], [x, y + drop, v], 0.014, 0.097, 4);
    }
    return;
  }
  const rig = new Parts();
  const at = (u, v) => [
    x + Math.sin(v * Math.PI) * 0.3,
    y + h - 0.52 - v * 1.94 - 0.49 * (1 - u * u),
    z + half * u
  ];
  for (let j = -8; j <= 8; j++) {
    const u = j / 8;
    if (j % 2 === 0) rig.add(new T.IcosahedronGeometry(0.115), pale, ...at(u, 0));
    for (let i = 0; i < 7; i++) rig.beam(rope, at(u, i / 7), at(u, (i + 1) / 7), 0.018, 0.018, 4);
    if (j === 8) break;
    for (let i = 0; i <= 7; i++)
      rig.beam(rope, at(u, i / 7), at(u + 0.125, i / 7), i === 0 ? 0.046 : 0.017, 0.018, 4);
  }
  const netting = rig.finish();
  const buoy = new T.Mesh(new T.SphereGeometry(0.22, 12, 8), new T.MeshStandardMaterial({ color: red }));
  buoy.position.set(x - 0.12, y + h - 0.9, z);
  buoy.visible = false;
  group.add(netting, buoy);
  return (time, me) => {
    const fixed = restored(me, o.id);
    netting.position.y = (fixed ? 0 : -0.82) + 0.04 * Math.sin(2 * time);
    buoy.visible = fixed;
  };
}

function watchBell(group, wood, detail, field, o) {
  const { x, z } = o;
  const y = field.surface(x, z);
  for (const s of [-1, 1]) {
    const u = x + s * 1.47;
    wood.box(pole, u, y + 2.05, z, 0.31, 5.8, 0.32);
    wood.beam(pole, [u, y + 3.53, z], [x + s * 0.47, y + 4.67, z], 0.15, 0.13, 4);
    for (const h of [0.37, 1.14, 4.24]) detail.box(band, u, y + h, z, 0.35, 0.16, 0.35);
    for (const dx of [-1, 1]) wood.beam(pole, [u, y + 1.5, z], [u, y - 0.17, z + 0.81 * dx], 0.118, 0.15, 4);
  }
  wood.box(pole, x, y + 4.68, z, 3.9, 0.29, 0.48);
  for (const s of [-1, 1]) detail.box(0x405466, x, y + 5.27, z + s * 0.55, 4.6, 0.19, 1.43, [s * 0.53, 0, 0]);
  detail.box(gold, x, y + 5.69, z, 4.64, 0.12, 0.13);
  const bell = new Parts();
  bell.beam(band, [0, 0, 0], [0, -0.5, 0], 0.116);
  bell.add(
    new T.LatheGeometry(
      [
        [0.73, -1.56],
        [0.81, -1.5],
        [0.77, -1.41],
        [0.65, -1.34],
        [0.58, -1.11],
        [0.46, -0.52],
        [0.34, -0.39],
        [0, -0.29]
      ].map((pair) => new T.Vector2(...pair)),
      24
    ),
    0xb47836
  );
  for (const [h, r] of [
    [-1.37, 0.72],
    [-1.26, 0.655],
    [-0.64, 0.514]
  ])
    bell.beam(gold, [0, h, 0], [0, h + 0.056, 0], r, r - 0.018, 20);
  bell.beam(band, [0, -1.12, 0], [0, -1.74, 0.18], 0.056);
  bell.add(new T.IcosahedronGeometry(0.164, 1), 0x684128, 0, -1.75, 0.18);
  bell.beam(pale, [0, -1.75, 0.18], [0, -3.38, 0.79], 0.038);
  bell.add(new T.TorusGeometry(0.183, 0.052, 6, 14), red, 0, -3.5, 0.79);
  const moving = bell.finish(
    new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.26, roughness: 0.36, side: T.DoubleSide })
  );
  moving.position.set(x, y + 4.64, z);
  const pennon = new T.Mesh(
    sheet(4, 7, (u, v) => [
      (u - 0.5) * 0.63,
      -v * 1.94 + Math.sin(u * Math.PI) * 0.34 * v,
      0.08 * Math.sin(2 * v + u),
      u === 0.5 || v > 0.88 ? gold : red
    ]),
    new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
  );
  pennon.position.set(x - 1.47, y + 4.31, z + 0.26);
  group.add(moving, pennon);
  field.shade.blot(x, z, 2.74, 1.27, 0.76);
  let since, previous;
  return (time, me) => {
    const answered = restored(me, o.id);
    if (answered && previous === false) since = time;
    previous = answered;
    const elapsed = since === undefined ? 0 : time - since;
    moving.rotation.x = 0.42 * Math.sin(elapsed * 5) * Math.exp(-elapsed * 0.89) + 0.022 * Math.sin(time);
    pennon.visible = answered;
  };
}

// The drovers set up against the walls. The open face always looks inward
// toward the road. Baskets and bales sit inside the tent's solid footprint.
function booth(wood, detail, field, o, distant) {
  const { x, z, width, depth } = o;
  const y = field.surface(x, z);
  const s = Math.sign(-x),
    d = depth * 0.46,
    w = width * 0.46;
  const tone = x < 0 ? red : 0x326260;
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      const u = x + a * w,
        v = z + b * d;
      wood.box(pole, u, y + 1.05, v, 0.16, 3.9, 0.16);
      detail.box(band, u, y + 2.55, v, 0.19, 0.14, 0.19);
    }
    wood.box(pole, x, y + 2.81, z + a * d, width, 0.2, 0.25);
    wood.box(pole, x, y + 3.48, z + a * d, 0.18, 1.58, 0.18);
    detail.add(sheet(2, 2, (u, v) => [x + (u - 0.5) * 2 * w, y - 0.52 + 3.39 * v, z + a * d, tone]));
    wood.box(pole, x + a * w, y + 2.85, z, 0.16, 0.19, depth);
    for (let i = 0; i < 8; i++) {
      const v = z + depth * ((i + 0.5) / 8 - 0.5) * 1.12;
      const dye = i % 2 ? tone : 0xeacb95;
      detail.add(
        sheet(5, 2, (t, q) => [
          x + a * t * (w + 0.57),
          y + 4.19 - t * 1.41 - 0.27 * Math.sin(Math.PI * t),
          v + (q - 0.5) * depth * 0.14,
          dye
        ])
      );
      detail.add(
        sheet(1, 4, (t, q) => [
          x + a * (w + 0.57),
          y + 2.78 - t * (0.27 + 0.16 * Math.sin(Math.PI * q)),
          v + (q - 0.5) * depth * 0.14,
          dye
        ])
      );
    }
  }
  detail.box(tone, x - s * w, y + 1.3, z, 0.064, 3.14, depth);
  wood.box(pole, x, y + 4.21, z, 0.13, 0.22, depth * 1.17);
  wood.box(pole, x + s * (w - 0.5), y + 0.42, z, 1.02, 1.05, d * 1.84);
  wood.box(pale, x + s * (w - 0.5), y + 1, z, 1.08, 0.13, d * 1.91);
  field.shade.blot(x, z, width * 0.9, depth * 0.88, 0.9);
  if (distant) return;
  for (let j = -1; j <= 1; j++) {
    const u = x + s * (w - 0.47),
      v = z + j * 1.24;
    detail.beam(rope, [u, y + 1.04, v], [u, y + 1.32, v], 0.31, 0.46, 12);
    for (let k = 0; k < 9; k++) {
      const color = x < 0 ? (j === 0 ? 0x837261 : 0xe4cfab) : j === 1 ? 0xae6637 : 0xdda550;
      detail.add(
        new T.IcosahedronGeometry(0.156, 1).scale(1, 0.76, 1),
        color,
        u + 0.276 * Math.cos(k),
        y + 1.35 + (k % 3) * 0.058,
        v + 0.264 * Math.sin(k)
      );
    }
  }
}

export function northRoad(group, field, maps) {
  const stone = new Parts(),
    wood = new Parts(),
    detail = new Parts(),
    random = randomSequence(122);
  const updates = [];
  if (field.id === 'rush') shore(wood, field);
  function dress(o, distant = false) {
    let motion;
    if (o.kind === 'rack' || o.kind === 'net') motion = fishing(group, wood, detail, field, o);
    if (o.kind === 'wall') wall(stone, field, o, random, distant);
    if (o.kind === 'stall') booth(wood, detail, field, o, distant);
    if (o.kind === 'bell') motion = watchBell(group, wood, detail, field, o);
    if (motion) updates.push(motion);
  }
  for (const solid of field.zone.solids) dress(solid);
  for (const solid of field.nearby) dress(solid, true);
  if (wood.geometries.length) {
    const mat = timber(maps.wood);
    mat.side = T.DoubleSide;
    group.add(wood.finish(mat));
  }
  if (stone.geometries.length) group.add(stone.finish(weatheredStone(maps)));
  if (detail.geometries.length)
    group.add(detail.finish(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })));
  return (time, me) => {
    for (const update of updates) update(time, me);
  };
}
