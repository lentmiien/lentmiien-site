// build.js — player stats, owned forges, evolutions, and meta bonuses
import { CFG, UPGRADES, UPGRADE_MAP, COMBOS, META_UPGRADES } from "./config.js";

export class Build {
  constructor(metaLevels = {}) {
    this.owned = {};
    this.combosForged = new Set();
    this.metaLevels = metaLevels;
    this.rareBonus = 0;
    this.startAbilities = 0;
    this.startSurges = 0;
    this.orbitSeedMult = 1;
    this.rerolls = 0;
    this.base = this._computeBase(metaLevels);
    this.s = {};
    this.recalc();
  }

  _computeBase(ml) {
    const b = { ...CFG.playerBase };
    let hp = 1, dmg = 1, spd = 1, mag = 1, rate = 1;
    let luck = 0, regen = 0, crit = 0, armor = 0, orbitStart = 0, orbitMult = 1, startAbil = 0, rare = 0;
    for (const m of META_UPGRADES) {
      const lvl = ml[m.id] || 0;
      if (!lvl) continue;
      switch (m.id) {
        case "core_vitality": hp += 0.14 * lvl; break;
        case "ember_core": dmg += 0.10 * lvl; break;
        case "quick_hands": spd += 0.05 * lvl; break;
        case "overcharge": rate += 0.06 * lvl; break;
        case "keen_eye": crit += 0.03 * lvl; break;
        case "strong_magnet": mag += 0.18 * lvl; break;
        case "regeneration": regen += 1.2 * lvl; break;
        case "iron_core": armor += 1 * lvl; break;
        case "lucky_spark": luck += 0.10 * lvl; break;
        case "orbit_seed": orbitStart += lvl; orbitMult += 0.25 * lvl; break;
        case "first_spark": startAbil += lvl; break;
        case "starmind": rare += 0.25 * lvl; this.rerolls = lvl; break;
        case "surge_sigil": this.startSurges += lvl; b.surgeDamage += 8 * lvl; break;
      }
    }
    b.maxHp *= hp; b.damage *= dmg; b.moveSpeed *= spd; b.magnet *= mag; b.attackRate *= rate;
    b.luck += luck; b.regen += regen; b.critChance += crit; b.armor += armor;
    b.orbitCount += orbitStart; b.orbitDps *= orbitMult;
    this.rareBonus = rare;
    this.startAbilities = startAbil;
    this.orbitSeedMult = orbitMult;
    return b;
  }

  recalc() {
    const s = { ...this.base };
    for (const u of UPGRADES) {
      const st = this.owned[u.id];
      if (st) u.apply({ s }, st);
    }
    for (const c of COMBOS) {
      if (this.combosForged.has(c.id)) {
        for (const k in c.bonus) s[k] = (s[k] || 0) + c.bonus[k];
      }
    }
    s.globalSlow = Math.min(0.55, Math.max(0, s.globalSlow));
    s.critChance = Math.min(0.95, Math.max(0, s.critChance));
    s.auraSlow = Math.min(0.65, Math.max(0, s.auraSlow));
    s.blastChance = Math.min(0.68, Math.max(0, s.blastChance));
    s.prismCount = Math.min(8, Math.max(0, s.prismCount));
    s.seekerCount = Math.min(5, Math.max(0, s.seekerCount));
    s.surgeMax = Math.max(2, s.surgeMax);
    s.maxHp = Math.max(1, s.maxHp);
    this.s = s;
    return s;
  }

  level(id) { return this.owned[id] || 0; }
  has(id) { return (this.owned[id] || 0) > 0; }
  maxed(id) { const u = UPGRADE_MAP[id]; return u ? this.level(id) >= u.maxStacks : true; }

  grantStartingAbilities(rng) {
    if (this.startAbilities <= 0) return [];
    const pool = ["orbit", "beam", "chain", "meteor", "aura", "pulse", "prism", "seekers", "vortex", "blast"];
    // Orbit Seed already supplies orbit; keep First Spark additive instead of wasting a grant.
    const candidates = this.base.orbitCount > 0 ? pool.filter(id => id !== "orbit") : pool;
    for (let i = candidates.length - 1; i > 0; i--) { const j = rng.int(0, i); [candidates[i], candidates[j]] = [candidates[j], candidates[i]]; }
    const granted = [], count = Math.min(this.startAbilities, candidates.length);
    for (let i = 0; i < count; i++) {
      const id = candidates[i]; this.owned[id] = (this.owned[id] || 0) + 1; granted.push(id);
    }
    this.recalc();
    return granted;
  }

  // Return n distinct upgrade/evolution choices. Boosts new abilities and evolutions.
  rollChoices(rng, n = 3) {
    const luck = this.s.luck + this.rareBonus;
    const pool = [];
    for (const u of UPGRADES) {
      if (this.maxed(u.id)) continue;
      let w = u.weight;
      const st = this.level(u.id);
      if (u.ability && st === 0) w *= 3.1;
      if (u.tier === 2) w *= 1.45 + luck * 1.6;
      else w *= 1 + luck * 0.55;
      if (st > 0) w *= 1 / (1 + 0.38 * st);
      pool.push({ choice: u, w });
    }
    for (const c of COMBOS) {
      if (this.combosForged.has(c.id)) continue;
      if (!c.requires.every(r => this.has(r))) continue;
      pool.push({ choice: c, w: 90 + luck * 12, golden: true });
    }
    const out = [];
    while (out.length < n && pool.length) {
      let total = 0; for (const p of pool) total += p.w;
      let x = rng.range(0, total), idx = 0;
      for (let i = 0; i < pool.length; i++) { x -= pool[i].w; if (x <= 0) { idx = i; break; } }
      out.push(pool.splice(idx, 1)[0].choice);
    }
    return out;
  }

  applyChoice(choice) {
    if (choice.requires) this.combosForged.add(choice.id);
    else this.owned[choice.id] = (this.owned[choice.id] || 0) + 1;
    this.recalc();
    return this.s.maxHp;
  }
}
