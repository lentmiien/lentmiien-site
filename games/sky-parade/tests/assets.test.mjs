import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createPlane } from '../js/plane.mjs';
import { createGoodie } from '../js/goodies.mjs';
import { createCourse } from '../js/courses.mjs';
import { createWorld } from '../js/world.mjs';
import { STAGES, PLANES } from '../js/progress.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

function checkArt(root) {
  let meshes = 0;
  root.updateMatrixWorld();
  root.traverse(node => {
    if (!node.isMesh) return;
    meshes++;
    if (node.isInstancedMesh) node.computeBoundingSphere();
    else node.geometry.computeBoundingSphere();
    const sphere = node.isInstancedMesh ? node.boundingSphere : node.geometry.boundingSphere;
    assert.ok(Number.isFinite(sphere.radius) && sphere.radius > 0);
    assert.ok(node.matrixWorld.elements.every(Number.isFinite));
  });
  assert.ok(meshes > 0 && meshes < 40);
}

test('each world and collectible has finite geometry with bounded draw calls', () => {
  for (const { id } of STAGES) {
    const world = createWorld(id, createCourse(id).route);
    world.update(30);
    checkArt(world.root);
  }
  for (const kind of ['star', 'balloon', 'ring', 'gem', 'boost', 'magnet', 'double', 'finish']) {
    checkArt(createGoodie(kind));
  }
  assert.throws(() => createGoodie('unknown'), RangeError);
});

test('power-ups appear on every plane and clear when the effect ends', () => {
  for (const { id } of PLANES) {
    const plane = createPlane(id, '#44eaff');
    const count = () => {
      let n = 0;
      plane.root.traverseVisible(node => { if (node.isMesh) n++; });
      return n;
    };
    const base = count();
    plane.update(1, { boost: 5, double: 5, magnet: 5 });
    assert.equal(count(), base + (id === 'comet' ? 2 : 4));
    checkArt(plane.root);
    plane.update(8);
    assert.equal(count(), base);
  }
});

test('the standalone game uses local assets, safe text and the reviewed Three.js build', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /(?:href|src)="(?:https?:|\/)|\son\w+=/i);
  for (const name of readdirSync(new URL('../js/', import.meta.url))) {
    const source = read('js/' + name);
    assert.doesNotMatch(source, /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|eval|innerHTML|outerHTML|document\.cookie)\b/);
    assert.doesNotMatch(source, /from ['"](?:https?:|\/)/);
  }
  for (const line of read('vendor/SHA256SUMS').trim().split('\n')) {
    const [hash, name] = line.split(/\s+/);
    assert.equal(createHash('sha256').update(read('vendor/' + name)).digest('hex'), hash);
  }
});
