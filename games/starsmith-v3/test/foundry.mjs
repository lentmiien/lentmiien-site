import assert from "node:assert/strict";
import { Build } from "../js/build.js";
import { Meta } from "../js/meta.js";
import { CFG, FOUNDRY_GROUPS, META_UPGRADES } from "../js/config.js";
import { RNG } from "../js/util.js";

const oldRanks = {
  core_vitality: 8, quick_hands: 6, regeneration: 5, iron_core: 6,
  ember_core: 8, overcharge: 6, keen_eye: 6, orbit_seed: 3,
  strong_magnet: 6, lucky_spark: 8, first_spark: 3, starmind: 4, surge_sigil: 4,
};
let saved = JSON.stringify({ stardust: 8000, levels: oldRanks, best: { score: 34124 }, runs: 2 });
globalThis.localStorage = {
  getItem: k => k === CFG.saveKey ? saved : null,
  setItem(k, v) { assert.equal(k, CFG.saveKey); saved = v; },
};
const legacy = new Meta();
assert.deepEqual(legacy.levels, oldRanks);
assert.equal(legacy.stardust, 8000);
for (const id in oldRanks) assert(legacy.canBuy(id), id + " has more ranks");
assert.equal(legacy.cost("core_vitality"), 546);
assert(legacy.buy("core_vitality"));
assert(legacy.buy("flare_dash"));
const loaded = new Meta();
assert.equal(loaded.best.score, 34124);
assert.equal(loaded.runs, 2);
assert.equal(loaded.stardust, 8000 - 546 - 125);
assert.deepEqual(loaded.levels, { ...oldRanks, core_vitality: 9, flare_dash: 1 });

const m = new Meta();
m.reset();
assert(!m.buy("aegis"), "Insufficient funds");
assert.equal(META_UPGRADES.length, 21);
assert.equal(new Set(META_UPGRADES.map(u => u.id)).size, META_UPGRADES.length);
for (const group of FOUNDRY_GROUPS) assert.equal(META_UPGRADES.filter(u => u.group === group).length, 7);
let ranks = 0, previousCost = 0, total = 0;
for (const u of META_UPGRADES) {
  assert.equal(oldRanks[u.id], u.oldCap);
  let price = 0;
  for (let i = 0; i < u.maxLevel; i++) {
    const next = m.cost(u.id);
    assert(next > price);
    if (i < u.oldCap) {
      assert.equal(next, Math.round(u.baseCost * u.growth ** i));
      previousCost += next;
    } else if (u.oldCap) {
      assert.equal(next, price * 2);
    }
    price = next;
    total += price;
    m.addDust(price);
    assert(m.buy(u.id));
    assert.equal(m.stardust, 0);
    ranks++;
    assert.equal(m.level(u.id), i + 1);
  }
  assert(m.maxed(u.id));
  m.addDust(100000);
  assert(!m.buy(u.id), "Capped ranks cannot be purchased");
  assert.equal(m.stardust, 100000);
  m.stardust = 0;
}
assert.equal(ranks, 177);
assert.equal(previousCost, 5682);
assert.equal(total, 184023);

const max = new Build(m.levels), base = CFG.playerBase;
assert.equal(new Set(max.grantStartingAbilities(new RNG(4), "chain")).size, 6);
assert.equal(max.rerolls, 9);
assert.equal(max.base.dashBolts, 14);
assert.equal(max.base.pierce, base.pierce + 3);
assert.equal(max.base.critMult, base.critMult + .1 * 7);
assert.equal(max.base.dashCooldown, base.dashCooldown - .06 * 6);
assert.equal(max.base.levelHeal, 19);
assert.equal(max.base.shieldCooldown, 25);
assert.equal(max.base.chainGrace, .15 * 6);
assert.equal(max.base.surgeRadius, base.surgeRadius + 60);
console.log("Foundry save migration, rank costs, caps and late-game bonuses passed");
