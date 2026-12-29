import * as T from '../vendor/three.module.min.js';
import { Parts, sheet } from './geometry.js';

const brass = 0xb7823e;
const strap = 0x543024;
const wrap = 0x2e2220;
const glint = 0xffdc8a;
const variants = new Map();
const cloth = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.96 });
const metal = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.46,
  metalness: 0.16,
  side: T.DoubleSide
});

function piece(key, construct) {
  if (!variants.has(key)) variants.set(key, construct());
  return variants.get(key).clone();
}

function blade(parts, length, wide, silver) {
  // A ridged rather than flat blade. Two facets pick up the light as the wrist rolls.
  const shape = [
    [0, 0.48],
    [0.09, 1],
    [0.74, 0.89],
    [0.89, 0.64],
    [1, 0.003]
  ];
  for (const face of [-1, 1]) {
    const geo = sheet(4, shape.length - 1, (u, v, i, j) => {
      const k = shape[j][1];
      return [
        (u - 0.5) * wide * k,
        0.115 + shape[j][0] * length,
        [0, 0.005, 0.011, 0.005, 0][i] * k * face,
        [0xfaf3dc, silver, 0x95a3b6, silver, 0xfaf3dc][i]
      ];
    });
    if (face < 0) geo.setIndex([...geo.index.array].reverse()).computeVertexNormals();
    parts.add(geo);
  }
}

function forge(kind, tempered, bound) {
  const p = new Parts();
  const silver = tempered === 'rooksteel' ? 0xffda8a : tempered ? 0xa2e2ed : 0xd2d8df;
  const gold = tempered ? glint : brass;
  if (kind === 'Bow') {
    for (const s of [-1, 1]) {
      const limb = [
        [0, 0, 0],
        [0, 0.2 * s, 0.04],
        [0, 0.45 * s, -0.025],
        [0, 0.67 * s, -0.195],
        [0, 0.72 * s, -0.18]
      ];
      for (let i = 1; i < limb.length; i++)
        p.beam(i === 4 ? gold : strap, limb[i - 1], limb[i], 0.03 - i * 0.004, 0.029 - i * 0.005);
    }
  } else if (kind === 'Spear') {
    p.beam(strap, [0, -0.78, 0], [0, 0.9, 0], 0.021);
    if (bound) {
      p.beam(0x245b63, [0, -0.19, 0], [0, 0.31, 0], 0.025);
      for (let i = 0; i < 6; i++) {
        const y = i * 0.09 - 0.18;
        p.beam(gold, [0, y, 0], [0, y + 0.018, 0], 0.026);
      }
    }
    p.beam(gold, [0, -0.85, 0], [0, -0.75, 0], 0.006, 0.026);
    const head = new Parts();
    blade(head, 0.38, 0.085, silver);
    for (const g of head.geometries) p.add(g, 0, 0, 0.78, 0);
    p.beam(gold, [0, 0.8, 0], [0, 0.94, 0], 0.026, 0.032);
  } else if (kind === 'Chime' || kind === 'Wand') {
    const bell = kind === 'Chime';
    const h = bell ? 0.38 : 0.69;
    p.beam(wrap, [0, -0.24, 0], [0, h, 0], 0.018, 0.026);
    p.beam(gold, [0, h - 0.08, 0], [0, h, 0], 0.028, 0.04);
    if (bell) {
      p.beam(gold, [0, h, 0], [0, h + 0.14, 0], 0.1, 0.034, 12);
      p.add(new T.TorusGeometry(0.1, 0.01, 6, 16), glint, 0, h, 0, [Math.PI / 2, 0, 0]);
      p.add(new T.SphereGeometry(0.037, 8, 5), wrap, 0, h - 0.013, 0);
    } else {
      p.add(new T.TorusGeometry(0.116, 0.014, 6, 18), gold, 0, h + 0.11, 0);
      p.add(
        new T.OctahedronGeometry(0.072).scale(0.64, 1.28, 0.64),
        tempered ? 0x6cffe2 : 0xfa692f,
        0,
        h + 0.11,
        0
      );
    }
  } else {
    const short = kind === 'Dirk';
    blade(p, short ? 0.4 : 0.83, short ? 0.06 : 0.086, silver);
    for (const sign of [-1, 1]) {
      p.beam(gold, [0, 0.108, 0], [sign * (short ? 0.084 : 0.145), 0.13, 0], 0.023, 0.013, 6);
      p.add(new T.OctahedronGeometry(0.023), glint, sign * (short ? 0.084 : 0.145), 0.13, 0);
    }
    p.add(new T.OctahedronGeometry(0.045).scale(1, 1.32, 0.68), gold, 0, 0.124, 0);
    p.add(new T.OctahedronGeometry(0.036), gold, 0, -0.126, 0);
  }
  p.beam(wrap, [0, -0.115, 0], [0, 0.102, 0], 0.017);
  for (let i = -5; i <= 5; i++)
    p.add(new T.TorusGeometry(0.017, 0.0028, 4, 8), Math.abs(i) === 5 ? gold : strap, 0, i * 0.02, 0, [
      Math.PI / 2,
      0,
      0
    ]);
  return p.finish(metal);
}

export function weapon(kind, tempered, bound) {
  const mesh = piece(
    kind + (tempered === 'rooksteel' ? '++' : tempered ? '+' : '') + (bound ? '-grip' : ''),
    () => forge(kind, tempered, bound)
  );
  mesh.name = kind;
  mesh.rotation.x = Math.PI / 2;
  if (kind === 'Bow') mesh.rotateY(Math.PI);
  if (kind === 'Sabre' || kind === 'Dirk') mesh.rotateY(-1.415);
  return mesh;
}

const stringMaterial = new T.MeshLambertMaterial({ color: 0xdbc991 });
const stringPart = new T.CylinderGeometry(0.0025, 0.0025, 1, 4);
const vertical = new T.Vector3(0, 1, 0);

export function arrow() {
  return piece('arrow', () => {
    const p = new Parts();
    p.beam(strap, [0, 0, 0], [0, 0, 0.819], 0.008, 0.006, 5);
    p.beam(0x939ba7, [0, 0, 0.809], [0, 0, 0.903], 0.018, 0.002, 4);
    p.box(0xdfcda6, 0, 0, 0.1, 0.004, 0.044, 0.094);
    p.box(0x7a342b, 0, 0, 0.098, 0.04, 0.004, 0.104);
    return p.finish(metal);
  });
}

export function tonic() {
  return piece('tonic', () => {
    const p = new Parts();
    const shape = [
      [0, -0.067],
      [0.052, -0.067],
      [0.057, -0.022],
      [0.042, 0.043],
      [0.023, 0.058],
      [0.018, 0.124],
      [0, 0.124]
    ];
    p.add(
      new T.LatheGeometry(
        shape.map(([x, y]) => new T.Vector2(x, y)),
        10
      ),
      0x398487
    );
    p.beam(brass, [0, 0.109, 0], [0, 0.133, 0], 0.028, 0.028, 9);
    p.beam(glint, [0, -0.026, 0], [0, -0.011, 0], 0.06, 0.058, 10);
    const flask = p.finish(metal);
    flask.rotation.x = Math.PI / 2;
    flask.visible = false;
    return flask;
  });
}

export function bowstring(bow, hand) {
  const shaft = arrow(),
    lower = new T.Mesh(stringPart, stringMaterial),
    upper = lower.clone();
  const nock = new T.Vector3(),
    dir = new T.Vector3();
  bow.add(shaft, lower, upper);
  return (progress) => {
    const drawing = progress >= 0 && progress < 0.44;
    shaft.visible = drawing;
    if (drawing) {
      bow.worldToLocal(hand.getWorldPosition(nock));
      shaft.position.copy(nock);
      shaft.lookAt(bow.getWorldPosition(dir));
    } else nock.set(0, 0, -0.195);
    for (const line of [lower, upper]) {
      dir.set(0, line === lower ? -0.67 : 0.67, -0.195).sub(nock);
      line.scale.y = dir.length();
      line.position.copy(nock).addScaledVector(dir, 0.5);
      line.quaternion.setFromUnitVectors(vertical, dir.normalize());
    }
  };
}

function cowl(tint, coat) {
  const p = new Parts();
  // A folded travelling hood rests behind the neck. Unequal folds throw the hem off centre.
  const folds = [
    [0.078, 0.084, 1.558, 0.018],
    [0.116, 0.114, 1.596, 0.045],
    [0.158, 0.124, 1.581, 0.075],
    [0.186, 0.149, 1.54, 0.12],
    [0.207, 0.16, 1.512, 0.16],
    [0.196, 0.147, 1.5, 0.145],
    [0.227, 0.161, 1.49, 0.19],
    [0.241, 0.167, 1.47, 0.22],
    [0.246, 0.169, 1.46, 0.226],
    [0.248, 0.168, 1.45, 0.23],
    [0.249, 0.161, 1.443, 0.239]
  ];
  p.add(
    sheet(40, folds.length - 1, (u, v, i, j) => {
      const a = u * Math.PI * 2,
        s = Math.sin(a),
        c = Math.cos(a),
        back = Math.max(0, -c);
      const [w, d, h, fall] = folds[j];
      const crease = (0.007 * Math.sin(5 * a + v * 2.3) + 0.005 * Math.cos(8 * a + v)) * v;
      const x = s * (w + crease);
      const z = -0.048 + c * (d + crease + 0.035 * back * v);
      // Lift the side folds over the raised shoulders of the leather set.
      const lift = coat ? 0.042 * s * s * Math.min(1, v * 2.3) : 0;
      const y = h - fall * back ** 4 + 0.01 * Math.sin(a * 3 + 2 * v) + 0.025 * s * s * v - 0.028 * Math.max(c, 0);
      const colour =
        j === 8 ? brass : j === 9 ? glint : new T.Color(tint).multiplyScalar(j === 5 || j === 10 ? 0.52 : 1);
      return [x, y + lift, z, colour];
    })
  );
  p.add(new T.CylinderGeometry(0.024, 0.024, 0.012, 12), brass, 0, 1.46, 0.13, [Math.PI / 2, 0, 0]);
  return p.finish(cloth);
}

function satchel() {
  const p = new Parts();
  const edge = new T.Shape();
  edge.moveTo(-0.079, 0.069);
  edge.lineTo(0.079, 0.069);
  edge.lineTo(0.065, -0.034);
  edge.quadraticCurveTo(0.06, -0.075, 0, -0.068);
  edge.quadraticCurveTo(-0.067, -0.075, -0.069, -0.038);
  edge.closePath();
  const rotation = [-0.14, -0.48, 0.07];
  const pouch = new T.ExtrudeGeometry(edge, {
    depth: 0.051,
    bevelThickness: 0.014,
    bevelSize: 0.011,
    bevelSegments: 2,
    curveSegments: 4
  });
  p.add(pouch, strap, 0.112, 1.049, -0.166, rotation);
  p.box(0x815038, 0.12, 1.086, -0.178, 0.167, 0.067, 0.019, rotation);
  p.box(wrap, 0.124, 1.053, -0.19, 0.03, 0.082, 0.014, rotation);
  p.add(new T.TorusGeometry(0.017, 0.0036, 4, 10), brass, 0.13, 1.052, -0.199, rotation);
  for (const s of [-1, 1])
    p.add(new T.SphereGeometry(0.005, 6, 5), brass, 0.127 + s * 0.059, 1.066, -0.188 + s * 0.031);
  return p.finish(metal);
}

function sheathed(kind) {
  const p = new Parts();
  const short = kind === 'Dirk';
  const end = [0.227, short ? 0.71 : 0.474, short ? -0.254 : -0.61];
  const at = [0.186, 1.064, 0.015];
  p.beam(0x36251f, at, end, 0.043, 0.026, 6);
  p.beam(brass, end, [end[0], end[1] - 0.033, end[2] - 0.037], 0.031, 0.018, 6);
  p.beam(brass, [0.184, 0.975, 0.112], [0.184, 1.164, -0.074], 0.015, 0.015);
  p.beam(wrap, at, [0.179, 1.211, 0.17], 0.021, 0.022);
  p.add(new T.OctahedronGeometry(0.039), brass, 0.179, 1.211, 0.17);
  return p.finish(metal);
}

// Accessory geometry is authored in the rig's bind pose, then attached to
// the corresponding arm, calf or spine with the same inverse as the skin.
function buckler() {
  const p = new Parts();
  p.beam(wrap, [0, -0.049, 0], [0, 0, 0], 0.245, 0.268, 18);
  p.beam(0x305468, [0, 0, 0], [0, 0.044, 0], 0.263, 0.093, 18);
  for (const [r, h] of [
    [0.255, 0.003],
    [0.195, 0.021],
    [0.092, 0.042]
  ]) {
    p.add(new T.TorusGeometry(r, r > 0.25 ? 0.014 : 0.006, 6, 18), brass, 0, h, 0, [Math.PI / 2, 0, 0]);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    p.add(new T.SphereGeometry(0.011, 6, 4), glint, Math.cos(a) * 0.222, 0.015, Math.sin(a) * 0.222);
  }
  p.add(new T.SphereGeometry(0.085, 12, 7).scale(1, 0.63, 1), 0xc9bda3, 0, 0.043, 0);
  return p.finish(metal);
}

function laces(style, side, female) {
  const p = new Parts();
  const x = side * (female ? 0.111 : 0.091);
  const high = style !== 'Sandals';
  if (style === 'Brogues') {
    for (let i = 0; i < 3; i++)
      p.beam(
        i % 2 ? 0x326458 : 0xf8c660,
        [x + side * 0.09, 0.34, -0.07],
        [x + side * 0.12, 0.44 - i * 0.021, -0.12 - i * 0.026],
        0.018,
        0.004
      );
  }
  if (style === 'Gaiters') {
    p.beam(0xd4c2a4, [x, 0.18, -0.071], [x, 0.35, -0.06], 0.084, 0.104, 11);
    p.beam(0x516073, [x, 0.22, -0.068], [x, 0.25, -0.067], 0.096, 0.097, 11);
  }
  const h = high ? 0.382 : 0.219;
  const r = high ? 0.103 : 0.085;
  const z = high ? -0.059 : -0.074;
  p.beam(high ? strap : 0x825630, [x, h - 0.052, z], [x, h + 0.012, z], r * 0.98, r, 11);
  p.beam(brass, [x, h, z], [x, h + 0.018, z], r, r + 0.003, 11);
  p.box(glint, x + r * side, h - 0.026, z, 0.014, 0.036, 0.063);
  return p.finish(metal);
}

function diadem(female) {
  const p = new Parts();
  const h = female ? 1.69 : 1.735;
  p.add(new T.TorusGeometry(0.105, 0.009, 6, 20).rotateX(Math.PI / 2).scale(1, 1, 1.19), brass, 0, h, -0.005);
  // Five pieces of ivory fanned out from the brow, above the brass circlet.
  for (let i = -2; i <= 2; i++) {
    const z = 0.12 - i * i * 0.006;
    p.beam(
      0xffefc6,
      [i * 0.023, h, z],
      [i * 0.036, h + 0.083 - 0.019 * Math.abs(i), z - 0.016],
      0.015,
      0.002,
      6
    );
  }
  p.add(new T.OctahedronGeometry(0.027), glint, 0, h + 0.009, 0.126);
  p.add(new T.OctahedronGeometry(0.017), 0x18665c, 0, h + 0.009, 0.14);
  return p.finish(metal);
}

function charmPin(style) {
  const p = new Parts();
  if (style === 'Wick') {
    p.add(new T.OctahedronGeometry(0.049).scale(0.77, 1.34, 0.61), 0x48dad1, 0, 1.447, 0.16);
    p.add(new T.TorusGeometry(0.054, 0.008, 5, 12), brass, 0, 1.449, 0.16);
  } else if (style === 'Clasp') {
    p.add(new T.SphereGeometry(0.054, 10, 7).scale(1, 0.87, 0.5), 0x3da48c, 0, 1.447, 0.16);
    for (let i = -2; i <= 2; i++) p.beam(brass, [0, 1.407, 0.17], [i * 0.023, 1.48, 0.18], 0.004, 0.006, 5);
  } else if (style === 'Whorl') {
    p.add(new T.TorusGeometry(0.046, 0.012, 6, 14), brass, 0, 1.448, 0.16);
    p.add(new T.TorusGeometry(0.024, 0.009, 5, 10), 0xeeceb1, 0.009, 1.449, 0.16);
  } else if (style === 'BellPin') {
    p.beam(glint, [0, 1.413, 0.15], [0, 1.482, 0.15], 0.043, 0.019, 8);
    p.add(new T.SphereGeometry(0.016, 6, 5), brass, 0, 1.404, 0.148);
  } else {
    for (const side of [-1, 1]) {
      p.beam(0xe9d2a7, [0, 1.416, 0.144], [side * 0.063, 1.501, 0.13], 0.014, 0.004);
      p.beam(0xe9d2a7, [side * 0.026, 1.451, 0.138], [side * 0.07, 1.46, 0.13], 0.009, 0.003);
    }
  }
  return p.finish(metal);
}

function quiver() {
  const p = new Parts();
  p.beam(strap, [0.014, 1.037, -0.231], [-0.238, 1.489, -0.275], 0.059, 0.083, 9);
  p.beam(brass, [-0.227, 1.461, -0.273], [-0.24, 1.49, -0.275], 0.086, 0.086, 9);
  for (let i = -2; i <= 2; i++) {
    const x = -0.34 + i * 0.037;
    const y = 1.68 + (i % 2) * 0.035;
    const z = -0.28 + i * 0.021;
    p.beam(0xe1bf82, [-0.17, 1.372, z], [x, y, z], 0.006, 0.006, 5);
    p.beam(0xdacfbc, [x + 0.031, y - 0.059, z], [x, y, z], 0.008, 0.019, 4);
  }
  return p.finish(metal);
}

function beltTool(style) {
  const p = new Parts();
  if (style === 'Primer') {
    p.box(0x6e332a, -0.194, 1.056, -0.041, 0.046, 0.186, 0.144);
    p.box(0xd7ae73, -0.194, 1.056, -0.039, 0.033, 0.179, 0.143);
    p.box(brass, -0.194, 1.05, -0.041, 0.057, 0.026, 0.155);
  } else {
    p.add(new T.TorusGeometry(0.047, 0.008, 5, 12), brass, -0.211, 1.024, -0.014, [0, 1.57, 0]);
    p.add(new T.OctahedronGeometry(0.041), style === 'Lens' ? 0x64c7d8 : glint, -0.21, 1.024, -0.014);
  }
  return p.finish(metal);
}

export function outfit(root, { mantle, pack, offhand, charm, feet, female, coat }, stowed) {
  const rig = root.getObjectByName('Tunic').skeleton;
  function mount(item, boneName) {
    const bone = rig.getBoneByName(boneName);
    item.applyMatrix4(rig.boneInverses[rig.bones.indexOf(bone)]);
    bone.add(item);
  }
  if (mantle)
    mount(
      piece(mantle + (coat ? 'coat' : 'cloth'), () => cowl(mantle, coat)),
      'spine_03'
    );
  if (pack) mount(piece('pack', satchel), 'spine_01');
  if (offhand === 'Buckler') {
    const guard = piece('buckler', buckler);
    if (stowed) {
      guard.rotation.x = -Math.PI / 2;
      guard.position.set(0.025, 1.244, -0.28);
    } else guard.position.set(female ? 0.553 : 0.588, female ? 1.539 : 1.582, -0.064);
    mount(guard, stowed ? 'spine_03' : 'lowerarm_l');
  }
  if (offhand === 'Quiver') mount(piece('quiver', quiver), 'spine_03');
  if (['Primer', 'Lens', 'Pick'].includes(offhand))
    mount(
      piece(offhand, () => beltTool(offhand)),
      'pelvis'
    );
  if (charm === 'Diadem')
    mount(
      piece('diadem' + !!female, () => diadem(female)),
      'Head'
    );
  else if (charm)
    mount(
      piece(charm, () => charmPin(charm)),
      'spine_03'
    );
  if (feet) {
    for (const side of [-1, 1]) {
      mount(
        piece(feet + side + !!female, () => laces(feet, side, female)),
        side === 1 ? 'calf_l' : 'calf_r'
      );
    }
  }
  if (stowed === 'Sabre' || stowed === 'Dirk')
    mount(
      piece('sheath' + stowed, () => sheathed(stowed)),
      'pelvis'
    );
}
