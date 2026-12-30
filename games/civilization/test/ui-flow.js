/* Browser UI-flow test for refinement #1:
   - clicking a city tile with stacked units selects the topmost unit,
     and the "Units here" stack list lets you pick any unit
   - the settler's "⛏ Build Road" action lays a road (visible overlay)
   - hovering a tile shows the terrain tooltip (with road marker)
   - clicking water with a land unit does nothing (no movement)           */
const path = require('path');
const { spawn } = require('child_process');
const playwright = require('playwright');

const PORT = 8932;
const DIR = path.join(__dirname, '..');

(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: DIR, stdio: 'ignore' });
  const errors = [];
  const assert = (cond, msg) => { if (!cond) throw new Error('ASSERT FAIL: ' + msg); };
  try {
    const browser = await playwright.chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

    await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load' });
    await page.evaluate(() => {
      let a = 0x9e3779b9;
      Math.random = function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (a >>> 7), 61 | t)) ^ t;
        return ((t ^ (a >>> 14)) >>> 0) / 4294967296;
      };
    });
    await page.waitForTimeout(300);

    await page.fill('#seed', '777');
    await page.selectOption('#aicount', '3');
    await page.selectOption('#difficulty', 'normal');
    await page.click('#btn-start');
    await page.waitForTimeout(400);

    // pixel position of a game tile on the canvas
    const posOf = (x, y) => page.evaluate(([tx, ty]) => {
      const R = window.Civ.render, s = R.baseTile * R.cam.zoom;
      const rect = document.getElementById('map').getBoundingClientRect();
      return { px: rect.left + tx * s - R.cam.x + s / 2, py: rect.top + ty * s - R.cam.y + s / 2 };
    }, [x, y]);

    const city = await page.evaluate(() => {
      const c = window.Civ.state.civs[0].cities[0];
      return { x: c.x, y: c.y };
    });

    // 1) click the city tile -> topmost stacked unit is selected
    const c1 = await posOf(city.x, city.y);
    await page.mouse.click(c1.px, c1.py);
    await page.waitForTimeout(200);
    let st = await page.evaluate(() => {
      const sel = window.Civ.state.selected;
      const u = sel ? window.Civ.unitById(sel.id) : null;
      const stackBtns = Array.from(document.querySelectorAll('#selbox .stacklist button')).map(b => b.textContent);
      const hasRoadBtn = !!document.querySelector('#selbox button[data-act="road"]');
      return { kind: sel && sel.kind, type: u && u.type, stackBtns, hasRoadBtn };
    });
    assert(st.kind === 'unit', 'clicking a stacked city tile selects the topmost unit');
    assert(st.stackBtns.length === 3, 'stack list shows all 3 stacked units');
    console.log('stack selection:', JSON.stringify(st));
    await page.screenshot({ path: 'test/shots/09-stacked-units.png' });

    // 2) pick the settler from the stack list
    const picked = await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('#selbox .stacklist button'));
      const b = btns.find(x => /settler/i.test(x.textContent));
      if (!b) return null;
      b.click();
      const u = window.Civ.unitById(window.Civ.state.selected.id);
      return { type: u.type, hasRoadBtn: !!document.querySelector('#selbox button[data-act="road"]') };
    });
    assert(picked && picked.type === 'settler', 'settler selected from stack list');
    assert(picked.hasRoadBtn, 'settler panel offers the Build Road action');
    console.log('settler picked:', JSON.stringify(picked));

    // 3) build a road where the settler stands
    const before = await page.evaluate(() => {
      const u = window.Civ.unitById(window.Civ.state.selected.id);
      const t = window.Civ.state.tiles[window.Civ.idx(u.x, u.y)];
      return { road: t.road, mp: u.mp };
    });
    assert(!before.road, 'no road on the settler tile yet');
    await page.click('#selbox button[data-act="road"]');
    await page.waitForTimeout(200);
    const after = await page.evaluate(() => {
      const S = window.Civ.state;
      const u = S.selected ? window.Civ.unitById(S.selected.id) : null;
      const t = u ? S.tiles[window.Civ.idx(u.x, u.y)] : null;
      return { road: t && t.road, mp: u && u.mp, moved: u && u.moved };
    });
    assert(after.road === true, 'road built on the settler tile');
    assert(after.mp === 0 && after.moved === true, 'road building consumed the turn');
    console.log('road built:', JSON.stringify(after));

    // 4) hover a tile -> terrain tooltip appears; road tile shows the marker
    const hoverInfo = await page.evaluate(() => {
      const S = window.Civ.state;
      // find a non-city, non-road grassland tile near the city
      let target = null;
      for (const t of S.tiles) {
        const c = S.civs[0].cities[0];
        const d = Math.max(Math.abs(t.x - c.x), Math.abs(t.y - c.y));
        if (t.terrain === 'grassland' && !t.road && d === 2 && !window.Civ.cityAt(t.x, t.y)) { target = t; break; }
      }
      return target ? { x: target.x, y: target.y, road: target.road } : null;
    });
    const h1 = await posOf(hoverInfo.x, hoverInfo.y);
    await page.mouse.move(h1.px, h1.py);
    await page.waitForTimeout(250);
    let tip = await page.evaluate(() => {
      const el = document.getElementById('tooltip');
      return { shown: el.style.display !== 'none', text: el.textContent };
    });
    assert(tip.shown, 'terrain tooltip appears on hover');
    assert(/grassland/i.test(tip.text), 'tooltip names the terrain');
    console.log('tooltip (plain tile):', tip.text);

    // hover the road tile: tooltip must mention the road
    const h2 = await posOf(city.x, city.y);
    await page.mouse.move(h2.px, h2.py);
    await page.waitForTimeout(250);
    tip = await page.evaluate(() => {
      const el = document.getElementById('tooltip');
      return { shown: el.style.display !== 'none', text: el.textContent };
    });
    assert(tip.shown && /road/i.test(tip.text), 'tooltip on the road tile mentions the road');
    console.log('tooltip (road tile):', tip.text);
    await page.mouse.move(10, 10);
    await page.waitForTimeout(150);
    const hidden = await page.evaluate(() => document.getElementById('tooltip').style.display === 'none');
    assert(hidden, 'tooltip hides when the mouse leaves the map');

    // 5) land unit cannot be moved into water via the UI
    const water = await page.evaluate(() => {
      const S = window.Civ.state;
      const u = S.civs[0].units.find(v => v.type === 'warrior' && !v.moved && v.mp > 0);
      const tile = Civ.tileAt(u.x + 1, u.y);
      tile.terrain = 'ocean';
      S.selected = { kind: 'unit', id: u.id };
      S.reachable = Civ.reachable(u);
      Civ.ui.refresh();
      return { x: u.x, y: u.y, id: u.id, mp: u.mp };
    });
    const w1 = await posOf(water.x + 1, water.y);
    await page.mouse.click(w1.px, w1.py);
    const stuck = await page.evaluate(() => {
      const u = Civ.unitById(Civ.state.selected.id);
      return { x: u.x, y: u.y, id: u.id, mp: u.mp, moved: u.moved, onWater: Civ.tileAt(u.x, u.y).terrain === 'ocean' };
    });
    assert(!stuck.onWater && !stuck.moved && stuck.id === water.id && stuck.mp === water.mp &&
      stuck.x === water.x && stuck.y === water.y, 'warrior stayed selected on land without losing movement');
    console.log('warrior held on land:', JSON.stringify(stuck));
    await page.screenshot({ path: 'test/shots/11-water-blocked.png' });

    // Verify actual canvas output at a junction. Road strokes are sampled
    // between tile centers, away from resource, flag and stack graphics.
    const roads = await page.evaluate(() => {
      const r = Civ.render, p = Civ.state.civs[0], city = p.cities[0];
      const x = city.x, y = city.y - 1;
      const s = r.baseTile * r.cam.zoom;
      const cx = (x + 0.5) * s - r.cam.x, cy = (y + 0.5) * s - r.cam.y;
      function sample(dx, dy) {
        const data = r.ctx.getImageData(Math.floor(cx + s * dx * 0.4), Math.floor(cy + s * dy * 0.4), 1, 1);
        return Array.from(data.data).join(',');
      }
      const directions = [[0, -1], [1, -1], [0, 1], [-1, 0], [1, 0]];
      Civ.state.selected = null;
      Civ.state.reachable = null;
      Civ.tileAt(city.x, city.y).road = false;
      delete p.explored[Civ.idx(x - 1, y)];
      r.draw();
      const before = directions.map(([dx, dy]) => sample(dx, dy));
      Civ.tileAt(x, y).road = true;
      Civ.tileAt(x, y - 1).road = true;
      Civ.tileAt(x + 1, y - 1).road = true;
      Civ.tileAt(x - 1, y).road = true; // unexplored
      r.draw();
      return directions.map(([dx, dy], i) => sample(dx, dy) !== before[i]);
    });
    assert(roads[0] && roads[1] && roads[2], 'vertical, diagonal and city links are visible');
    assert(!roads[3] && !roads[4], 'no extensions into fog or unconnected terrain');
    await page.screenshot({ path: 'test/shots/10-road-built.png' });

    console.log('errors:', errors.length ? errors : 'none');
    await browser.close();
    process.exitCode = errors.length ? 1 : 0;
  } finally {
    server.kill();
  }
})().catch(e => { console.error('UI FLOW TEST FAILED:', e.message); process.exit(1); });
