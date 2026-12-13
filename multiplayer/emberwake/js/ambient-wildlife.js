import * as THREE from '../vendor/three.module.min.js';
import { WildlifeMotion } from './wildlife-motion.mjs';

// All the animated parts share one instanced draw. Models face local +Z.
export class AmbientWildlife {
  constructor(scene, world, sea) {
    this.motion = new WildlifeMotion(world, sea);
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(),
      this.motion.slots.length * 12);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.body = new THREE.Object3D();
    this.part = new THREE.Object3D();
    this.color = new THREE.Color();
    this.screen = new THREE.Vector3();
  }

  box(color, x, y, z, w, h, d, roll = 0, yaw = 0) {
    const part = this.part;
    part.position.set(x, y, z);
    part.scale.set(w, h, d);
    part.rotation.set(0, yaw, roll);
    part.updateMatrix();
    part.matrix.premultiply(this.body.matrix);
    const index = this.mesh.count++;
    this.mesh.setMatrixAt(index, part.matrix);
    this.mesh.setColorAt(index, this.color.setHex(color));
  }

  gull(t) {
    const white = 0xfff9e7, ink = 0x293343;
    this.box(white, 0, 0, 0, .25, .23, .76);
    this.box(white, 0, .11, .34, .23, .22, .24);
    this.box(0xffb337, 0, .09, .53, .1, .08, .17);
    this.box(0xc1cbd5, 0, .03, -.47, .39, .07, .27);
    // Alternate a few strong strokes with a longer glide.
    const lift = .13 + .65 * Math.sin(t * 14) * Math.max(0, Math.sin(t * 1.3));
    for (const s of [-1, 1]) {
      this.box(ink, s * .117, .145, .39, .02, .045, .045);
      const dx = s * Math.cos(lift), dy = Math.sin(lift);
      this.box(0xcbd6dd, dx * .5, dy * .5, 0, .96, .085, .32, s * lift);
      this.box(ink, dx * 1.12, dy * 1.12, -.08, .34, .07, .22, s * lift);
    }
  }

  butterfly(t, tint) {
    const wing = tint < .5 ? 0xff9233 : 0x62dfff;
    this.box(0x34273f, 0, 0, 0, .043, .046, .19);
    const lift = .58 + .78 * Math.sin(t * 29);
    for (const s of [-1, 1]) {
      const dx = s * Math.cos(lift), dy = Math.sin(lift);
      this.box(wing, dx * .11, dy * .11, .05, .2, .025, .15, s * lift);
      this.box(0x352447, dx * .214, dy * .214, .05, .04, .028, .16, s * lift);
      this.box(wing, dx * .085, dy * .085, -.074, .14, .025, .095, s * lift);
    }
  }

  fish(t, tint) {
    const scales = tint < .5 ? 0x22bfc4 : 0xff7c32, gold = 0xffcc49;
    this.box(scales, 0, 0, 0, .22, .3, .58);
    this.box(0xfff3ca, 0, -.12, .02, .19, .1, .49);
    this.box(gold, 0, .17, -.04, .05, .12, .23);
    const wag = .55 * Math.sin(t * 12);
    this.box(scales, .07 * Math.sin(wag), 0, -.27 - .07 * Math.cos(wag), .1, .15, .15, 0, -wag);
    this.box(gold, .18 * Math.sin(wag), 0, -.27 - .18 * Math.cos(wag), .07, .32, .12, 0, -wag);
    for (const s of [-1, 1]) {
      this.box(0x132439, s * .11, .05, .19, .022, .055, .055);
      this.box(0xfff3ca, s * .11, 0, -.12, .012, .29, .065);
      this.box(gold, s * .145, -.05, 0, .1, .04, .15, s * -.4);
    }
  }

  update(dt, player, camera) {
    camera.updateMatrixWorld();
    this.motion.update(dt, player, a => {
      const p = this.screen.set(a.x, a.y, a.z).project(camera);
      return p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1;
    });
    this.mesh.count = 0;
    for (const a of this.motion.slots) {
      if (!a.active) continue;
      const t = a.age + a.phase;
      this.body.position.set(a.x, a.y, a.z);
      this.body.rotation.set(0, a.heading, -a.turn * .35, 'YXZ');
      this.body.scale.setScalar(a.scale);
      this.body.updateMatrix();
      if (a.kind === 'gull') this.gull(t);
      else if (a.kind === 'butterfly') this.butterfly(t, a.tint);
      else this.fish(t, a.tint);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
