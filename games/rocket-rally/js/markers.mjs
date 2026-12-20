import * as T from '../vendor/three.module.min.js';
import { COURSES, GATE_REACH, GEMS_PER_STAGE } from './challenges.mjs';

// A cut gem with a bright crown and alternating facets, readable in every sky.
function diamond() {
  const positions = [], colors = [];
  const vertex = (i, r, y) => [r * Math.cos(i * Math.PI / 4), y, r * Math.sin(i * Math.PI / 4)];
  function face(color, ...points) {
    const tint = new T.Color(color);
    for (const point of points) {
      positions.push(...point);
      colors.push(tint.r, tint.g, tint.b);
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = vertex(i, 2.15, 0.55), b = vertex(i + 1, 2.15, 0.55);
    const c = vertex(i + 0.5, 1.21, 1.8), d = vertex(i + 1.5, 1.21, 1.8);
    face([0x00c8bf, 0x22ffe2, 0x11db96, 0x059b92][i % 4], a, b, [0, -2.41, 0]);
    face(i % 2 ? 0xcdfff4 : 0x56ffd8, a, b, c);
    face(i % 2 ? 0x3ae5a3 : 0x00bca2, b, c, d);
    face(0xc4fff4, c, d, [0, 1.8, 0]);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return geometry;
}

function hoop(preview) {
  const group = new T.Group();
  const rim = new T.MeshBasicMaterial({ color: preview ? 0x9beeff : 0xffb30a });
  const radius = GATE_REACH;
  const arch = new T.Mesh(new T.TorusGeometry(radius, preview ? 0.38 : 0.83, 8, 56), rim);
  arch.position.y = radius * 0.66;
  group.add(arch);
  const base = new T.Mesh(new T.RingGeometry(radius - 1, radius, 48).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: rim.color, side: T.DoubleSide }));
  base.position.y = 0.11;
  group.add(base);
  if (!preview) {
    const glow = new T.MeshBasicMaterial({ color: 0xfff396 });
    const center = new T.Mesh(new T.TorusGeometry(radius - 0.86, 0.22, 6, 56), glow);
    arch.add(center);
    const stripe = new T.TorusGeometry(radius, 0.88, 8, 3, Math.PI / 15);
    for (let i = -3; i <= 3; i++) {
      const mesh = new T.Mesh(stripe, glow);
      mesh.rotation.z = Math.PI * (0.5 + i * 0.2 - 1 / 30);
      arch.add(mesh);
    }
    const arrow = new T.Mesh(new T.ConeGeometry(2.7, 3.8, 4), rim);
    arrow.position.y = radius + 3.7;
    arrow.rotation.z = Math.PI;
    arch.add(arrow);
  }
  return group;
}

export class Markers {
  constructor(parent) {
    const material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
    this.gems = new T.InstancedMesh(diamond(), material, GEMS_PER_STAGE);
    this.gems.frustumCulled = false;
    this.gems.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.pose = new T.Object3D();
    this.current = hoop(false);
    this.next = hoop(true);
    parent.add(this.gems, this.current, this.next);
  }

  update(game, time) {
    const { gems, pose, current, next } = this;
    const places = COURSES[game.stage].gems;
    gems.count = 0;
    for (let i = 0; i < places.length; i++) {
      if (game.gems & (1 << i)) continue;
      const [x, z] = places[i];
      pose.position.set(x, 3.55 + 0.36 * Math.sin(time * 3 + i), z);
      pose.rotation.y = time * 1.6 + i;
      pose.updateMatrix();
      gems.setMatrixAt(gems.count++, pose.matrix);
    }
    gems.instanceMatrix.needsUpdate = true;
    const { race, car } = game;
    current.visible = next.visible = Boolean(race);
    if (!race) return;
    const [x, z] = race.target;
    const [nx, nz] = race.gates[(race.index + 1) % race.gates.length];
    current.position.set(x, 0, z);
    current.rotation.y = Math.atan2(x - car.x, z - car.z);
    next.position.set(nx, 0, nz);
    next.rotation.y = Math.atan2(nx - x, nz - z);
  }
}
