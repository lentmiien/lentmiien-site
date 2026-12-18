// Boss balance regression. Use the actual combat loop, with no ambient
// enemies, so the only things threatening the player are the bosses.
import assert from "node:assert/strict";
import { Game } from "../js/game.js";
import { Meta } from "../js/meta.js";
import { META_UPGRADES } from "../js/config.js";
import { GUARD, updateBoss } from "../js/boss.js";

globalThis.window = { addEventListener() {} };
globalThis.requestAnimationFrame = () => 0;
globalThis.localStorage = { getItem() {}, setItem() {} };
const canvas = { getContext: () => ({}), style: {}, parentElement: { clientWidth: 1120, clientHeight: 700 } };
const g = new Game(canvas);
g.setMeta(new Meta());
g._spawn = () => {};
g.intros = false;
const full = Object.fromEntries(META_UPGRADES.map(u => [u.id, u.maxLevel]));

function duel(runs, levels = full, corner = false) {
  g.meta.runs = runs;
  g.meta.levels = levels;
  g.startRun();
  g.enemies = [];
  if (corner) g.player.x = g.player.y = g.player.radius;
  g._spawnBoss();
  return g.enemies[0];
}

for (let runs = 0; runs < 9; runs++) {
  const boss = duel(runs);
  assert(boss.maxHp > 2500);
  assert(boss.damage >= .35 * g.build.s.maxHp);
  g.deal(boss, 1e9);
  assert.equal(boss.hp, boss.maxHp * .4);
  assert.equal(boss.hit(1e9), false, "direct damage cannot bypass guard");
  // A maxed Foundry includes armor, regeneration and a charged Aegis.
  for (let i = 0; i < 40 * 40 && g.state === "playing"; i++) g.simulate(.025);
  assert.equal(g.bossesSlain, 0, boss.def.name + " must withstand idle damage");
  assert.equal(g.state, "gameover", boss.def.name + " must eventually beat a stationary player");
  assert.equal(boss.guard, GUARD);

  // Being invulnerable, even on the far side of the arena, is not dodging.
  const far = duel(runs, {}, true);
  g.player.iframes = 60;
  for (let i = 0; i < 20 * 40; i++) g.simulate(.025);
  assert(far.volley >= 4);
  assert.equal(far.guard, GUARD, far.def.name + " must reach a player in a corner");
  assert.equal(g.player.hp, g.build.s.maxHp);
}

// Evade by walking out, get caught behind a shield, then time a dash.
// A split of 50% clean attacks must never be enough, however high the DPS.
const frost = duel(1, { aegis: 1 });
g.deal(frost, 1e9);
function attack(boss, outcome) {
  g.player.iframes = g.player.dodgeTime = g.player.dashTime = 0;
  updateBoss(g, boss.cooldown);
  if (outcome === "walk") g.player.y = g.player.y === 350 ? 422 : 350;
  if (outcome === "dash") g.dash();
  updateBoss(g, boss.cast.left);
}
attack(frost, "walk");
assert.equal(frost.guard, 3);
attack(frost, "block");
assert.equal(g.player.hp, 100);
assert(g.player.shieldCd > 0);
assert.equal(frost.guard, 4);
attack(frost, "dash");
assert.equal(frost.guard, 3, "active dash immunity evades the blast");
attack(frost, "hit");
assert.equal(g.player.hp, 100 - frost.damage);
assert.equal(frost.guard, 4);
for (let i = 1; i <= GUARD; i++) {
  attack(frost, "walk");
  g.deal(frost, 1e9);
  assert.equal(frost.hp, (GUARD - i) * frost.segmentHp);
  assert.equal(!!frost.dead, i === GUARD);
}
g._finalizeKills();
assert.equal(g.bossesSlain, 1);
assert.equal(g.enemyShots.length, 0);
assert(g.player.hp > 100 - frost.damage, "a guard break kill still gives victory healing");

// With a weaker build the player must finish the exposed health normally.
const tough = duel(1, {});
for (let i = 0; i < GUARD; i++) attack(tough, "walk");
assert.equal(tough.guard, 0);
assert.equal(tough.hp, tough.maxHp * .6);
updateBoss(g, tough.cooldown);
updateBoss(g, tough.cast.left);
assert.equal(tough.guard, 0, "the guard stays broken");
g.deal(tough, tough.hp);
assert(tough.dead);
// Real frame timing, base speed and normal movement. Even with enough damage
// to empty the bar instantly, four clean attacks must play out.
const walker = duel(1, {});
g.deal(walker, 1e9);
while (g.time < 15 && !walker.dead) {
  const cast = walker.cast;
  const target = cast?.zones[0];
  // Take a short step after reading the warning. The first safe band starts at 68.
  const move = target && cast.duration - cast.left > .22 && Math.abs(g.player.y - target.y) < 70;
  g.keys.s = move && target.y <= 350;
  g.keys.w = move && target.y > 350;
  g.simulate(.016);
}
assert.equal(walker.volley, GUARD);
assert.equal(g.bossesSlain, 1);
assert(g.time > 8);
console.log("Idle builds, guard repairs, active dodges and guard break kills passed for boss duels");
