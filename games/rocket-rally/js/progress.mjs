import { STAGES } from './stages.mjs';
import { CARS } from './cars.mjs';
import { POWERS, COSTS } from './powers.mjs';

export const SAVE_KEY = 'rocket-rally.v1';
const limit = Number.MAX_SAFE_INTEGER;
const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;

export function selected(options, id, points) {
  return options.find(item => item.id === id && points >= item.unlock) ?? options[0];
}

export function availableStars(data) {
  let stars = data.stars;
  for (const level of Object.values(data.levels)) {
    for (let i = 0; i < level; i++) stars -= COSTS[i];
  }
  return stars;
}

function profile(raw, paints) {
  const points = count(raw?.points);
  const stars = count(raw?.stars);
  const data = {
    points, stars, runs: count(raw?.runs),
    stage: selected(STAGES, raw?.stage, points).id,
    car: selected(CARS, raw?.car, points).id,
    paint: paints.includes(raw?.paint) ? raw.paint : paints[0],
    records: {}, levels: {},
  };
  for (const { id } of STAGES) {
    const record = raw?.records?.[id];
    data.records[id] = {
      points: Math.min(points, count(record?.points)),
      stars: Math.min(stars, count(record?.stars)),
    };
  }
  for (const key of Object.keys(POWERS)) {
    const level = count(raw?.levels?.[key]);
    data.levels[key] = level <= COSTS.length ? level : 0;
    if (availableStars(data) < 0) data.levels[key] = 0;
  }
  return data;
}

export class Progress {
  constructor(paints, storage = () => window.localStorage) {
    this.paints = paints;
    this.storage = storage;
    this.persistent = true;
    this.data = profile(null, paints);
    this.refresh();
  }

  refresh() {
    if (!this.persistent) return;
    let text;
    try {
      text = this.storage().getItem(SAVE_KEY);
    } catch {
      this.persistent = false;
      return;
    }
    let raw;
    try {
      if (text && text.length <= 4096) raw = JSON.parse(text);
    } catch {
      // A corrupt save should behave like a new player.
    }
    this.data = profile(raw, this.paints);
  }

  save() {
    if (!this.persistent) return;
    try {
      this.storage().setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // Continue this session in memory if storage is blocked or full.
      this.persistent = false;
    }
  }

  choose(kind, value) {
    this.refresh();
    const data = this.data;
    if (kind === 'paint') {
      if (!this.paints.includes(value)) return false;
    } else {
      const options = kind === 'car' ? CARS : kind === 'stage' ? STAGES : null;
      if (!options || selected(options, value, data.points).id !== value) return false;
    }
    data[kind] = value;
    this.save();
    return true;
  }

  upgrade(key) {
    this.refresh();
    if (!Object.hasOwn(POWERS, key)) return false;
    const cost = COSTS[this.data.levels[key]];
    if (!cost || availableStars(this.data) < cost) return false;
    this.data.levels[key]++;
    this.save();
    return true;
  }

  start() {
    this.refresh();
    this.startPoints = this.data.points;
    this.savedScore = this.savedStars = 0;
    this.data.runs = Math.min(limit, this.data.runs + 1);
    this.save();
  }

  // Save only the gains since the previous checkpoint, even after repeated
  // pauses. Read the latest profile first to retain other tabs' progress.
  checkpoint(game) {
    if (game.score === this.savedScore && game.stars === this.savedStars) return;
    this.refresh();
    const data = this.data;
    data.points = Math.min(limit, data.points + (game.score - this.savedScore));
    data.stars = Math.min(limit, data.stars + (game.stars - this.savedStars));
    this.savedScore = game.score;
    this.savedStars = game.stars;
    const record = data.records[game.stage];
    record.points = Math.max(record.points, game.records.bestPoints);
    record.stars = Math.max(record.stars, game.records.bestStars);
    this.save();
  }

  unlocked() {
    return [...CARS, ...STAGES].filter(item =>
      item.unlock > this.startPoints && item.unlock <= this.data.points);
  }
}
