// PLAYWRIGHT_MODULE=/path/to/playwright node tests/browser/fireworks.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const url = pathToFileURL(path.resolve(__dirname, '../../games/fireworks/index.html')).href;

async function checkPicker(page, touch) {
  const strip = page.locator('#selector');
  const buttons = strip.locator('button');
  const names = await page.evaluate(() => Hanabi.shells.map(shell => shell.label || shell.name));
  assert(names.length >= 30);
  assert.deepEqual(await buttons.allTextContents(), names);
  assert(await strip.evaluate(s => s.scrollWidth > s.clientWidth));
  assert(await page.isDisabled('#previous'));
  await page.click('#next');
  await page.waitForSelector('#previous:enabled');
  await page.click('#previous');
  await page.waitForSelector('#previous:disabled');
  if (touch) {
    const portrait = page.viewportSize();
    await page.setViewportSize({ width: 568, height: 320 });
    // Fractional thumbnail widths must not cause the edges to drift on later pages.
    const columns = await strip.evaluate(s => Math.round(s.clientWidth / s.firstElementChild.getBoundingClientRect().width));
    assert(columns > 0);
    for (let i = columns; i < names.length; i += columns) {
      await page.click('#next');
      assert(await strip.evaluate(s => {
        const x = s.getBoundingClientRect().left;
        return [...s.children].some(b => Math.abs(b.getBoundingClientRect().left - x) <= 1);
      }));
    }
    await page.waitForSelector('#next:disabled');
    await page.setViewportSize(portrait);
    await buttons.first().focus();
    await page.waitForSelector('#previous:disabled');
  }
  const { x, y, width, height } = await strip.boundingBox();
  const midY = y + height / 2;
  await page.mouse.move(x + width * .8, midY);
  await page.mouse.down();
  await page.mouse.move(x + width * .2, midY, { steps: 5 });
  await page.mouse.up();
  assert(await strip.evaluate(s => s.scrollLeft > s.clientWidth / 2));
  const before = await strip.evaluate(s => s.scrollLeft);
  await page.mouse.wheel(0, 120);
  await page.waitForFunction(left => document.querySelector('#selector').scrollLeft > left, before);
  if (touch) {
    const session = await page.context().newCDPSession(page);
    const start = await strip.evaluate(s => s.scrollLeft);
    try {
      for (let i = 0; i <= 8; ++i) {
        await session.send('Input.dispatchTouchEvent', {
          type: i ? 'touchMove' : 'touchStart', touchPoints: [{ x: x + width * (.85 - i * .09), y: midY }]
        });
      }
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForFunction(left => document.querySelector('#selector').scrollLeft > left, start);
    } finally {
      await session.detach();
    }
  }
  assert.equal(await page.inputValue('#zoom'), '100');
  await buttons.first().focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator(':focus').innerText(), 'Peony');
  await page.keyboard.press('End');
  await page.waitForSelector('#next:disabled');
  assert.equal(await page.locator(':focus').innerText(), names.at(-1));
  assert.equal(await strip.locator('[aria-pressed=true]').innerText(), 'Bloom');
  assert(await page.isVisible('#resume'), 'Browsing should not launch a shell');
  await page.keyboard.press('Enter');
  assert.equal(await strip.locator('[aria-pressed=true]').innerText(), names.at(-1));
  assert(await page.isHidden('#resume'));
  await page.keyboard.press('Home');
  await page.waitForSelector('#previous:disabled');
}

async function check(browser, software) {
  const page = await browser.newPage({
    viewport: software ? { width: 360, height: 740 } : { width: 1280, height: 720 },
    reducedMotion: 'reduce',
    hasTouch: software,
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
    assert.equal(await page.locator('#angle').count(), 0);
    const land = await page.locator('#land').boundingBox();
    await page.mouse.move(120, 200);
    await page.mouse.down();
    await page.mouse.move(254, 200);
    await page.mouse.up();
    assert.deepEqual(await page.locator('#land').boundingBox(), land);
    assert(await page.isVisible('#resume'), 'Dragging the sky should not launch a shell');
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
      const next = litPixels(180);
      show.step(20);
      const type = Hanabi.shells.findIndex(shell => shell.name === 'Ghost');
      show.burst({ x: 0, y: 180, z: 0, type, size: 1 });
      show.step(.84);
      const first = litPixels(180);
      show.step(.8);
      const dark = litPixels(180);
      show.step(.67);
      return { gpu: renderer.gpu, bright, remaining, next, first, dark, second: litPixels(180) };
    });
    assert.equal(details.gpu, !software);
    assert(details.bright > 50, 'Expected luminous particles');
    assert.equal(details.remaining, 0, 'Old fireworks should clear from the sky and water');
    assert(details.next > 50, 'Expected a fresh burst after the sky cleared');
    assert(details.first > 50 && details.dark === 0 && details.second > 50, 'Ghost should go dark and reignite');
    await checkPicker(page, software);
    await page.click('#audio');
    assert.equal(await page.getAttribute('#audio', 'aria-pressed'), 'true');
    await page.keyboard.press('m');
    assert.equal(await page.getAttribute('#audio', 'aria-pressed'), 'false');
    await page.click('#auto');
    assert.equal(await page.getAttribute('#auto', 'aria-checked'), 'false');
    await page.click('#selector button:nth-child(4)');
    assert.equal(await page.locator('#selector [aria-pressed=true]').innerText(), 'Palm');
    await page.keyboard.press('0');
    assert.equal(await page.locator('#selector [aria-pressed=true]').innerText(), 'Star');
    await page.mouse.move(120, 200);
    await page.mouse.wheel(0, -120);
    await page.waitForFunction(() => document.querySelector('#zoom').value === '105');
    await page.click('#settings');
    await page.click('#reset');
    assert.equal(await page.inputValue('#zoom'), '100');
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
            const engine = new LakeSound();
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
