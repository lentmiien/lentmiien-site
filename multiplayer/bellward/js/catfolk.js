import * as T from '../vendor/three.module.min.js';
import { Parts, sheet } from './geometry.js';

const coats = {
  ember: { fur: 0xa5411a, shade: 0x462324, tip: 0xffdfaa, lining: 0xe49478, iris: 0x4ad9ac, flare: 0, plume: 0 },
  dusk: { fur: 0x454365, shade: 0x191a32, tip: 0xc6dcf3, lining: 0xcf8593, iris: 0xffb531, flare: 0.026, plume: 0.023 }
};
const cache = new Map();
const material = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.88 });

// Work in the two shipped bind poses. Fold ear cartilage into the skull under
// the side locks without cutting holes or changing the human template.
function felineFace(original, female) {
  const face = original.clone();
  const pos = face.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i) + (female ? 0.043 : 0);
    const z = pos.getZ(i);
    if (y > 1.636 && y < 1.728 && z < 0.009 && z > -0.06 && Math.abs(x) > 0.062)
      pos.setX(i, Math.sign(x) * (0.062 + (Math.abs(x) - 0.062) * 0.12));
  }
  face.computeVertexNormals();
  return face;
}

// Two tapered cheek stripes in rest coordinates follow the animated face.
function markings(original, female) {
  const skin = original.clone();
  skin.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 cheek;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n cheek=position;');
    shader.fragmentShader = 'varying vec3 cheek;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        float x = abs(cheek.x);
        float h = cheek.y - ${female ? '1.633' : '1.676'} - (x - 0.034) * 0.37;
        float edge = smoothstep(0.029,0.05,x)*(1.-smoothstep(0.055,0.069,x));
        float marks = min(abs(h), abs(h+0.011));
        float paint = (1.-smoothstep(0.002*edge,0.0015+0.0035*edge,marks))*edge;
        diffuseColor.rgb *= mix(vec3(1.), ${female ? 'vec3(0.20,0.19,0.55)' : 'vec3(0.54,0.17,0.09)'},
          paint * smoothstep(0.021,0.044,cheek.z));
      `);
  };
  skin.customProgramCacheKey = () => 'lynx-' + female;
  return skin;
}

// Both rigs use the same centred iris on the eye map. Keep the original
// sclera, eyelid shadows and reflections outside the iris.
function eyes(original, colour) {
  const eye = original.clone();
  eye.onBeforeCompile = (shader) => {
    shader.uniforms.iris = { value: new T.Color(colour) };
    shader.fragmentShader = 'uniform vec3 iris;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        // Align the slit with the head despite the rotated iris UVs.
        vec2 uvEye = mat2(0.806, -0.592, 0.592, 0.806) * (fract(vMapUv) - vec2(0.5));
        float radius = length(uvEye);
        float pupil = smoothstep(0.048, 0.068, length(uvEye * vec2(3.5, 0.72)));
        float rim = 1.0 - smoothstep(0.08, 0.108, radius);
        float gleam = smoothstep(0.46, 0.82, diffuseColor.g);
        vec3 catEye = vec3(0.01) + iris * pupil * rim * (0.7 + 4.0 * uvEye.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, catEye, (1.0 - gleam) * (1.0 - smoothstep(0.1, 0.11, radius)));
      `);
  };
  return eye;
}

function ears({ fur, shade, tip, lining, flare }, female) {
  const parts = new Parts();
  const base = female ? 1.708 : 1.765;
  for (const s of [-1, 1]) {
    // A cupped front with a rolled rim and a convex, striped back.
    for (const front of [true, false]) {
      parts.add(sheet(10, 8, (u, v, i, j) => {
        const width = (1 - v) ** 0.72;
        const arch = Math.sin(Math.PI * u) * width;
        const x = 0.055 + v * (0.056 + flare) + (u - 0.5) * (0.099 + flare) * width - 0.032 * (1 - v) ** 5;
        const y = base + v * (0.132 - flare * 0.5) - u * 0.036 * width;
        const rim = i <= 1 || i >= 9 || j < 2;
        const z = 0.053 - 0.054 * v - 0.032 * u * width - arch * (front ? (rim ? 0.002 : 0.021) : 0.09);
        const colour = j >= 7 ? shade : front && !rim ? lining : !front && j === 5 ? tip : fur;
        return [s * x, y, z, colour];
      }));
    }
    parts.beam(shade, [s * (0.107 + flare), base + 0.119 - flare * 0.5, -0.003],
      [s * (0.127 + flare), base + 0.163 - flare, -0.017], 0.006, 0.0002, 5);
    // Tapered temple locks and pale ear furnishings.
    for (let j = 0; j < 3; j++) {
      const z = 0.008 - j * 0.024;
      const length = 0.137 - j * 0.014;
      parts.beam(j === 1 ? fur : shade, [s * 0.066, base + 0.007, z],
        [s * (0.074 + j * 0.009), base - length, z + 0.018], 0.026, 0.001, 6);
      parts.beam(tip, [s * (0.055 + j * 0.011), base + 0.022, 0.019],
        [s * (0.078 + j * 0.006), base + 0.051 + j * 0.006, 0.024], 0.009, 0.0005, 5);
    }
  }
  const hoop = 0.102 + flare * 0.74;
  parts.add(new T.TorusGeometry(0.015, 0.003, 5, 12), 0xf4b452, hoop, base + 0.026, 0.002, [0, 0.85, 0]);
  parts.add(new T.OctahedronGeometry(0.008).scale(1, 1.6, 1), 0x55cfc9, hoop, base + 0.006, 0.002);
  return parts.finish(material);
}

function tail({ fur, shade, tip, plume }, female) {
  const rows = 24;
  function pose(side, running) {
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(0, 0, 0),
      new T.Vector3(0, -0.055, -0.16),
      new T.Vector3(side * 0.09, running ? -0.16 : -0.3, -0.34),
      new T.Vector3(side * 0.25, running ? -0.18 : -0.49, running ? -0.58 : -0.45),
      new T.Vector3(side * 0.39, running ? -0.1 : -0.46, running ? -0.81 : -0.56),
      new T.Vector3(side * 0.43, running ? 0.01 : -0.31 + plume * 6, running ? -0.94 : -0.59)
    ]);
    // Choose the same seam in all poses so a morph never twists the cross section.
    const across = new T.Vector3();
    const up = new T.Vector3();
    return sheet(9, rows, (u, v, i, j) => {
      const radius = (0.037 + (0.009 + plume) * Math.sin(v * Math.PI)) * Math.min(1, (1 - v) * 9);
      const angle = u * Math.PI * 2;
      const tangent = curve.getTangentAt(v);
      across.set(0, 1, 0).cross(tangent).normalize();
      up.crossVectors(tangent, across);
      const p = curve.getPointAt(v)
        .addScaledVector(across, radius * Math.cos(angle))
        .addScaledVector(up, radius * Math.sin(angle));
      const colour = j >= 21 ? tip : [8, 9, 13, 14, 18, 19].includes(j) ? shade : fur;
      return [p.x, p.y + (female ? 0.939 : 0.959), p.z - 0.105, colour];
    });
  }
  const geometry = pose(1, false);
  const variants = [pose(-1, false), pose(0, true)];
  for (const key of ['position', 'normal'])
    geometry.morphAttributes[key] = variants.map((part) => part.attributes[key]);
  return new T.Mesh(geometry, material);
}

export function catfolk(body, { feline, female }, id) {
  const face = body.getObjectByName('Face');
  const gaze = body.getObjectByName('Eyes');
  const rig = face.skeleton;
  const coat = coats[feline];
  if (!cache.has(feline)) {
    cache.set(feline, {
      skin: markings(face.material, female),
      eyes: eyes(gaze.material, coat.iris),
      face: felineFace(face.geometry, female),
      ears: ears(coat, female),
      tail: tail(coat, female)
    });
  }
  const template = cache.get(feline);
  face.geometry = template.face;
  face.material = template.skin;
  gaze.material = template.eyes;
  function attach(part, name, joint) {
    const mesh = part.clone();
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    const bone = rig.getBoneByName(joint);
    mesh.applyMatrix4(rig.boneInverses[rig.bones.indexOf(bone)]);
    bone.add(mesh);
    return mesh;
  }
  attach(template.ears, 'Lynx ears', 'Head');
  const weights = attach(template.tail, 'Ringtail', 'pelvis').morphTargetInfluences;
  let clock = id * 1.7;
  let run = 0;
  return (dt, speed, engaged) => {
    run = T.MathUtils.damp(run, Math.min(1, speed / 6), 7, dt);
    clock += dt * (1.45 + 3 * run + (engaged ? 1 : 0));
    weights[1] = 0.68 * run;
    weights[0] = (0.5 + 0.44 * Math.sin(clock)) * (1 - weights[1]);
  };
}
