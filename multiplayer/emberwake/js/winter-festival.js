import * as THREE from '../vendor/three.module.min.js';

// Scenery lives outside the editable voxel layer. Instancing keeps the entire
// fir and the strings of lights to two draws, even on the busiest night.
const tau = Math.PI * 2;
const cream = 0xfff0cc, snow = 0xe4f6ff, gold = 0xffbb48, red = 0xc42942, pine = 0x11584d;
const lights = [0xffd573, 0xff4968, 0xfff1ac, 0x56f9de, 0xff9963];
const fir = [0x17483e, 0x146252, 0x247b61, 0x368e70];

function boxes(parts, luminous = false) {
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

function tree(parts, bulbs) {
  // A stepped skirt, wrapped trunk and four overlapping whorls. Each bough
  // carries a line of snow and either an ornament or a pendant light.
  parts.push([red, 0, .025, 0, 4, .05, 4], [gold, 0, .055, 0, 3.6, .03, 3.6],
    [0x802441, 0, .075, 0, 3.35, .03, 3.35], [0x783e32, 0, 4, 0, 1, 8, 1]);
  for (let i = 0; i < 3; i++) parts.push([gold, 0, .42 + i * .72, 0, 1.07, .1, 1.07]);
  for (let layer = 0; layer < 4; layer++) {
    const radius = 4.1 - layer * .89, height = 2.9 + layer * 2.1;
    const count = 24 - layer * 4;
    for (let n = 0; n < count; n++) {
      const angle = n * tau / count + layer * .53;
      const x = Math.sin(angle), z = Math.cos(angle);
      const tip = radius + .17 * Math.cos(5 * angle);
      const y = height + .16 * Math.sin(4 * angle);
      for (let step = 0; step < 4; step++) {
        const r = tip * (1 - step * .25), depth = tip * .36;
        const w = r * tau / count * 1.09;
        const cx = (r - depth / 2) * x, cz = (r - depth / 2) * z;
        const top = y + step * .51;
        parts.push([fir[(n + step + layer) % fir.length], cx, top, cz, w, .88, depth, angle]);
        if ((n + step) % 3) parts.push([snow, cx, top + .52, cz, w * 1.02, .19, depth * 1.05, angle]);
      }
      if (n % 2 === 0) {
        parts.push([gold, tip * x, y - .27, tip * z, .12, .44, .12],
          [n % 4 ? red : gold, tip * x, y - .55, tip * z, .37, .37, .37, angle]);
      }
      bulbs.push([lights[(n + layer) % lights.length], (tip + .07) * x, y, (tip + .07) * z, .19, .19, .19]);
    }
  }
  // An eight-point compass star seen from either shore.
  for (const yaw of [0, Math.PI / 2]) for (let i = 0; i < 4; i++) {
    bulbs.push([i % 2 ? gold : 0xffeb93, 0, 12.15, 0, .22, i % 2 ? 1.68 : 2.37, .22, yaw, i * tau / 8]);
  }
  bulbs.push([0xfff8d1, 0, 12.15, 0, .62, .62, .62]);
}

function square(parts, bulbs, hosts) {
  // Red runners lead away from the landing pad. Keep the pad itself clear.
  for (const side of [-1, 1]) {
    const yaw = side * Math.atan(.5);
    parts.push([red, side * 3.55, .014, 5.23, 5.6, .028, 1.55, yaw]);
    for (const edge of [-1, 1]) {
      parts.push([cream, side * 3.55 + edge * Math.sin(yaw) * .63, .031,
        5.23 + edge * Math.cos(yaw) * .63, 5.6, .014, .075, yaw]);
    }
  }
  for (const { dx, dz } of hosts) {
    parts.push([gold, dx, .034, dz, 1.98, .052, 1.98], [0x881b37, dx, .064, dz, 1.8, .018, 1.8]);
  }
  // A loop of candy-striped standards, with lights sagging between them.
  const post = i => [Math.sin(tau * (i + .5) / 12) * 16, Math.cos(tau * (i + .5) / 12) * 16];
  for (let i = 0; i < 12; i++) {
    const [x, z] = post(i), [nextX, nextZ] = post(i + 1);
    for (let j = 0; j < 12; j++) parts.push([j % 2 ? red : cream, x, .16 + .32 * j, z, .24, .32, .24]);
    parts.push([pine, x, .31, z, .6, .62, .6], [gold, x, 3.9, z, .67, .16, .67],
      [pine, x, 4.66, z, .72, .23, .72], [snow, x, 4.86, z, .47, .17, .47]);
    bulbs.push([0xffda89, x, 4.26, z, .5, .64, .5]);
    for (let j = 0; j < 24; j++) {
      const t = (j + .5) / 24, y = 3.72 - 4 * t * (1 - t);
      const bx = x + (nextX - x) * t, bz = z + (nextZ - z) * t;
      parts.push([pine, bx, y, bz, .38, .045, .045, tau * (i + 1) / 12, Math.atan((t - .5) * .975)]);
      if (j % 2) bulbs.push([lights[(i + j) % lights.length], bx, y - .1, bz, .15, .21, .15]);
    }
  }
}

function label(name) {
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

function host({ npc, dx, dz }, index) {
  const skin = [0xa76146, 0xf6bc93, 0xc78664][index];
  const coat = [red, pine, 0x355596][index], boot = 0x422431;
  const parts = [
    [coat, 0, .92, 0, .64, .78, .41], [cream, 0, .55, 0, .68, .11, .44],
    [skin, 0, 1.55, 0, .46, .46, .43], [gold, 0, 1.32, 0, .6, .16, .46],
    [cream, 0, 1.77, 0, .6, .12, .53], [coat, 0, 1.91, 0, .47, .17, .43]
  ];
  for (const side of [-1, 1]) {
    parts.push([boot, .15 * side, .33, 0, .23, .54, .25], [boot, .15 * side, .12, .06, .27, .2, .38],
      [coat, .385 * side, 1.09, .02, .18, .39, .3], [cream, .36 * side, .94, .17, .23, .18, .2],
      [red, .34 * side, .96, .31, .2, .2, .17], [boot, .11 * side, 1.56, .22, .05, .07, .02],
      [0xe47968, .15 * side, 1.48, .22, .08, .04, .02]);
  }
  if (index === 0) {
    // Pip's floury toque, white apron and iced cake.
    parts.push([cream, 0, 1.97, 0, .62, .2, .59], [cream, 0, .84, .21, .41, .57, .04],
      [gold, 0, .94, .36, .59, .04, .4], [0x85432c, 0, 1.06, .36, .46, .2, .32],
      [snow, 0, 1.17, .36, .48, .06, .34], [red, 0, 1.24, .36, .1, .09, .1]);
  } else if (index === 1) {
    for (let i = 0; i < 12; i++) {
      const a = i * tau / 12;
      parts.push([fir[i % 4], .24 * Math.cos(a), 1 + .24 * Math.sin(a), .34, .16, .16, .14]);
    }
    parts.push([red, 0, 1.24, .43, .26, .1, .08], [red, 0, 2.03, 0, .22, .14, .2]);
  } else {
    parts.push([gold, 0, 1.16, .33, .12, .24, .1], [gold, 0, .99, .33, .34, .23, .26],
      [0xffd968, 0, .84, .33, .46, .09, .31], [boot, 0, .77, .33, .11, .11, .12],
      [cream, .2, 2.01, 0, .19, .19, .18]);
  }
  const figure = boxes(parts);
  figure.position.set(dx, 0, dz);
  figure.rotation.y = Math.atan2(-dx, 7 - dz);
  figure.add(label(npc));
  return figure;
}

function present({ dx, dz }) {
  const gift = boxes([
    [red, 0, .35, 0, .94, .7, .94], [0xed3552, 0, .77, 0, 1, .16, 1],
    [gold, 0, .43, 0, .13, .86, 1.02], [gold, 0, .43, 0, 1.02, .86, .13],
    [gold, .15, .95, 0, .32, .13, .15, 0, .44], [gold, -.15, .95, 0, .32, .13, .15, 0, -.44]
  ]);
  gift.position.set(dx, 0, dz);
  const tag = label('Christmas gift');
  tag.position.y = 1.5;
  gift.add(tag);
  return gift;
}

// The server selects the date window. Use the shared sky's solar elevation
// for darkness and the simulation clock for synchronized launches.
const mortars = [[-14, -8], [12, -11], [0, -18]];
const sparks = 64, trail = 5;
function fireworks() {
  const batch = new THREE.InstancedMesh(new THREE.BoxGeometry(),
    new THREE.MeshBasicMaterial({ toneMapped: false }), mortars.length * sparks * trail);
  batch.frustumCulled = false;
  batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const transform = new THREE.Matrix4(), color = new THREE.Color();
  function particle(x, y, z, size, hex) {
    batch.setMatrixAt(batch.count, transform.makeScale(size, size, size).setPosition(x, y, z));
    batch.setColorAt(batch.count++, color.setHex(hex));
  }
  function launch(time) {
    batch.count = 0;
    for (const [i, [x, z]] of mortars.entries()) {
      const clock = time + i * 1.2, cycle = Math.floor(clock / 3.6);
      const age = clock % 3.6, height = 17 + (i + cycle) % 5;
      const hue = lights[(cycle + 2 * i) % lights.length];
      if (age < 1) {
        for (let j = 0; j < 12; j++) {
          const t = age - j * .025;
          if (t > 0) particle(x, t * (height + 5 - t * 5), z, .24 - j * .018, j < 2 ? cream : gold);
        }
        continue;
      }
      for (let n = 0; n < sparks; n++) {
        const up = 2 * (n + .5) / sparks - 1, angle = n * 2.4 + cycle;
        const lateral = Math.sqrt(1 - up * up);
        for (let j = 0; j < trail; j++) {
          const t = age - 1 - j * .052, size = (.24 - j * .04) * (1 - t / 2.35);
          if (t < 0 || size <= 0) continue;
          const r = (n % 4 ? 8 : 5) * (1 - Math.exp(-1.8 * t));
          particle(x + lateral * r * Math.cos(angle), height + up * r - 2.25 * t * t,
            z + lateral * r * Math.sin(angle), size, j === 0 ? cream : hue);
        }
      }
    }
    batch.instanceMatrix.needsUpdate = true;
    batch.instanceColor.needsUpdate = true;
  }
  return { batch, launch };
}

export class WinterFestival {
  constructor(scene, site, event) {
    this.group = new THREE.Group();
    this.group.position.set(site.x + .5, site.y, site.z + .5);
    const parts = [], bulbs = [];
    tree(parts, bulbs);
    square(parts, bulbs, event.quests);
    this.hosts = event.quests.map(host);
    this.gift = present(event.gift);
    this.show = fireworks();
    this.group.add(boxes(parts), boxes(bulbs, true), ...this.hosts, this.gift, this.show.batch);
    scene.add(this.group);
  }
  render(state, elevation, dt) {
    const { player, time, eventPhase } = state;
    const dx = player.x - this.group.position.x, dz = player.z - this.group.position.z;
    this.group.visible = Boolean(eventPhase) && Math.hypot(dx, dz) < state.settings.view * 16 + 24;
    if (!this.group.visible) return;
    // Smooth motion between network frames while staying within one snapshot.
    this.time = THREE.MathUtils.clamp((this.time || 0) + dt, time, time + .1);
    for (const figure of this.hosts) {
      const x = dx - figure.position.x, z = dz - figure.position.z;
      if (Math.hypot(x, z) < 6) figure.rotation.y = Math.atan2(x, z);
    }
    this.gift.visible = eventPhase === 'gift';
    this.show.batch.visible = eventPhase === 'fireworks' && elevation < 0;
    if (this.show.batch.visible) this.show.launch(this.time);
  }
  dispose() {
    this.group.traverse(node => {
      if (node.isInstancedMesh) node.dispose();
    });
  }
}
