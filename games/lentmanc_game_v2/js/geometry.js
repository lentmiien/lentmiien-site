import * as T from 'three';
import { canopy, tuft } from './foliage.js';

export const tau = Math.PI * 2;
const axis = new T.Vector3(0, 1, 0);
const primitive = {
  sprig: new T.PlaneGeometry(1, 1).translate(0, 0.5, 0),
  box: new T.BoxGeometry(),
  stone: new T.DodecahedronGeometry(1, 0),
  gem: new T.OctahedronGeometry(),
  ball: new T.SphereGeometry(1, 14, 10),
  ring: new T.TorusGeometry(1, 0.09, 6, 28),
  wheel: new T.TorusGeometry(1, 0.16, 6, 18),
};
export async function textures() {
  const loader = new T.TextureLoader();
  const names = ['grass', 'trail', 'sky', 'bark', 'stone', 'wood', 'rock', 'roof'];
  return {
    leaves: canopy(),
    tufts: tuft(),
    ...Object.fromEntries(
      await Promise.all(
        names.map(async (name) => {
          const tex = await loader.loadAsync('assets/' + name + '.webp');
          tex.colorSpace = T.SRGBColorSpace;
          tex.wrapS = tex.wrapT = T.RepeatWrapping;
          tex.anisotropy = 2;
          return [name, tex];
        })
      )
    ),
  };
}

// One instanced draw for each primitive/material pair. Shared geometries belong
// to the renderer. Scene-specific batches and materials are disposed on travel.
export class Batch {
  constructor(maps) {
    this.maps = maps;
    this.groups = new Map();
    this.dummy = new T.Object3D();
  }
  put(shape, color, x, y, z, w, h, d, rotation, texture = '') {
    const key = shape + ':' + texture;
    if (!this.groups.has(key)) this.groups.set(key, { shape, texture, items: [] });
    const obj = this.dummy;
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    if (rotation?.isQuaternion) obj.quaternion.copy(rotation);
    else obj.rotation.set(...(rotation || [0, 0, 0]));
    obj.updateMatrix();
    this.groups.get(key).items.push([obj.matrix.clone(), new T.Color(color)]);
  }
  box(...args) {
    this.put('box', ...args);
  }
  rock(...args) {
    this.put('stone', ...args);
  }
  pole(color, x, y, z, r, h, t = 1, texture = '', rotation, sides = 8) {
    const key = 'tube' + t + '-' + sides;
    primitive[key] ||= new T.CylinderGeometry(t, 1, 1, sides);
    this.put(key, color, x, y, z, r, h, r, rotation, texture);
  }
  beam(color, a, b, r, tip = 1, texture = '') {
    const v = new T.Vector3(...a),
      dir = new T.Vector3(...b).sub(v);
    const mid = v.addScaledVector(dir, 0.5);
    this.pole(
      color,
      ...mid.toArray(),
      r,
      dir.length(),
      tip,
      texture,
      new T.Quaternion().setFromUnitVectors(axis, dir.normalize())
    );
  }
  finish(parent, shadow = true) {
    for (const { shape, texture, items } of this.groups.values()) {
      const material =
        texture === 'light'
          ? new T.MeshBasicMaterial()
          : new T.MeshLambertMaterial({ map: this.maps[texture] || null });
      if (shape === 'sprig') {
        material.side = T.DoubleSide;
        material.alphaTest = 0.26;
        material.alphaToCoverage = true;
        material.onBeforeCompile = (shader) => {
          shader.vertexShader = shader.vertexShader.replace(
            '#include <beginnormal_vertex>',
            '#include <beginnormal_vertex>\n objectNormal=normalize(vec3(0.,1.,.35));'
          );
          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <normal_fragment_begin>',
              '#include <normal_fragment_begin>\n if(!gl_FrontFacing) normal=-normal;'
            )
            .replace(
              '#include <map_fragment>',
              '#include <map_fragment>\n diffuseColor.rgb*=1./(.42+.58*diffuseColor.a);'
            );
        };
      }
      const geo = primitive[shape];
      geo.userData.shared = true;
      const mesh = new T.InstancedMesh(geo, material, items.length);
      items.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, color);
      });
      mesh.castShadow = shadow && texture !== 'light';
      mesh.receiveShadow = shadow;
      parent.add(mesh);
    }
  }
}

export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const item = new T.Mesh(geometry, material);
  item.position.set(x, y, z);
  parent.add(item);
  return item;
}
export function group(parent, x = 0, y = 0, z = 0) {
  const result = new T.Group();
  result.position.set(x, y, z);
  parent.add(result);
  return result;
}
export function release(parent) {
  parent.traverse((obj) => {
    if (obj.isSkinnedMesh) obj.skeleton.dispose();
    else if (obj.geometry && !obj.geometry.userData.shared) obj.geometry.dispose();
    if (obj.isInstancedMesh) obj.dispose();
    obj.material?.dispose();
  });
  parent.removeFromParent();
}
