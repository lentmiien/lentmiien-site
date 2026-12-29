const H = window.EWHomestead, D = window.EWData;
const supplies = items => Object.entries(items).map(([id, n]) => n + ' × ' + D.items[id].name).join(' · ');

export function activityPages({ content, el, button, icon, paragraph, recipe, act, audio, closePanel, notice, isTouch }) {
  function order(s, role, parent, talking) {
    const day = s.utcDay, job = H.order(role, day);
    if (s.homestead.orders[role] >= day) {
      paragraph('✓ ' + job.title + ' complete. Come back tomorrow!', parent);
      return;
    }
    parent.append(el('strong', job.title));
    paragraph('Bring ' + supplies(job.cost), parent);
    paragraph('Earn ' + supplies(job.reward), parent);
    if (!talking) return;
    const ready = Object.entries(job.cost).every(([id, n]) => s.inventory[id] >= n);
    const deliver = button(ready ? 'Deliver supplies' : 'Gather the missing items',
      () => act({ op: 'deliverOrder', role, day }, () => audio.effect('craft')), 'primary');
    deliver.disabled = !ready;
    parent.append(deliver);
  }
  let pinned = null, row = 1, shown = '', shownGame;
  function project(game) {
    const s = game.state;
    if (pinned !== s.statues) return notice('Pin a plan in J → Statues first.');
    if (game.outline) {
      game.outline = null;
      return notice('Outline cleared. Aim at a new starting block and trace again.');
    }
    const plan = D.statues[pinned], hit = game.target();
    const start = plan.cells.find(c => c.y === 0);
    if (!hit || s.placed[window.EWWorld.key(hit.x, hit.y, hit.z)] !== D.ids[start.key])
      return notice('Aim at a placed ' + D.items[start.key].name + ' for the leftmost block of row 1.');
    if (hit.y + plan.rows.length >= D.C.height) return notice('Start lower so the whole statue fits.');
    const angle = Math.round(s.player.yaw * 2 / Math.PI) * Math.PI / 2;
    const dx = Math.round(Math.cos(angle)), dz = -Math.round(Math.sin(angle));
    game.outline = plan.cells.map(c => ({
      x: hit.x + dx * (c.x - start.x), y: hit.y + c.y, z: hit.z + dz * (c.x - start.x), key: c.key
    }));
    shown = '';
    row = 1;
    notice('Fill the outlines. Red means blocked. Press V again to reset.');
  }
  function grid(plan, focus, cells) {
    let index = 0;
    const board = el('div', undefined, 'statue-grid');
    board.style.setProperty('--columns', plan.rows[0].length);
    plan.rows.forEach((line, i) => {
      const n = plan.rows.length - i;
      const band = el('div', undefined, focus === n ? 'current' : '');
      band.append(el('b', n));
      for (const symbol of line) {
        const key = plan.palette[symbol];
        const pixel = el('span', key ? symbol : '');
        if (key) {
          pixel.title = D.items[key].name;
          const cell = cells?.[index++];
          if (cell?.done || cell?.blocked) {
            pixel.textContent = cell.done ? '✓' : '!';
            pixel.className = cell.done ? 'filled' : 'blocked';
          } else pixel.style.backgroundColor = D.items[key].color;
        }
        band.append(pixel);
      }
      board.append(band);
    });
    return board;
  }
  function showPlan(game) {
    const s = game.state;
    if (pinned !== s.statues) {
      pinned = null;
      game.outline = null;
    }
    const cells = game.outline;
    const touch = isTouch();
    const signature = touch + '/' + pinned + '/' + row + '/' + (cells ? game.world.revision : '-');
    if (signature === shown && game === shownGame) return;
    shownGame = game;
    shown = signature;
    const hud = document.getElementById('blueprint');
    hud.hidden = pinned === null;
    hud.replaceChildren();
    if (hud.hidden) return;
    const plan = D.statues[pinned], remaining = { ...plan.cost };
    if (cells) {
      let count = 0;
      for (const cell of cells) {
        const { x, y, z, key } = cell;
        cell.done = s.placed[window.EWWorld.key(x, y, z)] === D.ids[key];
        cell.blocked = !cell.done && !!game.world.get(x, y, z);
        cell.highlight = y === cells.at(-1).y + row - 1;
        if (cell.done) {
          count++;
          remaining[key]--;
        }
      }
      game.outlineRevision = (game.outlineRevision || 0) + 1;
      hud.append(el('small', count === cells.length ? 'Replace any one block to finish this plan.' :
        count + ' / ' + cells.length + ' placed · V reset'));
    } else hud.append(el('small', 'V · aim at first block to trace'));
    hud.append(el('strong', plan.name), grid(plan, row, cells));
    if (touch) {
      const controls = el('div', undefined, 'plan-controls');
      const prev = button('−', () => stepPlan(game, -1)), next = button('+', () => stepPlan(game, 1));
      prev.setAttribute('aria-label', 'Previous row');
      next.setAttribute('aria-label', 'Next row');
      controls.append(prev, button(cells ? 'Reset' : 'Trace', () => project(game)), next);
      hud.append(controls, el('div', 'Row ' + row + ' / ' + plan.rows.length));
    } else hud.append(el('small', '[   Row ' + row + '   ] · J → Statues'));
    for (const [symbol, key] of Object.entries(plan.palette))
      hud.append(el('small', symbol + ' · ' + D.items[key].name + ' × ' + remaining[key]));
  }
  function stepPlan(game, delta) {
    if (pinned !== game.state.statues) return;
    row = Math.max(1, Math.min(D.statues[pinned].rows.length, row + delta));
    showPlan(game);
  }
  function finishedPlans(count) {
    if (!count) return;
    const archive = el('details', undefined, 'statue-archive');
    archive.append(el('summary', 'Finished plans · ' + count));
    paragraph('Build these again for fun. The crew earns each reward once.', archive);
    const list = el('div', undefined, 'grid');
    for (const plan of D.statues.slice(0, count)) {
      const card = el('article', undefined, 'card');
      card.append(el('strong', plan.name), grid(plan));
      for (const [symbol, key] of Object.entries(plan.palette))
        paragraph(symbol + ' · ' + plan.cost[key] + ' × ' + D.items[key].name, card);
      list.append(card);
    }
    archive.append(list);
    content.append(archive);
  }
  function statues(game) {
    const s = game.state;
    const index = s.statues, plan = D.statues[index];
    const pending = s.quest.nextMiniature;
    if (pending < index) {
      const prize = D.statues[pending].reward;
      const claim = button('', () => act({ op: 'claimMiniature' }, () => audio.effect('craft')), 'primary');
      claim.append(icon(prize), el('strong', 'Collect ' + D.items[prize].name + ' · +' + D.items[prize].quality + ' comfort'));
      content.append(claim);
    }
    if (!plan) {
      content.append(el('h3', 'Every statue complete!'));
      paragraph('The crew has finished all ' + index + ' designs. You can take the blocks back. New plans will appear here when available.');
      return finishedPlans(index);
    }
    const split = el('div', undefined, 'statue-plan'), copy = el('div');
    copy.append(el('span', 'CREW BUILD ' + (index + 1) + ' / ' + D.statues.length, 'eyebrow'), el('h3', plan.name));
    paragraph('Build upright on any chart, one block thick. Start at row 1 and count left to right. One square per block. Use dirt as temporary steps or as a wall behind your work.', copy);
    for (const [symbol, key] of Object.entries(plan.palette)) {
      const line = el('div', undefined, 'statue-material');
      line.append(icon(key), el('strong', symbol + ' · ' + plan.cost[key] + ' × ' + D.items[key].name),
        el('small', (s.inventory[key] || 0) + ' in pack'));
      if (D.recipes.some(r => r.out === key)) line.append(button('Recipe', () => recipe(key)));
      copy.append(line);
    }
    const pin = button(pinned === index ? 'Unpin plan' : 'Pin plan while building', () => {
      pinned = pinned === index ? null : index;
      row = 1;
      pin.textContent = pinned === null ? 'Pin plan while building' : 'Unpin plan';
      showPlan(game);
    }, 'primary');
    copy.append(pin);
    const start = plan.cells.find(c => c.y === 0);
    paragraph('Start with ' + D.items[start.key].name + ' at row 1, column ' + (start.x + 1) +
      (isTouch() ? '. Face that block and tap Trace. Use − and + for rows.' : '. Face that block and press V to trace. Use [ and ] for rows.') +
      ' ✓ means filled and ! means blocked. Light a flare in Chart to call friends.', copy);
    const preview = el('div');
    preview.append(grid(plan), el('strong', plan.rows[0].length + ' wide × ' + plan.rows.length + ' tall'));
    const reward = el('div', undefined, 'statue-material');
    reward.append(icon(plan.reward), el('span', D.items[plan.reward].name));
    preview.append(reward);
    split.append(preview, copy);
    content.append(split);
    paragraph('Only player-placed blocks count. Everyone on the crew when the last block goes in earns a miniature, even offline or without building. Later arrivals start with the next plan. Collect here and dismantle whenever you like.');
    finishedPlans(index);
  }
  function camp(s) {
    const life = s.campLife;
    content.append(el('h3', 'Camp residents'));
    paragraph('Press E to talk or collect. Workers store up to ' + H.capacity +
      ' items each, even while you’re away. Daily orders change at midnight UTC.');
    const grid = el('div', undefined, 'grid residents');
    for (const [id, role] of Object.entries(H.residents)) {
      const person = life.people.find(p => p.role === id);
      const card = el('article', undefined, 'card'), title = el('h3');
      title.append(icon(role.icon), el('span', role.name));
      card.append(title);
      if (!person) {
        const requirement = id === 'gardener' ? ' · Garden bed' : id === 'fisher' ? ' · 4 open water squares' : '';
        const eligible = s.base && s.homeComfort.points >= (role.level - 1) * window.EWGame.comfortStep &&
          (!role.pool || life.stock[id].rate);
        paragraph(eligible ? 'Clear two blocks of headroom over a flat floor near the pennant.' :
          'Requires a pennant · Level ' + role.level + requirement, card);
        paragraph(role.help, card);
      } else {
        card.classList.add('settled');
        paragraph('At ' + person.x + ', ' + person.y + ', ' + person.z, card);
        if (role.orders) order(s, id, card, false);
        else paragraph(role.help, card);
        if (role.pool) {
          const { count, minutes, rate } = life.stock[id];
          card.append(el('strong', count + '/' + H.capacity + ' ready · ' + rate + '/hr'));
          paragraph((id === 'gardener' ? life.beds + ' beds · ' : '') +
            (minutes ? 'Next in ' + minutes + ' min' : 'Basket full'), card);
        }
      }
      grid.append(card);
    }
    content.append(grid, el('h3', 'Echo the tide'));
    paragraph('Press E at a music furnishing in your base, such as Shell wind chimes. Echo five notes by sight or sound. ' +
      (s.homestead.concert >= s.utcDay ? '✓ Today’s prize collected.' : 'Today’s prize · ' + supplies(H.concertReward)));
    content.append(el('h3', 'Building guide'));
  }
  function talk(s, role) {
    content.append(el('h3', H.residents[role].name));
    if (role !== 'builder') {
      paragraph('Can you bring these before midnight UTC? Keep facing me when you deliver.');
      order(s, role, content, true);
      return;
    }
    const { designs, building } = H.advice(s.homeComfort, s.inventory);
    if (!designs.length && !building.length) {
      paragraph('This is a very nice base!');
      return;
    }
    if (window.EWGame.campBonuses(s.homeComfort.points, s.quest).level === window.EWGame.levelCap(s.quest))
      paragraph('You’ve reached your current level cap. Extra comfort still counts toward your score.');
    paragraph('These additions will raise your comfort score. Build within 24 blocks of the pennant and 14 levels of the landing. Each new design scores once.');
    for (const tip of building) paragraph(tip);
    if (!designs.length) return;
    content.append(el('h3', designs.length + ' new designs · minimum comfort gain'));
    const grid = el('div', undefined, 'grid');
    for (const id of designs) {
      const item = D.items[id], owned = s.inventory[id];
      const b = button('', () => owned ? act({ op: 'assign', slot: s.selected, item: id }, closePanel) : recipe(id), 'route-choice');
      const station = D.recipes.find(r => r.out === id)?.station;
      const hint = owned ? 'Use slot ' + (s.selected + 1) : (station ? D.items[station].name : 'Hand craft') + ' →';
      b.append(icon(id), el('strong', item.name), el('small', '+' + item.quality + ' · ' + hint));
      grid.append(b);
    }
    content.append(grid);
  }
  function angling(s, myNumber, mining = false) {
    if (mining) {
      const { today, yesterday, paid } = s.prospecting;
      const wins = Object.values(yesterday).filter(r => r.number === myNumber).length;
      content.append(el('div', Object.keys(s.homestead.stones).length + '/' + Object.keys(D.descent.stones).length + ' rare stones', 'metric'));
      paragraph('In the Prism Hollows, aim at a gold-veined geode between two lamps and hold Mine with a pickaxe. A geode reforms after 45 seconds. Gold dots are ready, grey dots are resting.');
      const prize = el('article', undefined, 'card prize');
      prize.append(icon('crystal'), el('strong', paid ? '✓ Yesterday’s prizes collected' : wins ?
        'Collect ' + wins + ' before midnight UTC' : 'Daily mining contest'));
      paragraph('Largest stone of each type wins at midnight UTC. First find wins a tie. Next day, use the gold assay counter beside the entrance at 3, 145 for ' + supplies(D.descent.reward) + ' per win.', prize);
      content.append(prize);
      return records(Object.keys(D.descent.stones), s.homestead.stones, today, yesterday, myNumber, true);
    }
    const { today, yesterday, paid, judge } = s.angling;
    const { species, castSeconds } = D.provisions;
    const log = s.homestead.catches, count = Object.keys(log).length;
    const wins = Object.values(yesterday).filter(r => r.number === myNumber).length;
    const shoal = Math.hypot(judge.x - s.eventSite[0], judge.z - s.eventSite[1]) < window.EWWorld.realms.eventRadius;
    content.append(el('div', count + '/' + species.length + ' species · ' + castSeconds(count) + ' s per cast', 'metric'));
    paragraph('Select a rod, face open water from a low shore and press E. Stay close. Each set of three species shortens your cast by a second, down to three. Find any ' + D.provisions.pearlThreshold + ' species for a pearl every second catch.');
    const prize = el('article', undefined, 'card prize');
    prize.append(icon('pearl'), el('strong', paid ? '✓ Yesterday’s prizes collected' : wins ?
      'Collect ' + wins + (wins === 1 ? ' prize' : ' prizes') + ' before midnight UTC' : 'Daily fishing contest'));
    paragraph('Longest rod catch per species wins at midnight UTC. First catch wins a tie. Next day, press E at Maris on ' +
      (shoal ? 'Starfall Shoal' : 'the starter beach') + ' (' + judge.x + ', ' + judge.y + ', ' + judge.z +
      ') for ' + supplies(H.recordReward) + ' per win.', prize);
    content.append(prize);
    records(species, log, today, yesterday, myNumber, false);
  }
  function records(species, log, today, yesterday, myNumber, mining) {
    const { specialties, size } = D.provisions;
    const table = el('table', undefined, 'angling');
    const head = table.createTHead().insertRow();
    for (const title of [mining ? 'Stone & cave' : 'Species & water', 'Your best', 'Today', 'Yesterday']) head.append(el('th', title));
    const body = table.createTBody();
    for (const id of species) {
      const row = body.insertRow(), name = row.insertCell();
      const realm = mining ? Object.keys(D.descent.pools).find(key => D.descent.pools[key].includes(id)) :
        Object.keys(specialties).find(key => specialties[key] === id);
      const clue = realm ? window.EWWorld.realms.names[realm] :
        id === 'fish' ? 'Any water' : id === 'lagoonDarter' ? 'Shallows' : 'Depth 6+';
      name.append(icon(id), el('strong', D.items[id].name), el('small', clue));
      row.insertCell().textContent = log[id] ? size(log[id]) : '—';
      for (const record of [today[id], yesterday[id]]) {
        const cell = row.insertCell();
        if (!record) cell.textContent = '—';
        else {
          if (record.number === myNumber) cell.className = 'leading';
          cell.append(el('strong', size(record.mm)), el('small', record.number === myNumber ? 'You' : record.name));
        }
      }
    }
    content.append(table);
  }
  function concert(s, tune) {
    const keys = el('div', undefined, 'melody-keys');
    const line = el('h3', 'Ready to listen?');
    line.setAttribute('aria-live', 'polite');
    const answer = [];
    const ring = i => audio.tone([261.63, 329.63, 392, 440][i], .45);
    const replay = button('Play tune', () => {
      replay.disabled = true;
      answer.length = 0;
      let beat = 0;
      function play() {
        if (!keys.isConnected || !keys.closest('dialog[open]')) return;
        if (beat === tune.length) {
          line.textContent = 'Your turn · repeat the five notes';
          replay.disabled = false;
          replay.textContent = 'Hear it again';
          for (const key of keys.children) key.disabled = false;
          return;
        }
        const i = tune[beat++], key = keys.children[i];
        for (const k of keys.children) k.disabled = true;
        key.classList.add('ringing');
        line.textContent = 'Note ' + beat + ' · ' + H.notes[i];
        ring(i);
        setTimeout(() => key.classList.remove('ringing'), 390);
        setTimeout(play, 600);
      }
      play();
    }, 'primary');
    H.notes.forEach((name, i) => {
      const key = button(name, () => {
        answer.push(i);
        ring(i);
        line.textContent = answer.map(n => H.notes[n]).join('  ·  ');
        if (answer.length < tune.length) return;
        for (const k of keys.children) k.disabled = true;
        act({ op: 'playMelody', notes: [...answer] }, result => {
          line.textContent = result.message;
          replay.hidden = true;
          audio.effect('craft');
        });
        if (answer.some((n, j) => n !== tune[j])) line.textContent += ' · Try again!';
      });
      key.disabled = true;
      keys.append(key);
    });
    paragraph('Watch the keys light up, then click them in the same order. You can replay the tune as often as you like.');
    paragraph(s.homestead.concert >= s.utcDay ? 'Practice round · Prize collected today.' :
      'First win today · ' + supplies(H.concertReward));
    content.append(line, keys, replay);
  }
  function celebrate({ id, mm, previous, statue }) {
    document.getElementById('recordFlash')?.remove();
    const burst = el('div');
    burst.id = 'recordFlash';
    burst.setAttribute('role', 'status');
    burst.append(icon(id), el('span', statue ? '★ CREW BUILD COMPLETE ★' : '★ NEW DAILY RECORD ★', 'eyebrow'),
      el('strong', statue ? statue.name : D.items[id].name + ' · ' + D.provisions.size(mm)),
      el('small', statue ? 'J → Statues · Collect your miniature' : previous ? 'Previous lead · ' + D.provisions.size(previous) : 'First of the day'));
    for (let i = 0; i < 20; i++) {
      const spark = el('i');
      spark.style.setProperty('--angle', i * 18 + 'deg');
      burst.append(spark);
    }
    const panel = document.getElementById('panel');
    (panel.open ? panel : document.getElementById('hud')).append(burst);
    burst.addEventListener('animationend', e => { if (e.target === burst) burst.remove(); });
    [523, 659, 784, 1047].forEach((f, n) => setTimeout(() => audio.tone(f, .5), n * 105));
  }
  return { project, statues, showPlan, stepPlan, camp, talk, angling, concert, celebrate };
}
