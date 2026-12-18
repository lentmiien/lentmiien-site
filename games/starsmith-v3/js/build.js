// build.js — player stats, owned forges, evolutions, and meta bonuses
import { CFG, UPGRADES, UPGRADE_MAP, COMBOS, META_UPGRADES } from "./config.js";

export const STARTERS = ["orbit", "chain", "seekers"];
const ABILITIES = UPGRADES.filter(u => u.ability);
const HEARTSTAR = {
  id: "heartstar", name: "Heartstar", icon: "✦", tier: 2, kind: "stat",
  maxStacks: Infinity, desc: "+28 max HP and heal 28 HP.",
};

function weightedPick(pool, rng) {
  let roll = rng.range(0, pool.reduce((sum, item) => sum + item.weight, 0));
  for (const item of pool) {
    roll -= item.weight;
    if (roll <= 0) return item;
  }
  return pool[pool.length - 1];
}

export class Build {
  constructor(metaLevels = {}) {
    this.owned = {};
    this.combosForged = new Set();
    this.metaLevels = metaLevels;
    this.rareBonus = 0;
    this.startAbilities = 0;
    this.startSurges = 0;
    this.orbitSeedMult = 1;
    this.rerolls = 1;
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
        case "starmind": rare += 0.25 * lvl; this.rerolls += lvl; break;
        case "slipstream": b.dashCooldown -= .06 * lvl; break;
        case "aegis": b.shieldCooldown = 45 - 5 * (lvl - 1); break;
        case "forge_heart": b.levelHeal += 2 * lvl; break;
        case "deadly_edge": b.critMult += .1 * lvl; break;
        case "star_lance": b.pierce += lvl; break;
        case "flare_dash": b.dashBolts = 6 + 2 * (lvl - 1); break;
        case "star_reach": b.surgeRadius += 10 * lvl; break;
        case "chain_anchor": b.chainGrace = .15 * lvl; break;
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
    s.maxHp = Math.max(1, s.maxHp + 28 * this.level(HEARTSTAR.id));
    this.s = s;
    return s;
  }

  level(id) { return this.owned[id] || 0; }
  has(id) { return (this.owned[id] || 0) > 0; }
  maxed(id) {
    const u = id === HEARTSTAR.id ? HEARTSTAR : UPGRADE_MAP[id];
    return u ? this.level(id) >= u.maxStacks : true;
  }

  grantStartingAbilities(rng, starterId) {
    const granted = STARTERS.includes(starterId) ? [starterId] : [];
    // Orbit Seed supplies its own orbit. Keep the player's explicit pick and
    // give every First Spark level a different ability.
    const candidates = ABILITIES.map(u => u.id).filter(id =>
      id !== starterId && !(id === "orbit" && this.base.orbitCount > 0));
    for (let i = 0; i < this.startAbilities && candidates.length; i++) {
      const [id] = candidates.splice(rng.int(0, candidates.length - 1), 1);
      granted.push(id);
    }
    for (const id of granted) this.owned[id] = 1;
    this.recalc();
    return granted;
  }

  // Prefer a recipe this pick completes. Otherwise hint at a future partner.
  linkFor(choice) {
    let hint = null;
    for (const combo of COMBOS) {
      if (this.combosForged.has(combo.id) || !combo.requires.includes(choice.id)) continue;
      const partner = UPGRADE_MAP[combo.requires.find(id => id !== choice.id)];
      if (this.has(partner.id)) return { combo, partner, ready: true };
      hint ??= { combo, partner, ready: false };
    }
    return hint;
  }

  rollChoices(rng, n = 3, previousChoices = []) {
    if (n <= 0) return [];
    const luck = this.s.luck + this.rareBonus;
    const pool = [];
    for (const u of UPGRADES) {
      if (this.maxed(u.id)) continue;
      const st = this.level(u.id);
      let weight = u.weight * (u.tier === 2 ? 1.45 + luck * 1.6 : 1 + luck * 0.55);
      if (u.ability && !st) weight *= 2;
      if (!st && this.linkFor(u)?.ready) weight *= 2.5;
      if (st) weight /= 1 + 0.24 * st;
      pool.push({ choice: u, weight });
    }
    for (const c of COMBOS) {
      if (this.combosForged.has(c.id)) continue;
      if (!c.requires.every(r => this.has(r))) continue;
      pool.push({ choice: c, weight: 28 + luck * 12 });
    }
    if (!pool.length) return [HEARTSTAR];

    // Rerolls draw a fresh hand. Only recycle previous picks when the
    // remaining catalog is too small to fill all slots.
    const previous = new Set(previousChoices.map(c => c.id));
    const fresh = pool.filter(item => !previous.has(item.choice.id));
    const recycled = pool.filter(item => previous.has(item.choice.id));
    const out = [];
    const draw = (from, candidates = from) => {
      if (out.length >= n || !candidates.length) return;
      const item = weightedPick(candidates, rng);
      from.splice(from.indexOf(item), 1);
      out.push(item.choice);
    };
    draw(fresh, fresh.filter(item => item.choice.requires));
    if (ABILITIES.filter(u => this.has(u.id)).length < 3) {
      draw(fresh, fresh.filter(item => item.choice.ability && !this.has(item.choice.id)));
    }
    while (out.length < n && fresh.length) draw(fresh);
    while (out.length < n && recycled.length) draw(recycled);
    return out;
  }

  applyChoice(choice) {
    if (choice.requires) this.combosForged.add(choice.id);
    else this.owned[choice.id] = (this.owned[choice.id] || 0) + 1;
    this.recalc();
    return this.s.maxHp;
  }
}
