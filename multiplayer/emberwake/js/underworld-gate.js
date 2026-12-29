import * as THREE from '../vendor/three.module.min.js';
import { threshold } from './circuit-effects.js';

// Shallow relief on the solid voxels. Keep all four chains and the lock
// inside the player's collision margin, including when viewed edge-on.
export class UnderworldGate {
  constructor(scene, world) {
    const { gate, heights } = window.EWRealms.sunwake;
    this.gate = gate;
    this.lights = [...window.EWRealms.sunwake.lamps, ...[-1, 1].map(side => ({
      x: gate.x + side * 6, y: gate.y + 4, z: gate.z + 4, id: window.EWData.ids.rubyLamp
    }))];
    const root = this.root = new THREE.Group();
    root.position.set(gate.x + .5, gate.y, gate.z + 1);
    const piece = this.piece = new THREE.Object3D(), color = new THREE.Color();
    const relief = [];
    function box(x, y, z, width, height, depth, ink, angle = 0) {
      piece.position.set(x, y, z);
      piece.rotation.set(0, 0, angle);
      piece.scale.set(width, height, depth);
      piece.updateMatrix();
      relief.push([piece.matrix.clone(), ink]);
    }
    const brass = '#d4833a', light = '#ffcc66', edge = '#693627', dark = '#1d1420', glow = '#ff752b';
    // Riveted double doors, slit of fire and bronze straps.
    box(0, 5, .02, .36, 10, .04, dark);
    box(0, 5, .043, .09, 10, .016, glow);
    for (const sign of [-1, 1]) {
      for (let u = 1; u < 4; u++) {
        const h = heights[u];
        box(sign * (u - .5), h / 2, .015, .08, h, .03, '#261c29');
        box(sign * u, h - .17, .02, 1, .22, .04, edge);
        box(sign * u, h - .06, .05, 1, .08, .03, glow);
      }
      for (const y of [.52, 7.53]) {
        box(sign * 1.89, y, .032, 3.22, .43, .06, dark);
        box(sign * 1.89, y, .07, 3.22, .24, .035, edge);
        for (let i = 0; i < 4; i++)
          box(sign * (.55 + .88 * i), y, .1, .145, .145, .04, brass, Math.PI / 4);
      }
      box(sign * 3.42, 4, .07, .16, 8, .12, brass);
      // Recessed fiery slits beneath the tower crowns.
      box(sign * 6, 5, 2.01, .56, 4, .02, edge);
      box(sign * 6, 5, 2.035, .22, 4, .03, glow);
      for (const y of [3, 5, 7]) {
        box(sign * 6, y, 2.06, .71, .71, .04, brass, Math.PI / 4);
        box(sign * 6, y, 2.09, .45, .45, .04, light, Math.PI / 4);
      }
      // Alternating open links and edge-on links along each diagonal.
      const angle = sign * .72;
      for (let i = -8; i <= 8; i++) {
        const x = i * .42, y = 3.99 + Math.tan(angle) * x;
        if (i % 2) box(x, y, .142, .85, .13, .065, '#f6b96e', angle);
        else for (const side of [-1, 1]) {
          box(x - side * .15 * Math.sin(angle), y + side * .15 * Math.cos(angle),
            .132, .68, .12, .055, side > 0 ? light : brass, angle);
          box(x + side * .31 * Math.cos(angle), y + side * .31 * Math.sin(angle),
            .128, .12, .35, .055, brass, angle);
        }
      }
    }
    // The lock is a heavy cut-corner casting with a stepped shackle.
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * i / 10;
      box(.82 * Math.cos(a), 4.79 + .86 * Math.sin(a), .163, .42, .43, .046, i < 4 ? brass : light);
    }
    for (const sign of [-1, 1]) {
      box(.82 * sign, 4.43, .163, .42, .85, .046, brass);
      box(.82 * sign, 4.43, .193, .15, .85, .022, light);
    }
    box(0, 3.23, .18, 2.87, 1.89, .049, dark);
    box(0, 3.23, .18, 2.48, 2.26, .049, dark);
    box(0, 3.23, .209, 2.64, 1.69, .042, brass);
    box(0, 3.23, .209, 2.29, 2.02, .042, brass);
    box(0, 3.31, .235, 2.31, 1.72, .022, light);
    for (const x of [-.94, .94]) for (const y of [2.68, 3.95])
      box(x, y, .257, .16, .16, .02, edge, Math.PI / 4);
    box(0, 3.55, .256, .67, .45, .018, dark);
    box(0, 3.55, .256, .45, .67, .018, dark);
    box(0, 3.04, .256, .29, .62, .018, dark);
    box(0, 2.83, .256, .46, .21, .018, dark);
    // Gold threads down the stairs, continuing onto the lower flagstones.
    const doorCount = relief.length;
    for (let v = 2; v <= window.EWRealms.sunwake.stairs.z - gate.z; v++) {
      const y = world.surfaceHeight(gate.x, gate.z + v) + 1 - gate.y;
      for (const sign of [-1, 1]) {
        box(sign * 2.38, y + .01, v - .5, .12, .018, 1, brass);
        if (v % 3 === 0) box(sign * 2.11, y + .01, v - .5, .32, .018, .32, light);
      }
    }
    const geometry = new THREE.BoxGeometry(), material = new THREE.MeshBasicMaterial();
    this.metal = new THREE.InstancedMesh(geometry, material, relief.length);
    relief.forEach(([matrix, ink], i) => {
      // Keep the stair threads at the start of the batch after unlocking.
      const slot = (i + relief.length - doorCount) % relief.length;
      this.metal.setMatrixAt(slot, matrix);
      this.metal.setColorAt(slot, color.set(ink));
    });
    this.lockedCount = relief.length;
    this.stairCount = relief.length - doorCount;
    this.sparks = new THREE.InstancedMesh(geometry, material, 88);
    this.sparks.frustumCulled = false;
    for (let i = 0; i < this.sparks.count; i++)
      this.sparks.setColorAt(i, color.set([glow, light, '#fff2c0', '#ff5020'][i % 4]));
    // A luminous threshold replaces the locked relief. The same solid
    // door cells remain the Use target on either side of the unlock.
    this.passage = new THREE.Group();
    this.clock = { value: 0 };
    const current = threshold(true, this.clock);
    for (let i = 0; i < 7; i++) {
      const h = heights[Math.abs(i - 3)];
      const panel = new THREE.PlaneGeometry(1, h);
      // One continuous whirl across the stepped silhouette.
      const uv = panel.attributes.uv;
      for (let j = 0; j < uv.count; j++) uv.setXY(j, (i + uv.getX(j)) / 7, uv.getY(j) * h / heights[0]);
      const strip = new THREE.Mesh(panel, current);
      strip.position.set(i - 3, h / 2, .065);
      this.passage.add(strip);
    }
    root.add(this.metal, this.sparks, this.passage);
    scene.add(root);
  }
  render({ time, player, settings, underworldOpen }) {
    this.clock.value = time;
    this.metal.count = underworldOpen ? this.stairCount : this.lockedCount;
    this.passage.visible = !!underworldOpen;
    const { root, gate, sparks, piece } = this;
    root.visible = Math.hypot(player.x - gate.x, player.z - gate.z - 10) < settings.view * 16 + 12;
    if (!root.visible) return;
    for (let i = 0; i < sparks.count; i++) {
      const t = (i * .618 + time * (.18 + i % 11 * .009)) % 1, side = i % 2 ? 1 : -1;
      const size = (.025 + i % 5 * .015) * Math.sin(Math.PI * t);
      piece.scale.set(size, size * 1.6, size);
      piece.rotation.set(time + i, 0, t * 6);
      piece.position.set(side * (i < 36 ? 6 : 2.8 * Math.sin(i * 83)) + t * Math.sin(i + time),
        (i < 36 ? 3 : .2) + t * 6, (i < 36 ? 2.2 : .5) + (i % 7) * .39);
      piece.updateMatrix();
      sparks.setMatrixAt(i, piece.matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    this.metal.dispose();
    this.sparks.dispose();
  }
}
