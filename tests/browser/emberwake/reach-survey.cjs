// Posed visual fixtures for the five districts, a vault and both guardian spells.
// Uses the shipping client renderer, procedural terrain and AI with no database.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const express = require('express');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

async function guardianPoses(page, out, metrics, realm) {
  await page.evaluate(async realm => {
    const { Renderer } = await import('/js/renderer.js');
    const state = EWGame.fresh(741092);
    Object.assign(state, { realm, time: 310 });
    if (EWRealms.wardRoutes[realm]) {
      state.quest.wards.push(realm);
      state.armor = EWRealms.understory[realm] ? 'nightwatch' : EWRealms.afterglow[realm] ? 'sunMantle' : 'abyssPlate';
      state.inventory[state.armor] = 1;
    }
    if (realm in state.quest.tuning) state.quest.tuning[realm] = 3;
    state.settings.view = 3;
    const game = new EWGame.Game(state), w = game.world;
    const site = w.regions.find(r => r.species.guardian);
    const target = { x: site.x + .5, z: site.z + 9.5, y: w.surfaceHeight(site.x, site.z + 9) + 1.01 };
    Object.assign(state.player, target);
    game.encounters.step(.05);
    const boss = game.encounters.actors.find(a => a.species.guardian);
    state.time = boss.cast.impactAt;
    game.encounters.step(.05);
    state.time = boss.nextCast + .01;
    game.encounters.step(.05);
    const scene = new Renderer(document.querySelector('canvas'), game);
    await scene.ready;
    window.survey = { game, scene, boss, target };
  }, realm);
  for (const phase of ['warning', 'impact']) {
    const result = await page.evaluate(async phase => {
      const { game, scene, boss, target } = window.survey, state = game.state, p = state.player;
      Object.assign(p, target);
      state.time = phase === 'warning' ? boss.cast.lockAt + .25 : boss.cast.impactAt + .15;
      game.encounters.step(.05);
      // Pose the observer beside the actual target so both ground and air effects are in view.
      p.x += 13; p.z += 11; p.y += 5;
      p.yaw = Math.atan2(p.x - boss.x, p.z - boss.z - 6);
      p.pitch = -.33;
      for (let n = 0; n < 100; n++) {
        scene.render(1 / 60);
        if (n > 1 && scene.queue.length === 0) break;
        await new Promise(requestAnimationFrame);
      }
      const fx = scene.guardianEffects;
      return { stats: scene.stats(), double: boss.cast.double, landed: boss.cast.landed,
        shapes: fx.fields.filter(f => f.floor.visible && f.beam.visible).length, shards: fx.flecks.count };
    }, phase);
    assert.equal(result.double, true);
    assert.equal(result.landed, phase === 'impact');
    assert.equal(result.shapes, realm === 'cap' ? 2 : ['spire', 'ink', 'bone'].includes(realm) ? 1 : realm === 'dark' ? 3 : 4);
    assert(result.shards >= 20 * result.shapes);
    metrics[realm + '-' + phase] = result.stats;
    await page.screenshot({ path: path.join(out, realm + '-' + phase + '.png') });
  }
  // Walk into the guardian's model, then back out to its pursuit distance.
  const opacity = await page.evaluate(() => {
    const { game, scene, boss } = window.survey;
    return [1, 2.25, 4.25].map(distance => {
      Object.assign(game.state.player, { x: boss.x, y: boss.y, z: boss.z + distance });
      scene.updateActors();
      return scene.actorMeshes.get(boss.id).visible ? scene.actorMaterials.get(boss.island)[0].opacity : 0;
    });
  });
  assert(opacity[0] === 0 && opacity[1] > 0 && opacity[1] < 1 && opacity[2] === 1);
  const preview = ['spire', 'ink'].includes(realm);
  if (preview || realm === 'bloom' || realm === 'deep') {
    for (const pose of preview ? ['vault'] : ['trial', 'vault']) {
      const report = await page.evaluate(async pose => {
        const { game, scene } = window.survey, w = game.world;
        game.encounters.actors = [];
        const vault = pose === 'vault';
        const site = vault ? w.exhibits[0] : w.trials[0];
        game.state.quest.tuning[w.realm] = 0;
        game.state.time = 309.5;
        Object.assign(game.state.player, { x: site.x + .5, y: site.y + (vault ? 0 : 3),
          z: site.z + (vault ? 15.5 : 11.5), yaw: 0, pitch: vault ? .14 : -.23 });
        for (let i = 0; i < 100; i++) {
          scene.render(1 / 60);
          if (i > 1 && scene.queue.length === 0) break;
          await new Promise(requestAnimationFrame);
        }
        const { motes, gallery } = scene.highwater;
        return { stats: scene.stats(), bounded: motes.count <= motes.instanceMatrix.count &&
          motes.instanceMatrix.array.every(Number.isFinite), images: gallery.filter(({ group }) =>
            group.visible && group.children.some(c => c.material.map?.image?.width)).length };
      }, pose);
      assert(report.bounded);
      if (pose === 'vault') assert.equal(report.images, preview ? 7 : 5);
      metrics[realm + '-' + pose] = report.stats;
      await page.screenshot({ path: path.join(out, realm + '-' + pose + '.png') });
    }
  }
  if (realm === 'cap' || realm === 'bone') {
    const pose = realm + '-approach';
    metrics[pose] = await page.evaluate(async () => {
      const { game, scene } = window.survey;
      game.encounters.actors = [];
      Object.assign(game.state.player, game.world.realm === 'cap'
        ? { x: 66, y: 51, z: 115, yaw: -.42, pitch: -.18 }
        : { x: -60, y: 29, z: 82, yaw: .75, pitch: .16 });
      for (let i = 0; i < 100; i++) {
        scene.render(1 / 60);
        if (i > 1 && scene.queue.length === 0) break;
        await new Promise(requestAnimationFrame);
      }
      return scene.stats();
    });
    await page.screenshot({ path: path.join(out, pose + '.png') });
    const detail = realm === 'cap' ? 'spore-lift' : 'glazed-trail';
    metrics[detail] = await page.evaluate(async () => {
      const { game, scene } = window.survey;
      const lift = game.world.survey.lifts[1];
      Object.assign(game.state.player, lift
        ? { x: lift.x + 3, y: lift.h + 2, z: lift.z + 5, yaw: .58, pitch: -.37 }
        : { x: 66.5, y: 16.01, z: 105, yaw: .05, pitch: -.08 });
      for (let i = 0; i < 100; i++) {
        scene.render(1 / 60);
        if (i > 1 && scene.queue.length === 0) break;
        await new Promise(requestAnimationFrame);
      }
      return scene.stats();
    });
    await page.screenshot({ path: path.join(out, detail + '.png') });
  }
  if (preview) {
    // Look from the western bridge and the third canal at eye level. Pose
    // each chart's roamer nearby to exercise the articulated wing model.
    const pose = realm + '-approach';
    metrics[pose] = await page.evaluate(async () => {
      const { game, scene } = window.survey, w = game.world;
      const spire = w.realm === 'spire', x = spire ? -95.5 : 90.5, z = spire ? -34.5 : 76.5;
      const y = spire ? w.top(x, z) : EWData.C.sea - .5;
      Object.assign(game.state.player, { x, y, z, yaw: spire ? 0 : -Math.PI / 2, pitch: spire ? .34 : .08 });
      game.encounters.step(.05, [game], w.habitats.find(h => h.species.roamer));
      const bug = game.encounters.actors[0];
      Object.assign(bug, { x: x + (spire ? -4 : 6), y: y + (spire ? 4 : 1), z: z + (spire ? -7 : 3) });
      for (let i = 0; i < 100; i++) {
        scene.render(1 / 60);
        if (i > 1 && scene.queue.length === 0) break;
        await new Promise(requestAnimationFrame);
      }
      return { ...scene.stats(), visible: scene.actorMeshes.get(bug.id).visible };
    });
    assert(metrics[pose].visible);
    await page.screenshot({ path: path.join(out, pose + '.png') });
  }
  await page.evaluate(() => window.survey.scene.dispose());
}

// Pose the dates and world clock explicitly, including both sides of the
// New Year night condition and removal while a sailor is still on the shoal.
async function winterPoses(page, out, metrics) {
  await page.evaluate(async () => {
    const { Renderer } = await import('/js/renderer.js');
    const game = new EWGame.Game(), { x, y, z } = game.world.eventIsland;
    game.state.settings.view = 3;
    Object.assign(game.state.player, { x: x + .5, y: y + .01, z: z + 13.5, yaw: 0, pitch: .29 });
    const scene = new Renderer(document.querySelector('canvas'), game);
    await scene.ready;
    window.survey = { game, scene };
  });
  for (const [pose, phase, time] of [
    ['Christmas', 'gift', 150], ['New-Year-day', 'fireworks', 150],
    ['New-Year-night', 'fireworks', 750], ['off-season', '', 750]
  ]) {
    const result = await page.evaluate(async ({ phase, time }) => {
      const { game, scene } = window.survey;
      Object.assign(game.state, { time, eventId: phase && 'winter26', eventPhase: phase });
      for (let n = 0; n < 100; n++) {
        scene.render(1 / 60);
        if (scene.queue.length === 0) break;
        await new Promise(requestAnimationFrame);
      }
      const { group, hosts, gift, show } = scene.festival;
      let bounded = true;
      group.traverse(node => {
        if (node.isInstancedMesh && (node.count > node.instanceMatrix.count ||
            !node.instanceMatrix.array.every(Number.isFinite))) bounded = false;
      });
      return { stats: scene.stats(), bounded, active: group.visible, hosts: hosts.length,
        gift: gift.visible, sparks: show.batch.visible && show.batch.count > 0 };
    }, { phase, time });
    assert(result.bounded);
    assert.equal(result.active, !!phase);
    assert.equal(result.hosts, 3);
    if (phase) {
      assert.equal(result.gift, phase === 'gift');
      assert.equal(result.sparks, pose === 'New-Year-night');
    }
    metrics[pose] = result.stats;
    await page.screenshot({ path: path.join(out, pose + '.png') });
  }
  await page.evaluate(() => window.survey.scene.dispose());
}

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
    'frontier-catalog',
    'highwater-catalog',
    'solstice-catalog',
    'house-catalog', 'event-catalog', 'afterglow-catalog', 'understory-catalog', 'circuit-catalog', 'orrery-catalog', 'events',
    'provisions',
    'data',
    'sky-terrain',
    'soundings',
    'sunwake',
    'realm-content',
    'realm-terrain',
    'expedition-terrain',
    'frontier-terrain',
    'highwater-terrain',
    'solstice-terrain', 'afterglow-terrain', 'understory-terrain', 'circuit-terrain', 'orrery-terrain',
    'world',
    'mesher',
    'orrery-combat', 'actors', 'homestead',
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
    page.on('console', message => {
      if (/THREE.WebGLProgram|shader error/i.test(message.text())) errors.push(message.text());
    });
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
    await page.evaluate(() => window.survey.scene.dispose());
    for (const realm of ['light', 'dark', 'bloom', 'deep', 'ash', 'frost', 'spire', 'ink', 'cap', 'bone']) await guardianPoses(page, out, metrics, realm);
    await winterPoses(page, out, metrics);
    assert.deepEqual(errors, []);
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
