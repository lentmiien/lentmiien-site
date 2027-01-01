/* =====================================================================
 * render.js — canvas renderer + camera (pan / zoom)
 * ===================================================================== */
window.Civ = window.Civ || {};
(function (Civ) {

  const R = {
    canvas: null, ctx: null,
    cam: { x: 0, y: 0, zoom: 1 },
    baseTile: 36,
    terrainAtlas: null, unitAtlas: null,
    onClick: null,   // wired by ui.js: function(x, y)
  };

  function tp() { return R.baseTile * R.cam.zoom; }

  R.screenToTile = function (mx, my) {
    const s = tp();
    return { x: Math.floor((mx + R.cam.x) / s), y: Math.floor((my + R.cam.y) / s) };
  };

  R.centerOn = function (x, y) {
    const s = tp();
    R.cam.x = x * s + s / 2 - R.width / 2;
    R.cam.y = y * s + s / 2 - R.height / 2;
  };

  R.centerOnPlayer = function () {
    const S = Civ.state;
    if (!S) return;
    const p = S.civs[0];
    const c = p.cities[0];
    R.centerOn(c ? c.x : S.W / 2, c ? c.y : S.H / 2);
  };

  function tri(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();
  }

  // Stable variation across pans, zoom levels and saved games.
  function hash2(x, y) {
    let h = (x * 73856093) ^ (y * 19349663);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >> 16)) >>> 0;
  }

  const TERRAIN_SPRITES = { ocean: 0, grassland: 1, plains: 2, forest: 3, hills: 4, mountains: 5, desert: 6, tundra: 7 };
  const UNIT_SPRITES = {
    scout: 2, swordsman: 1, pikeman: 1, dragoon: 3, frigate: 5, tank: 7, destroyer: 5, jet: 6,
    settler: 0, engineer: 0,
    warrior: 1, spearman: 1, phalanx: 1, longswordsman: 1, musketeer: 1, rifleman: 1, paladin: 1,
    archer: 2, longbowman: 2,
    chariot: 3, horseman: 3, knight: 3,
    catapult: 4, cannon: 4, missile: 4, rocket: 4,
    ship: 5, transport: 5, war_galley: 5, carrack: 5, steamship: 5, battleship: 5, gunship: 5,
    plane: 6, mech: 7
  };

  function drawAtlasCell(ctx, atlas, index, px, py, s) {
    const cell = atlas.width / 4;
    ctx.drawImage(atlas, (index % 4) * cell, Math.floor(index / 4) * cell,
      cell, atlas.height / 2, px, py, s, s);
  }

  // Sample different parts of the painted texture. Vary the crop and
  // direction, keeping mountains and trees upright, without changing play.
  function drawTerrain(ctx, terrain, px, py, s, x, y) {
    const image = R.terrainAtlas;
    const i = TERRAIN_SPRITES[terrain], cell = image.width / 4;
    const h = hash2(x, y);
    const crop = cell * (.62 + .35 * ((h >> 4) & 31) / 31);
    const left = (i % 4) * cell + 2 + (cell - crop - 4) * ((h >> 9) & 63) / 63;
    const top = Math.floor(i / 4) * cell + 2 + (cell - crop - 4) * ((h >> 15) & 63) / 63;
    const side = Math.ceil(s);
    if (h & 1) {
      ctx.save();
      ctx.translate(px + side, py);
      ctx.scale(-1, 1);
      ctx.drawImage(image, left, top, crop, crop, 0, 0, side, side);
      ctx.restore();
    } else {
      ctx.drawImage(image, left, top, crop, crop, px, py, side, side);
    }
  }

  // Small feathered samples soften texture seams over contiguous terrain.
  // Reuse the brushes instead of allocating masks while panning or zooming.
  const brushes = {};
  function terrainBrush(terrain) {
    if (brushes[terrain]) return brushes[terrain];
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 112;
    const ctx = canvas.getContext('2d');
    drawAtlasCell(ctx, R.terrainAtlas, TERRAIN_SPRITES[terrain], 0, 0, 112);
    const fade = ctx.createRadialGradient(56, 56, 8, 56, 56, 56);
    fade.addColorStop(0, '#000');
    fade.addColorStop(1, 'transparent');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 112, 112);
    brushes[terrain] = canvas;
    return canvas;
  }

  function terrainEdges(ctx, visible, s, player) {
    const terrainAt = (x, y) => Civ.inB(x, y) && player.explored[Civ.idx(x, y)] && Civ.tileAt(x, y).terrain;
    const coast = new Path2D();
    for (const { x, y, px, py, tile } of visible) {
      const terrain = tile.terrain;
      const right = terrainAt(x + 1, y), down = terrainAt(x, y + 1);
      if (s >= 30 && R.terrainAtlas.naturalWidth) {
        const brush = terrainBrush(terrain);
        if (right === terrain) ctx.drawImage(brush, px + .57 * s, py, .86 * s, s);
        if (down === terrain) ctx.drawImage(brush, px, py + .57 * s, s, .86 * s);
      }
      // Coastlines only follow shared, explored edges. The curved shore
      // sits on the water side so the land footprint stays easy to read.
      function shore(dx, dy, sign) {
        const tx = px + dx * s, ty = py + dy * s;
        const bend = sign * s;
        coast.moveTo(tx, ty);
        coast.bezierCurveTo(tx + dx * bend * .18 + dy * s * .33, ty + dy * bend * .18 + dx * s * .33,
          tx - dx * bend * .06 + dy * s * .66, ty - dy * bend * .06 + dx * s * .66,
          tx + dy * s, ty + dx * s);
      }
      const water = terrain === 'ocean';
      if (right && water !== (right === 'ocean')) shore(1, 0, water ? -1 : 1);
      if (down && water !== (down === 'ocean')) shore(0, 1, water ? -1 : 1);
    }
    ctx.save();
    ctx.lineCap = 'round';
    for (const [width, color] of [[.22, '#7fe3df40'], [.09, '#c3f5e894'], [.041, '#eed9a6be']]) {
      ctx.lineWidth = Math.max(1, width * s);
      ctx.strokeStyle = color;
      ctx.stroke(coast);
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(10,20,30,.14)';
    ctx.lineWidth = 1;
    for (const { px, py } of visible) ctx.strokeRect(px + .5, py + .5, s - 1, s - 1);
  }

  function drawDetails(ctx, terrain, px, py, s, tx, ty) {
    const m = s * 0.18;
    if (s > 10) {
      const h = hash2(tx, ty);
      ctx.fillStyle = 'rgba(0,0,0,0.13)';
      const d = Math.max(1, Math.round(s * 0.07));
      ctx.fillRect(px + ((h & 7) + 1) * s / 16, py + (((h >> 4) & 7) + 1) * s / 16, d, d);
      ctx.fillRect(px + (((h >> 8) & 7) + 1) * s / 16, py + (((h >> 12) & 7) + 1) * s / 16, d, d);
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(px + (((h >> 16) & 7) + 1) * s / 16, py + (((h >> 20) & 7) + 1) * s / 16, d, d);
    }
    switch (terrain) {
      case 'ocean':
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(px + m, py + s * 0.35, s * 0.28, Math.max(1, s * 0.06));
        ctx.fillRect(px + s * 0.55, py + s * 0.62, s * 0.28, Math.max(1, s * 0.06));
        break;
      case 'grassland':
        ctx.fillStyle = 'rgba(0,40,0,0.35)';
        ctx.fillRect(px + m, py + s * 0.3, s * 0.09, s * 0.22);
        ctx.fillRect(px + s * 0.62, py + s * 0.55, s * 0.09, s * 0.22);
        break;
      case 'plains':
        ctx.fillStyle = 'rgba(120,100,20,0.4)';
        ctx.fillRect(px + s * 0.2, py + s * 0.4, s * 0.1, s * 0.16);
        ctx.fillRect(px + s * 0.6, py + s * 0.6, s * 0.1, s * 0.16);
        break;
      case 'forest':
        tri(ctx, px + s * 0.18, py + s * 0.25, s * 0.24, s * 0.35, '#1c4d1c');
        tri(ctx, px + s * 0.55, py + s * 0.45, s * 0.24, s * 0.35, '#256b25');
        break;
      case 'hills':
        ctx.fillStyle = 'rgba(60,45,20,0.55)';
        ctx.beginPath();
        ctx.arc(px + s * 0.4, py + s * 0.62, s * 0.28, Math.PI, 0);
        ctx.fill();
        break;
      case 'mountains':
        tri(ctx, px + s * 0.1, py + s * 0.15, s * 0.55, s * 0.7, '#b8b8c0');
        ctx.fillStyle = '#f0f0f5';
        ctx.beginPath();
        ctx.moveTo(px + s * 0.375, py + s * 0.15);
        ctx.lineTo(px + s * 0.52, py + s * 0.42);
        ctx.lineTo(px + s * 0.23, py + s * 0.42);
        ctx.closePath();
        ctx.fill();
        break;
      case 'desert':
        ctx.fillStyle = 'rgba(160,120,40,0.4)';
        ctx.fillRect(px + s * 0.2, py + s * 0.5, s * 0.14, s * 0.08);
        ctx.fillRect(px + s * 0.6, py + s * 0.35, s * 0.14, s * 0.08);
        break;
      case 'tundra':
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillRect(px + s * 0.2, py + s * 0.4, s * 0.2, s * 0.12);
        ctx.fillRect(px + s * 0.55, py + s * 0.6, s * 0.2, s * 0.12);
        break;
    }
  }

  const resources = ['wheat', 'horse', 'iron', 'gold', 'sheep', 'fish'];
  function drawResource(ctx, res, px, py, s) {
    if (!res || s < 15) return;
    const size = Math.round(Math.max(12, Math.min(36, s * .44)));
    const x = px + Math.round(s) - size - 1, y = py + 1;
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, 2 * Math.PI);
    ctx.fillStyle = '#101827ea';
    ctx.fill();
    ctx.strokeStyle = '#fff0b2aa';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (R.resources.naturalWidth) {
      ctx.drawImage(R.resources, resources.indexOf(res) * 64, 0, 64, 64, x, y, size, size);
    } else {
      ctx.font = 'bold ' + size * .7 + 'px system-ui';
      ctx.fillStyle = '#fff';
      ctx.fillText(res[0].toUpperCase(), x + size / 4, y + size * .75);
    }
  }

  // Stroke the entire network in layers so diagonals cross tile boundaries
  // cleanly, and the shoulders never cut through another road at a junction.
  function drawRoads(ctx, roads, cityMap, s, player) {
    if (!roads.length) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const { x, y, px, py } of roads) {
      const cx = px + s / 2, cy = py + s / 2;
      let linked = false;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if ((!dx && !dy) || !Civ.inB(nx, ny) || !player.explored[Civ.idx(nx, ny)]) continue;
          const road = Civ.tileAt(nx, ny).road;
          if (!road && !cityMap[nx + ',' + ny]) continue;
          linked = true;
          if (road && (dy < 0 || (!dy && dx < 0))) continue;
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + dx * s, cy + dy * s);
        }
      }
      if (!linked) {
        ctx.moveTo(cx - s * 0.18, cy);
        ctx.lineTo(cx + s * 0.18, cy);
      }
    }
    ctx.strokeStyle = '#332a20';
    ctx.lineWidth = s * 0.28;
    ctx.stroke();
    ctx.strokeStyle = '#856544';
    ctx.lineWidth = s * 0.2;
    ctx.stroke();
    ctx.strokeStyle = '#ffdf99';
    ctx.lineWidth = Math.max(1, s * 0.04);
    ctx.setLineDash([s * 0.12, s * 0.13]);
    ctx.stroke();
    ctx.restore();
  }

  function cityEra(city) {
    return Object.keys(city.civ.techs).reduce((n, id) => Math.max(n, Civ.TECH_BY_ID[id].era), 0);
  }

  // The selection panel shares the exact same illustrations as the map.
  R.portrait = function (item) {
    const unit = !!item.type;
    const i = unit ? UNIT_SPRITES[item.type] : cityEra(item);
    const columns = unit ? 4 : 2;
    return 'background-position:' + (i % columns * 100 / (columns - 1)) + '% ' +
      (Math.floor(i / columns) * 100) + '%';
  };

  function drawCity(ctx, city, px, py, s, playerCiv) {
    const c = city.civ.color;
    const atWar = !!(playerCiv && playerCiv.atWar[city.civ.id]);
    const era = cityEra(city);
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(px + s / 2, py + s * .75, s * .49, s * .24, 0, 0, 2 * Math.PI);
    ctx.fill();
    if (R.cityAtlas.naturalWidth) {
      const cell = R.cityAtlas.width / 2;
      ctx.drawImage(R.cityAtlas, era % 2 * cell, Math.floor(era / 2) * cell, cell, cell,
        px, py - s * .08, s, s);
    } else {
      ctx.fillStyle = '#ffe3a8';
      ctx.fillRect(px + s * .2, py + s * .35, s * .6, s * .4);
      tri(ctx, px + s * .08, py + s * .05, s * .84, s * .34, c);
    }
    if (city.wonder) {
      ctx.font = 'bold ' + Math.max(9, s * 0.44) + 'px serif';
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.lineWidth = 2;
      ctx.strokeText('★', px + s * 0.02, py + s * 0.16);
      ctx.fillStyle = '#ffd700';
      ctx.fillText('★', px + s * 0.02, py + s * 0.16);
    }
    if (atWar) {
      ctx.strokeStyle = '#ff2222';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 1, py + 1, s - 2, s - 2);
    }
  }

  function drawWorkArea(ctx, px, py, s) {
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px - s + 0.5, py - s + 0.5, s * 3 - 1, s * 3 - 1);
  }

  function drawUnit(ctx, u, px, py, s, selected, small) {
    const U = Civ.UNIT_TYPES[u.type];
    const w = s * (small ? 0.49 : 0.94);
    const x = px + (small ? 0 : s * .03), y = py + (small ? s * .48 : s * .03);
    ctx.beginPath();
    ctx.arc(x + w / 2, y + w / 2, w * .45, 0, 2 * Math.PI);
    ctx.fillStyle = '#121923da';
    ctx.fill();
    ctx.strokeStyle = u.civ.color;
    ctx.lineWidth = Math.max(2, w * .07);
    ctx.stroke();
    const sprite = UNIT_SPRITES[u.type];
    if (R.unitAtlas.naturalWidth && sprite !== undefined) {
      drawAtlasCell(ctx, R.unitAtlas, sprite, x, y, w);
    } else {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold ' + w * .32 + 'px system-ui';
      ctx.fillText(U.abbr, x + w * .15, y + w * .6);
    }
    if (selected) {
      ctx.strokeStyle = '#fff1b4';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    if (u.hp < 100) {
      ctx.fillStyle = '#400';
      ctx.fillRect(px + 1, py + s - 3, s - 2, 2);
      ctx.fillStyle = '#e33';
      ctx.fillRect(px + 1, py + s - 3, (s - 2) * u.hp / 100, 2);
    }
  }

  // The overview reads only explored tiles. Panning it never issues a
  // movement order, even when the selected unit can reach the target.
  function drawWorld(s) {
    if (R.worldView.hidden) return;
    const S = Civ.state, p = S.civs[0];
    const ctx = R.world.getContext('2d');
    const scale = R.world.width / S.W;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = '#101923';
    ctx.fillRect(0, 0, S.W, S.H);
    const known = Object.keys(p.explored);
    for (const key of known) {
      const t = S.tiles[key];
      ctx.fillStyle = Civ.TERRAIN_COLORS[t.terrain];
      ctx.fillRect(t.x, t.y, 1.05, 1.05);
    }
    for (const civ of S.civs) {
      ctx.fillStyle = civ.color;
      for (const u of civ.units) {
        if (p.explored[Civ.idx(u.x, u.y)]) ctx.fillRect(u.x, u.y, 1, 1);
      }
      ctx.strokeStyle = '#fff7cd';
      ctx.lineWidth = 2 / scale;
      for (const c of civ.cities) {
        if (!p.explored[Civ.idx(c.x, c.y)]) continue;
        ctx.beginPath();
        ctx.arc(c.x + .5, c.y + .5, .85, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3 / scale;
    ctx.strokeRect(R.cam.x / s, R.cam.y / s, R.width / s, R.height / s);
    R.chartLabel.textContent = Math.floor(100 * known.length / S.tiles.length) + '% explored';
  }

  R.showWorld = function (show) {
    R.worldView.hidden = !show;
    R.worldButton.setAttribute('aria-expanded', show);
    if (show) drawWorld(tp());
  };

  R.draw = function () {
    const S = Civ.state;
    if (!S || !R.ctx) return;
    const ctx = R.ctx, W = R.width, H = R.height;
    const s = tp();
    // Keep a map edge within reach even after a long swipe.
    R.cam.x = Math.max(-W / 2, Math.min(S.W * s - W / 2, R.cam.x));
    R.cam.y = Math.max(-H / 2, Math.min(S.H * s - H / 2, R.cam.y));
    drawWorld(s);
    const fog = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * .72);
    fog.addColorStop(0, '#283e4a');
    fog.addColorStop(1, '#0c131b');
    ctx.fillStyle = fog;
    ctx.fillRect(0, 0, W, H);
    // A faint chart grid gives unexplored space some texture without
    // disclosing the terrain hidden by fog of war.
    ctx.strokeStyle = 'rgba(183, 156, 104, 0.045)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < W; gx += 48) {
      ctx.beginPath(); ctx.moveTo(gx + 0.5, 0); ctx.lineTo(gx + 0.5, H); ctx.stroke();
    }
    for (let gy = 0; gy < H; gy += 48) {
      ctx.beginPath(); ctx.moveTo(0, gy + 0.5); ctx.lineTo(W, gy + 0.5); ctx.stroke();
    }

    const player = S.civs[0];

    // precompute per-tile maps for this frame
    const cityMap = {}, unitMap = {};
    for (const civ of S.civs) {
      if (civ.eliminated) continue;
      for (const c of civ.cities) cityMap[c.x + ',' + c.y] = c;
      for (const u of civ.units) {
        const k = u.x + ',' + u.y;
        (unitMap[k] = unitMap[k] || []).push(u);
      }
    }

    const x0 = Math.max(0, Math.floor(R.cam.x / s) - 1);
    const y0 = Math.max(0, Math.floor(R.cam.y / s) - 1);
    const x1 = Math.min(S.W - 1, Math.ceil((R.cam.x + W) / s) + 1);
    const y1 = Math.min(S.H - 1, Math.ceil((R.cam.y + H) / s) + 1);

    const visible = [], roads = [];
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const tile = S.tiles[y * S.W + x];
        const px = Math.round(x * s - R.cam.x), py = Math.round(y * s - R.cam.y);
        if (!player.explored[y * S.W + x]) {
          continue;
        }
        const textured = !!(R.terrainAtlas && R.terrainAtlas.complete && R.terrainAtlas.naturalWidth);
        if (textured) drawTerrain(ctx, tile.terrain, px, py, s, x, y);
        else {
          ctx.fillStyle = Civ.TERRAIN_COLORS[tile.terrain];
          ctx.fillRect(px, py, s, s);
          drawDetails(ctx, tile.terrain, px, py, s, x, y);
        }
        const cell = { x, y, px, py, tile, key: x + ',' + y };
        visible.push(cell);
        if (tile.road) roads.push(cell);
      }
    }

    terrainEdges(ctx, visible, s, player);
    drawRoads(ctx, roads, cityMap, s, player);
    const sel = S.selected;
    for (const { key, px, py } of visible) {
      if (S.reachable && S.reachable.has(key)) {
        const hostile = (cityMap[key] && cityMap[key].civ !== player) ||
          unitMap[key]?.some(u => u.civ !== player);
        ctx.fillStyle = hostile ? 'rgba(255,77,79,.46)' : 'rgba(36,160,234,.25)';
        ctx.fillRect(px, py, s, s);
        ctx.strokeStyle = hostile ? '#ff7779' : '#b0e9ff';
        if (!unitMap[key] && !cityMap[key]) {
          ctx.beginPath();
          ctx.arc(px + s / 2, py + s / 2, s * .075, 0, Math.PI * 2);
          ctx.fillStyle = '#e4f8ff';
          ctx.fill();
        }
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 1, py + 1, s - 2, s - 2);
      }
    }
    for (const { key, tile, px, py } of visible) {
      const city = cityMap[key], units = unitMap[key];
      if (city) {
        if (city.civ === player) drawWorkArea(ctx, px, py, s);
        drawCity(ctx, city, px, py, s, player);
      }
      const selected = sel?.kind === 'unit' && units?.find(u => u.id === sel.id);
      if (units) {
        // Keep large stacks inside their tile, with the selected unit on top.
        const top = selected || units[units.length - 1];
        drawUnit(ctx, top, px, py, s, !!selected, !!city);
        if (units.length > 1) {
          ctx.fillStyle = '#101418';
          ctx.fillRect(px, py, s * 0.38, s * 0.34);
          ctx.fillStyle = '#fff';
          ctx.font = 'bold ' + s * 0.28 + 'px monospace';
          ctx.fillText(units.length, px + 1, py + s * 0.28, s * 0.36);
        }
      }
      drawResource(ctx, tile.resource, px, py, s);
      if (R.site && key === R.site.x + ',' + R.site.y) {
        ctx.beginPath();
        ctx.arc(px + s / 2, py + s / 2, s * .35, 0, 2 * Math.PI);
        ctx.lineWidth = Math.max(3, s * .1);
        ctx.strokeStyle = '#302514';
        ctx.stroke();
        ctx.lineWidth = Math.max(1.5, s * .055);
        ctx.strokeStyle = '#ffd673';
        ctx.stroke();
      }
      if (selected || (city && sel?.kind === 'city' && sel.id === city.id)) {
        ctx.strokeStyle = '#ffc247';
        ctx.lineWidth = 3;
        ctx.strokeRect(px + 1, py + 1, s - 2, s - 2);
      }
    }
    // Keep labels legible over terrain and clear of garrison markers.
    if (s >= 26) {
      ctx.font = 'bold ' + Math.max(10, Math.min(16, s * 0.28)) + 'px system-ui';
      ctx.textAlign = 'center';
      for (const { key, px, py } of visible) {
        const city = cityMap[key];
        if (!city) continue;
        const cx = px + s / 2, baseline = py + s + 13;
        const w = Math.min(s * 2.35, ctx.measureText(city.name).width + 14);
        ctx.beginPath();
        ctx.roundRect(cx - w / 2, py + s - 3, w, 21, 6);
        ctx.fillStyle = '#10161fee';
        ctx.fill();
        ctx.strokeStyle = city.civ.color;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = city.civ === player ? '#ffe3a8' : '#fff';
        ctx.fillText(city.name, cx, baseline, w - 8);
      }
      ctx.textAlign = 'start';
    }
  };

  /* ------------------------------- input ----------------------------- */

  R.init = function (canvas) {
    R.canvas = canvas;
    R.ctx = canvas.getContext('2d');
    R.worldView = document.getElementById('world-view');
    R.world = document.getElementById('world');
    R.worldButton = document.getElementById('btn-world');
    R.chartLabel = document.getElementById('chart-label');
    R.worldButton.onclick = () => R.showWorld(R.worldView.hidden);
    R.world.onclick = e => {
      const rect = R.world.getBoundingClientRect();
      R.centerOn(Math.floor((e.clientX - rect.left) * Civ.state.W / rect.width),
        Math.floor((e.clientY - rect.top) * Civ.state.H / rect.height));
      R.draw();
    };
    R.world.onkeydown = e => {
      const delta = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
      if (!delta) return;
      e.preventDefault();
      R.cam.x += delta[0] * tp();
      R.cam.y += delta[1] * tp();
      R.draw();
    };
    R.resources = new Image();
    R.resources.onload = R.draw;
    R.resources.src = 'assets/resources.svg';
    R.cityAtlas = new Image();
    R.cityAtlas.onload = R.draw;
    R.cityAtlas.src = 'assets/cities.webp';
    R.terrainAtlas = new Image();
    R.terrainAtlas.onload = function () { R.draw(); };
    R.terrainAtlas.src = 'assets/terrain-atlas.webp';
    R.unitAtlas = new Image();
    R.unitAtlas.onload = function () { R.draw(); };
    R.unitAtlas.src = 'assets/unit-atlas.webp';
    const pointers = new Map();
    let origin, gesture, hold, inspecting;
    function point(e) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    function transform(from, to, scale) {
      const zoom = Math.max(0.4, Math.min(3, R.cam.zoom * scale));
      const ratio = zoom / R.cam.zoom;
      R.cam.x = (R.cam.x + from.x) * ratio - to.x;
      R.cam.y = (R.cam.y + from.y) * ratio - to.y;
      R.cam.zoom = zoom;
      R.draw();
    }

    for (const [id, factor] of [['in', 1.2], ['out', 1 / 1.2]]) {
      document.getElementById(id).onclick = () => {
        const center = { x: R.width / 2, y: R.height / 2 };
        transform(center, center, factor);
      };
    }

    function span() {
      const [a, b] = pointers.values();
      if (!b) return { ...a, distance: 1 };
      return {
        x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
        distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      };
    }

    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('pointerdown', e => {
      if (!Civ.state || e.button !== 0) return;
      R.onHoverLeave();
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, point(e));
      clearTimeout(hold);
      inspecting = false;
      gesture = pointers.size > 1;
      if (gesture) return;
      origin = point(e);
      if (e.pointerType !== 'mouse') {
        hold = setTimeout(() => {
          inspecting = gesture = true;
          const t = R.screenToTile(origin.x, origin.y);
          R.onHover(t.x, t.y, e.clientX, e.clientY);
        }, 500);
      }
    });

    canvas.addEventListener('pointermove', e => {
      const pos = point(e);
      if (!pointers.has(e.pointerId)) {
        if (!pointers.size && e.pointerType === 'mouse' && Civ.state) {
          const t = R.screenToTile(pos.x, pos.y);
          R.onHover(t.x, t.y, e.clientX, e.clientY);
        }
        return;
      }
      if ((!gesture || inspecting) && Math.hypot(pos.x - origin.x, pos.y - origin.y) < 7) return;
      inspecting = false;
      gesture = true;
      clearTimeout(hold);
      R.onHoverLeave();
      const before = span();
      pointers.set(e.pointerId, pos);
      const after = span();
      transform(before, after, after.distance / before.distance);
    });

    function finish(e) {
      if (!pointers.delete(e.pointerId)) return;
      clearTimeout(hold);
      if (gesture || e.type !== 'pointerup' || !Civ.state) return;
      const pos = point(e);
      if (Math.hypot(pos.x - origin.x, pos.y - origin.y) >= 7) return;
      const t = R.screenToTile(pos.x, pos.y);
      if (Civ.inB(t.x, t.y)) R.onClick(t.x, t.y);
    }
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(name, finish);
    }
    canvas.addEventListener('pointerleave', e => {
      if (e.pointerType === 'mouse') R.onHoverLeave();
    });
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      R.onHoverLeave();
      const pos = point(e);
      transform(pos, pos, e.deltaY < 0 ? 1.15 : 1 / 1.15);
    }, { passive: false });
  };

  Civ.render = R;

})(window.Civ);
