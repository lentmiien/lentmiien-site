// Shared mesh builders. One draw per batch rather than one draw per buckle or branch.
import * as T from '../vendor/three.module.min.js';
import { mergeGeometries } from './lib/three-addons.min.js';

const up = new T.Vector3(0, 1, 0);
const colour = new T.Color();

export function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export class Parts {
  geometries = [];

  add(geo, tint, x = 0, y = 0, z = 0, rotation) {
    if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i));
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv)
      geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    if (!geo.attributes.color) {
      const rgb = new Float32Array(geo.attributes.position.count * 3);
      colour.set(tint);
      for (let i = 0; i < rgb.length; i += 3) colour.toArray(rgb, i);
      geo.setAttribute('color', new T.BufferAttribute(rgb, 3));
    }
    if (rotation) geo.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...rotation)));
    geo.translate(x, y, z);
    this.geometries.push(geo);
    return geo;
  }

  box(tint, x, y, z, w, h, d, rotation) {
    return this.add(new T.BoxGeometry(w, h, d), tint, x, y, z, rotation);
  }

  beam(tint, from, to, radius, tip = radius, sides = 7) {
    const a = new T.Vector3(...from);
    const b = new T.Vector3(...to);
    const delta = b.clone().sub(a);
    const geo = new T.CylinderGeometry(tip, radius, delta.length(), sides);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, delta.normalize()));
    return this.add(geo, tint, ...a.lerp(b, 0.5).toArray());
  }

  finish(material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 })) {
    const mesh = new T.Mesh(mergeGeometries(this.geometries), material);
    this.geometries.length = 0;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

// A gridded sheet with predictable UVs. Point callbacks return [x,y,z,colour].
export function sheet(cols, rows, point) {
  const count = (cols + 1) * (rows + 1);
  const positions = new Float32Array(count * 3),
    colors = new Float32Array(count * 3),
    uv = new Float32Array(count * 2);
  const indices = count > 65535 ? new Uint32Array(cols * rows * 6) : new Uint16Array(cols * rows * 6);
  let vertex = 0,
    triangle = 0;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const u = i / cols,
        v = j / rows;
      const [x, y, z, tint = 0xffffff] = point(u, v, i, j);
      positions[vertex * 3] = x;
      positions[vertex * 3 + 1] = y;
      positions[vertex * 3 + 2] = z;
      colour.set(tint).toArray(colors, vertex * 3);
      uv[vertex * 2] = u;
      uv[vertex * 2 + 1] = v;
      vertex++;
      if (j && i) {
        const a = j * (cols + 1) + i,
          b = a - cols - 1;
        indices[triangle++] = b - 1;
        indices[triangle++] = b;
        indices[triangle++] = a;
        indices[triangle++] = b - 1;
        indices[triangle++] = a;
        indices[triangle++] = a - 1;
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
  geo.setAttribute('color', new T.BufferAttribute(colors, 3));
  geo.setIndex(new T.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

// Batches of upright or inclined cutouts, including their baked foliage normal.
export class Cards {
  xyz = [];
  uv = [];
  colors = [];
  normals = [];
  index = [];
  append(base, tip, width, bottom, top, normal) {
    const i = this.xyz.length / 3;
    for (const [x, y, z] of [base, tip]) {
      for (const sign of [-1, 1]) {
        this.xyz.push(x + sign * width[0], y + sign * width[1], z + sign * width[2]);
        this.normals.push(...normal);
      }
    }
    this.uv.push(0, 0, 1, 0, 0, 1, 1, 1);
    for (const tint of [bottom, bottom, top, top]) colour.set(tint).toArray(this.colors, this.colors.length);
    this.index.push(i, i + 1, i + 3, i, i + 3, i + 2);
  }

  build() {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    geo.setIndex(this.index);
    return geo;
  }
}

// Divide static scenery once, when a field loads. Each cell keeps a shared
// material and gets its own bounds for both camera and shadow culling.
export function cells(objects, width, sample = (item) => item) {
  const batches = new Map();
  for (const object of objects) {
    const { x, z } = sample(object);
    const key = Math.round(x / width) + ',' + Math.round(z / width);
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(object);
  }
  return batches.values();
}

export function instances(group, geo, mat, objects, shadow = true) {
  if (!objects.length) return;
  const mesh = new T.InstancedMesh(geo, mat, objects.length);
  const pivot = new T.Object3D();
  for (const [i, o] of objects.entries()) {
    pivot.rotation.set(o.pitch || 0, o.angle || 0, o.roll || 0);
    pivot.position.set(o.x, o.y, o.z);
    pivot.scale.set(o.w, o.h, o.d ?? o.w);
    pivot.updateMatrix();
    mesh.setMatrixAt(i, pivot.matrix);
    if (o.tint) mesh.setColorAt(i, o.tint);
  }
  mesh.castShadow = mesh.receiveShadow = shadow;
  group.add(mesh);
  return mesh;
}

// Split a large gridded sheet into independently culled patches. Only the
// index lists change. The patches share normals, positions, colour and UVs,
// so light and texture stay continuous across every join.
export function patches(geometry, material, columns, rows, across, down) {
  const source = geometry.index.array;
  const points = geometry.getAttribute('position');
  const bands = source.length / (6 * columns * rows);
  const group = new T.Group();
  const point = new T.Vector3();
  for (let y = 0; y < down; y++)
    for (let x = 0; x < across; x++) {
      const left = Math.floor((x * columns) / across);
      const right = Math.floor(((x + 1) * columns) / across);
      const top = Math.floor((y * rows) / down);
      const bottom = Math.floor(((y + 1) * rows) / down);
      const part = new T.BufferGeometry();
      for (const [key, attribute] of Object.entries(geometry.attributes)) part.setAttribute(key, attribute);
      const index = new source.constructor((right - left) * (bottom - top) * 6 * bands);
      const bounds = new T.Box3();
      let offset = 0;
      for (let b = 0; b < bands; b++) {
        for (let j = top; j <= bottom; j++) {
          const row = b * (rows + 1) + j;
          for (let i = left; i <= right; i++) {
            bounds.expandByPoint(point.fromBufferAttribute(points, row * (columns + 1) + i));
          }
          if (j === bottom) continue;
          const start = ((b * rows + j) * columns + left) * 6;
          const strip = source.subarray(start, start + (right - left) * 6);
          index.set(strip, offset);
          offset += strip.length;
        }
      }
      part.setIndex(new T.BufferAttribute(index, 1));
      part.boundingBox = bounds;
      part.boundingSphere = bounds.getBoundingSphere(new T.Sphere());
      group.add(new T.Mesh(part, material));
    }
  return group;
}
