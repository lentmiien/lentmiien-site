import assert from "node:assert/strict";
import { spawnBoss, nextBoss, updateBoss, drawBoss, drawWarnings, defeatBoss } from "../js/boss.js";
import { Build } from "../js/build.js";
import { Player } from "../js/entities.js";
import { ParticleField } from "../js/particles.js";
import { CFG } from "../js/config.js";

const game = {
  world: CFG.world, player: new Player(550, 350, new Build()),
  enemies: [], enemyShots: [], particles: new ParticleField(),
  shake: 0, audio: { sfx() {} }, bossesSlain: 0,
};

let sprites = 0, painted = 0, warnings = 0;
const ctx = new Proxy({
  createRadialGradient: () => ({ addColorStop() {} }),
  drawImage: () => sprites++,
  fillRect: () => warnings++,
}, { get: (ctx, key) => ctx[key] || (() => {}) });
globalThis.document = {
  createElement: () => ({ getContext: () => ({ fillRect: () => painted++ }) }),
};

const dread = spawnBoss(game);
assert.equal(nextBoss(game).name, "Dreadforge");
assert.ok(Math.hypot(dread.x - game.player.x, dread.y - game.player.y) > 250);
updateBoss(game, dread.cooldown);
assert.equal(dread.cast.angles.length, 3);
const aim = dread.cast.angles[1];
game.player.y += 140;
updateBoss(game, dread.cast.duration / 2);
assert.equal(game.enemyShots.length, 0, "wind-up never deals damage");
drawWarnings(ctx, game);
drawBoss(ctx, dread);
assert.ok(warnings > 0 && sprites > 0 && painted > 0);

updateBoss(game, dread.cast.left);
assert.equal(game.enemyShots.length, 3);
const shot = game.enemyShots[1];
assert.ok(Math.abs(Math.atan2(shot.vy, shot.vx) - aim) < .001, "telegraphed shots stay on their marked paths");

assert.equal(dread.guard, 4, "unresolved projectiles do not award a dodge");
for (const shot of dread.salvo) shot.dead = true;
dread.hp = dread.maxHp * .5;
updateBoss(game, dread.cooldown);
assert.equal(dread.guard, 3, "one guard segment for an entire volley");
assert.equal(dread.phase, 2);
assert.equal(dread.cast.angles.length, 12, "second phase adds a radial volley");
game.enemyShots.length = CFG.enemyShotsMax - 1;
updateBoss(game, dread.cast.left);
assert.equal(game.enemyShots.length, CFG.enemyShotsMax);
assert.equal(dread.salvo.length, 12, "ambient shots never crowd out a boss attack");
for (const shot of dread.salvo) shot.dead = true;
updateBoss(game, dread.cooldown);
assert.equal(dread.cast.angles.length, 5, "phase two alternates radial and aimed volleys");

game.player.hp = 20;
defeatBoss(game, dread);
game.enemies = [];
assert.equal(game.bossesSlain, 1);
assert.equal(game.enemyShots.length, 0);
assert.equal(game.player.hp, 55);
assert.ok(game.player.iframes > 1);
assert.equal(nextBoss(game).name, "Frostwing");

const frost = spawnBoss(game);
assert.ok(frost.maxHp > dread.maxHp);
game.player.iframes = 0;
updateBoss(game, frost.cooldown);
assert.equal(frost.cast.zones.length, 1);
game.player.x += frost.cast.radius + 10;
updateBoss(game, frost.cast.left);
assert.equal(game.player.hp, 55, "exiting a marked area avoids damage");

frost.hp = frost.maxHp * .4;
updateBoss(game, frost.cooldown);
assert.equal(frost.phase, 2);
assert.equal(frost.cast.zones.length, 3);
drawWarnings(ctx, game);
drawBoss(ctx, frost);
updateBoss(game, frost.cast.left);
assert.equal(game.player.hp, 55 - frost.damage, "a marked area hits at full strength after the warning");
defeatBoss(game, frost);

function encounter(id) {
  game.enemies = [];
  game.player = new Player(550, 350, new Build());
  const boss = spawnBoss(game);
  assert.equal(boss.def.id, id);
  boss.x = 250;
  boss.y = 350;
  updateBoss(game, boss.cooldown);
  drawBoss(ctx, boss);
  drawWarnings(ctx, game);
  return boss;
}
function enrage(boss) {
  boss.hp = boss.maxHp / 2;
  updateBoss(game, boss.cooldown);
  assert.equal(boss.phase, 2);
  assert(boss.cast.enraged);
  drawWarnings(ctx, game);
}

const jelly = encounter("tidebell");
assert.equal(jelly.cast.bubbles.length, 2);
game.player.x = jelly.cast.bubbles[0].x;
game.player.y = jelly.cast.bubbles[0].y;
updateBoss(game, jelly.cast.left);
assert.equal(game.player.hp, 100);
assert.equal(jelly.guard, 3);
enrage(jelly);
assert.equal(jelly.cast.bubbles.length, 1);
updateBoss(game, jelly.cast.left);
assert.equal(game.player.hp, 100 - jelly.damage);
assert.equal(jelly.guard, 4, "a hit restores one segment");
defeatBoss(game, jelly);

const eye = encounter("voidseer");
assert.equal(eye.cast.lanes.length, 3);
const firstAxis = eye.cast.lanes[0].axis;
game.player[firstAxis] += eye.cast.width / 2 + 1;
updateBoss(game, eye.cast.left);
assert.equal(game.player.hp, 100, "one step beyond the marked lane is safe");
drawWarnings(ctx, game);
updateBoss(game, eye.cooldown);
assert(!eye.beams);
assert.notEqual(eye.cast.lanes[0].axis, firstAxis);
game.player.y += 85;
updateBoss(game, eye.cast.left);
assert.equal(game.player.hp, 100);
enrage(eye);
assert.equal(eye.cast.lanes.length, 6);
updateBoss(game, eye.cast.left);
assert.equal(game.player.hp, 100 - eye.damage, "intersecting lanes hit only once");
defeatBoss(game, eye);

const owl = encounter("gearheart");
const dial = owl.cast.clock;
assert.equal(dial.count, 3);
game.player.x += Math.cos(dial.angle + Math.PI / 6) * 115;
game.player.y += Math.sin(dial.angle + Math.PI / 6) * 115;
updateBoss(game, owl.cast.left);
assert.equal(game.player.hp, 100, "a gap between two hands is safe");
enrage(owl);
assert.equal(owl.cast.clock.count, 4);
updateBoss(game, owl.cast.left);
assert.equal(game.player.hp, 100 - owl.damage, "the clock center is always dangerous");
defeatBoss(game, owl);

const plant = encounter("thornmaw");
assert.deepEqual(plant.cast.rings, [300]);
game.player.x -= plant.cast.width / 2 + 1;
updateBoss(game, plant.cast.left);
assert.equal(game.player.hp, 100, "the inside of a thorn ring is safe");
enrage(plant);
assert.equal(plant.cast.rings.length, 2);
game.player.x = plant.x + plant.cast.rings[1];
updateBoss(game, plant.cast.left);
assert.equal(game.player.hp, 100 - plant.damage, "the second annulus also deals damage");
defeatBoss(game, plant);

const bird = encounter("stormtalon");
const wall = bird.cast.wall;
game.player.y = wall.gap;
updateBoss(game, bird.cast.left);
assert.equal(game.player.hp, 100);
enrage(bird);
assert(bird.cast.wall.vertical && bird.cast.wall.halfGap < wall.halfGap);
updateBoss(game, bird.cast.left - bird.cast.wall.travel);
assert.equal(game.player.hp, 100, "no damage while the storm is still offscreen");
updateBoss(game, bird.cast.left);
assert.equal(game.player.hp, 100 - bird.damage, "the moving wall cannot skip the player");
defeatBoss(game, bird);

const beetle = encounter("sunclaw");
assert.equal(beetle.cast.width, 2 * (beetle.radius + game.player.radius));
const end = { ...beetle.cast.target };
assert.equal(end.x, CFG.world.w - beetle.radius);
game.player.y += 110;
updateBoss(game, beetle.cast.left);
updateBoss(game, .28);
assert(beetle.x > 250 && beetle.x < end.x);
assert.equal(beetle.y, end.y, "the charge does not follow the player");
updateBoss(game, .28);
assert.equal(beetle.x, end.x);
assert.equal(game.enemyShots.length, 0);
enrage(beetle);
updateBoss(game, beetle.cast.left);
updateBoss(game, .5);
assert.equal(game.enemyShots.length, 14, "enraged charge ends in a radial volley");
defeatBoss(game, beetle);

const dragon = encounter("ashcoil");
assert.equal(dragon.cast.trail.count, 4);
for (let i = 0; i < 80 && dragon.cast; i++) {
  game.player.x += 5;
  updateBoss(game, .025);
}
assert.equal(game.player.hp, 100, "walking away from each mark is enough");
assert.equal(dragon.guard, 3);
enrage(dragon);
assert.equal(dragon.cast.trail.count, 6);
while (dragon.cast) {
  game.player.iframes = 0;
  updateBoss(game, .025);
}
assert.equal(game.player.hp, 100 - dragon.damage, "one hit for a chain of explosions");
assert.equal(dragon.guard, 4);
defeatBoss(game, dragon);
assert.equal(nextBoss(game), dread.def, "all nine appear before the cycle repeats");

const openers = new Set();
for (let runs = 0; runs < 9; runs++) {
  const order = Array.from({length: 9}, (_, bossesSlain) => nextBoss({meta: {runs}, bossesSlain}).id);
  assert.equal(new Set(order).size, 9);
  openers.add(order[0]);
}
assert.equal(openers.size, 9, "the first encounter rotates even on short runs");
console.log("Nine boss attacks, phases, sprites, dodges, rotation and rewards passed");
