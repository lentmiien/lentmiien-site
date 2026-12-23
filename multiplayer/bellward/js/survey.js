import * as T from '../vendor/three.module.min.js';
import { Parts, sheet } from './geometry.js';

const oak = 0x794529,
  copper = 0x9e6233,
  brass = 0xedbc59,
  verdigris = 0x43736b,
  iron = 0x423934;

// A small tuned bell hangs in a wooden frame on each survey post. The
// instrument is visible even to a courier who has never met the tower keeper.
function instrument() {
  const frame = new Parts();
  const upright = (lo, hi, r, tint, upper = r) => frame.beam(tint, [0, lo, 0], [0, hi, 0], r, upper, 8);
  upright(-0.26, 0.11, 0.36, 0x7b7163, 0.32);
  upright(0.11, 0.18, 0.33, 0xada591);
  upright(0.18, 0.35, 0.23, verdigris, 0.162);
  upright(0.33, 0.98, 0.146, oak, 0.123);
  upright(0.86, 1.02, 0.163, copper, 0.2);
  for (const y of [0.35, 0.44, 0.85, 0.98]) upright(y, y + 0.036, 0.169, brass);
  for (const s of [-1, 1]) {
    frame.box(oak, s * 0.228, 1.305, 0, 0.076, 0.58, 0.09);
    frame.beam(copper, [s * 0.09, 0.91, 0], [s * 0.255, 1.23, 0], 0.036);
    frame.box(brass, s * 0.228, 1.51, 0, 0.102, 0.082, 0.105);
    frame.beam(iron, [s * 0.228, 1.17, 0.045], [s * 0.228, 1.17, 0.069], 0.025);
  }
  for (const y of [1.045, 1.58]) frame.box(oak, 0, y, 0, 0.59, 0.089, 0.177);
  frame.box(brass, 0, 1.071, 0, 0.64, 0.027, 0.193);
  frame.box(copper, 0, 1.627, 0, 0.73, 0.057, 0.39);
  upright(1.643, 1.771, 0.354, verdigris, 0.065);
  upright(1.76, 2.16, 0.021, iron);
  upright(2.135, 2.259, 0.05, brass, 0.002);
  frame.add(new T.TorusGeometry(0.109, 0.013, 4, 20), brass, 0, 0.665, 0.147);
  for (let i = 0; i < 4; i++)
    frame.box(brass, 0, 0.665, 0.142, 0.016, i % 2 ? 0.138 : 0.212, 0.022, [0, 0, (Math.PI * i) / 4]);
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    metalness: 0.16,
    roughness: 0.51
  });
  const base = frame.finish(mat);
  const bell = new Parts();
  const profile = [
    [0, 0.018],
    [-0.063, 0.037],
    [-0.084, 0.093],
    [-0.223, 0.112],
    [-0.28, 0.151],
    [-0.306, 0.162]
  ];
  bell.add(
    sheet(16, profile.length - 1, (u, v, i, j) => {
      const [y, r] = profile[j];
      return [
        r * Math.sin(2 * Math.PI * u),
        y,
        r * Math.cos(2 * Math.PI * u),
        j === 2 || j === 5 ? brass : copper
      ];
    })
  );
  bell.beam(iron, [0, -0.23, 0], [0, -0.39, 0], 0.013);
  bell.add(new T.IcosahedronGeometry(0.039, 0), brass, 0, -0.366, 0);
  const moving = bell.finish(mat);
  moving.position.y = 1.546;
  const arrow = new Parts();
  arrow.box(iron, 0, 0, 0, 0.88, 0.027, 0.025);
  arrow.beam(brass, [0.265, 0, 0], [0.502, 0, 0], 0.102, 0.002, 4);
  for (const s of [-1, 1])
    for (let j = 0; j < 4; j++) {
      arrow.add(
        sheet(1, 1, (u, v) => [-0.175 - 0.068 * (u + j) - 0.101 * v, v * s * 0.135, 0, j === 2 ? brass : 0xb74932])
      );
    }
  const vane = arrow.finish(mat);
  vane.position.y = 1.963;
  base.add(moving, vane);
  return { base, moving, vane };
}

export function surveyPosts(group, field) {
  const posts = [];
  for (const post of field.zone.solids.filter((o) => o.kind === 'vane')) {
    const site = field.zone.sites.find((s) => s.id === post.id);
    const { base, moving, vane } = instrument();
    base.position.set(post.x, field.surface(post.x, post.z), post.z);
    base.rotation.y = Math.atan2(site.x - post.x, site.z - post.z);
    field.shade.blot(post.x, post.z, 0.67, 0.67, 0.82);
    group.add(base);
    posts.push({ moving, vane, id: post.id, phase: post.x, started: -Infinity });
  }
  if (!posts.length) return null;
  return (time, me) => {
    for (const post of posts) {
      const heard = !!me.survey?.heard.includes(post.id);
      if (heard && post.heard === false) post.started = time;
      post.heard = heard;
      const age = time - post.started;
      const swing = age > 2.7 ? 0 : Math.sin(age * 9.41) * Math.exp(-age * 1.7) * 0.78;
      post.moving.rotation.z = swing + 0.04 * Math.sin(time * 2.1 + post.phase);
      post.vane.rotation.y = 0.42 * Math.sin(time * 0.55 + post.phase) + 0.17 * Math.sin(time * 1.33);
    }
  };
}
