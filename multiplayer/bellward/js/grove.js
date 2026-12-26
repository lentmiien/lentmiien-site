import * as T from '../vendor/three.module.min.js';
import { Parts, sheet, randomSequence, instances } from './geometry.js';
import { timber } from './country.js';

const tau = Math.PI * 2;
const wood = 0x87644a,
  worn = 0xaa895a,
  dark = 0x543c2f,
  cord = 0xc1a26d;

// A listening bench perched above the road. The hanging bronze tubes and
// the frayed rope on the way to the glade connect the grove to the foundry.
function shelter(root, field, maps) {
  // The bench stands just inside the trees. Use the same roof and chimes
  // as seen from the slope above it on Oakfold Rise.
  const trail = field.lanes.find((road) => road.to === 'wood');
  const post = (trail?.next || field.zone).solids.find((o) => o.kind === 'shelter');
  if (!post) return;
  const x = post.x,
    z = post.z - (trail?.offset || 0);
  const y = field.surface(x, z);
  const frame = new Parts();
  const detail = new Parts();
  for (const side of [-1, 1]) {
    const v = z + side * 1.42;
    frame.beam(wood, [x - 1.68, y - 1.8, v], [x - 1.68, y + 2.74, v], 0.14, 0.116, 6);
    frame.beam(wood, [x + 1.6, y - 1.8, v], [x + 1.6, y + 1.68, v], 0.19, 0.148, 6);
    frame.beam(dark, [x - 2.14, y + 2.78, v], [x + 1.96, y + 1.61, v], 0.094);
    frame.beam(worn, [x - 1.68, y + 1.55, v], [x - 0.55, y + 2.32, v], 0.125, 0.087);
    frame.box(wood, x, y + 0.36, v, 3.62, 0.25, 0.177);
    for (let i = 0; i < 4; i++)
      detail.beam(
        cord,
        [x - 1.68, y + 2.37 + i * 0.057, v],
        [x - 1.68, y + 2.414 + i * 0.057, v],
        0.133,
        0.133,
        7
      );
    frame.box(wood, x + 0.75, y + 0.88, z + side * 0.92, 0.28, 0.65, 0.34);
  }
  for (let j = 0; j < 11; j++) {
    frame.box(worn, x, y + 0.52, z + 0.28 * (j - 5), 3.72, 0.123, 0.266);
    frame.box(
      j % 3 === 0 ? 0x757044 : 0x646039,
      x - 0.03,
      y + 2.365,
      z + 0.335 * (j - 5),
      4.32,
      0.126,
      0.341,
      [0, 0, -0.278]
    );
  }
  for (let j = 0; j < 7; j++) frame.box(wood, x + 1.5, y + 0.59 + 0.162 * j, z, 0.11, 0.159, 2.91);
  frame.box(worn, x + 0.71, y + 1.17, z, 0.612, 0.094, 2.51);
  frame.beam(dark, [x - 1.67, y + 2.63, z - 1.76], [x - 1.67, y + 2.63, z + 1.79], 0.122);
  for (let i = 0; i < 5; i++) {
    const v = z + 0.87 - 0.116 * i;
    const h = y + 1.75 + i * 0.099;
    detail.beam(cord, [x - 1.67, h, v], [x - 1.67, y + 2.65, v], 0.009, 0.009, 4);
    detail.beam(0xe5bd73, [x - 1.67, h, v], [x - 1.67, y + 2.32, v], 0.038, 0.035, 6);
  }
  for (let i = 0; i < 6; i++) {
    const v = z - 0.72 + i * 0.23;
    frame.beam(dark, [x - 1.05, y + 0.715, v], [x + 0.11, y + 0.715, v + 0.08], 0.126, 0.093, 6);
    detail.beam(worn, [x - 1.069, y + 0.715, v], [x - 1.047, y + 0.715, v], 0.084, 0.11, 6);
  }
  if (field.wood) glade(frame, detail, field);
  root.add(frame.finish(timber(maps.wood)), detail.finish(new T.MeshLambertMaterial({ vertexColors: true })));
  field.shade.blot(x, z, 3.61, 3.26, 0.97);
}

function glade(frame, detail, field) {
  const split = field.surface(-6.91, -36.4);
  frame.beam(dark, [-6.91, split - 0.57, -36.4], [-6.91, split + 1.42, -36.4], 0.43, 0.263);
  frame.beam(wood, [-6.91, split + 1.29, -36.4], [-6.36, split + 3.5, -36.11], 0.271, 0.15);
  frame.beam(worn, [-6.36, split + 3.49, -36.11], [-6.47, split + 3.92, -36.13], 0.156, 0.009, 5);
  frame.beam(dark, [-6.74, split + 1.92, -36.2], [-4.68, split + 2.24, -35.06], 0.135, 0.041);
  for (let j = 0; j < 4; j++) {
    const a = -5.29 + j * 0.073;
    detail.beam(
      cord,
      [a, split + 2.19, -35.3],
      [a + 0.12 * j, split + 0.79 + 0.23 * j, -35.38 + j * 0.12],
      0.043,
      0.018,
      5
    );
  }
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? 4.92 : -3.16,
      z0 = s > 0 ? -25.8 : -30.72;
    const anchor = (j) => {
      const u = x0 + s * j * 0.29;
      const v = z0 - 0.053 * j * j;
      return [u, field.surface(u, v) + 0.077, v];
    };
    for (let j = 0; j < 5; j++) {
      const at = anchor(j);
      const [u, h, v] = at;
      detail.beam(0xc7ae89, at, anchor(j + 1), 0.079 - 0.014 * j, 0.065 - 0.014 * j, 6);
      if (j && (s < 0 || j !== 3)) {
        const length = 0.44 + 0.15 * Math.sin(j * 1.7);
        const elbow = [u - s * 0.18, h + length * 0.56, v - 0.066 * j];
        detail.beam(0xd6c7a2, at, elbow, 0.052, 0.032, 6);
        detail.beam(0xe7d8ba, elbow, [u - s * 0.26, h + length, v - 0.141 * j], 0.033, 0.003, 5);
      }
      field.shade.blot(u, v, 0.34, 0.34, 0.55);
    }
  }
}

// Low, pointed fronds sharing geometry across damp patches.
function ferns(root, field) {
  const fan = new Parts();
  const random = randomSequence(851);
  for (let i = 0; i < 10; i++) {
    const a = i * 2.39996;
    const k = i / 10;
    const r = 0.91 - 0.74 * k;
    fan.add(
      sheet(1, 4, (u, v) => {
        const across = (u - 0.5) * (0.29 - k * 0.13) * Math.sin(Math.PI * v);
        const reach = v * r;
        const h = (0.92 + k * 0.56) * v - 0.56 * v ** 2 - 0.126 * Math.abs(across);
        const tint = new T.Color(i % 2 ? 0xa7b253 : 0x6c8539).multiplyScalar(0.39 + 0.71 * v);
        return [Math.sin(a) * reach + Math.cos(a) * across, h, Math.cos(a) * reach - Math.sin(a) * across, tint];
      })
    );
  }
  const spots = [];
  for (const o of field.zone.solids) {
    if (field.id === 'rise' && o.z > 0) continue;
    if (!o.radius || random() > 0.54) continue;
    const angle = random() * tau;
    for (let i = 0; i < 2; i++) {
      const a = angle + i * 1.28;
      const x = o.x + Math.sin(a) * (o.radius + 0.69),
        z = o.z + Math.cos(a) * (o.radius + 0.69);
      const w = 0.54 + random() * 0.66;
      spots.push({ x, z, y: field.surface(x, z) - 0.06, w, h: w * (0.49 + random() * 0.41), angle: a });
      field.shade.blot(x, z, w * 0.83, w * 0.83, 0.48);
    }
  }
  const model = fan.finish(new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }));
  const foliage = instances(root, model.geometry, model.material, spots, false);
  foliage.receiveShadow = true;
  return (low) => {
    foliage.visible = !low;
  };
}

export function grove(root, field, maps) {
  if (field.id !== 'nest') shelter(root, field, maps);
  return ferns(root, field);
}
