/* Local, versioned snapshots. Rebuild object references only in a detached
   copy, then switch the active world once all checks have succeeded. */
(function (Civ) {
  const $ = id => document.getElementById(id);
  const limit = 1500000;
  const key = slot => 'lentmiien.civilization.v2.slot.' + slot;
  const number = n => Number.isFinite(n) && n >= 0 && n <= Number.MAX_SAFE_INTEGER;
  const integer = n => number(n) && Number.isInteger(n);
  const record = o => o && typeof o === 'object' && !Array.isArray(o);
  const known = (table, id) => typeof id === 'string' && Object.hasOwn(table, id);
  function check(ok) {
    if (!ok) throw new Error('Invalid saved game');
  }

  function snapshot() {
    const r = Civ.render, size = r.cam.zoom * r.baseTile;
    const view = { zoom: r.cam.zoom, x: (r.cam.x + r.width / 2) / size, y: (r.cam.y + r.height / 2) / size };
    return JSON.stringify({ version: 2, saved: Date.now(), view, state: Civ.state }, (name, value) => {
      if (name === 'civ' || name === 'reachable') return undefined;
      if (name === 'explored') return Object.keys(value).map(Number);
      return value;
    });
  }

  function decode(raw) {
    check(raw.length <= limit);
    const data = JSON.parse(raw);
    const { state: s, view } = data;
    check(data.version === 2 && integer(data.saved) && data.saved < 8.64e15);
    check([24, 32, 44, 56, 64].includes(s.W) && s.H === s.W && integer(s.turn) && !s.winner);
    check(['easy', 'normal', 'hard'].includes(s.difficulty) && Number.isSafeInteger(s.seed));
    check(number(view.zoom) && view.zoom >= 0.4 && view.zoom <= 3 &&
      Number.isFinite(view.x) && Number.isFinite(view.y));
    check(Array.isArray(s.tiles) && s.tiles.length === s.W * s.H);
    s.tiles.forEach((t, i) => {
      check(t.x === i % s.W && t.y === Math.floor(i / s.W) && known(Civ.TERRAIN, t.terrain));
      check((t.resource === null || known(Civ.RESOURCES, t.resource)) &&
        (t.road === undefined || typeof t.road === 'boolean'));
    });
    check(integer(s.nextId) && integer(s.cityNameCount) && Array.isArray(s.cityNamePool) &&
      s.cityNamePool.length <= Civ.CITY_NAMES.length && s.cityNamePool.every(n => Civ.CITY_NAMES.includes(n)));
    check(Array.isArray(s.log) && s.log.length <= 200 &&
      s.log.every(e => integer(e.turn) && typeof e.msg === 'string' && e.msg.length <= 1000 && typeof e.highlight === 'boolean'));
    check(Array.isArray(s.civs) && s.civs.length >= 2 && s.civs.length <= 7 && s.aiCount === s.civs.length - 1);
    const civIndex = id => integer(id) && id < s.civs.length;
    const objects = new Map();
    function attach(item, c) {
      check(integer(item.id) && item.id > 0 && item.id < s.nextId && !objects.has(item.id));
      check(integer(item.x) && item.x < s.W && integer(item.y) && item.y < s.H);
      objects.set(item.id, item);
      item.civ = c;
    }
    check(record(s.wonders));
    for (const [id, owner] of Object.entries(s.wonders)) {
      check(known(Civ.BUILDINGS, id) && Civ.BUILDINGS[id].wonder && civIndex(owner));
    }
    s.civs.forEach((c, i) => {
      check(c.id === i && c.isAI === (i !== 0) && typeof c.eliminated === 'boolean');
      c.name = Civ.CIV_NAMES[i];
      c.color = Civ.CIV_COLORS[i];
      check(number(c.gold) && number(c.sciProgress) && record(c.atWar) && record(c.gifts));
      check(Object.entries(c.atWar).every(([id, war]) => civIndex(+id) && typeof war === 'boolean'));
      check(Object.entries(c.gifts).every(([id, gold]) => civIndex(+id) && number(gold)));
      check(record(c.techs) && Object.keys(c.techs).every(id => known(Civ.TECH_BY_ID, id) &&
        c.techs[id] === true && Civ.TECH_BY_ID[id].req.every(req => c.techs[req])));
      check(c.currentTech === null || Civ.availableTechs(c).some(t => t.id === c.currentTech));
      check(Array.isArray(c.explored) && c.explored.length <= s.tiles.length &&
        c.explored.every(index => integer(index) && index < s.tiles.length));
      c.explored = Object.fromEntries(c.explored.map(index => [index, true]));
      check(Array.isArray(c.cities) && Array.isArray(c.units) && (i !== 0 || c.cities.length));
      for (const city of c.cities) {
        attach(city, c);
        check(typeof city.name === 'string' && city.name.length <= 64 && integer(city.pop) && city.pop > 0);
        check([city.food, city.prod, city.progress].every(number) && record(city.buildings));
        check(Object.keys(city.buildings).every(id => known(Civ.BUILDINGS, id) && city.buildings[id] === true));
        if (city.wonder !== undefined) check(known(s.wonders, city.wonder));
        if (city.queue !== null) {
          const [kind, id, extra] = city.queue.split(':');
          check(extra === undefined && ((kind === 'unit' && known(Civ.UNIT_TYPES, id)) ||
            (kind === 'building' && known(Civ.BUILDINGS, id))));
        }
      }
      for (const u of c.units) {
        attach(u, c);
        check(known(Civ.UNIT_TYPES, u.type) && integer(u.hp) && u.hp > 0 && u.hp <= 100 &&
          integer(u.mp) && u.mp <= Civ.UNIT_TYPES[u.type].mp && typeof u.moved === 'boolean');
      }
      const occupied = new Set();
      for (const u of c.units) {
        if (u.aboard == null) continue;
        const ship = objects.get(u.aboard);
        check(ship?.civ === c && Civ.UNIT_TYPES[ship.type]?.transport && !occupied.has(ship.id) &&
          !Civ.UNIT_TYPES[u.type].naval && !Civ.UNIT_TYPES[u.type].fly && ship.x === u.x && ship.y === u.y);
        occupied.add(ship.id);
      }
    });
    const p = s.civs[0], plan = p.plan;
    const valid = id => known(Civ.council.styles, id);
    check(record(plan) && valid(plan.research) && valid(plan.production));
    check(plan.goal === null || (known(Civ.TECH_BY_ID, plan.goal) && !p.techs[plan.goal] &&
      p.currentTech === Civ.council.preview(p)[0]));
    check(p.cities.every(c => (c.focus == null || valid(c.focus)) &&
      (c.delegated === undefined || typeof c.delegated === 'boolean')));
    const carriers = new Set(p.units.map(u => u.aboard));
    check(p.units.every(u => u.order == null || (!u.aboard && (u.order === 'hold' ||
      (u.order === 'explore' && !carriers.has(u.id))))));
    if (s.selected !== null) {
      const item = objects.get(s.selected.id);
      check(item && (s.selected.kind === 'unit' ? s.civs[0].units.includes(item) :
        s.selected.kind === 'city' && item.civ.cities.includes(item)));
    }
    return data;
  }

  function renderSlots() {
    const list = $('slots');
    list.replaceChildren();
    for (let slot = 1; slot <= 3; slot++) {
      const row = document.createElement('section');
      const title = document.createElement('h3');
      const summary = document.createElement('p');
      const actions = document.createElement('div');
      actions.className = 'btnrow';
      title.textContent = 'Slot ' + slot;
      row.append(title, summary, actions);
      list.append(row);
      let raw, save;
      try {
        raw = localStorage.getItem(key(slot));
      } catch {
        summary.textContent = 'Browser storage is unavailable.';
        continue;
      }
      if (raw === null) summary.textContent = 'Empty';
      else {
        try {
          save = decode(raw);
          const s = save.state;
          summary.textContent = 'Turn ' + (s.turn + 1) + ' · ' + Civ.yearLabel(s.turn) + ' · ' +
            s.civs[0].cities[0].name + ' · ' + s.difficulty + ' · ' + new Date(save.saved).toLocaleString();
        } catch {
          summary.textContent = 'Damaged or incompatible save.';
        }
      }
      function action(label, prompt, run) {
        const button = document.createElement('button');
        button.textContent = label;
        button.setAttribute('aria-label', label + ' slot ' + slot);
        button.onclick = () => {
          if (prompt && !confirm(prompt)) return;
          try {
            if (localStorage.getItem(key(slot)) !== raw) {
              renderSlots();
              $('save-status').textContent = 'Slots changed in another tab. Please choose again.';
              return;
            }
            run();
          } catch {
            $('save-status').textContent = 'Could not access this slot. Check available space and site storage permissions.';
          }
        };
        actions.append(button);
      }
      if (Civ.state && !Civ.state.winner) {
        action(raw === null ? 'Save' : 'Overwrite', raw === null ? '' : 'Replace slot ' + slot + '?', () => {
          const value = snapshot();
          decode(value);
          localStorage.setItem(key(slot), value);
          renderSlots();
          $('save-status').textContent = 'Saved turn ' + (Civ.state.turn + 1) + ' in slot ' + slot + '.';
        });
      }
      if (save) action('Load', Civ.state ? 'Load this save and discard unsaved progress?' : '', () => {
        $('saves').close();
        Civ.ui.resume(save);
      });
      if (raw !== null) action('Delete', 'Permanently delete slot ' + slot + '?', () => {
        localStorage.removeItem(key(slot));
        renderSlots();
        $('save-status').textContent = 'Slot ' + slot + ' deleted.';
      });
    }
  }

  $('btn-resume').onclick = $('btn-saves').onclick = () => {
    $('save-status').textContent = '';
    renderSlots();
    $('saves').showModal();
  };
  $('close-saves').onclick = () => $('saves').close();
})(window.Civ);
