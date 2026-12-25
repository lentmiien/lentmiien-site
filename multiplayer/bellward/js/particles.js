import * as T from '../vendor/three.module.min.js';

// All spells share the same small masks. Draw camera-facing light, solid sparks,
// swept edges and level rings in four batches, independent of party size.
function mask(draw, size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.translate(size / 2, size / 2);
  ctx.scale(size / 2, size / 2);
  ctx.fillStyle = ctx.strokeStyle = 'white';
  draw(ctx);
  return new T.CanvasTexture(canvas);
}

function glow(ctx) {
  const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [r, alpha] of [
    [0, 1],
    [0.12, 0.85],
    [0.36, 0.35],
    [0.62, 0.1],
    [1, 0]
  ])
    fade.addColorStop(r, 'rgba(255,255,255,' + alpha + ')');
  ctx.fillStyle = fade;
  ctx.fillRect(-1, -1, 2, 2);
}

function spark(ctx) {
  ctx.moveTo(0, 1);
  ctx.bezierCurveTo(-0.6, 0.5, -1.6, -0.85, 0, -1);
  ctx.bezierCurveTo(1.6, -0.85, 0.6, 0.5, 0, 1);
  ctx.fill();
}

function crescent(ctx) {
  for (const [offset, thickness, alpha] of [
    [0, 0.6, 0.19],
    [0, 0.24, 1],
    [0.27, 0.052, 0.81]
  ]) {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(-0.98, -0.71);
    ctx.quadraticCurveTo(0.27, 1.85 + offset, 0.99, -0.25);
    ctx.quadraticCurveTo(0.23, 1.85 + offset - thickness, -0.98, -0.71);
    ctx.fill();
  }
}

function seal(ctx) {
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    for (const [r, width, end] of [
      [0.81, 0.014, 1.02],
      [0.75, 0.03, 0.79],
      [0.66, 0.013, 0.57]
    ]) {
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0.1, end);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0.5, 0);
    ctx.lineTo(0.77, 0.038);
    ctx.lineTo(0.96, 0);
    ctx.lineTo(0.77, -0.038);
    ctx.fill();
  }
}

export function particles(scene, camera) {
  const plane = new T.PlaneGeometry();
  const pivot = new T.Object3D();
  const flat = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2);
  const tint = new T.Color();
  const layers = [];
  function layer(texture, limit, additive = true, ground = false) {
    const mat = new T.MeshBasicMaterial({
      map: texture,
      blending: additive ? T.AdditiveBlending : T.NormalBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      fog: false
    });
    const batch = new T.InstancedMesh(plane, mat, limit);
    batch.frustumCulled = false;
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batch.count = 0;
    batch.visible = false;
    batch.renderOrder = 2 + layers.length;
    layers.push(batch);
    scene.add(batch);
    return (at, colour, width, height = width, spin = 0, intensity = 1) => {
      if (batch.count >= limit || width <= 0 || height <= 0 || intensity <= 0) return;
      pivot.position.copy(at);
      pivot.quaternion.copy(ground ? flat : camera.quaternion);
      if (spin) pivot.rotateZ(spin);
      pivot.scale.set(width, height, 1);
      pivot.updateMatrix();
      batch.setMatrixAt(batch.count, pivot.matrix);
      batch.setColorAt(batch.count++, tint.setHex(colour).multiplyScalar(intensity * intensity));
    };
  }
  return {
    halo: layer(mask(glow), 512),
    ring: layer(mask(seal, 256), 32, true, true),
    arc: layer(mask(crescent), 64),
    fleck: layer(mask(spark, 64), 320, false),
    reset() {
      for (const mesh of layers) {
        mesh.count = 0;
        mesh.visible = false;
      }
    },
    flush() {
      for (const mesh of layers) {
        if (!mesh.count) continue;
        mesh.visible = true;
        mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      }
    }
  };
}
