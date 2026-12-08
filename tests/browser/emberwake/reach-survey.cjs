// Posed visual fixtures for the five districts and an underground treasure room.
// Uses the shipping client renderer, procedural terrain and AI with no database.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const express = require('express');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

async function survey() {
  const out = process.env.EW_SCREENSHOTS || '/tmp/emberwake-reach-survey';
  await fs.mkdir(out, { recursive: true });
  const app = express();
  const modules = [
    'expansions',
    'spectrum',
    'sky-isles',
    'reach-catalog',
    'expedition-catalog',
    'provisions',
    'data',
    'sky-terrain',
    'soundings',
    'realm-content',
    'realm-terrain',
    'expedition-terrain',
    'world',
    'mesher',
    'actors',
    'game'
  ];
  app.get('/', (_req, res) =>
    res.send(
      '<style>*{margin:0;overflow:hidden}</style><canvas></canvas>' +
        modules.map((m) => '<script src="/js/' + m + '.js"></script>').join('')
    )
  );
  app.use(express.static(path.resolve(__dirname, '../../../multiplayer/emberwake')));
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH,
      args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    });
    const page = await browser.newPage({ viewport: { width: 800, height: 480 } });
    page.setDefaultTimeout(45000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.evaluate(async () => {
      const { Renderer } = await import('/js/renderer.js');
      const state = EWGame.fresh(741092);
      state.realm = 'reach';
      state.time = 310;
      state.settings.view = 3;
      const game = new EWGame.Game(state);
      const scene = new Renderer(document.querySelector('canvas'), game);
      await scene.ready;
      window.survey = { game, scene };
    });
    const metrics = {};
    for (const pose of ['reachFen', 'reachCopper', 'reachPines', 'reachCrown', 'reachGlass', 'vault']) {
      metrics[pose] = await page.evaluate(async (pose) => {
        const { game, scene } = window.survey,
          w = game.world,
          p = game.state.player;
        const i = w.regions.find((r) => r.id === pose) || w.regions[4];
        let x = i.x + 5.5,
          z = i.z + 17.5,
          y = w.top(x, z) + 0.02,
          tx = i.x + 0.5,
          ty = w.surfaceHeight(i.x, i.z) + 4,
          tz = i.z + 0.5;
        if (pose === 'reachPines') {
          x = i.x + 4.5;
          z = i.z + 15.5;
          y = w.surfaceHeight(x, z) + 5.5;
        }
        if (pose === 'vault') {
          const [cx, cy, cz] = w.networks[4].chamber;
          x = cx - 2.5;
          y = cy + 0.02;
          z = cz - 2.5;
          tx = cx + 0.5;
          ty = cy + 0.5;
          tz = cz + 3.5;
        }
        Object.assign(p, {
          x,
          y,
          z,
          yaw: Math.atan2(x - tx, z - tz),
          pitch: Math.atan2(ty - y - 1.62, Math.hypot(tx - x, tz - z))
        });
        game.encounters.step(0.05);
        for (let n = 0; n < 100; n++) {
          scene.render(1 / 60);
          if (n > 1 && scene.queue.length === 0) break;
          await new Promise(requestAnimationFrame);
        }
        return scene.stats();
      }, pose);
      assert(metrics[pose].chunks >= 40);
      await page.screenshot({ path: path.join(out, pose + '.png') });
    }
    assert.deepEqual(errors, []);
    await page.evaluate(() => window.survey.scene.dispose());
    console.log(JSON.stringify({ out, metrics }, null, 2));
  } finally {
    await browser?.close();
    await new Promise((r) => server.close(r));
  }
}
survey().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
