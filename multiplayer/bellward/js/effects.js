import * as T from '../vendor/three.module.min.js';
import { strikes } from './strikes.js';

const up = new T.Vector3(0, 0, 1);
const normal = new T.Vector3();
const pivot = new T.Object3D();
const footprints = {
  'The White Bough': 2.52,
  'Briar hind': 2,
  Ironback: 2,
  Cinderback: 2.2,
  'Hollow Hart': 1.82,
  'Old Bellwether': 1.9,
  Copperback: 1.82,
  'Sedge crab': 1.4,
  'Tor ram': 1.4
};

// Keep contact shadows and targeting rings visible on the shallow flats.
const visibleSurface = (relief, x, z) => Math.max(relief.water ?? -Infinity, relief.surface(x, z));

function onGround(object, relief, x, z) {
  const y = visibleSurface(relief, x, z);
  object.position.set(x, y + 0.019, z);
  normal
    .set(
      visibleSurface(relief, x - 0.35, z) - visibleSurface(relief, x + 0.35, z),
      0.7,
      visibleSurface(relief, x, z - 0.35) - visibleSurface(relief, x, z + 0.35)
    )
    .normalize();
  object.quaternion.setFromUnitVectors(up, normal);
}

function shadowTexture() {
  const tex = document.createElement('canvas');
  tex.width = tex.height = 64;
  const ctx = tex.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(8,5,3,0.69)');
  gradient.addColorStop(0.45, 'rgba(18,16,14,0.31)');
  gradient.addColorStop(1, 'rgba(30,24,22,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(tex);
}

function ring(inner, color, opacity, rise = 0) {
  const geometry = new T.RingGeometry(inner, 1, 72);
  geometry.rotateX(-Math.PI / 2);
  const rim = geometry.getAttribute('position');
  rim.setUsage(T.DynamicDrawUsage);
  if (rise) {
    const colors = [];
    for (let i = 0; i < rim.count; i++) colors.push(1, 1, 1, i < rim.count / 2 ? 1 : 0);
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 4));
  }
  const mesh = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      side: T.DoubleSide,
      vertexColors: !!rise
    })
  );
  mesh.material.forceSinglePass = true;
  mesh.visible = false;
  mesh.userData.rise = rise;
  return mesh;
}

// A flat disc disappears into a curved hillside. Sample the same triangles
// as the feet along both edges and raise the outer edge for the warning glow.
function lay(mesh, relief, { x, z }, r) {
  const rim = mesh.geometry.getAttribute('position');
  const y = visibleSurface(relief, x, z);
  mesh.visible = true;
  mesh.position.set(x, y + 0.037, z);
  mesh.scale.set(r, 1, r);
  for (let j = 0; j < rim.count; j++) {
    const lift = j < rim.count / 2 ? 0 : mesh.userData.rise;
    rim.setY(j, visibleSurface(relief, x + rim.getX(j) * r, z + rim.getZ(j) * r) - y + lift);
  }
  rim.needsUpdate = true;
}

export function feedback(scene, camera) {
  const shade = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: shadowTexture(),
      transparent: true,
      depthWrite: false
    }),
    48
  );
  shade.frustumCulled = false;
  const circle = ring(0.94, 0xf1d193, 0.8);
  const boundary = ring(0.958, 0xffcf66, 0.95);
  const glow = ring(0.975, 0xffb131, 0.63, 0.48);
  const wave = ring(0.956, 0xffe494, 0.78);
  scene.add(shade, circle, boundary, glow, wave);

  const hits = strikes(scene, camera);

  function update(dt, actors, relief, target, combat, still, elapsed, low) {
    if (!still) hits.update(dt, low);
    boundary.visible = glow.visible = wave.visible = false;
    let i = 0;
    for (const a of actors.values()) {
      const mesh = a.model.root;
      if (!mesh.visible || i >= 48 || a.retired) continue;
      const p = mesh.position;
      const pulse = a.data.pulse;
      if (pulse) {
        const k = 1 - T.MathUtils.clamp((pulse.ms - elapsed) / pulse.duration, 0, 1);
        lay(boundary, relief, a.data, pulse.radius);
        lay(glow, relief, a.data, pulse.radius);
        if (!still) lay(wave, relief, a.data, pulse.radius * (0.17 + 0.83 * k));
      }
      onGround(pivot, relief, p.x, p.z);
      pivot.scale.setScalar(a.kind === 'animal' ? (footprints[a.data.name] ?? 0.93) : 1.13);
      pivot.updateMatrix();
      shade.setMatrixAt(i++, pivot.matrix);
    }
    shade.count = i;
    shade.instanceMatrix.needsUpdate = true;
    circle.visible = !!(combat && target && !target.data.pulse);
    if (circle.visible) lay(circle, relief, target.model.root.position, target.height > 1.8 ? 1.41 : 0.88);
  }
  return { contact: hits.contact, update, clear: hits.clear };
}
