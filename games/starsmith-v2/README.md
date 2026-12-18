# ⚒ STARSMITH II — Ember Rising

The next-level version of **Starsmith**: still a zero-build, instant-start browser roguelite where combat is automatic and you only move, aim, and dash. V2 makes the power curve faster, gives every kill streak a payoff, adds more build variety, and upgrades the arena presentation without burying the game in menus.

## ▶ Run it

Serve this folder (browsers block ES modules on direct `file://` pages):

```bash
npm start
# or: python3 -m http.server 8000
# then open http://localhost:8000
```

No installed dependencies, build step, external fonts, or network calls are required.

## 🎮 Controls

| Input | Action |
| --- | --- |
| `WASD` / arrow keys | Move |
| Mouse | Aim Nova Beam and inspect targets |
| `Shift` / `Space` | Flame Dash (brief invulnerability) |
| `1` `2` `3` | Pick a forge while levelling |
| `R` | Reroll level-up choices (Starmind meta upgrade) |
| `P` / `Esc` | Pause / resume |
| `M` | Mute / unmute |
| Touch drag | Steer with the on-screen virtual stick anywhere on the arena |
| `Enter` | Start from the main menu |

## ✦ What is new in v2

### Faster, more satisfying progression

- Early XP costs are sharply reduced, enemy XP drops are larger, and pickups magnetize sooner and home after a few seconds. Players now make several build choices in the first minute and roughly ten in the first seventy seconds.
- New accounts get a guaranteed fresh ability among their early level-up cards. Upgrade weighting deliberately favors unowned abilities and evolution-ready picks.
- The Foundry is cheaper and more generous, with permanent upgrades that noticeably change the opening moments of every run.

### Star Surge — the chain payoff

Every kill builds a short combo window and one Star Surge charge. At full charge (five by default), your ember automatically detonates a shockwave that damages and pushes the nearby swarm. The blast size and damage scale with your current chain, and surge kills do **not** recharge the next surge. Elites can drop a charge, while bosses drop three.

On-screen chain and surge meters show exactly how close the next payoff is.

### More interesting builds, still simple to choose

- **6 abilities:** Orbiting Sparks, Nova Beam, Molten Aura, Meteor Rain, Volt Chain, and new **Pulsar Nova**.
- **7 evolutions:** the five originals plus **Absolute Zero** and **Thunder Orbit**.
- **15 run-time stats** including **Surge Sigil**, which shortens surge charges and boosts surge damage.
- **13 permanent Foundry upgrades** including **Starmind** (better picks and rerolls) and **Surge Seal** (start charged).
- More target-aware effects: meteors prioritize dense groups, novae knock back crowds, and bursts feel distinct from one another.

### Short, readable realm events

A compact event chip cycles through three nine-second events:

- **Meteor Storm** — extra meteors rain on the densest groups.
- **Ember Tide** — faster, hotter attacks while the arena burns warm.
- **Gravity Well** — lingering violet vortices pull enemies together and scorch them.

Events never require extra controls or input.

### Visual and feel upgrades

- Layered nebula, constellation lines, rune ring, drifting embers, twinkling stars, and event tinting.
- Redesigned stylized player sigil with comet wings, a rotating eight-point core, dash halo, and a non-flat molten aura.
- Clearer enemy silhouettes, built-in impact flashes, colored projectile trails, multi-layer chain lightning, expanding nova rings, meteor warnings, gravity vortices, and a cursor aiming reticle.
- Rebuilt HUD with combo chip, surge pips, event chip, boss countdown, abilities, and touch hint.
- Cleaner menu, level-up cards, game-over summary, Foundry, new-best badge, rerolls, keyboard picks, and responsive phone layout.
- Portrait phones switch to a taller logical arena rather than shrinking a landscape strip.

## 🧭 Game loop

1. Enemies close in from every edge while your bolts fire automatically.
2. Purple XP motes level you up; teal shards add score; gold orbs charge or trigger a Star Surge.
3. Pause briefly on level-up and choose one of three forges. Unowned abilities and ready evolutions are weighted heavily so choices matter without slowing the run.
4. Chain kills to grow the Surge. The combo window tightens as it grows, so keeping the momentum is the central skill expression.
5. Survive bosses, elites, and events. Star Dust banks between runs and buys permanent Foundry upgrades.

## 🧱 Architecture

All game code remains small, local, and dependency-free:

```text
index.html            UI shell and overlays
css/style.css         Responsive cosmic interface
js/config.js          Tunables, enemies, forges, evolutions, Foundry catalog
js/build.js           Stat calculation, offers, starting abilities
js/meta.js            LocalStorage progression
js/audio.js           Procedural Web Audio SFX
js/particles.js       Bursts, trails, rings, damage text
js/entities.js        Player, enemies, pickups, bullets, meteors
js/game.js            Simulation, abilities, events, rendering
js/main.js            DOM controller and bootstrap
test/smoke.mjs        Core logic and render smoke test
test/boss-cadence.mjs Boss and opening-wave cadence regression
test/v2-features.mjs  V2 systems regression
test/dom.mjs          Main/UI integration test
```

## ✅ Tests

```bash
npm test
# or run each file directly:
node test/smoke.mjs
node test/boss-cadence.mjs
node test/v2-features.mjs
```

## 💾 Persistence

Star Dust, Foundry levels, runs, and personal bests use `localStorage` key `starsmith.v2.save`. V2 keeps its own save so it can live alongside v1 without overwriting it.
