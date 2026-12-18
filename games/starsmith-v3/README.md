# Starsmith III

An arcade survival game about forging powers in the middle of a fight. Pick a starting spark or go straight to **Start run**. Your star fires automatically. Steer through the swarm, dodge boss attacks, and collect purple XP gems.

## Play and share

- **Single file** — Run `npm run export` in `starsmith-v3` to create `dist/Starsmith-III.html`. Open it directly in a modern browser with import map support. The export includes every image, the font, and all game code. Regenerate it after changing the source.
- **Local server** — Run `npm start` or `python3 -m http.server 8000` here and open [localhost:8000](http://localhost:8000). Serve the source over HTTP because browsers restrict module imports from local files.
- **Static hosting** — Copy `index.html`, `css/`, `fonts/`, `img/`, and `js/` to the same directory on a static host. Use this version for phones. The game loads local assets and requires no external services or installed libraries.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Choose a starting spark | Left and right arrows | Tap arrows |
| Start | Enter or Start run | Start run |
| Steer | WASD or arrows | Drag anywhere on the field |
| Aim Nova Beam | Mouse | Automatic |
| Dash through danger | Shift or Space | Tap Dash with a second finger |
| Forge | 1, 2, 3 or click | Tap a card |
| Reroll | R | Tap Reroll |
| Skip a boss intro | Enter, Escape, Space or click | Tap anywhere |
| Pause or resume | P or Escape | Pause and Resume |
| Toggle sound | M | Speaker |

You can disable boss intros, screen shake and full-screen flashes in the pause menu. Switching away pauses combat.

## Five changes from v2

1. **A choice on the first shot.** Orbiting Sparks guards close range, Volt Chain arcs between enemies, and Seeker Flock fires homing darts. The last selection carries over. The Foundry can still add starting abilities.
2. **Clearer evolutions.** Each level restores 5 HP, plus 2 HP per Forge Heart rank, up to your maximum. Cards show matching powers and what the next rank adds. Completing a pair guarantees an evolution offer on the next level, with one free reroll each run. There are 10 abilities, 15 stat upgrades and 14 evolutions.
3. **Overdrive.** Five kills normally charge a Star Surge. Surge kills count toward chains but do not recharge the blast. Every multiple of 20 kills in an unbroken chain can start five seconds of double fire rate, two extra piercing bolts per volley, a pickup sweep and 8 HP. Active Overdrive cannot stack. Taking damage breaks the chain and preserves the buff and surge charge.
4. **Boss duels.** The first boss rotates after each completed run. You face all nine before any repeats in a run. Illustrated 2.8-second intros pause combat. Each changes attack patterns at half health. A victory clears hostile shots, restores up to 35% health and grants a brief shield. The first duel starts after 70 seconds of play, then the next boss arrives 70 seconds after a defeat.
5. **Feedback and readability.** Pixel sprites, gem trails, forge bursts, escalating pickup notes and distinct boss sounds mark progress. The arena rotates on phones. The HUD, upgrade hand, Foundry and results adapt to portrait and short landscape screens.

## Breaking a boss guard

The four gold segments on the left of the boss health bar each protect 10% of its maximum HP. Auto-fire and abilities can burn through the other 60%. When only gold remains, auto-fire focuses on the swarm.

- **Dodge a marked attack** to shatter a segment and remove its health. Move clear or time a dash through the impact. The counter tracks your progress toward four.
- **Get caught** and the boss repairs one segment, up to four. A passive shield or brief immunity after leveling can protect your HP, but neither counts as evading. Ordinary contact and hits from the swarm never repair the guard.
- **Break all four** and the guard stays down. If the gold was all that remained, the last dodge wins the duel. A volley, a charge with its follow-up shots, or a trail of explosions each counts as one attack.

The first boss has 6,000 HP, including 2,400 guarded HP. A marked hit starts at 36% of your maximum HP when the duel begins, rounded to the nearest point before armor. Each later encounter adds 0.9 percentage points up to 43.2%. The boss's ordinary touch deals 60% of that attack damage before armor.

## Boss patterns

| Boss | Dodge | At half health |
| --- | --- | --- |
| Dreadforge | Move between the marked fire trails | Alternates wide fans with radial volleys |
| Frostwing | Leave the marked circle | Marks three circles at once |
| Tidebell | Fly into a blue bubble before the flood | Leaves one smaller shelter |
| Voidseer | Step between the parallel beams | Crosses the beams into a grid |
| Gearheart | Step between the clock hands as they stop | Adds a fourth pair of hands |
| Thornmaw | Move closer or farther to leave the thorn ring | Adds a second ring |
| Stormtalon | Pass through the gap in the lightning wall | Narrows the gap and alternates sweep directions |
| Sunclaw | Sidestep the charge after the lane appears | Charges faster and fires a volley on impact |
| Ashcoil | Keep moving away from each fire mark | Tracks six locations with faster explosions |

## Foundry

Teal gems boost score. Completed runs award Star Dust based on survival time, score and Star Surges. Abandoning a run forfeits its rewards.

The Foundry offers **21 permanent upgrades across 177 ranks**. Gold diamonds mark categories with an affordable purchase. Each category tracks its own ranks. Original v3 ranks and unspent Star Dust carry over. All 13 original upgrades have higher caps. Each rank beyond the previous cap costs twice as much as the one before it. Buying every rank from scratch costs 184,023 Star Dust.

| Category | New upgrades |
| --- | --- |
| Survival | Slipstream shortens the dash cooldown. Star Aegis blocks a hit and recharges. Forge Heart improves level-up healing. |
| Power | Deadly Edge strengthens critical hits. Star Lance adds bolt pierce. Flare Dash fires a ring of bolts when you dash. |
| Magic | Star Reach widens Star Surge. Chain Anchor gives you more time between kills. |

Progress and preferences use local storage under `starsmith.v3.save` and `starsmith.v3.settings`. The v2 save is separate. Saves are local to the browser and origin. A standalone file and a hosted copy may have different saves. If storage is blocked, progress lasts for the session.

## Verification and credits

Run `npm test` for simulation, boss cadence, stationary builds, dodge and guard mechanics, attack patterns, build choices, UI integration, touch input, rotation, surge timing, Foundry costs and compatibility with earlier saves. The headless tests use Node and browser stubs.

[Jersey 10](fonts/LICENSE) is bundled under the SIL Open Font License. [Artwork and prompts](ART.md) document the generated illustrations. Sound effects are synthesized with Web Audio.
