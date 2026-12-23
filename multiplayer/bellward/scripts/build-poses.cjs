// Offline arm posing for the two courier rigs. Keep the weight shift, feet, fingers and breathing
// of a source take. Bake new arm keys once, so clients only need ordinary glTF playback.
const assert = require('node:assert/strict');

module.exports = function addPoses({ doc, values, encode, three: T }, female) {
  const { Vector3: Vector, Quaternion, Matrix4 } = T;
  const bones = doc.nodes.slice(0, 65).map((node) => {
    const bone = new T.Bone();
    bone.name = node.name;
    if (node.translation) bone.position.fromArray(node.translation);
    if (node.rotation) bone.quaternion.fromArray(node.rotation);
    return bone;
  });
  for (const [i, bone] of bones.entries()) {
    for (const child of doc.nodes[i].children || []) bone.add(bones[child]);
  }
  const rig = Object.fromEntries(bones.map((bone) => [bone.name, bone]));
  // Socket origins are the centres of the closed fists in each rig's wrist
  // coordinates. The shaft tilts slightly towards the first knuckle.
  const tilt = new Quaternion().setFromAxisAngle(new Vector(1, 0, 0), -0.19);
  const grips = {};
  for (const side of ['l', 'r']) {
    const hand = rig['hand_' + side];
    const offset = female ? new Vector(0.026, 0.068, 0.005) : new Vector(0.032, 0.094, 0.002);
    if (side === 'r') offset.x *= -1;
    grips[side] = offset;
    const grip = { name: 'grip_' + side, translation: offset.toArray(), rotation: tilt.toArray() };
    doc.nodes[bones.indexOf(hand)].children.push(doc.nodes.push(grip) - 1);
  }
  const pos = (o) => o.getWorldPosition(new Vector());
  const rot = (o) => o.getWorldQuaternion(new Quaternion());
  const unitY = new Vector(0, 1, 0);
  const wave = (t) => Math.sin(2 * Math.PI * t);
  const ease = (t, a, b) => T.MathUtils.smootherstep(t, a, b);

  function frame(y, z) {
    const forward = y.clone().normalize();
    const normal = new Vector().crossVectors(forward, z).normalize();
    const thumb = new Vector().crossVectors(normal, forward);
    return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(normal, forward, thumb)).normalize();
  }
  function orient(bone, rotation) {
    bone.quaternion.copy(rot(bone.parent).invert().multiply(rotation));
    bone.updateWorldMatrix(false, true);
  }

  // The elbow is on a circle perpendicular to the shoulder-to-wrist axis. A pole
  // selects the natural bend on that circle, including when one arm is nearly straight.
  function reach(side, grip, axis, thumb, pole) {
    const b = rig['upperarm_' + side],
      f = rig['lowerarm_' + side],
      hand = rig['hand_' + side];
    const along = new Vector(...thumb);
    const fist = frame(new Vector(...axis).projectOnPlane(along), along).multiply(tilt.clone().invert());
    const offset = grips[side].clone().applyQuaternion(fist);
    const wrist = new Vector(...grip).sub(offset);
    const a = pos(b);
    const len1 = f.position.length(),
      len2 = hand.position.length();
    const d = T.MathUtils.clamp(a.distanceTo(wrist), Math.abs(len1 - len2) + 0.01, len1 + len2 - 0.001);
    const direction = wrist.sub(a).normalize();
    const bend = new Vector(...pole).projectOnPlane(direction).normalize();
    const t = (len1 * len1 - len2 * len2 + d * d) / (2 * d);
    const upper = direction
      .clone()
      .multiplyScalar(t)
      .addScaledVector(bend, Math.sqrt(Math.max(0, len1 * len1 - t * t)));
    const lower = direction.clone().multiplyScalar(d).sub(upper);
    orient(b, frame(upper, lower));
    orient(f, frame(lower, upper.clone().negate()));
    orient(hand, fist);
    if (side === 'l') {
      for (const joint of bones) {
        if (!/^(index|middle|pinky|ring|thumb)_0[123]_l$/.test(joint.name)) continue;
        const q = rig[joint.name.slice(0, -1) + 'r'].quaternion;
        joint.quaternion.set(q.x, -q.y, -q.z, q.w);
      }
    }
  }

  function turnChest(angle) {
    const face = rot(rig.Head);
    for (const bone of [rig.spine_01, rig.spine_02, rig.spine_03]) {
      orient(bone, new Quaternion().setFromAxisAngle(unitY, angle / 3).multiply(rot(bone)));
    }
    orient(rig.Head, face);
  }

  function take(base, name, pose) {
    const source = doc.animations.find((c) => c.name === base);
    const timeIndex = source.samplers[0].input;
    assert(source.samplers.every((s) => s.input === timeIndex));
    const times = values[timeIndex];
    const edits = new Map();
    for (let i = 0; i < times.length; i++) {
      for (const { target, sampler } of source.channels) {
        const bone = bones[target.node];
        const data = values[source.samplers[sampler].output];
        if (target.path === 'translation') bone.position.fromArray(data, i * 3);
        else bone.quaternion.fromArray(data, i * 4);
      }
      rig.root.updateMatrixWorld(true);
      pose(times[i] / times.at(-1));
      for (const { target, sampler } of source.channels) {
        if (target.path !== 'rotation') continue;
        const key = source.samplers[sampler].output;
        const q = bones[target.node].quaternion;
        const original = values[key].subarray(i * 4, i * 4 + 4);
        if (original.every((v, j) => Math.abs(v - q.toArray()[j]) < 0.000001)) continue;
        if (!edits.has(key)) edits.set(key, values[key].slice());
        q.toArray(edits.get(key), i * 4);
      }
    }
    const samplers = source.samplers.map(({ input, output }) => {
      if (!edits.has(output)) return { input, output };
      const keys = edits.get(output);
      for (let i = 4; i < keys.length; i += 4) {
        let dot = 0;
        for (let j = 0; j < 4; j++) dot += keys[i + j] * keys[i - 4 + j];
        if (dot < 0) for (let j = 0; j < 4; j++) keys[i + j] *= -1;
      }
      return { input, output: encode(keys, 'VEC4') };
    });
    doc.animations.push({ name, samplers, channels: source.channels });
  }

  take('Idle_Loop', 'Carry', (t) => {
    reach(
      'r',
      [-0.344, 0.934 + wave(t) * 0.013, -0.016 + wave(t) * 0.016],
      [-0.1, -0.83, 0.41],
      [-0.67, 0.087 + wave(t) * 0.03, 0.71],
      [-0.26, -0.63, -0.91]
    );
  });
  take('Sword_Idle', 'On_Guard', (t) => {
    reach(
      'r',
      [-0.393, 0.934 + wave(t) * 0.023, -0.02 + wave(t) * 0.026],
      [-0.19, -0.9, 0.55],
      [-0.655, 0.116 + wave(t) * 0.021, 0.77],
      [-0.35, -0.52, -1]
    );
  });
  function nock(t, draw = 0, follow = 0) {
    turnChest(-0.44 - draw * 0.34);
    const rise = 0.014 * wave(t);
    const y = 1.156 + 0.286 * draw + rise;
    const aim = [0, -0.34 * (1 - draw), 1];
    const vertical = [0, 1, 0.34 * (1 - draw)];
    reach('l', [0.092 - 0.046 * draw, y, 0.531 + draw * 0.158], aim, vertical, [0.61, -1, -0.2]);
    reach(
      'r',
      [
        0.083 - 0.142 * draw - 0.104 * follow,
        y + 0.075 * (1 - draw) + 0.054 * draw,
        0.345 - 0.251 * draw - 0.14 * follow
      ],
      [0.32, -0.16, 1],
      [0.07, 1, 0.14],
      [-1, -0.72 + draw * 0.78, -0.95]
    );
  }
  take('Idle_Loop', 'Bow_Ready', (t) => nock(t));
  take('Idle_Loop', 'Loose', (t) =>
    nock(t, ease(t, 0, 0.35) - ease(t, 0.67, 1), ease(t, 0.43, 0.5) - ease(t, 0.54, 0.84))
  );

  function spear(t, thrust = 0) {
    const x = -0.3 + thrust * 0.138,
      y = 0.967 + 0.019 * wave(t);
    const z = -0.316 + thrust * 0.36;
    const axis = new Vector(0.43 - 0.16 * thrust, 0.26 - 0.37 * thrust, 1).normalize();
    const left = new Vector(x, y, z).addScaledVector(axis, 0.611 - 0.229 * thrust);
    reach('r', [x, y, z], [-0.54, -0.84, 0.27], axis.toArray(), [-0.55, 0.19, -0.94]);
    reach('l', left.toArray(), [-0.66, -0.52, 0.8], axis.toArray(), [0.76, -1, -0.1]);
  }
  take('Sword_Idle', 'Haft', (t) => spear(t));
  take('Sword_Idle', 'Thrust', (t) => spear(t, ease(t, 0.12, 0.38) - ease(t, 0.48, 0.96)));

  take('Consume', 'Sip', (t) => {
    const k = ease(t, 0.04, 0.41) - ease(t, 0.62, 0.97);
    const tilt = new Quaternion().setFromAxisAngle(new Vector(1, 0, 0), -k * 0.284);
    orient(rig.Head, rot(rig.Head).multiply(tilt));
    const lip = new Vector(0, 0.046, 0.108).applyQuaternion(rot(rig.Head)).add(pos(rig.Head));
    const top = new Vector(-0.31 * k, 1 - k * 1.094, -0.91 * k).normalize();
    const centre = lip.addScaledVector(top, -0.135);
    const lift = ease(t, 0.01, 0.29) - ease(t, 0.73, 0.99);
    const hand = new Vector(0.268, 1.035 + lift * 0.245, 0.16 + lift * 0.23).lerp(centre, k);
    reach('l', hand.toArray(), [-0.49, 0.41 + k * 0.45, 0.61], top.toArray(), [0.84, -1, -0.17]);
  });
};
