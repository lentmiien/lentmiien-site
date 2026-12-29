import * as THREE from '../vendor/three.module.min.js';
import { boxes } from './figure-parts.js';

// Local decoration only. The eye floats above the protected keystone.
// The pupil, torn bands of gas and corona share one disc and one clock.
const discVertex = `
  varying vec2 p;
  void main() {
    p = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
export function eye() {
  return new THREE.Mesh(new THREE.CircleGeometry(10, 96), new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { time: { value: 0 } },
    vertexShader: discVertex,
    fragmentShader: `
      varying vec2 p;
      uniform float time;
      void main() {
        float r = length(p);
        float a = atan(p.y,p.x);
        float spin = a * 7.0 + r * 18.0 - time;
        float tide = sin(spin + 1.4*sin(3.0*a + time*.6 - r*6.0));
        float gas = pow(.5+.5*sin(48.0*r + tide*3.0 + 2.0*cos(spin*2.0)), 3.);
        float rays = pow(.5+.5*sin(73.0*a + 2.*tide), 4.);
        vec3 color = vec3(.018,.002,.033) + vec3(.72,.012,.024) * (gas*.6+.2+rays*.28);
        color += vec3(1.,.32,.036) * pow(r,14.);
        float lid = abs(p.y) + .68 * p.x*p.x + .025*tide;
        float iris = length(p*vec2(.94,1.));
        float slit = length(p*vec2(4.8+.5*sin(time),1.));
        vec3 fire = vec3(1.,.13,.012) + vec3(.95,.56,.06) * (rays+.5*gas);
        fire *= 1.-smoothstep(.38,.45,iris);
        fire *= smoothstep(.29,.32,slit);
        fire += vec3(1.,.66,.22) * (1.-smoothstep(.0,.045,abs(slit-.32)));
        color = mix(fire,color,smoothstep(.43,.46,lid));
        color += vec3(1.,.2,.02) * (1.-smoothstep(.0,.045,abs(lid-.45))) * (1.-smoothstep(.76,.84,r));
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }`
  }));
}

// The same radial animation flows through all ten gates. A gold lock
// remains readable without relying on the difference in colour.
export function threshold(open, clock) {
  return new THREE.ShaderMaterial({
    uniforms: { time: clock, unlocked: { value: open } },
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: discVertex,
    fragmentShader: `
      varying vec2 p;
      uniform float time;
      uniform bool unlocked;
      void main() {
        float r = length(p);
        float a = atan(p.y, p.x);
        float whorl = a * 5.0 + 9.0 * r + 1.35 * time;
        float ripple = 0.5 + 0.5 * sin(31.0 * r + 3.0 * time + sin(whorl));
        float arc = pow(0.5 + 0.5 * cos(whorl * 2.0), 6.0);
        float sheen = 0.48 * ripple + 0.36 * arc + 0.4 * pow(r, 6.0);
        vec3 color;
        if (unlocked) {
          color = vec3(0.012, 0.042, 0.14) + vec3(0.0, 0.84, 0.65) * sheen;
          color += vec3(0.94, 0.43, 0.65) * (1.0 - smoothstep(0.0, 0.63, r));
        } else {
          color = vec3(0.06, 0.014, 0.1) + vec3(0.18, 0.04, 0.21) * sheen;
          vec2 q = vec2(p.x, max(p.y - .1, 0.0));
          bool lock = (abs(p.x) < .26 && p.y > -.27 && p.y < .09) ||
            (abs(length(q) - .16) < .04 && p.y > 0.0);
          bool notch = length(p - vec2(0.0,-.04)) < .065 ||
            (abs(p.x) < .03 && p.y < 0.0 && p.y > -.19);
          if (lock && !notch) color = vec3(.99, .52, .18);
        }
        gl_FragColor = vec4(color, .82);
        #include <colorspace_fragment>
      }`
  });
}

const flat = color => new THREE.MeshBasicMaterial({ color });
function ring(group, radius, width, color) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, width, 6, 80), flat(color));
  group.add(mesh);
  return mesh;
}
export function plaque(text, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#161125';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = 5;
  ctx.strokeRect(5, 5, 502, 86);
  ctx.font = 'bold 42px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, 256, 62, 460);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map }));
  sprite.scale.set(8, 1.5, 1);
  return sprite;
}
function sealLight() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, '#fff792');
  glow.addColorStop(.34, '#78ffd688');
  glow.addColorStop(1, '#25ecde00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({ map, blending: THREE.AdditiveBlending, depthWrite: false });
}
function cinders() {
  // One draw call for the entire slow vortex around the crown.
  const positions = [];
  for (let i = 0; i < 370; i++) {
    const a = i * 2.39996, r = 12 + 10 * (1 + Math.cos(i * 5));
    positions.push(Math.sin(a) * r, Math.cos(a) * r, -2 - 6 * Math.cos(i) ** 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({
    color: '#ff973d', size: .18, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
  }));
}
// A small clockwork bust mounted on the counter. Both the brass herald
// and the diamonds below it open the same register.
function herald() {
  const gold = 0xffbd47, bronze = 0xb45428, red = 0xab1333, dark = 0x301729;
  const parts = [
    [dark, 0, .1, 0, .99, .2, .85], [gold, 0, .22, 0, .83, .11, .72],
    [red, 0, .45, 0, .66, .38, .52], [gold, 0, .47, .28, .13, .13, .07, 0, Math.PI / 4],
    [bronze, 0, .94, 0, .72, .67, .59], [dark, 0, .93, .26, .6, .48, .17],
    [gold, 0, 1.25, 0, .69, .22, .63], [gold, 0, 1.11, .32, .85, .1, .18],
    [gold, 0, .93, .39, .09, .38, .08], [bronze, 0, 1.4, 0, .25, .12, .25],
    [red, 0, 1.61, 0, .15, .36, .58], [red, 0, 1.72, -.08, .17, .2, .84],
    [red, 0, 1.59, -.38, .17, .21, .25]
  ];
  for (const side of [-1, 1]) {
    parts.push([gold, side * .39, .55, 0, .26, .23, .44, 0, -side * .32],
      [gold, side * .31, .86, .27, .1, .49, .17, 0, -side * .17],
      [0x8dffed, side * .158, .962, .353, .15, .067, .047, 0, side * .21]);
  }
  return boxes(parts);
}
export class CircuitEffects {
  constructor(scene, world) {
    this.batches = [];
    if (world.realm === 'arena') {
      this.spectators(scene);
      for (const gate of world.gates.slice(0, 2)) {
        const stair = plaque(gate.name, '#ffdb85');
        stair.position.set(gate.x + .5, 29, gate.z + .5);
        scene.add(stair);
      }
      const keeper = window.EWRealms.herald;
      this.herald = herald();
      this.herald.position.set(keeper.x + .5, keeper.y, keeper.z + .5);
      this.batches.push(this.herald);
      scene.add(this.herald);
      const sign = plaque('CHALLENGERS', '#ffda85');
      sign.position.set(.5, 30.2, 36.5);
      scene.add(sign);
      const road = plaque('ORRERY', '#93ffe7');
      road.position.set(.5, 29, -38.5);
      scene.add(road);
      // A suspended sun wheel crowns the tiers.
      this.wheel = new THREE.Group();
      this.wheel.position.set(.5, 49, .5);
      this.wheel.rotation.x = Math.PI / 2;
      scene.add(this.wheel);
      for (const r of [23, 25, 32]) ring(this.wheel, r, .17, '#ffc453');
      this.spokes(this.wheel, 48, 28, '#ff9c35', 7);
      return;
    }
    const core = this.core = new THREE.Group();
    core.position.set(.5, 36, .5);
    scene.add(core);
    this.eye = eye();
    core.add(this.eye);
    ring(core, 10.3, .55, '#260e25');
    ring(core, 10.8, .13, '#ff784c');
    ring(core, 13, .32, '#5f2646');
    this.wheel = new THREE.Group();
    core.add(this.wheel);
    this.spokes(this.wheel, 60, 11.75, '#ff4a31', 1.4);
    this.spokes(core, 20, 14.2, '#37152d', 4.5);
    this.orbit = ring(core, 17, .18, '#ff754d');
    this.orbit.rotation.x = 1.17;
    this.cinders = cinders();
    core.add(this.cinders);
    const light = sealLight(), clock = this.eye.material.uniforms.time;
    this.closed = threshold(false, clock);
    this.open = threshold(true, clock);
    this.seals = [];
    for (const gate of world.gates.filter(g => g.route)) {
      const a = (gate.route - 1) * Math.PI / 5;
      const socket = new THREE.Group();
      socket.position.set(Math.sin(a) * 13, Math.cos(a) * 13, 1.1);
      core.add(socket);
      const rim = ring(socket, 1.38, .22, '#bc714b');
      const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(1.29), flat('#251e37'));
      const halo = new THREE.Sprite(light);
      halo.position.z = .35;
      socket.add(jewel, halo);
      const portal = new THREE.Group();
      portal.position.set(gate.x + .5, gate.y + 3.25, gate.z + .5);
      portal.rotation.y = gate.angle;
      scene.add(portal);
      const arch = ring(portal, 2.6, .11, '#b781bc');
      const veil = new THREE.Mesh(new THREE.CircleGeometry(2.55, 48), this.closed);
      portal.add(veil);
      const sign = plaque(gate.name, '#ffdf9f');
      sign.position.y = 5;
      portal.add(sign);
      this.seals.push({ gate, rim, jewel, halo, arch, veil, portal });
    }
  }
  spectators(scene) {
    // Alternating rows of masked spectators in the full circumference of
    // the stands. One draw call per bank, irrespective of the seat count.
    const part = new THREE.Object3D();
    const cloth = ['#e44a34', '#efab43', '#413260', '#247880', '#fff0c2'];
    this.banks = [];
    for (let bank = 0; bank < 2; bank++) {
      const seats = [];
      for (let tier = bank + 1; tier < 12; tier += 2) {
        const r = 34 + tier * 2;
        for (let i = 0; i < 160; i++) {
          const a = (i + .5 * bank) * Math.PI / 80;
          const x = r * Math.sin(a), z = r * Math.cos(a);
          if (Math.abs(x) < (z > 0 ? 21 : 11) || i % 5 === 0 || (i + tier) % 7 === 2) continue;
          seats.push({ x: x + .5, z: z + .5, a, y: tier + 24, tint: cloth[(i * 3 + tier) % 5] });
        }
      }
      const group = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), seats.length * 3);
      let k = 0;
      for (const { x, y, z, a, tint } of seats) {
        for (const [width, height, offset, color] of [[.74, .8, .4, tint], [.52, .5, 1.05, '#edab69'], [.6, .22, 1.32, '#44233b']]) {
          part.position.set(x, y + offset, z);
          part.scale.set(width, height, width * .82);
          part.rotation.y = a;
          part.updateMatrix();
          group.setMatrixAt(k, part.matrix);
          group.setColorAt(k++, new THREE.Color(color));
        }
      }
      this.banks.push(group);
      this.batches.push(group);
      scene.add(group);
    }
  }
  dispose() {
    for (const batch of this.batches) batch.dispose();
    // Either shared material may be detached from the scene at disposal.
    this.closed?.dispose();
    this.open?.dispose();
  }
  spokes(parent, n, radius, color, length) {
    const spikes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), flat(color), n);
    const part = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const a = i * Math.PI * 2 / n;
      part.position.set(radius * Math.sin(a), radius * Math.cos(a), 0);
      part.rotation.z = -a;
      part.scale.set(.55, length * (i % 2 ? .5 : 1), .6);
      part.updateMatrix();
      spikes.setMatrixAt(i, part.matrix);
    }
    this.batches.push(spikes);
    parent.add(spikes);
  }
  render({ time, quest, player, expedition }) {
    this.wheel.rotation.z = time * .085;
    if (this.banks) {
      this.herald.rotation.y = Math.atan2(player.x - .5, player.z - 36.5);
      this.banks.forEach((bank, i) => {
        bank.position.y = expedition.bout ? .18 + .18 * Math.sin(time * 4 + i * Math.PI) : 0;
      });
      return;
    }
    // The Devourer follows a visitor around the ring. Keep all ten seals
    // visible from the side arches as well as the southern landing.
    this.core.rotation.y = Math.atan2(player.x - .5, player.z - .5);
    this.eye.material.uniforms.time.value = time;
    this.orbit.rotation.y = .35 * Math.cos(time * .45);
    this.orbit.rotation.z = time * .21;
    this.cinders.rotation.z = -time * .055;
    for (const { gate, rim, jewel, halo, arch, veil, portal } of this.seals) {
      const open = quest.circuit.wins.includes(gate.id), lit = quest.circuit.clears.includes(gate.id);
      jewel.material.color.set(lit ? '#fffa94' : '#251e37');
      rim.material.color.set(lit ? '#5effca' : '#bc714b');
      halo.visible = lit;
      if (lit) halo.scale.setScalar(7 + .6 * Math.sin(time * 3));
      jewel.rotation.y = time;
      portal.visible = Math.hypot(player.x - gate.x, player.z - gate.z) < 72;
      arch.material.color.set(open ? '#71ffdf' : '#b781bc');
      veil.material = open ? this.open : this.closed;
    }
  }
}

// Stepping on a key is a local response to the ordinary replicated poses.
// One tile batch handles the whole instrument, including simultaneous chords.
export class KeyboardBridge {
  constructor(scene, world, audio) {
    this.world = world;
    this.audio = audio;
    this.held = new Set();
    this.pulses = new Map();
    this.matrix = new THREE.Matrix4();
    this.color = new THREE.Color();
    this.tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(.99, .025, .99),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: .72, depthWrite: false }),
      world.survey.keys.size);
    this.tiles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.tiles.frustumCulled = false;
    this.tiles.count = 0;
    scene.add(this.tiles);
  }
  render({ player, time }, peers = []) {
    if (Math.hypot(player.x, player.z) > 96) {
      this.held.clear();
      this.pulses.clear();
      this.tiles.count = 0;
      return;
    }
    const keys = new Set();
    for (const p of [player, ...peers]) {
      const key = this.world.survey.bridgeKey(p);
      if (!key || keys.has(key)) continue;
      keys.add(key);
      const distance = Math.hypot(player.x - p.x, player.z - p.z);
      if (!this.held.has(key) && distance < 26)
        this.audio?.tone(key.frequency, .6, 'sine', .025 * (1 - distance / 26));
      this.pulses.set(key, time);
    }
    this.held = keys;
    const tiles = this.tiles;
    tiles.count = 0;
    for (const [key, stamp] of this.pulses) {
      const glow = 1 - (time - stamp) / .55;
      if (glow <= 0) {
        this.pulses.delete(key);
        continue;
      }
      for (const [x, z] of key.cells) {
        if (this.world.get(x, 20, z) !== key.block) continue;
        tiles.setMatrixAt(tiles.count, this.matrix.makeTranslation(x + .5, 21, z + .5));
        tiles.setColorAt(tiles.count++, this.color.setHSL(.48 + .43 * (1 - glow), 1, .66));
      }
    }
    if (tiles.count) {
      tiles.instanceMatrix.needsUpdate = true;
      tiles.instanceColor.needsUpdate = true;
    }
  }
}
