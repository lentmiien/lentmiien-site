export const STAGES = [
  { id: 'cove', name: 'Haven Cove', points: 0, sky: '#229ffa', haze: '#c0f6ff' },
  { id: 'candy', name: 'Candy Clouds', points: 0, sky: '#9371ee', haze: '#ffe2eb' },
  { id: 'frost', name: 'Frosty Peaks', points: 50000, sky: '#4878e9', haze: '#c0fff8' },
];
export const PLANES = [
  { id: 'puff', name: 'Kestrel Cub', points: 0 },
  { id: 'bee', name: 'Bumble Bee', points: 15000 },
  { id: 'comet', name: 'Comet Jet', points: 120000 },
];
export const PAINTS = ['#ff443f', '#ffb315', '#06cca3', '#2686ff', '#ac51ff', '#ff518e'];
export const TRAILS = [
  { id: 'sky', name: 'Cloud Puff', colors: ['#ffffff', '#b3faff', '#ffffff'] },
  { id: 'pop', name: 'Berry Pop', colors: ['#ff3c7b', '#ffdfed', '#b741fa'], gems: 3 },
  { id: 'sun', name: 'Sunburst', colors: ['#ff4956', '#ff982d', '#fff544'], gold: 1 },
  { id: 'mint', name: 'Mint Twist', colors: ['#0cf580', '#d1ff6c', '#26ffe3'], gems: 12 },
  { id: 'rainbow', name: 'Rainbow', colors: ['#ff4161', '#ff912a', '#ffea32', '#52f481', '#12deff', '#aa6cff'], gold: 3 },
  { id: 'nova', name: 'Supernova', colors: ['#6532ff', '#06ffff', '#ffffff', '#f741fd', '#422bff'], gems: 21 },
];
export const POWERS = {
  boost: { name: 'Rocket boost', duration: 6 },
  magnet: { name: 'Magnet', duration: 9 },
  double: { name: 'Double points', duration: 8 },
};
export const COSTS = [20, 50, 100, 175, 250];
export const MEDALS = ['No medal', 'Bronze', 'Silver', 'Gold'];
export const SAVE_KEY = 'sky-parade.v1';
const LIMIT = Number.MAX_SAFE_INTEGER;
const bounded = (n, max = LIMIT) => Number.isSafeInteger(n) && n >= 0 && n <= max ? n : 0;
const add = (a, b) => Math.min(LIMIT, a + b);
export const gemCount = bits => bits.toString(2).split('1').length - 1;
export const gems = data => Object.values(data.records).reduce((sum, r) => sum + gemCount(r.gems), 0);
export const balance = data => Object.values(data.levels).reduce((n, level) =>
  n - COSTS.slice(0, level).reduce((sum, cost) => sum + cost, 0), data.stars);

export function unlocked(item, data) {
  if (item.gems) return gems(data) >= item.gems;
  if (item.gold) return Object.values(data.records).filter(r => r.medal === 3).length >= item.gold;
  return data.points >= (item.points ?? 0);
}

export function choices(data) {
  return [...STAGES, ...PLANES, ...TRAILS].filter(item => unlocked(item, data));
}

export function profile(raw) {
  const data = {
    points: bounded(raw?.points), stars: bounded(raw?.stars), flights: bounded(raw?.flights),
    paint: PAINTS.includes(raw?.paint) ? raw.paint : PAINTS[0],
    sound: raw?.sound !== false, levels: {}, records: {},
  };
  for (const key of Object.keys(POWERS)) {
    data.levels[key] = bounded(raw?.levels?.[key], COSTS.length);
    if (balance(data) < 0) data.levels[key] = 0;
  }
  for (const stage of STAGES) {
    const row = unlocked(stage, data) ? raw?.records?.[stage.id] : null;
    data.records[stage.id] = {
      best: bounded(row?.best, data.points), medal: bounded(row?.medal, 3),
      gems: bounded(row?.gems, 127), spins: bounded(row?.spins, 16),
    };
  }
  for (const [key, list] of Object.entries({ stage: STAGES, plane: PLANES, trail: TRAILS })) {
    data[key] = list.find(item => item.id === raw?.[key] && unlocked(item, data))?.id ?? list[0].id;
  }
  return data;
}

export class Progress {
  constructor(storage = () => window.localStorage) {
    this.storage = storage;
    this.persistent = true;
    let text, raw;
    try {
      text = storage().getItem(SAVE_KEY);
    } catch {
      this.persistent = false;
    }
    try {
      if (text && text.length <= 4096) raw = JSON.parse(text);
    } catch {
      // A damaged save starts a new hangar.
    }
    this.data = profile(raw);
  }

  save() {
    if (!this.persistent) return;
    try {
      this.storage().setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      this.persistent = false;
    }
  }

  upgrade(key) {
    if (!Object.hasOwn(POWERS, key)) return false;
    const cost = COSTS[this.data.levels[key]];
    if (!cost || cost > balance(this.data)) return false;
    this.data.levels[key]++;
    this.save();
    return true;
  }

  // Each snapshot is relative to takeoff. Frequent saves and multiple pauses
  // must never grant the same points twice.
  begin() {
    const { points, stars, flights } = this.data;
    this.start = { points, stars, flights, unlocked: choices(this.data) };
  }

  record(flight) {
    const data = this.data;
    data.points = add(this.start.points, flight.score);
    data.stars = add(this.start.stars, flight.stars);
    const row = data.records[data.stage];
    row.gems |= flight.gems;
    row.best = Math.max(row.best, flight.score);
    row.spins = Math.max(row.spins, flight.spins);
    if (flight.finished) {
      data.flights = add(this.start.flights, 1);
      row.medal = Math.max(row.medal, flight.medal);
    }
    this.save();
  }

  prizes() {
    return choices(this.data).filter(item => !this.start.unlocked.includes(item));
  }
}
