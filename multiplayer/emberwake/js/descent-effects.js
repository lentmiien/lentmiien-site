import * as THREE from '../vendor/three.module.min.js';
import { eye, plaque, threshold } from './circuit-effects.js';

const D = window.EWData;
const gold = '#ffcf75', turquoise = '#7bffea';

// Keep the eye from the hub inside the guardian's hit box. Three orbits
// enclose it while the Sun Eater is alive. All open together on its death.
export function devourerShield(group) {
  const pupil = eye();
  pupil.scale.setScalar(.036);
  pupil.position.set(0, .54, -.495);
  group.add(pupil);
  const hoops = new THREE.Group();
  hoops.position.y = .54;
  const material = new THREE.MeshBasicMaterial({ color: turquoise, transparent: true, opacity: .73 });
  const geometry = new THREE.TorusGeometry(.84, .015, 5, 60);
  for (let i = 0; i < 3; i++) hoops.add(new THREE.Mesh(geometry, material));
  group.add(hoops);
  group.userData.shield = (time, exposed, stage, opacity) => {
    pupil.visible = opacity > .5;
    pupil.material.uniforms.time.value = time * stage;
    hoops.visible = !exposed;
    material.opacity = opacity * (.65 + .2 * Math.sin(time * 4));
    for (const [i, hoop] of hoops.children.entries()) {
      const turn = time * (.6 + stage * .2) + 2 * Math.PI * i / 3;
      hoop.rotation.set(.86 * Math.sin(turn), .86 * Math.cos(turn), turn);
    }
  };
}

export class DescentEffects {
  constructor(scene, world) {
    const sign = (name, x, y, z, width, color) => {
      const label = plaque(name, color);
      label.scale.set(width, width * 3 / 16, 1);
      label.position.set(x + .5, y, z + .5);
      scene.add(label);
      return label;
    };
    if (world.realm === 'ruin') {
      const [exit, vault] = world.gates;
      sign('ORRERY', exit.x, 30, exit.z, 6, turquoise);
      sign('DAWN VAULT', vault.x, 25.6, vault.z, 4, gold);
      this.clock = { value: 0 };
      this.vault = new THREE.Mesh(new THREE.CircleGeometry(1, 40), threshold(false, this.clock));
      this.vault.position.set(vault.x + .5, 23.6, vault.z + .5);
      scene.add(this.vault);
    } else if (world.realm === 'treasury') {
      for (const cache of world.wayCaches) sign(cache.name, cache.x, 24, cache.z, 3.8, gold);
    } else {
      for (const gate of world.gates) sign(gate.name, gate.x, 30, gate.z, 6, gate.future ? gold : turquoise);
      const { x, y, z } = D.descent.assay;
      sign('ASSAY', x, y + 2, z, 1.8, gold);
      const crystal = new THREE.OctahedronGeometry(.28), facet = new THREE.MeshBasicMaterial({ color: gold });
      const glow = new THREE.MeshBasicMaterial({ color: turquoise });
      const basalt = new THREE.MeshLambertMaterial({ color: '#413952' });
      this.geodes = D.descent.seams.map(([x, z]) => {
        const cluster = new THREE.Group();
        cluster.position.set(x + .5, 22.5, z + .5);
        const main = new THREE.Mesh(crystal, facet);
        main.scale.y = 1.55;
        cluster.add(main);
        for (const side of [-1, 1]) {
          const chip = new THREE.Mesh(crystal, glow);
          chip.position.set(side * .33, -.18, .14);
          chip.rotation.z = -side * .68;
          chip.scale.set(.4, .88, .4);
          cluster.add(chip);
        }
        // Cover the spent vein while preserving the real voxel as the target.
        const spent = new THREE.Mesh(new THREE.BoxGeometry(1.005, 1.005, 1.005), basalt);
        spent.position.set(x + .5, 21.5, z + .5);
        scene.add(cluster, spent);
        return { cluster, spent, key: [x, 21, z].join(',') };
      });
    }
  }
  render({ time, quest, expedition }) {
    if (this.vault) {
      this.clock.value = time;
      this.vault.material.uniforms.unlocked.value = quest.circuit.vault;
    }
    for (const { cluster, spent, key } of this.geodes || []) {
      spent.visible = expedition.seams[key] > time;
      cluster.visible = !spent.visible;
      cluster.rotation.y = time * 1.7;
      cluster.position.y = 22.57 + .07 * Math.sin(time * 3);
    }
  }
}
