import * as T from '../vendor/three.module.min.js';
import { Parts, randomSequence } from './geometry.js';
import { weatheredStone } from './horizon.js';
import { timber } from './country.js';

// Lay broken courses of fieldstone along the actual blocking walls. The cap
// stones stand on end, with moss on the shady side of the fold.
export function wall(stone, field, o, random, distant = false) {
  const along = o.width > o.depth;
  const length = Math.max(o.width, o.depth);
  const base = field.surface(o.x, o.z);
  // From a neighbouring field the cap stones carry the silhouette.
  if (distant) stone.box(0x827c6d, o.x, base + 0.21, o.z, o.width - 0.12, 1.52, o.depth - 0.12);
  else stone.box(0x5a5248, o.x, base + 0.32, o.z, o.width - 0.24, 1.04, o.depth - 0.24);
  for (let row = distant ? 4 : 0; row <= 4; row++) {
    const cap = row === 4;
    let left = -length / 2;
    while (left < length / 2) {
      const span = cap ? 0.28 + 0.27 * random() : 0.48 + random() * 0.61;
      const right = Math.min(left + span, length / 2);
      const d = (left + right) / 2;
      const x = o.x + (along ? d : 0);
      const z = o.z + (along ? 0 : d);
      const h = cap ? 0.16 + 0.19 * random() : 0.29 + 0.08 * random();
      const tint = new T.Color(cap && random() < 0.41 ? 0x7c8053 : 0xa39b89);
      tint.multiplyScalar(0.65 + random() * 0.55);
      const block = new T.CylinderGeometry(0.78 + 0.18 * random(), 1, h, distant ? 4 : 7 + (row % 2));
      block.scale((right - left) * 0.63, 1, 0.391 + random() * 0.065 - row * 0.018);
      stone.add(block, tint, x, field.surface(x, z) + row * 0.26 + 0.006, z, [
        (random() - 0.5) * 0.14,
        (along ? 0 : Math.PI / 2) + (random() - 0.5) * 0.18,
        (random() - 0.5) * (cap ? 0.54 : 0.24)
      ]);
      if (row === 0) field.shade.blot(x, z, 1.1, 1.1, 0.82);
      left = right;
    }
  }
}

// The gate is gone. Orla has hitched the clapper to the surviving post.
function bell(wood, detail, field, { x, z }) {
  const y = field.surface(x, z);
  wood.box(0x886348, x, y + 1.61, z, 0.29, 3.65, 0.31);
  wood.box(0xb88c57, x, y + 3.17, z - 0.54, 0.25, 0.21, 1.83);
  wood.beam(0x81522f, [x, y + 2.36, z], [x, y + 3.18, z - 0.87], 0.1, 0.09, 4);
  for (const dy of [1.3, 2.29, 3.34]) detail.box(0x463932, x, y + dy, z, 0.32, 0.084, 0.35);
  const u = z - 1.06;
  const profile = [
    [0.012, 0.55],
    [0.122, 0.54],
    [0.184, 0.476],
    [0.189, 0.431],
    [0.201, 0.423],
    [0.201, 0.4],
    [0.193, 0.396],
    [0.216, 0.196],
    [0.294, 0.058],
    [0.32, 0.042],
    [0.32, 0],
    [0.286, 0],
    [0.18, 0.194],
    [0.1, 0.45],
    [0.012, 0.46]
  ];
  detail.add(
    new T.LatheGeometry(
      profile.map(([r, h]) => new T.Vector2(r, h)),
      20
    ),
    0xbf803b,
    x,
    y + 2.37,
    u
  );
  detail.beam(0x513c32, [x, y + 2.88, u], [x, y + 3.12, u], 0.042);
  detail.beam(0x503428, [x, y + 2.83, u], [x, y + 2.27, u + 0.28], 0.03);
  detail.add(new T.IcosahedronGeometry(0.093, 1), 0x995428, x, y + 2.26, u + 0.28);
  detail.beam(0xf0c886, [x, y + 2.27, u + 0.28], [x, y + 1.69, z], 0.022);
  for (let i = 0; i < 4; i++)
    detail.box(0xe3ba78, x, y + 1.59 + i * 0.041, z, 0.33, 0.036, 0.35, [0.02 * i, 0, 0]);
}

function trough(stone, wood, detail, field, { x, z, width, depth }) {
  const y = field.surface(x, z);
  for (const side of [-1, 1]) {
    stone.box(0x978776, x + side * 0.65, y + 0.07, z, 0.32, 0.39, 0.84);
    wood.box(0x8e6039, x, y + 0.48, z + side * 0.396, width, 0.47, 0.142);
    wood.box(0x825534, x + side * 0.985, y + 0.48, z, 0.152, 0.47, depth);
    for (const brace of [-1, 1])
      detail.box(0x433831, x + side * 0.68, y + 0.481, z + brace * 0.462, 0.07, 0.46, 0.034);
  }
  detail.box(0x487069, x, y + 0.57, z, 1.9, 0.06, 0.7);
  field.shade.blot(x, z, width, depth, 0.84);
}

export function sheepfold(group, field, maps) {
  const random = randomSequence(1726);
  const stone = new Parts(),
    wood = new Parts(),
    detail = new Parts();
  for (const o of field.zone.solids) {
    if (o.kind === 'fold') wall(stone, field, o, random);
    if (o.kind === 'bellpost') bell(wood, detail, field, o);
    if (o.kind === 'trough') trough(stone, wood, detail, field, o);
  }
  group.add(stone.finish(weatheredStone(maps)), wood.finish(timber(maps.wood)), detail.finish());
}
