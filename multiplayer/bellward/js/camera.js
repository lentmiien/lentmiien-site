import * as T from '../vendor/three.module.min.js';
import './field.js';
const { clamp, touches } = globalThis.BellwardField;

// Free travel follows the orbit. During lock-on, only the camera uses this shoulder offset.
export class FollowCamera {
  lens = new T.PerspectiveCamera(48, 1, 0.065, 1300);
  pivot = new T.Vector3();
  arm = new T.Vector3();
  eye = new T.Vector3();
  yaw = 0;
  pitch = 0.15;
  zoom = 4.1;
  range = 0;
  cut = true;

  reset(yaw = 0) {
    this.yaw = yaw;
    this.pitch = 0.15;
    this.zoom = 4.1;
    this.cut = true;
  }

  face(from, target, dt, height) {
    const dx = target.x - from.x,
      dz = target.z - from.z;
    // Frame the target just beyond the character's right shoulder.
    const d = Math.max(1.82, Math.hypot(dx, dz));
    const side = Math.min(1.66, this.zoom * 0.195 * this.lens.aspect + 0.62);
    const turn = Math.atan2(dx, -dz) - Math.atan2(side, d) - this.yaw;
    this.yaw = (this.yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-14 * dt))) % (2 * Math.PI);
    const pitch = 0.23 + Math.atan2(from.y - height, this.zoom + d);
    this.pitch = T.MathUtils.damp(this.pitch, clamp(pitch, -0.1, 0.65), 12, dt);
  }

  turn(horizontal, vertical = 0) {
    this.yaw = (this.yaw + horizontal) % (2 * Math.PI);
    this.pitch = clamp(this.pitch + vertical, -0.21, 1.06);
  }

  dolly(amount) {
    this.zoom = clamp(this.zoom * Math.exp(amount), 2.52, 11.5);
  }

  resize(width, height) {
    this.lens.aspect = width / Math.max(height, 1);
    this.lens.fov = clamp(48 / Math.sqrt(this.lens.aspect), 48, 66);
    this.lens.updateProjectionMatrix();
  }

  distanceToCover(relief) {
    // Sweep the camera's near plane along the arm, including the lateral shoulder offset.
    const { pivot, arm } = this;
    const samples = Math.ceil(arm.length() / 0.14);
    const nearby = relief.zone.solids.filter((s) => touches(s, pivot.x, pivot.z, this.zoom + 1.5));
    for (let i = 1; i <= samples; i++) {
      const alpha = i / samples;
      const x = pivot.x + arm.x * alpha,
        y = pivot.y + arm.y * alpha,
        z = pivot.z + arm.z * alpha;
      if (
        y < relief.height(x, z) + 0.24 ||
        (relief.zone.private && y > 4.74) ||
        nearby.some((s) => {
          const roof = s.kind === 'house' || s.kind === 'forge' || s.kind === 'hall';
          const pad = roof ? 0.52 : 0.17;
          return touches(s, x, z, pad) && y < relief.height(s.x, s.z) + s.height + (roof ? 3 : 0.18);
        })
      )
        return (i - 1) / samples;
    }
    return 1;
  }

  follow(point, relief, dt) {
    const { pivot, arm, lens } = this;
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw);
    const cp = Math.cos(this.pitch),
      sp = Math.sin(this.pitch);
    const shoulder = Math.min(1.09, this.zoom * 0.195 * lens.aspect);
    const head = point.y + 1.12;
    pivot.set(point.x, this.cut ? head : T.MathUtils.damp(pivot.y, head, 17, dt), point.z);
    arm.set(shoulder * c - this.zoom * s * cp, this.zoom * sp, shoulder * s + this.zoom * c * cp);
    const reach = this.zoom * this.distanceToCover(relief);
    this.range = this.cut || reach < this.range ? reach : T.MathUtils.damp(this.range, reach, 6, dt);
    this.cut = false;
    lens.position.copy(pivot).addScaledVector(arm, this.range / this.zoom);
    this.eye.set(s * cp, -sp, -c * cp).add(lens.position);
    lens.lookAt(this.eye);
    lens.updateMatrixWorld();
    // Switch to the unobstructed forward view before the courier's back
    // occupies the whole frame. The orbit and requested zoom are retained.
    return this.range > 1.49;
  }
}
