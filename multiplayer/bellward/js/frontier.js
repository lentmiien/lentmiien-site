// The courier sees their own repaired fittings, like Pell's kite in the Downs.
// Geometry belongs to this landscape and is released with its other batches.
import * as T from '../vendor/three.module.min.js';
import { Parts, randomSequence, sheet } from './geometry.js';
import { timber } from './country.js';
import { mills } from './pasture.js';

const tar = 0x483328,
  oak = 0x93603d,
  brass = 0xd99542,
  linen = 0xe3cd96;

function rig(p, { x, z, height, kind }, y) {
  const lift = kind !== 'winch';
  const landing = kind === 'landing';
  const at = (u, h, v) => [x + (lift ? v : u), y + h, z + (lift ? u : v)];
  const span = lift ? 1.48 : 1.12;
  for (const side of [-1, 1]) {
    const a = side * span;
    p.beam(tar, at(a, -0.8, 0), at(a, height, 0), 0.19, 0.154);
    p.beam(brass, at(a, height - 0.6, 0), at(a, height - 0.35, 0), 0.19);
    p.beam(oak, at(a, height - 1.32, 0), at(a * 0.4, height - 0.24, 0), 0.097);
    p.beam(linen, at(a * 0.63, 1.24, 0), at(a * 0.63, height - 0.21, 0), 0.038);
    if (lift) {
      // The two ends of the cable follow the open gap between the mills.
      const direction = landing ? -1 : 1;
      let last = at(a, height - 0.25, 0);
      for (let j = 1; j <= 12; j++) {
        const t = j / 12;
        const sag = 5.4 * t * (1 - t);
        const point = at(a + direction * 42 * t, height - 0.25 - direction * 5 * t - sag, direction * 138 * t);
        p.beam(tar, last, point, 0.046, 0.046, 5);
        last = point;
      }
    }
  }
  p.beam(oak, at(-span - 0.34, height - 0.22, 0), at(span + 0.34, height - 0.22, 0), 0.2);
  p.beam(brass, at(-0.18, height - 0.53, 0), at(0.18, height - 0.53, 0), 0.45, 0.45, 14);
  for (let i = 0; i < 6; i++)
    p.box(i === 4 ? 0x9c4330 : oak, x, y + 0.29 + i * 0.195, z, lift ? 2.06 : 1.7, 0.183, lift ? 2.53 : 1.02);
  for (const side of [-1, 1]) p.beam(tar, at(side * 0.61, 0, 0), at(side * 0.61, 1.4, 0), 0.14);
}

function lamp(p, { x, z }, y) {
  for (const side of [-1, 1]) {
    p.beam(tar, [x + side * 0.34, y - 0.5, z], [x, y + 2.65, z], 0.123, 0.085);
    for (const s of [-1, 1]) {
      const u = x + side * 0.28,
        v = z + s * 0.28;
      p.beam(tar, [u, y + 2.4, v], [u, y + 3.36, v], 0.047);
    }
  }
  p.beam(oak, [x, y - 0.33, z], [x, y + 2.54, z], 0.19, 0.13);
  p.beam(brass, [x, y + 2.32, z], [x, y + 2.54, z], 0.27, 0.53, 8);
  p.beam(0x275562, [x, y + 3.31, z], [x, y + 3.78, z], 0.71, 0.1, 8);
  p.beam(brass, [x, y + 3.7, z], [x, y + 3.95, z], 0.1, 0.02);
}

// Shallow working pans sit level on timber beds. A second drained tray
// catches crystals along its lip, leaving the low rim clear for sight.
function pans(group, field, maps) {
  const salt = new Parts(),
    brine = new Parts(),
    beds = new Parts();
  const random = randomSequence(456);
  for (const { kind, x, z, width, depth } of field.zone.solids) {
    if (kind !== 'pan') continue;
    const top =
      Math.max(
        ...[-1, 1].flatMap((a) => [-1, 1].map((b) => field.surface(x + (a * width) / 2, z + (b * depth) / 2)))
      ) + 0.18;
    beds.box(tar, x, top - 0.79, z, width, 1.5, depth);
    for (const s of [-1, 1]) {
      beds.box(oak, x, top, z + s * (depth / 2 - 0.09), width, 0.29, 0.18);
      beds.box(oak, x + s * (width / 2 - 0.09), top, z, 0.18, 0.29, depth);
    }
    beds.box(oak, x + width * 0.16, top, z, 0.16, 0.29, depth);
    brine.box(0x76bab7, x - 0.16 * width, top, z, width * 0.66 - 0.24, 0.042, depth - 0.3);
    salt.box(0xf7efd9, x + 0.32 * width, top, z, width * 0.32, 0.095, depth - 0.29);
    for (let i = 0; i < 55; i++) {
      const r = 0.08 + random() * 0.25;
      const u = x + (0.2 + random() * 0.22) * width,
        v = z + (random() - 0.5) * (depth - 0.5);
      salt.add(new T.DodecahedronGeometry(r), i % 3 ? 0xfff6e9 : 0xd9dfdd, u, top, v, [0, i, i * 0.3]);
    }
    field.shade.blot(x, z, width, depth, 0.87);
  }
  group.add(
    beds.finish(timber(maps.wood)),
    salt.finish(),
    brine.finish(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.21, metalness: 0.13 }))
  );
}

export function shore(p, field) {
  const random = randomSequence(244);
  // Brown reed heads and narrow blades pick out the edge of the black water.
  for (const { x, z, nx, nz } of field.rim) {
    if (field.surface(x + nx * 3, z + nz * 3) > 0 || random() < 0.29) continue;
    for (let i = 0; i < 13; i++) {
      const u = x + nx * 1.37 + random() * 2 - 1,
        v = z + nz * 1.37 + random() * 2 - 1;
      const h = 0.4 + random() * 1.37;
      p.add(
        sheet(1, 3, (a, b) => [
          u + 0.38 * b * b + (a - 0.5) * (1 - b) * 0.16,
          b * (h + 0.55) - 0.55,
          v + b * 0.24,
          b > 0.65 ? 0xc7ad6e : 0x42534a
        ])
      );
      if (i % 4 === 0) {
        p.beam(0x807b46, [u, -0.55, v], [u + 0.38, h, v + 0.24], 0.026, 0.018, 4);
        p.beam(0x965b35, [u + 0.38, h, v + 0.24], [u + 0.48, h + 0.32, v + 0.3], 0.048, 0.035);
      }
    }
  }
}

export function frontier(group, field, maps) {
  const turn = field.id === 'stair' && mills(group, field, maps);
  const frame = new Parts();
  const lamps = [];
  const glass = field.nearby.filter((o) => o.kind === 'beacon');
  for (const solid of [...field.zone.solids, ...glass]) {
    if (!['winch', 'cradle', 'beacon', 'landing'].includes(solid.kind)) continue;
    const { x, z, kind } = solid;
    const y = field.surface(x, z);
    field.shade.blot(x, z, 2.3, 2.3, 0.83);
    const beacon = kind === 'beacon';
    if (beacon) lamp(frame, solid, y);
    else rig(frame, solid, y);
    const lantern = new T.Mesh(
      new T.CylinderGeometry(0.23, 0.26, 0.77, 8),
      new T.MeshStandardMaterial({ color: 0x334555 })
    );
    lantern.position.set(x + (kind === 'cradle' ? 0.34 : 0), y + (beacon ? 2.92 : 1.76), z);
    // Brass collars and uprights keep the lens attached to the timber.
    const { x: u, y: h, z: v } = lantern.position;
    for (const s of [-1, 1]) {
      frame.beam(brass, [u, h + s * 0.37, v], [u, h + s * 0.43, v], 0.29, 0.29, 10);
      for (const t of [-1, 1]) {
        const a = u + s * 0.18,
          b = v + t * 0.18;
        frame.beam(tar, [a, h - 0.41, b], [a, h + 0.41, b], 0.022);
      }
    }
    group.add(lantern);
    lamps.push({ lantern, id: solid.id, x });
  }
  if (field.id === 'stair') pans(group, field, maps);
  if (field.id === 'mere') shore(frame, field);
  const material = timber(maps.wood);
  material.side = T.DoubleSide;
  group.add(frame.finish(material));
  return (time, me) => {
    if (turn) turn(time);
    for (const { lantern, id, x } of lamps) {
      const on = globalThis.BellwardField.restored(me, id);
      lantern.material.emissive.setHex(on ? 0xffb441 : 0);
      lantern.material.emissiveIntensity = 1.48 + 0.16 * Math.sin(time * 4 + x);
    }
  };
}
