import * as T from '../vendor/three.module.min.js';
import './field.js';
import { FollowCamera } from './camera.js';
import { loadCouriers } from './couriers.js';
import { loadSurfaces } from './terrain.js';
import { landscapes } from './landscape.js';
import { lightWorld } from './lighting.js';
import { makeLeaves } from './foliage.js';
import { grassAtlas } from './meadow.js';
import { aimHeight, animalHeight, wildlife } from './wildlife.js';
import { feedback } from './effects.js';
import { RenderBudget } from './detail.js';

const { distance, stride, clamp } = globalThis.BellwardField;
const bearing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

function actor(model, kind, data, look, height, angle) {
  const p = model.root;
  p.rotation.y = angle;
  p.position.set(data.x, 0, data.z);
  return {
    model,
    kind,
    data,
    look,
    height,
    angle,
    speed: 0,
    retired: 0,
    gesture: 0,
    desired: { x: data.x, z: data.z }
  };
}

function placeActor(a, relief, dt, local) {
  const mesh = a.model.root;
  const pos = mesh.position;
  const { desired, data } = a;
  const near = a.kind === 'player';
  const oldX = pos.x,
    oldZ = pos.z;
  pos.x = T.MathUtils.damp(pos.x, desired.x, local ? 22 : near ? 13 : 9.8, dt);
  pos.z = T.MathUtils.damp(pos.z, desired.z, local ? 22 : near ? 13 : 9.8, dt);
  pos.y = relief.surface(pos.x, pos.z);
  const travelled = Math.hypot(pos.x - oldX, pos.z - oldZ);
  const speed = Math.min(6.2, travelled / Math.max(dt, 0.003));
  a.speed = T.MathUtils.damp(a.speed, speed, local ? 17 : 9, dt);
  a.gesture = Math.max(0, a.gesture - dt);
  if (a.focus) a.angle = bearing(pos, a.focus);
  else if (a.gesture > 0 && a.looking) a.angle = bearing(pos, a.looking);
  else if (!near) a.angle = data.angle;
  // A small positional correction on release must not turn a stationary courier around.
  else if (a.moving) a.angle = a.heading;
  const turn = a.angle - mesh.rotation.y;
  mesh.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-15 * dt));
  const fighting = a.kind === 'animal' ? data.phase : !!a.focus || a.ready;
  let pitch = 0;
  const foe = near && (a.focus || (a.gesture > 0 && a.looking));
  if (foe && animalHeight[foe.name]) {
    const aim = aimHeight(foe.name);
    const delta = pos.y + 1.24 - relief.surface(foe.x, foe.z) - aim;
    pitch = clamp(Math.atan2(delta, Math.max(1.4, distance(pos, foe))), -0.32, 0.66);
  }
  a.model.update(dt, a.speed, fighting, pitch);
}

export async function makeScene(canvas, catalog) {
  // The page never shows through the sky. An opaque surface keeps partially
  // covered grass samples from picking up the page colour during compositing.
  const context = canvas.getContext('webgl2', {
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance'
  });
  if (!context) throw new Error('WebGL 2 is unavailable');
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true });
  const camera = new FollowCamera();
  const scene = new T.Scene();
  const [makePerson, maps] = await Promise.all([loadCouriers(), loadSurfaces(renderer)]);
  Object.assign(maps, makeLeaves(renderer, maps), { blades: grassAtlas() });
  const lighting = lightWorld(renderer, scene, maps);
  const terrain = landscapes(catalog.zones, maps, renderer, scene, camera.lens);
  const effects = feedback(scene, camera.lens);
  const actors = new Map();
  const projectPoint = new T.Vector3();
  const screen = { width: 0, height: 0 };
  const budget = new RenderBudget();
  let area,
    hero,
    previousId = 0,
    previousAt = 0,
    received = 0,
    low = false,
    adaptive = true,
    still = false;
  const retire = (a) => {
    actors.delete(a.key);
    a.model.root.removeFromParent();
    a.model.dispose?.();
  };

  function resize() {
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    screen.width = width;
    screen.height = height;
    budget.configure(width, height, devicePixelRatio, low, adaptive);
    renderer.setPixelRatio(budget.scale);
    renderer.setSize(width, height, false);
    camera.resize(width, height);
  }
  resize();
  window.addEventListener('resize', resize);

  function quality(reduced, automatic) {
    low = reduced;
    adaptive = automatic;
    area?.quality(low);
    renderer.shadowMap.enabled = !low;
    renderer.shadowMap.needsUpdate = true;
    resize();
  }

  function project(data, height = 0) {
    const key = data.key ?? data.id ?? data.name;
    const p = actors.get(key)?.model.root.position;
    if (p) projectPoint.copy(p);
    else projectPoint.set(data.x, area.field.surface(data.x, data.z), data.z);
    projectPoint.y += height;
    projectPoint.project(camera.lens);
    if (Math.abs(projectPoint.z) > 1 || Math.abs(projectPoint.x) > 1 || Math.abs(projectPoint.y) > 1) return null;
    return { x: ((1 + projectPoint.x) * screen.width) / 2, y: ((1 - projectPoint.y) * screen.height) / 2 };
  }

  function changeField(id) {
    for (const a of actors.values()) retire(a);
    effects.clear();
    area = terrain.enter(id);
    area.quality(low);
    lighting.setField(id);
    camera.cut = true;
  }

  // Keep one rig per present person. A costume change only invalidates that particular rig.
  function receive(state, report, cue) {
    const { me, party, looks, people, enemies, events } = state;
    const oldHeading = me.zone === 'room' && area?.field.id !== 'room' ? Math.PI : (hero?.angle ?? Math.PI);
    if (area?.field.id !== me.zone) changeField(me.zone);
    for (const a of actors.values()) a.present = false;
    function show(key, kind, data, look, build, angle, height) {
      let a = actors.get(key);
      if (a && a.look !== look) {
        retire(a);
        a = null;
      }
      if (!a) {
        a = actor(build(), kind, data, look, height, angle);
        a.key = key;
        scene.add(a.model.root);
        actors.set(key, a);
      }
      if (kind === 'player') {
        a.moving = distance(a.data, data) > 0.014;
        if (a.moving) {
          a.heading = bearing(a.data, data);
          a.gesture = 0;
        }
      }
      a.present = true;
      a.data = data;
      a.desired.x = data.x;
      a.desired.z = data.z;
      a.focus = null;
      if (distance(a.model.root.position, data) > 6) {
        a.model.root.position.set(data.x, area.field.surface(data.x, data.z), data.z);
        if (key === me.id) camera.cut = true;
      }
      return a;
    }
    for (const member of party) {
      if (member.zone !== me.zone || member.x === undefined) continue;
      const style = looks.find((item) => item.id === member.id);
      const weapon = style.weapon;
      const local = member.id === me.id;
      const person = show(
        member.id,
        'player',
        member,
        [weapon, style.tempered, style.body, style.feet, style.charm, style.offhand, style.look].join('/'),
        () =>
          makePerson({ ...style, town: area.field.city || area.field.zone.interior || me.zone === 'room' }),
        local ? oldHeading : Math.PI,
        1.93
      );
      person.focus = enemies.find((e) => e.id === style.target);
      if (local) hero = person;
    }
    for (const npc of people) show(npc.name, 'person', npc, npc.name, () => makePerson(npc), npc.angle, 1.94);
    for (const e of enemies) {
      const creature = show(e.key, 'animal', e, e.name, () => wildlife(e), e.angle, animalHeight[e.name]);
      creature.focus =
        e.phase !== 'toll' && party.find((p) => p.zone === me.zone && (e.watch || e.focus) === p.id);
    }
    for (const a of actors.values()) {
      if (a.present || a.retired) continue;
      if (a.kind === 'animal' && distance(a.data, me) < 20) {
        a.retired = 0.72;
      } else retire(a);
    }

    // A short rolling window survives lost polls. Automatic recovery can
    // encounter a restarted world whose new events start at sequence one.
    for (const event of events) {
      if (event.seq <= previousId && !(event.at > previousAt)) continue;
      previousId = event.seq;
      previousAt = event.at;
      const a = actors.get(event.source);
      const recipient = actors.get(event.target);
      if (!a) continue;
      // A poison tick is a private damage number with no fresh attack motion.
      if (event.action === 'poison') {
        report(event, a.data, a.height, 0);
        continue;
      }
      const motion =
        !['splash', 'heal', 'brace', 'toll', 'wave'].includes(event.action) && a.model.play(event.action);
      const target =
        recipient?.data ||
        (event.action === 'listen' || event.action === 'operate'
          ? area.field.zone.solids
          : area.field.zone.sites
        ).find((s) => s.id === event.target && s.id);
      if (target && event.target !== event.source && !['heal', 'splash'].includes(event.action)) {
        a.looking = target;
        a.gesture = 1.1;
      }
      if (event.action === 'talk') recipient?.model.play('talk');
      let delay = 0;
      if (event.amount || event.action === 'cast' || event.action === 'guard') {
        if (!still) delay = effects.contact(event, motion, a, recipient, actors.get(event.primary));
        if (recipient && event.amount && event.action !== 'drink' && event.action !== 'heal') {
          if (recipient.retired) recipient.retired = Math.max(recipient.retired, 0.72 + delay);
          else recipient.hit = delay;
        }
        if (recipient && event.amount && (me.id === event.target || me.id === event.source))
          report(event, recipient.data, recipient.height, delay);
      }
      if (event.action !== 'wave') cue(event, a.data, motion, delay);
    }
    received = performance.now();
  }

  function frame(state, input, selection, dt, now, locked = false) {
    if (budget.sample(dt)) renderer.setPixelRatio(budget.scale);
    const { me } = state;
    const focus = selection ? actors.get(selection.key) : null;
    const relief = area.field;
    hero.focus = locked && focus ? focus.data : state.enemies.find((e) => e.id === me.target);
    hero.ready = !!focus && distance(me, focus.data) < 12;
    // Limit local anticipation to one poll. It affects presentation only and reuses server collision.
    const forecast = still ? 0 : clamp((now - received) / 1000, 0, 0.12) * (input.walk ? 1.65 : 6);
    hero.desired.x = me.x;
    hero.desired.z = me.z;
    stride(
      relief.zone,
      hero.desired,
      forecast * input.x,
      forecast * input.z,
      me,
      state.enemies,
      catalog.creatures
    );
    for (const a of actors.values()) {
      if (a.retired) {
        a.retired -= dt;
        if (a.retired <= 0) {
          retire(a);
          continue;
        }
        if (a.retired <= 0.72 && !a.falling) {
          a.falling = true;
          a.model.play('fall');
        }
      } else if (a.hit !== undefined) {
        a.hit -= dt;
        if (a.hit <= 0) {
          a.hit = undefined;
          a.model.play('hit');
        }
      }
      const mesh = a.model.root;
      const visible = distance(a.data, me) < (low ? 30 : 54);
      if (!visible) {
        mesh.visible = false;
        continue;
      }
      if (!mesh.visible) mesh.position.set(a.data.x, 0, a.data.z);
      mesh.visible = true;
      placeActor(a, relief, dt, a === hero);
    }
    const body = hero.model.root;
    if (locked && focus) {
      const target = focus.model.root.position;
      // Keep tall antlers in the frame at melee range without lifting the view for small prey.
      camera.face(body.position, target, still ? 1 : dt, target.y + Math.max(0, focus.height - 2.55));
    }
    body.visible = camera.follow(body.position, relief, dt);
    const active = hero.speed > 0.25 || me.target !== null || state.events.length > 0;
    lighting.follow(body.position.x, body.position.y, body.position.z, now, active);
    area.update(still ? 0 : now / 1000, selection, me);
    effects.update(
      dt,
      actors,
      relief,
      focus,
      me.target !== null,
      still,
      Math.max(0, now - received),
      low || budget.index > 0
    );
    renderer.render(scene, camera.lens);
    terrain.prepare(now, me);
    return hero.model.foot();
  }
  return {
    camera,
    frame,
    receive,
    quality,
    project,
    reduceMotion(value) {
      still = value;
      if (still) effects.clear();
    }
  };
}
