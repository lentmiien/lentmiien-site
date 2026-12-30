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

  // deterministic per-tile speckle for a retro, non-flat look
  function hash2(x, y) {
    let h = (x * 73856093) ^ (y * 19349663);
    h = (h ^ (h >> 13)) * 1274126177;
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

  function drawDetails(ctx, terrain, px, py, s, tx, ty, textured) {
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
    if (!textured) switch (terrain) {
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

  function drawResource(ctx, res, px, py, s) {
    if (res && s > 14) {
      const labels = { wheat: 'W', horse: 'H', iron: 'I', gold: 'G', sheep: 'S', fish: '~' };
      const colors = { wheat: '#ffd54a', horse: '#d2691e', iron: '#c0c0c8', gold: '#ffd700', sheep: '#f5f5f5', fish: '#bfe6ff' };
      ctx.font = 'bold ' + Math.max(8, s * 0.34) + 'px monospace';
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillText(labels[res] || '?', px + s - s * 0.34, py + s * 0.36);
      ctx.fillStyle = colors[res] || '#fff';
      ctx.fillText(labels[res] || '?', px + s - s * 0.36, py + s * 0.34);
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

  function drawCity(ctx, city, px, py, s, playerCiv) {
    const c = city.civ.color;
    const atWar = !!(playerCiv && playerCiv.atWar[city.civ.id]);
    // stone walls
    ctx.fillStyle = '#8f8676';
    ctx.fillRect(px + s * 0.07, py + s * 0.24, s * 0.86, s * 0.69);
    // crenellations
    ctx.fillStyle = '#a99f8d';
    const bw = (s * 0.86) / 6;
    for (let i = 0; i < 6; i += 2) {
      ctx.fillRect(px + s * 0.07 + i * bw, py + s * 0.17, bw, s * 0.08);
    }
    // roof in civ color
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(px + s * 0.14, py + s * 0.48);
    ctx.lineTo(px + s * 0.5, py + s * 0.12);
    ctx.lineTo(px + s * 0.86, py + s * 0.48);
    ctx.closePath();
    ctx.fill();
    // roof shading
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.moveTo(px + s * 0.5, py + s * 0.12);
    ctx.lineTo(px + s * 0.86, py + s * 0.48);
    ctx.lineTo(px + s * 0.5, py + s * 0.48);
    ctx.closePath();
    ctx.fill();
    // door
    ctx.fillStyle = '#2c2620';
    ctx.fillRect(px + s * 0.42, py + s * 0.58, s * 0.16, s * 0.35);
    // flag above the wall
    ctx.strokeStyle = '#e8e2d0';
    ctx.lineWidth = Math.max(1, s * 0.035);
    ctx.beginPath();
    ctx.moveTo(px + s * 0.88, py + s * 0.24);
    ctx.lineTo(px + s * 0.88, py - s * 0.12);
    ctx.stroke();
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(px + s * 0.88, py - s * 0.12);
    ctx.lineTo(px + s * 1.10, py - s * 0.04);
    ctx.lineTo(px + s * 0.88, py + s * 0.04);
    ctx.closePath();
    ctx.fill();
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
    // units standing inside a city render as a small corner marker so the
    // city stays the dominant visual (Civ-1 style)
    if (small) {
      const w = s * 0.36;
      // bottom-left corner keeps the roof + flag clear
      const x = px + s * 0.06, y = py + s * 0.58;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x + 1, y + 1, w, w);
      ctx.fillStyle = u.civ.color;
      ctx.fillRect(x, y, w, w);
      ctx.strokeStyle = selected ? '#ffffff' : 'rgba(0,0,0,0.8)';
      ctx.lineWidth = selected ? 2 : 1;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, w - 1);
      if (s > 14) {
        ctx.font = 'bold ' + Math.max(7, s * 0.22) + 'px monospace';
        ctx.fillStyle = '#111';
        const t = U.abbr.slice(0, 3);
        ctx.fillText(t, x + w / 2 - ctx.measureText(t).width / 2, y + w * 0.62);
      }
      return;
    }
    const x = px + s * 0.08, y = py + s * 0.08, w = s * 0.84;
    ctx.fillStyle = u.hp < 100 ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.55)';
    ctx.fillRect(x + 1, y + 1, w, w);
    ctx.fillStyle = u.civ.color;
    ctx.fillRect(x, y, w, w);
    const sprite = UNIT_SPRITES[u.type];
    if (R.unitAtlas && R.unitAtlas.complete && R.unitAtlas.naturalWidth && sprite !== undefined) {
      drawAtlasCell(ctx, R.unitAtlas, sprite, x + w * 0.08, y + w * 0.08, w * 0.84);
    }
    ctx.strokeStyle = selected ? '#ffffff' : 'rgba(0,0,0,0.8)';
    ctx.lineWidth = selected ? 2 : 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, w - 1);
    if (s > 14 && !(R.unitAtlas && R.unitAtlas.complete && R.unitAtlas.naturalWidth && sprite !== undefined)) {
      ctx.font = 'bold ' + Math.max(7, s * 0.32) + 'px monospace';
      ctx.fillStyle = '#111';
      const t = U.abbr;
      ctx.fillText(t, x + w / 2 - ctx.measureText(t).width / 2, y + w * 0.62);
    }
    if (u.hp < 100) {
      ctx.fillStyle = '#400';
      ctx.fillRect(px + 1, py + s - 3, s - 2, 2);
      ctx.fillStyle = '#e33';
      ctx.fillRect(px + 1, py + s - 3, (s - 2) * u.hp / 100, 2);
    }
  }

  R.draw = function () {
    const S = Civ.state;
    if (!S || !R.ctx) return;
    const ctx = R.ctx, W = R.width, H = R.height;
    const s = tp();
    // Keep a map edge within reach even after a long swipe.
    R.cam.x = Math.max(-W / 2, Math.min(S.W * s - W / 2, R.cam.x));
    R.cam.y = Math.max(-H / 2, Math.min(S.H * s - H / 2, R.cam.y));
    ctx.fillStyle = '#0a1620';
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
        if (textured) drawAtlasCell(ctx, R.terrainAtlas, TERRAIN_SPRITES[tile.terrain], px, py, s);
        else {
          ctx.fillStyle = Civ.TERRAIN_COLORS[tile.terrain];
          ctx.fillRect(px, py, s, s);
        }
        drawDetails(ctx, tile.terrain, px, py, s, x, y, textured);
        const cell = { x, y, px, py, tile, key: x + ',' + y };
        visible.push(cell);
        if (tile.road) roads.push(cell);
        ctx.strokeStyle = 'rgba(0,0,0,0.09)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);

      }
    }

    drawRoads(ctx, roads, cityMap, s, player);
    const sel = S.selected;
    for (const { key, tile, px, py } of visible) {
      drawResource(ctx, tile.resource, px, py, s);
      if (S.reachable && S.reachable.has(key)) {
        const hostile = (cityMap[key] && cityMap[key].civ !== player) ||
          unitMap[key]?.some(u => u.civ !== player);
        ctx.fillStyle = hostile ? 'rgba(255,77,79,.46)' : 'rgba(80,150,255,.38)';
        ctx.fillRect(px, py, s, s);
        ctx.strokeStyle = hostile ? '#ff7779' : '#88c9ff';
        ctx.strokeRect(px + 1, py + 1, s - 2, s - 2);
      }
    }
    for (const { key, px, py } of visible) {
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
        const cx = px + s / 2, baseline = py + s + 11;
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#101418';
        ctx.strokeText(city.name, cx, baseline);
        ctx.fillStyle = city.civ === player ? '#ffe3a8' : '#fff';
        ctx.fillText(city.name, cx, baseline);
      }
      ctx.textAlign = 'start';
    }
  };

  /* ------------------------------- input ----------------------------- */

  R.init = function (canvas) {
    R.canvas = canvas;
    R.ctx = canvas.getContext('2d');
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
