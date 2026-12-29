/* A cast is a frozen bearing, a beat and a counter. Never send a player
   reference or ask the client to choose the result of a counter. */
(function (root, factory) {
  if (typeof module === 'object') module.exports = factory();
  else root.EWOrreryCombat = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const tactics = {
    king: 'Break the crown from a flank. Leap the split band, turn away at the throne, then shoot and follow the new mark.',
    eclipse: 'Shelter between the shadows. Fire twice from the crescent, jump from either moon and race to the last orbit.',
    stag: 'Swerve between the antlers. Jump the gold fork, then land a shot from the far hoofprint.',
    wasp: 'Choose any cell of the comb. Shoot from a cell before the swarm closes. The last cell needs a jump.',
    golem: 'Step off the red faults but stay inside the band. The final quake splits it three ways.',
    spider: 'Shoot from the first silk anchor, then cross to its twin before impact. One shot moves the web for everyone.',
    jackal: 'Follow the wind around the rim. Face along the ring at impact, then turn in to fire.',
    crab: 'Escape the pincers. Alternate a close jump, a distant shot and a jump from either claw.',
    seer: 'Stand in the eye and turn your back on the Oracle. Face it on the second beat. Watch the last command.',
    wyrm: 'Run between the roots. A red cross cuts the safe band. Jump the thorns on the last beat.',
    walrus: 'Shelter between the tusks. Ice breaks from the outside in. Jump the inner ring, then shoot from the split floe.',
    bear: 'Choose a honey pool, then retreat to the far band. Keep off the red spill, even inside a pool.',
    mole: 'The drill targets your starting line. Dodge sideways inside the band, then leap to a bank and fire from the next.',
    crane: 'Follow the ribbon across three steps. Either wing works. Jump on the second and turn sideways on the third.',
    bison: 'Take the outer band. Shoot from the near ring to send the storm out, then race after it. Jump the last shock.',
    boiler: 'Vent the boiler. Fire from a valve, dodge the pressure jets, then fire from the opposite valve.',
    mask: 'Stand in either mirror. Face Iria, look away, then shoot and turn your back before impact.',
    bloomQueen: 'Pick a petal. Shoot to move the bloom, then jump in its new position. Finish between the red vines.'
  };
  // First coordinate lies along the target bearing, second runs across it.
  // The last coordinate on a ring is half-width. Cuts are hostile even
  // where they overlap a safe colour. No beat needs more than four fields.
  function score(cast) {
    const { form, beat, fierce, primed } = cast;
    const side = cast.side, narrow = fierce ? .55 : 0;
    const spots = (...positions) => ({ positions });
    const ring = (distance, width, ...cuts) => ({ distance, width, cuts });
    const cue = (name, zone, action = '') => ({ name, ...zone, action });
    const wings = (d, w) => spots([d, w], [d, -w]);
    const relay = (from, to) => spots(primed ? to : from);
    const fork = fierce ? 8 : 6;
    let sequence;
    switch (form) {
      case 'king':
        sequence = [
          cue('Usurper', wings(12, 6), 'shoot'),
          cue('Broken crown', ring(15, 2.5, 0), 'jump'),
          cue('Banishment', spots([10, 4 * side]), 'away'),
          cue('Succession', relay([10, 0], [15, -6 * side]), 'relayJump')
        ];
        break;
      case 'eclipse':
        sequence = [
          cue('Penumbra', ring(14, 2.6, 0, 1.57)),
          cue('Crescent', spots([11, 5 * side]), 'doubleShot'),
          cue('Twin moons', wings(14, 7), 'jump'),
          cue('Last orbit', primed ? ring(17, 2.5, 0) : spots([9, 0]), 'relay')
        ];
        break;
      case 'stag':
        sequence = [
          cue('Antler run', spots([12, 7 * side])),
          cue('Split hoof', wings(10, fork), 'jump'),
          cue('Whiteout', spots([18, -4 * side]), 'shoot'),
          cue('Icebound', relay([11, 0], [17, 6 * side]), 'relayJump')
        ];
        break;
      case 'wasp':
        sequence = [
          cue('Royal jelly', spots([9, 6], [9, -6], [16, 0]), 'shoot'),
          cue('Hive split', wings(13, 8), 'shoot'),
          cue('Last sting', spots([8, 0]), 'jump'),
          cue('Swarm', spots([11, -7], [11, 7], [15, 0]), 'doubleShot')
        ];
        break;
      case 'golem':
        sequence = [
          cue('Fault line', ring(12, 3, 0)),
          cue('Aftershock', ring(17, 2.4, -.45, .45)),
          cue('Rockfall', ring(9, 2.2, 0, 1.05, -1.05)),
          cue('Keystone', ring(14, 2.4, 0, 1.05, -1.05), 'side')
        ];
        break;
      case 'spider':
        sequence = [
          cue('Spin', relay([12, 0], [12, 7 * side]), 'relay'),
          cue('Reel', relay([13, 0], [7, -4 * side]), 'relay'),
          cue('Slingshot', relay([10, 0], [18, 0]), 'relay'),
          cue('Tangle', primed ? ring(16, 2.6, 0, .85 * side) : spots([9, 0]), 'relay')
        ];
        break;
      case 'jackal':
        sequence = [
          cue('Crosswind', spots([11, 6 * side]), 'side'),
          cue('Tailwind', spots([13, 9 * side]), 'side'),
          cue('Reversal', spots([9, -7 * side]), 'side'),
          cue('Scissor wind', wings(13, 6), 'sideShot')
        ];
        break;
      case 'crab':
        sequence = [
          cue('Steam', ring(8, 2), 'jump'),
          cue('Quench', ring(18, 2.3), 'shoot'),
          cue('Scald', wings(11, 8), 'jump'),
          cue('Backdraft', ring(12, 2.3), 'shotJump')
        ];
        break;
      case 'seer':
        sequence = [
          cue('Blindfold', ring(12, 2.4), 'away'),
          cue('Witness', spots([12, -6 * side]), 'face'),
          cue('Prophecy', wings(15, 6), side === 1 ? 'away' : 'face'),
          cue('Black sun', spots([11, 5 * side]), 'blindShot')
        ];
        break;
      case 'wyrm':
        sequence = [
          cue('Root snare', ring(14, 2.3, 0, 1.57)),
          cue('Coil', ring(8, 2.1, -.55, .55), 'shoot'),
          cue('Briar wall', ring(16, 2.8, 0, 1.57), 'jump'),
          cue('Deep roots', ring(12, 2.3, 0, 1.57), 'doubleShot')
        ];
        break;
      case 'walrus':
        sequence = [
          cue('Pack ice', ring(17, 2.5)),
          cue('Icebreaker', ring(8, 2), 'jump'),
          cue('Floe', wings(10, 8), 'shoot'),
          cue('Breakaway', primed ? wings(9, 7) : ring(15, 2.3), 'relay')
        ];
        break;
      case 'bear':
        sequence = [
          cue('Honeycomb', wings(10, 7)),
          cue('Overflow', ring(18, 2.5, 0)),
          cue('Sticky paws', { ...wings(11, 4), cuts: [0] }, 'shoot'),
          cue('Wax seal', { ...wings(14, 6), cuts: [0] }, 'doubleShot')
        ];
        break;
      case 'mole':
        sequence = [
          cue('Tunnel', ring(12, 3.5, 0)),
          cue('Upheaval', spots([10, 7 * side]), 'jump'),
          cue('Tailings', spots([12, -8 * side]), 'shoot'),
          cue('Blind burrow', ring(12, 2.4, 0), 'awayJump')
        ];
        break;
      case 'crane':
        sequence = [
          cue('Curtain', wings(12, 5)),
          cue('Pirouette', wings(8, 9), 'jump'),
          cue('Fold', wings(14, 4), 'side'),
          cue('Grand jeté', relay([10, -5 * side], [10, 5 * side]), 'relayJump')
        ];
        break;
      case 'bison':
        sequence = [
          cue('Thunderhead', ring(16, 2.5)),
          cue('Stampede', ring(primed ? 17 : 10, 2.4), 'relay'),
          cue('Static', ring(13, 2, 0), 'jump'),
          cue('Gale wall', ring(17, 2.3, 0, .75 * side), 'side')
        ];
        break;
      case 'boiler':
        sequence = [
          cue('Ignition', spots([10, 5 * side]), 'shoot'),
          cue('Pressure', ring(14, 2, 0, .8 * side), 'jump'),
          cue('Blowdown', spots([9, -7 * side]), 'shoot'),
          cue('Overpressure', spots([12, 4 * side]), 'doubleJump')
        ];
        break;
      case 'mask':
        sequence = [
          cue('Reflection', wings(11, 6), 'face'),
          cue('Refraction', wings(15, 8), 'away'),
          cue('Eclipse', ring(10, 2.1), 'blindShot'),
          cue('Silver edge', wings(12, 8), 'sideShot')
        ];
        break;
      case 'bloomQueen':
        sequence = [
          cue('Pollination', spots([9, 7], [9, -7], [15, 0])),
          cue('Transplant', relay([12, 0], [12, 8 * side]), 'relayJump'),
          cue('Overgrowth', ring(14, 2.1, 0, .95, -.95), 'shoot'),
          cue('Seed storm', primed ? ring(15, 2.6, 0, 1.05, -1.05) : wings(9, 4), 'relayJump')
        ];
        break;
    }
    return { ...sequence[beat], narrow };
  }
  function shotCount(action) {
    if (action === 'doubleShot' || action === 'doubleJump') return 2;
    return ['shoot', 'shotJump', 'blindShot', 'sideShot', 'relay', 'relayJump'].includes(action) ? 1 : 0;
  }
  function begin(a, p, now, fierce) {
    // At half health, interrupt the repeating trio with a signature move.
    // Thereafter the complete four-beat sequence alternates left and right.
    const count = fierce ? 4 : 3;
    const change = a.lastFierce !== undefined && a.lastFierce !== fierce;
    const index = change ? (fierce ? 3 : 0) : a.beat || 0;
    a.lastFierce = fierce;
    a.beat = (index + 1) % (2 * count);
    const cast = { form: a.species.form, origin: [a.x, a.y, a.z], aim: [p.x, a.y, p.z],
      beat: index % count, side: index < count ? 1 : -1, fierce, start: now, lockAt: now, primed: false, landed: false };
    const { name, action } = score(cast);
    const relay = action.startsWith('relay');
    // Allow time to close from the very edge on entry. Repeated attacks
    // use the same cadence no matter how far the target tries to run.
    const distance = Math.hypot(p.x - a.x, p.z - a.z);
    const approach = index === 0 ? Math.max(0, distance - 19) / 6 : 0;
    cast.action = action;
    cast.name = name;
    const shots = shotCount(action);
    cast.shot = shots > 0;
    if (shots === 2) cast.remaining = shots;
    const seconds = shots === 2 ? 4.9 : relay ? 4 : action ? 3.1 : 2.55;
    cast.impactAt = now + seconds + approach - (fierce ? .45 : 0);
    return cast;
  }
  function shapes(cast) {
    const [ox, y, oz] = cast.origin;
    const angle = Math.atan2(cast.aim[0] - ox, cast.aim[2] - oz);
    const sin = Math.sin(angle), cos = Math.cos(angle);
    const { positions, distance, width, cuts, narrow, action } = score(cast);
    const leap = action === 'jump' || action === 'awayJump' ||
      (['relayJump', 'shotJump', 'doubleJump'].includes(action)) && cast.primed ? .63 : 0;
    const disc = { kind: 'disc', safe: true, leap, y };
    const fields = positions ? positions.map(([d, w]) => ({
      ...disc, x: ox + d * sin + w * cos, z: oz + d * cos - w * sin, radius: 2.45 - narrow
    })) : [{ ...disc, x: ox, z: oz, radius: distance + width - narrow, inner: distance - width + narrow }];
    for (const offset of cuts || []) fields.push({ kind: 'fault', x: ox, y, z: oz,
      angle: angle + offset, length: 44, width: (cast.form === 'bear' ? 5 : 6) + narrow });
    return fields;
  }
  function facing(cast, p) {
    const dx = p.x - cast.origin[0], dz = p.z - cast.origin[2];
    const dot = (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / (Math.hypot(dx, dz) || 1);
    const limit = cast.easy ? .32 : .55;
    if (cast.action === 'face') return dot > limit;
    if (['away', 'blindShot', 'awayJump'].includes(cast.action)) return dot < -limit;
    if (cast.action === 'side' || cast.action === 'sideShot') return Math.abs(dot) < 1 - limit;
    return true;
  }
  function instruction(cast) {
    if (cast.shot && !cast.primed) {
      if (cast.action === 'doubleJump') return cast.remaining === 2 ? 'Shoot twice, then jump!' : 'One more hit, then jump!';
      if (cast.remaining) return cast.remaining > 1 ? 'Land two shots from safety!' : 'One more hit!';
      if (cast.action === 'blindShot') return 'Shoot, then turn away!';
      if (cast.action === 'sideShot') return 'Shoot, then turn sideways!';
      if (cast.action === 'shotJump') return 'Shoot, then jump on gold!';
      if (cast.action === 'relayJump') return 'Shoot, move, then jump!';
      return cast.action === 'relay' ? 'Shoot here, then move!' : 'Shoot from safety!';
    }
    if (cast.action === 'blindShot' || cast.action === 'away') return 'Turn your back!';
    if (cast.action === 'face') return 'Face the boss!';
    if (cast.action === 'side' || cast.action === 'sideShot') return 'Turn sideways!';
    if (cast.action === 'awayJump') return 'Turn away and jump!';
    if (['jump', 'relayJump', 'shotJump', 'doubleJump'].includes(cast.action)) return 'Jump at impact!';
    if (cast.primed && cast.action === 'relay') return 'Hold the new mark!';
    return 'Hold turquoise until impact!';
  }
  function finale(form) {
    const { action, name } = score({ form, side: 1, beat: 3, fierce: true });
    const shots = shotCount(action);
    return name + ' · ' + instruction({ action, shot: shots > 0, remaining: shots === 2 ? shots : 0 });
  }
  function hint(cast, p, now, fields, safe, onCut) {
    const prefix = cast.name + ' · ';
    const distance = s => Math.hypot(s.x - p.x, s.z - p.z);
    const zone = fields.filter(s => s.safe).sort((a, b) => distance(a) - distance(b))[0];
    const d = distance(zone);
    if (zone.inner && (d < zone.inner || d > zone.radius))
      return prefix + (d < zone.inner ? 'Move out' : 'Move in') + ' to ' + Math.round((zone.radius + zone.inner) / 2) + ' m';
    if (onCut) return prefix + 'Sidestep off red!';
    if (d > zone.radius) {
      const bearing = Math.atan2(zone.x - p.x, p.z - zone.z) + p.yaw;
      const arrow = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][Math.round(bearing * 4 / Math.PI) & 7];
      return prefix + (zone.leap ? 'Jump' : cast.shot && !cast.primed ? 'Move & fire' : 'Move') + ' ' + arrow + ' ' + d.toFixed(1) + ' m';
    }
    if (cast.action === 'awayJump' && !facing(cast, p)) return prefix + instruction(cast);
    if (zone.leap && !safe && cast.impactAt - now <= .5) return prefix + 'JUMP NOW!';
    if (safe && (!cast.shot || cast.primed)) return prefix + 'Hold until impact!';
    return prefix + instruction(cast);
  }
  return { tactics, finale, begin, shapes, facing, instruction, hint };
});
