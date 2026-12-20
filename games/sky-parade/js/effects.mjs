import * as T from '../vendor/three.module.min.js';

const tints = [0xffce22, 0xff4977, 0x36f9fc, 0xffffff, 0x9c65ff, 0x71ff61];
const poolSize = 180;
const steps = 24;

export class Effects {
  constructor(scene) {
    this.bits = new T.InstancedMesh(new T.BoxGeometry(1, 0.52, 0.14), new T.MeshBasicMaterial(), poolSize);
    this.bits.frustumCulled = false;
    this.bits.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.bits.count = 0;
    this.particles = [];
    this.part = new T.Object3D();
    this.ribbon = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({
      vertexColors: true, side: T.DoubleSide, transparent: true, depthWrite: false,
    }));
    this.ribbon.frustumCulled = false;
    scene.add(this.ribbon, this.bits);
  }

  reset(shades) {
    this.particles.length = this.bits.count = 0;
    this.samples = [];
    this.ribbon.geometry.dispose();
    const positions = [], tints = [], indices = [];
    // One tapering striped ribbon per wing, with shared time samples.
    for (let i = 0; i < steps; i++) {
      for (let wing = 0; wing < 2; wing++) {
        for (const shade of shades) {
          const tint = new T.Color(shade);
          for (let k = 0; k < 2; k++) {
            positions.push(0, 0, 0);
            tints.push(tint.r, tint.g, tint.b, 0.87 * (1 - i / (steps - 1)));
          }
          if (!i) continue;
          const a = positions.length / 3 - 2, b = a - shades.length * 4;
          indices.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage));
    geo.setAttribute('color', new T.Float32BufferAttribute(tints, 4));
    geo.setIndex(indices);
    this.ribbon.geometry = geo;
    this.stripes = shades.length;
    this.ribbon.visible = true;
  }

  burst(position, type) {
    const count = type === 'star' ? 7 : type === 'balloon' ? 13 : 29;
    for (let i = 0; i < count && this.particles.length < poolSize; i++) {
      const a = i * Math.PI * 2 / count;
      const speed = 4 + Math.random() * 10;
      this.particles.push({
        position: position.clone(),
        velocity: new T.Vector3(Math.sin(a) * speed, Math.cos(a) * speed + 2, Math.random() * 4 - 7),
        life: Math.random() * 0.4 + 0.43,
        color: new T.Color(type === 'star' ? 0xffdb17 : tints[i % tints.length]),
      });
    }
  }

  update(plane, flight, dt) {
    this.particles = this.particles.filter(bit => (bit.life -= dt) > 0);
    this.bits.count = this.particles.length;
    this.particles.forEach((bit, i) => {
      bit.velocity.y -= dt * 14;
      bit.position.addScaledVector(bit.velocity, dt);
      const piece = this.part;
      piece.position.copy(bit.position);
      piece.rotation.set(bit.life * 6, bit.life * 9, i + bit.life * 8);
      piece.scale.setScalar(Math.min(0.46, bit.life));
      piece.updateMatrix();
      this.bits.setMatrixAt(i, piece.matrix);
      this.bits.setColorAt(i, bit.color);
    });
    if (this.particles.length) {
      this.bits.instanceMatrix.needsUpdate = true;
      this.bits.instanceColor.needsUpdate = true;
    }
    const samples = this.samples;
    const pose = { at: flight.distance, point: plane.position.clone(), rotation: plane.quaternion.clone() };
    if (samples.length > 1 && pose.at - samples[1].at < 0.52) samples[0] = pose;
    else samples.unshift(pose);
    if (samples.length > steps) samples.pop();
    const { position } = this.ribbon.geometry.attributes;
    const v = new T.Vector3();
    let index = 0;
    for (let i = 0; i < steps; i++) {
      const sample = samples[Math.min(i, samples.length - 1)];
      const width = (flight.powers.boost ? 0.95 : 0.62) * (1 - i / steps);
      for (const sign of [-1, 1]) {
        for (let j = 0; j < this.stripes * 2; j++) {
          const offset = (Math.ceil(j / 2) / this.stripes - 0.5) * width;
          v.set((3.04 + offset) * sign, 0.09, 0.12).applyQuaternion(sample.rotation).add(sample.point);
          position.setXYZ(index++, v.x, v.y, v.z);
        }
      }
    }
    position.needsUpdate = true;
  }
}
