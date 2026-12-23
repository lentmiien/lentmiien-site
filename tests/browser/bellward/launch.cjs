const { chromium } = require('playwright');
const { existsSync } = require('node:fs');

async function launch() {
  // Prefer hardware WebGL where available. Use software for headless hosts without a render device.
  const gpu = process.platform === 'linux' && existsSync('/dev/dri/renderD128');
  if (gpu) {
    const browser = await chromium.launch({ args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl-egl'] });
    const probe = await browser.newPage();
    const ready = await probe.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
    await probe.close();
    if (ready) return browser;
    await browser.close();
  }
  return chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
}

module.exports = { launch };
