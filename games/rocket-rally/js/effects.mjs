import { TRAILS } from './challenges.mjs';
import * as T from '../vendor/three.module.min.js';

const candy = [0xffcb23, 0xff4573, 0x28efe7, 0xc28aff, 0xffffed, 0xff9138];
const chips = {
  pins: [0xfff8da, 0xff404d, 0xfff8da],
  crate: [0xffb12f, 0xe75e12, 0xffef6a],
  gift: candy,
  ball: [0xff3762, 0xfffbdd, 0xffbc16, 0x228efe],
};

function ring(parent, color) {
  const mesh = new T.Mesh(
    new T.RingGeometry(0.953, 1, 64).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false })
  );
  mesh.visible = false;
  parent.add(mesh);
  return mesh;
}

// One instanced draw for flying toy pieces, confetti and sparkling rocket trails.
export class Effects {
  constructor(parent) {
    this.pool = Array.from({ length: 320 }, () => ({ life: 0 }));
    this.next = 0;
    this.pose = new T.Object3D();
    this.tint = new T.Color();
    this.bits = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), this.pool.length);
    this.bits.frustumCulled = false;
    this.bits.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parent.add(this.bits);
    this.shock = ring(parent, 0xffea71);
    this.pulse = ring(parent, 0x53daff);
    const echo = new T.Mesh(this.pulse.geometry, this.pulse.material);
    echo.scale.setScalar(0.72);
    this.pulse.add(echo);
    this.magnet = [ring(parent, 0xea9aff), ring(parent, 0xffcaff)];
    this.reset();
  }

  reset() {
    for (const p of this.pool) p.life = 0;
    this.shock.visible = this.pulse.visible = false;
    this.shockTime = this.pulseTime = this.trailTime = this.goldTime = 0;
  }

  emit(x, y, z, vx, vy, vz, color, size, life, flat) {
    const p = this.pool[this.next];
    this.next = (this.next + 1) % this.pool.length;
    Object.assign(p, { x, y, z, vx, vy, vz, color, size, life, flat, spin: Math.random() * 8 + 3 });
  }

  burst(x, y, z, colors, count, big) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * 2 * Math.PI;
      const speed = 4 + Math.random() * (big ? 18 : 9);
      const flat = big || i % 3 === 0;
      this.emit(x, y, z, Math.cos(angle) * speed, 3 + Math.random() * (big ? 17 : 10),
        Math.sin(angle) * speed, colors[i % colors.length], 0.12 + Math.random() * 0.36,
        big ? 1.5 : 0.8, flat);
    }
  }

  update(dt, game, events) {
    const c = game.car;
    const dx = Math.sin(c.heading), dz = Math.cos(c.heading);
    for (const e of events) {
      if (e.type === 'smash') this.burst(e.x, 1.65, e.z, chips[e.kind], 26, false);
      if (e.type === 'gem') this.burst(e.x, 3, e.z, [0x00ffbd, 0xfaffee, 0x00cfcf], 72, true);
      if (e.type === 'gate' || e.type === 'lap') this.burst(c.x, c.y + 1, c.z, [0xffd12c, 0xff8a25, 0xffffff], 44, true);
      if (e.type === 'star') this.burst(c.x + dx * 9, c.y + 3, c.z + dz * 9, candy, 105, true);
      if (e.type === 'bounce') this.burst(c.x, 1, c.z, candy, 28, false);
      if (e.type === 'land') {
        this.shock.position.set(e.x, c.y + 0.1, e.z);
        this.shock.material.color.setHex(e.radius > 10 ? 0x53ffdb : 0xffea71);
        this.shockTime = 0.42;
        this.range = e.radius;
      }
      if (e.type === 'pulse') {
        this.pulse.position.set(e.x, 0.18, e.z);
        this.pulseTime = 0.52;
      }
    }
    this.shockTime -= dt;
    this.shock.visible = this.shockTime > 0;
    if (this.shock.visible) {
      this.shock.material.opacity = this.shockTime / 0.42;
      this.shock.scale.setScalar(1 + (this.range - 1) * (1 - this.shock.material.opacity));
    }
    this.pulseTime -= dt;
    this.pulse.visible = this.pulseTime > 0;
    if (this.pulse.visible) {
      const remaining = this.pulseTime / 0.52;
      this.pulse.material.opacity = remaining;
      this.pulse.scale.setScalar(game.powerStats.pulse.radius * (1 - remaining ** 3));
    }
    this.magnet.forEach((mesh, i) => {
      mesh.visible = game.powers.magnet > 0;
      if (mesh.visible) {
        const progress = (game.elapsed * 0.83 + i / 2) % 1;
        mesh.position.set(c.x, 0.09, c.z);
        mesh.scale.setScalar(2 + (game.powerStats.magnet.radius - 2) * (1 - progress));
        mesh.material.opacity = Math.sin(progress * Math.PI) * 0.64;
      }
    });
    this.goldTime -= dt;
    if (game.powers.gold && this.goldTime <= 0) {
      this.goldTime = 0.07;
      for (const side of [-1, 1]) {
        this.emit(c.x - dx + dz * side * 1.5, c.y + 1, c.z - dz - dx * side * 1.5,
          dz * side * 2, 5 + Math.random() * 4, -dx * side * 2,
          Math.random() < 0.5 ? 0xffdd39 : 0xffffb8, 0.21, 0.55, true);
      }
    }
    this.trailTime -= dt;
    if (game.powers.rocket && this.trailTime <= 0) {
      this.trailTime = 0.035;
      for (const side of [-1, 1]) {
        this.emit(c.x - 4.2 * dx + dz * side, c.y + 1, c.z - 4.2 * dz - dx * side,
          (Math.random() - 0.5) * 3 - dx * 8, Math.random() * 3, (Math.random() - 0.5) * 3 - dz * 8,
          Math.random() < 0.5 ? 0xffcb28 : 0xff7939, 0.22, 0.31, false);
      }
    }
    const { bits, pose } = this;
    bits.count = 0;
    for (const p of this.pool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.vy -= dt * (p.flat ? 19 : 30);
      p.y += p.vy * dt;
      if (p.y < 0.12) {
        p.y = 0.12;
        p.vy *= -0.38;
      }
      const size = p.size * Math.min(1, Math.max(0, p.life) * 5);
      pose.position.set(p.x, p.y, p.z);
      pose.rotation.set(p.spin * p.life, p.life * 7, p.spin);
      pose.scale.set(size, size * (p.flat ? 0.13 : 0.8), size * (p.flat ? 1.55 : 1.2));
      pose.updateMatrix();
      bits.setMatrixAt(bits.count, pose.matrix);
      bits.setColorAt(bits.count++, this.tint.setHex(p.color));
    }
    if (bits.count) {
      bits.instanceMatrix.needsUpdate = true;
      bits.instanceColor.needsUpdate = true;
    }
  }
}

// A short ribbon of recent axle positions. The four-channel vertex colours fade
// the old end without a texture, and one mesh draws all six stripes.
export class Rainbow {
  constructor(parent) {
    const colors = TRAILS[0].colors;
    this.path = Array.from({ length: 32 }, () => new T.Vector3());
    this.positions = new T.BufferAttribute(new Float32Array(this.path.length * 36), 3);
    this.positions.setUsage(T.DynamicDrawUsage);
    const tints = [], indices = [];
    colors.forEach((value, stripe) => {
      const color = new T.Color(value);
      for (let i = 0; i < this.path.length; i++) {
        for (let side = 0; side < 2; side++) {
          tints.push(color.r, color.g, color.b, 0.86 * (1 - i / (this.path.length - 1)));
        }
        const j = 2 * (stripe * this.path.length + i);
        if (i > 0) indices.push(j - 2, j - 1, j, j, j - 1, j + 1);
      }
    });
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', this.positions);
    geometry.setAttribute('color', new T.Float32BufferAttribute(tints, 4));
    geometry.setIndex(indices);
    this.mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({
      side: T.DoubleSide, vertexColors: true, transparent: true, depthWrite: false,
    }));
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
    this.reset();
  }

  setTrail(id) {
    const trail = TRAILS.find(t => t.id === id) ?? TRAILS[0];
    this.earned = trail !== TRAILS[0];
    const tints = this.mesh.geometry.attributes.color;
    const stride = 2 * this.path.length;
    trail.colors.forEach((value, stripe) => {
      const color = new T.Color(value);
      for (let i = 0; i < stride; i++) tints.setXYZ(stripe * stride + i, color.r, color.g, color.b);
    });
    tints.needsUpdate = true;
  }

  reset() {
    this.mesh.visible = false;
    this.count = 0;
  }

  update(c) {
    const { path, positions } = this;
    const dx = Math.sin(c.heading), dz = Math.cos(c.heading);
    const x = c.x - dx * 2.4, z = c.z - dz * 2.4;
    // Keep the first point on the axle, then sample by distance so the
    // visible length stays the same on phones and high-refresh displays.
    path[0].set(x, c.y + 0.19, z);
    path[0].heading = c.heading;
    if (!this.count) {
      path[1].copy(path[0]);
      path[1].heading = c.heading;
      this.count = 2;
    }
    let distance = path[0].distanceTo(path[1]);
    while (distance >= 0.45) {
      const sample = path.pop().copy(path[1]).lerp(path[0], 0.45 / distance);
      sample.heading = c.heading;
      path.splice(1, 0, sample);
      this.count = Math.min(this.count + 1, path.length);
      distance -= 0.45;
    }
    this.mesh.visible = this.count > 2;
    for (let i = 0; i < path.length; i++) {
      const p = path[Math.min(this.count - 1, i)];
      const width = Math.max(0, Math.min(1, (this.count - i) / 5));
      for (let stripe = 0; stripe < 6; stripe++) {
        for (let side = 0; side < 2; side++) {
          const offset = (stripe - 3 + side) * 0.47 * width;
          const index = 2 * (stripe * path.length + i) + side;
          positions.setXYZ(index, p.x + offset * Math.cos(p.heading), p.y, p.z - offset * Math.sin(p.heading));
        }
      }
    }
    positions.needsUpdate = true;
  }
}
