import * as T from '../vendor/three.module.min.js';
import { randomSequence } from './geometry.js';
import { aimHeight } from './wildlife.js';
import { arrow } from './equipment.js';

const spell = new T.Mesh(new T.OctahedronGeometry(0.082), new T.MeshBasicMaterial({ color: 0xffc85c }));
const note = new T.Mesh(spell.geometry, new T.MeshBasicMaterial({ color: 0x79f2db }));

const up = new T.Vector3(0, 0, 1);
const normal = new T.Vector3();
const pivot = new T.Object3D();

function onGround(object, relief, x, z) {
  const y = relief.surface(x, z);
  object.position.set(x, y + 0.019, z);
  normal
    .set(
      relief.surface(x - 0.35, z) - relief.surface(x + 0.35, z),
      0.7,
      relief.surface(x, z - 0.35) - relief.surface(x, z + 0.35)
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
  const y = relief.surface(x, z);
  mesh.visible = true;
  mesh.position.set(x, y + 0.037, z);
  mesh.scale.set(r, 1, r);
  for (let j = 0; j < rim.count; j++) {
    const lift = j < rim.count / 2 ? 0 : mesh.userData.rise;
    rim.setY(j, relief.surface(x + rim.getX(j) * r, z + rim.getZ(j) * r) - y + lift);
  }
  rim.needsUpdate = true;
}

export function feedback(scene) {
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

  const chips = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.91,
      depthWrite: false,
      blending: T.AdditiveBlending
    }),
    160
  );
  chips.frustumCulled = false;
  scene.add(chips);
  const bursts = [],
    flights = [];

  // Cosmetic flight only. A server event has already resolved the damage.
  function contact(pose, source, target) {
    if (source.kind === 'animal') return 0.31;
    if (!target || !source.model.item || !['shoot', 'cast'].includes(pose)) {
      return { thrust: 0.31, guard: 0.19, cut: 0.38, strike: 0.24, drink: 0.35 }[pose] || 0.21;
    }
    const item = source.model.item;
    const archery = pose === 'shoot';
    const shot = archery ? arrow() : item.name === 'Chime' ? note.clone() : spell.clone();
    const release = archery ? 0.37 : 0.29;
    const length = source.model.root.position.distanceTo(target.model.root.position);
    const duration = 0.07 + Math.min(0.23, length * 0.022);
    if (flights.length < 16) {
      shot.visible = false;
      scene.add(shot);
      flights.push({
        shot,
        item,
        archery,
        target,
        age: -release,
        duration,
        to: new T.Vector3(),
        start: new T.Vector3()
      });
    }
    return release + duration;
  }

  function advance(dt) {
    for (let i = flights.length - 1; i >= 0; i--) {
      const f = flights[i];
      f.age += dt;
      if (f.age < 0) continue;
      if (f.age >= f.duration || !f.target.model.root.parent) {
        f.shot.removeFromParent();
        flights.splice(i, 1);
        continue;
      }
      if (!f.shot.visible) {
        f.shot.visible = true;
        f.item.getWorldPosition(f.start);
        if (!f.archery) f.start.y += 0.29;
      }
      f.to.copy(f.target.model.root.position);
      f.to.y += aimHeight(f.target.data.name);
      const k = f.age / f.duration;
      f.shot.position.lerpVectors(f.start, f.to, k);
      f.shot.position.y += 0.58 * k * (1 - k);
      f.shot.lookAt(f.to);
      if (f.archery) f.shot.translateZ(-0.72);
      else f.shot.scale.set(0.92, 0.92, 1.82);
    }
  }
  const random = randomSequence(4121);
  function emit(event, target, delay) {
    if (!target || !target.model.root.visible) return;
    const { action } = event;
    const point = target.model.root.position;
    const restored = action === 'drink' || action === 'heal';
    const magic = restored || ['cast', 'splash', 'guard'].includes(action);
    const colour = new T.Color(
      restored || !event.amount ? 0x72f7d3 : action === 'cast' ? 0xf38858 : magic ? 0x89d9ff : 0xffd888
    );
    const count = magic ? 20 : 8;
    const h = target.kind === 'animal' ? aimHeight(target.data.name) : target.height * 0.51;
    // A running target may travel several metres between the confirmed
    // action and the visible impact. Freeze one shared origin on contact.
    const hit = { point, origin: new T.Vector3(), h };
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const speed = 0.71 + random() * 0.96;
      bursts.push({
        hit,
        colour,
        dx: Math.sin(a) * speed,
        dz: Math.cos(a) * speed,
        dy: magic ? 0.81 + random() : random() * 2.25 - 0.68,
        age: -delay,
        duration: magic ? 0.51 : 0.29
      });
    }
    if (bursts.length > 160) bursts.splice(0, bursts.length - 160);
  }

  function update(dt, actors, relief, target, combat, still, elapsed) {
    advance(dt);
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
      pivot.scale.setScalar(
        a.data.name === 'Hollow Hart' || a.data.name === 'Copperback' ? 1.82 : a.kind === 'animal' ? 0.93 : 1.13
      );
      pivot.updateMatrix();
      shade.setMatrixAt(i++, pivot.matrix);
    }
    shade.count = i;
    shade.instanceMatrix.needsUpdate = true;
    circle.visible = !!(combat && target && !target.data.pulse);
    if (circle.visible) lay(circle, relief, target.model.root.position, target.height > 1.8 ? 1.41 : 0.88);

    let count = 0;
    for (let j = bursts.length - 1; j >= 0; j--) {
      const b = bursts[j];
      b.age += dt;
      if (b.age > b.duration) {
        bursts.splice(j, 1);
        continue;
      }
      if (b.age <= 0) continue;
      const t = b.age,
        s = 0.044 * (1 - t / b.duration);
      const hit = b.hit;
      if (hit.point) {
        hit.origin.copy(hit.point);
        hit.origin.y += hit.h;
        hit.point = null;
      }
      pivot.position.copy(hit.origin);
      pivot.position.x += b.dx * t;
      pivot.position.z += b.dz * t;
      pivot.position.y += b.dy * t - t * t;
      pivot.rotation.set(t * 6, b.dx * 2, b.dz * t);
      pivot.scale.set(s, s * 1.82, s);
      pivot.updateMatrix();
      chips.setMatrixAt(count, pivot.matrix);
      chips.setColorAt(count++, b.colour);
    }
    chips.count = count;
    chips.instanceMatrix.needsUpdate = true;
    if (chips.instanceColor) chips.instanceColor.needsUpdate = true;
  }

  function clear() {
    bursts.length = 0;
    for (const { shot } of flights) shot.removeFromParent();
    flights.length = 0;
  }
  return { emit, contact, update, clear };
}
