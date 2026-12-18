// V2 regression: guaranteed first ability, Star Surge cadence, events, rerolls, evolutions, and orientation.
import assert from "node:assert/strict";
const noop = () => {};
const grad = { addColorStop: noop };
const ctx = new Proxy({}, {
  get: (t, p) => {
    if (p === "createLinearGradient" || p === "createRadialGradient" || p === "createPattern") return () => grad;
    if (p === "measureText") return () => ({ width: 10 });
    if (p === "canvas") return {};
    return noop;
  },
  set: () => true,
});
const canvas = {
  getContext: () => ctx,
  parentElement: { clientWidth: 1280, clientHeight: 800, parentElement: { clientWidth: 1280, clientHeight: 800 }, style: {} },
  style: {}, width: 1280, height: 800,
  addEventListener: noop, removeEventListener: noop,
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }),
};
const store = {};
globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => delete store[k] };
globalThis.window = { devicePixelRatio: 1, addEventListener: noop, removeEventListener: noop, AudioContext: undefined, webkitAudioContext: undefined };
globalThis.performance = { now: () => Date.now() };
globalThis.requestAnimationFrame = () => 1;
globalThis.cancelAnimationFrame = noop;

const { Game } = await import("../js/game.js");
const { Meta } = await import("../js/meta.js");
const { Build } = await import("../js/build.js");
const { CFG, UPGRADES, COMBOS, ENEMIES } = await import("../js/config.js");
const { RNG } = await import("../js/util.js");
const { Enemy, Pickup } = await import("../js/entities.js");

const meta = new Meta(); meta.levels = { first_spark: 1, starmind: 1, surge_sigil: 1, orbit_seed: 1 };
const g = new Game(canvas); g.setMeta(meta);
g.ui = { hud: noop, toast: noop, updateAbilities: noop, levelup: noop, hideLevelup: noop, showPause: noop, hidePause: noop, showMenu: noop, showGameOver: noop, openShop: noop, closeShop: noop, toggleMute: noop, lastOver: null };
g.startRun();

assert.equal(g.state, "playing");
// First Spark adds a distinct ability to the starter. Orbit Seed is a separate bonus.
assert.equal(Object.values(g.build.owned).filter(Boolean).length, 2, "First Spark adds one ability to the starter");
assert(g.build.s.orbitCount >= 1, "Orbit Seed grants an orbiting spark");
assert.equal(g.build.rerolls, 2, "Starmind adds a reroll to the free one");
assert.equal(g.surgeCharge, g.build.s.surgeMax, "Surge Seal begins charged");
assert(g.surgePending > 0, "Surge Seal arms the opening surge");

// Early XP curve should produce several quick decisions.
assert(CFG.xpToNextLevel(1) <= 12, "first level arrives quickly");
assert(CFG.xpToNextLevel(5) < CFG.xpToNextLevel(1) * 4, "early levels remain brisk");

// A full ability pool and all evolutions can be represented and recomputed.
const full = new Build({});
for (const u of UPGRADES) full.owned[u.id] = 1;
full.recalc();
assert(full.s.pulseDps > 0 && full.s.surgeMax >= 2, "new v2 stats apply");
for (const c of COMBOS) { full.combosForged.add(c.id); full.recalc(); }
assert.equal(full.combosForged.size, COMBOS.length, "all evolutions forge");

// New dice/card model: the first choice card on an ability-heavy roll stays selectable, but now a guaranteed ability pool is offered early.
const fresh = new Build({});
for (let i = 0; i < 12; i++) {
  const choices = fresh.rollChoices(new RNG(100 + i), 3);
  assert(choices.some(c => c.ability), "level-up roll should offer at least one fresh ability");
}

// Star Surge: kills charge it, and a surge kill must not refund the next charge.
g.enemies = [];
g.surgePending = 0; // Test charging on a kill independently of the opening Surge Seal.
g.surgeCharge = g.build.s.surgeMax - 1;
const fodder = new Enemy(ENEMIES.mote, g.player.x + 25, g.player.y, { hpScale: 1, dmgScale: 1, speedScale: 1 });
fodder.dead = true; g.enemies.push(fodder); g._finalizeKills();
assert.equal(g.surgePending > 0, true, "kill at full charge arms a Star Surge");
g.simulate(0.2);
assert.equal(g.surges, 1, "Star Surge fires automatically");
assert.equal(g.surgeCharge, 0, "surge does not recharge itself");

// Events rotate and impact the run, including gravity wells.
g.eventTimer = 0; g._updateEvents(0.016);
assert(g.eventActive, "event starts when timer expires");
g.eventActive = { ...CFG.events[2], left: 5, max: 9 };
g.enemies = [new Enemy(ENEMIES.crawler, g.player.x + 120, g.player.y, { hpScale: 2, dmgScale: 1, speedScale: 1 })];
g.gravityTimer = 0; g._updateGravityPass(0.1); g._vortexPass(0.1);
assert(g.gravityWells.length >= 1, "Gravity Well event creates a vortex");

// Pickups home after a grace period, preventing progression from stalling on far edge drops.
const oldXp = g.xp;
const pk = new Pickup(g.player.x + 500, g.player.y, "xp", 1); pk.age = 20; pk.life = 30;
g.pickups = [pk];
for (let i = 0; i < 240; i++) g._updatePickups(1 / 60);
assert.equal(g.xp > oldXp || g.level > 1, true, "late pickups home toward the player");

// Reroll consumes a charge and replaces choices.
g.state = "levelup"; g.build.rerolls = 1; g.pendingLevelUps = 1;
assert.equal(g.rerollChoices(), true); assert.equal(g.build.rerolls, 0); assert.equal(g.rerollChoices(), false);

// Lightning, novas, and other transient effects must expire in simulation time without render calls.
g.chainFx = [{ pts: [{ x: 0, y: 0 }, { x: 20, y: 0 }], life: 0.24, max: 0.24 }];
g.pulses = [{ x: 0, y: 0, radius: 80, life: 0.42, max: 0.42 }];
for (let i = 0; i < 40; i++) g._ageEffects(1 / 60);
assert.equal(g.chainFx.length, 0, "chain effects expire without rendering");
assert.equal(g.pulses.length, 0, "pulse effects expire without rendering");

// Repeated chain casts stay under the hard cap.
g.enemies = Array.from({ length: 30 }, (_, i) => new Enemy(ENEMIES.crawler, 100 + (i % 6) * 25, 150 + Math.floor(i / 6) * 25, { hpScale: 3, dmgScale: 1, speedScale: 1 }));
g.build.owned.chain = 4; g.build.recalc();
for (let i = 0; i < 80; i++) g._doChain();
assert(g.chainFx.length <= CFG.chainFxMax, "chain effect list is capped");

// New abilities: prism/seekers/vortex/blast all have distinct effects and bounded projectile/vortex lists.
g.build.owned = { prism: 3, seekers: 3, vortex: 3, blast: 3 }; g.build.recalc();
assert(g.build.s.prismCount >= 2 && g.build.s.seekerCount >= 1 && g.build.s.vortexRate > 0 && g.build.s.blastChance > 0, "new ability stats apply");
g.state = "playing"; g.pulseTimer = 0.01; g.seekerTimer = 0.01; g.vortexTimer = 0.01; g.meteors = []; g.seekers = []; g.blooms = [];
for (let i = 0; i < 240; i++) {
  g.input = { dx: 0, dy: 0 };
  g.mouseWorld = { x: g.player.x - 200, y: g.player.y };
  g.simulate(1 / 60);
  if (g.state !== "playing") break;
}
assert(g.seekers.length <= CFG.seekerMax, "seeker flock stays capped");
assert(g.gravityWells.length <= CFG.vortexMax, "ability vortices stay capped");
assert(g.blooms.length <= CFG.bloomsMax, "cinder blasts stay capped");

// All new evolutions forge and modify their ability stats.
const evolutionBuild = new Build({});
for (const u of UPGRADES) evolutionBuild.owned[u.id] = 1;
evolutionBuild.recalc();
const beforeEvolution = { ...evolutionBuild.s };
for (const c of COMBOS) evolutionBuild.combosForged.add(c.id);
evolutionBuild.recalc();
assert.equal(evolutionBuild.combosForged.size, COMBOS.length, "expanded evolution catalog forges");
const newEvolution = COMBOS.find(c => c.id === "hyperprism");
assert(newEvolution && evolutionBuild.s.prismDps > beforeEvolution.prismDps && evolutionBuild.s.prismCount > beforeEvolution.prismCount, "new evolution boosts its abilities");

console.log("✅ V2 FEATURE REGRESSION PASSED");
