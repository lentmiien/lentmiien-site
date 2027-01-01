import * as T from 'three';
import { textures, release } from './geometry.js';
import { party } from './party.js';
import { actors } from './actors.js';
import { ground, sky } from './landscape.js';
import { landscape } from './scenery.js';
import { events } from './events.js';

const { terrain, route } = AdventureField;
const vector = (...args) => new T.Vector3(...args);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const bound = (v, min, max) => Math.min(max, Math.max(min, v));

export async function world(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  let lastShadow = -1;
  const camera = new T.PerspectiveCamera(52, 1, 0.045, 225);
  const [maps, makeActor] = await Promise.all([textures(), actors()]);
  let field;
  const hero = makeActor('aren', () => field?.zone || 'wood');
  const pos = hero.root.position;
  const ray = new T.Raycaster();
  const look = vector();
  const keys = new Set();
  const stick = { x: 0, y: 0 };
  let scene, floor, sun, people, animate, stage, companions;
  let facts;
  let yaw = 0,
    pitch = 0.146,
    distance = 4.75;
  let t = 0,
    moving = false,
    path = [],
    target = null,
    focus = null,
    speaker = '',
    snap = true,
    soft = false;
  let economical = false,
    slowFrames = 0;
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    camera.aspect = w / h;
    camera.fov = w < h ? 63 : 52;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(
      Math.min(economical ? 1 : 1.7, devicePixelRatio, Math.sqrt((economical ? 420000 : 2250000) / (w * h)))
    );
    renderer.setSize(w, h, false);
  }
  resize();
  window.addEventListener('resize', resize);
  const height = (x, z) => terrain(field.zone, x, z);
  function simplify() {
    // Keep interaction and timing responsive on integrated or software renderers.
    scene.traverse((item) => {
      if (!item.isInstancedMesh) return;
      if (item.material.map === maps.tufts || item.material.map === maps.leaves) {
        if (item.material.map === maps.tufts) item.count = Math.ceil(item.instanceMatrix.count * 0.32);
        item.material.alphaToCoverage = false;
        item.material.needsUpdate = true;
        item.castShadow = false;
      }
    });
    resize();
  }
  function load(state, force = false) {
    const next = AdventureField.build(state.facts);
    if (force || next.zone !== field?.zone) {
      if (scene) {
        hero.root.removeFromParent();
        sun.shadow.dispose();
        release(scene);
      }
      lastShadow = -1;
      scene = new T.Scene();
      people = new Map();
      animate = [];
      sun = sky(scene, maps, next);
      floor = ground(scene, maps, next);
      landscape(scene, maps, next, animate);
      stage = events(scene, maps, next, people, makeActor);
      scene.add(hero.root);
      companions = party(scene, makeActor, next, hero, state.facts);
      if (economical) simplify();
      snap = true;
      pitch = 0.146;
      distance = 4.75;
    }
    field = next;
    facts = state.facts;
    stage.sync(facts);
    let [x, z, a] = state.position;
    if (
      !field.free(x, z) ||
      field.gates.some((g) => g.point.locked && Math.abs(g.z - z) < g.half && x * Math.sign(g.x) > 7)
    )
      [x, z, a] = [0, 18, 0];
    pos.set(x, height(x, z), z);
    companions.place();
    hero.ribbon.visible = !!state.facts.home;
    hero.letter.visible = !!facts.dispatch && !facts.ada;
    yaw = wrap(a);
    if (snap) hero.root.rotation.y = Math.PI - yaw;
    stop();
  }
  function stop() {
    path = [];
    target = null;
    keys.clear();
    stick.x = stick.y = 0;
    moving = false;
  }
  function goto(x, z, p = null) {
    const points = route(field, pos.x, pos.z, x, z, p ? 1.55 : 0.45);
    if (!points) return false;
    path = points;
    target = p;
    return true;
  }
  function point(clientX, clientY) {
    ray.setFromCamera(
      { x: (2 * clientX) / canvas.clientWidth - 1, y: 1 - (2 * clientY) / canvas.clientHeight },
      camera
    );
    const hit = ray.intersectObject(floor, false)[0]?.point;
    return hit && goto(hit.x, hit.z);
  }
  function walk(dt) {
    if (keys.has('q')) yaw -= dt * 2;
    if (keys.has('r')) yaw += dt * 2;
    yaw = wrap(yaw);
    let dx =
      Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft')) + stick.x;
    let dz = Number(keys.has('s') || keys.has('arrowdown')) - Number(keys.has('w') || keys.has('arrowup')) + stick.y;
    const speed = keys.has('shift') ? 6 : 3.65;
    let step = dt * speed;
    if (dx || dz) {
      path = [];
      target = null;
      const len = Math.hypot(dx, dz);
      const a = Math.atan2(dx, dz) - yaw;
      dx = Math.sin(a);
      dz = Math.cos(a);
      step *= Math.min(1, len);
    } else if (path.length) {
      const [x, z] = path[0];
      const dist = Math.hypot(x - pos.x, z - pos.z);
      dx = (x - pos.x) / (dist || 1);
      dz = (z - pos.z) / (dist || 1);
      step = Math.min(dist, dt * 4.9);
      if (dist <= step + 0.001) path.shift();
      const heading = Math.atan2(dx, -dz);
      if (!soft) yaw += wrap(heading - yaw) * Math.min(1, dt * 3.7);
    }
    const old = pos.clone();
    if (dx || dz) {
      if (field.free(pos.x + dx * step, pos.z + dz * step)) {
        pos.x += dx * step;
        pos.z += dz * step;
      } else {
        if (field.free(pos.x + dx * step, pos.z)) pos.x += dx * step;
        if (field.free(pos.x, pos.z + dz * step)) pos.z += dz * step;
      }
      pos.y = height(pos.x, pos.z);
      hero.root.rotation.y += wrap(Math.atan2(dx, dz) - hero.root.rotation.y) * Math.min(1, dt * 16);
    }
    moving = old.distanceTo(pos) > 0.0001;
    if (!moving && path.length && step > 0.01) stop();
    if (!path.length && target) {
      const arrived = target;
      target = null;
      if (near(arrived)) return arrived;
    }
    return null;
  }
  const range = (p) => Math.hypot(p.x - pos.x, p.z - pos.z);
  const near = (p) => range(p) < 2.58 && field.visible(pos.x, pos.z, p.x, p.z);
  function nearest() {
    return field.sites.filter((p) => !p.done && near(p)).sort((a, b) => range(a) - range(b))[0];
  }
  function dialogue(point, line) {
    focus = point;
    speaker = line?.speaker;
    if (!point) stage.reset();
    else {
      stop();
      stage.cue(line.cue, t);
      hero.root.rotation.y = Math.atan2(point.x - pos.x, point.z - pos.z);
    }
  }
  function frame(dt, paused) {
    if (paused) dt = 0;
    t += dt;
    let arrived = null;
    if (!focus && !paused) {
      const steps = Math.ceil(dt / 0.044);
      for (let i = 0; i < steps && !arrived; i++) arrived = walk(dt / steps);
    }
    if (!economical) {
      slowFrames = dt > 0.06 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
      if (slowFrames >= 10) {
        economical = true;
        simplify();
      }
    }
    const event = stage.update(t, dt);
    for (const fn of animate) fn(t);
    const { cue, age } = event;
    let motion = 'Idle_Loop';
    if (focus && cue === 'gather' && age < 1.4) motion = 'Farm_Harvest';
    else if (focus && speaker === 'aren') motion = 'Idle_Talking_Loop';
    else if (moving) motion = keys.has('shift') ? 'Sprint_Loop' : 'Jog_Fwd_Loop';
    hero.root.visible = !(focus && !soft && ['launch', 'flight'].includes(cue) && field.zone === 'city');
    hero.update(dt, motion);
    for (const [id, actor] of people) {
      const point = actor.root.position;
      const bearing = Math.atan2(pos.x - point.x, pos.z - point.z);
      actor.root.rotation.y += wrap(bearing - actor.root.rotation.y) * Math.min(1, dt * 5);
      if (actor.name === 'edric') {
        const origin = field.sites.find((p) => p.id === id);
        const lapse = event.departure;
        const vanish = field.zone === 'cinder' && facts.king;
        actor.root.visible = !vanish && (!event.crossed || lapse < 1.5);
        const x = origin.x + lapse * (field.zone === 'cinder' ? -4.2 : 0);
        const z = origin.z - (event.falling ? 0 : lapse * 3.18);
        point.set(x, height(x, z), z);
        if (event.crossed) actor.root.rotation.y = field.zone === 'cinder' ? -2.24 : Math.PI;
        if (event.falling) point.y -= Math.max(0, lapse - 0.32) ** 2 * 2.7;
        if (event.crossed && cue === 'gate') point.y += Math.min(1.5, lapse * 1.38);
        if (event.crossed) {
          actor.update(dt, 'Jog_Fwd_Loop');
          continue;
        }
      }
      if (actor.name === 'mara') actor.root.visible = hero.root.visible;
      actor.update(dt, focus && speaker === actor.name ? 'Idle_Talking_Loop' : 'Idle_Loop');
    }
    const shoulder = camera.aspect < 0.85 ? 0.16 : 0.65;
    const aim = pos.clone().add(vector(shoulder * Math.cos(yaw), 1.36, shoulder * Math.sin(yaw)));
    const zoom = distance * (camera.aspect < 0.82 ? 1.16 : 1);
    let eye = aim
      .clone()
      .add(
        vector(
          -Math.sin(yaw) * zoom * Math.cos(pitch),
          zoom * Math.sin(pitch),
          Math.cos(yaw) * zoom * Math.cos(pitch)
        )
      );
    if (focus && !soft) {
      const other = vector(focus.x, height(focus.x, focus.z), focus.z);
      const tall = people.has(focus.id) || ['post', 'lamp', 'board', 'rail', 'staff', 'flag'].includes(focus.kind);
      const subject = other.clone().add(vector(0, tall ? 1.04 : 0.57, 0));
      const along = other.clone().sub(pos).setY(0).normalize();
      if (!along.length()) along.z = -1;
      const across = vector(-along.z, 0, along.x);
      aim.lerp(subject, camera.aspect < 0.8 ? 0.48 : 0.65);
      aim.y -= 0.28;
      eye = aim
        .clone()
        .addScaledVector(across, camera.aspect < 1 ? Math.max(4.6, 2.4 / camera.aspect) : 3.2)
        .addScaledVector(along, -1.64);
      eye.y += people.has(focus.id) ? 0.83 : 1.54;
      if (cue === 'launch') {
        aim.copy(event.shipPosition).add(vector(0, 2.37, 0));
        eye = aim.clone().add(vector(-2.8, 4.65, camera.aspect < 1 ? 23 : 14));
      } else if (cue === 'flight') {
        aim.copy(event.shipPosition).add(vector(0, 0.68, 0));
        eye = aim.clone().add(vector(1, 1.67, camera.aspect < 1 ? 8 : 5.2));
      } else if (cue === 'circles') {
        const [x, z] = field.circle;
        aim.set(x, height(x, z) + 2.2, z);
        eye = aim.clone().add(vector(field.zone === 'willow' ? -4.8 : 1.2, 0.85, camera.aspect < 1 ? 16 : 12));
      } else if (['gate', 'ignite', 'eclipse', 'fall', 'break', 'answer'].includes(cue)) {
        const [x, z] = field.circle;
        aim.set(x, 2.72, z);
        eye = aim.clone().add(vector(2, 0.52, camera.aspect < 1 ? 16 : 13));
        if (event.falling) {
          aim.set(x, 0.11, z + 4.5);
          eye = aim.clone().add(vector(6.9, 4.5, 5.5));
        }
      } else if (cue === 'drain') {
        aim.set(-10, -0.34, -1.1);
        eye = aim.clone().add(vector(-7, 6.8, 5.5).multiplyScalar(camera.aspect < 1 ? 1.3 : 1));
      } else if (cue === 'boats' || cue === 'turn') {
        aim.set(field.zone === 'green' ? -11 : 10, 0.38, 2);
        eye = aim.clone().add(vector(3, 3, 8));
      } else if (cue === 'smoke') {
        aim.set(1, 6, -24);
        eye.set(0, 5, -13);
      }
    }
    // Pull forward rather than looking through trunks, walls or steep slopes.
    if (
      !focus ||
      ![
        'launch',
        'flight',
        'gate',
        'fall',
        'ignite',
        'eclipse',
        'break',
        'boats',
        'turn',
        'smoke',
        'answer',
        'circles',
        'drain',
      ].includes(cue)
    ) {
      const span = eye.distanceTo(aim);
      for (let d = 0.48; d < span; d += 0.15) {
        const test = aim.clone().lerp(eye, d / span);
        const h = test.y - height(test.x, test.z);
        if (h < 0.24 || field.blocked(test.x, test.z, 0.14, Math.max(h, 1.55))) {
          eye.lerpVectors(aim, eye, Math.min(1, Math.max(0.94, d - 0.24) / span));
          break;
        }
      }
    }
    const mix = snap || soft ? 1 : 1 - Math.exp(-dt * (focus ? 5 : 15));
    camera.position.lerp(eye, mix);
    look.lerp(aim, mix);
    snap = false;
    camera.lookAt(look);
    camera.updateMatrixWorld();
    companions.follow(dt, camera, speaker, focus);
    sun.position.copy(pos).add(vector(-29, 32, 11));
    sun.target.position.copy(pos);
    if (t - lastShadow > (economical ? 0.38 : 0.062) || lastShadow < 0) {
      renderer.shadowMap.needsUpdate = true;
      lastShadow = t;
    }
    renderer.render(scene, camera);
    return arrived;
  }
  function project(p) {
    const bearing = wrap(Math.atan2(p.x - pos.x, pos.z - p.z) - yaw);
    const v = vector(p.x, height(p.x, p.z) + (people.has(p.id) ? 2.48 : p.kind === 'cap' ? 1.11 : 2.36), p.z).project(
      camera
    );
    return { x: (v.x + 1) * 50, y: (1 - v.y) * 50, behind: v.z > 1 || v.z < 0, dist: range(p), bearing };
  }
  return {
    load,
    frame,
    project,
    point,
    goto,
    nearest,
    dialogue,
    stop,
    keys,
    stick,
    position: () => [pos.x, pos.z, wrap(yaw)],
    rotate: (x, y) => {
      yaw = wrap(yaw + x * 0.005);
      pitch = bound(pitch + y * 0.004, -0.09, 0.89);
    },
    zoom: (delta) => (distance = bound(distance + delta * 0.004, 2.7, 8)),
    reduce: (value) => {
      soft = value;
    },
    field: () => field,
  };
}
