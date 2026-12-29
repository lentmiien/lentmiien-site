import * as THREE from '../vendor/three.module.min.js';

// A local display, like the keyboard in the Delta. It reflects replicated
// poses and voxel edits only. No extra messages, timers or persistent state.
export class OrreryLights {
  constructor(scene, world) {
    this.world = world;
    this.stage = world.wayCaches.at(-1);
    this.tile = window.EWData.ids[world.realm + 'Tile'];
    const { colors } = window.EWData.orrery.routes[world.realm];
    this.inks = [colors[3], colors[4], '#fff6d6'].map(hex => new THREE.Color(hex));
    this.lights = new THREE.InstancedMesh(new THREE.BoxGeometry(),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: .86, depthWrite: false }), 320);
    this.lights.frustumCulled = false;
    this.piece = new THREE.Object3D();
    scene.add(this.lights);
  }
  onStage(p) {
    const { x, z } = this.stage;
    return p.boat == null && Math.abs(p.y - 21) < .14 &&
      Math.hypot(p.x - x - .5, p.z - z - 8.5) < 5 &&
      this.world.get(p.x, 20, p.z) === this.tile;
  }
  render({ player, time, quest }, peers = []) {
    const { stage, world, lights, piece, inks } = this;
    const distance = site => Math.hypot(player.x - site.x, player.z - site.z);
    lights.count = 0;
    const put = (x, y, z, w, h, color, angle = 0) => {
      piece.position.set(x + .5, y, z + .5);
      piece.scale.set(w, h, w);
      piece.rotation.set(0, time, angle);
      piece.updateMatrix();
      lights.setMatrixAt(lights.count, piece.matrix);
      lights.setColorAt(lights.count++, inks[color]);
    };
    if (world.realm === 'veil') {
      for (const site of world.wayCaches) {
        if (distance(site) > 78 || quest.finds.includes(site.id)) continue;
        const [x, y, z] = site.chest;
        for (let i = 0; i < 16; i++) {
          const a = i * .7 + time, h = (i * 2 + time * 4) % 32;
          put(x + Math.sin(a), y + h, z + Math.cos(a), .18, .68, i % 3);
        }
      }
    }
    if (distance(stage) < 84) {
      const crew = Number(this.onStage(player)) + peers.filter(p => this.onStage(p)).length;
      const n = crew ? 144 + 12 * crew : 40;
      const s = crew ? 1 + crew * .09 : .65;
      for (let i = 0; i < n; i++) {
        const t = i / n, a = time + 2 * Math.PI * t;
        const u = 2 * t - 1, orbit = 9 * s;
        const x = stage.x, y = 37, z = stage.z + 3;
        switch (world.realm) {
          case 'rime': {
            // Two curtains of aurora hanging above the winter star.
            const phase = a * 3 - 2 * time;
            put(x + 22 * u, 51 + 3 * Math.sin(phase), z + 3 * Math.cos(phase),
              .24, (4 + 4 * Math.cos(phase * 2)) * s + 1, i % 2, .08);
            break;
          }
          case 'wisp': {
            const flight = 3 * a + time * .3;
            put(x + orbit * Math.sin(flight), y + .48 * orbit * Math.sin(2 * flight),
              z + 2 * Math.cos(a), .18, .34, i % 3, flight);
            break;
          }
          case 'cairn': {
            const tier = i % 4, r = orbit * (1.3 - tier * .16);
            put(x + r * Math.sin(a), 25 + tier * 7 + Math.sin(time * 2 + tier),
              z + r * Math.cos(a), .48, .46, tier % 3, a);
            break;
          }
          case 'silk':
            put(x + u * 16, y + orbit * Math.sin(4 * a + (i % 2) * Math.PI),
              z + Math.cos(4 * a), .21, .28, i % 2, a);
            break;
          case 'gale': {
            const h = (40 * t + time * 6) % 40;
            put(x + Math.sin(a * 5) * h * .32 * s, 22 + h, z + Math.cos(a * 5) * h * .28,
              .17, 1.7, i % 3, Math.cos(a * 5));
            break;
          }
          case 'rust': {
            const r = orbit + (i % 6 < 3 ? 1.2 : 0);
            put(x + r * Math.sin(a), y + r * Math.cos(a), z, .36, 1.3, i % 6 < 3 ? 1 : 2, -a);
            break;
          }
          case 'veil':
            for (const sign of [-1, 1]) {
              // Cap the paired arcs so even a full party fits the single batch.
              if (i % 2) continue;
              put(x + u * 15, y + sign * (1 - u * u) * (orbit + Math.sin(time * 2)),
                z, .32, .37, i % 3, u);
            }
            break;
          case 'void': {
            const tilt = i % 2 ? 1 : -1;
            put(x + orbit * Math.cos(a), y + .48 * orbit * Math.sin(a) * tilt,
              z + orbit * Math.sin(a), .34, .65, i % 3, a);
            break;
          }
          case 'thorn': {
            const r = orbit * (.95 + .3 * Math.cos(5 * a));
            put(x + r * Math.sin(a), y + r * Math.cos(a), z + Math.cos(5 * a), .33, .55, i % 3, -a);
            break;
          }
        }
      }
    }
    lights.visible = lights.count > 0;
    if (lights.visible) {
      lights.instanceMatrix.needsUpdate = true;
      lights.instanceColor.needsUpdate = true;
    }
  }
}
