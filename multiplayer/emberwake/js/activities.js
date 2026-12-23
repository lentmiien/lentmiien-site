const H = window.EWHomestead, D = window.EWData;
const supplies = items => Object.entries(items).map(([id, n]) => n + ' × ' + D.items[id].name).join(' · ');

export function activityPages({ content, el, button, icon, paragraph, recipe, act, audio, closePanel }) {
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
  function angling(s, myNumber) {
    const { today, yesterday, paid, judge } = s.angling;
    const { species, castSeconds, specialties, size } = D.provisions;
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
    const table = el('table', undefined, 'angling');
    const head = table.createTHead().insertRow();
    for (const title of ['Species & water', 'Your best', 'Today', 'Yesterday']) head.append(el('th', title));
    const body = table.createTBody();
    for (const id of species) {
      const row = body.insertRow(), name = row.insertCell();
      const realm = Object.keys(specialties).find(key => specialties[key] === id);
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
  function celebrate({ id, mm, previous }) {
    document.getElementById('recordFlash')?.remove();
    const burst = el('div');
    burst.id = 'recordFlash';
    burst.setAttribute('role', 'status');
    burst.append(icon(id), el('span', '★ NEW DAILY RECORD ★', 'eyebrow'),
      el('strong', D.items[id].name + ' · ' + D.provisions.size(mm)),
      el('small', previous ? 'Previous lead · ' + D.provisions.size(previous) : 'First of the day'));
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
  return { camp, talk, angling, concert, celebrate };
}
