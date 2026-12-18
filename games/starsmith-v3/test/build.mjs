import assert from "node:assert/strict";
import { Build, STARTERS } from "../js/build.js";
import { COMBOS, UPGRADES, UPGRADE_MAP } from "../js/config.js";
import { RNG } from "../js/util.js";

const ids = choices => new Set(choices.map(c => c.id));
assert.deepEqual(new Build().grantStartingAbilities(new RNG(1)), []);
assert.equal(new Build().rerolls, 1);
assert.equal(new Build({ starmind: 4 }).rerolls, 5);

for (const starter of STARTERS) {
  const loaded = new Build({ orbit_seed: 2, first_spark: 3 });
  const granted = loaded.grantStartingAbilities(new RNG(1), starter);
  assert.equal(granted[0], starter);
  assert.equal(new Set(granted).size, 4);
  assert(!granted.slice(1).includes("orbit"), "Orbit Seed excludes random orbit grants");
  assert.equal(loaded.s.orbitCount, starter === "orbit" ? 3 : 2);

  const fresh = new Build();
  const rng = new RNG(42);
  fresh.grantStartingAbilities(rng, starter);
  const seen = new Set();
  let linkedOffers = 0;
  for (let i = 0; i < 100; i++) {
    const hand = fresh.rollChoices(rng);
    const reroll = fresh.rollChoices(rng, 3, hand);
    assert.equal(ids([...hand, ...reroll]).size, 6, "reroll gives three different cards");
    assert(hand.some(c => c.ability && !fresh.has(c.id)));
    if (hand.some(c => fresh.linkFor(c)?.ready)) linkedOffers++;
    for (const c of hand) seen.add(c.id);
  }
  assert(linkedOffers >= 50, "matching components are common");
  assert(seen.size >= 15, "a starter leaves room for diverse builds");
}

for (const combo of COMBOS) {
  const b = new Build();
  const rng = new RNG(99);
  const [a, other] = combo.requires.map(id => UPGRADE_MAP[id]);
  assert.equal(b.linkFor(other).ready, false);
  b.applyChoice(a);
  assert.deepEqual(b.linkFor(other), { combo, partner: a, ready: true });
  b.applyChoice(other);
  const hand = b.rollChoices(rng);
  assert(hand.includes(combo), combo.name + " is guaranteed when unlocked");
  b.applyChoice(combo);
  assert(!b.rollChoices(rng).includes(combo));
  assert.notEqual(b.linkFor(other)?.combo, combo);
  assert.equal(b.linkFor(combo), null);
}

// Drain the entire catalog, including the last partial hand.
const b = new Build();
const rng = new RNG(14);
const total = UPGRADES.reduce((sum, u) => sum + u.maxStacks, COMBOS.length);
for (let i = 0; i < total; i++) {
  const hand = b.rollChoices(rng);
  const reroll = b.rollChoices(rng, 3, hand);
  assert.equal(ids(reroll).size, hand.length);
  const c = rng.pick(reroll);
  assert(!b.combosForged.has(c.id));
  assert(c.requires ? c.requires.every(id => b.has(id)) : !b.maxed(c.id));
  b.applyChoice(c);
}
assert(UPGRADES.every(u => b.maxed(u.id)));
assert.equal(b.combosForged.size, COMBOS.length);
for (let i = 0; i < 2; i++) {
  const [extra] = b.rollChoices(rng);
  assert.equal(extra.id, "heartstar");
  const hp = b.s.maxHp;
  b.applyChoice(extra);
  b.recalc();
  assert.equal(b.s.maxHp, hp + 28);
}
console.log("✅ Starter, evolution, reroll and late-game build tests passed");
