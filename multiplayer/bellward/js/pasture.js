import * as T from '../vendor/three.module.min.js';
import { Parts, sheet, randomSequence } from './geometry.js';
import { weatheredStone } from './horizon.js';

const red = 0xa3291f,
  yellow = 0xffd684;

// Pell's repaired kite flies from the corner post of the fold. The cord and
// tail follow its movement. Each visitor sees their own quest result.
function kite(group, field) {
  const root = new T.Group();
  group.add(root);
  const cloth = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const frame = new Parts();
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const sail = sheet(4, 4, (u, v, i) => {
        const x = u * (1 - v) * side * 1.23;
        const y = v * end * (end < 0 ? 1.69 : 0.94);
        return [x, y, -Math.abs(x) * 0.21 - 0.166 * Math.sin(u * Math.PI) * (1 - v), i === 2 ? yellow : red];
      });
      if (side * end < 0) sail.setIndex([...sail.index.array].reverse()).computeVertexNormals();
      frame.add(sail);
    }
    frame.beam(0xbd884e, [0, 0, 0.019], [side * 1.23, 0, -0.23], 0.027, 0.014, 4);
  }
  frame.beam(0xd4a063, [0, -1.71, 0.03], [0, 0.96, 0.03], 0.022, 0.017, 4);
  const sail = frame.finish(cloth);
  const tail = sheet(1, 23, (u, v, i, j) => [u - 0.5, -v * 3, 0, j % 6 === 0 ? yellow : red]);
  const ribbon = new T.Mesh(tail, cloth);
  ribbon.frustumCulled = false;
  const string = new T.Mesh(
    new T.CylinderGeometry(0.012, 0.014, 1, 4),
    new T.MeshLambertMaterial({ color: 0xf0e3b4 })
  );
  const base = new T.Vector3(-9.3, field.surface(-9.3, 55) + 1, 55);
  const dir = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  root.add(sail, ribbon, string);
  return (t, repaired) => {
    root.visible = repaired;
    if (!repaired) return;
    const swing = Math.sin(t * 0.87) * 0.18 + Math.sin(t * 1.8) * 0.054;
    sail.position.set(
      -11.97 + 3 * Math.sin(t * 0.52),
      base.y + 7.4 + 0.72 * Math.sin(t * 0.67),
      34 + 0.86 * Math.sin(t * 0.94)
    );
    sail.rotation.set(-0.267 + swing * 0.54, 0.31 + swing * 0.74, swing);
    dir.copy(sail.position).sub(base);
    string.scale.y = dir.length();
    string.quaternion.setFromUnitVectors(up, dir.normalize());
    string.position.lerpVectors(sail.position, base, 0.5);
    const vertices = tail.attributes.position;
    const start = dir.set(0, -1.66, 0).applyQuaternion(sail.quaternion).add(sail.position);
    for (let i = 0; i < vertices.count; i++) {
      const v = Math.floor(i / 2) / 23;
      const width = (i % 2 ? 1 : -1) * (0.087 + 0.041 * Math.cos(t * 3 - v * 8));
      const bend = Math.cos(t * 3 - v * 12) * v * 0.62;
      vertices.setXYZ(
        i,
        start.x + width + bend - v * 2.54,
        start.y - v * 1.93 + v * v * 0.28 * Math.sin(t * 2 - v * 11),
        start.z - v * 2.06
      );
    }
    vertices.needsUpdate = true;
    tail.computeVertexNormals();
  };
}

function swifts(group) {
  const mesh = new Parts();
  mesh.add(new T.OctahedronGeometry(0.19).scale(0.66, 0.51, 2.13), 0x3e3b37);
  for (const side of [-1, 1]) {
    mesh.add(
      sheet(4, 1, (u, v) => [
        side * u,
        Math.sin(u * Math.PI) * 0.126,
        (v - 0.5) * (0.36 - 0.35 * u) + 0.164 - u * u * 0.55,
        v ? 0x4b4846 : 0x958579
      ])
    );
    mesh.add(
      sheet(1, 1, (u, v) => [side * (0.082 * u + v * 0.12), 0.012, -0.188 - v * (0.343 + u * 0.18), 0x373137])
    );
  }
  const seconds = { value: 0 };
  const feathers = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  feathers.onBeforeCompile = (program) => {
    program.uniforms.seconds = seconds;
    program.vertexShader =
      'uniform float seconds;\n' +
      program.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float beat=seconds*7.2+instanceMatrix[3].x;
      float glide=0.5+0.5*sin(beat*0.24);
      transformed.y+=0.44*glide*glide*sin(beat)*abs(position.x);
    `
      );
  };
  const flock = new T.InstancedMesh(mesh.finish(feathers).geometry, feathers, 9);
  flock.frustumCulled = false;
  group.add(flock);
  const random = randomSequence(9983);
  const bird = new T.Object3D();
  const formation = Array.from({ length: flock.count }, () => ({
    radius: 14 + random() * 19,
    phase: random() * 0.71,
    altitude: 22 + 8 * random(),
    scale: 0.56 + random() * 0.43
  }));
  return (t) => {
    seconds.value = t;
    for (const [i, { radius, phase, altitude, scale }] of formation.entries()) {
      const a = t * 0.29 + phase;
      bird.position.set(
        48 + radius * Math.sin(a),
        altitude + Math.sin(a * 3 + phase) * 1.7,
        -74 + radius * Math.cos(a)
      );
      bird.rotation.set(0, Math.PI / 2 + a, -0.27 + Math.sin(a + phase) * 0.14);
      bird.scale.setScalar(scale);
      bird.updateMatrix();
      flock.setMatrixAt(i, bird.matrix);
    }
    flock.instanceMatrix.needsUpdate = true;
  };
}

// The first contour of Salt Stair belongs to the distant scene. The shafts
// and sails turn as rigid assemblies even when seen through a gap in the trees.
export function mills(group, field, maps) {
  const near = field.id === 'stair';
  const plans = near
    ? field.zone.solids.filter((o) => o.kind === 'mill').map(({ x, z }, i) => [x, z, 1, [0.69, 0.73, 0.65][i]])
    : [
        [-134, -6, 1.02, 0.69],
        [-151, 17, 1.04, 0.73],
        [-165, -40, 0.91, 0.65]
      ];
  const loft = new Parts();
  const wheels = [];
  const sailcloth = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const oak = 0x674936,
    plaster = 0xfbe8cd,
    slate = 0x583f38;
  const rotor = new Parts();
  rotor.beam(oak, [0, 0, -2.1], [0, 0, 0.28], 0.31);
  rotor.beam(0xd69346, [0, 0, 0.28], [0, 0, 0.56], 0.42, 0.23, 8);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI * 0.5,
      s = Math.sin(a),
      c = Math.cos(a);
    rotor.beam(oak, [0, 0, 0], [s * 6.38, c * 6.38, 0], 0.134, 0.091, 5);
    for (let j = 0; j < 7; j++) {
      const d = 1.64 + j * 0.666;
      rotor.add(
        sheet(1, 1, (u, v) => {
          const r = d + v * 0.651;
          const width = u * (0.56 + r * 0.076);
          return [s * r + c * width, c * r - s * width, u * 0.18, j === 5 ? 0xae4631 : 0xffe2b4];
        })
      );
    }
  }
  const sails = rotor.finish(sailcloth);
  sails.castShadow = sails.receiveShadow = near;
  for (const [x, z, scale, speed] of plans) {
    const y = field.surface(x, z);
    const yaw = near ? 1.36 : Math.atan2(-62 - x, 7 - z) - 0.21;
    const height = y + 9.8 * scale;
    loft.beam(plaster, [x, y - 3, z], [x, height, z], 3.6 * scale, 2.13 * scale, 12);
    loft.beam(slate, [x, height, z], [x, height + 2.9 * scale, z], 2.74 * scale, 0.21, 12);
    loft.beam(oak, [x, height - 0.27, z], [x, height, z], 2.3 * scale, 2.44 * scale, 12);
    loft.beam(0x82634f, [x, y - 2, z], [x, y + 1.83, z], 3.71 * scale, 3.26 * scale, 12);
    for (let k = 0; k < 7; k++) {
      const a = (k * 2 * Math.PI) / 7;
      const u = x + 2.54 * scale * Math.sin(a),
        v = z + 2.54 * scale * Math.cos(a);
      loft.box(0x3c3131, u, height - 3.1 * scale, v, 0.56 * scale, 1.31 * scale, 0.43, [0, a, 0]);
    }
    const deck = y + 1.91 * scale;
    loft.beam(oak, [x, deck - 0.27, z], [x, deck, z], 3.98 * scale, 4.04 * scale, 12);
    const rail = (a) => [x + Math.sin(a) * 3.91 * scale, deck + 0.77, z + Math.cos(a) * 3.91 * scale];
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6;
      const [rx, , rz] = rail(a);
      loft.beam(oak, [rx, deck, rz], rail(a), 0.069, 0.078, 4);
      loft.beam(oak, rail(a), rail(a + Math.PI / 6), 0.077, 0.067, 4);
      if (k % 2 === 0)
        loft.beam(
          oak,
          [rx, deck - 0.18, rz],
          [x + Math.sin(a) * 3.18 * scale, deck - 1.4, z + Math.cos(a) * 3.18 * scale],
          0.11
        );
    }
    loft.box(oak, x + 3.02 * scale, deck + 1.034, z, 0.53, 2.07, 1.14);
    const shaft = new T.Group();
    const wheel = sails.clone();
    wheel.position.z = 3.54;
    shaft.add(wheel);
    shaft.rotation.y = yaw;
    shaft.position.set(x, height - 0.77 * scale, z);
    shaft.scale.setScalar(scale);
    group.add(shaft);
    field.shade.blot(x, z, scale * 5, scale * 5, 0.83);
    wheels.push({ wheel, speed });
  }
  const tower = loft.finish(weatheredStone(maps));
  tower.castShadow = tower.receiveShadow = near;
  group.add(tower);
  return (t) => {
    for (const { wheel, speed } of wheels) wheel.rotation.z = t * speed + speed * 234;
  };
}

export function pasture(group, field, maps) {
  const fly = kite(group, field);
  const circle = swifts(group);
  const mill = mills(group, field, maps);
  return (time, me) => {
    fly(time, me.thread === 'done');
    circle(time);
    mill(time);
  };
}
