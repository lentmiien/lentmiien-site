import * as T from 'three';
import { Batch, mesh, group, tau } from './geometry.js';
import { prop } from './scenery.js';

const { terrain, random } = AdventureField;
const clamp = (value) => Math.max(0, Math.min(value, 1));
const brass = 0xc98e36;

function ship(scene, maps, air) {
  const hull = group(scene);
  const b = new Batch(maps);
  b.put('ball', 0x70391e, 0, 0, 0, 3.8, 0.83, 1.28, null, 'wood');
  b.box(0xb98d61, 0, 0.49, 0, 6.4, 0.21, 2.1, null, 'wood');
  for (const side of [-1, 1]) {
    b.box(brass, 0, 0.68, side, 6.3, 0.11, 0.12);
    for (let j = -2; j <= 2; j++) {
      b.put('ring', brass, j * 1.1, 0.05, 1.23 * side, 0.18, 0.18, 0.18);
      b.box(0x694328, j * 1.17, 0.85, side, 0.12, 0.58, 0.12);
    }
    b.box(0x5c3721, 0, 1.19, side, 6.12, 0.11, 0.11);
  }
  if (air) {
    b.put('ball', 0xffd995, 0, 4.91, 0, 5.23, 2.18, 2.24);
    for (let i = -3; i <= 3; i++) {
      const r = 2.26 * Math.sqrt(1 - (i * 0.244) ** 2);
      b.put('ring', i % 2 ? 0x943519 : 0x804827, i * 1.26, 4.91, 0, r * 0.95, r, 0.69, [0, Math.PI / 2, 0]);
    }
    for (const side of [-1, 1])
      for (const j of [-1, 1]) {
        b.beam(0x63351e, [side * 2.53, 0.6, j], [side * 3.7, 4.9, 1.61 * j], 0.046);
        b.beam(0x63351e, [side * 1.26, 0.6, j], [side * 1.26, 4.9, 2.24 * j], 0.046);
      }
    b.box(0xb3381e, -4.44, 5, 0, 1.78, 3.4, 0.18, [0, 0, 0.46]);
    b.box(0xb3381e, -4.44, 5, 0, 1.78, 0.18, 3.6);
    b.put('gem', 0x4af4ff, 3.51, 0.79, 0, 0.38, 0.81, 0.38, null, 'light');
  } else {
    for (let i = -2; i <= 2; i++) b.box(0xa3724a, i * 1.16, 0.82, 0, 0.43, 0.13, 1.95);
  }
  b.finish(hull);
  return hull;
}

function warden(scene, maps, x, y, z) {
  const body = group(scene, x, y, z);
  const b = new Batch(maps);
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      b.put('gem', j % 2 ? 0x3ebbd2 : 0x225478, sign * (1.4 + 0.42 * j), 1.6, 0, 0.42, 1.7 + j * 0.36, 0.46, [
        0,
        0,
        -sign * (0.4 + j * 0.16),
      ]);
    }
    b.put('gem', 0x87e7ff, sign * 0.64, 2.54, 0, 0.27, 1.1, 0.24, [0, 0, -sign * 0.42]);
    b.rock(0x214264, sign * 1.5, 0.44, 0.44, 0.79, 1.12, 0.69);
    b.put('gem', 0xffbe4b, sign * 0.28, 1.97, 0.84, 0.21, 0.06, 0.092, null, 'light');
  }
  b.rock(0x143854, 0, 0.43, 0, 1.52, 1.71, 0.93);
  b.rock(0x345678, 0, 1.96, 0, 0.89, 0.85, 0.88);
  b.put('gem', 0x6bfaff, 0, 0.25, 0.92, 0.44, 0.81, 0.41, null, 'light');
  b.finish(body);
  return body;
}

// Water backs up in the low ground behind the mill. The shallow lane stays
// walkable. Both the early rescue and the late repair can open this sluice.
function spillway(scene, maps, base) {
  const gate = group(scene, -10, 0, 0.26);
  const planks = new Batch(maps);
  for (let i = 0; i < 4; i++) planks.box(0xb7713b, 0, 0.25 * i - 0.15, 0, 3.7, 0.24, 0.14);
  for (const sign of [-1, 1]) {
    planks.box(0x343942, sign * 1.47, 0.22, 0.09, 0.14, 1.03, 0.09);
    planks.beam(0x75502c, [sign * 1.42, 0.61, 0.12], [0, -0.15, 0.12], 0.083);
    base.box(0x8e613d, -10 + sign * 1.93, 0.64, 0.26, 0.32, 2.89, 0.44);
    base.box(brass, -10 + sign * 1.93, 1.73, 0.26, 0.35, 0.2, 0.47);
    base.box(0x9c917d, -10 + sign * 4.43, 0.01, 0.26, 4.89, 1.14, 0.46, null, 'stone');
    base.box(0xb9b19e, -10 + sign * 4.43, 0.63, 0.26, 4.93, 0.13, 0.53);
  }
  base.box(0x906343, -10, 1.98, 0.26, 4.52, 0.27, 0.42);
  base.box(0x56351d, -10, 1.42, -4.45, 1.63, 2.22, 0.27);
  base.box(0x875834, -10, 2.54, -4.41, 1.94, 0.2, 0.31);
  base.put('ball', brass, -10.55, 1.35, -4.24, 0.079, 0.079, 0.079);
  for (const sign of [-1, 1]) base.box(0x90572c, -10 + sign * 0.79, 1.45, -4.4, 0.12, 2.12, 0.28);
  base.beam(0x885733, [-9, 0.96, -2.5], [-9, 1.29, -4.28], 0.057);
  for (let i = 0; i < 5; i++) {
    base.box(0xb9b19e, -10, 0.04 + i * 0.083, -2.52 - i * 0.44, 2.2, 0.11, 0.45);
    if (i % 2 === 0) base.pole(0x885733, -9, 0.5 + i * 0.083, -2.52 - i * 0.44, 0.052, 0.97);
  }
  planks.finish(gate);

  // Lower the water through the actual sloping terrain, so the shoreline
  // retreats from the mill stairs towards the river as the boards rise.
  const sheet = new T.PlaneGeometry(17, 12, 68, 48).rotateX(-Math.PI / 2);
  const vertices = sheet.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      z = vertices.getZ(i);
    const rim = Math.hypot(x / 8.5, (z - 4) / 10);
    vertices.setY(i, -0.6 * T.MathUtils.smoothstep(rim, 0.61, 1));
  }
  const water = mesh(
    scene,
    sheet,
    new T.ShaderMaterial({
      transparent: true,
      uniforms: { time: { value: 0 } },
      vertexShader: `
      varying vec3 p;
      void main() {
        p = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
      fragmentShader: `
      varying vec3 p;
      uniform float time;
      void main() {
        float wave = sin(p.z * 15. - time + sin(p.x * 2.1)) + sin(p.x * 5. - time + p.z * 12.);
        float foam = smoothstep(1.59, 1.95, wave);
        vec3 water = mix(vec3(.018,.116,.13), vec3(.23,.49,.5), .37 + wave*.17);
        gl_FragColor = vec4(water + foam * .43, .82 + foam * .18);
        #include <colorspace_fragment>
      }`,
    }),
    -10,
    0.32,
    -5.69
  );
  return (t, age) => {
    gate.position.y = T.MathUtils.smoothstep(age, 0.32, 1.8) * 1.03;
    water.material.uniforms.time.value = t * 1.4 + Math.min(3, age) * 4;
    water.position.y = 0.36 - 0.4 * T.MathUtils.smoothstep(age, 0.77, 3.4);
    water.visible = age < 3.4;
  };
}

export function events(scene, maps, field, people, makeActor) {
  const { zone, circle } = field;
  const rand = random(535);
  const base = new Batch(maps);
  const changing = [];
  const effects = [];
  const population = [];
  let facts,
    cue = '',
    start = 0,
    shipPosition;
  const triggered = new Map();
  const height = (x, z) => terrain(zone, x, z);
  const elapsed = (name, t) => (triggered.has(name) ? t - triggered.get(name) : 0);
  function particles(x, y, z, size, color, count, rise, width) {
    const pos = new Float32Array(count * 3);
    const data = Array.from({ length: count }, () => [rand(), rand() - 0.5, rand() - 0.5]);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    const material = new T.PointsMaterial({ color, size, transparent: true, opacity: 0.68, depthWrite: false });
    const points = new T.Points(geo, material);
    points.position.set(x, y, z);
    points.frustumCulled = false;
    scene.add(points);
    effects.push((t) => {
      data.forEach(([offset, u, v], i) => {
        const f = (offset + t * 0.26) % 1;
        pos[i * 3] = u * width + Math.sin(offset * 33 + t) * 0.24 + f * 0.25;
        pos[i * 3 + 1] = rise * f;
        pos[i * 3 + 2] = v * width;
      });
      geo.attributes.position.needsUpdate = true;
    });
    return points;
  }
  function flames(x, z) {
    const y = height(x, z);
    const fire = group(scene, x, y, z);
    const b = new Batch(maps);
    for (let j = 0; j < 10; j++) {
      const a = j * 2.4;
      b.pole(
        j % 2 ? 0xffb126 : 0xf35212,
        0.38 * Math.sin(a),
        0.52,
        0.38 * Math.cos(a),
        0.29,
        1 + rand() * 1.4,
        0,
        'light',
        [0, 0, rand() * 0.6]
      );
    }
    b.finish(fire);
    const light = new T.PointLight(0xff752e, 8, 5);
    fire.add(light);
    particles(x, y, z, 0.066, 0xffbc56, 47, 3, 1.1);
    particles(x, y + 1.1, z, 0.46, 0x695c57, 40, 6.3, 1.3);
    effects.push((t) => {
      fire.scale.y = 0.8 + 0.15 * Math.sin(14 * t) + 0.12 * Math.cos(t * 10);
      light.intensity = 7 + 2 * Math.cos(t * 11);
    });
  }
  for (const p of field.props) if (p.kind === 'fire') flames(p.x, p.z);
  if (zone === 'city') {
    const cart = field.props.find((p) => p.kind === 'cart');
    const bread = group(scene, cart.x, 1.33, cart.z);
    const basket = new Batch(maps);
    basket.box(0xffebc3, 0, -0.02, 0, 1.93, 0.08, 1.19);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        basket.put('ball', 0xcd7128, i * 0.6, 0.07, j * 0.4, 0.28, 0.17, 0.19);
        for (let k = -1; k <= 1; k++)
          basket.put(
            'ball',
            0xffd892,
            i * 0.6 + k * 0.097,
            0.23 - Math.abs(k) * 0.013,
            j * 0.4,
            0.015,
            0.019,
            0.08,
            [0, 0.5, 0]
          );
      }
    }
    basket.finish(bread);
    changing.push(() => (bread.visible = !facts.ada));
  }
  for (const p of field.sites) {
    const y = height(p.x, p.z);
    if (AdventureStory.cast[p.kind]) {
      const actor = makeActor(p.kind, zone);
      actor.root.position.set(p.x, y, p.z);
      scene.add(actor.root);
      people.set(p.id, actor);
      if (p.id === 'fire') {
        const x = p.x + 1.8,
          z = p.z + 0.7;
        flames(x, z);
        for (let i = 0; i < 3; i++)
          base.beam(0x61432d, [x + Math.sin((i * tau) / 3), y, z + Math.cos((i * tau) / 3)], [x, y + 1.82, z], 0.055);
        base.pole(0x26222a, x, y + 1.42, z, 0.021, 0.75);
        base.put('ball', 0x302c2a, x, y + 0.97, z, 0.43, 0.37, 0.43);
        base.pole(0xb25821, x, y + 1.16, z, 0.38, 0.045);
      }
      continue;
    }
    const obj = group(scene, p.x, y, p.z);
    const batch = new Batch(maps);
    prop(batch, p, 0, 0, 0);
    batch.finish(obj);
    if (p.kind === 'post') {
      const letters = group(obj, 0, 1.46, 0.38);
      const mail = new Batch(maps);
      for (let i = 0; i < (p.id === 'dispatch' ? 1 : 3); i++) {
        mail.box(i === 1 ? 0xd2ba91 : 0xffedbc, 0.05 * (i - 1), 0.04 * i, i * 0.044, 0.47, 0.028, 0.31, [
          0.42 + 0.16 * i,
          0.28 * (1 - i),
          0,
        ]);
      }
      mail.finish(letters);
      changing.push(() => (letters.visible = !facts[p.id]));
    }
    if (p.kind === 'lamp') {
      const lamp = new T.PointLight(0xffaf38, 0, 6);
      lamp.position.y = 1.44;
      obj.add(lamp);
      effects.push((t) => {
        lamp.intensity = facts.beacon ? 4 : 1 + Math.sin(clamp(elapsed('signal', t)) * Math.PI) * 16;
      });
    }
    if (p.kind === 'cap') changing.push(() => (obj.visible = !facts[p.id]));
    if (p.kind === 'wheel')
      effects.push((t) => {
        const angle = -Math.min(1, elapsed('wheel', t)) * tau * 2;
        obj.rotation.z = angle;
        obj.position.set(p.x + Math.sin(angle), y + 1 - Math.cos(angle), p.z);
      });
    if (p.kind === 'vent') {
      const steam = particles(p.x, y, p.z, 0.39, 0xffd6c6, 85, 3.9, 1.15);
      effects.push((t) => (steam.visible = t % 4 < 0.7 || (t % 4 > 1 && t % 4 < 1.7)));
    }
  }
  for (const g of field.gates) {
    const door = group(scene, g.x, 0, g.z);
    const b = new Batch(maps);
    for (let i = -4; i <= 4; i++) b.box(brass, 0, 1.52, i * 0.32, 0.12, 3.62, 0.12);
    for (let i = 0; i < 3; i++) b.box(0x75462a, 0, 0.3 + i * 1.13, 0, 0.22, 0.21, 3.2);
    b.finish(door);
    changing.push(() => (door.visible = !!AdventureStory.sites(facts).find((p) => p.id === g.point.id).locked));
  }
  if (circle) {
    const [x, z] = circle,
      y = height(x, z);
    base.pole(0x888581, x, y + 0.13, z, 1.38, 0.69, 0.97, 'stone', null, 16);
    const arch = group(scene, x, y, z);
    const frame = new Batch(maps);
    frame.put('ring', brass, 0, 3.54, 0, 3.68, 3.68, 3.68);
    frame.put('ring', 0x30445a, 0, 3.54, 0, 3.15, 3.15, 2.13);
    // The sockets in the arch mirror the lights in the journal. The fifth
    // and seventh can light up on camera before their scene is committed.
    const sockets = new T.InstancedMesh(new T.OctahedronGeometry(), new T.MeshBasicMaterial(), 7);
    const socket = new T.Object3D();
    socket.scale.set(0.36, 0.75, 0.33);
    for (let i = 0; i < 7; i++) {
      const a = (i * tau) / 7;
      socket.position.set(Math.sin(a) * 3.43, 3.54 + Math.cos(a) * 3.43, 0.26);
      socket.rotation.z = -a;
      socket.updateMatrix();
      sockets.setMatrixAt(i, socket.matrix);
    }
    arch.add(sockets);
    const dark = new T.Color(0x213348);
    const lit = new T.Color(0x89faff);
    let previous = -1;
    effects.push(() => {
      let count = AdventureStory.crystals(facts);
      if (triggered.has('ignite')) count = 5;
      if (triggered.has('gate') || triggered.has('fall')) count = 7;
      if (triggered.has('break')) count = 0;
      if (previous === count) return;
      for (let i = 0; i < 7; i++) sockets.setColorAt(i, i < count ? lit : dark);
      sockets.instanceColor.needsUpdate = true;
      previous = count;
    });
    frame.finish(arch);
    const fragments = group(scene, x, y + 2.61, z);
    const shardBatch = new Batch(maps);
    for (let i = 0; i < 26; i++) {
      shardBatch.put(
        'gem',
        i % 3 ? 0x80edff : 0xf9fffd,
        rand() * 2 - 1,
        rand() * 1.5 - 0.75,
        rand() - 0.5,
        0.044,
        0.09,
        0.058,
        [rand(), rand(), i],
        'light'
      );
    }
    shardBatch.finish(fragments);
    const gem = mesh(
      scene,
      new T.OctahedronGeometry(1),
      new T.MeshStandardMaterial({
        color: 0x7ceaf9,
        metalness: 0.35,
        roughness: 0.24,
        emissive: 0x0b879c,
        flatShading: true,
      }),
      x,
      y + 2.6,
      z
    );
    const flash = new T.PointLight(0x54ceff, 4, 12);
    flash.position.set(x, y + 2.3, z + 1.2);
    scene.add(flash);
    const portal = mesh(
      scene,
      new T.CircleGeometry(3.08, 48),
      new T.MeshBasicMaterial({
        color: 0x7ff8ff,
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.68,
      }),
      x,
      y + 3.54,
      z
    );
    const dust = particles(x, y, z, 0.078, 0xacffff, 99, 6, 3.3);
    effects.push((t) => {
      const breaking = elapsed('break', t);
      fragments.visible = breaking > 0 && breaking < 1.8;
      fragments.scale.setScalar(clamp(breaking * 1.7) * 5.5 * (1 - clamp((breaking - 1.2) * 1.7)));
      fragments.rotation.y = breaking;
      fragments.position.y = y + 2.61 + breaking * 4 - 3 * breaking * breaking;
      const active = zone !== 'cinder' || facts.king || triggered.has('ignite');
      const drop = zone === 'cinder' && !facts.king ? 4 * (1 - clamp(elapsed('ignite', t) * 1.25)) : 0;
      gem.position.y = y + 2.61 + Math.sin(t * 1.75) * 0.24 + drop;
      gem.rotation.y = t * 0.86;
      gem.scale.set(0.89, 2.12, 0.89).multiplyScalar(1 - clamp(breaking * 1.8));
      arch.rotation.z = elapsed('eclipse', t) * 0.2;
      arch.position.y = y + 3.54 * (1 - Math.cos(arch.rotation.z));
      arch.position.x = x + 3.54 * Math.sin(arch.rotation.z);
      arch.scale.setScalar(1 - clamp(breaking * 0.67));
      const opened = zone === 'veyra' ? 1 : clamp(Math.max(elapsed('gate', t), elapsed('fall', t) - 0.8));
      portal.scale.setScalar(opened);
      gem.scale.multiplyScalar(zone === 'veyra' ? 0.39 : 1 - opened);
      flash.intensity = active
        ? 9 + 3 * Math.sin(t * 2.6) + opened * 58 + Math.max(0, 1 - Math.abs(drop) * 2) * (drop > 0 ? 70 : 0)
        : 0;
      dust.visible = active;
      dust.scale.x = 1 + breaking * 3;
    });
  }
  if (['wood', 'cinder', 'frost'].includes(zone)) {
    for (const side of [-1, 1]) {
      const soldier = makeActor('guard', zone);
      scene.add(soldier.root);
      const ridge = zone === 'wood';
      effects.push((t, dt) => {
        const sentry = soldier.root;
        const retreat = Math.max(elapsed('launch', t), elapsed('eclipse', t));
        sentry.visible = ridge
          ? !!(facts.copper && facts.fox && facts.bell)
          : (zone === 'frost' || !facts.king) && !triggered.has('ignite');
        const z = ridge ? -22 + Math.sin(t * 0.58) * 1.4 : -9 + Math.sin(t * 0.52) * 1.6;
        const x = ridge ? side * 1.3 : side * (4.9 + Math.min(retreat * 3, 12));
        sentry.position.set(x, height(x, z), z);
        sentry.rotation.y = retreat ? side * 1.57 : Math.cos(t * (ridge ? 0.58 : 0.52)) > 0 ? 0 : Math.PI;
        soldier.update(dt, retreat ? 'Jog_Fwd_Loop' : 'Walk_Loop');
      });
    }
  }
  if (zone === 'wood') {
    const smoke = particles(1, 3, -24, 1.04, 0x544743, 97, 15, 3.12);
    effects.push(() => (smoke.visible = !!(facts.copper && facts.fox && facts.bell)));
  }
  if (zone === 'ash') {
    const drain = spillway(scene, maps, base);
    effects.push((t) => drain(t, facts.clear || facts.marker ? Infinity : elapsed('drain', t)));
  }
  if (zone === 'green' || zone === 'ash') {
    const ferry = ship(scene, maps, false);
    ferry.scale.setScalar(0.79);
    for (let i = 0; i < 3; i++) {
      const extra = makeActor(['fisher', 'weaver', 'farmer'][i]);
      extra.root.position.set(i * 1.69 - 1.69, 0.68, 0);
      ferry.add(extra.root);
      population.push(extra);
    }
    effects.push((t) => {
      ferry.visible = facts.first === zone;
      const move = zone === 'green' ? 'boats' : 'turn';
      const shift = elapsed(move, t);
      ferry.position.set(
        (zone === 'green' ? -1 : 1) * (8 + (facts.saved ? 14 : Math.min(shift * 3, 14))),
        -0.24 + Math.sin(t * 2) * 0.068,
        2
      );
      ferry.rotation.x = Math.sin(t * 1.3) * 0.04;
    });
  }
  if (zone === 'ash' || zone === 'cinder') {
    const beast = warden(scene, maps, zone === 'ash' ? -7 : 6, 2, -1.4);
    effects.push((t) => {
      beast.visible =
        zone === 'ash'
          ? facts.first === 'ash' && !facts.nell && !triggered.has('turn')
          : !facts.king && !triggered.has('ignite');
      beast.position.y = 2.2 + Math.cos(t * 2) * 0.34;
      beast.rotation.y = Math.sin(t) * 0.25;
    });
  }
  if (zone === 'city' || zone === 'frost') {
    const starling = ship(scene, maps, true);
    const north = zone === 'frost';
    shipPosition = starling.position;
    if (!north) {
      for (const [i, name] of ['aren', 'mara'].entries()) {
        const passenger = makeActor(name);
        passenger.root.position.set(i * 2 - 1, 0.865, 0.28);
        passenger.root.rotation.y = i ? -0.9 : 0.9;
        starling.add(passenger.root);
        effects.push((t, dt) => {
          passenger.root.visible = triggered.has('launch');
          if (passenger.root.visible) passenger.update(dt, 'Idle_Loop');
        });
      }
    }
    effects.push((t) => {
      const lift = elapsed('launch', t);
      starling.position.set(
        (north ? -13 : 7) - Math.min(18, lift * 2),
        (north ? 4 : 1.33) + Math.sin(t) * 0.24 + Math.min(12, lift * 2),
        north ? -7 : -20
      );
      starling.rotation.z = 0.046 * Math.cos(t) - clamp(lift) * 0.19;
    });
  }
  if (zone === 'frost') {
    const reply = mesh(
      scene,
      new T.OctahedronGeometry(1),
      new T.MeshBasicMaterial({ color: 0xffed91 }),
      0,
      5.4,
      -14.5
    );
    const glow = new T.PointLight(0xffd158, 0, 10);
    glow.position.set(0, 3, -12.5);
    scene.add(glow);
    effects.push((t) => {
      const age = elapsed('answer', t);
      const light = age < 3 ? Math.sin(Math.PI * (age % 1)) : 0;
      reply.scale.set(0.8, 1.12, 0.8).multiplyScalar(light);
      glow.intensity = light * 74;
    });
    // Separate the two ice lips along a shared fault. Recompute the surface
    // height as the edges move so the sloping snow cannot cover the opening.
    const sections = 34;
    const fault = Array.from({ length: sections + 1 }, (_, i) => {
      const x = (i / sections - 0.5) * 12;
      const width = Math.max(0, 1 - Math.abs(x) / 6);
      return {
        x,
        center: 0.27 * Math.sin(2.4 * x) + 0.21 * Math.sin(x * 5.6),
        width: width * (0.77 + rand() * 0.64),
        glint: rand() * 0.55 + 0.45,
      };
    });
    const layers = [-1.16, -1, -0.75, -0.55, 0, 0.55, 0.75, 1, 1.16];
    const tints = [0x99cde1, 0xeffcff, 0x5997bd, 0x223761, 0x0a1130, 0x1e3155, 0x416f98, 0xb7edff, 0x829fc6];
    const geo = new T.PlaneGeometry(1, 1, sections, layers.length - 1);
    const colors = [];
    for (const tint of tints) {
      for (const part of fault) colors.push(...new T.Color(tint).multiplyScalar(part.glint).toArray());
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const crack = mesh(scene, geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), 0, 0, -11);
    crack.frustumCulled = false;
    const position = geo.attributes.position;
    const chips = group(scene, 0, 0, -11);
    const ice = new Batch(maps);
    for (const { x, center, width } of fault) {
      for (const side of [-1, 1]) {
        const z = center + width * side * 1.19;
        const size = (0.07 + rand() * 0.21) * width;
        ice.rock(0xcbedff, x, height(x, z - 11) + 0.075, z, size * 1.6, size * 0.64, size, [rand(), rand(), rand()]);
      }
    }
    ice.finish(chips);
    effects.push((t) => {
      const age = Math.max(elapsed('fall', t), elapsed('break', t));
      crack.visible = age > 0;
      chips.visible = age > 0.5;
      if (!crack.visible) return;
      const open = clamp(age * 1.45);
      chips.position.y = Math.sin(clamp((age - 0.5) * 2) * Math.PI) * 0.18;
      for (const [row, factor] of layers.entries()) {
        for (const [i, part] of fault.entries()) {
          const { x, center, width } = part;
          const split = clamp(open * 1.8 - Math.abs(x) * 0.14);
          const z = center + factor * width * split;
          const ridge = 0.11 * Math.max(0, 1 - 5 * Math.abs(1 - Math.abs(factor))) * width;
          position.setXYZ(row * (sections + 1) + i, x, height(x, z - 11) + 0.055 + ridge, z);
        }
      }
      position.needsUpdate = true;
    });
    const moon = mesh(
      scene,
      new T.CircleGeometry(6, 64),
      new T.MeshBasicMaterial({ color: 0xffbd80, fog: false }),
      5,
      17,
      -52
    );
    const shadow = mesh(
      scene,
      new T.CircleGeometry(5.78, 64),
      new T.MeshBasicMaterial({ color: 0x392b4a, fog: false }),
      7,
      17.36,
      -51.7
    );
    effects.push((t) => (shadow.position.x = moon.position.x + 2.9 * (1 - clamp(elapsed('eclipse', t) * 0.43))));
    particles(0, 0, 0, 0.055, 0xe9ffff, 1700, -13, 49).position.y = 12;
  }
  if (zone === 'veyra' || zone === 'wood') particles(0, 0, 0, 0.04, 0xffefaa, 405, 4, 42);
  base.finish(scene);
  return {
    sync(next) {
      facts = next;
      changing.forEach((fn) => fn());
    },
    cue(name, t) {
      if (name && cue !== name) {
        triggered.set(name, t);
        start = t;
      }
      cue = name;
    },
    reset() {
      triggered.clear();
      cue = '';
    },
    update(t, dt) {
      for (const person of population) person.update(dt, 'Idle_Loop');
      for (const fn of effects) fn(t, dt);
      return {
        cue,
        age: t - start,
        shipPosition,
        crossed: triggered.has('gate') || triggered.has('break') || triggered.has('ignite') || triggered.has('fall'),
        falling: triggered.has('fall') || triggered.has('break'),
        departure: Math.max(elapsed('gate', t), elapsed('break', t), elapsed('ignite', t), elapsed('fall', t)),
      };
    },
  };
}
