import * as T from '../vendor/three.module.min.js';
import { Parts, sheet, randomSequence } from './geometry.js';

const tau = 2 * Math.PI;
const soot = 0x302721;
const bone = 0xe9d9b9;
const stock = new Map();
// Mottling follows each part in local space. Filtering the noise avoids shimmer at field distance.
function pelt() {
  const size = 256;
  const noise = new Uint8Array(size * size);
  const random = randomSequence(16843);
  for (let i = 0; i < noise.length; i++) noise[i] = Math.floor(random() * 256);
  const map = new T.DataTexture(noise, size, size, T.RedFormat);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: T.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: map };
    shader.vertexShader =
      'varying vec3 vCoat;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCoat=position;\n');
    shader.fragmentShader =
      'uniform sampler2D grain; varying vec3 vCoat;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 uvFur = vec2(vCoat.x+vCoat.z, vCoat.y+0.3*vCoat.z+sin(vCoat.z*18.)*0.017);
      float undercoat = texture2D(grain,uvFur*0.077).r;
      float streaks = texture2D(grain,uvFur*vec2(0.48,1.46)).r;
      float tips = texture2D(grain,uvFur*vec2(0.91,3.2)).r;
      diffuseColor.rgb *= 0.39+0.37*undercoat+0.61*streaks+0.24*tips;
    `
      );
  };
  return mat;
}

const fur = pelt();
const eye = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.25 });

function joint(parent, name, x = 0, y = 0, z = 0) {
  const pivot = new T.Group();
  pivot.position.set(x, y, z);
  pivot.name = name;
  parent.add(pivot);
  return pivot;
}

function fasten(parent, parts, material = fur) {
  const mesh = parts.finish(material);
  parent.add(mesh);
  return mesh;
}

// Cross sections face +Z. Each station gives depth, bottom, top and half width.
// Chest, jaw and shoulder profiles have different contours and exchange highlights as the animal turns.
function profile(parts, stations, sides, palette) {
  parts.add(
    sheet(sides, stations.length - 1, (u, v, i, j) => {
      const [z, floor, crown, w] = stations[j];
      const c = Math.cos(tau * u);
      const tint = typeof palette === 'function' ? palette(c, v, j) : palette;
      return [-Math.sin(tau * u) * w, (floor + crown) / 2 + (c * (crown - floor)) / 2, z, tint];
    })
  );
}

function oval(parts, tint, x, y, z, w, h, d, angle = 0, detail = 8) {
  parts.add(
    new T.SphereGeometry(1, detail, Math.max(4, Math.floor(detail * 0.75))).scale(w, h, d),
    tint,
    x,
    y,
    z,
    [angle, 0, 0]
  );
}

function ears(head, height, width, outer, lining, lean) {
  for (const sign of [-1, 1]) {
    const ear = joint(head, 'ear' + sign, sign * width * 1.07, height * 0.42, 0);
    const p = new Parts();
    p.add(
      sheet(10, 9, (u, v) => {
        const a = tau * u;
        const w = (0.31 + Math.sin(Math.PI * v) ** 0.79 * 0.73) * (v === 1 ? 0.054 : 1);
        const tint = v > 0.87 ? soot : Math.cos(a) > 0.53 && v > 0.1 ? lining : outer;
        return [
          Math.sin(a) * width * w + sign * height * v * lean,
          height * v,
          Math.cos(a) * width * w * 0.458 - height * v * v * 0.18,
          tint
        ];
      })
    );
    fasten(ear, p);
  }
}

function eyes(head, x, y, z, r) {
  const p = new Parts();
  for (const s of [-1, 1]) {
    oval(p, soot, x * s, y, z, 0.84 * r, r * 1.11, r * 1.14);
    oval(p, 0x130f0a, (x + r * 0.32) * s, y, z + r * 0.14, r * 0.81, r * 0.95, r * 0.98);
    oval(p, 0xfff6e3, (x + r * 0.97) * s, y + r * 0.31, z + r * 0.5, 0.16 * r, 0.22 * r, 0.18 * r, 0, 6);
  }
  fasten(head, p, eye);
}

function hare(root) {
  const back = 0x66584a,
    side = 0x8f785e;
  const p = new Parts();
  profile(
    p,
    [
      [-0.334, 0.2, 0.21, 0.008],
      [-0.299, 0.122, 0.357, 0.11],
      [-0.221, 0.072, 0.425, 0.17],
      [-0.13, 0.08, 0.434, 0.186],
      [-0.02, 0.116, 0.387, 0.16],
      [0.093, 0.109, 0.392, 0.144],
      [0.167, 0.123, 0.448, 0.127],
      [0.22, 0.167, 0.453, 0.108],
      [0.263, 0.258, 0.394, 0.079],
      [0.252, 0.314, 0.34, 0.001]
    ],
    14,
    (c, v) => (c < -0.28 - 0.42 * (1 - v) ? bone : c > 0.35 ? back : side)
  );
  oval(p, bone, 0, 0.236, -0.345, 0.066, 0.087, 0.067, 0.33);
  oval(p, 0xc0af94, 0, 0.291, 0.204, 0.106, 0.125, 0.078, -0.3);
  fasten(root, p);
  for (const s of [-1, 1]) {
    const rear = joint(root, 'hind' + s, s * 0.115, 0.246, -0.161);
    const foot = new Parts();
    oval(foot, side, 0, -0.054, -0.035, 0.101, 0.165, 0.153, 0.49, 10);
    oval(foot, 0x8a7358, 0, -0.146, -0.065, 0.063, 0.061, 0.114, 0.68);
    oval(foot, 0xb19b72, 0, -0.202, 0.021, 0.059, 0.043, 0.159);
    fasten(rear, foot);
    const front = joint(root, 'front' + s, s * 0.071, 0.24, 0.145);
    const paw = new Parts();
    paw.beam(side, [0, 0, 0], [0, -0.196, 0.035], 0.053, 0.033);
    oval(paw, bone, 0, -0.208, 0.079, 0.041, 0.032, 0.066);
    fasten(front, paw);
  }
  const head = joint(root, 'head', 0, 0.402, 0.169);
  const face = new Parts();
  profile(
    face,
    [
      [-0.104, 0.034, 0.088, 0.017],
      [-0.072, -0.042, 0.148, 0.104],
      [-0.004, -0.085, 0.17, 0.126],
      [0.076, -0.083, 0.136, 0.121],
      [0.111, -0.068, 0.106, 0.105],
      [0.168, -0.063, 0.048, 0.072],
      [0.195, -0.039, 0.023, 0.045],
      [0.202, -0.014, 0.009, 0.013]
    ],
    14,
    (c) => (c < -0.45 ? bone : c > 0.6 ? 0x84694c : 0x937c60)
  );
  oval(face, 0x6a4130, 0, 0.002, 0.202, 0.023, 0.013, 0.012);
  for (const s of [-1, 1]) {
    oval(face, 0xe4d0b4, 0.035 * s, -0.027, 0.163, 0.045, 0.036, 0.041);
    oval(face, 0xb5a17d, s * 0.109, 0.067, 0.071, 0.012, 0.017, 0.043, 0.27);
    for (let i = 0; i < 3; i++)
      face.beam(
        0xcbb897,
        [s * 0.055, -0.02, 0.177],
        [s * (0.181 + i * 0.009), 0.028 - i * 0.035, 0.193 - i * 0.012],
        0.0023,
        0.00035,
        3
      );
  }
  fasten(head, face);
  eyes(head, 0.104, 0.045, 0.079, 0.021);
  ears(head, 0.277, 0.049, back, 0xc28d7b, 0.182);
}

function antler(parts, sign) {
  const branches = [
    [
      [0.097, 0.193, 0],
      [0.15, 0.295, -0.013],
      [0.267, 0.412, -0.036],
      [0.416, 0.5, -0.116],
      [0.527, 0.643, -0.24],
      [0.565, 0.854, -0.271]
    ],
    [
      [0.15, 0.295, -0.013],
      [0.208, 0.464, 0.123],
      [0.224, 0.616, 0.204]
    ],
    [
      [0.267, 0.412, -0.036],
      [0.319, 0.639, 0],
      [0.266, 0.802, 0.025]
    ],
    [
      [0.416, 0.5, -0.116],
      [0.474, 0.714, -0.097],
      [0.446, 0.969, -0.088]
    ],
    [
      [0.527, 0.643, -0.24],
      [0.683, 0.8, -0.35]
    ]
  ];
  for (const [j, path] of branches.entries()) {
    const point = (i) => [path[i][0] * sign, path[i][1], path[i][2]];
    for (let i = 1; i < path.length; i++) {
      const r = (j ? 0.033 : 0.049) * (1 - (0.65 * (i - 1)) / (path.length - 1));
      parts.beam(
        i === path.length - 1 ? 0xffdfa6 : 0xc2996a,
        point(i - 1),
        point(i),
        r,
        i === path.length - 1 ? 0.0018 : r * 0.86,
        6
      );
    }
  }
}

function legs(root, stag, ram = false) {
  for (const side of [-1, 1]) {
    for (const fore of [false, true]) {
      const name = (fore ? 'front' : 'hind') + side;
      const h = stag ? 0.99 : ram ? 0.71 : 0.46;
      const hip = joint(root, name, side * (stag ? 0.205 : 0.211), h, (fore ? 1 : -1) * (stag ? 0.461 : 0.432));
      const upper = new Parts();
      const bend = fore ? -1 : 1;
      const knee = [0, -h * 0.43, h * 0.108 * bend];
      oval(
        upper,
        stag ? 0x81513a : 0x4a3930,
        0,
        0.018,
        0,
        stag ? 0.143 : 0.132,
        h * 0.37,
        stag ? 0.197 : 0.144,
        -bend * 0.24
      );
      upper.beam(stag ? 0x936449 : 0x62432f, [0, 0, 0], knee, stag ? 0.124 : 0.141, stag ? 0.058 : 0.095);
      fasten(hip, upper);
      const shin = joint(hip, 'shin' + name, ...knee);
      const lower = new Parts();
      const ankle = [0, -h * 0.244, -h * 0.125 * bend];
      const hoof = [0, -h * 0.5, -h * 0.09 * bend];
      lower.beam(0x5a3e30, [0, 0, 0], ankle, stag ? 0.061 : 0.097, 0.049);
      lower.beam(stag ? 0xa67a58 : 0x5b4532, ankle, hoof, 0.049, 0.039);
      const base = [0, -h * 0.57, hoof[2] + 0.025];
      oval(lower, 0x342d29, 0, -h * 0.57 + 0.04, base[2], 0.062, 0.054, 0.092, 0.08, 7);
      oval(lower, 0x48332c, ...ankle, 0.052, 0.054, 0.057, 0, 6);
      fasten(shin, lower);
    }
  }
}

// The crown is attached to the head joint, so the hanging bells lift with the warning.
function crown(head) {
  const p = new Parts();
  const bark = 0x713d2a, gilt = 0xf6bd50;
  for (const s of [-1,1]) {
    const base = [s*0.097,0.193,0], fork=[s*0.5,0.51,-0.07], tip=[s*1.08,0.85,-0.27];
    p.beam(bark,base,fork,0.087,0.058);
    p.beam(bark,fork,tip,0.06,0.027);
    p.beam(gilt,tip,[s*1.35,1.08,-0.26],0.032,0.002);
    for (let i=0;i<4;i++) {
      const t=i/3, x=s*(0.5+0.58*t), y=0.51+0.34*t, z=-0.07-0.2*t;
      const peak = [x-s*0.09,y+0.41,z+0.1];
      p.beam(bark,[x,y,z],peak,0.044,0.025);
      p.beam(gilt,peak,[x-s*0.22,y+0.65,z+0.13],0.028,0.003);
      p.beam(bone,[x,y+0.13,z],[x+s*0.065,y+0.41,z-0.19],0.024,0.003);
    }
    const x=s*0.89;
    p.beam(bark,[x,0.75,-0.2],[x,0.39,-0.2],0.014);
    p.beam(gilt,[x,0.24,-0.2],[x,0.4,-0.2],0.097,0.046,9);
    p.beam(gilt,[x,0.21,-0.2],[x,0.24,-0.2],0.122,0.106,9);
    p.add(new T.OctahedronGeometry(0.039),bark,x,0.18,-0.2);
  }
  fasten(head,p,eye);
}

function hart(root, hind = false) {
  const p = new Parts();
  profile(
    p,
    [
      [-0.767, 1.143, 1.174, 0.029],
      [-0.688, 0.923, 1.387, 0.194],
      [-0.481, 0.88, 1.43, 0.32],
      [-0.26, 0.85, 1.399, 0.306],
      [0.014, 0.79, 1.385, 0.31],
      [0.341, 0.772, 1.402, 0.33],
      [0.548, 0.816, 1.474, 0.287],
      [0.705, 0.963, 1.408, 0.218],
      [0.756, 1.151, 1.293, 0.107]
    ],
    12,
    (c, v) => (c < -0.65 ? 0xeac798 : c > 0.58 ? 0x503427 : v < 0.24 ? 0x896042 : 0x774834)
  );
  p.beam(0x5a372b, [0, 1.08, 0.46], [0, 1.745, 0.772], 0.339, 0.172, 11);
  p.add(
    sheet(20, 9, (u, v) => {
      const angle = tau * u,
        fold = 1 + 0.13 * Math.cos(angle * 9 + v);
      const w = 0.196 * (0.26 + 0.7 * Math.sin(Math.PI * v) ** 0.6);
      return [
        Math.sin(angle) * w * fold,
        0.85 + v * 0.78,
        0.69 + v * 0.12 + Math.cos(angle) * w * fold,
        Math.cos(angle) > 0.5 ? 0xd2b389 : 0x8b6345
      ];
    })
  );
  oval(p, bone, 0, 1.157, -0.744, 0.094, 0.177, 0.076, -0.26);
  fasten(root, p);
  legs(root, true);
  const head = joint(root, 'head', 0, 1.688, 0.767);
  const face = new Parts();
  profile(
    face,
    [
      [-0.14, 0.07, 0.106, 0.076],
      [-0.018, -0.148, 0.238, 0.18],
      [0.141, -0.159, 0.168, 0.148],
      [0.289, -0.176, 0.037, 0.105],
      [0.418, -0.196, -0.022, 0.102],
      [0.463, -0.17, -0.068, 0.073]
    ],
    10,
    (c, v) => (c < -0.58 ? 0xe2c191 : v > 0.84 ? 0x37302a : 0x8c5c3c)
  );
  oval(face, soot, 0, -0.08, 0.436, 0.098, 0.059, 0.043);
  for (const s of [-1, 1]) {
    oval(face, 0xb18457, s * 0.142, 0.084, 0.129, 0.023, 0.022, 0.062, 0.26);
    if (!hind) antler(face, s);
  }
  fasten(head, face);
  eyes(head, 0.132, 0.057, 0.149, 0.029);
  ears(head, 0.197, 0.086, 0x734934, 0xe0bf94, 1.02);
}

function boar(root) {
  const p = new Parts();
  profile(
    p,
    [
      [-0.69, 0.454, 0.603, 0.146],
      [-0.53, 0.319, 0.835, 0.32],
      [-0.23, 0.265, 0.864, 0.38],
      [0.12, 0.253, 0.921, 0.415],
      [0.423, 0.286, 1.037, 0.39],
      [0.58, 0.349, 0.946, 0.31],
      [0.75, 0.38, 0.69, 0.169]
    ],
    12,
    (c, v) => (c > 0.5 ? 0x40372f : c < -0.62 ? 0x886144 : v > 0.65 ? 0x4d3b2f : 0x644a3b)
  );
  p.beam(0x564031, [0, 0.566, -0.667], [0, 0.363, -0.781], 0.033, 0.014, 6);
  for (let i = 0; i < 4; i++) {
    const z = i * 0.25 - 0.49,
      h = 0.876 + i * 0.056;
    p.add(
      sheet(10, 3, (u, v) => {
        const a = (u - 0.5) * 2.59;
        return [
          Math.sin(a) * (0.371 + v * 0.047),
          h - 0.372 + Math.cos(a) * (0.311 + 0.083 * v),
          z + v * 0.33 - 0.077 * Math.sin(a) ** 2,
          v > 0.88 ? 0xb67746 : i % 2 ? 0x80432c : 0x895638
        ];
      })
    );
  }
  for (let j = 0; j < 16; j++) {
    const z = 0.57 - j * 0.063;
    const h = 0.87 + z * 0.21;
    p.beam(0x3f322a, [0, h, z], [0, h + 0.165 + Math.sin(j * 1.32) * 0.049, z - 0.121], 0.056, 0.002, 4);
  }
  fasten(root, p);
  legs(root, false);
  const head = joint(root, 'head', 0, 0.637, 0.554);
  const face = new Parts();
  profile(
    face,
    [
      [-0.109, -0.143, 0.173, 0.205],
      [0.071, -0.267, 0.299, 0.311],
      [0.221, -0.26, 0.182, 0.249],
      [0.342, -0.299, 0.077, 0.169],
      [0.516, -0.326, -0.129, 0.133],
      [0.559, -0.274, -0.206, 0.086]
    ],
    12,
    (c, v) => (v > 0.84 ? 0x382a28 : c > 0.26 ? 0x573729 : 0x744737)
  );
  oval(face, 0x644034, 0, -0.196, 0.545, 0.146, 0.114, 0.052);
  for (const s of [-1, 1]) {
    oval(face, soot, s * 0.059, -0.19, 0.584, 0.031, 0.05, 0.023);
    face.beam(bone, [s * 0.133, -0.28, 0.31], [s * 0.263, -0.153, 0.39], 0.062, 0.041);
    face.beam(bone, [s * 0.263, -0.153, 0.39], [s * 0.225, 0.041, 0.402], 0.041, 0.001);
  }
  fasten(head, face);
  eyes(head, 0.218, 0.038, 0.222, 0.033);
  ears(head, 0.261, 0.115, 0x442e25, 0xb87f69, 0.56);
}

function moth(root) {
  const p = new Parts();
  oval(p, 0xa4805d, 0, 0, -0.059, 0.085, 0.083, 0.304);
  oval(p, bone, 0, 0, 0.114, 0.124, 0.118, 0.139);
  const head = joint(root, 'head', 0, 0, 0.214);
  eyes(head, 0.061, 0.024, 0.014, 0.035);
  for (const s of [-1, 1]) {
    p.beam(0x7d6042, [s * 0.039, 0.032, 0.206], [s * 0.173, 0.182, 0.406], 0.017, 0.002, 5);
    const wing = joint(root, 'wing' + s, s * 0.046, 0.033);
    const fabric = new Parts();
    for (const front of [true, false])
      fabric.add(
        sheet(17, 13, (u, v) => {
          const span = front ? 0.71 : 0.48;
          const hem = Math.sin(Math.PI * v) ** 0.59;
          const a = u * span * (0.42 + 0.58 * hem) * (1 - 0.03 * Math.cos(v * 25));
          const z = (front ? 1 : -1) * (v - 0.32) * (0.36 + u * 0.31) - (front ? 0 : 0.128);
          const eye = Math.hypot((u - 0.702) * 1.3, v - 0.51);
          const tint =
            u > 0.95 || v === 1
              ? 0x594031
              : u > 0.89
                ? 0x975033
                : eye < 0.099
                  ? 0x3a4950
                  : eye < 0.17
                    ? 0xd0994f
                    : u < 0.14
                      ? 0xd0b276
                      : Math.sin(v * 41) > 0.65
                        ? 0xc1c2a6
                        : 0xfff4d8;
          return [s * a, 0.048 * Math.sin(Math.PI * u), z, tint];
        })
      );
    fasten(wing, fabric);
  }
  fasten(root, p);
}

// Salt hens tuck their barred flight feathers against the flank. The kites
// spread long, separate primaries and steer with a forked tail.
function bird(root, kite, gilded = false) {
  const back = gilded ? 0x335950 : kite ? 0x64392b : 0xb89274;
  const breast = gilded ? 0xdf8a30 : kite ? 0xce7b41 : 0xf1dfbd;
  const y = kite ? 0 : 0.48;
  const torso = new Parts();
  profile(
    torso,
    [
      [-0.59, y, y + 0.04, 0.02],
      [-0.35, y - 0.12, y + 0.15, 0.17],
      [-0.12, y - 0.23, y + 0.22, 0.25],
      [0.11, y - 0.26, y + 0.22, 0.26],
      [0.29, y - 0.18, y + 0.19, 0.19],
      [0.39, y - 0.08, y + 0.1, 0.05]
    ],
    12,
    (c) => (c > 0.1 ? back : breast)
  );
  for (let i = -3; i <= 3; i++) {
    const length = gilded ? 0.61 - Math.abs(i) * 0.075 : kite ? 0.29 + 0.047 * Math.abs(i) : 0.24;
    oval(
      torso,
      i % 2 ? back : gilded ? 0xe5ac43 : soot,
      i * 0.053,
      y + (kite ? 0.05 : 0.21),
      -0.55,
      0.068,
      0.034,
      length,
      kite ? 0.07 : 0.61
    );
  }
  oval(torso, breast, 0, y + (kite ? 0.05 : 0.22), 0.24, 0.17, kite ? 0.15 : 0.29, 0.17, 0.34);
  const head = joint(root, 'head', 0, y + (kite ? 0.084 : 0.434), kite ? 0.445 : 0.33);
  const face = new Parts();
  oval(face, kite ? 0xd8c8ad : back, 0, 0, 0, 0.153, 0.168, 0.184, 0, 12);
  oval(face, bone, 0, -0.058, 0.079, 0.134, 0.087, 0.12);
  face.beam(0xe39b35, [0, 0, 0.14], [0, -0.026, 0.3], 0.081, 0.028, 6);
  if (kite) face.beam(soot, [0, -0.02, 0.286], [0, -0.093, 0.29], 0.036, 0.004);
  else if (gilded) {
    for (let j = -2; j <= 2; j++) {
      const a = 0.031 * j;
      face.beam(
        j % 2 ? 0xda9c31 : 0xffdc76,
        [a, 0.12, 0],
        [a * 2.25, 0.34 - 0.03 * Math.abs(j), -0.169],
        0.041,
        0.006
      );
    }
  } else for (let i = 0; i < 4; i++) oval(face, 0xad3d25, 0, 0.146, 0.086 - i * 0.068, 0.038, 0.08, 0.052);
  for (const s of [-1, 1]) {
    oval(face, soot, 0.126 * s, 0.034, 0.042, 0.034, 0.05, 0.125, -0.16);
    const wing = joint(root, 'wing' + s, s * 0.17, y + 0.11, 0.11);
    const feathers = new Parts();
    if (kite) {
      feathers.add(
        sheet(14, 6, (u, v) => [
          s * u * 1.24,
          0.11 * Math.sin(u * 4) + 0.043 * Math.sin(v * Math.PI),
          0.17 - u * u * 0.39 - v * (0.64 - u * 0.21),
          v < 0.3 ? back : v < 0.65 ? 0xb9744d : 0xebcfab
        ])
      );
      for (let i = 0; i < 10; i++) {
        const u = i / 9;
        feathers.add(
          sheet(3, 4, (a, b) => [
            s * (0.12 + u * 1.08 + b * u * 0.46 + (a - 0.5) * (0.22 - b * 0.13)),
            0.11 * Math.sin(u * 4) - 0.055 * Math.sin(b * 3) + 0.012 * a,
            -0.15 - 0.31 * u * u - b * (0.53 - 0.31 * u ** 5),
            b > 0.58 ? 0x372f32 : i % 2 ? back : 0x8a5035
          ])
        );
      }
    } else {
      oval(feathers, back, s * 0.075, -0.07, -0.18, 0.087, 0.176, 0.35, 0.16);
      for (let i = 0; i < 5; i++)
        oval(
          feathers,
          i % 2 ? (gilded ? 0xf4ae38 : bone) : soot,
          s * 0.14,
          -0.06,
          -0.13 - i * 0.054,
          0.026,
          0.119,
          0.037,
          0.47
        );
    }
    fasten(wing, feathers);
    const foot = joint(root, 'foot' + s, s * 0.106, y - 0.155, -0.02);
    const toes = new Parts();
    toes.beam(0xbc7636, [0, 0, 0], [0, -0.29, -0.05], 0.037, 0.022);
    for (const dx of [-0.08, 0, 0.08]) toes.beam(0xb37232, [0, -0.29, -0.05], [dx, -0.31, 0.1], 0.023, 0.009);
    if (kite) foot.rotation.x = 1.31;
    fasten(foot, toes);
  }
  eyes(head, 0.144, 0.039, 0.083, 0.029);
  fasten(head, face);
  fasten(root, torso);
}

// Overlapping, tapering sections carry a wave down to the paddle. The
// amber dorsal stripe stays visible against the dark ground at a distance.
function eel(root) {
  const head = joint(root, 'head', 0, 0.32, 0.45);
  const jaw = new Parts();
  profile(
    jaw,
    [
      [-0.31, -0.21, 0.18, 0.18],
      [-0.08, -0.23, 0.26, 0.23],
      [0.12, -0.21, 0.24, 0.21],
      [0.32, -0.16, 0.14, 0.17],
      [0.44, -0.12, 0.03, 0.054]
    ],
    12,
    (c) => (c < -0.36 ? 0xe5bc70 : c > 0.88 ? 0xd48f2b : 0x24565b)
  );
  for (const s of [-1, 1]) {
    jaw.beam(0xe6b762, [s * 0.13, -0.062, 0.34], [s * 0.47, 0.08, 0.27], 0.019, 0.005);
    jaw.add(
      sheet(4, 3, (u, v) => [
        s * (0.15 + u * 0.32),
        v * 0.24 - 0.16 - u * 0.09,
        -0.09 - u * 0.31 - v * 0.14,
        v > 0.72 ? 0xf3c076 : 0x398683
      ])
    );
  }
  eyes(head, 0.184, 0.091, 0.17, 0.049);
  fasten(head, jaw);
  let link = root;
  for (let i = 0; i < 7; i++) {
    link = joint(link, 'tail' + i, 0, i ? -0.023 : 0.266, i ? -0.212 : 0.26);
    const skin = new Parts();
    const r = 0.211 - i * 0.024;
    oval(skin, i % 2 ? 0x265259 : 0x285e60, 0, 0, -0.074, r, r, 0.237);
    oval(skin, 0xe6a84b, 0, r, -0.083, 0.033, 0.076, 0.19);
    if (i === 6) oval(skin, 0x388781, 0, 0.053, -0.216, 0.03, 0.154, 0.19, 0.44);
    fasten(link, skin);
  }
}

// The crab plants alternate pairs of legs and swings each pincer from
// the base. Moving the upper mandible leaves a clear opening before a snap.
function crab(root) {
  const shell = new Parts(),
    patina = 0x286c68,
    red = 0xab4827,
    gold = 0xe59246;
  oval(shell, 0xc99367, 0, 0.316, 0, 0.51, 0.18, 0.38, 0, 12);
  oval(shell, patina, 0, 0.412, -0.02, 0.546, 0.237, 0.401, 0, 16);
  oval(shell, 0x437e67, 0, 0.481, -0.056, 0.414, 0.2, 0.314);
  for (let j = -2; j <= 2; j++) {
    const r = 0.052 * (1 - Math.abs(j) * 0.12);
    oval(shell, gold, j * 0.113, 0.672 - 0.018 * j * j, -0.09, r, 0.038, r * 1.4);
  }
  const head = joint(root, 'head', 0, 0.48, 0.268);
  const face = new Parts();
  for (const s of [-1, 1]) {
    const side = s * 0.13;
    face.beam(0x726041, [side, 0, 0], [side * 1.4, 0.16, 0.04], 0.043, 0.029);
    oval(face, 0x221a16, side * 1.4, 0.169, 0.04, 0.064, 0.071, 0.06);
    oval(face, bone, side * 1.4, 0.186, 0.096, 0.016, 0.015, 0.016);
    face.beam(gold, [0.046 * s, -0.057, 0.084], [0.11 * s, -0.019, 0.238], 0.02, 0.003);
    for (let j = 0; j < 4; j++) {
      const u = 0.31 * s,
        v = 0.174 - j * 0.129,
        a = 0.29;
      const leg = joint(root, 'leg' + s + '/' + j, u, 0.32, v);
      const limbs = new Parts();
      const bend = [s * a, 0.057, v * 1.15],
        ankle = [s * (a + 0.12), -0.063, v * 1.48];
      limbs.beam(0x87452c, [0, 0, 0], bend, 0.064, 0.054);
      limbs.beam(red, bend, ankle, 0.055, 0.039);
      limbs.beam(0xbc7646, ankle, [s * (a + 0.21), -0.32, v * 1.78], 0.048, 0.008);
      oval(limbs, gold, ...bend, 0.06, 0.06, 0.06, 0, 6);
      fasten(leg, limbs);
      shell.beam(0xc58145, [s * 0.414, 0.426, v], [s * 0.588, 0.46, v * 1.35], 0.064, 0.006);
    }
    const arm = joint(root, 'claw' + s, s * 0.316, 0.35, 0.207);
    const p = new Parts();
    p.beam(0x702c20, [0, 0, 0], [0.185 * s, 0.05, 0.17], 0.066, 0.092);
    oval(p, red, 0.183 * s, 0.09, 0.293, 0.159, 0.154, 0.192);
    p.beam(gold, [0.17 * s, 0.036, 0.34], [0.084 * s, 0.026, 0.574], 0.091, 0.037);
    p.beam(soot, [0.084 * s, 0.026, 0.57], [0.055 * s, 0.08, 0.604], 0.041, 0.007);
    fasten(arm, p);
    const digit = joint(arm, 'pinch' + s, 0.151 * s, 0.155, 0.373);
    const tip = new Parts();
    tip.beam(0xd16c39, [0, 0, 0], [-0.05 * s, 0.04, 0.142], 0.081, 0.066);
    tip.beam(soot, [-0.05 * s, 0.04, 0.142], [-0.105 * s, -0.076, 0.213], 0.061, 0.008);
    fasten(digit, tip);
  }
  fasten(head, face);
  fasten(root, shell);
}

// A compact hill sheep with a dark mask and a pair of tapered, ridged
// horns. The old leader carries a red collar and a heavy brass clapper.
function ram(root, old) {
  const body = new Parts(),
    fleece = old ? 0x655a51 : 0xc1ab89,
    wool = old ? 0x88786d : 0xe6d4ae;
  const dark = old ? 0x302521 : 0x524037;
  profile(
    body,
    [
      [-0.772, 0.842, 0.921, 0.096],
      [-0.624, 0.551, 1.214, 0.301],
      [-0.32, 0.482, 1.27, 0.37],
      [0.13, 0.47, 1.26, 0.384],
      [0.42, 0.494, 1.3, 0.354],
      [0.61, 0.66, 1.27, 0.248],
      [0.724, 0.859, 1.146, 0.088]
    ],
    14,
    (c) => (c < -0.44 ? fleece : wool)
  );
  const random = randomSequence(648);
  for (let j = 0; j < 7; j++)
    for (let i = -4; i <= 4; i++) {
      const a = i * 0.42 + (j % 2) * 0.205 + (random() - 0.5) * 0.23;
      const r = 0.131 + random() * 0.076;
      const taper = 0.26 - 0.004 * (j - 3) ** 2;
      const z = -0.57 + 0.181 * j + (random() - 0.5) * 0.112;
      const x = taper * Math.sin(a);
      const y = 0.936 + 0.224 * Math.cos(a) + (random() - 0.5) * 0.048;
      oval(body, random() < 0.74 ? wool : fleece, x, y, z, r * 1.13, r * 0.9, r * 1.24, random() * 0.8, 6);
    }
  oval(body, fleece, 0, 0.884, -0.73, 0.109, 0.17, 0.118, 0.39);
  body.beam(wool, [0, 0.849, 0.45], [0, 1.204, 0.66], 0.29, 0.189);
  if (old) {
    body.beam(0x993e28, [0, 1.02, 0.537], [0, 1.144, 0.627], 0.341, 0.31, 12);
    body.beam(0xe1a345, [0, 0.666, 0.858], [0, 0.94, 0.858], 0.143, 0.056, 9);
    body.beam(0x74532d, [0, 0.661, 0.858], [0, 0.686, 0.858], 0.155, 0.144, 9);
    oval(body, 0xdfaa49, 0, 0.631, 0.858, 0.054, 0.064, 0.054);
  }
  fasten(root, body);
  legs(root, false, true);
  const head = joint(root, 'head', 0, 1.222, 0.704);
  const face = new Parts();
  profile(
    face,
    [
      [-0.176, -0.141, 0.148, 0.145],
      [0, -0.225, 0.236, 0.226],
      [0.14, -0.23, 0.153, 0.181],
      [0.349, -0.248, -0.011, 0.118],
      [0.403, -0.213, -0.074, 0.103]
    ],
    12,
    dark
  );
  oval(face, 0x261f1b, 0, -0.146, 0.382, 0.122, 0.088, 0.065);
  oval(face, wool, 0, 0.028, 0.209, 0.061, 0.157, 0.048, -0.76);
  oval(face, wool, 0, 0.152, 0.093, 0.202, 0.109, 0.141);
  for (const s of [-1, 1]) {
    const curl = (t) => {
      const angle = t * Math.PI * (old ? 2.13 : 1.84);
      const r = (old ? 0.347 : 0.287) * (1 - t * 0.55);
      return [s * (0.166 + t * 0.276), 0.069 + r * Math.sin(angle), -0.052 + r * Math.cos(angle)];
    };
    const steps = old ? 21 : 17;
    for (let j = 0; j < steps; j++) {
      const i = j / steps;
      const size = (old ? 0.125 : 0.099) * (1 - 0.93 * i);
      const band = old && (j === 5 || j === 7 || j === 14);
      face.beam(
        band ? 0xecaf51 : j % 2 ? 0xa77852 : 0xc79860,
        curl(i),
        curl((j + 1) / steps),
        size * 1.06,
        size * 0.92,
        8
      );
    }
    face.beam(dark, [0.063 * s, -0.166, 0.402], [0.047 * s, -0.124, 0.433], 0.014, 0.02);
  }
  eyes(head, 0.189, 0.005, 0.131, 0.039);
  ears(head, 0.19, 0.068, fleece, 0xa86a61, 1.6);
  fasten(head, face);
}

// Local strains reuse the rig and own their vertex colours.
const strains = {
  'Mooncrest hare': [hare, 1.12, 0xffe6b0],
  'Lantern moth': [moth, 1.25, 0xff923d],
  'Rime moth': [moth, 1.16, 0x73bce9],
  'Shroud moth': [moth, 1.33, 0xb080dc],
  Ironback: [boar, 1.12, 0x536782],
  Cinderback: [boar, 1.26, 0xd74720],
  'Briar hind': [(root) => hart(root, true), 1.09, 0x68804b],
  'The White Bough': [hart, 1.38, 0xfff1cc]
};
const animals = {
  'Sedge crab': crab,
  'Tor ram': (root) => ram(root, false),
  'Old Bellwether': (root) => ram(root, true),
  Giltwing: (root) => bird(root, false, true),
  'Salt hen': (root) => bird(root, false),
  'Mill kite': (root) => bird(root, true),
  'Wax eel': eel,
  'Tuft hare': hare,
  Copperback: boar,
  'Hollow Hart': hart,
  'Hush moth': moth
};
export const animalHeight = {
  'Mooncrest hare': 1.04,
  'Lantern moth': 2.31,
  'Rime moth': 2.14,
  'Shroud moth': 2.46,
  Ironback: 1.3,
  Cinderback: 1.46,
  'Briar hind': 2.31,
  'The White Bough': 4.39,
  'Sedge crab': 0.91,
  'Tor ram': 1.71,
  'Old Bellwether': 2.36,
  Giltwing: 1.34,
  'Salt hen': 1.16,
  'Mill kite': 2.28,
  'Wax eel': 0.72,
  'Tuft hare': 0.65,
  Copperback: 1.16,
  'Hollow Hart': 2.66,
  'Hush moth': 1.85
};
export const aimHeight = (name) => {
  const flying = name === 'Mill kite' || name === 'Hush moth' || strains[name]?.[0] === moth;
  return animalHeight[name] * (flying ? 0.71 : 0.45);
};

// Template geometry and materials are shared. Only clones with their own
// joint state enter a live field.
export function animalTemplate(name) {
  if (!stock.has(name)) {
    const template = new T.Group();
    if (strains[name]) {
      const [make, , tint] = strains[name];
      make(template);
      const dye = new T.Color(tint);
      const tone = new T.Color();
      template.traverse((part) => {
        if (!part.isMesh || part.material === eye) return;
        const rgb = part.geometry.attributes.color;
        for (let i = 0; i < rgb.count; i++) {
          tone.fromBufferAttribute(rgb, i);
          const value = tone.r + tone.g + tone.b;
          tone.lerp(dye, Math.min(0.79, value * (name === 'The White Bough' ? 2.8 : 1.4)));
          rgb.setXYZ(i, tone.r, tone.g, tone.b);
        }
      });
    } else animals[name](template);
    if (name === 'Mooncrest hare') {
      const tuft = new Parts();
      for (const s of [-1, 0, 1])
        tuft.beam(0xf6cc77, [0, 0.12, 0.061], [s * 0.08, s ? 0.23 : 0.29, 0.014], 0.046, 0.003, 6);
      fasten(template.getObjectByName('head'), tuft);
    }
    if (name === 'Lantern moth') {
      for (const s of [-1, 1]) {
        const tail = new Parts();
        tail.beam(0x7c3928, [s * 0.33, 0, -0.16], [s * 0.5, 0, -0.65], 0.073, 0.015, 6);
        oval(tail, 0xffcc56, s * 0.5, 0, -0.65, 0.052, 0.034, 0.087);
        fasten(template.getObjectByName('wing' + s), tail);
      }
    }
    if (name === 'The White Bough') crown(template.getObjectByName('head'));
    stock.set(name, template);
  }
  return stock.get(name);
}

export function wildlife(data) {
  const name = data.name;
  const root = new T.Group(),
    body = animalTemplate(name).clone();
  root.add(body);
  const joints = {};
  body.traverse((o) => {
    if (o.name) joints[o.name] = o;
  });
  const rabbit = name === 'Tuft hare' || name === 'Mooncrest hare',
    flying = name === 'Hush moth' || strains[name]?.[0] === moth;
  if (strains[name]) root.scale.setScalar(strains[name][1]);
  if (name === 'Tuft hare') root.scale.setScalar(0.82);
  if (name === 'Old Bellwether') root.scale.setScalar(1.34);
  const random = randomSequence(7723 + data.id * 4353);
  let time = random() * 6,
    step = 0,
    action = '',
    remaining = 0,
    move = 0,
    rear = 0;
  return {
    root,
    play(type) {
      if (action === 'fall' || (type === 'hit' && action === 'attack' && remaining > 0.2)) return;
      action = type;
      remaining = type === 'fall' ? 0.72 : type === 'attack' ? 0.69 : 0.33;
    },
    update(dt, speed, phase) {
      time += dt;
      remaining = Math.max(0, remaining - dt);
      if (!remaining && action !== 'fall') action = '';
      move = T.MathUtils.damp(move, Math.min(1, speed * 1.45), 13, dt);
      step += dt * Math.max(1.9, speed) * (rabbit ? 6.1 : 3.11);
      const lunge = action === 'attack' ? Math.sin((Math.PI * remaining) / 0.69) ** 3 : 0;
      const hurt = action === 'hit' ? Math.sin((Math.PI * remaining) / 0.33) : 0;
      const fall = action === 'fall' ? 1 - remaining / 0.72 : 0;
      const alert = phase === 'notice';
      body.position.z = 0.38 * lunge - hurt * 0.125;
      body.rotation.x = (flying ? -0.54 : 0.24) * lunge - hurt * 0.16;
      body.rotation.z = fall * 1.47;
      body.scale.setScalar(1 - Math.max(0, fall - 0.55) * 2.21);
      joints.head.rotation.y = Math.sin(time * 2.33) * 0.21 * (1 - move) * (alert ? 0 : 1);
      joints.head.rotation.x = alert
        ? -0.27
        : lunge * 0.46 + Math.sin(time * 3) * 0.067 + (rabbit ? 0.17 * Math.sin(time * 5) : 0);
      if (name === 'Wax eel') {
        for (let i = 0; i < 7; i++)
          joints['tail' + i].rotation.y = (0.21 + move * 0.25) * Math.sin(time * (3 + move * 4) - i * 0.91);
        joints.head.position.y = 0.32 + (alert ? 0.14 : 0) + 0.09 * lunge;
        return;
      }
      if (name === 'Sedge crab') {
        body.position.y = move * 0.031 * Math.abs(Math.sin(step * 2));
        for (const s of [-1, 1]) {
          const open = Math.sin(time * 3 + s) * 0.16;
          joints['claw' + s].rotation.y = s * (0.13 + open - 0.37 * lunge);
          joints['claw' + s].rotation.x = (alert ? -0.89 : -0.17) - 0.55 * lunge + open;
          joints['pinch' + s].rotation.x = Math.min(0.14, (alert ? -0.8 : -0.34) + open + 0.61 * lunge);
          for (let j = 0; j < 4; j++) {
            const limb = joints['leg' + s + '/' + j];
            const t = step * 1.6 + Math.PI * j;
            limb.rotation.y = s * 0.33 * Math.cos(t) * move;
            limb.rotation.z = Math.max(0, s * Math.sin(t)) * 0.26 * move * s;
          }
        }
        return;
      }
      if (name === 'Salt hen' || name === 'Giltwing') {
        body.position.y = 0.052 * move * Math.abs(Math.cos(step * 1.83)) + lunge * 0.21;
        joints.head.rotation.x += (1 - move) * Math.max(0, Math.sin(time * 3)) ** 6 * 0.78;
        for (const s of [-1, 1]) {
          joints['foot' + s].rotation.x = s * Math.sin(step * 1.83) * move * 0.76;
          joints['wing' + s].rotation.z = s * (0.08 + lunge * 1.07);
        }
        return;
      }
      if (name === 'Mill kite') {
        body.position.y = 1.67 + 0.14 * Math.sin(time * 2.8) - lunge * 0.62;
        body.rotation.x = 0.32 * lunge - 0.09 * move;
        for (const s of [-1, 1])
          joints['wing' + s].rotation.z = s * (0.16 + Math.sin(time * 6.7) * (alert ? 0.84 : 0.51));
        return;
      }
      if (flying) {
        body.position.y = 1.32 + Math.cos(time * 2.17) * 0.166 - lunge * 0.3 + Math.sin(step) * 0.067;
        for (const s of [-1, 1])
          joints['wing' + s].rotation.z = s * (0.31 + Math.sin(time * (alert ? 27 : 16)) * 0.86);
        return;
      }
      // Rotate about the hind hooves and fold both front legs as the note rises.
      if (name === 'Hollow Hart' || name === 'The White Bough' || name === 'Old Bellwether') {
        rear = T.MathUtils.damp(rear, phase === 'toll' ? 1 : 0, phase === 'toll' ? 4.1 : 13, dt);
        const pitch = 0.54 * rear;
        body.rotation.x -= pitch;
        body.position.z -= 0.418 * (1 - Math.cos(pitch));
        joints.head.rotation.x -= 0.11 * rear;
      }
      const hop = Math.max(0, Math.sin(step)) * move;
      body.position.y =
        0.418 * Math.sin(0.54 * rear) +
        (rabbit ? 0.143 * hop : Math.abs(Math.cos(step)) * move * 0.06) +
        lunge * (rabbit ? 0.29 : 0.074);
      for (const s of [-1, 1]) {
        joints['ear' + s].rotation.x = -0.16 + Math.cos(time * 4 + s * 5) * 0.14 - hop * 0.48 - (alert ? 0.19 : 0);
        const foot = s * Math.sin(step) * move;
        joints['front' + s].rotation.x =
          (rabbit ? Math.cos(step) * move * 0.63 : foot * 0.55) + 0.51 * lunge - 0.89 * rear;
        joints['hind' + s].rotation.x = rabbit ? -hop * 0.93 : -foot * 0.49;
        if (!rabbit) {
          joints['shinfront' + s].rotation.x = Math.min(0, Math.cos(step) * s) * move * 0.74 + 1.43 * rear;
          joints['shinhind' + s].rotation.x = Math.max(0, -Math.cos(step) * s) * move * 0.66;
        }
      }
    }
  };
}
