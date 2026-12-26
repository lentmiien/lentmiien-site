import * as T from '../vendor/three.module.min.js';
import { Parts, randomSequence, sheet } from './geometry.js';
import { timber } from './country.js';
import { keep, weatheredStone } from './horizon.js';
import { foundryView } from './larkspire.js';
import { hearth } from './market.js';

const walnut = 0x623f2b,
  oak = 0xb07a4a,
  shadow = 0x342a25,
  gold = 0xe7ad50,
  iron = 0x45434a;
const cream = 0xf2d6a0,
  pine = 0x315858,
  lake = 0x365977,
  berry = 0x913e38;
const both = [-1, 1];

function shell({ wood, plaster, trim }, random) {
  // Staggered floorboards, lower wall panels and load-bearing timbers.
  wood.box(shadow, 0, -0.13, 0, 11.3, 0.16, 12.4);
  for (let i = 0; i < 32; i++) {
    const z = -6 + (i + 0.5) * 0.375;
    for (let x = -5.61; x < 5.5;) {
      const w = Math.min(5.61 - x, x < -5 ? 0.9 + random() * 2.9 : 3.5 + random() * 2.5);
      const stain = new T.Color(0xd9a36b).multiplyScalar(0.68 + random() * 0.45);
      wood.box(stain, x + w / 2, -0.037, z, w - 0.01, 0.074, 0.369);
      x += w;
    }
  }
  for (const side of both) {
    plaster.box(cream, 5.5 * side, 2.63, 0, 0.29, 5.3, 12);
    plaster.box(cream, 3.46 * side, 2.63, -6, 4.22, 5.3, 0.29);
    for (const y of [0.16, 1.1, 4.04, 4.98]) {
      wood.box(walnut, side * 5.35, y, 0, 0.2, 0.21, 11.8);
      wood.box(walnut, 0, y, side * 5.84, 10.82, 0.21, 0.2);
      wood.box(oak, 0, y + 0.13, side * 5.83, 10.7, 0.04, 0.16);
    }
    for (let i = -2; i <= 2; i++) {
      const z = 2.84 * i;
      wood.box(walnut, side * 5.26, 2.58, z, 0.27, 5.16, 0.28);
      wood.box(walnut, side * i * 2.57, 2.58, side * 5.76, 0.28, 5.16, 0.23);
      wood.beam(walnut, [side * 5.22, 3.51, z], [side * 3.85, 4.97, z], 0.155, 0.145, 4);
      if (side > 0) wood.box(walnut, 0, 4.99, z, 10.8, 0.31, 0.29);
    }
    for (let i = -10; i <= 10; i++) {
      wood.box(i % 2 ? oak : 0x98633e, i * 0.5, 0.56, side * 5.81, 0.49, 1.09, 0.1);
      wood.box(oak, side * 5.32, 0.56, i * 0.54, 0.1, 1.09, 0.53);
    }
  }
  plaster.box(cream, 0, 2.63, 6, 11, 5.3, 0.29);
  plaster.box(cream, 0, 0.64, -6, 2.76, 1.28, 0.29);
  plaster.box(cream, 0, 4.68, -6, 2.76, 1.46, 0.29);
  wood.box(oak, 0, 5.28, 0, 11.2, 0.19, 12.3);

  // The transom and muntins cast the light pattern across the rug.
  wood.box(oak, 0, 1.36, -5.66, 3.3, 0.165, 0.7);
  for (let col = -2; col <= 2; col++) {
    wood.box(walnut, col * 0.68, 2.68, -5.77, col % 2 ? 0.064 : 0.118, 2.62, 0.19);
  }
  for (const y of [1.8, 2.61, 3.45, 3.97]) wood.box(walnut, 0, y, -5.73, 2.83, 0.073, 0.13);

  for (const side of both) {
    for (const n of [1, 2, 3]) {
      const x = side * (1.45 + n * 0.2);
      wood.box(pine, x, 2.67, -5.6, 0.213, 2.65, 0.114);
    }
    for (const y of [1.62, 3.7]) wood.box(walnut, side * 1.84, y, -5.5, 0.79, 0.14, 0.102);
    wood.beam(oak, [1.47 * side, 1.64, -5.52], [2.2 * side, 3.68, -5.52], 0.086, 0.086, 4);
  }
  // The same blue as the inn's street door.
  wood.box(shadow, 0, 1.42, 5.61, 2.33, 2.91, 0.22);
  for (let i = -3; i <= 3; i++) wood.box(0x30688a, i * 0.28, 1.3, 5.46, 0.272, 2.62, 0.15);
  for (const h of [0.53, 2.08]) {
    trim.box(iron, 0.41, h, 5.35, 1.08, 0.085, 0.052);
    for (const x of [0, 0.8]) trim.add(new T.SphereGeometry(0.024, 6, 4), gold, x, h, 5.32);
  }
  trim.add(new T.TorusGeometry(0.12, 0.026, 6, 16), gold, -0.61, 1.24, 5.33);
}

function rug({ fabric }) {
  for (const [i, tint] of [shadow, berry, 0xdaa058, lake, cream, berry].entries()) {
    const edge = [0, 0.08, 0.22, 0.28, 0.68, 0.73][i];
    fabric.box(tint, 0, 0.004 + i * 0.0022, -0.5, 4.48 - edge, 0.006, 6.92 - edge);
  }
  for (const side of both) {
    for (let i = -10; i <= 10; i++) {
      fabric.box(gold, 2 * side, 0.015, i * 0.295 - 0.5, 0.09, 0.002, 0.09, [0, Math.PI / 4, 0]);
      fabric.box(cream, i * 0.21, 0.003, side * 3.49 - 0.5, 0.07, 0.004, 0.123);
    }
  }
  for (const [i, tint] of [gold, berry, gold, pine, gold, berry].entries()) {
    const w = [2.26, 2.17, 1.89, 1.75, 0.96, 0.78][i];
    fabric.box(tint, 0, 0.018 + i * 0.0019, -0.5, w, 0.002, w, [0, Math.PI / 4, 0]);
  }
}

function coffer({ wood, trim }, { x, z }) {
  wood.box(shadow, x, 0.57, z, 2.02, 0.99, 0.94);
  for (const s of both) {
    wood.box(walnut, x, 0.16, z, 2.13, 0.15, 1.04);
    wood.box(walnut, x, 0.9, z, 2.1, 0.09, 1.02);
    for (let i = -3; i <= 3; i++) {
      wood.box(i % 2 ? oak : 0xb97e46, x + i * 0.286, 0.56, z + s * 0.47, 0.281, 0.69, 0.053);
    }
    wood.box(oak, x + s, 0.56, z, 0.06, 0.69, 0.94);
    for (const f of both) {
      trim.box(iron, x + s * 0.72, 0.56, z + f * 0.51, 0.115, 0.88, 0.055);
      for (const y of [0.25, 0.57, 0.87]) {
        trim.add(new T.SphereGeometry(0.032, 6, 4), gold, x + s * 0.72, y, z + f * 0.54);
      }
      wood.box(walnut, x + s * 0.93, 0.12, z + f * 0.38, 0.16, 0.24, 0.19);
    }
  }
  wood.box(0x9c5132, x, 1.02, z, 2.13, 0.16, 1.05);
  for (const s of both) trim.box(iron, x + s * 0.72, 1.028, z, 0.115, 0.19, 1.09);
  trim.box(gold, x, 0.83, z + 0.555, 0.3, 0.31, 0.075, [0, 0, Math.PI / 4]);
  trim.beam(iron, [x, 0.77, z + 0.599], [x, 0.89, z + 0.599], 0.053, 0.026, 8);
  trim.box(iron, x, 0.16, z + 0.53, 2.09, 0.07, 0.046);
}

function bed({ wood, fabric, trim }, { x, z }) {
  wood.box(walnut, x, 0.49, z, 2.18, 0.36, 3.18);
  wood.box(0x995333, x, 0.99, z - 1.52, 2.22, 1.55, 0.16);
  for (const side of both) {
    for (const f of both) {
      const h = f < 0 ? 1.84 : 0.95;
      wood.box(oak, x + side * 0.99, h / 2, z + f * 1.5, 0.156, h, 0.156);
      trim.add(new T.SphereGeometry(0.108, 8, 5), gold, x + side * 0.99, h + 0.048, z + f * 1.5);
    }
    fabric.add(
      new T.SphereGeometry(0.5, 12, 8).scale(0.99, 0.31, 0.7),
      cream,
      x + 0.46 * side,
      1.041,
      z - 1.01,
      [0.27, 0, 0]
    );
  }
  fabric.box(0xe7d2af, x, 0.81, z, 2.01, 0.33, 2.92);
  fabric.add(
    sheet(36, 10, (u, v, i, j) => {
      const edge = Math.min(1, 7 * Math.min(u, 1 - u));
      const a = Math.max(-1, Math.min(1, (u - 0.5) * 2.7));
      return [
        x - a * (1.063 + 0.018 * Math.sin(v * 32)),
        0.44 + 0.574 * Math.sqrt(edge) + 0.022 * Math.sin(i * 0.72 + j),
        z - 0.73 + 2.15 * v,
        j === 2 || j === 8 ? 0xe2bd7c : i % 4 === 0 ? 0x4c7990 : lake
      ];
    })
  );
}

function library({ wood, fabric, trim }, { x, z }, random) {
  const covers = [berry, lake, pine, 0x7c5638, 0x732f32, 0x494259];
  for (const side of both) wood.box(walnut, x, 1.53, z + side * 1.73, 0.85, 3.06, 0.13);
  for (let i = 0; i < 6; i++) {
    const y = 0.15 + i * 0.586;
    wood.box(oak, x, y, z, 0.89, 0.089, 3.55);
    if (i === 5) break;
    for (let n = -1.51; n < 1.55;) {
      const w = 0.077 + random() * 0.132,
        h = 0.28 + random() * 0.24;
      fabric.box(covers[Math.floor(random() * covers.length)], x, y + 0.04 + h / 2, z + n, 0.51, h, w);
      if (random() > 0.25) trim.box(gold, x + 0.258, y + h * 0.75, z + n, 0.012, 0.033, w);
      n += w + 0.02 + (random() > 0.83 ? 0.22 : 0);
    }
  }
}

function candle({ trim, fabric, glass }, x, y, z, h) {
  trim.beam(gold, [x, y, z], [x, y + 0.058, z], 0.16, 0.11, 12);
  fabric.beam(cream, [x, y, z], [x, y + h, z], 0.071, 0.07, 10);
  glass.beam(0xffdf84, [x, y + h, z], [x + 0.023, y + h + 0.167, z], 0.047, 0.003);
}

function writingDesk(parts, { x, z }) {
  const { wood, trim, fabric } = parts;
  wood.box(oak, x, 0.95, z, 1.37, 0.13, 3.11);
  for (const side of both)
    for (const f of both) {
      wood.box(walnut, x + side * 0.56, 0.5, z + f * 1.39, 0.14, 1, 0.14);
    }
  wood.box(walnut, x, 0.78, z, 1.27, 0.24, 3.02);
  for (const i of [-1, 0, 1]) {
    wood.box(oak, x - 0.62, 0.78, z + i, 0.066, 0.188, 0.92);
    trim.add(new T.SphereGeometry(0.048, 6, 4), gold, x - 0.69, 0.78, z + i);
    fabric.box(cream, x - 0.24, 1.025 + i * 0.009, z + i * 0.21, 0.64, 0.008, 0.44, [0, i * 0.26, 0]);
    fabric.beam(0xe5bb88, [x - 0.28, 1.08, z - 1.08 + i * 0.13], [x + 0.39, 1.08, z - 1.11 + i * 0.13], 0.062);
  }
  candle(parts, x - 0.23, 1.017, z + 1.07, 0.48);
  candle(parts, x + 0.15, 1.017, z + 1.16, 0.3);
  trim.beam(0x292438, [x, 1.01, z + 0.62], [x, 1.18, z + 0.62], 0.137, 0.073, 10);
  fabric.beam(cream, [x, 1.14, z + 0.62], [x - 0.31, 1.64, z + 0.57], 0.016, 0.036, 6);
}

function fireplace(parts, { x, z }) {
  const { wood, plaster, trim } = parts;
  plaster.box(0x7a6c62, x, 0.14, z, 1.36, 0.27, 2.48);
  plaster.box(0x2f2120, x + 0.46, 0.93, z, 0.4, 1.69, 2.21);
  for (const side of both) {
    for (let i = 0; i < 5; i++) {
      plaster.box(i % 2 ? 0xad8468 : 0x997a64, x, 0.44 + i * 0.31, z + side * 0.94, 1.24, 0.303, 0.46);
    }
    wood.beam(walnut, [x - 0.52, 0.42, z + side * 0.68], [x - 0.15, 0.33, z - side * 0.68], 0.128, 0.105);
    for (let i = 0; i < 4; i++) {
      trim.box(iron, x - 0.64, 0.46, z + side * (0.1 + i * 0.17), 0.052, 0.41, 0.032);
    }
    candle(parts, x - 0.41, 2.19, z + side * 0.94, 0.38);
  }
  trim.box(iron, x - 0.643, 0.47, z, 0.051, 0.057, 1.48);
  plaster.box(0xcba98a, x, 1.8, z, 1.3, 0.48, 2.34);
  wood.box(walnut, x - 0.076, 2.09, z, 1.48, 0.21, 2.69);
  plaster.box(0xccaa87, x + 0.06, 3.5, z, 1.18, 2.96, 1.9);
  trim.add(new T.TorusGeometry(0.48, 0.046, 6, 22), gold, x - 0.48, 3.14, z, [0, Math.PI / 2, 0]);
  trim.beam(gold, [x - 0.52, 2.99, z], [x - 0.52, 3.35, z], 0.263, 0.093, 9);
}

export function makeRoom(root, field, maps) {
  const random = randomSequence(157);
  const parts = {
    wood: new Parts(),
    fabric: new Parts(),
    glass: new Parts(),
    plaster: new Parts(),
    trim: new Parts()
  };
  const foundry = new T.Group();
  foundryView(foundry, maps);
  const castle = new Parts();
  keep(castle, 0, -68);
  const spires = castle.finish(weatheredStone(maps));
  spires.position.y = -21;
  spires.castShadow = false;
  root.add(foundry, spires);
  shell(parts, random);
  rug(parts);
  for (const item of field.zone.solids) {
    if (item.kind === 'chest') coffer(parts, item);
    if (item.kind === 'desk') writingDesk(parts, item);
    if (item.kind === 'bed') bed(parts, item);
    if (item.kind === 'shelves') library(parts, item, random);
    if (item.kind === 'hearth') fireplace(parts, item);
  }
  candle(parts, 1.31, 1.455, -5.55, 0.32);
  candle(parts, -1.31, 1.455, -5.55, 0.48);
  const flames = parts.glass.finish(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  flames.castShadow = false;
  root.add(
    flames,
    parts.wood.finish(timber(maps.wood)),
    parts.trim.finish(new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.23, roughness: 0.46 })),
    parts.fabric.finish(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  );
  const walls = parts.plaster.finish(new T.MeshLambertMaterial({ vertexColors: true, map: maps.rock }));
  walls.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      'diffuseColor.rgb *= 0.44 + 1.54 * texture2D(map, vMapUv * vec2(2.2,1.7)).r;'
    );
  };
  root.add(walls);
  const windowLight = new T.PointLight(0xffedcf, 13.4, 9, 1.7);
  windowLight.position.set(-0.33, 2.67, -4.8);
  const fire = new T.PointLight(0xff973d, 10.8, 8, 1.7);
  fire.position.set(3.78, 0.94, 2.74);
  root.add(windowLight, fire);
  const burn = hearth(root, field, maps);
  return (time, me) => {
    spires.visible = me.home === 'rookfast';
    foundry.visible = !spires.visible;
    burn(time);
    fire.intensity = 10.8 + 0.91 * Math.sin(time * 6.7) + 0.53 * Math.cos(time * 4.2);
  };
}
