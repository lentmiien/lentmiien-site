import { glyph } from './actions.js';
import { el, node } from './menu.js';

const descriptions = {
  guard: (n) => 'Guard · block ' + n + ' per hit',
  haste: (n) => 'Haste · ×' + n + ' attack speed',
  attackUp: (n) => 'Attack up · +' + n + ' per swing',
  attackDown: (n) => 'Attack down · −' + n + ' per swing',
  poison: (n) => 'Poison · −' + n + ' HP every 2s',
  ward: (n) => 'Bitterleaf · +' + n + '% status resistance'
};

export function statusLabel({ id, magnitude, seconds }) {
  return descriptions[id](magnitude) + ' · ' + seconds + 's';
}

function badge(effect, compact) {
  const { id, seconds } = effect;
  const harmful = id === 'poison' || id === 'attackDown';
  const label = statusLabel(effect);
  const row = node('span', harmful ? 'harmful' : 'beneficial', glyph(id), compact ? seconds + 's' : label);
  row.title = label;
  row.dataset.effect = id;
  return row;
}

export const statusLine = (effect) => badge(effect, false);

export function statusBar() {
  const bar = el('status-bar');
  let previous;
  return (statuses) => {
    const key = JSON.stringify(statuses);
    if (previous === key) return;
    previous = key;
    bar.hidden = !statuses.length;
    bar.setAttribute('aria-label', 'View stats · ' + statuses.map(statusLabel).join('. '));
    bar.replaceChildren(...statuses.map((s) => badge(s, true)));
  };
}
