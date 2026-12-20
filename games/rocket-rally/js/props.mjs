import * as THREE from '../vendor/three.module.min.js';
import { POWERS } from './powers.mjs';

const gold = 0xffbf16;
const cream = 0xfff7dc;

// Bake each toy from coloured parts once, so all copies share one draw call.
function model(draw) {
  const positions = [], normals = [], colours = [], indices = [];
  function add(shape, colour, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    shape.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    const { position, normal } = shape.attributes;
    const start = positions.length / 3;
    const tint = new THREE.Color(colour);
    positions.push(...position.array);
    normals.push(...normal.array);
    for (let i = 0; i < position.count; i++) colours.push(tint.r, tint.g, tint.b);
    const count = shape.index?.count ?? position.count;
    for (let i = 0; i < count; i++) indices.push(start + (shape.index ? shape.index.getX(i) : i));
  }
  function box(colour, w, h, d, ...pose) {
    add(new THREE.BoxGeometry(w, h, d), colour, ...pose);
  }
  draw(add, box);
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  mesh.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  mesh.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  mesh.setIndex(indices);
  return mesh;
}

function star(radius) {
  const path = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5;
    const r = i % 2 ? radius * 0.52 : radius;
    const x = Math.sin(angle) * r;
    const y = Math.cos(angle) * r;
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  return new THREE.ShapeGeometry(path);
}

function crate(add, box) {
  box(0x943c21, 2.9, 2.98, 2.9, 0, 1.5, 0);
  for (const x of [-1.37, 1.37]) {
    for (const z of [-1.37, 1.37]) box(0xffb635, 0.34, 3, 0.34, x, 1.5, z);
  }
  for (let i = 0; i < 4; i++) {
    const yaw = i * Math.PI / 2;
    const dx = Math.sin(yaw), dz = Math.cos(yaw);
    for (const y of [0.2, 2.8]) {
      box(0xffb635, 3.1, 0.4, 0.22, dx * 1.45, y, dz * 1.45, 0, yaw);
      for (const side of [-1.32, 1.32]) {
        add(new THREE.CircleGeometry(0.09, 6), 0xbb5231,
          dx * 1.58 + side * dz, y, dz * 1.58 - side * dx, 0, yaw);
      }
    }
    for (let j = 0; j < 3; j++) {
      box(j === 1 ? 0xff8024 : 0xf66e1e, 2.4, 0.69, 0.1, dx * 1.44, 0.77 + j * 0.73, dz * 1.44, 0, yaw);
    }
    add(star(1.06), 0xb54220, dx * 1.52, 1.46, dz * 1.52, 0, yaw);
    add(star(0.9), 0xffed5c, dx * 1.56, 1.54, dz * 1.56, 0, yaw);
  }
  box(0xff8024, 2.64, 0.03, 2.64, 0, 2.99, 0);
  add(star(1.16), gold, 0, 3.04, 0, -Math.PI / 2);
}

function pins(add) {
  const profile = [
    [cream, [[0.4, 0], [0.55, 0.18], [0.63, 0.65], [0.57, 1.12], [0.3, 1.85], [0.26, 2.1]]],
    [0xff2241, [[0.26, 2.1], [0.26, 2.27]]],
    [cream, [[0.26, 2.27], [0.28, 2.38]]],
    [0xff2241, [[0.28, 2.38], [0.34, 2.55]]],
    [cream, [[0.34, 2.55], [0.42, 2.8], [0.4, 3.04], [0.28, 3.22], [0, 3.3]]],
  ];
  for (const [x, z] of [[0, -0.8], [-0.73, 0.48], [0.73, 0.48]]) {
    for (const [colour, points] of profile) {
      add(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 10), colour, x, 0, z);
    }
  }
}

function ball(add) {
  const panels = [0xff374b, cream, 0x148cff, cream, 0xffc815, cream, 0xff579d, cream];
  panels.forEach((colour, i) => {
    add(new THREE.SphereGeometry(1.67, 3, 12, i * Math.PI / 4, Math.PI / 4), colour, 0, 1.67, 0, 0.5, 0, 0.4);
  });
  add(new THREE.CylinderGeometry(0.35, 0.35, 3.3, 16), cream, 0, 1.67, 0, 0.5, 0, 0.4);
}

function gift(add, box, colour) {
  const ribbon = colour === POWERS.gold.gift ? 0xff3156 : gold;
  const highlight = colour === POWERS.gold.gift ? 0xff849b : 0xffe261;
  box(colour, 2.9, 2.6, 2.9, 0, 1.3, 0);
  box(0x72204e, 2.94, 0.13, 2.94, 0, 2.1, 0);
  box(colour, 3.1, 0.6, 3.1, 0, 2.45, 0);
  for (const yaw of [0, Math.PI / 2]) {
    box(ribbon, 0.52, 2.2, 2.97, 0, 1.11, 0, 0, yaw);
    box(ribbon, 0.52, 0.66, 3.13, 0, 2.46, 0, 0, yaw);
    box(highlight, 0.1, 0.64, 3.16, 0.1 * Math.cos(yaw), 2.46, -0.1 * Math.sin(yaw), 0, yaw);
    box(highlight, 0.1, 2.12, 3, 0.1 * Math.cos(yaw), 1.07, -0.1 * Math.sin(yaw), 0, yaw);
    for (const side of [-1, 1]) {
      const loop = new THREE.TorusGeometry(0.43, 0.12, 5, 12).scale(1.35, 0.64, 1.35);
      loop.rotateZ(0.48 * side).translate(side * 0.57, 3.14, 0).rotateY(yaw);
      add(loop, highlight);
    }
  }
  add(new THREE.SphereGeometry(0.38, 8, 6), ribbon, 0, 3.02);
}

// Keep the power symbols flat and facing the driver so they're readable from any side.
function badge(add, box, power) {
  const disc = (radius, colour, z, x = 0, y = 0) =>
    add(new THREE.CircleGeometry(radius, 24), colour, x, y, z);
  disc(1.28, 0x36245b, 0);
  disc(1.21, 0xffe35f, 0.01);
  disc(1.02, 0x352069, 0.02);
  const colour = POWERS[power].gift;
  if (power === 'rocket') {
    add(new THREE.ConeGeometry(0.25, 0.35, 8), colour, 0, 0.66, 0.05);
    add(new THREE.CylinderGeometry(0.25, 0.32, 0.86, 8), cream, 0, 0.07, 0.04);
    add(new THREE.ConeGeometry(0.2, 0.5, 8), gold, 0, -0.56, 0.05, Math.PI);
    for (const s of [-1, 1]) box(colour, 0.2, 0.58, 0.1, s * 0.34, -0.24, 0.06, 0, 0, s * 0.42);
    disc(0.15, 0x187fc9, 0.35, 0, 0.15);
  } else if (power === 'magnet') {
    add(new THREE.RingGeometry(0.32, 0.69, 20, 1, Math.PI, Math.PI), 0xff4c78, 0, -0.05, 0.04);
    for (const s of [-1, 1]) {
      box(0xff4c78, 0.37, 0.44, 0.04, s * 0.505, 0.17, 0.05);
      box(cream, 0.37, 0.26, 0.04, s * 0.505, 0.52, 0.05);
    }
  } else if (power === 'gold') {
    disc(0.79, 0xfffa99, 0.04);
    disc(0.67, 0xe58614, 0.05);
    disc(0.57, colour, 0.06);
    add(star(0.49), cream, 0, 0, 0.07);
  } else if (power === 'pulse') {
    disc(0.21, cream, 0.04);
    add(new THREE.RingGeometry(0.34, 0.51, 24), 0x56efff, 0, 0, 0.04);
    add(new THREE.RingGeometry(0.66, 0.85, 24), 0x48abff, 0, 0, 0.04);
  } else {
    for (const y of [-0.61, 0.61]) box(cream, 1.1, 0.16, 0.05, 0, y, 0.11);
    for (let i = 0; i < 4; i++) {
      box(colour, 0.92, 0.14, 0.06, 0, -0.45 + i * 0.3, 0.07, 0, 0, i % 2 ? 0.36 : -0.36);
    }
  }
}

// Dimensions here are for a 13 x 14 m ramp with a 4 m lip, scaled per instance.
function jump(add, box) {
  const side = new THREE.Shape();
  side.moveTo(0, 0).lineTo(14, 0).lineTo(14, 4);
  const body = new THREE.ExtrudeGeometry(side, { depth: 13, bevelEnabled: false });
  add(body, 0x7638c9, 6.5, 0, 0, 0, -Math.PI / 2);
  const pitch = -Math.atan2(4, 14);
  const span = Math.hypot(4, 14);
  box(0x5034ac, 13, 0.08, span, 0, 2, 7, pitch);
  for (const s of [-1, 1]) {
    box(0xff3868, 1.24, 0.21, span, s * 5.9, 2.11, 7, pitch);
    box(cream, 0.18, 0.12, span, s * 5.18, 2.04, 7, pitch);
    for (let i = 0; i < 7; i++) {
      box(i % 2 ? cream : gold, 0.72, 0.12, 1.12, s * 5.9, 0.31 + (i + 0.5) * 4 / 7, 1 + 2 * i, pitch);
    }
  }
  const arrow = new THREE.Shape();
  arrow.moveTo(-4.2, 1.8).lineTo(0, 0).lineTo(4.2, 1.8)
    .lineTo(4.2, 0.12).lineTo(0, -1.68).lineTo(-4.2, 0.12);
  for (const z of [3, 7, 11]) {
    add(new THREE.ShapeGeometry(arrow), gold, 0, 0.08 + z * 4 / 14, z, pitch - Math.PI / 2);
  }
}

export function createProps(scene, targets, ramps) {
  const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
  const ink = new THREE.MeshBasicMaterial({ vertexColors: true });
  const shade = new THREE.MeshBasicMaterial({
    color: 0x241749, transparent: true, opacity: 0.24, depthWrite: false,
  });
  const pose = new THREE.Object3D();
  function batch(geometry, material, count) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  }
  const jumps = batch(model(jump), paint, ramps.length);
  ramps.forEach(({ x, z, width, length, height, heading }, i) => {
    pose.position.set(x, 0, z);
    pose.rotation.set(0, heading, 0);
    pose.scale.set(width / 13, height / 4, length / 14);
    pose.updateMatrix();
    jumps.setMatrixAt(i, pose.matrix);
  });
  const toys = { crate, pins, ball };
  const groups = [];
  for (const [name, draw] of Object.entries(toys)) {
    const items = targets.filter((t) => t.type === name);
    if (items.length) groups.push({ items, body: batch(model(draw), paint, items.length) });
  }
  for (const [power, stats] of Object.entries(POWERS)) {
    const items = targets.filter((t) => t.type === 'gift' && t.power === power);
    if (!items.length) continue;
    groups.push({
      items,
      body: batch(model((add, box) => gift(add, box, stats.gift)), paint, items.length),
      icons: batch(model((add, box) => badge(add, box, power)), ink, items.length),
    });
  }
  const shadows = batch(new THREE.CircleGeometry(1.92, 16).rotateX(-Math.PI / 2), shade, targets.length);
  pose.scale.setScalar(1);
  return function updateProps(time, camera, car) {
    // Hide toys passing between the chase camera and the car, even during a turn.
    const eye = camera?.position;
    const dx = car && eye ? car.x - eye.x : 0;
    const dz = car && eye ? car.z - eye.z : 0;
    const lengthSq = dx * dx + dz * dz;
    const sideLimit = 2.8 * Math.sqrt(lengthSq);
    shadows.count = 0;
    for (const { items, body, icons } of groups) {
      body.count = 0;
      for (const item of items) {
        if (!item.active) continue;
        const { x, z } = item;
        if (car && eye) {
          const ex = x - eye.x, ez = z - eye.z;
          const along = ex * dx + ez * dz;
          if (ex * ex + ez * ez < 9) continue;
          if (along > 0 && along < lengthSq && Math.abs(ex * dz - ez * dx) < sideLimit) continue;
        }
        const index = body.count++;
        pose.rotation.set(0, (x + z) * 0.05, 0);
        pose.position.set(x, 0, z);
        pose.updateMatrix();
        body.setMatrixAt(index, pose.matrix);
        pose.matrix.setPosition(x, 0.025, z);
        shadows.setMatrixAt(shadows.count++, pose.matrix);
        if (icons) {
          pose.position.y = 5.45 + Math.sin(time * 3 + x) * 0.25;
          if (camera) pose.quaternion.copy(camera.quaternion);
          else pose.rotation.set(0, Math.PI, 0);
          pose.updateMatrix();
          icons.setMatrixAt(index, pose.matrix);
        }
      }
      body.instanceMatrix.needsUpdate = true;
      if (icons) {
        icons.count = body.count;
        icons.instanceMatrix.needsUpdate = true;
      }
    }
    shadows.instanceMatrix.needsUpdate = true;
  };
}
