const fs = require('node:fs');
const path = require('node:path');

const directory = path.resolve(__dirname, '../../../multiplayer/bellward/assets');
const clips = [
  'Idle_Loop',
  'Idle_FoldArms_Loop',
  'Idle_Talking_Loop',
  'Walk_Loop',
  'Jog_Fwd_Loop',
  'Sprint_Loop',
  'Carry',
  'On_Guard',
  'Sword_Attack',
  'Sword_Regular_A',
  'Sword_Regular_A_Rec',
  'Sword_Block',
  'Sword_Idle',
  'Bow_Ready',
  'Loose',
  'Haft',
  'Thrust',
  'Spell_Simple_Shoot',
  'Hit_Chest',
  'Interact',
  'Farm_Harvest',
  'Sip',
  'PickUp_Table'
];

function readGlb(name) {
  const bytes = fs.readFileSync(path.join(directory, name + '.glb'));
  expect(bytes.readUint32LE(0)).toBe(0x46546c67);
  expect(bytes.readUint32LE(4)).toBe(2);
  expect(bytes.readUint32LE(8)).toBe(bytes.byteLength);
  expect(bytes.readUint32LE(16)).toBe(0x4e4f534a);
  const start = 20 + bytes.readUint32LE(12);
  const doc = JSON.parse(bytes.subarray(20, start));
  expect(bytes.readUint32LE(start + 4)).toBe(0x004e4942);
  const bin = bytes.subarray(start + 8);
  expect(bin.byteLength).toBe(doc.buffers[0].byteLength);
  return doc;
}

test.each(['courier', 'traveller'])('%s is self-contained and has a usable grip, skin and motion set', (name) => {
  const doc = readGlb(name);
  expect(doc.buffers).toHaveLength(1);
  expect(doc.buffers[0]).not.toHaveProperty('uri');
  for (const image of doc.images) {
    expect(image).not.toHaveProperty('uri');
    expect(doc.bufferViews[image.bufferView].byteLength).toBeGreaterThan(0);
  }
  const skeleton = doc.skins[0];
  const names = doc.nodes.map((n) => n.name);
  expect(skeleton.joints).toHaveLength(65);
  for (const side of ['l', 'r']) {
    const hand = names.indexOf('hand_' + side);
    const grip = names.indexOf('grip_' + side);
    expect(skeleton.joints).toContain(hand);
    expect(grip).toBeGreaterThan(0);
    expect(doc.nodes[hand].children).toContain(grip);
  }
  expect(names).toEqual(expect.arrayContaining(['Tunic', 'Coat', 'Eyes', 'Face', 'Hood', 'Brows']));
  expect(names).toEqual(
    expect.arrayContaining(name === 'courier' ? ['SimpleParted', 'Buzzed', 'Beard', 'Bracers'] : ['Long', 'Buns'])
  );
  const counts = {};
  for (const mesh of doc.meshes) {
    const part = mesh.primitives[0];
    const { POSITION, JOINTS_0, WEIGHTS_0 } = part.attributes;
    expect(doc.accessors[JOINTS_0].count).toBe(doc.accessors[POSITION].count);
    expect(doc.accessors[WEIGHTS_0].count).toBe(doc.accessors[POSITION].count);
    counts[mesh.name] = doc.accessors[part.indices].count / 3;
  }
  const clothed = counts.Tunic + (counts.Sleeves || 0) + (counts.Bracers || 0);
  const armoured = counts.Coat + counts.Gloves;
  const hair =
    name === 'courier'
      ? Math.max(counts.SimpleParted, counts.Buzzed + counts.Beard)
      : Math.max(counts.Long, counts.Buns);
  const faces = counts.Face + counts.Brows + counts.Eyes;
  expect(Math.max(clothed, armoured) + hair + faces).toBeLessThan(18000);
  const motions = new Map(doc.animations.map((a) => [a.name, a]));
  for (const key of clips) {
    const clip = motions.get(key);
    expect(clip).toBeDefined();
    const targets = clip.channels.map((c) => names[c.target.node]);
    expect(targets).toEqual(
      expect.arrayContaining(['pelvis', 'spine_03', 'hand_l', 'hand_r', 'calf_l', 'calf_r'])
    );
    expect(
      clip.channels.every(({ target, sampler }) => {
        const track = clip.samplers[sampler];
        return (
          skeleton.joints.includes(target.node) &&
          doc.accessors[track.input].count === doc.accessors[track.output].count
        );
      })
    ).toBe(true);
  }
});

test('field assets are local, present and inside the initial download budget', () => {
  const maps = ['sky', 'grass', 'forest', 'trail', 'rock', 'roof', 'stone', 'moss', 'wood', 'bark'];
  for (const name of maps) {
    const file = fs.readFileSync(path.join(directory, name + '.webp'));
    expect(file.subarray(8, 12).toString()).toBe('WEBP');
  }
  const size = fs
    .readdirSync(directory)
    .reduce((sum, file) => sum + fs.statSync(path.join(directory, file)).size, 0);
  // Keep at least 2 MiB of the initial 12 MiB budget for programs, shared runtime and shell.
  expect(size).toBeLessThan(10 * 1024 ** 2);
});
