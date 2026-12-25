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

function display({ players, cap }) {
  el('empty').hidden = players.length > 0;
  el('count').textContent = players.length + ' / 8 online';
  el('updated').textContent = 'Updated ' + new Date().toLocaleTimeString();
  for (const [visit, row] of rows) {
    if (players.some((p) => p.visit === visit)) continue;
    row.remove();
    rows.delete(visit);
  }
  for (const p of players) {
    if (!rows.has(p.visit)) {
      const row = el('player').content.firstElementChild.cloneNode(true);
      rows.set(p.visit, row);
      el('players').append(row);
    }
    const row = rows.get(p.visit);
    const field = (name) => row.querySelector('.' + name);
    field('alias').textContent = p.alias || 'Courier';
    field('number').textContent = '#' + p.id;
    field('location').textContent = p.area + (p.fighting ? ' · In combat' : '');
    field('job').textContent = p.job + ' · Lv. ' + p.level;
    field('experience').textContent = p.xp + (p.next ? ' / ' + p.next : '') + ' total EXP';
    field('health').textContent = 'HP ' + p.hp + ' / ' + p.maxHp;
    field('magic').textContent = 'MP ' + p.mp + ' / ' + p.maxMp;
    field('details').textContent = [
      'Attack ' + p.power,
      'Defense ' + p.defense,
      'Reach ' + p.range + ' m',
      'Potency ' + p.potency,
      'Healing ' + p.healing
    ].join('   ·   ');
    const form = row.querySelector('form');
    form.hidden = p.level >= cap;
    field('cap').hidden = !form.hidden;
    const select = form.elements.to;
    const who = (p.alias || 'Courier') + ' #' + p.id;
    select.setAttribute('aria-label', 'New ' + p.job + ' level for ' + who);
    form.querySelector('button').setAttribute('aria-label', 'Raise level for ' + who);
    // A live refresh must preserve the selection and keyboard focus.
    const key = p.job + '/' + p.level;
    if (form.dataset.current !== key) {
      form.dataset.current = key;
      select.replaceChildren();
      for (let n = p.level + 1; n <= cap; n++) select.add(new Option('Lv. ' + n, n));
    }
    form.onsubmit = (event) => {
      event.preventDefault();
      const to = Number(select.value);
      request({ visit: p.visit, job: p.job, from: p.level, to }, who);
    };
  }
}

async function request(change, who) {
  if (updating || (!change && document.hidden)) return;
  clearTimeout(timer);
  const current = ++revision;
  updating = !!change;
  if (change) el('players').inert = true;
  try {
    const options = { cache: 'no-store', signal: AbortSignal.timeout(6000) };
    if (change)
      Object.assign(options, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
        body: JSON.stringify(change)
      });
    const res = await fetch('/bellward/admin/' + (change ? 'level' : 'players'), options);
    if (current !== revision) return;
    if ([401, 403, 503].includes(res.status)) {
      el('players').replaceChildren();
      rows.clear();
      el('count').textContent = 'Unavailable';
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
      if (change) message(who + ' · ' + change.job + ' raised to level ' + change.to + '.');
    } else if (change && [404, 409].includes(res.status)) {
      message('The courier left or changed jobs or levels. Review the updated list.', true);
    } else throw new Error('Request failed');
  } catch {
    if (current !== revision) return;
    el('updated').textContent = 'Update interrupted';
    if (change) message('No confirmation received. Check the latest level before trying again.', true);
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
