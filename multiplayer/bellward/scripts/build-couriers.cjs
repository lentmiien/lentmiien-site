// Offline conversion for the specific CC0 exports in ASSETS.md. Never runs on the site.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const addPoses = require('./build-poses.cjs');
const source = process.argv[2];
if (!source) throw new Error('Supply the unpacked Quaternius source directory. See ASSETS.md.');
const read = (name) => fs.readFileSync(path.join(source, name));
const arity = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const types = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };

function open(name) {
  const input = read(name);
  const glb = name.endsWith('.glb');
  const end = glb ? 20 + input.readUInt32LE(12) : input.length;
  const gltf = JSON.parse(input.subarray(glb ? 20 : 0, end));
  const bin = glb ? input.subarray(end + 8) : read(name.replace('.gltf', '.bin'));
  function get(index) {
    const a = gltf.accessors[index];
    const view = gltf.bufferViews[a.bufferView];
    const offset = bin.byteOffset + (view.byteOffset || 0) + (a.byteOffset || 0);
    assert(!a.sparse && !view.byteStride && !a.normalized);
    return new types[a.componentType](bin.buffer, offset, a.count * arity[a.type]);
  }
  return { gltf, get };
}

// Keep standard glTF skinning and animation so the result is editable outside the game.
function writer(three) {
  const doc = {
    asset: { version: '2.0', generator: 'Bellward · Quaternius CC0 kit' },
    scene: 0,
    scenes: [{ nodes: [] }],
    nodes: [],
    skins: [],
    animations: [],
    meshes: [],
    materials: [],
    textures: [],
    images: [],
    accessors: [],
    bufferViews: []
  };
  let size = 0;
  const parts = [],
    values = [];
  function append(bytes) {
    const pad = (4 - (bytes.byteLength % 4)) % 4;
    const index = doc.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: bytes.byteLength }) - 1;
    parts.push(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength), Buffer.alloc(pad));
    size += bytes.byteLength + pad;
    return index;
  }
  function encode(data, type, bounds = false) {
    const width = arity[type];
    const a = {
      bufferView: append(data),
      type,
      count: data.length / width,
      componentType: Number(Object.keys(types).find((key) => data instanceof types[key]))
    };
    if (bounds) {
      a.min = Array(width).fill(Infinity);
      a.max = Array(width).fill(-Infinity);
      for (let i = 0; i < data.length; i++) {
        a.min[i % width] = Math.min(a.min[i % width], data[i]);
        a.max[i % width] = Math.max(a.max[i % width], data[i]);
      }
    }
    values.push(data);
    return doc.accessors.push(a) - 1;
  }
  async function texture(file, width) {
    const image = await sharp(read(file + '.png'))
      .resize(width)
      .jpeg({ quality: 88, chromaSubsampling: '4:4:4' })
      .toBuffer();
    const bufferView = append(image);
    const sourceIndex = doc.images.push({ bufferView, mimeType: 'image/jpeg' }) - 1;
    return { index: doc.textures.push({ source: sourceIndex }) - 1 };
  }
  async function material(name, diffuse, width, normal) {
    const baseColorTexture = await texture(diffuse, width);
    const mat = {
      name,
      doubleSided: true,
      pbrMetallicRoughness: { baseColorTexture, metallicFactor: 0, roughnessFactor: 0.84 }
    };
    if (normal) mat.normalTexture = await texture(normal, width / 2);
    return doc.materials.push(mat) - 1;
  }
  function save(file) {
    doc.buffers = [{ byteLength: size }];
    const json = Buffer.from(JSON.stringify(doc));
    const jsonSize = Math.ceil(json.length / 4) * 4;
    const header = new Uint32Array([0x46546c67, 2, 28 + jsonSize + size, jsonSize, 0x4e4f534a]);
    const chunk = new Uint32Array([size, 0x004e4942]);
    const bytes = Buffer.concat([
      Buffer.from(header.buffer),
      json,
      Buffer.alloc(jsonSize - json.length, 32),
      Buffer.from(chunk.buffer),
      ...parts
    ]);
    fs.writeFileSync(path.join(__dirname, '../assets', file), bytes);
  }
  return { doc, encode, values, material, save, three };
}

function addGeometry(output, simplify, asset, label, material, select, ratio) {
  const { doc, encode } = output;
  const { gltf, get } = asset;
  assert.deepEqual(gltf.skins[0].joints, doc.skins[0].joints);
  const fields = { POSITION: 'VEC3', NORMAL: 'VEC3', TEXCOORD_0: 'VEC2', JOINTS_0: 'VEC4', WEIGHTS_0: 'VEC4' };
  const packed = Object.fromEntries(Object.keys(fields).map((key) => [key, []]));
  const indices = [];
  let vertices = 0;
  for (const node of gltf.nodes.filter((n) => n.mesh !== undefined)) {
    for (const part of gltf.meshes[node.mesh].primitives) {
      if (!select(node.name, gltf.materials[part.material].name)) continue;
      const data = {};
      for (const key of Object.keys(fields)) data[key] = get(part.attributes[key]);
      let faces = get(part.indices);
      if (label === 'Face') {
        // Retain the face and the neck inside the collar, discard covered anatomy.
        const top = [];
        for (let i = 0; i < faces.length; i += 3) {
          const triangle = faces.subarray(i, i + 3);
          if (triangle.every((k) => data.POSITION[k * 3 + 1] > 1.46 && Math.abs(data.POSITION[k * 3]) < 0.116))
            top.push(...triangle);
        }
        faces = Uint16Array.from(top);
      }
      if (label === 'Face') {
        // Tuck the broader base model's neck into the smaller tunic collar.
        const crown = node.name.includes('Female') ? 1.526 : 1.572;
        for (let i = 0; i < data.POSITION.length; i += 3) {
          const scale = Math.max(0.55, Math.min(1, 1 + 8 * (data.POSITION[i + 1] - crown)));
          data.POSITION[i] *= scale;
          data.POSITION[i + 2] = (data.POSITION[i + 2] + 0.046) * scale - 0.046;
        }
      }
      if (label === 'SimpleParted' || label === 'Buns') {
        // Leave a narrow clearance over the alternate scalp at the hairline.
        for (let i = 0; i < data.POSITION.length; i += 3) {
          data.POSITION[i] *= 1.035;
          data.POSITION[i + 1] += 0.002;
          data.POSITION[i + 2] = (data.POSITION[i + 2] + 0.022) * 1.038 - 0.022;
        }
      }
      const target = Math.floor((faces.length / 3) * ratio) * 3;
      [faces] = simplify.simplify(faces, data.POSITION, 3, target, 0.008);
      const remap = new Map();
      for (const old of faces) {
        if (!remap.has(old)) {
          remap.set(old, vertices++);
          for (const [key, type] of Object.entries(fields)) {
            const width = arity[type];
            packed[key].push(...data[key].subarray(old * width, (old + 1) * width));
          }
        }
        indices.push(remap.get(old));
      }
    }
  }
  if (!indices.length) return;
  assert(vertices < 65535);
  const attributes = {};
  for (const [key, type] of Object.entries(fields)) {
    const ArrayType = key === 'JOINTS_0' ? Uint8Array : Float32Array;
    attributes[key] = encode(ArrayType.from(packed[key]), type, key === 'POSITION');
  }
  const primitive = { attributes, indices: encode(Uint16Array.from(indices), 'SCALAR'), material };
  if (doc.materials[material].normalTexture) {
    const geometry = new output.three.BufferGeometry();
    geometry.setIndex(indices);
    geometry.setAttribute('position', new output.three.Float32BufferAttribute(packed.POSITION, 3));
    geometry.setAttribute('normal', new output.three.Float32BufferAttribute(packed.NORMAL, 3));
    geometry.setAttribute('uv', new output.three.Float32BufferAttribute(packed.TEXCOORD_0, 2));
    geometry.computeTangents();
    const { tangent, normal } = geometry.attributes;
    // A collapsed UV triangle has no derivative. Pick an orthogonal basis there.
    const n = new output.three.Vector3();
    const t = new output.three.Vector3();
    for (let i = 0; i < tangent.count; i++) {
      if (t.fromBufferAttribute(tangent, i).lengthSq() > 0.99) continue;
      n.fromBufferAttribute(normal, i);
      if (Math.abs(n.x) < 0.9) t.set(1, 0, 0);
      else t.set(0, 1, 0);
      t.cross(n).normalize();
      tangent.setXYZW(i, t.x, t.y, t.z, 1);
    }
    attributes.TANGENT = encode(tangent.array, 'VEC4');
  }
  for (const a of Object.values(attributes)) doc.bufferViews[doc.accessors[a].bufferView].target = 34962;
  doc.bufferViews[doc.accessors[primitive.indices].bufferView].target = 34963;
  const mesh = doc.meshes.push({ name: label, primitives: [primitive] }) - 1;
  doc.scenes[0].nodes.push(doc.nodes.push({ name: label, mesh, skin: 0 }) - 1);
}

function addClips(output, sourceFile, names) {
  const { doc, encode } = output;
  const { gltf, get } = open(sourceFile);
  for (const name of names) {
    const motion = gltf.animations.find((a) => a.name === name);
    const clip = { name, channels: [], samplers: [] };
    const times = new Map();
    for (const { sampler, target } of motion.channels) {
      const node = doc.nodes[target.node];
      assert.equal(node.name, gltf.nodes[target.node].name);
      // Rotate the clothing rig without stretching limbs to fit the mannequin.
      const hip = node.name === 'pelvis' && target.path === 'translation';
      if ((!hip && target.path !== 'rotation') || node.name.includes('leaf') || node.name === 'root') continue;
      const input = motion.samplers[sampler];
      if (!times.has(input.input)) times.set(input.input, encode(get(input.input), 'SCALAR', true));
      const values = get(input.output).slice();
      if (hip) {
        const lift = node.translation[2] - gltf.nodes[target.node].translation[2];
        for (let i = 2; i < values.length; i += 3) values[i] += lift;
      }
      const key = encode(values, hip ? 'VEC3' : 'VEC4');
      const index = clip.samplers.push({ input: times.get(input.input), output: key }) - 1;
      clip.channels.push({ target, sampler: index });
    }
    doc.animations.push(clip);
  }
}

async function build(gender, simplify, three) {
  const female = gender === 'Female';
  const outfit = open(gender + '_Peasant.gltf');
  const armour = open(gender + '_Ranger.gltf');
  const face = open('Superhero_' + gender + '_FullBody.gltf');
  const output = writer(three);
  const { doc, encode, material } = output;
  const skin = outfit.gltf.skins[0];
  assert.equal(Math.max(...skin.joints), 64);
  doc.nodes = outfit.gltf.nodes.slice(0, 65);
  doc.scenes[0].nodes.push(skin.joints[0]);
  doc.skins.push({
    joints: skin.joints,
    inverseBindMatrices: encode(outfit.get(skin.inverseBindMatrices), 'MAT4')
  });
  const cloth = await material('Cloth', 'T_Peasant_BaseColor', 1024, 'T_Peasant_Normal');
  const leather = await material('Leather', 'T_Ranger_BaseColor', 1024, 'T_Ranger_Normal');
  const skinTone = await material(
    'Skin',
    female ? 'T_Superhero_Female_Dark_BaseColor' : 'T_Superhero_Male_Dark',
    512
  );
  const hair = await material('Hair', 'T_Hair_' + (female ? 2 : 1) + '_BaseColor', 512);
  const eyes = await material('Eyes', 'T_Eye_Brown', 128);
  const add = (...args) => addGeometry(output, simplify, ...args);
  add(outfit, 'Tunic', cloth, (_, m) => m === 'MI_Peasant', 0.65);
  add(outfit, 'Sleeves', skinTone, (_, m) => m.startsWith('MI_Regular'), 0.55);
  add(armour, 'Coat', leather, (n, m) => m === 'MI_Ranger' && !n.endsWith('_Hood'), 0.41);
  if (!female) add(armour, 'Bracers', leather, (n) => n.endsWith('_Arms_Bracer'), 0.38);
  add(armour, 'Gloves', skinTone, (_, m) => m.startsWith('MI_Regular'), 0.55);
  add(armour, 'Hood', leather, (n) => n.endsWith('_Hood'), 0.55);
  add(face, 'Face', skinTone, (_, m) => m.startsWith('MI_Superhero'), 0.65);
  add(face, 'Brows', hair, (n) => n === 'Eyebrows', 0.48);
  add(face, 'Eyes', eyes, (n) => n === 'Eyes', 0.5);
  for (const style of female ? ['Buns', 'Long'] : ['SimpleParted', 'Beard', 'Buzzed']) {
    add(open('Hair_' + style + '.gltf'), style, hair, () => true, 0.7);
  }
  addClips(output, 'motion.glb', [
    'Idle_Loop',
    'Idle_Talking_Loop',
    'Walk_Loop',
    'Jog_Fwd_Loop',
    'Sprint_Loop',
    'Sword_Idle',
    'Sword_Attack',
    'Spell_Simple_Shoot',
    'Hit_Chest',
    'Interact',
    'PickUp_Table'
  ]);
  {
    addClips(output, 'UAL2_Standard.glb', [
      'Farm_Harvest',
      'Consume',
      'Sword_Block',
      'Sword_Regular_A',
      'Sword_Regular_A_Rec',
      'Idle_FoldArms_Loop'
    ]);
    addPoses(output, female);
  }
  output.save(female ? 'traveller.glb' : 'courier.glb');
}

async function main() {
  const { MeshoptSimplifier } = await import('three/addons/libs/meshopt_simplifier.module.js');
  await MeshoptSimplifier.ready;
  const three = await import('three');
  for (const gender of ['Male', 'Female']) await build(gender, MeshoptSimplifier, three);
}
main().catch((error) => {
  process.stderr.write(error.stack + '\n');
  process.exitCode = 1;
});
