// PLAYWRIGHT_MODULE=/path/to/playwright node tests/browser/fireworks.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const url = pathToFileURL(path.resolve(__dirname, '../../games/fireworks/index.html')).href;

async function check(browser, software) {
  const page = await browser.newPage({
    viewport: software ? { width: 360, height: 740 } : { width: 1280, height: 720 },
    reducedMotion: 'reduce',
    offline: true
  });
  try {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {
      if (!request.url().startsWith('file:')) errors.push(request.url());
    });
    if (software) await page.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        return kind === 'webgl2' ? null : getContext.call(this, kind, ...args);
      };
    });
    await page.goto(url);
    await page.waitForSelector('#resume:visible');
    assert.equal(await page.locator('#selector button').count(), 6);
    const details = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 600;
      canvas.height = 400;
      const renderer = new FireworksRenderer(canvas);
      // Isolate the effects from the permanent, randomly placed background stars.
      renderer.sky.length = 0;
      const camera = new Hanabi.Camera();
      camera.resize(canvas.width, canvas.height);
      const show = new Hanabi.Show(camera, () => {});
      show.auto = false;
      show.opening();
      const ctx = document.createElement('canvas').getContext('2d');
      function litPixels(threshold) {
        renderer.draw(show);
        ctx.clearRect(0, 0, 300, 150);
        ctx.drawImage(canvas, 0, 0, 300, 150);
        const pixels = ctx.getImageData(0, 0, 300, 150).data;
        let count = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          if (Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) > threshold) count++;
        }
        return count;
      }
      const bright = litPixels(180);
      // Simulate a driver dropping the scaled framebuffer copy. Old sparks
      // must disappear even if the smoke pass cannot overwrite them.
      if (renderer.gpu) canvas.getContext('webgl2').blitFramebuffer = () => {};
      for (let i = 0; i < 6; i++) {
        show.update(.1);
        renderer.draw(show);
      }
      show.step(20);
      const remaining = litPixels(0);
      show.tap(0, 300, 150);
      show.step(2.6);
      return { gpu: renderer.gpu, bright, remaining, next: litPixels(180) };
    });
    assert.equal(details.gpu, !software);
    assert(details.bright > 50, 'Expected luminous particles');
    assert.equal(details.remaining, 0, 'Old fireworks should clear from the sky and water');
    assert(details.next > 50, 'Expected a fresh burst after the sky cleared');
    await page.click('#resume');
    await page.click('#audio');
    assert.equal(await page.getAttribute('#audio', 'aria-pressed'), 'true');
    await page.keyboard.press('m');
    assert.equal(await page.getAttribute('#audio', 'aria-pressed'), 'false');
    await page.click('#auto');
    assert.equal(await page.getAttribute('#auto', 'aria-checked'), 'false');
    await page.click('#selector button:nth-child(4)');
    assert.equal(await page.locator('#selector [aria-pressed=true]').innerText(), 'Palm');
    await page.mouse.move(120, 200);
    await page.mouse.down();
    await page.mouse.move(254, 200);
    await page.mouse.up();
    assert(Number(await page.inputValue('#angle')) > 0);
    await page.click('#settings');
    await page.click('#reset');
    assert.equal(await page.inputValue('#angle'), '0');
    await page.click('#hide');
    assert(await page.locator('footer').evaluate(footer => footer.inert));
    await page.keyboard.press('h');
    await page.click('#finale');
    await page.waitForFunction(() => document.querySelector('#finale').innerText.includes('s'));
    await page.keyboard.press('Space');
    await page.waitForSelector('#resume:visible');
    if (!software) {
      for (const rate of [44100, 48000]) {
        const levels = await page.evaluate(async hz => {
          const NativeContext = window.AudioContext;
          try {
            window.AudioContext = function () { return new OfflineAudioContext(2, hz * 2, hz); };
            const engine = new LakeSound(new Hanabi.Camera());
            engine.prepare();
            engine.active = true;
            engine.setVolume(.65);
            engine.play({ type: 'burst', pan: .55, size: 1, distance: 480 }, .12);
            const result = await engine.ctx.startRendering();
            const channel = result.getChannelData(1);
            const peak = array => array.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
            return [peak(channel.subarray(0, hz * .11)), peak(channel), peak(channel.subarray(hz * .6))];
          } finally {
            window.AudioContext = NativeContext;
          }
        }, rate);
        assert.equal(levels[0], 0);
        assert(levels[1] > .1 && levels[1] < 1, 'Expected audible, unclipped report');
        assert(levels[2] > .001 && levels[2] < levels[1], 'Expected weaker late reflections');
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE });
  try {
    await check(browser, false);
    await check(browser, true);
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
