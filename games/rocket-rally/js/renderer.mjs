import * as T from '../vendor/three.module.min.js';
import { createCar, setPaint, updateCar } from './car.mjs';
import { createWorld } from './world.mjs';
import { createProps } from './props.mjs';
import { Markers } from './markers.mjs';
import { Effects, Rainbow } from './effects.mjs';

// The previous arena owns its track texture, batches and materials.
function dispose(group) {
  group.removeFromParent();
  const resources = new Set();
  group.traverse(mesh => {
    if (mesh.geometry) resources.add(mesh.geometry);
    if (mesh.material) resources.add(mesh.material);
    if (mesh.material?.map) resources.add(mesh.material.map);
    if (mesh.isInstancedMesh) resources.add(mesh);
  });
  for (const resource of resources) resource.dispose();
}

function skyDome(stage) {
  const sphere = new T.SphereGeometry(560, 32, 64);
  const position = sphere.attributes.position;
  const colors = [];
  const horizon = new T.Color(stage.horizon), blue = new T.Color(stage.sky);
  const color = new T.Color();
  for (let i = 0; i < position.count; i++) {
    const height = Math.max(0, position.getY(i) / 560);
    color.copy(blue).lerp(horizon, Math.exp(-height * 6));
    colors.push(color.r, color.g, color.b);
  }
  sphere.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return new T.Mesh(sphere, new T.MeshBasicMaterial({
    side: T.BackSide, fog: false, vertexColors: true, depthWrite: false,
  }));
}

function softShadow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 20, 64, 64, 64);
  gradient.addColorStop(0, '#101137');
  gradient.addColorStop(0.69, '#101137d5');
  gradient.addColorStop(1, '#10113700');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  // Put a little extra contact shade directly below each tyre.
  for (const x of [34, 94]) {
    for (const z of [40.5, 87.5]) {
      const contact = ctx.createRadialGradient(x, z, 3, x, z, 14);
      contact.addColorStop(0, '#070a21');
      contact.addColorStop(1, '#070a2100');
      ctx.fillStyle = contact;
      ctx.fillRect(x - 14, z - 14, 28, 28);
    }
  }
  return new T.Mesh(new T.PlaneGeometry(5.6, 8.5).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ transparent: true, map: new T.CanvasTexture(canvas), depthWrite: false }));
}

export class View {
  constructor(canvas) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0xb4eeff);
    this.scene.fog = new T.Fog(0xb5efff, 116, 440);
    this.camera = new T.PerspectiveCamera(56, 1, 0.2, 700);
    const sun = new T.DirectionalLight(0xfff4df, 2.1);
    sun.position.set(-70, 95, -40);
    this.scene.add(new T.HemisphereLight(0xfffaff, 0xc3d6f4, 1.8), sun);
    this.field = new T.Group();
    this.scene.add(this.field);
    this.markers = new Markers(this.field);
    this.fx = new Effects(this.field);
    this.rainbow = new Rainbow(this.field);
    this.shadow = softShadow();
    this.scene.add(this.shadow);
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.resize();
    this.reset();
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.camera.aspect = w / h;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65, Math.sqrt(2800000 / (w * h))));
    this.renderer.setSize(w, h, false);
  }

  reset() {
    this.heading = 0;
    this.boost = 0;
    this.bounce = 0;
    this.fx.reset();
    this.rainbow.reset();
  }

  setStage(stage, game) {
    if (this.arena) dispose(this.arena);
    this.arena = new T.Group();
    this.scene.add(this.arena);
    this.sky = skyDome(stage);
    this.arena.add(this.sky);
    this.scene.fog.color.setHex(stage.horizon);
    this.world = createWorld(this.arena, stage.id);
    if (this.toys) dispose(this.toys);
    this.toys = new T.Group();
    this.field.add(this.toys);
    this.animateToys = createProps(this.toys, game.targets, game.ramps);
  }

  setCar(id, color) {
    if (this.carId !== id) {
      if (this.car) dispose(this.car);
      this.carId = id;
      this.car = createCar(id);
      this.scene.add(this.car);
    }
    setPaint(this.car, color);
  }

  // Frame the actual player car next to the title or underneath it on narrow screens.
  preview(time) {
    const { camera, car } = this;
    const tall = camera.aspect < 1;
    const drift = this.reduced.matches ? 0 : Math.sin(time * 0.55) * 0.055;
    const angle = 0.39 + drift;
    const distance = tall ? 11 : 10.8;
    const width = tall ? Math.max(7.4, 14.7 * camera.aspect) : Math.max(13.6, 8 * camera.aspect);
    const halfHeight = width / camera.aspect / 2;
    const yaw = angle + (tall ? 0 : Math.atan(0.205 * width / distance));
    const elevation = tall ? 3.8 : 2.8;
    const offset = tall ? (innerHeight <= 660 ? -0.13 : -0.04) : 0.18;
    const pitch = Math.atan((elevation - 1.08) / distance) - Math.atan(halfHeight * offset / distance);
    camera.fov = 2 * Math.atan(halfHeight / distance) * 180 / Math.PI;
    car.position.set(0, 0, -55);
    car.rotation.set(0, 2.63, 0, 'YXZ');
    camera.position.set(-Math.sin(angle) * distance, elevation, -55 - Math.cos(angle) * distance);
    camera.lookAt(camera.position.x + Math.sin(yaw), elevation - Math.tan(pitch),
      camera.position.z + Math.cos(yaw));
    updateCar(car, { time, steer: 0.35 });
  }

  follow(dt, game, events) {
    const { car, camera } = this, c = game.car;
    const reduced = this.reduced.matches;
    const boost = game.powers.rocket > 0;
    this.boost = T.MathUtils.damp(this.boost, boost ? 1 : 0, 5, dt);
    if (events.some(e => e.type === 'land')) this.bounce = 1;
    this.bounce = Math.max(0, this.bounce - dt * 3.8);
    const squash = reduced ? 0 : Math.sin(this.bounce * Math.PI) * 0.11;
    // Roll once during a big trick jump, returning upright before landing.
    const turn = T.MathUtils.smoothstep(c.airTime / (c.flight || 1), 0.12, 0.86);
    const spin = !reduced && c.airborne && c.flight > 1.15 ? turn * Math.PI * 2 : 0;
    car.rotation.set(-c.pitch, c.heading, spin, 'YXZ');
    car.position.set(c.x, c.y + (c.ramp ? 0.075 : 0) + 1 - Math.cos(spin), c.z);
    car.scale.set(1 + squash / 2, 1 - squash, 1 + squash / 2);
    updateCar(car, {
      time: game.elapsed, speed: c.speed, steer: c.steer, airborne: c.airborne, boost,
      magnet: game.powers.magnet > 0, spring: game.powers.spring > 0,
    });
    if (game.rainbow || this.rainbow.earned) {
      if (events.some(e => e.type === 'bounce') || c.speed < 1) this.rainbow.reset();
      else this.rainbow.update(c);
    }

    const delta = c.heading - this.heading;
    this.heading += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-10 * dt));
    const dx = Math.sin(this.heading), dz = Math.cos(this.heading);
    const narrow = Math.max(0, 1 - camera.aspect);
    const distance = 11.8 + this.boost * 2.8 + narrow * 4;
    const height = 6.85 + this.boost * 0.45 + 0.67 * c.y + narrow * 2.6;
    camera.fov = 56 + narrow * 19 + (reduced ? 0 : this.boost * 4);
    camera.position.set(c.x - dx * distance, height, c.z - dz * distance);
    camera.lookAt(c.x + dx * 7, 1.26 + c.y * 0.57, c.z + dz * 7);
    this.markers.update(game, reduced ? 0 : game.elapsed);
    this.animateToys(game.elapsed, camera, c);
    this.fx.update(dt, game, events);
  }

  draw(time, dt, game, menu, events = []) {
    this.field.visible = !menu;
    this.world.update(this.reduced.matches ? 0 : time);
    if (menu) {
      this.car.scale.setScalar(1);
      this.preview(time);
    } else this.follow(dt, game, events);
    const c = game.car;
    this.shadow.rotation.set(0, this.car.rotation.y, 0, 'YXZ');
    this.shadow.position.copy(this.car.position);
    this.shadow.position.y = 0.045;
    if (!menu && c.ramp) {
      this.shadow.rotation.set(-Math.atan2(c.ramp.height, c.ramp.length), c.ramp.heading, 0, 'YXZ');
      this.shadow.position.y = c.y + 0.12;
    }
    this.shadow.material.opacity = menu ? 0.76 : 0.68 / (1 + 0.12 * c.y);
    this.sky.position.copy(this.camera.position);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
  }
}
