import * as THREE from '../vendor/three.module.min.js';

// All positions come from the generated survey. These effects never edit a
// chunk or decide whether a launch, a tuning or an item claim succeeded.
export class HighwaterEffects {
  constructor(scene, game) {
    this.game = game;
    this.world = game.world;
    this.reef = this.world.realm === 'deep';
    const aerie = this.world.realm === 'spire', ink = this.world.realm === 'ink';
    this.afterglowColors = aerie ? [0xffc766, 0xfff8d4] : ink ? [0xc092ff, 0x72ffda] : null;
    this.sparks = this.world.realm === 'cap' ? [0x9affce, 0xffee74] :
      this.world.realm === 'bone' ? [0xffac52, 0xfffacb] : null;
    this.danger = new THREE.Color('#e7458c');
    this.particle = new THREE.Object3D();
    this.tint = new THREE.Color();
    const capacity = 300 + 48 * (this.world.survey?.lifts?.length || 0) + 16 * this.world.springs.length + 24 * this.world.trials.length;
    this.motes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: .83, depthWrite: false }), capacity);
    this.motes.frustumCulled = false;
    this.motes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.motes);

    const loader = new THREE.TextureLoader();
    const disk = new THREE.CircleGeometry(.77, 32);
    const halo = new THREE.RingGeometry(.74, .79, 12);
    const face = new THREE.PlaneGeometry(1.45, 1.45);
    const legends = this.afterglowColors ? window.EWData.afterglowLegends : window.EWData.legends;
    this.gallery = this.world.exhibits.map((site, i) => {
      const id = legends[i];
      const map = loader.load('assets/icons/' + id + '.svg');
      map.colorSpace = THREE.SRGBColorSpace;
      const group = new THREE.Group();
      const backing = new THREE.Mesh(disk, new THREE.MeshBasicMaterial({ color: '#192039' }));
      const orbit = new THREE.Mesh(halo, new THREE.MeshBasicMaterial({ color: window.EWData.items[id].color }));
      const icon = new THREE.Mesh(face, new THREE.MeshBasicMaterial({ map, transparent: true }));
      backing.position.z = -.02;
      icon.position.z = .02;
      group.add(backing, orbit, icon);
      group.position.set(site.x + .5, site.y + 2, site.z + .5);
      scene.add(group);
      return { group, orbit, site };
    });
  }
  light(time, sky, ambient) {
    if (!this.reef) return;
    const beat = time % 12;
    this.warning = beat >= 9;
    const strength = this.warning ? (beat - 9) / 3 : Math.max(0, 1 - beat * 2);
    sky.lerp(this.danger, strength * .66);
    ambient.color.set('#c2fffa').lerp(this.danger, strength * .55);
    ambient.groundColor.set('#74eacc').lerp(this.danger, strength);
  }
  mote(color, x, y, z, size, angle, stretch) {
    const part = this.particle;
    part.position.set(x, y, z);
    part.scale.set(size, size * stretch, size * .58);
    part.rotation.set(angle * .5, angle, angle * .7);
    part.updateMatrix();
    const index = this.motes.count++;
    this.motes.setMatrixAt(index, part.matrix);
    this.motes.setColorAt(index, this.tint.setHex(color));
  }
  render(state, camera) {
    const p = state.player, t = state.time;
    const visible = site => Math.hypot(site.x - p.x, site.z - p.z) < state.settings.view * 16 - 4;
    this.gallery.forEach(({ group, orbit, site }, i) => {
      group.visible = visible(site);
      if (!group.visible) return;
      group.quaternion.copy(camera.quaternion);
      group.position.y = site.y + 2 + .09 * Math.sin(t * 2 + i);
      orbit.rotation.z = t * .3 + i;
    });

    // Repeat a fixed volume in world space so turning never drags the spores
    // or falling petals along with the player. All motes share one draw call.
    this.motes.count = 0;
    const wrap = (n, center, span) => n - span * Math.round((n - center) / span);
    for (let i = 0; i < 300; i++) {
      const a = t + i * 7.7;
      const wind = this.world.realm === 'spire' ? t * 3.2 : this.world.realm === 'bone' ? t * 5 : 0;
      const x = wrap(wind + i * 17.591 + 1.6 * Math.sin(a * .7), p.x, 46);
      const y = wrap(i * 3.137 + t * (this.reef || this.afterglowColors || this.sparks ? .52 : -1.1), p.y, 24);
      const z = wrap(i * 26.23 + Math.cos(a), p.z, 46);
      const size = .014 + .032 * (.5 + .5 * Math.cos(a));
      if (this.sparks) {
        this.mote(this.sparks[i % 2], x, y, z, size * 1.7, a, this.world.realm === 'cap' ? 1 : 2);
        continue;
      }
      const tint = this.afterglowColors ? this.afterglowColors[i % 2] :
        this.reef ? (this.warning ? 0xff72ba : 0x61ffde) : (i % 2 ? 0xff9fa7 : 0xffefd1);
      this.mote(tint, x, y, z, size, a, this.reef ? 1 : 2.2);
    }
    for (const lift of this.world.survey?.lifts || []) {
      if (!visible(lift)) continue;
      for (let i = 0; i < 48; i++) {
        const h = lift.h - lift.base + 4;
        const a = i * 2.4 + t;
        const y = lift.base + 1 + (i * h / 48 + 5 * t) % h;
        this.mote(i % 3 ? 0xffd852 : 0x6effeb, lift.x + Math.sin(a), y, lift.z + Math.cos(a), .09, 0, 3);
      }
    }
    for (const site of this.world.springs) {
      if (!visible(site)) continue;
      for (let i = 0; i < 16; i++) {
        const h = (i * .37 + t * .48) % 1, a = i * 2.4 + t * 2;
        this.mote(i % 2 ? 0xffcb6b : 0xff77a0, site.x + .5 + .8 * Math.cos(a),
          site.y + 1 + h * 4, site.z + .5 + .8 * Math.sin(a), .115 * (1 - h), a, 2.6);
      }
    }
    for (const [n, site] of this.world.trials.entries()) {
      if (!visible(site)) continue;
      const done = n < state.quest.tuning[this.world.realm];
      const ready = n === state.quest.tuning[this.world.realm] && (!this.reef || this.game.tuningWindow());
      for (let i = 0; i < 24; i++) {
        const a = i * Math.PI / 12 + t;
        this.mote(done ? 0x70ffca : ready ? 0xffebb3 : 0xff8d8f,
          site.x + .5 + .82 * Math.cos(a), site.y + 1.6 + .27 * Math.sin(a * 3 + t * 2),
          site.z + .5 + .82 * Math.sin(a), ready ? .105 : .066, a, 1.5);
      }
    }
    this.motes.instanceMatrix.needsUpdate = true;
    this.motes.instanceColor.needsUpdate = true;
  }
}
