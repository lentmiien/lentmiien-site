// One burst per pick. The rings, glints and lettering all use the regular
// particle budgets and simulation clock, so a pause can't queue a delayed blast.
import { clamp, TWO_PI } from "./util.js";

const hues = {
  orbit: "#cc9aff", beam: "#ffb646", aura: "#ff713c", meteor: "#ff8254",
  chain: "#75deff", pulse: "#95edff", prism: "#ff96f4", seekers: "#69daff",
  vortex: "#aa81ff", blast: "#ff7043",
};

export function forgeBurst(game, choice) {
  const { x, y } = game.player;
  const fx = game.particles;
  const evolved = !!choice.requires;
  const color = evolved ? "#ffc54e" : hues[choice.id] || "#59ffcc";
  const radius = evolved ? 176 : choice.ability ? 112 : 80;
  const rays = evolved ? 20 : choice.ability ? 12 : 8;

  game.audio.sfx(evolved ? "combo" : choice.ability ? "ability" : "upgrade");
  game.shake = Math.min(10, game.shake + (evolved ? 7 : 3));
  if (evolved) game.surgeFlash = 0.8;

  fx.ring(x, y, { r: 14, color: "#fff4d0", dur: .42, grow: radius * .75, width: 5 });
  fx.ring(x, y, { r: 20, color, dur: .78, grow: radius, width: 3, rays });
  fx.burst(x, y, { count: rays * 2, color, speed: [100, radius * 3], life: [.35, .86], size: [1.6, 4], drag: 3 });
  for (let i = 0; i < rays; i++) {
    const angle = i / rays * TWO_PI;
    const speed = radius * (i % 2 ? 2.2 : 3.4);
    fx.spawn({
      x, y, vx: Math.sin(angle) * speed, vy: Math.cos(angle) * speed,
      drag: 3.5, grav: 25, size: i % 2 ? 4 : 7, life: .8 + .14 * (i % 3),
      color: i % 2 ? color : "#fff7c6", glint: true,
    });
  }
  // Leave the center clear so the player can dodge immediately.
  const label = evolved ? "✦ " + choice.name + " ✦" : choice.name;
  fx.text(clamp(x, 155, game.world.w - 155), clamp(y - 52, 110, game.world.h - 98),
    label.toUpperCase(), color, evolved ? 23 : 18, true);
}
