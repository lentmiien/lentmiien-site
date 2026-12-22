import * as THREE from '../vendor/three.module.min.js';

export function boxes(parts, luminous = false) {
  const material = luminous ? new THREE.MeshBasicMaterial({ toneMapped: false }) : new THREE.MeshLambertMaterial();
  const batch = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, parts.length);
  const transform = new THREE.Object3D(), color = new THREE.Color();
  parts.forEach(([hex, x, y, z, w, h, d, yaw = 0, roll = 0], i) => {
    transform.position.set(x, y, z);
    transform.scale.set(w, h, d);
    transform.rotation.set(0, yaw, roll);
    transform.updateMatrix();
    batch.setMatrixAt(i, transform.matrix);
    batch.setColorAt(i, color.setHex(hex));
  });
  return batch;
}

export function label(name) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#17222ef2';
  ctx.roundRect(4, 4, 504, 88, 18);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#ffbe56';
  ctx.stroke();
  ctx.font = 'bold 42px system-ui';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff4dc';
  ctx.fillText(name, 256, 62, 462);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map, toneMapped: false, depthWrite: false, alphaTest: .5 }));
  tag.scale.set(2.7, .51, 1);
  tag.position.y = 2.55;
  return tag;
}
