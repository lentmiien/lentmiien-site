import * as T from '../vendor/three.module.min.js';
import { heavens, mountains } from './horizon.js';

export function lightWorld(renderer, scene, maps) {
  const sun = new T.DirectionalLight(0xffe9ca, 2.95);
  const light = new T.HemisphereLight(0xdbe9ff, 0xb7aaa1, 1.47);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.00036;
  sun.shadow.normalBias = 0.027;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 0.3, far: 85 });
  sun.shadow.camera.updateProjectionMatrix();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  let last = -Infinity;
  scene.background = new T.Color(0xcccfdc);
  let indoor = false;
  scene.add(sun, sun.target, light, heavens(maps.sky), mountains(maps));
  return {
    setField(id) {
      last = -Infinity;
      indoor = id === 'room';
      if (indoor) {
        sun.intensity = 2.65;
        light.intensity = 1.34;
        light.groundColor.setHex(0xc29579);
        scene.fog = new T.FogExp2(0xd6d6d8, 0.008);
        return;
      }
      if (id === 'mere' || id === 'stair') {
        const cold = id === 'mere';
        sun.intensity = cold ? 2.38 : 3;
        light.intensity = cold ? 1.57 : 1.38;
        light.groundColor.setHex(cold ? 0x90acbf : 0xc68d69);
        scene.fog = new T.FogExp2(cold ? 0xb1c8d3 : 0xdac5b0, cold ? 0.006 : 0.004);
        return;
      }
      const forest = id === 'wood';
      sun.intensity = forest ? 2.31 : 3.04;
      light.intensity = forest ? 1.44 : 1.52;
      light.groundColor.setHex(forest ? 0x99856b : 0xb7aaa1);
      scene.fog = new T.FogExp2(forest ? 0x97afb2 : 0xb1c4db, forest ? 0.0112 : 0.00272);
    },
    follow(x, y, z, now = performance.now(), active = false) {
      if (!renderer.shadowMap.enabled) return;
      // Keep the sun aligned through running and combat. A stationary
      // observer can update the shadows of idle characters at about 20 Hz.
      if (!active && now - last < 49) return;
      last = now;
      renderer.shadowMap.needsUpdate = true;
      sun.target.position.set(x, y, z);
      if (indoor) sun.position.set(x + 8, y + 16, z - 34);
      else sun.position.set(x + 27, y + 32, z + 15);
    }
  };
}
