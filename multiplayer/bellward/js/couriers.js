import { catfolk } from './catfolk.js';
import * as T from '../vendor/three.module.min.js';
import { GLTFLoader, clone } from './lib/three-addons.min.js';
import { outfit, weapon, bowstring, tonic } from './equipment.js';

const dyes = [0x384953, 0x823e30, 0x48634e, 0x5a4260, 0x9c6329, 0x344577, 0x78333d, 0x357074];
const portraits = {
  lookAsh: { style: 'SimpleParted', hair: 0x573729 },
  lookCopper: { female: true, style: 'Buns', hair: 0x9a4222 },
  lookBeard: { beard: true, style: 'Buzzed', hair: 0xa77a45 },
  lookNight: { female: true, style: 'Long', hair: 0x302834 },
  lookEmber: { feline: 'ember', style: 'SimpleParted', hair: 0xb0491f },
  lookDusk: { feline: 'dusk', female: true, style: 'Long', hair: 0x524e79 }
};
const residents = {
  Pip: { hair: 0x68351e, style: 'Buzzed', pack: true },
  Wren: { female: true, mantle: 0x30688a, hair: 0xc48346, style: 'Buns' },
  Lio: { hood: true, coat: true, mantle: 0x236655 },
  Fara: { female: true, hair: 0x2b2420, style: 'Long', mantle: 0x883f2f },
  Meret: { female: true, coat: true, hair: 0xc2ad82, style: 'Buns' },
  Senn: { beard: true, coat: true, hair: 0x42241b, style: 'Buzzed', mantle: 0xb96139 },
  'Captain Ren': { hair: 0x786355, style: 'SimpleParted', weapon: 'Spear', coat: true },
  Tavia: { female: true, hair: 0x3e2821, style: 'Buns', pack: true, mantle: 0x60783d },
  Bellfounder: { beard: true, hair: 0xc6b293, style: 'Buzzed', coat: true },
  Usher: { hair: 0x524026, style: 'SimpleParted', mantle: 0x97352b },
  Orris: { hood: true, beard: true, coat: true, pack: true },
  'Regent Elin': { female: true, hair: 0xe4c789, style: 'Long', mantle: 0x8b2031, charm: 'Diadem' },
  'Marshal Io': {
    female: true,
    hair: 0x32212a,
    style: 'Buns',
    mantle: 0x354870,
    coat: true,
    weapon: 'Sabre',
    offhand: 'Buckler'
  },
  'Archivist Vale': {
    beard: true,
    hair: 0xb9ac99,
    style: 'SimpleParted',
    mantle: 0x346056,
    offhand: 'Primer'
  },
  Herald: { hair: 0xb06936, style: 'Buzzed', mantle: 0xa87938 },
  Sela: { female: true, mantle: 0x7a342b, hair: 0x5c3525, style: 'Buns' },
  Orrin: { beard: true, hair: 0xb7a287, style: 'Buzzed', coat: true },
  Vey: { beard: true, hair: 0x4f3025, style: 'Buzzed', pack: true },
  Nim: { female: true, mantle: 0x286256, hair: 0xbdad8b, style: 'Long' },
  Daro: { beard: true, mantle: 0x83532c, hair: 0x3f2c21, style: 'SimpleParted' },
  Kes: { female: true, coat: true, hair: 0x382524, style: 'Buns', pack: true },
  Miri: { female: true, hair: 0xc2824a, style: 'Long', pack: true },
  Toll: { hood: true, coat: true, hair: 0x9c9479 },
  Pell: { hair: 0xa45e35, mantle: 0x485e32, style: 'SimpleParted', pack: true },
  Iven: { beard: true, mantle: 0xa55c2b, hair: 0x674638, style: 'SimpleParted', pack: true },
  Fen: { female: true, mantle: 0x346567, hair: 0xe0c6a0, style: 'Buns' },
  Una: { female: true, mantle: 0x335674, hair: 0xc17446, style: 'Long', coat: true },
  Rill: { hood: true, beard: true, hair: 0x796259, pack: true },
  Orla: { female: true, mantle: 0xbb7938, hair: 0xb9ada0, style: 'Buns', pack: true },
  Anet: { female: true, hood: true, coat: true, hair: 0x302825 },
  Jori: { beard: true, hair: 0x745a42, style: 'SimpleParted', mantle: 0x245f63 },
  Nessa: { female: true, coat: true, hair: 0x64332d, style: 'Buns', mantle: 0x915c32, pack: true },
  Hal: { beard: true, hair: 0xb7a079, style: 'Buzzed', mantle: 0x56704f, coat: true },
  Bess: { female: true, hair: 0x583622, style: 'Long', pack: true, mantle: 0xaa4330 },
  'Guard Aven': {
    hair: 0x382b29,
    style: 'Buzzed',
    coat: true,
    mantle: 0x97352b,
    offhand: 'Buckler',
    feet: 'Boots',
    charm: 'BellPin',
    weapon: 'Sabre'
  }
};
const colourCache = new Map();

function dyed(original, tint) {
  const key = original.uuid + tint;
  if (!colourCache.has(key)) {
    const material = original.clone();
    material.color.setHex(tint);
    colourCache.set(key, material);
  }
  return colourCache.get(key);
}

// Stitch the pack strap into the garment's bind coordinates. It deforms with
// the tunic and can't clip through it during a twist or a sweeping attack.
function travellingCoat(original, style) {
  const key = original.uuid + '-strap-' + (style || 'base');
  const leather = style === 'Coat' || style === 'Brigandine';
  if (!colourCache.has(key)) {
    const coat = original.clone();
    coat.color.setHex(
      style === 'Brigandine'
        ? 0x7292aa
        : style === 'Surcoat'
          ? 0xc58264
          : leather
            ? 0xcabdb6
            : style === 'Robe'
              ? 0x89c7e8
              : style === 'Linen'
                ? 0xfbf0d4
                : 0xe6d5b7
    );
    coat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 clothPos;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n clothPos=position;\n');
      shader.fragmentShader =
        'varying vec3 clothPos;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        #include <map_fragment>
        float h=clothPos.y;
        float seams=smoothstep(0.912,0.971,h)*(1.-smoothstep(0.181,0.24,abs(clothPos.x)));
        float back=1.-smoothstep(-0.044,0.013,clothPos.z);
        float grain=sin(clothPos.x*1221.+h*93.)*sin(h*2984.);
        vec3 linen=diffuseColor.rgb*(1.+0.094*grain);
        vec3 vest=linen*${leather ? 'vec3(0.93,0.89,0.82)' : 'vec3(0.43,0.364,0.323)'};
        diffuseColor.rgb=mix(linen,vest,seams);
        ${
          style === 'Robe' || style === 'Surcoat'
            ? `
          float edge=smoothstep(0.97,0.99,h)*(1.-smoothstep(1.012,1.018,h));
          float diamonds=abs(sin((clothPos.x+clothPos.z)*75.))+abs(sin((h-1.)*85.));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.83,0.46,0.12),edge*(0.56+0.44*step(1.,diamonds)));
        `
            : ''
        }
        ${
          style === 'Brigandine'
            ? `
          vec2 plate=vec2(clothPos.x*16.,h*19.);
          plate.x+=0.5*mod(floor(plate.y),2.);
          float rivet=1.-smoothstep(0.039,0.095,length(fract(plate)-0.5));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.71,0.435,0.13),rivet*seams);
        `
            : ''
        }
        float strip=abs(clothPos.x-0.117+(h-1.031)*0.62);
        float band=1.-smoothstep(0.026,0.03,strip);
        band*=back*smoothstep(1.02,1.08,h)*(1.-smoothstep(1.42,1.47,h));
        vec3 hide=vec3(0.113,0.051,0.026)*(0.94+grain*0.19);
        float stitch=1.-smoothstep(0.001,0.003,abs(strip-0.019));
        hide+=stitch*smoothstep(0.,0.46,sin(h*456.))*vec3(0.22,0.124,0.039);
        float clasp=1.-smoothstep(0.003,0.005,abs(abs(h-1.19+clothPos.x*0.39)-0.014));
        hide=mix(hide,vec3(0.51,0.295,0.117),clasp);
        diffuseColor.rgb=mix(diffuseColor.rgb,hide,band);
      `
        );
    };
    coat.customProgramCacheKey = () => key;
    colourCache.set(key, coat);
  }
  return colourCache.get(key);
}

// Split at the spine so legs can change gait mid-swing without interrupting the weapon.
function layers(animations) {
  const clips = new Map();
  for (const source of animations) {
    const lower = [],
      upper = [];
    for (const track of source.tracks) {
      const legs = /^(pelvis|thigh_|calf_|foot_|ball_)/.test(track.name);
      (legs ? lower : upper).push(track);
    }
    clips.set(
      source.name,
      [lower, upper].map((tracks, i) => new T.AnimationClip(source.name + i, source.duration, tracks))
    );
  }
  return clips;
}

export async function loadCouriers() {
  const loader = new GLTFLoader();
  const bodies = await Promise.all(
    ['courier', 'traveller'].map(async (name) => {
      const { scene, animations } = await loader.loadAsync('assets/' + name + '.glb');
      return { scene, clips: layers(animations) };
    })
  );
  return (data) => {
    const resident = residents[data.name];
    if (resident?.weapon) data = { ...data, weapon: resident.weapon, tempered: true };
    const look = resident || {
      mantle: dyes[(data.id - 1) % dyes.length],
      ...(portraits[data.look] || portraits.lookAsh),
      pack: true,
      coat: data.body === 'Coat' || data.body === 'Brigandine',
      offhand: data.offhand,
      feet: data.feet,
      charm: data.charm
    };
    const { scene, clips } = bodies[Number(!!look.female)];
    const body = clone(scene);
    body.position.y = look.female ? 0.032 : 0.017;
    const root = new T.Group();
    root.add(body);
    outfit(body, look, data.town ? data.weapon : null);
    const keep = ['Face', 'Brows', 'Eyes', look.style];
    if (look.hood) keep.push('Hood');
    if (look.beard) keep.push('Beard');
    if (look.coat) keep.push('Coat', 'Gloves');
    else {
      keep.push('Tunic', 'Sleeves');
      if (!resident && !look.female) keep.push('Bracers');
    }
    for (const mesh of [...body.children]) {
      if (!mesh.isSkinnedMesh) continue;
      if (!keep.includes(mesh.name)) {
        body.remove(mesh);
        continue;
      }
      mesh.castShadow = mesh.receiveShadow = true;
      if (mesh.material.name === 'Hair') mesh.material = dyed(mesh.material, look.hair);
      if (mesh.material.name === 'Leather')
        mesh.material =
          !resident && mesh.name === 'Coat'
            ? travellingCoat(mesh.material, data.body)
            : dyed(mesh.material, 0xcabdb6);
      if (mesh.material.name === 'Cloth' && !resident) mesh.material = travellingCoat(mesh.material, data.body);
      // Use a conservative actor bound instead of reskinning vertices to cull every frame.
      mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 1.55);
    }
    const item = data.weapon && !data.town ? weapon(data.weapon, data.tempered, data.offhand === 'Grip') : null;
    const bow = data.weapon === 'Bow';
    if (item) body.getObjectByName(bow ? 'grip_l' : 'grip_r').add(item);
    const sway = look.feline && catfolk(body, look, data.id);
    const animator = new Motion(body, clips, data);
    const flask = resident ? null : tonic();
    if (flask) body.getObjectByName('grip_l').add(flask);
    const string = bow && item ? bowstring(item, body.getObjectByName('grip_r')) : null;
    return {
      root,
      item,
      // Contact is tied to the moving leg layer, including changes of speed.
      foot() {
        const action = animator.active[0],
          clip = action.getClip();
        if (!/^(Walk|Jog|Sprint)/.test(clip.name)) return null;
        return action.time < clip.duration / 2 ? 0 : 1;
      },
      play(action) {
        return animator.play(action);
      },
      update(dt, speed, engaged, pitch) {
        animator.update(dt, speed, engaged, pitch);
        if (sway) sway(dt, speed, engaged);
        if (item) item.visible = !animator.stowed;
        if (flask) flask.visible = animator.current === 'drink' && animator.left < 1.02 && animator.left > 0.05;
        if (string) string(animator.current === 'shoot' ? 1 - animator.left / poses.shoot[1] : -1);
      },
      dispose() {
        animator.mixer.stopAllAction();
        animator.mixer.uncacheRoot(body);
        const poses = new Set(body.children.filter((m) => m.isSkinnedMesh).map((m) => m.skeleton));
        for (const rig of poses) rig.dispose();
      }
    };
  };
}

const poses = {
  shoot: ['Loose', 0.84],
  thrust: ['Thrust', 0.81],
  respond: ['Idle_Talking_Loop', 2.65],
  gather: ['Farm_Harvest', 1.4],
  drink: ['Sip', 1.16],
  talk: ['Interact', 1.35],
  craft: ['PickUp_Table', 1.18],
  hit: ['Hit_Chest', 0.36],
  guard: ['Sword_Block', 0.95],
  cast: ['Spell_Simple_Shoot', 0.68],
  cut: ['Sword_Attack', 1.07],
  strike: ['Sword_Regular_A', 0.38],
  recover: ['Sword_Regular_A_Rec', 0.68]
};

class Motion {
  mixer;
  active = [];
  current = '';
  left = 0;
  alternate = false;
  lean = 0;
  axis = new T.Vector3();
  turn = new T.Quaternion();

  constructor(body, clips, { id, name, weapon, town }) {
    this.weapon = weapon;
    this.body = body;
    this.back = ['spine_01', 'spine_03'].map((name) => ({
      bone: body.getObjectByName(name),
      original: new T.Quaternion()
    }));
    const phase = id || name.length;
    this.idle =
      name === 'Guard Aven'
        ? 'On_Guard'
        : town
          ? 'Idle_Loop'
          : name === 'Orrin' || name === 'Toll'
            ? 'Idle_FoldArms_Loop'
            : weapon === 'Sabre' || weapon === 'Dirk'
              ? 'Carry'
              : 'Idle_Loop';
    this.ready = { Sabre: 'On_Guard', Dirk: 'On_Guard', Bow: 'Bow_Ready', Spear: 'Haft' }[weapon] || this.idle;
    this.clips = clips;
    this.mixer = new T.AnimationMixer(body);
    this.update((phase * 0.77) % 2.3, 0, false);
  }

  get stowed() {
    return ['gather', 'drink', 'talk'].includes(this.current);
  }

  play(type) {
    const weapon = this.weapon;
    if (
      this.left > 0 &&
      (type === 'hit' || (type === 'attack' && this.current !== 'recover' && this.current !== 'hit'))
    )
      return;
    if (type === 'listen' || type === 'operate') type = 'talk';
    if (type === 'talk' && !weapon) type = 'respond';
    if (['attack', 'cast', 'strike'].includes(type) && weapon === 'Bow') type = 'shoot';
    if ((type === 'attack' || type === 'cut') && weapon === 'Spear') type = 'thrust';
    if (type === 'attack') {
      this.alternate = !this.alternate;
      type = ['Chime', 'Wand'].includes(weapon) ? 'cast' : this.alternate ? 'cut' : 'strike';
    }
    if (!poses[type]) return;
    this.current = type;
    this.left = poses[type][1];
    this.restart = true;
    return type;
  }

  // Distribute the pitch adjustment across the spine. Use the courier's
  // right axis so a twisting sword stroke still reaches down towards a hare.
  incline(dt, pitch, poised) {
    const weight =
      { shoot: 0.95, cast: 0.56, cut: 0.82, strike: 0.83, thrust: 0.83, guard: 0.4, recover: 0.32 }[
        this.current
      ] ?? 0.16;
    // Let a ready blade come forward over the leading knee before contact.
    this.lean = T.MathUtils.damp(this.lean, pitch * weight + (poised ? 0.148 : 0), 18, dt);
    if (Math.abs(this.lean) < 0.001) {
      this.lean = 0;
      return;
    }
    for (const { bone, original } of this.back) {
      original.copy(bone.quaternion);
      this.axis
        .set(1, 0, 0)
        .applyQuaternion(this.body.getWorldQuaternion(this.turn))
        .applyQuaternion(bone.parent.getWorldQuaternion(this.turn).invert());
      bone.quaternion.premultiply(this.turn.setFromAxisAngle(this.axis, this.lean * 0.5));
    }
  }

  update(dt, speed, engaged, pitch = 0) {
    this.left -= dt;
    if (this.left <= 0) {
      if (this.current === 'strike') this.play('recover');
      else this.current = '';
    }
    const gait =
      speed > 4.5
        ? 'Sprint_Loop'
        : speed > 2.4
          ? 'Jog_Fwd_Loop'
          : speed > 0.25
            ? 'Walk_Loop'
            : engaged
              ? this.ready
              : this.idle;
    for (let layer = 0; layer < 2; layer++) {
      const once = this.current && (layer === 1 || speed <= 0.25);
      const [name, seconds] = once ? poses[this.current] : [layer === 1 && engaged ? this.ready : gait];
      const clip = this.clips.get(name)[layer];
      const action = this.mixer.clipAction(clip);
      if (this.active[layer] !== action || (once && this.restart)) {
        const old = this.active[layer];
        const fade = once ? 0.085 : 0.16;
        if (old && old !== action) old.fadeOut(fade);
        action.reset().setLoop(once ? T.LoopOnce : T.LoopRepeat, once ? 1 : Infinity);
        action.clampWhenFinished = !!once;
        if (old && old !== action) action.fadeIn(fade);
        action.play();
        this.active[layer] = action;
        if (layer === 1 && this.active[0].getClip().name === name + '0') action.time = this.active[0].time;
      }
      const stride = name === 'Walk_Loop' ? 1.38 : name === 'Jog_Fwd_Loop' ? 3.6 : 6;
      action.timeScale = once
        ? clip.duration / seconds
        : speed > 0.25 && name === gait
          ? T.MathUtils.clamp(speed / stride, 0.72, 1.4)
          : 1;
    }
    this.restart = false;
    // The mixer may skip writing a channel if the clip has a held pose.
    if (this.lean) for (const { bone, original } of this.back) bone.quaternion.copy(original);
    this.mixer.update(dt);
    const poised = engaged && !this.current && (this.weapon === 'Sabre' || this.weapon === 'Dirk');
    if (pitch || this.lean || poised) this.incline(dt, pitch, poised);
  }
}
