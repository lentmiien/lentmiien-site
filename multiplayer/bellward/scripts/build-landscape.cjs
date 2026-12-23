// Offline texture conversion. Inputs are the CC0 diffuse maps and Radiance sky in ASSETS.md.
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const source = process.argv[2];
if (!source) throw new Error('Supply the landscape source directory. See ASSETS.md.');
const dest = (name) => path.join(__dirname, '../assets', name + '.webp');

const maps = [
  ['leafy_grass', 'grass', 1024],
  ['forrest_ground_01', 'forest', 1024],
  ['gravelly_sand', 'trail', 768],
  ['mossy_cobblestone', 'stone', 1024],
  ['roof_tiles_14', 'roof', 768],
  ['rocky_terrain_02', 'moss', 768],
  ['bark_willow_02', 'bark', 768],
  ['cliff_side', 'rock', 768],
  ['wood_table_001', 'wood', 512]
];

async function sky() {
  const { HDRLoader } = await import('three/addons/loaders/HDRLoader.js');
  const { FloatType } = await import('three');
  const bytes = fs.readFileSync(path.join(source, 'kloofendal_48d_partly_cloudy_puresky.hdr'));
  const hdr = new HDRLoader()
    .setDataType(FloatType)
    .parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  const width = hdr.width,
    height = hdr.height / 2;
  const rgb = Buffer.alloc(width * height * 3);
  // The lower hemisphere is never visible. Bake a fixed filmic exposure into an sRGB panorama.
  for (let i = 0; i < width * height; i++) {
    for (let c = 0; c < 3; c++) {
      const x = 1.37 * hdr.data[i * 4 + c];
      const film = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
      const srgb = film <= 0.0031308 ? 12.92 * film : 1.055 * film ** (1 / 2.4) - 0.055;
      rgb[i * 3 + c] = Math.round(255 * Math.min(1, srgb));
    }
  }
  await sharp(rgb, { raw: { width, height, channels: 3 } })
    .webp({ quality: 90 })
    .toFile(dest('sky'));
}
async function convert() {
  for (const [original, name, size] of maps) {
    await sharp(path.join(source, original + '.jpg'))
      .resize(size, size)
      .webp({ quality: 81 })
      .toFile(dest(name));
  }
  await sky();
}
convert().catch((error) => {
  process.stderr.write(error.stack + '\n');
  process.exitCode = 1;
});
