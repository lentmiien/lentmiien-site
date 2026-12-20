import * as T from '../vendor/three.module.min.js';
import { createCourse } from './courses.mjs';
import { createWorld } from './world.mjs';
import { createPlane } from './plane.mjs';
import { createGoodie } from './goodies.mjs';
import { Effects } from './effects.mjs';
import { STAGES, TRAILS } from './progress.mjs';

function light(scene, sign) {
  const sun = new T.DirectionalLight('#fff1dc', 2.1);
  sun.position.set(0.45 * sign, 0.8, 0.5 * sign);
  scene.add(new T.HemisphereLight('#fffaff', '#aec7ed', 2), sun);
}

function release(root) {
  if (!root) return;
  root.removeFromParent();
  const resources = new Set();
  root.traverse(node => {
    if (node.isInstancedMesh) resources.add(node);
    if (node.isMesh) {
      resources.add(node.material);
      resources.add(node.geometry);
    }
  });
  for (const resource of resources) resource.dispose();
}

function sky(scene, stage) {
  scene.fog = new T.Fog(stage.haze, 105, 545);
  scene.background = new T.Color(stage.haze);
  const geometry = new T.SphereGeometry(880, 32, 48);
  const colors = [];
  const tint = new T.Color(stage.sky);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const height = T.MathUtils.clamp(position.getY(i) / 380, 0, 1);
    const c = new T.Color(stage.haze).lerp(tint, Math.sqrt(height));
    colors.push(c.r, c.g, c.b);
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return new T.Mesh(geometry, new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true, fog: false }));
}

export class View {
  constructor(canvas, portrait) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.scene = new T.Scene();
    this.showroom = new T.Scene();
    this.camera = new T.PerspectiveCamera(54, 1, 0.3, 1150);
    this.closeup = new T.PerspectiveCamera(50, 1, 0.2, 60);
    this.closeup.position.set(-7, 3.8, -8.5);
    this.closeup.lookAt(0, 0.34, 0);
    this.portrait = portrait;
    light(this.scene, 1);
    light(this.showroom, -1);
    this.effects = new Effects(this.scene);
    this.pickups = new T.Group();
    this.banner = createGoodie('finish');
    this.templates = new Map();
    this.scene.add(this.pickups);
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.resize();
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6, Math.sqrt(2300000 / (w * h))));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const box = this.portrait.getBoundingClientRect();
    if (box.width) {
      const span = Math.min(box.width, box.height * 1.64);
      this.closeup.fov = T.MathUtils.radToDeg(2 * Math.atan(h * (this.model === 'comet' ? 0.305 : 0.279) / span));
      this.closeup.setViewOffset(w, h, (w - box.width) / 2 - box.x, (h - box.height) / 2 - box.y, w, h);
    }
    this.camera.updateProjectionMatrix();
  }

  home(data) {
    if (this.stage !== data.stage) {
      release(this.world?.root);
      this.stage = data.stage;
      this.course = createCourse(data.stage);
      this.world = createWorld(data.stage, this.course.route);
      this.dome = sky(this.scene, STAGES.find(s => s.id === data.stage));
      this.world.root.add(this.dome);
      this.scene.add(this.world.root);
    }
    if (this.model !== data.plane || this.paint !== data.paint) {
      release(this.plane?.root);
      this.model = data.plane;
      this.paint = data.paint;
      this.plane = createPlane(this.model, this.paint);
    }
    this.showroom.add(this.plane.root);
    this.pickups.visible = this.effects.ribbon.visible = this.effects.bits.visible = false;
    this.camera.position.set(0, 69, 305);
    this.camera.rotation.set(-0.09, 0, 0);
    this.camera.fov = 54;
    this.resize();
  }

  start(flight, data) {
    this.scene.add(this.plane.root);
    this.pickups.clear();
    const { center, forward } = this.course.frame(flight.length);
    this.banner.position.copy(center);
    this.banner.rotation.y = Math.atan2(-forward.x, -forward.z);
    this.pickups.add(this.banner);
    this.pickups.visible = this.effects.bits.visible = true;
    this.effects.reset(TRAILS.find(t => t.id === data.trail).colors);
    this.items = new Map();
    for (const item of flight.items) {
      if (!this.templates.has(item.kind)) this.templates.set(item.kind, createGoodie(item.kind));
      const node = this.templates.get(item.kind).clone();
      const { center, right, forward } = this.course.frame(item.d);
      node.position.copy(center).addScaledVector(right, item.x);
      node.position.y += item.y;
      node.rotation.order = 'YXZ';
      node.rotation.y = Math.atan2(-forward.x, -forward.z);
      node.rotation.x = Math.asin(forward.y);
      this.items.set(item, node);
      this.pickups.add(node);
    }
  }

  chase(flight) {
    const { distance, x, y, vx, vy, roll } = flight;
    const plane = this.plane.root;
    const { center, right, forward } = this.course.frame(distance);
    const ahead = this.course.frame(distance + 18).forward;
    const turn = right.dot(ahead);
    const yaw = Math.atan2(-forward.x, -forward.z);
    const pitch = Math.asin(forward.y);
    const spin = this.reduced.matches ? 0 : Math.PI * 2 * T.MathUtils.smoothstep(roll / flight.duration, 0, 1);
    plane.position.copy(center).addScaledVector(right, x);
    plane.position.y += y;
    plane.rotation.set(pitch + vy * 0.008, yaw - vx * 0.009, spin - turn * 0.95 - vx * 0.022 - x * 0.013, 'YXZ');

    // Look into the turn, keeping the horizon level even in a full roll.
    const camera = this.camera;
    const narrow = Math.max(0, 1 - camera.aspect);
    const depth = 16 + narrow * 13;
    camera.fov = 55 + narrow * 23 + (this.reduced.matches ? 0 : (flight.speed - 23) * 0.34);
    camera.updateProjectionMatrix();
    camera.position.copy(center).addScaledVector(forward, -depth).addScaledVector(right, x * 0.76);
    camera.position.y += depth * (0.365 + narrow * 0.05) + y * 0.8;
    const aim = forward.clone().lerp(ahead, 0.36).normalize();
    camera.rotation.set(Math.asin(aim.y) - 0.152, Math.atan2(-aim.x, -aim.z), 0, 'YXZ');
  }

  draw(time, flight, dt = 0) {
    const plane = this.plane.root;
    const motion = this.reduced.matches ? 0 : time;
    this.world.update(motion);
    this.plane.update(motion, flight?.powers);
    if (flight) {
      this.chase(flight);
      this.banner.visible = flight.length - flight.distance < 250;
      for (const [item, node] of this.items) {
        const gap = item.d - flight.distance;
        node.visible = gap > -5 && gap < 280 && (!item.hit || item.kind === 'ring');
        if (!node.visible) continue;
        const wave = Math.sin(motion * 3 + item.d);
        if (item.kind === 'gem') node.rotation.y = motion * 1.85;
        else if (item.kind !== 'ring') node.rotation.z = wave * 0.13;
      }
      if (dt) {
        if (!this.reduced.matches) {
          for (const event of flight.events) {
            if (event.item) this.effects.burst(this.items.get(event.item).position, event.type);
          }
        }
        this.effects.update(plane, flight, dt);
      }
    } else {
      plane.position.set(0, 0.09 * Math.sin(motion * 1.7), 0);
      plane.rotation.set(0.045, 0.06 * Math.sin(motion * 0.85), -0.15 + Math.sin(motion * 1.3) * 0.045, 'YXZ');
    }
    this.dome.position.copy(this.camera.position);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    if (!flight) {
      this.renderer.clearDepth();
      this.renderer.render(this.showroom, this.closeup);
    }
  }
}
