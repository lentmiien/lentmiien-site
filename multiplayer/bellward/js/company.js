import { el, node } from './menu.js';

export function courier(p) {
  return '#' + p.id + ' ' + (p.alias || p.job);
}

function gauge(label, value, max) {
  const stat = node('span', 'companion-' + label.toLowerCase(), label + ' ' + value);
  stat.style.setProperty('--filled', (100 * value) / max + '%');
  stat.setAttribute('aria-label', label + ' ' + value + ' of ' + max);
  if (label === 'HP' && value * 3 <= max) stat.classList.add('wounded');
  return stat;
}

export function companyPanel(catalog) {
  const panel = el('companions');
  let last;
  return ({ party, me }) => {
    const local = party.filter((a) => a.id !== me.id && a.zone === me.zone && a.x !== undefined);
    // Movement updates arrive several times a second. Rebuild only on
    // membership or vital changes, never on position alone.
    const key = JSON.stringify(local.map((a) => [a.id, a.alias, a.job, a.hp, a.maxHp, a.mp, a.maxMp]));
    if (last !== key) {
      last = key;
      panel.hidden = !local.length;
      panel.replaceChildren(
        ...local.map((a) => {
          const row = node(
            'div',
            'companion',
            node('bdi', '', courier(a)),
            gauge('HP', a.hp, a.maxHp),
            gauge('MP', a.mp, a.maxMp)
          );
          row.title = courier(a) + ' · HP ' + a.hp + '/' + a.maxHp + ' · MP ' + a.mp + '/' + a.maxMp;
          return row;
        })
      );
    }
    if (el('company-page').hidden || !el('kit').open) return;
    const lines = party
      .map((a) =>
        [
          (a.id === me.id ? 'You · ' : '') + '#' + a.id + (a.alias ? ' ' + a.alias : ''),
          a.job + ' Lv. ' + a.level,
          a.hp + ' HP',
          a.mp !== undefined && a.mp + ' MP',
          catalog.zones[a.zone].name
        ]
          .filter(Boolean)
          .join(' · ')
      )
      .join('\n');
    if (el('roster').textContent !== lines) el('roster').textContent = lines;
  };
}
