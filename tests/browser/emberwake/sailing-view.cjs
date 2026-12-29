// Measure the boat's silhouette in the pilot's forward view across network updates.
const assert = require('node:assert/strict');
const path = require('node:path');
const express = require('express');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

async function run() {
  const app = express();
  const modules = ['expansions', 'spectrum', 'sky-isles', 'reach-catalog', 'expedition-catalog', 'frontier-catalog', 'highwater-catalog', 'solstice-catalog', 'house-catalog', 'event-catalog', 'afterglow-catalog', 'understory-catalog', 'circuit-catalog', 'orrery-catalog', 'events', 'provisions', 'data', 'sky-terrain', 'soundings', 'sunwake', 'realm-content', 'realm-terrain', 'expedition-terrain', 'frontier-terrain', 'highwater-terrain', 'solstice-terrain', 'afterglow-terrain', 'understory-terrain', 'circuit-terrain', 'orrery-terrain', 'world', 'cartography', 'mesher', 'orrery-combat', 'actors', 'homestead', 'game'];
  app.get('/', (_req, res) => res.send('<canvas></canvas>' + modules.map(m => '<script src="/js/' + m + '.js"></script>').join('')));
  app.use(express.static(path.resolve(__dirname, '../../../multiplayer/emberwake')));
  const server = await new Promise(resolve => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
  });
  let browser;
  try {
    browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH,
      args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    const page = await browser.newPage({viewport: {width: 320, height: 200}});
    await page.goto('http://127.0.0.1:' + server.address().port);
    const results = await page.evaluate(async () => {
      const { Renderer } = await import('/js/renderer.js');
      const { PlayerMotion } = await import('/js/player-motion.mjs');
      const THREE = await import('/vendor/three.module.min.js');
      const game = new EWGame.Game(), p = game.state.player;
      Object.assign(p, {x: 650, y: EWData.C.sea + .25, z: 100, yaw: 0, pitch: 0});
      const view = new Renderer(document.querySelector('canvas'), game);
      await view.ready;
      const ink = new THREE.MeshBasicMaterial({color: 0xffffff});
      const target = new THREE.WebGLRenderTarget(96, 64);
      const pixels = new Uint8Array(4 * 24 * 16);
      function centerCovered(boat) {
        // Render just this boat through the actual game camera. Count any geometry
        // covering the central quarter of the viewport, independently of daylight.
        boat.traverse(o => o.layers.enable(31));
        view.camera.layers.set(31);
        view.scene.overrideMaterial = ink;
        view.renderer.setRenderTarget(target);
        view.renderer.clear();
        view.renderer.render(view.scene, view.camera);
        view.renderer.readRenderTargetPixels(target, 36, 24, 24, 16, pixels);
        view.renderer.setRenderTarget(null);
        view.scene.overrideMaterial = null;
        view.camera.layers.set(0);
        boat.traverse(o => o.layers.disable(31));
        return pixels.some((v, i) => i % 4 === 0 && v > 128);
      }
      const report = {};
      for (const [i,type] of ['raft','cutter'].entries()) {
        const boat = {id: i+1, x: p.x, z: p.z, yaw: 0, type};
        game.state.boats.push(boat);
        p.boat = boat.id;
        let obscured = 0;
        const motion = new PlayerMotion();
        motion.receive({ ...boat, y: EWData.C.sea + .25 }, 0, 0);
        // 10 Hz poses, 60 Hz rendering; include turning, reversing and strafing.
        for (let tick = 0; tick < 12; tick++) {
          boat.yaw = tick < 4 ? 0 : tick * .45;
          const speed = EWData.items[type].boat * .1;
          const course = boat.yaw + (tick < 8 ? 0 : tick < 10 ? Math.PI : Math.PI / 2);
          boat.x -= Math.sin(course) * speed;
          boat.z -= Math.cos(course) * speed;
          game.state.time += .1;
          motion.receive({ ...boat, y: EWData.C.sea + .25 }, (tick + 1) / 10, (tick + 1) * 100);
          for (let frame = 0; frame < 6; frame++) {
            motion.sample(p, (tick + 1) * 100 + frame * 1000 / 60);
            p.yaw = boat.yaw + (tick >= 4 ? frame * .07 : 0);
            view.render(1/60);
            if (centerCovered(view.boats.get(boat.id))) obscured++;
          }
        }
        // From shore, the rig should occupy the center at sail height.
        p.boat = null;
        Object.assign(p, {x: boat.x, z: boat.z + 5, y: EWData.C.sea + .3, yaw: 0});
        boat.yaw = 0;
        view.render();
        report[type] = {obscured, frames: 72, visibleFromShore: centerCovered(view.boats.get(boat.id))};
        p.y = EWData.C.sea + .25;
      }
      const before = JSON.stringify(game.state);
      // Keep animating the sea with the simulation frozen.
      const { batches, motion } = view.wildlife;
      const seen = new Set();
      let peak = 0;
      for (let i = 0; i < 30; i++) {
        view.render(.1);
        peak = Math.max(peak, ...batches.map(mesh => mesh.count / mesh.instanceMatrix.count));
        for (const a of motion.slots) if (a.active) seen.add(a.kind);
      }
      const wildlife = {
        kinds: [...seen].sort(),
        bounded: peak > 0 && peak <= 1,
        finite: batches.every(mesh => mesh.instanceMatrix.array.every(Number.isFinite))
      };
      const daylight = [150, 750, 1350].map(time => {
        view.updateDaylight(time, p);
        return {
          sun: view.sunDisc.visible, moon: view.moonDisc.visible, stars: view.stars.visible,
          sky: view.far.background.getHex(), ambient: view.ambient.intensity
        };
      });
      const visualOnly = before === JSON.stringify(game.state);
      // Cruise past an edited island, approach it, then edit again without moving.
      game.world.onEdit = (x, y, z) => view.invalidateColumn(x, z);
      const tile = view.distant[0], { x, z } = tile;
      const refresh = () => {
        view.waterNext = 0;
        view.updateWater();
        view.updateLights(p);
        return view.ocean.geometry;
      };
      const initial = refresh();
      p.x += 64;
      const cruise = refresh() === initial;
      const key = EWWorld.key(x, 68, z);
      game.world.set(x, 68, z, EWData.ids.lantern);
      game.state.placed[key] = EWData.ids.lantern;
      const remote = refresh() === initial;
      const height = tile.mesh.geometry.attributes.position.getY(0);
      Object.assign(p, { x, z });
      const near = refresh();
      const lit = view.lamps[0].visible && view.lamps[0].position.x === x + .5;
      game.world.set(x, 68, z, 0);
      delete game.state.placed[key];
      const edited = refresh() !== near;
      const removed = !view.lamps[0].visible && tile.mesh.geometry.attributes.position.getY(0) < height;
      target.dispose(); ink.dispose(); view.dispose();
      return { boats: report, wildlife, daylight, visualOnly, coast: { cruise, remote, height, approach: near !== initial, lit, edited, removed } };
    });
    console.log(results);
    for (const result of Object.values(results.boats)) {
      assert.equal(result.obscured, 0);
      assert.equal(result.visibleFromShore, true);
    }
    assert.deepEqual(results.wildlife, { kinds: ['fish', 'gull'], bounded: true, finite: true });
    const [day, night, nextDay] = results.daylight;
    assert.equal(day.sun && !day.moon && !day.stars, true);
    assert.equal(!night.sun && night.moon && night.stars, true);
    assert.notEqual(day.sky, night.sky);
    assert.ok(day.ambient > night.ambient && night.ambient > 0);
    assert.deepEqual(nextDay, day);
    assert.equal(results.visualOnly, true);
    assert.deepEqual(results.coast, {
      cruise: true, remote: true, height: Math.fround(68.1), approach: true, lit: true, edited: true, removed: true
    });
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
