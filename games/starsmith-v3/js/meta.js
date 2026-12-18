// meta.js — permanent progression + persistence
import { CFG, META_MAP } from "./config.js";

export class Meta {
  constructor() {
    this.levels = {};
    this.stardust = 0;
    this.best = { score: 0, time: 0, level: 0, kills: 0 };
    this.runs = 0;
    this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(CFG.saveKey);
      if (!raw) return;
      const d = JSON.parse(raw);
      this.levels = d.levels || {};
      this.stardust = d.stardust || 0;
      this.best = { ...this.best, ...(d.best || {}) };
      this.runs = d.runs || 0;
    } catch (e) { /* ignore corrupt save */ }
  }

  save() {
    try {
      localStorage.setItem(CFG.saveKey, JSON.stringify({
        levels: this.levels, stardust: this.stardust, best: this.best, runs: this.runs,
      }));
    } catch (e) { /* storage unavailable */ }
  }

  level(id) { return this.levels[id] || 0; }
  maxed(id) { const m = META_MAP[id]; return m ? this.level(id) >= m.maxLevel : true; }
  cost(id) {
    const m = META_MAP[id];
    const rank = this.level(id);
    const baseRank = m.oldCap ? Math.min(rank, m.oldCap - 1) : rank;
    return Math.round(m.baseCost * m.growth ** baseRank) * 2 ** (rank - baseRank);
  }
  canBuy(id) { return !this.maxed(id) && this.stardust >= this.cost(id); }
  buy(id) {
    if (!this.canBuy(id)) return false;
    this.stardust -= this.cost(id);
    this.levels[id] = this.level(id) + 1;
    this.save();
    return true;
  }
  addDust(n) { this.stardust += Math.max(0, Math.floor(n)); }
  recordRun({ score = 0, time = 0, dust = 0, level = 0, kills = 0 } = {}) {
    this.runs += 1;
    this.best.score = Math.max(this.best.score || 0, score);
    this.best.time = Math.max(this.best.time || 0, time);
    this.best.level = Math.max(this.best.level || 0, level);
    this.best.kills = Math.max(this.best.kills || 0, kills);
    this.addDust(dust);
    this.save();
  }
  reset() { this.levels = {}; this.stardust = 0; this.best = { score: 0, time: 0, level: 0, kills: 0 }; this.runs = 0; this.save(); }
}
