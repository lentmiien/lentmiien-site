import * as T from '../vendor/three.module.min.js';

export function makeRamps(scene, world) {
  const panel = document.createElement('canvas');
  panel.width = 512;
  panel.height = 640;
  const ctx = panel.getContext('2d');
  ctx.fillStyle = '#374551';
  ctx.fillRect(0, 0, 512, 640);
  for (let y = 0; y < 640; y += 16) {
    ctx.fillStyle = '#24303b';
    ctx.fillRect(0, y, 512, 2);
    ctx.fillStyle = '#ff6322';
    ctx.fillRect(0, y, 50, 16);
    ctx.fillRect(462, y, 50, 16);
    if (y % 64 === 0) {
      ctx.fillStyle = '#fff4c7';
      ctx.fillRect(0, y, 50, 32);
      ctx.fillRect(462, y, 50, 32);
    }
  }
  for (let y = 0; y < 620; y += 154) {
    ctx.lineWidth = 40;
    ctx.strokeStyle = y === 0 ? '#ff6b12' : '#ffba28';
    ctx.beginPath();
    ctx.moveTo(90, y + 120);
    ctx.lineTo(256, y + 40);
    ctx.lineTo(422, y + 120);
    ctx.stroke();
  }
  const map = new T.CanvasTexture(panel);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const top = new T.MeshLambertMaterial({ map, side: T.DoubleSide });
  const steel = new T.MeshLambertMaterial({ color: 0xcb4817, side: T.DoubleSide });
  for (const r of world.ramps) {
    const geo = new T.PlaneGeometry(r.width, r.length, r.width, r.length);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const t = pos.getY(i) + r.length / 2;
      const { x, z } = window.IslandWorld.rampPoint(r, t, pos.getX(i));
      pos.setXYZ(i, x, world.height(x, z) + 0.07 + (t * r.rise) / r.length, z);
    }
    geo.computeVertexNormals();
    const deck = new T.Mesh(geo, top);
    deck.receiveShadow = true;
    deck.castShadow = true;
    scene.add(deck);
    const sides = [];
    function wall(i, j) {
      const a = new T.Vector3().fromBufferAttribute(pos, i);
      const b = new T.Vector3().fromBufferAttribute(pos, j);
      const c = b.clone(),
        d = a.clone();
      c.y = world.height(b.x, b.z) - 0.3;
      d.y = world.height(a.x, a.z) - 0.3;
      sides.push(a, b, c, a, c, d);
    }
    for (let j = 0; j < r.width; j++) wall(j, j + 1);
    for (let i = 0; i < r.length; i++)
      for (const side of [0, r.width]) {
        const k = i * (r.width + 1) + side;
        wall(k, k + r.width + 1);
      }
    const walls = new T.BufferGeometry().setFromPoints(sides);
    walls.computeVertexNormals();
    scene.add(new T.Mesh(walls, steel));
  }
}

// Body meshes share car space. Deform toward the centre at the hit, leaving wheel pivots alone.
function crumple(car, event, heading) {
  const x = -event.nx * Math.cos(heading) + event.nz * Math.sin(heading);
  const z = -event.nx * Math.sin(heading) - event.nz * Math.cos(heading);
  const severity = Math.min(1, event.damage / 40);
  for (const part of car.children) {
    if (!part.isMesh || part.material.transparent) continue;
    const p = part.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i) + part.position.x;
      const pz = p.getZ(i) + part.position.z;
      const depth = Math.max(0, px * x + pz * z * 0.52 - 0.48) * severity;
      p.setXYZ(
        i,
        p.getX(i) - x * depth * 0.48,
        p.getY(i) + depth * (0.14 + 0.21 * Math.sin(px * 4 + pz * 5)),
        p.getZ(i) - z * depth * 0.85
      );
    }
    p.needsUpdate = true;
    part.geometry.computeVertexNormals();
  }
}

export class Effects {
  constructor(scene) {
    this.pool = Array.from({ length: 144 }, () => ({ life: 0 }));
    this.mesh = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 0),
      new T.MeshLambertMaterial(),
      this.pool.length
    );
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.dummy = new T.Object3D();
    this.color = new T.Color();
    this.cursor = 0;
    this.clock = 0;
    this.shake = 0;
    this.motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    scene.add(this.mesh);
  }
  emit(x, y, z, color, size, force, smoke = false) {
    const p = this.pool[this.cursor++ % this.pool.length];
    const angle = Math.random() * 2 * Math.PI,
      v = force * Math.random();
    Object.assign(p, {
      x,
      y,
      z,
      color,
      size,
      smoke,
      vx: Math.sin(angle) * v,
      vz: Math.cos(angle) * v,
      vy: 2 + Math.random() * force,
      life: smoke ? 1.1 : 0.75,
    });
  }
  event(event, s, car) {
    const crash = event.type === 'collision';
    const splash = event.type === 'water';
    if (!crash && !splash && event.type !== 'landing') return;
    if (crash && event.damage) crumple(car, event, s.heading);
    const count = crash ? 40 : splash ? 60 : 16;
    this.shake = this.motion ? (crash ? Math.min(0.55, event.speed / 65) : 0.16) : 0;
    for (let i = 0; i < count; i++) {
      const x = s.x - (event.nx || 0) * 2,
        z = s.z - (event.nz || 0) * 2;
      const color = splash
        ? 0xc6faff
        : crash
          ? i % 3 === 0
            ? 0xffba42
            : event.broken
              ? 0x94532d
              : 0x374650
          : 0xb99870;
      this.emit(x, Math.max(0, s.y) + 0.9, z, color, 0.08 + Math.random() * 0.23, crash ? 10 : 7);
    }
  }
  update(s, dt, camera) {
    this.clock += dt;
    if (this.clock > 0.045 && !s.ended) {
      this.clock = 0;
      const x = Math.sin(s.heading),
        z = Math.cos(s.heading);
      if (s.damage >= 55)
        this.emit(s.x + x * 1.7, s.y + 1.4, s.z + z * 1.7, 0x4c5053, 0.36, 1.7, true);
      if (!s.airborne && !s.ramp && !s.onRoad && Math.abs(s.speed) > 9) {
        for (const side of [-1, 1])
          this.emit(
            s.x - x * 1.9 + z * side,
            s.y + 0.25,
            s.z - z * 1.9 - x * side,
            0xc6aa80,
            0.21,
            1.2,
            true
          );
      }
    }
    let count = 0;
    for (const p of this.pool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (!p.smoke) p.vy -= 19 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const d = this.dummy;
      d.position.set(p.x, p.y, p.z);
      d.scale.setScalar(p.size * Math.max(0, Math.min(1, p.life * 3)) * (p.smoke ? 2 - p.life : 1));
      d.rotation.set(p.life * 5, p.life * 9, 0);
      d.updateMatrix();
      this.mesh.setMatrixAt(count, d.matrix);
      this.mesh.setColorAt(count++, this.color.setHex(p.color));
    }
    this.mesh.count = count;
    if (count) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.mesh.instanceColor.needsUpdate = true;
    }
    if (this.shake > 0 && dt) {
      camera.rotateZ(Math.sin(this.shake * 80) * this.shake * 0.048);
      this.shake = Math.max(0, this.shake - dt * 1.6);
    }
  }
}
