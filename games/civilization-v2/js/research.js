/* The diagram has a hand-arranged layout. All edges, statuses, costs and
   unlocks come from the live game rules, including multi-parent advances. */
(function (Civ) {
  const $ = id => document.getElementById(id);
  const rows = [
    'pottery irrigation rotation agronomy hydroponics',
    'husbandry thewheel',
    'archery horsebreeding chivalry',
    '- tracking',
    '- law enlightenment',
    'writing philosophy astronomy banking',
    '- currency guilds economics accounting',
    '- - commerce',
    '- - mathematics gunpowder ballistics rocketry nuclear missiles',
    '- - - chemistry electricity telegraph computers satellites',
    '- - - - botany flight radio robotics',
    'theology medicine genetics - - - - networks',
    '- printing',
    '- feudalism',
    'mining machinery steam locomotion logistics',
    '- masonry steel - combustion',
    '- bronze ironworking smithing - turbines jetpower',
    'sailing compass astrolabe navigation shipbuilding',
  ];
  const positions = {};
  const width = 150, height = 64, column = 202, row = 84;
  rows.forEach((line, i) => line.split(' ').forEach((id, j) => {
    if (id !== '-') positions[id] = { x: 16 + j * column, y: 16 + i * row };
  }));

  // Route longer links along the gap between rows to clear intervening cards.
  function link(from, to) {
    const x = from.x + width, y = from.y + height / 2;
    const end = to.y + height / 2;
    if (to.x - from.x === column) {
      return 'M' + x + ' ' + y + ' C' + (x + 30) + ' ' + y + ' ' +
        (to.x - 30) + ' ' + end + ' ' + to.x + ' ' + end;
    }
    const lane = to.y + (y > end ? height + 10 : -10);
    return 'M' + x + ' ' + y + ' h16 V' + lane + ' H' + (to.x - 16) + ' V' + end + ' H' + to.x;
  }

  function element(tag, text, cls) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }

  function benefits(t) {
    const perks = [];
    const names = { sci: 'science', food: 'food', gold: 'gold', prod: 'shields' };
    for (const [key, value] of Object.entries(t.bonus || {})) {
      perks.push('+' + value + ' ' + names[key]);
    }
    const unlocks = [...Object.values(Civ.UNIT_TYPES), ...Object.values(Civ.BUILDINGS)]
      .filter(item => item.req === t.id).map(item => (item.wonder ? '★ ' : '') + item.name);
    return [perks.length && perks.join(', ') + ' per city',
      unlocks.length && 'Unlocks ' + unlocks.join(', ')].filter(Boolean).join('. ');
  }

  // Touch uses native two-axis scrolling. Mouse users can also grab the chart.
  const scroll = $('tree-scroll');
  let drag;
  scroll.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, left: scroll.scrollLeft, top: scroll.scrollTop };
  });
  scroll.addEventListener('pointermove', e => {
    if (!drag || !(e.buttons & 1)) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) < 5) return;
    scroll.setPointerCapture(e.pointerId);
    scroll.scrollTo(drag.left - dx, drag.top - dy);
  });
  scroll.addEventListener('pointerup', () => { drag = null; });
  scroll.addEventListener('pointercancel', () => { drag = null; });

  function open(initial) {
    const player = Civ.state.civs[0];
    const available = Civ.availableTechs(player).sort((a, b) => a.cost - b.cost);
    const science = player.cities.reduce((sum, c) => sum + Civ.cityYields(c).s, 0);
    const dialog = $('research'), map = $('tree-map'), detail = $('tech-detail');
    const next = $('next-tech'), browse = $('browse-tech');
    const status = t => player.techs[t.id] ? 'Known' : t.id === player.currentTech ? 'Current' :
      available.includes(t) ? 'Available' : 'Locked';
    const turns = t => Math.max(1, Math.ceil((t.cost - player.sciProgress) / science));
    const learned = Civ.TECHS.filter(t => player.techs[t.id]).length;
    $('tree-progress').textContent = learned + ' / ' + Civ.TECHS.length + ' known';
    $('science-rate').textContent = Math.floor(player.sciProgress) + ' science · +' + science + '/turn';
    next.replaceChildren(new Option(available.length ? 'Available (' + available.length + ')' : 'All researched', ''));
    next.disabled = !available.length;
    for (const t of available) {
      next.add(new Option(t.name + ' · ' + turns(t) + 't' + (player.currentTech === t.id ? ' · Current' : ''), t.id));
    }
    browse.replaceChildren(new Option('Find by era', ''));
    Civ.ERAS.forEach((name, era) => {
      const group = document.createElement('optgroup');
      group.label = name;
      for (const t of Civ.TECHS.filter(t => t.era === era)) group.append(new Option(t.name + ' · ' + status(t), t.id));
      browse.append(group);
    });

    const approach = $('tree-style');
    approach.value = player.plan.research;
    approach.onchange = () => {
      Civ.council.configure(player, approach.value, player.plan.production);
      observer.disconnect();
      Civ.ui.refresh();
      open();
    };
    const nodes = new Map(), edges = [];
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    map.replaceChildren(svg);
    map.style.width = Math.max(...Object.values(positions).map(p => p.x)) + width + 16 + 'px';
    map.style.height = rows.length * row + 12 + 'px';
    for (const t of Civ.TECHS) {
      const pos = positions[t.id];
      for (const req of t.req) {
        const path = document.createElementNS(svg.namespaceURI, 'path');
        path.setAttribute('d', link(positions[req], pos));
        if (player.techs[req]) path.classList.add('known');
        edges.push({ path, req, id: t.id });
        svg.append(path);
      }
      const state = status(t);
      const node = element('button', '', 'node ' + state.toLowerCase());
      node.dataset.tech = t.id;
      if (player.plan.goal === t.id) node.classList.add('goal');
      Object.assign(node.style, { left: pos.x + 'px', top: pos.y + 'px', width: width + 'px', height: height + 'px' });
      node.append(element('small', Civ.ERAS[t.era] + ' · ' + state), element('strong', t.name),
        element('small', (state === 'Current' ? Math.floor(player.sciProgress) + '/' : '') + t.cost + ' science'));
      node.onclick = () => inspect(t.id);
      nodes.set(t.id, node);
      map.append(node);
    }

    const overview = $('tree-overview');
    let selected;
    function resizeTree() {
      if (!dialog.open) return;
      const fit = overview.getAttribute('aria-pressed') === 'true';
      map.classList.toggle('overview', fit);
      if (fit) {
        map.style.zoom = Math.min(1, scroll.clientWidth / map.offsetWidth, scroll.clientHeight / map.offsetHeight);
        scroll.scrollTo(0, 0);
      } else {
        map.style.zoom = 1;
        nodes.get(selected).scrollIntoView({ block: 'center', inline: 'center' });
      }
    }
    overview.onclick = () => {
      const show = overview.getAttribute('aria-pressed') !== 'true';
      overview.setAttribute('aria-pressed', show);
      overview.textContent = show ? 'Detail' : 'Overview';
      resizeTree();
    };
    const observer = new ResizeObserver(resizeTree);
    observer.observe(scroll);
    dialog.onclose = () => observer.disconnect();

    function inspect(id) {
      selected = id;
      overview.setAttribute('aria-pressed', 'false');
      overview.textContent = 'Overview';
      const t = Civ.TECH_BY_ID[id];
      const ancestors = new Set();
      function trace(key) {
        if (ancestors.has(key)) return;
        ancestors.add(key);
        Civ.TECH_BY_ID[key].req.forEach(trace);
      }
      trace(id);
      for (const [key, node] of nodes) {
        node.setAttribute('aria-pressed', key === id);
        node.classList.toggle('ancestor', key !== id && ancestors.has(key));
      }
      for (const edge of edges) {
        edge.path.classList.toggle('highlight', ancestors.has(edge.id) || edge.req === id);
      }
      resizeTree();

      const state = status(t);
      detail.replaceChildren(element('small', Civ.ERAS[t.era] + ' · ' + state),
        element('h2', t.name), element('p', benefits(t)));
      if (available.includes(t)) {
        const eta = turns(t);
        detail.append(element('p', Math.floor(player.sciProgress) + ' / ' + t.cost + ' science · ' +
          eta + (eta === 1 ? ' turn' : ' turns') + ' at current rate', 'dim'));
        const progress = document.createElement('progress');
        progress.value = Math.min(player.sciProgress, t.cost);
        progress.max = t.cost;
        detail.append(progress);
        if (state === 'Available') {
          const start = element('button', 'Research ' + t.name, 'primary');
          start.id = 'start-research';
          start.onclick = () => {
            if (!Civ.availableTechs(player).includes(t)) return;
            Civ.council.target(player, id);
            Civ.log(player.name + ' begins researching ' + t.name + '.');
            dialog.close();
            Civ.ui.refresh();
          };
          detail.append(start);
          if (player.currentTech) detail.append(element('p', 'Replaces ' +
            Civ.TECH_BY_ID[player.currentTech].name + '. Stored science carries over.', 'dim'));
        }
      } else {
        detail.append(element('p', t.cost + ' science', 'dim'));
      }

      if (state === 'Locked' && player.plan.goal !== id) {
        const steps = Civ.council.route(player, 'manual', id).length - 1;
        const goal = element('button', 'Set goal · ' + t.name, 'primary');
        goal.id = 'set-goal';
        goal.onclick = () => {
          Civ.council.target(player, id);
          dialog.close();
          Civ.ui.refresh();
        };
        detail.append(goal, element('p', 'Research ' + steps + (steps === 1 ? ' prerequisite' : ' prerequisites') + ' first, then resume your approach after this discovery.', 'dim'));
      }
      if (player.plan.goal) {
        const release = element('button', 'Release goal · ' + Civ.TECH_BY_ID[player.plan.goal].name);
        release.id = 'release-goal';
        release.onclick = () => {
          Civ.council.target(player, null);
          dialog.close();
          Civ.ui.refresh();
        };
        detail.append(release);
      } else if (state === 'Current' && player.plan.research !== 'manual') {
        const pin = element('button', 'Keep this choice');
        pin.onclick = () => {
          Civ.council.target(player, id);
          dialog.close();
          Civ.ui.refresh();
        };
        detail.append(pin);
      }
      const path = Civ.council.preview(player);
      if (path.length) {
        const links = element('div', '', 'path-links');
        path.forEach((key, index) => {
          const pick = element('button', (index + 1) + ' · ' + Civ.TECH_BY_ID[key].name);
          pick.onclick = () => inspect(key);
          links.append(pick);
        });
        detail.append(element('h3', player.plan.goal ? 'Your research goal' : 'Research path'), links);
      }
      function related(label, list) {
        if (!list.length) return;
        detail.append(element('h3', label));
        for (const other of list) {
          const b = element('button', other.name + ' · ' + status(other));
          b.onclick = () => inspect(other.id);
          detail.append(b);
        }
      }
      related('Requires', t.req.map(key => Civ.TECH_BY_ID[key]));
      related('Leads to', Civ.TECHS.filter(other => other.req.includes(id)));
      detail.scrollTop = 0;
    }

    next.onchange = browse.onchange = e => {
      if (e.target.value) inspect(e.target.value);
      e.target.value = '';
    };
    $('close-tree').onclick = () => dialog.close();
    if (!dialog.open) dialog.showModal();
    inspect(initial || player.currentTech || available[0]?.id || Civ.TECHS[0].id);
  }

  Civ.research = { open };
})(window.Civ);
