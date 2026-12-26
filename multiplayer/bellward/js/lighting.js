import * as T from '../vendor/three.module.min.js';
import './field.js';
import { heavens, mountains } from './horizon.js';

const openGround = new T.Color(0xb7aaa1);
const forestGround = new T.Color(0x99856b);
const openAir = new T.Color(0xb1c4db);
const forestAir = new T.Color(0x97afb2);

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
  let indoor = false,
    court = false,
    rise = false;
  function canopy(t) {
    sun.intensity = T.MathUtils.lerp(3.04, 2.31, t);
    light.intensity = T.MathUtils.lerp(1.52, 1.44, t);
    light.groundColor.lerpColors(openGround, forestGround, t);
    scene.fog.color.lerpColors(openAir, forestAir, t);
    scene.fog.density = T.MathUtils.lerp(0.00272, 0.0112, t);
  }
  const peaks = mountains(maps);
  scene.add(sun, sun.target, light, heavens(maps.sky), peaks);
  let coast;
  function shore(t) {
    sun.intensity = T.MathUtils.lerp(2.48, 3.04, t);
    light.intensity = T.MathUtils.lerp(1.57, 1.52, t);
    light.groundColor.setHex(0x90acbf).lerp(openGround, t);
    scene.fog.color.setHex(0xb1c8d3).lerp(openAir, t);
    scene.fog.density = T.MathUtils.lerp(0.00312, 0.00272, t);
  }
  return {
    setField(id) {
      last = -Infinity;
      coast = null;
      court = id === 'court';
      indoor = id === 'room' || court;
      rise = id === 'rise';
      if (indoor) {
        sun.intensity = 2.65;
        light.intensity = court ? 1.57 : 1.34;
        light.groundColor.setHex(0xc29579);
        scene.fog = new T.FogExp2(0xd6d6d8, 0.008);
        return;
      }
      // Bearing to the cleft between the Twin Needles on the outer band.
      const { project, landmarks, northRoad } = globalThis.BellwardField;
      const [u, v] = project(id, landmarks.needles);
      peaks.rotation.y = 0.052 - Math.atan2(u, -v);
      if (id === 'mere' || northRoad(id)) {
        coast = id;
        scene.fog = new T.FogExp2();
        shore(globalThis.BellwardField.dryLand(id, 0));
        return;
      }
      if (id === 'stair') {
        sun.intensity = 3;
        light.intensity = 1.38;
        light.groundColor.setHex(0xc68d69);
        scene.fog = new T.FogExp2(0xdac5b0, 0.004);
        return;
      }
      scene.fog = new T.FogExp2();
      canopy(id === 'wood' || id === 'nest' ? 1 : 0);
    },
    follow(x, y, z, now = performance.now(), active = false) {
      if (coast) shore(globalThis.BellwardField.dryLand(coast, z));
      if (rise) canopy(globalThis.BellwardField.woodland(z));
      if (!renderer.shadowMap.enabled && last !== -Infinity) return;
      // Keep the sun aligned through running and combat. A stationary
      // observer can update the shadows of idle characters at about 20 Hz.
      if (!active && now - last < 49) return;
      last = now;
      renderer.shadowMap.needsUpdate = true;
      sun.target.position.set(x, y, z);
      if (court) sun.position.set(x + 26, y + 19, z + 11);
      else if (indoor) sun.position.set(x + 8, y + 16, z - 34);
      else sun.position.set(x + 27, y + 32, z + 15);
    }
  };
}
