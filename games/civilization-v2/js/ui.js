/* =====================================================================
 * ui.js — DOM panels, buttons, overlays, selection handling, tooltips
 * ===================================================================== */
window.Civ = window.Civ || {};
(function (Civ) {

  const $ = function (id) { return document.getElementById(id); };
  let winnerShown = false;
  const council = Civ.council;
  function options(value, inherit = false) {
    const choices = Object.entries(council.styles);
    if (inherit) choices.unshift(['', ['Empire · ' + council.styles[player().plan.production][0]]]);
    return choices.map(([id, [label]]) => '<option value="' + id + '"' +
      (value === id ? ' selected' : '') + '>' + esc(label) + '</option>').join('');
  }

  function previewPlan() {
    const p = player(), mode = $('study').value;
    const route = council.preview(p, mode);
    $('study-note').textContent = council.notes[mode][0];
    $('production-note').textContent = council.notes[$('production').value][1];
    $('forecast').textContent = route.length ? (p.plan.goal ? 'Goal · ' : 'Research path · ') +
      route.map(id => Civ.TECH_BY_ID[id].name).join(' → ') :
      (Civ.availableTechs(p).length ? 'Choose discoveries in the tree.' : 'Research complete');
  }

  function openPlan() {
    $('study').value = player().plan.research;
    $('production').value = player().plan.production;
    previewPlan();
    $('plan').showModal();
  }

  function projectName(c, queue = c.queue) {
    if (!queue) return council.focus(c) === 'manual' ? 'Idle' : 'Waiting';
    const [type, id] = queue.split(':');
    return (type === 'unit' ? Civ.UNIT_TYPES : Civ.BUILDINGS)[id].name;
  }

  function lastTurn() {
    return Civ.state.log.filter(e => e.highlight && e.turn === Civ.state.turn - 1).reverse();
  }

  function briefing() {
    const p = player(), plan = p.plan;
    const route = council.preview(p);
    const goal = plan.goal ? Civ.TECH_BY_ID[plan.goal].name : null;
    const ready = p.units.filter(filters.ready).length;
    const idle = p.cities.filter(c => filters.idle(c) && council.focus(c) === 'manual').length;
    const exploring = p.units.filter(u => u.order === 'explore').length;
    const holding = p.units.filter(u => u.order === 'hold').length;
    const updates = lastTurn();
    const research = council.styles[plan.research][0], production = council.styles[plan.production][0];
    return '<div class="council-art"></div><h4>' + esc(p.cities[0]?.name || p.name) + '</h4>' +
      '<p class="dim">Capital · ' + esc(p.name) + '</p>' +
      (updates.length ? '<h3>Last turn</h3>' + updates.slice(0, 3).map(e => '<p>' + esc(e.msg) + '</p>').join('') +
        (updates.length > 3 ? '<p class="dim">See the event log for all updates.</p>' : '') : '') +
      '<h3>Approach</h3>' +
      '<p>Research · <b>' + research + '</b></p><p>Production · <b>' + production + '</b></p>' +
      (goal ? '<p>Goal · ' + esc(goal) + '</p>' : '') +
      (route.length ? '<p class="path">' + route.slice(0, 3).map(id => esc(Civ.TECH_BY_ID[id].name)).join(' → ') + '</p>' : '') +
      '<button data-act="plan">Change approach</button><h3>Orders</h3>' +
      (ready ? '<button data-act="ready">Units awaiting orders · ' + ready + '</button>' : '') +
      (idle ? '<button data-act="idle">Idle cities · ' + idle + '</button>' : '') +
      (exploring ? '<p>Exploring · ' + exploring + '</p>' : '') +
      (holding ? '<p>Holding position · ' + holding + '</p>' : '') +
      (!ready && !idle ? '<p class="dim">All orders given.</p>' : '') +
      '<p class="dim">Select a city or unit on the map to give orders directly.</p>';
  }

  function player() { return Civ.state.civs[0]; }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  /* ----------------------------- selection -------------------------- */

  const compact = matchMedia('(max-width: 1024px), (max-height: 550px)');
  const filters = {
    city: () => true, idle: c => !c.queue,
    unit: () => true, ready: u => !u.order && !u.moved && u.mp > 0,
  };

  function showPanel(id) {
    onTileLeave();
    $('main').dataset.panel = compact.matches ? id : '';
    $('btn-selection').setAttribute('aria-expanded', id === 'leftpanel');
    $('btn-empire').setAttribute('aria-expanded', id === 'rightpanel');
    if (id) $(id).scrollTop = 0;
  }

  function layout() {
    showPanel('');
    const mobile = compact.matches;
    $(mobile ? 'mobile-menu' : 'topbar').append($('topbuttons'));
    (mobile ? $('mobile-history') : document.body).append($('logbar'));
  }

  function cycleList(mode) {
    return mode === 'city' || mode === 'idle' ? player().cities : player().units;
  }

  function cycle(mode, direction = 1) {
    const list = cycleList(mode);
    const sel = Civ.state.selected;
    let i = list.findIndex(item => item.id === sel?.id);
    if (i < 0 && direction < 0) i = 0;
    for (let n = 0; n < list.length; n++) {
      i = (i + direction + list.length) % list.length;
      const item = list[i];
      if (!filters[mode](item)) continue;
      Civ.render.centerOn(item.x, item.y);
      if (mode === 'city' || mode === 'idle') selectCity(item, mode === 'idle');
      else selectUnit(item);
      break;
    }
  }

  function updateCommands() {
    for (const b of $('commands').querySelectorAll('[data-cycle]')) {
      const mode = b.dataset.cycle;
      const count = cycleList(mode).filter(filters[mode]).length;
      b.disabled = !count;
      b.querySelector('span').textContent = count;
    }
    const sel = Civ.state.selected;
    const btn = $('btn-selection');
    if (sel?.kind === 'unit') {
      const u = Civ.unitById(sel.id);
      btn.textContent = Civ.UNIT_TYPES[u.type].name + ' ' + (player().units.indexOf(u) + 1) + ' · ' +
        (u.order === 'explore' ? 'Exploring' : u.order === 'hold' ? 'Holding' : filters.ready(u) ? u.mp + ' MP' : 'Moved') + ' · Actions ›';
    } else if (sel?.kind === 'city') {
      const city = Civ.cityById(sel.id);
      const label = city.civ === player() ? projectName(city) : city.civ.name;
      btn.textContent = city.name + ' · ' + label + ' ›';
    } else {
      const updates = lastTurn();
      btn.textContent = updates.length ? updates[0].msg + (updates.length > 1 ? ' +' + (updates.length - 1) : '') + ' ›' :
        'Council · ' + council.styles[player().plan.research][0] + ' ›';
    }
  }

  function resourceBonus(r) {
    return [r.food && '+' + r.food + ' food', r.prod && '+' + r.prod + ' shields',
      r.gold && '+' + r.gold + ' gold'].filter(Boolean).join(', ');
  }

  function resourceList(site) {
    const counts = new Map();
    for (const r of site.resources) counts.set(r, (counts.get(r) || 0) + 1);
    if (!counts.size) return '<p class="dim">No bonus resources in range.</p>';
    return '<div class="resources">' + Array.from(counts, ([r, n]) =>
      '<div><b>' + (n > 1 ? n + ' × ' : '') + esc(r.name) + '</b> ' +
      resourceBonus(r) + (n > 1 ? ' each' : '') + '</div>').join('') + '</div>';
  }

  function previewCity(u) {
    const issue = Civ.foundingIssue(u);
    const dialog = $('found-dialog');
    $('found-title').textContent = issue ? 'Choose another site' : 'Found city here?';
    $('confirm-found').hidden = !!issue;
    if (issue) {
      $('site-info').textContent = issue;
    } else {
      const site = Civ.citySite(u.x, u.y);
      const y = Civ.cityYields({ x: u.x, y: u.y, civ: u.civ, buildings: {}, pop: 1 });
      $('site-info').innerHTML = '<p>Resource bonuses per turn in the 3×3 area</p>' + resourceList(site) +
        '<h3>Starting output per turn</h3><p>' + y.f + ' food · ' + y.p + ' shields · ' +
        y.s + ' science · ' + y.g + ' gold</p><p class="dim">Includes terrain, resources and empire bonuses. Founding consumes this settler.</p>';
    }
    $('confirm-found').onclick = () => {
      dialog.close();
      if (Civ.unitById(u.id) !== u || u.civ !== player() || !Civ.foundCity(u)) return;
      selectCity(Civ.cityAt(u.x, u.y));
    };
    dialog.showModal();
  }

  function selectUnit(u) {
    showPanel('');
    $('leftpanel').scrollTop = 0;
    const S = Civ.state;
    S.selected = { kind: 'unit', id: u.id };
    S.reachable = (u.mp > 0 && !u.moved) ? Civ.reachable(u) : new Set();
    Civ.ui.refresh();
  }

  function selectCity(c, details = true) {
    showPanel(details ? 'leftpanel' : '');
    $('leftpanel').scrollTop = 0;
    const S = Civ.state;
    S.selected = { kind: 'city', id: c.id };
    S.reachable = null;
    Civ.ui.refresh();
  }

  function click(x, y) {
    const S = Civ.state;
    if (!S || S.winner) return;
    if ($('main').dataset.panel) { showPanel(''); return; }
    const p = player();
    const city = Civ.cityAt(x, y);
    const unitsHere = Civ.unitsOn(x, y);
    const myUnits = unitsHere.filter(u => u.civ === p);

    const sel = S.selected;
    if (sel && sel.kind === 'unit') {
      const u = Civ.unitById(sel.id);
      if (u && u.civ === p && u.mp > 0 && !u.moved && S.reachable && S.reachable.has(x + ',' + y)) {
        const ok = Civ.moveUnit(u, x, y);
        if (ok) u.order = null;
        if (!Civ.unitById(u.id)) S.selected = null;
        // keep the reachable set if the move was illegal, so the unit stays
        // usable (e.g. it was over water / a wall) instead of getting stuck.
        S.reachable = ok ? new Set() : S.reachable;
        Civ.ui.refresh();
        return;
      }
    }
    if (sel?.kind === 'unit' && myUnits.some(v => v.id === sel.id) && compact.matches) {
      showPanel('leftpanel');
      return;
    }
    // Selection priority: topmost friendly unit first (stacking), then the
    // city on the tile, then clear. A selected unit on a city tile can be
    // pulled back to the city panel via the "Units here" / "City" buttons.
    if (myUnits.length) {
      // Boat-first (refinement #4): if a friendly unit in this stack is
      // aboard a ship, select the SHIP. The carrier is in the same stack by
      // construction (a passenger always shares its carrier's tile), so the
      // player can sail the boat away without first switching units.
      const carrier = myUnits.find(v => Civ.UNIT_TYPES[v.type].transport && Civ.passengerOf(v));
      selectUnit(carrier || myUnits[myUnits.length - 1]);
      return;
    }
    // A miss on impassable terrain should not clear the movement overlay.
    if (sel?.kind === 'unit' && S.reachable?.size && !city && !myUnits.length && p.explored[Civ.idx(x, y)] &&
        !Number.isFinite(Civ.moveCost(Civ.unitById(sel.id), Civ.tileAt(x, y)))) return;
    if (city && p.explored[Civ.idx(x, y)]) { selectCity(city); return; }
    S.selected = null;
    S.reachable = null;
    Civ.ui.refresh();
  }

  /* --------------------------- build tooltips ------------------------ */

  function buildTooltip(kind, id) {
    if (kind === 'unit') {
      const U = Civ.UNIT_TYPES[id];
      const domain = U.fly ? 'Air (flies anywhere)' : (U.naval ? 'Naval (water only)' : 'Land');
      let s = U.name + ' (' + U.cost + ') — Atk ' + U.atk + ' / Def ' + U.def + ' / Move ' + U.mp + ' · ' + domain;
      if (id === 'settler') s += ' · Founds new cities and crosses any land terrain';
      if (U.canRoad) s += ' · Builds Roads (cheaper land movement)';
      s += ' — ' + (U.desc || '');
      return s;
    }
    const B = Civ.BUILDINGS[id];
    const y = [];
    if (B.food) y.push('+' + B.food + ' food');
    if (B.prod) y.push('+' + B.prod + ' shields');
    if (B.sci) y.push('+' + B.sci + ' science');
    if (B.gold) y.push('+' + B.gold + ' gold');
    if (B.def) y.push('+' + B.def + ' defense');
    if (B.heal) y.push('+' + B.heal + ' HP heal/turn');
    let s = B.name + ' (' + B.cost + ') — ' + (y.length ? y.join(', ') : 'no direct yield');
    if (B.wonder) s += ' · UNIQUE WONDER (built once per game — first city to finish claims it, then it boosts ALL your cities)';
    s += ' — ' + (B.desc || '');
    return s;
  }

  /* ------------------------------ panels ----------------------------- */

  function updateTop() {
    const S = Civ.state;
    $('turninfo').innerHTML = 'Turn ' + (S.turn + 1) + ' <span>' + esc(Civ.yearLabel()) + '</span>';
    updateCommands();
    const tech = player().currentTech;
    $('btn-research').textContent = tech ? Civ.TECH_BY_ID[tech].name :
      (Civ.availableTechs(player()).length ? 'Research' : 'Complete');
    $('btn-research').setAttribute('aria-label', tech ? 'Technology tree · ' + Civ.TECH_BY_ID[tech].name : 'Technology tree');
    $('btn-research').style.setProperty('--progress', tech ?
      Math.min(100, 100 * player().sciProgress / Civ.TECH_BY_ID[tech].cost) + '%' : '0%');
    $('btn-research').classList.toggle('needed', !tech && !!Civ.availableTechs(player()).length);
    $('btn-endturn').disabled = !!S.winner;
  }

  function updateLeft() {
    const S = Civ.state, box = $('selbox');
    const sel = S.selected;
    Civ.render.site = null;
    $('selection-heading').textContent = sel ? 'Selection' : 'Council';
    if (!sel) {
      box.innerHTML = briefing();
      return;
    }
    if (sel.kind === 'unit') {
      const u = Civ.unitById(sel.id);
      if (!u) { box.innerHTML = ''; return; }
      const T = Civ.UNIT_TYPES[u.type];
      let html = '<div class="identity"><span class="portrait unit" style="' + Civ.render.portrait(u) + '"></span>' +
        '<div><h4>' + esc(T.name) + '</h4><small class="dim">' + (u.civ.units.indexOf(u) + 1) +
        ' / ' + u.civ.units.length + (u.order === 'hold' ? ' · Holding' : u.order === 'explore' ? ' · Exploring' : '') +
        '</small></div></div>';
      html += '<table class="kv">';
      html += '<tr><td>HP</td><td>' + u.hp + ' / 100</td></tr>';
      html += '<tr><td>Attack</td><td>' + T.atk + '</td></tr>';
      html += '<tr><td>Defense</td><td>' + T.def + '</td></tr>';
      html += '<tr><td>Movement</td><td>' + (u.mp > 0 && !u.moved ? u.mp : 'moved') + '</td></tr>';
      const domain = T.fly ? 'Air' : (T.naval ? 'Naval (water)' : 'Land');
      html += '<tr><td>Class</td><td>' + domain + '</td></tr>';
      if (T.canRoad) html += '<tr><td>Special</td><td>Builds Roads</td></tr>';
      if (T.transport) html += '<tr><td>Special</td><td>Carries one land unit</td></tr>';
      if (u.aboard) {
        const ship = Civ.carrierOf(u);
        html += '<tr><td>Status</td><td>⛴ Aboard ' + (ship ? esc(Civ.UNIT_TYPES[ship.type].name) : 'a ship') + '</td></tr>';
      } else if (T.transport) {
        const pax = Civ.passengerOf(u);
        html += '<tr><td>Status</td><td>' + (pax ? 'Carrying: ' + esc(Civ.UNIT_TYPES[pax.type].name) : 'Berth free — a land unit on the coast can board') + '</td></tr>';
      }
      html += '</table>';
      if (u.aboard && u.civ === player()) {
        html += '<div class="btnrow"><button data-act="disembark" title="Move to the first free land tile next to the ship.">⚓ Disembark</button></div>' +
          '<p class="dim">Aboard: move onto a highlighted coast tile to step ashore. Passengers cannot fight or found cities, and are lost if the ship sinks.</p>';
      }
      if (!u.aboard && !T.naval && !T.fly && u.civ === player()) {
        const ships = Civ.boardableShips(u);
        if (ships.length) {
          html += '<div class="btnrow">';
          for (const ship of ships) {
            const SN = Civ.UNIT_TYPES[ship.type].name;
            html += '<button data-act="board" data-ship="' + ship.id + '" title="Move onto the ' + esc(SN) + ' to cross the sea.">⛴ Board ' + esc(SN) + '</button>';
          }
          html += '</div>' +
            '<p class="dim">Then sail the ship across, and use ⚓ Disembark on the far shore. Passengers cannot fight or found cities, and are lost if the ship sinks.</p>';
        }
      }

      if (u.civ === player()) {
        const site = council.settlement(u, S.reachable);
        if (site) {
          Civ.render.site = site;
          const here = site.x === u.x && site.y === u.y;
          const y = site.output;
          html += '<div class="site-advice"><b>' + (here ? 'Recommended here' : 'Suggested site · gold ring') +
            '</b><p>' + y.f + ' food · ' + y.p + ' shields · ' + y.g + ' gold</p>' +
            (here ? '' : '<button data-act="site">Move to site</button>') + '</div>';
        }
        html += '<div class="btnrow">';
        if (u.type === 'settler' && !u.aboard) {
          html += '<button data-act="found" title="Found a new city here (consumes the settler).">Found City</button>';
        }
        if (T.canRoad && !u.aboard && !Civ.tileAt(u.x, u.y).road) {
          html += '<button data-act="road" title="Build a Road here (consumes this turn). Roads cut land movement cost to 1.">⛏ Build Road</button>';
        }
        if (council.canExplore(u)) html += '<button data-act="explore" aria-pressed="' + (u.order === 'explore') + '">' +
          (u.order === 'explore' ? 'Stop exploring' : 'Auto-explore') + '</button>';
        if (!u.aboard) html += '<button data-act="hold" aria-pressed="' + (u.order === 'hold') + '">' +
          (u.order === 'hold' ? 'Resume orders' : 'Hold position') + '</button>';
        if (filters.ready(u)) html += '<button data-act="skip">Skip turn</button>';
        html += '<button data-act="disband" class="danger">Disband</button>';
        html += '</div>';
      }
      const onCity = Civ.cityAt(u.x, u.y);
      if (onCity) {
        html += '<div class="btnrow"><button data-act="selectcity" data-city="' + onCity.id + '" title="Switch selection to this city.">⬇ City: ' + esc(onCity.name) + '</button></div>';
      }
      // "Units here" — pick a specific unit out of a stack; list carrier
      // ships first so the boat can be selected directly (boat-first).
      const carrierRank = (v) => (Civ.UNIT_TYPES[v.type].transport && Civ.passengerOf(v)) ? 0 : 1;
      const stack = Civ.unitsOn(u.x, u.y).filter(v => v.civ === player())
        .sort((a, b) => carrierRank(a) - carrierRank(b));
      if (stack.length > 1) {
        html += '<div class="stacklist"><div class="dim">Units stacked here — click to select:</div>';
        for (const v of stack) {
          const V = Civ.UNIT_TYPES[v.type];
          const pax = Civ.passengerOf(v);
          const note = (v.order === 'explore' ? ' · exploring' : v.order === 'hold' ? ' · holding' : filters.ready(v) ? ' · ready' : ' · moved') + (v.aboard ? ' ⛴aboard' : (pax ? ' · carrying ' + Civ.UNIT_TYPES[pax.type].abbr : ''));
          const cls = (v.id === u.id ? 'selected' : '');
          html += '<button data-act="selectunit" data-unit="' + v.id + '" class="' + cls + '">' + esc(V.name) + ' · ' + v.hp + 'hp' + note + '</button>';
        }
        html += '</div>';
      }

      box.innerHTML = html;
    } else if (sel.kind === 'city') {
      const c = Civ.cityById(sel.id);
      if (!c) { box.innerHTML = ''; return; }
      const y = Civ.cityYields(c);
      let html = '<div class="identity"><span class="portrait city" style="' + Civ.render.portrait(c) + '"></span>' +
        '<div><h4>' + esc(c.name) + '</h4><small class="dim">' + esc(c.civ.name) + '</small></div></div>';
      html += '<table class="kv">';
      html += '<tr><td>Population</td><td>' + c.pop + '</td></tr>';
      html += '<tr><td>Food (+' + y.f + '/t)</td><td>' + Math.floor(c.food) + ' / ' + Civ.foodNeeded(c.pop) + '</td></tr>';
      html += '<tr><td>Shields</td><td>' + y.p + '/t</td></tr>';
      html += '<tr><td>Science</td><td>' + y.s + '/t</td></tr>';
      html += '<tr><td>Gold</td><td>' + y.g + '/t</td></tr>';
      html += '</table>';
      if (c.wonder) html += '<p>★ Wonder: <b>' + esc(Civ.BUILDINGS[c.wonder].name) + '</b></p>';

      if (c.civ === player()) {
        html += resourceList(Civ.citySite(c.x, c.y));
        html += '<label class="focus">City priority<select id="city-focus">' + options(c.focus || '', true) + '</select></label>';
        if (!c.queue) html += council.focus(c) === 'manual' ? '<h3>Idle · Choose production</h3>' :
          '<p class="dim">No council projects available. The city will check for new options each turn. You can give it a project now.</p>';
        if (c.queue) {
          const [kind, id] = c.queue.split(':');
          const cost = kind === 'unit' ? Civ.UNIT_TYPES[id].cost : Civ.BUILDINGS[id].cost;
          const name = kind === 'unit' ? Civ.UNIT_TYPES[id].name : Civ.BUILDINGS[id].name;
          const pct = Math.min(100, Math.round(100 * c.progress / cost));
          const turns = Math.max(1, Math.ceil((cost - c.progress) / y.p));
          html += '<p>' + (c.delegated ? 'Council' : 'Your order') + ' · <b>' + esc(name) + '</b> · ' + turns + (turns === 1 ? ' turn' : ' turns') + '</p>';
          html += '<div class="bar"><div style="width:' + pct + '%"></div></div>';
          html += '<p class="dim">' + Math.floor(c.progress) + ' / ' + cost + ' shields' +
            (c.progress >= cost
              ? ' — completes at end of turn (excess shields discarded)'
              : ' — switch queue anytime; invested shields carry over') + '</p>';
        }
        if (c.queue) {
          const suggested = !c.delegated && council.project(c);
          html += '<div class="btnrow">' + (suggested ? '<button data-act="delegate">Council suggests · ' +
            esc(projectName(c, suggested)) + '</button>' : '') + '<button data-act="clearqueue">Stop production</button></div>';
        }
        // Build buttons: units, then buildings, then wonders — all with tooltips
        let units = [], buildings = [];
        const maxCities = Civ.MAX_CITIES || 20;
        const canLaunch = !!Civ.launchTile(c);
        for (const t of Civ.availableUnits(c.civ)) {
          if (Civ.UNIT_TYPES[t].naval && !canLaunch) continue;
          if (t === 'settler' && c.civ.cities.length >= maxCities) continue;
          units.push(t);
        }
        for (const b of Civ.availableBuildings(c.civ)) {
          if (c.buildings[b]) continue;
          buildings.push(b);
        }
        html += '<details class="catalog"' + (!c.queue && council.focus(c) === 'manual' ? ' open' : '') + '><summary>Choose production</summary><div class="buildgrid">';
        for (const t of units) {
          const U = Civ.UNIT_TYPES[t];
          const selq = c.queue === 'unit:' + t;
          html += '<button data-build="unit:' + t + '" class="' + (selq ? 'selected' : '') + '" title="' + esc(buildTooltip('unit', t)) + '">' + esc(U.name) + ' (' + U.cost + ')' +
            '<small class="compact">Atk ' + U.atk + ' · Def ' + U.def + ' · MP ' + U.mp + '</small></button>';
        }
        html += '<div class="buildgrid-sep">buildings &amp; wonders</div>';
        for (const b of buildings) {
          const B = Civ.BUILDINGS[b];
          const claimed = B.wonder && Civ.wonderClaimed(b);
          const selq = c.queue === 'building:' + b;
          html += '<button data-build="building:' + b + '" class="' + (selq ? 'selected' : '') + (B.wonder ? ' wonder' : '') + '" ' +
            (claimed ? 'disabled' : '') + ' title="' + esc(buildTooltip('building', b)) + '">' +
            (claimed ? '✖ ' : (B.wonder ? '★ ' : '')) + esc(B.name) + ' (' + B.cost + ')' +
            '<small class="compact">' + esc(B.desc) + '</small></button>';
        }
        html += '</div></details>';
      }
      // buildings list
      const bnames = Object.keys(c.buildings).map(b => Civ.BUILDINGS[b].name);
      if (bnames.length) html += '<p class="dim">Buildings: ' + esc(bnames.join(', ')) + '</p>';
      box.innerHTML = html;
    }
  }

  /* --------------------------- rankings ------------------------------ */

  function civScore(c) {
    let pop = 0;
    for (const city of c.cities) pop += city.pop;
    const wonders = Object.values(Civ.state.wonders).filter(id => id === c.id).length;
    return c.cities.length * 100 + c.units.length * 5 + Object.keys(c.techs).length * 10 + wonders * 200 + pop * 5;
  }

  function updateRank() {
    const S = Civ.state, p = player();
    const rows = S.civs.map(c => ({ c, score: civScore(c) })).sort((a, b) => b.score - a.score);
    let html = '<table class="rank"><tr class="dim"><th>#</th><th>Civ</th><th>Cit</th><th>Unit</th><th>Tech</th><th>Won</th></tr>';
    rows.forEach((r, i) => {
      const wonders = Object.values(S.wonders).filter(id => id === r.c.id).length;
      const cls = [];
      if (r.c === p) cls.push('me');
      if (i === 0) cls.push('leader');
      html += '<tr class="' + cls.join(' ') + '"><td>' + (i + 1) + '</td>' +
        '<td style="color:' + r.c.color + '">' + esc(r.c.name) + '</td>' +
        '<td>' + r.c.cities.length + '</td><td>' + r.c.units.length + '</td>' +
        '<td>' + Object.keys(r.c.techs).length + '</td><td>' + wonders + '</td></tr>';
    });
    html += '</table>';
    $('rankbox').innerHTML = html;
  }

  function updateRight() {
    const S = Civ.state, p = player();
    const cities = p.cities;
    let gold = p.gold, sci = 0;
    for (const c of cities) sci += Civ.cityYields(c).s;
    let html = '<table class="kv">';
    html += '<tr><td>Gold</td><td>' + Math.floor(gold) + '</td></tr>';
    html += '<tr><td>Science</td><td>' + sci + '/turn</td></tr>';
    html += '<tr><td>Cities</td><td>' + cities.length + ' / ' + (Civ.MAX_CITIES || 20) + '</td></tr>';
    html += '<tr><td>Units</td><td>' + p.units.length + '</td></tr>';
    html += '</table>';
    if (p.currentTech) {
      const t = Civ.TECH_BY_ID[p.currentTech];
      const pct = Math.min(100, Math.round(100 * p.sciProgress / t.cost));
      const turns = Math.max(1, Math.ceil((t.cost - p.sciProgress) / sci));
      html += '<p>Researching: <b>' + esc(t.name) + '</b></p>';
      html += '<div class="bar"><div style="width:' + pct + '%"></div></div>';
      html += '<p class="dim">' + Math.floor(p.sciProgress) + ' / ' + t.cost + ' science · ' + turns + (turns === 1 ? ' turn' : ' turns') + '</p>';
    } else if (Civ.availableTechs(p).length) {
      html += '<p class="dim">Choose your next research.</p>';
    }
    if (p.plan.goal) html += '<p class="path">Goal · ' + esc(Civ.TECH_BY_ID[p.plan.goal].name) + '</p>';
    $('statsbox').innerHTML = html;

    $('projects').innerHTML = cities.map(c => '<button data-project="' + c.id + '"><b>' +
      esc(c.name) + '</b><span>' + esc(projectName(c)) + '</span><small>' +
      (c.delegated || (!c.queue && council.focus(c) !== 'manual') ? council.styles[council.focus(c)][0] : c.queue ? 'Your order' : 'Choose production') +
      '</small></button>').join('');

    // diplomacy
    let dhtml = '';
    for (const other of S.civs.slice(1)) {
      if (other.eliminated) {
        dhtml += '<div class="diplo-row"><span class="dim">☠</span> <span class="dim">' + esc(other.name) + ' — eliminated</span></div>';
        continue;
      }
      const war = !!p.atWar[other.id];
      dhtml += '<div class="diplo-row">';
      dhtml += '<span style="color:' + other.color + '">●</span> <b>' + esc(other.name) + '</b> ';
      dhtml += war ? '<span class="war">AT WAR</span>' : '<span class="dim">peace</span> ';
      dhtml += '<span class="dim">(' + other.cities.length + ' cities, ' + other.units.length + ' units)</span><br>';
      dhtml += war
        ? '<button data-diplo="peace" data-civ="' + other.id + '">Make Peace</button>'
        : '<button data-diplo="war" data-civ="' + other.id + '" class="danger">Declare War</button> '
        + (p.gold >= 100 ? '<button data-diplo="gift" data-civ="' + other.id + '" title="A 100-gold gift makes this rival far less likely to attack you">🎁 Gift 100g</button> ' : '');
      dhtml += '</div>';
    }
    if (!S.civs.slice(1).length) dhtml = '<p class="dim">No other civilizations.</p>';
    $('diplobox').innerHTML = dhtml;
  }

  function updateLog() {
    const S = Civ.state;
    const list = S.log.slice(-40).reverse();
    $('loglist').innerHTML = list.map(e =>
      '<div class="logline' + (e.highlight ? ' highlight' : '') + '"><span class="dim">[' + Civ.yearLabel(e.turn) + ']</span> ' + esc(e.msg) + '</div>'
    ).join('');
  }

  /* --------------------------- terrain tooltip ----------------------- */

  function onTileHover(x, y, mx, my) {
    const el = $('tooltip');
    if (!el) return;
    const S = Civ.state;
    if (!S || x < 0 || y < 0 || x >= S.W || y >= S.H) { el.style.display = 'none'; return; }
    const idx = Civ.idx(x, y);
    const tile = S.tiles[idx];
    const p = player();
    if (!p.explored[idx]) { el.style.display = 'none'; return; }
    const T = Civ.TERRAIN[tile.terrain];
    const R = tile.resource ? Civ.RESOURCES[tile.resource] : null;
    let html = '<b>' + esc(T.name) + '</b>';
    if (tile.road) html += ' <span class="road">· Road</span>';
    html += '<br>' + esc(T.desc);
    if (T.land) {
      html += '<br>Land: cost ' + (tile.road ? '1' : T.cost) + (T.cost === 0 ? ' (impassable — mountains)' : '') + (T.defend ? ' · +' + T.defend + ' defense' : '');
    } else {
      html += '<br>Water: only ships and planes can enter';
    }
    if (R) html += '<br>Resource: <b>' + esc(R.name) + '</b> · ' + resourceBonus(R);
    const city = Civ.cityAt(x, y);
    if (city) html += '<br>City: <b>' + esc(city.name) + '</b> (' + esc(city.civ.name) + ', pop ' + city.pop + ')' + (city.wonder ? ' · ★ wonder' : '');
    const units = Civ.unitsOn(x, y);
    if (units.length) html += '<br>Units: ' + units.map(v => esc(Civ.UNIT_TYPES[v.type].abbr)).join(', ');
    el.innerHTML = html;
    el.style.display = 'block';
    const pad = 16;
    const rect = el.getBoundingClientRect();
    let left = mx + pad, top = my + pad;
    if (left + rect.width > window.innerWidth - 4) left = mx - rect.width - pad;
    if (top + rect.height > window.innerHeight - 4) top = my - rect.height - pad;
    el.style.left = Math.max(4, left) + 'px';
    el.style.top = Math.max(4, top) + 'px';
  }

  function onTileLeave() {
    const el = $('tooltip');
    if (el) el.style.display = 'none';
  }

  /* ------------------------------- ui -------------------------------- */

  function overlay(active) {
    onTileLeave();
    for (const id of ['overlay', 'helpoverlay', 'winoverlay']) $(id).hidden = id !== active;
    for (const id of ['topbar', 'commands', 'main', 'logbar']) $(id).inert = !!active;
  }

  Civ.ui = {
    refresh() {
      if (!Civ.state) return;
      updateTop(); updateLeft(); updateRight(); updateRank(); updateLog();
      Civ.render.draw();
      this.checkWinner();
    },

    checkWinner() {
      const S = Civ.state;
      if (S && S.winner && !winnerShown) {
        winnerShown = true;
        $('wintitle').textContent = S.winner === 'victory' ? '🏆 VICTORY!' : '💀 DEFEAT';
        $('winmsg').textContent = S.winner === 'victory'
          ? 'Your civilization has conquered the known world in ' + Civ.yearLabel() + '.'
          : 'Your civilization has fallen. The tribes scatter to the winds...';
        overlay('winoverlay');
        if (Civ.sound) (S.winner === 'victory' ? Civ.sound.victory() : Civ.sound.defeat());
      }
    },

    showNewGame() {
      winnerShown = false;
      showPanel('');
      Civ.render.showWorld(false);
      overlay('overlay');
      $('seed').value = (Math.random() * 1e9) | 0;
    },

    startGame() {
      const seed = parseInt($('seed').value, 10) || 1;
      const aiCount = parseInt($('aicount').value, 10);
      const size = parseInt($('mapsize').value, 10);
      const difficulty = $('difficulty').value;
      Civ.newGame({ seed, aiCount, size, difficulty, approach: $('approach').value });
      overlay(null);
      winnerShown = false;
      Civ.render.cam.zoom = compact.matches ? 1.42 : 1.85;
      Civ.render.centerOnPlayer();
      Civ.ui.refresh();
    },

    resume({ state, view }) {
      Civ.render.showWorld(false);
      Civ.state = state;
      Civ.setDifficulty(state.difficulty);
      const u = state.selected?.kind === 'unit' && Civ.unitById(state.selected.id);
      state.reachable = u && !u.moved && u.mp > 0 ? Civ.reachable(u) : null;
      winnerShown = false;
      overlay(null);
      showPanel('');
      Civ.render.cam.zoom = view.zoom;
      Civ.render.centerOn(view.x - 0.5, view.y - 0.5);
      this.refresh();
    },

    endTurn() {
      if (!Civ.state || Civ.state.winner) return;
      showPanel('');
      Civ.endTurn();
      if (Civ.sound) Civ.sound.turn();
      Civ.ui.refresh();
    },

    /* ------------------------------ events --------------------------- */

    initEvents() {
      layout();
      for (const id of ['approach', 'study', 'production', 'tree-style']) $(id).innerHTML = options('balanced');
      $('approach').onchange = () => {
        const mode = $('approach').value;
        const path = council.route({ techs: {} }, mode, null).slice(0, 2);
        $('approach-note').textContent = council.styles[mode][1];
        $('opening-path').textContent = path.map(id => Civ.TECH_BY_ID[id].name).join(' → ');
      };
      $('approach').onchange();
      $('btn-plan').onclick = openPlan;
      $('study').onchange = $('production').onchange = previewPlan;
      $('plan-cancel').onclick = () => $('plan').close();
      $('apply-plan').onclick = () => {
        council.configure(player(), $('study').value, $('production').value);
        $('plan').close();
        Civ.ui.refresh();
      };
      $('projects').onclick = e => {
        const b = e.target.closest('[data-project]');
        if (!b) return;
        const c = Civ.cityById(Number(b.dataset.project));
        Civ.render.centerOn(c.x, c.y);
        selectCity(c);
      };
      $('home').onclick = () => {
        const sel = Civ.state.selected;
        const item = sel && (sel.kind === 'city' ? Civ.cityById(sel.id) : Civ.unitById(sel.id));
        if (item) Civ.render.centerOn(item.x, item.y);
        else Civ.render.centerOnPlayer();
        Civ.render.draw();
      };
      $('selbox').onchange = e => {
        if (e.target.id !== 'city-focus') return;
        const c = Civ.cityById(Civ.state.selected.id);
        if (c?.civ === player()) council.setFocus(c, e.target.value || null);
        Civ.ui.refresh();
      };
      compact.addEventListener('change', layout);
      $('commands').querySelectorAll('[data-cycle]').forEach(b => {
        b.onclick = e => cycle(b.dataset.cycle, e.shiftKey ? -1 : 1);
      });
      $('btn-selection').onclick = () => showPanel($('main').dataset.panel === 'leftpanel' ? '' : 'leftpanel');
      $('btn-empire').onclick = () => showPanel($('main').dataset.panel === 'rightpanel' ? '' : 'rightpanel');
      document.querySelectorAll('.back').forEach(b => { b.onclick = () => showPanel(''); });
      $('cancel-found').onclick = () => $('found-dialog').close();
      $('btn-research').onclick = () => { showPanel(''); Civ.research.open(); };
      document.addEventListener('pointerdown', onTileLeave);
      Civ.render.onClick = click;
      Civ.render.onHover = onTileHover;
      Civ.render.onHoverLeave = onTileLeave;

      $('btn-endturn').onclick = () => Civ.ui.endTurn();
      $('btn-newgame').onclick = () => {
        if (!Civ.state || Civ.state.winner || confirm('Abandon this game and start a new one?')) {
          Civ.state = null;
          Civ.ui.showNewGame();
        }
      };
      $('btn-help').onclick = () => {
        overlay('helpoverlay');
        $('help-close').closest('.dialog').scrollTop = 0;
        $('help-close').focus();
      };
      $('help-close').onclick = () => {
        overlay(null);
        $('btn-help').focus();
      };
      $('btn-start').onclick = () => Civ.ui.startGame();
      const btnSound = $('btn-sound');
      if (btnSound) {
        const setIcon = () => { btnSound.textContent = (Civ.sound && Civ.sound.isMuted()) ? '🔇' : '🔊'; };
        btnSound.onclick = () => {
          if (!Civ.sound) return;
          Civ.sound.toggleMute();
          setIcon();
          if (!Civ.sound.isMuted()) Civ.sound.turn(); // confirmation blip
        };
        setIcon();
      }
      $('btn-win-newgame').onclick = () => { Civ.state = null; Civ.ui.showNewGame(); };

      // selection box: unit/city actions + build buttons
      $('selbox').addEventListener('click', function (e) {
        const b = e.target.closest('button[data-act]');
        if (b) {
          const S = Civ.state, sel = S.selected, p = player();
          if (b.dataset.act === 'plan') return openPlan();
          if (b.dataset.act === 'ready' || b.dataset.act === 'idle') return cycle(b.dataset.act);
          if (b.dataset.act === 'delegate') {
            const c = Civ.cityById(sel.id);
            if (c?.civ === p && council.project(c)) {
              c.queue = null;
              council.assign(c);
              Civ.ui.refresh();
            }
            return;
          }
          if (b.dataset.act === 'selectcity') {
            const c = Civ.cityById(parseInt(b.dataset.city, 10));
            if (c) selectCity(c);
            return;
          }
          if (b.dataset.act === 'selectunit') {
            const u = Civ.unitById(parseInt(b.dataset.unit, 10));
            if (u) selectUnit(u);
            return;
          }
          if (b.dataset.act === 'clearqueue') {
            if (sel && sel.kind === 'city') {
              const c = Civ.cityById(sel.id);
              if (c?.civ === p && confirm('Stop production and discard invested shields? You can switch projects instead to keep them.')) {
                c.queue = null;
                c.progress = 0;
                council.setFocus(c, 'manual');
                Civ.ui.refresh();
              }
            }
            return;
          }
          if (sel && sel.kind === 'unit') {
            const u = Civ.unitById(sel.id);
            if (u && u.civ === p) {
              if (b.dataset.act === 'site') {
                const site = council.settlement(u, S.reachable);
                if (site && S.reachable.has(site.x + ',' + site.y)) {
                  showPanel('');
                  click(site.x, site.y);
                  Civ.render.centerOn(site.x, site.y);
                  Civ.render.draw();
                }
                return;
              }
              if (b.dataset.act === 'explore' || b.dataset.act === 'hold') {
                u.order = u.order === b.dataset.act ? null : b.dataset.act;
                showPanel('');
                Civ.ui.refresh();
                return;
              }
              if (b.dataset.act === 'disembark') {
                if (Civ.disembark(u)) showPanel('');
                S.selected = (Civ.unitById(u.id)) ? { kind: 'unit', id: u.id } : null;
                S.reachable = new Set();
                Civ.ui.refresh();
                return;
              }
              if (b.dataset.act === 'board') {
                const ship = Civ.unitById(parseInt(b.dataset.ship, 10));
                if (ship && Civ.board(u, ship)) {
                  showPanel('');
                  S.selected = { kind: 'unit', id: u.id };
                  S.reachable = new Set();
                }
                Civ.ui.refresh();
                return;
              }
              if (b.dataset.act === 'found') {
                previewCity(u);
              } else if (b.dataset.act === 'road' || b.dataset.act === 'skip') {
                if (b.dataset.act === 'skip') {
                  u.mp = 0;
                  u.moved = true;
                } else if (!Civ.buildRoad(u)) return;
                u.order = null;
                showPanel('');
                S.selected = (Civ.unitById(u.id)) ? { kind: 'unit', id: u.id } : null;
                S.reachable = new Set();
                Civ.ui.refresh();
              } else if (b.dataset.act === 'disband') {
                const warning = Civ.passengerOf(u) ? ' Its passenger will also be lost.' : '';
                if (confirm('Disband this ' + Civ.UNIT_TYPES[u.type].name + '?' + warning)) {
                  Civ.disbandUnit(u);
                  showPanel('');
                  S.selected = null; S.reachable = null;
                  Civ.ui.refresh();
                }
              }
            }
          }
          return;
        }
        // build buttons (unit / building / wonder)
        const bd = e.target.closest('button[data-build]');
        if (bd && !bd.disabled && Civ.state) {
          const sel = Civ.state.selected, p = player();
          if (sel && sel.kind === 'city') {
            const c = Civ.cityById(sel.id);
            if (c && c.civ === p) {
              const what = bd.dataset.build;
              const [kind, id] = what.split(':');
              // never queue a wonder that someone already claimed
              const B = (kind === 'building') ? Civ.BUILDINGS[id] : null;
              if (B && B.wonder && Civ.wonderClaimed(id)) { Civ.ui.refresh(); return; }
              Civ.setQueue(c, what);
              showPanel('');
              $('leftpanel').scrollTop = 0;
              Civ.ui.refresh();
            }
          }
          return;
        }
      });

      $('open-tree').onclick = () => Civ.research.open();

      // diplomacy
      $('diplobox').addEventListener('click', function (e) {
        const b = e.target.closest('button[data-diplo]');
        if (!b || !Civ.state) return;
        const p = player();
        const other = Civ.civById(parseInt(b.dataset.civ, 10));
        if (!other) return;
        if (b.dataset.diplo === 'war') {
          p.atWar[other.id] = true; other.atWar[p.id] = true;
          Civ.log('WAR! ' + p.name + ' has declared war on ' + other.name + '!');
          if (Civ.sound) Civ.sound.war();
        } else if (b.dataset.diplo === 'gift') {
          const cost = 100;
          if (p.gold >= cost) {
            p.gold -= cost;
            other.gifts = other.gifts || {};
            other.gifts[p.id] = (other.gifts[p.id] || 0) + cost;
            Civ.log(p.name + ' gifts ' + cost + ' gold to ' + other.name + '. The gift is well received...');
          } else {
            Civ.log('You need at least ' + cost + ' gold to make a gift.');
          }
        } else {
          Civ.makePeace(p, other);
        }
        Civ.ui.refresh();
      });

      window.addEventListener('keydown', function (e) {
        if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]')) return;
        if (!$('helpoverlay').hidden) {
          if (e.key === 'Escape') $('help-close').click();
          return;
        }
        if (!Civ.state || Civ.state.winner || !$('overlay').hidden) return;
        if (e.target.closest('select,input,textarea')) return;
        const key = e.key.toLowerCase();
        if (key === 'p') openPlan();
        const mode = { c: 'city', i: 'idle', u: 'unit', n: 'ready' }[key];
        if (mode) cycle(mode, e.shiftKey ? -1 : 1);
        if (key === 'r') Civ.research.open();
        if (key === 'm') $('btn-world').click();
        if (key === 'escape') {
          showPanel('');
          Civ.render.showWorld(false);
        }
        if (key === 'enter' && !e.target.closest('button, input, select, summary, canvas')) Civ.ui.endTurn();
      });
    },
  };

})(window.Civ);
