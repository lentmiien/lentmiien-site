import * as T from 'three';
import { GLTFLoader } from '/vendor/three/addons/loaders/GLTFLoader.js';
import { clone } from '/vendor/three/addons/utils/SkeletonUtils.js';

// A soft footprint stays attached even between directional shadow updates.
// Tilt the contact plane with the hillside instead of casting it into the air.
const up = new T.Vector3(0, 1, 0);
function contact(root) {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 surface;
      void main(){
        surface=2.*uv-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 surface;
      void main(){
        float edge=1.-smoothstep(.03,1.,length(surface));
        gl_FragColor=vec4(.015,.01,.017,.49*edge);
      }
    `,
  });
  const shadow = new T.Mesh(new T.PlaneGeometry(1.22, 0.87).rotateX(-Math.PI / 2), material);
  shadow.position.y = 0.044;
  root.add(shadow);
  const normal = new T.Vector3();
  return (zone) => {
    const { x, z } = root.position;
    const height = AdventureField.terrain;
    normal
      .set(
        height(zone, x - 0.25, z) - height(zone, x + 0.25, z),
        0.5,
        height(zone, x, z - 0.25) - height(zone, x, z + 0.25)
      )
      .normalize();
    normal.applyAxisAngle(up, -root.rotation.y);
    shadow.quaternion.setFromUnitVectors(up, normal);
  };
}

const costumes = {
  aren: ['SimpleParted', 0x7a4027, 0x82a966, 0xc25123],
  bram: ['Buzzed', 0x644430, 0xb04932, 0x364a38, 'beard'],
  cael: ['SimpleParted', 0x292732, 0x669baa, 0x39667d, 'coat'],
  edric: ['SimpleParted', 0x827977, 0x696779, 0x8b1321, 'beard coat crown'],
  lucen: ['SimpleParted', 0x563a2a, 0x9eb5cf, 0x22346d],
  mira: ['Buns', 0x4c2419, 0x56b8b2, 0x11666a, 'female'],
  mara: ['Long', 0xbcb7ae, 0x83838a, 0xc45522, 'female coat'],
  nell: ['Long', 0x7a4629, 0xe4be80, 0x857048, 'female'],
  owen: ['Buzzed', 0x918882, 0x7a9577, 0x663f26, 'beard'],
  ada: ['Buns', 0x744625, 0x9c482c, 0xf4d297, 'female'],
  keeper: ['Buns', 0xe3dfcd, 0xac89be, 0x683e81, 'female'],
  guard: ['Buzzed', 0x402617, 0xa66050, 0xa02826, 'coat'],
  fisher: ['Buzzed', 0x4a3721, 0x466683, 0xeeb56f],
  weaver: ['Buns', 0xc4a689, 0x777056, 0x772547, 'female'],
  farmer: ['SimpleParted', 0xb5a292, 0x806c3b, 0x989789, 'beard'],
};

export async function actors() {
  const loader = new GLTFLoader();
  const rigs = await Promise.all(['courier', 'traveller'].map((name) => loader.loadAsync('assets/' + name + '.glb')));
  return function actor(name, zone) {
    const [style, hair, tint, scarf, features = ''] = costumes[name];
    const rig = rigs[Number(features.includes('female'))];
    const body = clone(rig.scene);
    const skeleton = body.getObjectByName('Tunic').skeleton;
    const keep = [
      'Face',
      'Eyes',
      'Brows',
      style,
      ...(features.includes('coat') ? ['Coat', 'Gloves'] : ['Tunic', 'Sleeves']),
    ];
    if (features.includes('beard')) keep.push('Beard');
    for (const part of [...body.children]) {
      if (!part.isSkinnedMesh) continue;
      if (!keep.includes(part.name)) {
        body.remove(part);
        continue;
      }
      part.castShadow = part.receiveShadow = true;
      part.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 1.65);
      part.material = part.material.clone();
      if (part.name === 'Face' && name === 'mara') part.material.color.setHex(0xa5795b);
      if (part.name === 'Face' && name === 'bram') part.material.color.setHex(0xc59773);
      if (part.material.name === 'Hair') part.material.color.setHex(hair);
      if (['Cloth', 'Leather'].includes(part.material.name)) part.material.color.setHex(tint);
    }
    function wear(boneName, shape, color, x, y, z, rz = 0, rx = 0) {
      const bone = skeleton.getBoneByName(boneName);
      const part = new T.Mesh(shape, new T.MeshStandardMaterial({ color }));
      part.position.set(x, y, z);
      part.rotation.set(rx, 0, rz);
      part.applyMatrix4(skeleton.boneInverses[skeleton.bones.indexOf(bone)]);
      part.castShadow = true;
      bone.add(part);
      return part;
    }
    let ribbon, letter;
    for (let i = 0; i < 3; i++) {
      const fold = new T.TorusGeometry(0.146 + i * 0.034, 0.035, 8, 24);
      fold.scale(1, 0.81, 1);
      const coords = fold.attributes.position;
      for (let j = 0; j < coords.count; j++) {
        const a = Math.atan2(coords.getX(j), coords.getY(j));
        coords.setZ(j, coords.getZ(j) + 0.012 * Math.sin(3 * a + i) + 0.006 * Math.cos(7 * a));
      }
      fold.computeVertexNormals();
      wear('spine_03', fold, scarf, 0, 1.534 - i * 0.037, -0.025, 0.05 - i * 0.055, 1.32 - i * 0.04);
    }
    if (features.includes('crown')) {
      wear('Head', new T.CylinderGeometry(0.143, 0.137, 0.031, 24), 0x989aab, 0, 1.767, 0.018);
      wear('Head', new T.OctahedronGeometry(0.031), 0xe0b76a, 0, 1.765, 0.158);
    }
    if (name === 'mara') {
      for (const sign of [-1, 1]) {
        wear('Head', new T.TorusGeometry(0.046, 0.012, 6, 18), 0xae7743, 0.058 * sign, 1.777, 0.135);
        wear('Head', new T.CircleGeometry(0.042, 18), 0x342b25, 0.058 * sign, 1.777, 0.14);
      }
      wear('Head', new T.BoxGeometry(0.21, 0.02, 0.032), 0x513724, 0, 1.778, 0.104);
    }
    if (name === 'bram') {
      wear('spine_03', new T.OctahedronGeometry(0.043), 0xbd8747, 0, 1.317, 0.192, 0.32);
    }
    if (name === 'aren') {
      const wrist = skeleton.getBoneByName('hand_l');
      ribbon = new T.Mesh(
        new T.CylinderGeometry(0.056, 0.055, 0.062, 12),
        new T.MeshStandardMaterial({ color: 0xe9e1d4 })
      );
      wrist.add(ribbon);
      wear('spine_02', new T.BoxGeometry(0.054, 0.55, 0.034), 0x56351e, -0.012, 1.267, -0.163, 0.57);
      wear('spine_01', new T.BoxGeometry(0.272, 0.21, 0.116), 0x60381e, 0.108, 1.033, -0.179, -0.08);
      wear('spine_01', new T.BoxGeometry(0.278, 0.117, 0.028), 0x995a2a, 0.108, 1.076, -0.245, -0.08);
      wear('spine_01', new T.BoxGeometry(0.044, 0.054, 0.02), 0xdfa848, 0.108, 1.027, -0.266, -0.08);
      // Tuck a corner of Kit’s letter behind the flap until it reaches Ada.
      letter = wear('spine_01', new T.BoxGeometry(0.208, 0.142, 0.012), 0xffedbc, 0.13, 1.16, -0.219, 0.18);
      const seal = new T.Mesh(new T.CircleGeometry(0.022, 10), new T.MeshStandardMaterial({ color: 0xb62716 }));
      seal.position.z = -0.008;
      seal.rotation.y = Math.PI;
      letter.add(seal);
      letter.visible = false;
    }
    const root = new T.Group();
    root.add(body);
    if (name === 'bram') root.scale.set(1.12, 1.055, 1.1);
    body.position.y = features.includes('female') ? 0.032 : 0.017;
    const footprint = zone && contact(root);
    const mixer = new T.AnimationMixer(body);
    let active;
    function update(dt, motion) {
      const clip = T.AnimationClip.findByName(rig.animations, motion);
      const action = mixer.clipAction(clip);
      if (action !== active) {
        active?.fadeOut(0.19);
        action
          .reset()
          .fadeIn(active ? 0.19 : 0)
          .play();
        active = action;
      }
      mixer.update(dt);
      if (footprint) footprint(typeof zone === 'function' ? zone() : zone);
    }
    update(0.01, 'Idle_Loop');
    return { root, update, name, ribbon, letter };
  };
}
