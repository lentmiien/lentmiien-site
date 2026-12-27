import * as T from '../vendor/three.module.min.js';
import { arrow } from './equipment.js';
import { randomSequence } from './geometry.js';
import { aimHeight } from './wildlife.js';
import { particles } from './particles.js';

const tau = Math.PI * 2;
const wand = { edge: 0xf5af63, core: 0xffedc2, size: 0.68 };
const flash = { edge: 0xff370d, core: 0xffed91, size: 1.18, spell: true };
const coal = { edge: 0xff9a34, core: 0xfffbe2, size: 1, spell: true };
const frost = { edge: 0x55acff, core: 0xd7fcff, size: 1, spell: true };
const song = { edge: 0x39d7c8, core: 0xdcfff4, size: 0.74 };
const mend = { ...song, size: 0.92, rising: true, spell: true };
const steel = { edge: 0xffaf46, core: 0xffefd3, size: 0.82, cuts: 1 };
const feather = { ...steel, size: 0.64, cuts: 0 };
// Mastery cues use the same bounded particle batches as ordinary attacks.
const mastery = {
  citadel: { ...steel, size: 1.12, edge: 0xe99748, motif: 'wall' },
  highChorus: { ...mend, size: 1.04, edge: 0x47aef9, motif: 'chords' },
  galeArrow: { ...feather, size: 0.95, edge: 0x6ffad3, core: 0xeafffb, motif: 'wind' },
  starfall: { ...flash, edge: 0xff5614, motif: 'star' },
  bladeReel: { ...steel, size: 1.04, edge: 0xfa67ac, core: 0xffe0f0, motif: 'blades' },
  deepFurrow: { ...steel, size: 1.08, edge: 0x94ca47, core: 0xffef92, motif: 'roots' }
};
const claws = {
  'Mooncrest hare': { ...steel, edge: 0xffdf93, size: 0.7 },
  'Lantern moth': { ...steel, edge: 0xff923d, cuts: 2 },
  'Tuft hare': { ...steel, edge: 0xff6943, size: 0.55 },
  Copperback: { ...steel, edge: 0xff4627, cuts: 2 },
  'Hush moth': { edge: 0xaf69ff, core: 0xffcaff, size: 0.88, cuts: 2 },
  'Salt hen': { ...steel, edge: 0xf5ae60, size: 0.63 },
  'Mill kite': { ...steel, edge: 0xed7438, cuts: 3 },
  'Wax eel': { ...steel, edge: 0x67d3d9, cuts: 2 },
  'Sedge crab': { ...steel, edge: 0x76e4c3, cuts: 2 },
  Giltwing: { ...steel, edge: 0xf6b62b, size: 0.69 },
  'Tor ram': { ...steel, edge: 0xf18b51, size: 0.95 },
  'Old Bellwether': { ...steel, edge: 0xa3e9ee, size: 1.18, cuts: 3 },
  'The White Bough': { ...steel, edge: 0xffe9bb, size: 1.38, cuts: 3 },
  'Briar hind': { ...steel, edge: 0xaccb6b, size: 1.1, cuts: 2 },
  Ironback: { ...steel, edge: 0x87c2e3, cuts: 2 },
  Cinderback: { ...steel, edge: 0xff5934, cuts: 3 },
  'Rime moth': { ...steel, edge: 0x59ceff, cuts: 2 },
  'Shroud moth': { ...steel, edge: 0xb861ee, cuts: 2 },
  'Hollow Hart': { ...steel, size: 1.08, cuts: 3 }
};

function style(event, source, pose) {
  if (event.action === 'wave') return coal;
  if (source.kind === 'animal') return claws[source.data.name] || steel;
  if (event.skill === 'ether') return { ...mend, edge: 0x47afff, core: 0xdff8ff };
  if (event.action === 'drink' || event.action === 'heal' || !event.amount) return mend;
  if (mastery[event.skill]) return mastery[event.skill];
  if (event.element === 'Wind') return { ...steel, edge: 0xa3e7eb, cuts: 2 };
  if (event.element === 'Fire') return event.skill === 'whiteCoal' ? coal : flash;
  if (event.element === 'Ice') return frost;
  if (event.element === 'Water') return { ...song, edge: 0x2385d4, size: 0.95, spell: true };
  if (event.element === 'Earth') return { ...steel, edge: 0xb87540, core: 0xffdf94, cuts: 2 };
  if (event.element === 'Lightning') return { ...steel, edge: 0xc09bff, core: 0xffface, size: 1 };
  if (pose === 'shoot') return feather;
  if (pose === 'cast') return source.model.item?.name === 'Wand' ? wand : song;
  return steel;
}

function tip(item, dest) {
  const height = item.name === 'Wand' ? 0.8 : item.name === 'Chime' ? 0.38 : 0;
  return item.localToWorld(dest.set(0, height, 0));
}

function impactTime(pose) {
  return { thrust: 0.31, guard: 0.19, cut: 0.38, strike: 0.24, drink: 0.35 }[pose] || 0.21;
}

// Damage and recipients have already been settled. Flight, recoil, numbers
// and the target's fall all use the same local time to contact.
export function strikes(scene, camera) {
  const light = particles(scene, camera);
  const random = randomSequence(4121);
  const flights = [],
    impacts = [];
  const pos = new T.Vector3(),
    side = new T.Vector3(),
    front = new T.Vector3();
  const sparks = Array.from({ length: 32 }, (_, i) => {
    const phi = i * 2.4,
      speed = 0.55 + random() * 1.9;
    return {
      x: Math.sin(phi) * speed,
      z: Math.cos(phi) * speed,
      y: 0.55 + random() * 2.52,
      life: 0.53 + random() * 0.47
    };
  });

  function contact(event, pose, source, recipient, primary) {
    // A late snapshot can already have lost the target to another field.
    if (!recipient && event.amount) return 0;
    const target = recipient || source;
    const splash = event.action === 'splash';
    const item = source.model.item;
    // Splash events arrive first. Measure the same flight to the central
    // foe without launching a bolt at every bystander.
    if (splash) pose = source.data.job === 'Cinder' ? 'cast' : 'cut';
    if (!pose && event.action === 'attack' && ['Wand', 'Chime'].includes(item?.name)) pose = 'cast';
    const look = style(event, source, pose);
    const aimed = splash ? primary : recipient;
    let delay = source.kind === 'animal' ? 0.31 : impactTime(pose);
    if (event.action === 'wave') delay = 0;
    if (item && aimed && (pose === 'cast' || pose === 'shoot')) {
      const bow = pose === 'shoot';
      const release = bow ? 0.37 : 0.29;
      const distance = source.model.root.position.distanceTo(aimed.model.root.position);
      const duration = 0.09 + Math.min(0.27, distance * 0.032);
      delay = release + duration;
      if (!splash && flights.length < 16 && aimed.model.root.visible) {
        const shaft = bow ? arrow() : null;
        if (shaft) {
          shaft.visible = false;
          scene.add(shaft);
        }
        flights.push({
          item,
          shaft,
          look,
          target: aimed,
          time: -release,
          release,
          duration,
          start: new T.Vector3(),
          end: new T.Vector3()
        });
      }
    }
    if (target.model.root.visible) {
      const height = target.kind === 'animal' ? aimHeight(target.data.name) : target.height * 0.51;
      impacts.push({
        look,
        splash,
        time: -delay,
        point: target.model.root.position,
        at: new T.Vector3(),
        height,
        angle: pose === 'cut' ? -0.65 : 0.73,
        size: look.size * (splash ? 0.62 : 1),
        seed: Math.floor(random() * sparks.length)
      });
      if (impacts.length > 40) impacts.shift();
    }
    return delay;
  }

  function charge(f, low) {
    const k = 1 + f.time / f.release;
    const size = f.look.size * k;
    const { edge, core } = f.look;
    light.halo(f.start, edge, size * 0.98);
    light.fleck(f.start, core, size * 0.14);
    if (low || !f.look.spell) return;
    for (let j = 0; j < 5; j++) {
      const a = k * 4 + (tau * j) / 5;
      const r = 0.38 * (1 - k) + 0.08;
      pos.copy(f.start).addScaledVector(side, r * Math.cos(a));
      pos.y += r * Math.sin(a);
      light.fleck(pos, core, size * 0.036, size * 0.1, a);
    }
  }

  function travel(f, low) {
    const { size, edge, core, spell } = f.look;
    const k = f.time / f.duration;
    f.end.copy(f.target.model.root.position);
    f.end.y += aimHeight(f.target.data.name);
    if (f.shaft) {
      f.shaft.visible = true;
      f.shaft.position.lerpVectors(f.start, f.end, k);
      f.shaft.position.y += 0.58 * k * (1 - k);
      f.shaft.lookAt(f.end);
      f.shaft.translateZ(-0.72);
      if (f.look.motif === 'wind') light.halo(f.shaft.position, edge, size);
      return;
    }
    // A tapered arc remains continuous at low frame rates. Sample by
    // distance along the trajectory, independent of previously drawn frames.
    const steps = low ? 6 : spell ? 14 : 10;
    for (let i = steps; i >= 0; i--) {
      const u = i / steps,
        t = k - u * 0.43;
      if (t < 0) continue;
      const width = size * (1 - 0.87 * u);
      pos.lerpVectors(f.start, f.end, t);
      pos.y += (spell ? 1.95 : 0.86) * t * (1 - t);
      light.halo(pos, edge, width * 0.81, width * 0.81, 0, 1 - u * 0.48);
      light.halo(pos, core, width * 0.38, width * 0.38, 0, 1 - u);
      if (spell && !low && i > 1) {
        const phase = u * 14 - k * 8;
        pos.addScaledVector(side, 0.21 * Math.cos(phase));
        pos.y += 0.21 * Math.sin(phase);
        light.halo(pos, edge, width * 0.28);
        light.fleck(pos, core, width * 0.023, width * 0.069, phase);
      }
    }
    light.halo(pos, core, size * 0.49);
  }

  function flourish({ at, height, look, size }, k) {
    const { edge, core, motif } = look;
    const fade = 1 - k;
    // Keep the cue in front of the animal's body, including broad antlers and tusks.
    const offset = Math.min(1.15, height + 0.25);
    pos.copy(at).addScaledVector(front, offset);
    if (motif === 'star') {
      for (let i = 0; i < 5; i++)
        light.halo(pos, i % 2 ? edge : core, 0.11, size * (1.6 + k), (i * Math.PI) / 5 + k, fade);
    } else if (motif === 'blades' || motif === 'wind') {
      // Opposed crescents for the reel, three following gusts for the arrow.
      const blades = motif === 'blades';
      for (let i = 0; i < (blades ? 2 : 3); i++) {
        const angle = blades ? k * 4 + i * Math.PI : -0.6 + k;
        const width = size * (1.85 + k - i * (blades ? 0 : 0.35));
        light.arc(pos, i ? edge : core, width, width, angle, fade);
      }
    } else {
      // The guard rises in a line. Roots spread out of the ground and
      // the Cantor's notes rise from the impact at different speeds.
      for (let i = -2; i <= 2; i++) {
        const angle = motif === 'roots' ? -i * 0.46 : 0;
        const h = 0.8 + (i % 2 ? 0 : 0.45);
        pos
          .copy(at)
          .addScaledVector(front, offset)
          .addScaledVector(side, i * (angle ? 0.4 : 0.28));
        pos.y += motif === 'chords' ? k * h + i * 0.1 : h * 0.44 - height + k * 0.32;
        light.fleck(pos, i % 2 ? core : edge, 0.14, motif === 'chords' ? 0.28 : h, angle, fade);
        light.halo(pos, edge, 0.32, h, angle, fade);
      }
    }
  }

  function burst(hit, low) {
    const { look, size, at, time, height } = hit;
    const { edge, core, spell, rising, cuts } = look;
    const duration = spell ? 0.64 : 0.37;
    const k = time / duration;
    if (k >= 1) return false;
    if (k <= 0) return true;
    if (hit.point) {
      at.copy(hit.point);
      at.y += height;
      hit.point = null;
    }
    const fade = 1 - k;
    const radius = size * (0.54 + Math.sin((Math.min(1, k * 2.8) * Math.PI) / 2));
    pos.copy(at).addScaledVector(front, 0.32);
    light.halo(pos, edge, radius * 1.36, radius * 1.36, 0, fade);
    if (k < 0.54) {
      const hot = size * (1 - k / 0.54);
      light.halo(pos, core, hot * 1.54, hot * 0.21, hit.angle * 0.34);
      light.halo(pos, core, hot * 0.72);
    }
    if (cuts && k < 0.67) {
      for (let i = 0; i < cuts; i++) {
        pos.copy(at).addScaledVector(front, 0.45);
        pos.y += (i - (cuts - 1) / 2) * 0.16;
        light.arc(pos, i ? edge : core, radius * 1.36, size * 0.75, hit.angle - k * 1.3, 1 - k / 0.67);
      }
    }
    if (spell) {
      pos.copy(at);
      pos.y += 0.12 - height + k * (rising ? 0.81 : 0.17);
      const width = size * (0.48 + 1.6 * Math.sqrt(k));
      light.ring(pos, edge, width, width, k * 1.15, fade);
      if (!low) {
        for (let i = 0; i < 3; i++) {
          const a = (tau * i) / 3 + k * 3;
          pos.copy(at).addScaledVector(front, 0.24);
          pos.y += k * 0.3;
          light.arc(pos, edge, radius, radius * 0.82, a, fade);
        }
      }
    }
    if (look.motif && !low && !hit.splash) flourish(hit, k);
    const count = (spell ? 28 : 12) / (low ? 2 : 1);
    for (let i = 0; i < count; i++) {
      const v = sparks[(hit.seed + i) % sparks.length];
      if (k >= v.life) continue;
      const length = size * (1 - k / v.life);
      const drift = time * size * (rising ? 0.63 : 1);
      pos.copy(at);
      pos.x += v.x * drift;
      pos.z += v.z * drift;
      pos.y += v.y * time - (rising ? 0.35 : 3.2) * time * time;
      const angle = Math.atan2(-(v.x * side.x + v.z * side.z), v.y - (rising ? 0 : 6.4 * time));
      light.fleck(pos, i % 3 ? core : edge, length * 0.05, length * (spell ? 0.2 : 0.15), angle);
      if (spell && !low && i % 2 === 0) light.halo(pos, edge, length * 0.35);
    }
    return true;
  }

  function update(dt, low) {
    light.reset();
    side.set(1, 0, 0).applyQuaternion(camera.quaternion);
    front.set(0, 0, 1).applyQuaternion(camera.quaternion);
    for (let i = flights.length - 1; i >= 0; i--) {
      const f = flights[i];
      const prior = f.time;
      f.time += dt;
      if (f.time >= f.duration || !f.target.model.root.parent) {
        f.shaft?.removeFromParent();
        flights.splice(i, 1);
        continue;
      }
      if (prior < 0) tip(f.item, f.start);
      if (f.time >= 0) travel(f, low);
      else if (!f.shaft) charge(f, low);
    }
    for (let i = impacts.length - 1; i >= 0; i--) {
      impacts[i].time += dt;
      if (!burst(impacts[i], low)) impacts.splice(i, 1);
    }
    light.flush();
  }
  function clear() {
    for (const f of flights) f.shaft?.removeFromParent();
    flights.length = impacts.length = 0;
    light.reset();
  }
  return { contact, update, clear };
}
