// DOM helpers for the field kit. All player-visible text stays text.
export const el = (id) => document.getElementById(id);
export function text(id, value) {
  if (el(id).textContent !== value) el(id).textContent = value;
}

export function node(tag, className, ...children) {
  const result = document.createElement(tag);
  if (className) result.className = className;
  result.append(...children);
  return result;
}

export function choice(key, enabled, run, ...children) {
  const button = node('button', '', ...children);
  button.type = 'button';
  button.disabled = !enabled;
  button.dataset.choice = key;
  button.onclick = () => run(key);
  return button;
}

export const names = {
  hp: 'Max HP',
  mp: 'Max MP',
  power: 'Attack',
  defense: 'Defense',
  range: 'Reach',
  potency: 'Potency',
  healing: 'Healing',
  resistance: 'Status resist (%)',
  regen: 'Recovery'
};
export function signed(value) {
  return value > 0 ? '+' + value : value < 0 ? '−' + Math.abs(value) : '–';
}

export function describe(stats) {
  return Object.entries(stats)
    .filter(([, n]) => n)
    .map(([stat, value]) => signed(value) + (stat === 'range' ? ' m' : '') + ' ' + names[stat])
    .join(' · ');
}

export function clock(seconds) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}
