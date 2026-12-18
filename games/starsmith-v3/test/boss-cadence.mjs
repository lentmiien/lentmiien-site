import { CFG } from "../js/config.js";
// Boss-cadence regression: boss respawn must wait a full bossEvery window AFTER a kill.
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
  parentElement: { clientWidth: 1280, clientHeight: 800, style: {} },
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

const assert = (c, m) => { if (!c) { console.error("FAIL:", m); process.exit(1); } };

const { Game } = await import("../js/game.js");
const { Meta } = await import("../js/meta.js");

const g = new Game(canvas);
g.setMeta(new Meta());
g.startRun();
assert(g.state === "playing", "run starts");

// Opening wave: enemies should already be near the player (not minutes off-screen)
const near = g.enemies.filter(e => Math.hypot(e.x - g.world.w / 2, e.y - g.world.h / 2) < 360);
assert(near.length >= 4, "opening enemies near center, got " + near.length);
console.log("  • opening wave near center: " + near.length + " enemies");

// Force a boss spawn via the timer path
g.bossTimer = 0;
g._spawn(0.016);
assert(g.bossActive(), "boss spawned on timer expiry");
assert(g.bossTimer === CFG.spawn.bossEvery, "boss timer reset to configured delay at spawn, got " + g.bossTimer);

// Kill the boss the same way combat does
const boss = g.enemies.find(e => e.boss);
assert(boss, "boss entity found");
boss.dead = true;
g._finalizeKills();
assert(!g.bossActive(), "boss gone after kill");
assert(g.bossTimer === CFG.spawn.bossEvery, "boss timer reset to configured delay on KILL, got " + g.bossTimer);
console.log("  • boss killed -> bossTimer = " + g.bossTimer.toFixed(1) + "s");

// A few seconds later: still no respawn (previously it was instant)
g.time += 5;
g._spawn(0.016);
assert(!g.bossActive(), "no instant respawn after kill");
console.log("  • +5s later: boss still absent (timer " + g.bossTimer.toFixed(1) + "s)");

console.log("\n✅ BOSS CADENCE + OPENING WAVE PASSED");
