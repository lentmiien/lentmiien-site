const el = (id) => document.getElementById(id);
const csrf = document.querySelector('meta[name="csrf-token"]').content;
const rows = new Map();
let updating = false;
let revision = 0;
let timer;

el('open-game').onclick = (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  window.open('/bellward/', '_blank', 'noopener,popup,width=1120,height=810');
};

function message(value, failed = false) {
  el('status').hidden = !value;
  el('status').textContent = value;
  el('status').classList.toggle('error', failed);
}

const maintenance = el('maintenance');

function filter() {
  const term = el('search').value.trim().toLowerCase();
  for (const row of rows.values()) row.hidden = !row.dataset.search.includes(term);
}
el('search').oninput = filter;

function display({ players, cap, items, maxMarks, paused, savedAt }) {
  el('mode').textContent = paused ? 'Maintenance · Play closed' : 'World open';
  el('mode').classList.toggle('paused', paused);
  el('saved').textContent = savedAt
    ? 'Last saved ' + new Date(savedAt).toLocaleString()
    : 'Waiting for first save';
  el('open-game').hidden = paused;
  if (maintenance) {
    maintenance.disabled = false;
    maintenance.textContent = paused ? 'Reopen Bellward' : 'Save and pause';
    maintenance.onclick = () => {
      if (!paused && !confirm('Save the world and disconnect everyone until you reopen Bellward?')) return;
      request(
        'maintenance',
        { paused: !paused },
        paused ? 'Bellward reopened.' : 'Saved and disconnected all players.'
      );
    };
  }
  el('empty').hidden = players.length > 0;
  el('count').textContent =
    players.filter((p) => p.online).length + ' / 8 online · ' + players.length + ' saved';
  el('updated').textContent = 'Updated ' + new Date().toLocaleTimeString();
  for (const [id, row] of rows) {
    if (players.some((p) => p.id === id)) continue;
    row.remove();
    rows.delete(id);
  }
  for (const p of players) {
    if (!rows.has(p.id)) {
      const row = el('player').content.firstElementChild.cloneNode(true);
      const gift = row.querySelector('.item');
      for (const { name, item } of items) gift.querySelector('select').add(new Option(name, item));
      gift.querySelector('select').onchange = () => {
        const max = items[gift.querySelector('select').selectedIndex].max;
        gift.elements.amount.max = max;
        if (max === 1) gift.elements.amount.value = 1;
      };
      gift.querySelector('select').onchange();
      row.querySelector('.marks').elements.amount.max = maxMarks;
      rows.set(p.id, row);
      el('players').append(row);
    }
    const row = rows.get(p.id);
    const field = (name) => row.querySelector('.' + name);
    field('presence').classList.toggle('offline', !p.online);
    field('presence').textContent = (p.online ? 'Online' : 'Offline') + (p.self ? ' · You' : '');
    field('alias').textContent = p.alias || 'Courier';
    field('number').textContent = '#' + p.id;
    field('location').textContent = p.area + (p.fighting ? ' · In combat' : '');
    field('job').textContent = p.job + ' · Lv. ' + p.level;
    field('experience').textContent = p.xp + (p.next ? ' / ' + p.next : '') + ' total EXP';
    field('health').textContent = 'HP ' + p.hp + ' / ' + p.maxHp;
    field('magic').textContent = 'MP ' + p.mp + ' / ' + p.maxMp;
    field('details').textContent = [
      p.marks.toLocaleString() + ' marks',
      'Attack ' + p.power,
      'Defense ' + p.defense,
      'Reach ' + p.range + ' m',
      'Potency ' + p.potency,
      'Healing ' + p.healing
    ].join('   ·   ');
    const form = field('level');
    form.hidden = p.level >= cap;
    field('cap').hidden = !form.hidden;
    const select = form.elements.to;
    const who = (p.alias || 'Courier') + ' #' + p.id;
    row.dataset.search = who.toLowerCase();
    row.setAttribute('aria-label', who);
    select.setAttribute('aria-label', 'New ' + p.job + ' level for ' + who);
    form.querySelector('button').setAttribute('aria-label', 'Raise level for ' + who);
    // A live refresh must preserve the selection and keyboard focus.
    const key = p.job + '/' + p.level;
    if (form.dataset.current !== key) {
      form.dataset.current = key;
      select.replaceChildren();
      for (let n = p.level + 1; n <= cap; n++) select.add(new Option('Lv. ' + n, n));
    }
    const target = { visit: p.visit, job: p.job, from: p.level };
    form.onsubmit = (event) => {
      event.preventDefault();
      const to = Number(select.value);
      request('level', { ...target, to }, who + ' · ' + p.job + ' raised to level ' + to + '.');
    };
    for (const action of ['marks', 'item']) {
      field(action).onsubmit = (event) => {
        event.preventDefault();
        const { amount } = event.currentTarget.elements;
        const item = event.currentTarget.querySelector('select');
        const gift = { ...target, amount: Number(amount.value) };
        if (item) gift.item = item.value;
        const label = item ? item.selectedOptions[0].text : 'marks';
        request(action, gift, who + ' received ' + gift.amount + ' ' + label + '.');
      };
    }
    if (field('reset'))
      field('reset').onclick = () => {
        if (
          confirm(
            'Restart ' +
              who +
              '? This permanently clears all jobs, quests, items, marks, name and pending loot claims.'
          )
        )
          request('reset', { ...target, confirm: true }, who + ' restarted at level 1.');
      };
  }
  filter();
}

async function request(action = 'players', change, success) {
  if (updating || (!change && document.hidden)) return;
  clearTimeout(timer);
  const current = ++revision;
  updating = !!change;
  if (change) {
    el('players').inert = true;
    if (maintenance) maintenance.disabled = true;
    message('Saving…');
  }
  try {
    const options = { cache: 'no-store', signal: AbortSignal.timeout(6000) };
    if (change)
      Object.assign(options, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
        body: JSON.stringify(change)
      });
    const res = await fetch('/bellward/admin/' + action, options);
    if (current !== revision) return;
    if ([401, 403].includes(res.status)) {
      el('players').replaceChildren();
      rows.clear();
      el('count').textContent = el('mode').textContent = 'Unavailable';
      if (maintenance) maintenance.disabled = true;
      el('updated').textContent = '';
      el('empty').hidden = el('refresh').hidden = true;
      message('Playtest access is unavailable. Check your session and reload this page.', true);
      document.onvisibilitychange = null;
      return;
    }
    if (res.ok) {
      const state = await res.json();
      if (current !== revision) return;
      display(state);
      if (change) message(success);
    } else if (change && [404, 409].includes(res.status)) {
      message(
        action === 'item' && res.status === 409
          ? 'Check for duplicate equipment, available space or a changed job.'
          : 'The courier changed. Review the updated list.',
        true
      );
    } else throw new Error('Request failed');
  } catch {
    if (current !== revision) return;
    el('updated').textContent = 'Update interrupted';
    el('mode').textContent = 'World status unavailable';
    if (maintenance) maintenance.disabled = true;
    if (change)
      message(
        'Save unconfirmed. Check the latest state before repeating an edit or stopping the server.',
        true
      );
  } finally {
    if (current === revision) {
      updating = false;
      el('players').inert = false;
      if (!el('refresh').hidden && !document.hidden) timer = setTimeout(() => request(), change ? 600 : 3000);
    }
  }
}

el('refresh').onclick = () => request();
document.onvisibilitychange = () => (document.hidden ? clearTimeout(timer) : request());
request();
