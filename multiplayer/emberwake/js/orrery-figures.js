// Local units match the existing guardian rig. The head faces negative Z.
// 0 hide, 1 glowing trim, 2 deep shadow, 3 secondary colour, 4 wood/metal.
export function orreryFigure(form, box, group) {
  const sides = [-1, 1];
  const motions = [];
  function swing(mesh, axis, offset, amount, rate, phase = 0) {
    mesh.rotation[axis] = offset;
    motions.push((time, charged) => {
      mesh.rotation[axis] = offset + amount * Math.sin(rate * time + phase) * (charged ? 1.65 : 1);
    });
  }
  function eyes(y, z, spacing, size = .08) {
    for (const s of sides) {
      box(spacing * s, y, z, size * 1.7, size * 1.35, .05, 2).rotation.z = s * .24;
      box(spacing * s, y, z - .03, size, size * .64, .04, 1);
    }
  }
  function halo(y, z, r, count, length) {
    for (let i = 0; i < count; i++) {
      const a = i * Math.PI * 2 / count;
      const ray = box(0, y, z, .075, length, .07, i % 2 ? 3 : 1);
      motions.push((t, charged) => {
        const theta = a + .44 * t, radius = r + (charged ? .09 : 0) + .035 * Math.cos(3 * t);
        ray.position.set(Math.sin(theta) * radius, y + Math.cos(theta) * radius, z);
        ray.rotation.z = -theta;
      });
    }
  }
  function paws(width, length, height, size) {
    for (const s of sides) for (const end of sides) {
      box(width * s, height / 2, end * length, size, height, size, 0);
      box(width * s, .14, end * length, size + .025, .05, size + .025, 1);
      box(width * s, .065, end * length - .022, size + .035, .13, size + .075, 2);
    }
  }
  function shell() {
    box(0, .5, .04, .81, .47, .71, 0);
    box(0, .76, .07, .64, .14, .56, 3);
    box(0, .43, -.32, .66, .13, .08, 2);
    for (let i = -1; i <= 1; i++) box(i * .18, .43, -.37, .06, .12, .04, 1);
  }
  switch (form) {
    case 'king':
    case 'eclipse': {
      const king = form === 'king';
      box(0, .47, .05, .55, .66, .37, 0);
      box(0, .16, .05, .78, .24, .46, 4);
      box(0, .83, -.04, .43, .35, .38, 2);
      eyes(.84, -.24, .1);
      box(0, .49, -.16, .14, .14, .07, 1).rotation.z = .785;
      for (const s of sides) {
        swing(box(s * .39, .57, -.03, .17, .49, .22, 4), 'z', s * .45, .21, 3);
        box(s * .38, .73, -.04, .27, .14, .37, 1);
        if (king) {
          box(s * .29, .94, .04, .08, .39, .12, 1).rotation.z = -s * .35;
          box(s * .49, .49, -.22, .055, .96, .055, 3);
          box(s * .49, .98, -.22, .14, .14, .11, 1).rotation.z = .785;
        }
      }
      halo(.86, .2, king ? .32 : .51, king ? 7 : 18, king ? .14 : .09);
      break;
    }
    case 'devourer':
      halo(.54, .02, .53, 20, .16);
      box(0, .54, 0, .79, .75, .58, 0);
      box(0, .54, -.32, .7, .44, .1, 2).rotation.z = .785;
      for (const s of sides) for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * .18;
        swing(box(x, .54 + s * .37, -.36, .12, .22, .13, 3), 'z', s * x, .23, 5);
      }
      break;
    case 'stag':
    case 'jackal':
    case 'bison':
    case 'bear': {
      const stag = form === 'stag', jackal = form === 'jackal', bear = form === 'bear';
      const tall = stag || jackal, y = stag ? 1 : .77;
      paws(tall ? .19 : .28, .27, tall ? .57 : .48, tall ? .115 : .235);
      box(0, tall ? .61 : .55, .03, tall ? .47 : .78, tall ? .41 : .63, .87, 0);
      box(0, y - .15, -.29, tall ? .33 : .71, .51, .37, 4).rotation.x = -.32;
      box(0, y, -.46, tall ? .44 : .64, .42, .39, 0);
      box(0, y - .1, -.69, tall ? .24 : .41, .19, .24, 3);
      box(0, y - .06, -.82, .18, .1, .06, 2);
      eyes(y + .04, -.67, tall ? .136 : .19);
      for (const s of sides) {
        box(s * .18, y + .23, -.41, .14, jackal ? .43 : .18, .13, 0).rotation.z = -s * .36;
        box(s * .18, y + .24, -.48, .074, jackal ? .32 : .1, .04, 3).rotation.z = -s * .36;
        if (stag) {
          box(.38 * s, 1.34, -.36, .09, .57, .11, 1).rotation.z = -s * .72;
          for (let i = 0; i < 3; i++)
            box((.3 + .14 * i) * s, 1.47 + i * .1, -.36, .065, .28, .075, 1).rotation.z = s * .11;
        } else if (jackal) {
          for (let i = 0; i < 3; i++) box(.25 * s, .67 - .11 * i, -.46, .17, .14, .22, i % 2 ? 3 : 1);
          swing(box(.21 * s, .68, .58, .13, .16, .62, 1), 'y', s * .42, .25, 5);
        } else if (bear) {
          box(.33 * s, .97, -.46, .22, .22, .16, 4);
          box(.33 * s, .97, -.55, .14, .14, .025, 1);
          for (let i = 0; i < 3; i++) box(s * .29 + (i - 1) * .08, .06, -.47, .04, .08, .12, 1);
        } else {
          box(.42 * s, .84, -.4, .36, .15, .19, 3);
          box(.62 * s, .96, -.4, .12, .39, .15, 1).rotation.z = -s * .35;
          for (let i = 0; i < 4; i++) box(s * (.11 + i * .08), .47 + .04 * i, -.51, .09, .32, .1, 4);
        }
      }
      if (!jackal) halo(y - .05, .22, tall ? .56 : .61, bear ? 6 : 12, bear ? .19 : .1);
      break;
    }
    case 'wasp':
    case 'crane': {
      const wasp = form === 'wasp';
      box(0, .68, 0, .42, .4, .63, 0);
      if (wasp) {
        for (let i = 0; i < 5; i++) {
          const w = .43 - i * .055;
          box(0, .61 - i * .045, .3 + i * .105, w, w, .12, i % 2);
        }
        box(0, .32, .87, .06, .06, .32, 2).rotation.x = .45;
      } else {
        box(0, .95, -.31, .15, .55, .16, 3).rotation.x = -.26;
        for (const s of sides) box(s * .12, .28, .1, .05, .56, .05, 4);
      }
      const y = wasp ? .78 : 1.22;
      box(0, y, -.42, .37, .29, .32, wasp ? 2 : 0);
      eyes(y, -.59, .11, wasp ? .12 : .07);
      if (!wasp) box(0, y - .06, -.77, .075, .075, .43, 1);
      for (const s of sides) {
        box(.14 * s, y + .19, -.4, .05, .23, .05, 1).rotation.z = -.56 * s;
        for (let i = 0; i < (wasp ? 2 : 6); i++) {
          const wing = box(0, 0, .04 + i * .115, wasp ? .82 : .93 - .08 * i,
            wasp ? .19 : .095, wasp ? .22 : .14, wasp ? 3 : i % 2 ? 3 : 1);
          motions.push((t, charged) => {
            const a = .27 + (charged ? .65 : .42) * Math.sin(t * (wasp ? 23 : 4) - i * .31);
            wing.rotation.z = s * a;
            wing.position.x = s * (.14 + wing.scale.x * .5 * Math.cos(a));
            wing.position.y = .76 + wing.scale.x * .5 * Math.sin(a) - i * .036;
          });
        }
        if (wasp) for (let i = 0; i < 3; i++)
          box(s * .23, .45, -.19 + i * .22, .05, .34, .05, 2).rotation.z = s * .52;
      }
      break;
    }
    case 'golem':
    case 'boiler': {
      const boiler = form === 'boiler';
      box(0, .63, 0, .77, .66, .55, 0);
      for (const s of sides) {
        box(s * .21, .18, 0, .32, .36, .45, 4);
        box(s * .5, .85, 0, .3, .3, .49, 3);
        box(s * .55, .63, 0, .22, .33, .27, 1);
        swing(box(.58 * s, .47, -.12, .33, .41, .4, 0), 'x', -.2, .38, 4, s);
        if (boiler) {
          box(s * .28, 1.06, .19, .16, .62, .18, 4);
          box(s * .28, 1.37, .19, .22, .08, .24, 1);
        }
      }
      if (boiler) {
        box(0, .62, -.29, .59, .45, .05, 2);
        for (let i = -2; i <= 2; i++) box(i * .11, .62, -.32, .055, .32, .03, 1);
        halo(.62, -.35, .35, 10, .09);
      } else {
        for (let i = 0; i < 3; i++) box(0, .47 + .16 * i, -.28, .4 - i * .1, .055, .05, 1);
        box(0, 1.26, 0, .56, .09, .52, 3);
      }
      box(0, 1.05, -.04, .46, .32, .42, 0);
      eyes(1.05, -.26, .12);
      break;
    }
    case 'spider':
    case 'crab': {
      const crab = form === 'crab';
      shell();
      for (const s of sides) {
        for (let i = 0; i < 4; i++) {
          const z = -.28 + i * .22;
          box(.51 * s, .52, z, .5, .1, .1, 4).rotation.z = s * .66;
          swing(box(.81 * s, .35, z, .09, .75, .09, i % 2 ? 0 : 3), 'z', s * .35, .1, 6, i);
          box(.7 * s, .67, z, .14, .14, .14, 1);
        }
        if (crab) {
          box(s * .57, .58, -.49, .34, .28, .4, 0);
          swing(box(s * .54, .79, -.58, .25, .12, .36, 1), 'x', .44, .4, 5);
          box(s * .2, .76, -.31, .075, .36, .09, 4);
        } else {
          box(s * .12, .3, -.42, .08, .24, .08, 3).rotation.z = s * -.32;
          for (let i = 0; i < 3; i++) box(s * (.09 + i * .105), .59, -.36, .06, .07, .04, 1);
        }
      }
      if (crab) eyes(.92, -.39, .2, .1);
      else {
        box(0, .75, .35, .68, .69, .66, 0);
        halo(.81, .2, .47, 8, .16);
      }
      break;
    }
    case 'walrus':
    case 'mole': {
      const tusks = form === 'walrus';
      box(0, .4, .09, .78, .66, .94, 0);
      box(0, .72, -.29, .63, .56, .5, 0);
      eyes(.8, -.55, .17);
      for (const s of sides) {
        box(s * .14, .58, -.59, .27, .19, .18, 4);
        if (tusks) box(s * .2, .35, -.68, .09, .53, .1, 1).rotation.x = .23;
        swing(box(s * .47, .19, -.12, .4, .16, .45, 3), 'z', -.24 * s, .27, 4, s);
        for (let i = 0; i < 3; i++)
          box(s * (.37 + .1 * i), .14, -.39, .07, .06, .26, 1);
      }
      if (!tusks) for (let i = 0; i < 5; i++) {
        const w = .31 - i * .055;
        const drill = box(0, .61, -.7 - i * .074, w, w, .08, i % 2 ? 1 : 3);
        motions.push(t => { drill.rotation.z = t * 7 + i * .63; });
      }
      break;
    }
    case 'wyrm': {
      for (let i = 0; i < 15; i++) {
        const a = i * .42, r = .59 - .022 * i;
        const ring = box(r * Math.sin(a), .15 + .053 * i, r * Math.cos(a), .33, .31, .34, i % 3 ? 0 : 4);
        ring.rotation.y = a;
        const spine = box(ring.position.x, ring.position.y + .2, ring.position.z, .06, .21, .07, 1);
        swing(spine, 'x', -.2, .28, 5, i * .32);
      }
      box(0, 1, -.04, .51, .36, .69, 0);
      box(0, .89, -.39, .45, .11, .18, 3);
      eyes(1.05, -.41, .14);
      for (const s of sides) box(.2 * s, 1.22, .08, .09, .4, .11, 1).rotation.z = -.4 * s;
      break;
    }
    case 'seer': {
      halo(.84, .13, .58, 7, .16);
      for (let i = 0; i < 6; i++) {
        const w = .83 - i * .093;
        box(0, .11 + .125 * i, 0, w, .14, w * .69, i % 2 ? 4 : 0);
      }
      box(0, .92, 0, .56, .58, .38, 0);
      box(0, .85, -.21, .43, .46, .08, 3);
      box(0, .93, -.27, .56, .12, .04, 2);
      box(0, .93, -.31, .07, .14, .04, 1);
      for (const s of sides) {
        swing(box(.46 * s, .61, 0, .17, .53, .17, 4), 'z', -.6 * s, .24, 3, s);
        for (let i = 0; i < 3; i++)
          box(s * (.15 + .12 * i), 1.22 - i * .055, -.07, .11, .28, .16, 1).rotation.z = -s * (.3 + i * .24);
      }
      // A forked divining staff in the upraised hand.
      box(-.59, .66, -.09, .052, 1.32, .052, 2);
      for (const s of sides) box(-.59 + .077 * s, 1.37, -.09, .045, .23, .05, 1).rotation.z = -s * .68;
      swing(box(-.59, 1.5, -.09, .1, .1, .1, 1), 'y', 0, .6, 5);
      break;
    }
    case 'mask': {
      // Iria hangs above the ground. The broken mirrors close on her face
      // between casts and fan out in opposing directions as she attacks.
      box(0, .72, .02, .76, .76, .24, 4).rotation.z = Math.PI / 4;
      box(0, .72, -.09, .69, .69, .19, 1).rotation.z = Math.PI / 4;
      box(0, .76, -.2, .62, .49, .15, 3);
      box(0, .53, -.2, .36, .31, .14, 3);
      box(0, .52, -.28, .16, .035, .04, 2);
      eyes(.76, -.3, .15, .1);
      for (const s of sides) {
        box(s * .19, .87, -.29, .26, .037, .035, 0).rotation.z = s * .28;
        for (let j = -2; j <= 2; j++) {
          const shard = box(0, 0, 0, .12, j ? .25 : .37, .12, j % 2 ? 3 : 1);
          motions.push((t, charged) => {
            const angle = j * .48 + .12 * Math.sin(t * 2 + s);
            const radius = (charged ? .79 : .62) + .05 * Math.sin(t * 4 + j);
            shard.position.set(s * radius * Math.cos(angle), .72 + radius * Math.sin(angle), .06 * Math.cos(t + j));
            shard.rotation.set(t * s, 0, angle * s);
          });
        }
      }
      const gem = box(0, 1.03, -.29, .14, .14, .08, 1);
      motions.push(t => { gem.rotation.z = t; });
      for (let i = 0; i < 3; i++)
        box(0, .24 - .09 * i, 0, .065, .065, .065, 1).rotation.z = Math.PI / 4;
      break;
    }
    case 'bloomQueen': {
      // A star of roots holds a double whorl of petals. The outer petals
      // spread as the warning starts, leaving the seed face clear to aim at.
      box(0, .38, .02, .26, .72, .26, 4);
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * i / 3;
        const root = box(.32 * Math.sin(a), .14, .32 * Math.cos(a), .17, .15, .67, 4);
        root.rotation.set(.23, a, 0, 'YXZ');
        box(.55 * Math.sin(a), .15, .55 * Math.cos(a), .09, .21, .09, 1).rotation.y = a;
      }
      for (const s of sides) {
        swing(box(s * .45, .37, .14, .78, .15, .28, 0), 'z', s * .5, .15, 3, s);
        box(s * .64, .58, .14, .16, .29, .16, 3).rotation.z = -s * .68;
      }
      for (let i = 0; i < 15; i++) {
        const outer = i < 10;
        const a = outer ? i * Math.PI / 5 : (i * 2 + .5) * Math.PI / 5;
        const petal = box(0, 0, outer ? 0 : -.1, outer ? .25 : .31, outer ? .46 : .33, .14, outer ? 3 : 4);
        motions.push((t, charged) => {
          const angle = a + .14 * Math.sin(t * 1.6) * (outer ? 1 : -1);
          const r = (outer ? .41 : .29) + (charged ? .063 : 0) + .018 * Math.sin(t * 5 + i);
          petal.position.x = r * Math.sin(angle);
          petal.position.y = .87 + r * Math.cos(angle);
          petal.rotation.set(.26 + .21 * Math.cos(t * 4 + i), 0, -angle, 'ZXY');
        });
      }
      box(0, .87, -.15, .43, .43, .21, 1).rotation.z = Math.PI / 4;
      box(0, .87, -.24, .36, .36, .09, 0);
      eyes(.89, -.305, .095, .079);
      box(0, .765, -.3, .082, .082, .042, 3).rotation.z = Math.PI / 4;
      break;
    }
    default: return false;
  }
  group.userData.animate = (time, charged) => {
    for (const motion of motions) motion(time, charged);
  };
  return true;
}

// Small wildlife shares the original one-block target. Bodies sit inside
// that volume. Ears, tails, feelers and flight feathers are visual detail.
export function orreryAnimal(form, box, group) {
  const sides = [-1, 1];
  function eyes(x, y, z) {
    for (const sign of sides) box(x * sign, y, z, .075, .09, .055, 2);
  }
  function wings(y, length, width, speed, color) {
    const feathers = sides.map(sign => {
      const wing = box(0, y, .05, length, .07, width, color);
      return { wing, sign };
    });
    group.userData.animate = (time, phase) => {
      const angle = .22 + .68 * Math.sin(speed * time + phase);
      for (const { wing, sign } of feathers) {
        wing.rotation.z = sign * angle;
        wing.position.x = sign * (.13 + length / 2 * Math.cos(angle));
        wing.position.y = y + length / 2 * Math.sin(angle);
      }
    };
    group.userData.animate(0, 0);
  }
  if (form === 'prismBat' || form === 'imp') {
    const imp = form === 'imp';
    box(0, .46, 0, .45, .43, .36, 0);
    box(0, .7, -.12, .49, .31, .33, 0);
    for (const s of sides) {
      box(s * .18, .89, -.15, .09, imp ? .28 : .18, .11, imp ? 1 : 0).rotation.z = -s * .41;
      box(s * .114, .72, -.3, .122, .065, .05, 1).rotation.z = s * .29;
      box(s * .12, .25, .03, .095, .19, .16, 2);
    }
    box(0, .48, -.2, .15, .15, .04, 1).rotation.z = Math.PI / 4;
    wings(.55, imp ? .45 : .64, .35, imp ? 13 : 18, 1);
    return;
  }
  if (form === 'basaltCrab') {
    box(0, .38, .04, .76, .4, .7, 0);
    box(0, .61, .04, .56, .11, .5, 1);
    for (const s of sides) {
      box(s * .22, .61, -.31, .1, .21, .08, 2);
      box(s * .22, .73, -.31, .14, .14, .12, 1);
      for (let i = 0; i < 3; i++)
        box(s * .41, .19, .16 * i - .14, .12, .38, .09, 0).rotation.z = .52 * s;
      box(s * .41, .36, -.42, .26, .25, .29, 1);
      box(s * .41, .53, -.52, .19, .08, .19, 1).rotation.x = .42;
    }
    return;
  }
  if (['tern', 'pollenKite', 'vulture', 'swift', 'heron', 'thornbill'].includes(form)) {
    const heron = form === 'heron', swift = form === 'swift', kite = form === 'pollenKite';
    const vulture = form === 'vulture', small = form === 'thornbill';
    const y = heron ? .53 : .48, head = heron ? .9 : vulture ? .75 : y + .11;
    box(0, y, 0, swift ? .31 : .41, .31, .62, 0);
    box(0, y - .13, -.02, .32, .13, .45, 3);
    if (heron || vulture) {
      for (const s of sides) box(s * .095, .21, .09, .04, .42, .05, 2);
      box(0, (y + head) / 2, -.22, .14, head - y, .18, 3);
    }
    box(0, head, -.28, .33, .26, .31, vulture ? 1 : 0);
    eyes(.109, head + .025, -.44);
    box(0, head - .05, -.5, .113, .086, heron ? .48 : small ? .32 : .19, kite ? 2 : 1);
    if (vulture) box(0, head - .116, -.57, .085, .1, .065, 2);
    if (kite || small) box(0, head + .14, -.18, .09, .14, .29, 1).rotation.x = -.54;
    if (heron) box(0, head + .12, -.12, .24, .064, .45, 2);
    for (const s of sides)
      box(s * .108, y, .37, .135, .084, kite ? .55 : .33, swift ? 2 : 1).rotation.y = s * (swift ? .6 : .28);
    wings(y + .08, small ? .36 : swift ? .64 : .52, vulture ? .43 : .26, small ? 21 : swift ? 16 : 8, form === 'tern' ? 3 : 1);
    return;
  }
  if (['snowHare', 'briarHare', 'pika', 'cub', 'ferret', 'hound', 'mink', 'bobbinMouse'].includes(form)) {
    const hare = form === 'snowHare' || form === 'briarHare';
    const long = ['ferret', 'mink', 'hound'].includes(form);
    const mouse = form === 'bobbinMouse', cub = form === 'cub', hound = form === 'hound';
    const y = hound ? .59 : long ? .39 : .54;
    box(0, y - .13, .065, long ? .41 : .54, long ? .32 : .46, long ? .76 : .6, 0);
    box(0, y, -.3, cub ? .6 : .47, cub ? .46 : .38, .36, form === 'snowHare' ? 3 : 0);
    if (form === 'mink' || form === 'ferret') box(0, y + .045, -.48, .47, .135, .035, 3);
    eyes(.145, y + .045, -.5);
    box(0, y - .06, -.49, .2, .135, long ? .19 : .085, cub ? 3 : 1);
    box(0, y - .025, long ? -.585 : -.54, .083, .063, .04, 2);
    const ear = hare ? .39 : mouse ? .23 : hound ? .26 : .14;
    for (const s of sides) {
      box(.17 * s, y + .16 + ear * .43, -.26, mouse ? .23 : .135, ear, .12, 1).rotation.z = -s * (hare ? .22 : .48);
      for (const end of sides)
        box(.155 * s, (y - .23) / 2, .055 + end * .246, .14, y - .23, hare && end > 0 ? .32 : .17, 0);
    }
    if (form === 'briarHare') box(0, y + .2, -.42, .14, .14, .08, 1).rotation.z = .78;
    if (hound) for (let i = 0; i < 3; i++) box(0, y + .05, i * .18, .13, .2, .07, 1).rotation.x = .42;
    const tail = box(0, y - .074, long || mouse ? .55 : .36, mouse ? .043 : .16,
      mouse ? .045 : .16, long || mouse ? .42 : .16, form === 'snowHare' ? 3 : 1);
    group.userData.animate = (time, phase) => { tail.rotation.y = .6 * Math.sin(time * 6 + phase); };
    return;
  }
  const bat = form === 'bat', gnat = form === 'gnat', moth = form === 'silkMoth', grub = form === 'grub';
  const flying = bat || gnat || moth;
  const y = flying ? .52 : .33;
  box(0, y, .095, flying ? .25 : .59, .34, .55, 0);
  box(0, y, -.26, .39, .28, .28, 1);
  eyes(.104, y + .03, -.405);
  if (flying) {
    wings(y + .05, gnat ? .32 : .56, moth ? .49 : .29, gnat ? 30 : 15, gnat ? 3 : 1);
    if (gnat) box(0, y - .06, -.49, .04, .04, .21, 2);
  }
  for (const s of sides) {
    if (bat || moth || form === 'chafer')
      box(.134 * s, y + .19, -.25, bat ? .14 : .044, .23, .08, 0).rotation.z = -.4 * s;
    if (flying) continue;
    for (let i = -1; i <= 1; i++) {
      box(.315 * s, .16, .08 + i * .22, .08, .36, .08, 2).rotation.z = s * .5;
      if (s === 1 && (grub || form === 'louse')) box(0, y + .12, .08 + i * .21, .61, .16, .12, 1);
    }
    if (form === 'flea') box(.31 * s, .26, .31, .16, .5, .16, 1).rotation.x = -.68;
    if (form === 'scrapTick') box(.285 * s, y + .13, .09, .13, .14, .52, 3);
    if (form === 'iceTick' || form === 'chafer')
      box(.147 * s, y + .18, .1, .259, .17, .54, 1).rotation.z = -.17 * s;
    if (form === 'satinMite') box(.28 * s, y, .18, .12, .27, .55, 3).rotation.z = -.6 * s;
  }
  if (form === 'iceTick') box(0, y + .28, .1, .16, .21, .16, 3).rotation.z = .78;
}
