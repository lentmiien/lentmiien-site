// Run with PLAYWRIGHT_MODULE and optionally CHROMIUM_EXECUTABLE pointing to local installs.
const assert = require('node:assert/strict');
const sharp = require('sharp');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { validateRaster } = require('../../services/localAi/inputStorage');

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE });
  try {
    const page = await browser.newPage();
    await page.setContent('<input type="file">');
    await page.addScriptTag({ path: 'public/js/chat5-upload-image.js' });
    for (const [width, height, format, expected, options = {}] of [
      [6000, 4000, 'jpeg', [2048, 1365]],
      [6000, 4000, 'jpeg', [1365, 2048], { orientation: 6 }],
      [3000, 2000, 'jpeg', [2048, 1365], { padTo: 11 * 1024 * 1024 }],
      [9000, 100, 'webp', [2048, 23]],
      [4000, 4000, 'png', [4000, 4000]],
      [4001, 4000, 'png', [2048, 2047]],
    ]) {
      const source = sharp({ create: { width, height, channels: 3, background: '#cc5522' } });
      if (options.orientation) source.withMetadata({ orientation: options.orientation });
      const encoded = await source.toFormat(format).toBuffer();
      const buffer = options.padTo ? Buffer.concat([encoded], options.padTo) : encoded;
      const name = 'photo.' + format;
      await page.locator('input').setInputFiles({ name, mimeType: 'image/' + format, buffer });
      const prepared = await page.evaluate(async () => {
        const result = await prepareChat5Image(document.querySelector('input').files[0]);
        return { bytes: Array.from(new Uint8Array(result.buffer)), name: result.name };
      });
      const bytes = Buffer.from(prepared.bytes);
      const descriptor = await validateRaster(bytes);
      assert.deepEqual([descriptor.width, descriptor.height], expected);
      if (expected[0] === width && expected[1] === height) {
        assert.deepEqual(bytes, buffer);
        assert.equal(prepared.name, name);
      } else {
        assert.equal(descriptor.media_type, 'image/jpeg');
        assert.equal(prepared.name, 'photo.jpg');
      }
    }
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
