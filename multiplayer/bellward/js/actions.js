import './training.js';

const el = (id) => document.getElementById(id);
const digits = '1234567890';

// The reference sheet in the design book uses the same paths as the field bar.
const blade = 'M3 21 7 17M3 14l7 7M6 15 14 4l4-1-1 5-8 10';
const shield = 'M8 3 15 6v6q0 5-7 9-7-4-7-9V6z';
const rise = ' M19 22V12m-4 4 4-4 4 4';
const fall = ' M19 12v10m-4-4 4 4 4-4';
export const statusGlyphs = {
  guard: 'M12 2 21 6v6q0 5-9 10-9-5-9-10V6z M7 11l4 4 6-7',
  haste: 'M3 6l6 6-6 6m6-12 6 6-6 6m6-12 6 6-6 6',
  attackUp: blade + rise,
  attackDown: blade + fall,
  defenseUp: shield + rise,
  defenseDown: shield + fall,
  poison: 'M7 16a8 8 0 1 1 10 0v5H7zM10 18v3m4-3v3M7 9l3 2-2 1zM17 9l-3 2 2 1z',
  ward: 'M12 2 21 6v6q0 5-9 10-9-5-9-10V6zM8 15Q6 8 16 7q1 9-8 8l5-5',
  regeneration: 'M5 8a8 8 0 1 1 0 8M2 4l3 4 4-3M12 8v8m-4-4h8',
  slow: 'M5 3h14M5 21h14M7 3v5l10 8v5M17 3v5L7 16v5M8 18h8',
  silence: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m-6 0 6-6',
  root: 'M12 2v13M7 5l5 5 5-5M2 14h20M5 21l3-4 4-2 4 2 3 4M12 15v7',
  blind: 'M3 3l18 18M4 15l-2-3q3-5 8-6M14 6q5 1 8 6l-3 4M7 17q4 3 9 1M10 10a3 3 0 0 0 4 4',
  bitterleaf: 'M8 2h8v3H8zM9 5v4a7 7 0 1 0 6 0V5M9 18q-1-6 6-6 0 7-6 6l4-4'
};

// One glyph per art, used by the tree, the key editor and the field bar.
const strokes = {
  ...statusGlyphs,
  Bulwark: 'M12 2 21 5v6q0 6-9 11-9-5-9-11V5z M12 5v13 M7 10h10',
  Cantor: 'M5 16h14l-2-3V9a5 5 0 0 0-10 0v4z M10 19q2 4 4 0 M12 2v2 M2 7v5 M22 7v5',
  Kestrel: 'M6 2Q21 1 22 17L6 2 M2 22 20 4 M14 4h6v6 M2 16v6h6',
  Cinder: 'M9 21C1 19 3 10 8 7q-1 5 2 5C14 10 9 5 14 2q0 4 4 8c5 6 1 10-3 11q2-4-3-7 1 3-3 7Z',
  Dancer: 'M2 18Q10 18 19 3l2 5-9 9-5 2z M4 13Q9 12 13 5 M13 21l9-8',
  Gleaner: 'M4 22 17 9 M12 10l2-5 8-3-3 8-5 2 M8 12l4 4 M5 17l-3-3 M7 19l3 3',
  shelter: 'M2 13a10 10 0 1 1 20 0 M5 13a7 7 0 1 1 14 0 M4 20v-4m8 4v-6m8 6v-4 M1 21h22',
  bellRush: 'M2 7h6M4 12h6M1 17h7 M11 3l10 9-10 9 4-9z',
  daybreak: 'M2 17h20M6 15a6 6 0 0 1 12 0M12 2v4M3 6l3 3m15-3-3 3 M6 21h12',
  undertone: 'M2 12h3l3-6 3 14 3-17 3 11 2-5 3 3M3 20h4m10 0h4',
  fellingShot: 'M2 22 20 4M11 4h9v9 M4 5l8 7m-1 3 8 6M2 12h3m7 6v4',
  tailwind: 'M2 8h13c5 0 5-6 0-5 M2 12h17q5 0 3-5M5 16h10c6 0 2 8-2 4',
  whiteCoal: 'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  coldAsh: 'M12 2v20M3 7l18 10M3 17 21 7 M9 4l3 3 3-3M9 20l3-3 3 3 M5 10l2-4M5 14l2 4M19 10l-2-4M19 14l-2 4',
  crossStep: 'M3 20 20 3M4 3l17 17 M14 3h6v6 M4 9V3h6M3 16l5 5m8 0 5-5',
  ringDance: 'M12 2a10 10 0 1 1-10 10 M12 6a6 6 0 1 1-6 6M10 2l2 4-5 1 M2 4l2-2',
  thresh: 'M2 18Q17 17 20 3l2 8Q15 22 2 18zM4 8l14 14',
  greenRain: 'M12 22V10M12 16Q1 16 2 5q10 1 10 11 M12 12Q12 3 22 2q1 8-10 10 M18 16v5M22 13v4',
  citadel: 'M3 4h4v4h3V4h4v4h3V4h4v7q0 6-9 11-9-5-9-11zM12 12v7M8 14h8',
  highChorus: 'M5 17a3 2 0 1 0 3 2V6l12-3v13a3 2 0 1 1-3-2h3M8 10l12-3M3 6v6M0 9h6',
  galeArrow: 'M3 21 20 4M12 4h8v8M2 15l6-6m1 13 6-6M2 8l4-4m10 18 5-5',
  starfall: 'M9 9l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM9 5l3-3m1 8 8-8m-6 11 7-7m-4 10 4-4',
  bladeReel: 'M2 13Q4 1 16 3l-5 3q-5 1-9 7zM22 11Q20 23 8 21l5-3q5-1 9-7zM4 21 20 3M7 12l5 5',
  deepFurrow: 'M12 2l4 6-4 4-4-4zM12 12v10M3 10l3 6 6 3 6-3 3-6M2 16l5 5m10 0 5-5',
  updraft: 'M3 19Q13 21 12 4M5 10l7-7 7 7M17 21q4-2 4-7M3 15q4 1 5-3',
  lampguard: 'M3 6l9-4 9 4v6q0 6-9 10-9-4-9-10zM12 6q8 11 0 11T12 6z',
  tonic: 'M8 2h8v3H8zM9 5v4a7 7 0 1 0 6 0V5M6 13q3-2 6 0t6 0M12 15v4m-2-2h4',
  ether: 'M8 2h8v3H8zM9 5v4l-5 9q-1 3 2 3h12q3 0 2-3l-5-9V5M7 14q3-2 5 0t5 0M12 16l-1 2h2',
  target: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0 M11 12h2',
  lock: 'M5 10h14v11H5z M8 10V6a4 4 0 0 1 8 0v4 M12 14v3',
  assess: 'M2 12Q12-3 22 12 12 27 2 12z M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  loot: 'M3 11V8Q3 4 7 4h10q4 0 4 4v12H3zM3 11h7m4 0h7 M10 9h4v5h-4zM7 5v14m10 0V5',
  map: 'M2 6l6-3 8 3 6-3v15l-6 3-8-3-6 3zM8 3v15m8-12v15M10 9l4 4m-4 0 4-4',
  journal: 'M5 4q0-2 3-2h12v17H8q-6 0-3 3h14 M5 4v17M9 3v16m3-12h5m-5 4h4',
  gear: 'M9 6V3h6v3M4 10q0-4 4-4h8q4 0 4 4v11H4zM4 12h16M10 11h4v4h-4zM8 18h8',
  stats: 'M4 20v-7h3v7H4zm7 0V8h3v12h-3zm7 0V3h3v17h-3z',
  attack: 'M4 20 9 15M5 12l7 7M8 13 17 3h4v4L11 16M3 18l3 3',
  use: 'M7 11V6a1.5 1.5 0 0 1 3 0v5-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v8l-3 6H9L3 14q-1-4 4-1z',
  empty: 'M6 12h12M12 6v12'
};

export function glyph(key) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'glyph');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', strokes[key] || strokes.empty);
  svg.append(path);
  return svg;
}

export function artInfo(art) {
  return [
    art.mp + ' MP',
    art.damage && art.damage + ' ' + (art.element || 'neutral') + ' damage',
    art.effect.replace(/\.$/, ''),
    art.seconds + 's recast'
  ]
    .filter(Boolean)
    .join(' · ');
}

export function actionsFor(catalog, rules, p) {
  const entries = rules.abilities(p.job, p.kit.first).map((a) => [
    a.id,
    {
      name: a.name,
      icon: a.id === 'skill' ? p.job : a.id,
      locked: a.at > p.level,
      at: a.at,
      mp: a.mp,
      help: artInfo(a)
    }
  ]);
  for (const [id, name] of Object.entries(catalog.shortcuts)) {
    entries.push([id, { name, icon: id, help: catalog.medicines[id]?.effect || name }]);
  }
  return Object.fromEntries(entries);
}

export function hotbar(catalog, shortcut, switchSet) {
  const rules = globalThis.BellwardTraining(catalog);
  const keys = Array.from(digits, (digit, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.key = digit;
    const badge = document.createElement('kbd');
    badge.textContent = digit;
    const count = document.createElement('span');
    count.className = 'count';
    const label = document.createElement('span');
    label.className = 'slot-label';
    const icon = document.createElement('span');
    icon.className = 'slot-icon';
    button.append(badge, icon, count, label);
    button.onclick = () => shortcut(i);
    el('slots').append(button);
    return { button, icon, label, count, digit };
  });
  el('previous-set').onclick = () => switchSet(-1);
  el('next-set').onclick = () => switchSet(1);
  let previous;
  return (p, locked) => {
    const { kit, cooldowns } = p;
    const selected = kit.sets[kit.index];
    const token = JSON.stringify([
      p.job,
      kit.index,
      selected,
      p.level,
      p.mp,
      Object.values(catalog.medicines).map(({ item }) => p.bag[item]),
      p.tonicWait,
      cooldowns,
      locked
    ]);
    if (token === previous) return;
    previous = token;
    const choices = actionsFor(catalog, rules, p);
    el('set-name').textContent = 'Set ' + (kit.index + 1) + ' / ' + kit.sets.length;
    for (const [i, id] of selected.entries()) {
      const { button, icon, label, count, digit } = keys[i];
      const choice = choices[id];
      const title = choice?.name ?? 'Assign';
      const cooldown = id === 'tonic' ? p.tonicWait : cooldowns[id] || 0;
      button.title = choice ? title + (choice.help !== title ? ' · ' + choice.help : '') : 'Assign key ' + digit;
      const low = !!choice?.mp && p.mp < choice.mp;
      const cost = choice?.mp ? ' · ' + choice.mp + ' MP' + (low ? ' · Not enough MP' : '') : '';
      button.setAttribute('aria-label', digit + ' · ' + title + cost + (cooldown ? ' · ' + cooldown + 's' : ''));
      if (button.dataset.binding !== id || button.dataset.icon !== choice?.icon) {
        button.dataset.binding = id;
        button.dataset.icon = choice?.icon || '';
        icon.replaceChildren(glyph(choice?.icon));
        label.textContent = choice?.name ?? '';
      }
      button.classList.toggle('ability', !!choice?.at);
      button.classList.toggle('low-mp', low);
      button.classList.toggle('recharging', !!cooldown);
      button.classList.toggle('locked', id === 'lock' && locked);
      const medicine = catalog.medicines[id];
      count.textContent = cooldown ? cooldown + 's' : medicine ? p.bag[medicine.item] || 0 : choice?.mp || '';
    }
  };
}

export function fullScreen(notify) {
  const button = el('fullscreen');
  let fallback = false;
  function update() {
    const on = !!document.fullscreenElement || fallback;
    const label = on ? 'Exit full screen' : 'Enter full screen';
    document.body.classList.toggle('immersive', on);
    button.setAttribute('aria-pressed', String(on));
    button.setAttribute('aria-label', label);
    button.title = label + ' (Z)';
  }
  function focusGame() {
    fallback = true;
    notify('Full screen is unavailable here. Site controls hidden. Press Z to restore.');
  }
  button.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (fallback) fallback = false;
      else if (!document.fullscreenEnabled) focusGame();
      else await document.documentElement.requestFullscreen();
    } catch {
      if (!document.fullscreenElement) focusGame();
      else notify('Press Escape to exit full screen.');
    }
    update();
  };
  document.addEventListener('fullscreenchange', update);
  document.addEventListener('keydown', (e) => {
    if (fallback && e.code === 'Escape' && !el('kit').open) {
      fallback = false;
      update();
    }
  });
}
