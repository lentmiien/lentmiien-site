# Rocket Rally

An arcade driving playground in a seaside funfair. Choose a paint colour, smash toys, jump and earn stars. No damage, lives or time limit. All ages can play on one keyboard or touchscreen.

## Run

From the repository root, serve this directory over HTTP with a WebGL 2 browser.

```sh
python3 -m http.server 8766 --bind 127.0.0.1 --directory games/rocket-rally
```

Open http://127.0.0.1:8766/. The site's existing static games mount discovers this folder at `/rocket-rally/` on startup. No build step is required.

## Play

Pick a colour and press **Play**. Hold the accelerator for a crate, a rocket gift and your first ramp. **Auto gas** lets you concentrate on steering. Braking switches it off.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Accelerate | W or ↑ | Green arrow |
| Brake, then reverse | S or ↓ | Red arrow |
| Steer | A / D or ← / → | Left and right arrows |
| Jump | Space | Jump |
| Pause or resume | P or Escape | Pause or Resume |

- Smash a toy for 100 points or a gift for 200. Each hit within 3.5 seconds adds to your multiplier, up to 5×. Toys return after ten seconds once you've moved away. Running into the bumpers turns the car back toward the park.
- Red gifts attach rocket engines for eight seconds. Purple gifts mount a magnet for twelve seconds and collect toys within 14 metres. Turquoise gifts extend the suspension for fourteen seconds so you can jump higher and smash toys within 16 metres on landing. These powers can overlap.
- The car faces up on the map. Small white dots mark toys, coloured dots show gifts, yellow triangles show ramp directions and gold outlines mark the next gift or beach ball goal.
- Earn a star and 500 points for every goal. The five goals repeat, and the fifth star unlocks a rainbow trail for the rest of the run. **End run** returns to the garage. Starting a new run resets all scores and powers.
- The game pauses if it loses focus. Reduced motion preferences disable barrel rolls and camera zoom effects. You can turn off sound with the speaker button.

## Checks

From the repository root, run the standalone tests with Node.

```sh
node --test games/rocket-rally/tests/game.test.mjs
```

The browser checks use the running local server and an optional Playwright installation with Chromium.

```sh
node games/rocket-rally/tests/browser-smoke.cjs
```

Set `ROCKET_URL` to override the local address, `PLAYWRIGHT_MODULE` or `CHROMIUM_PATH` for existing developer installations, and `ROCKET_SHOTS` to an existing directory for optional screenshots.

## Security contract

Fully public, anonymous play. The game uses only public static assets suitable for normal static caching. No machine principals, capabilities, object scopes or admin operations apply. There are no server writes, uploads, session or CSRF requirements, private files, outbound services or game logs. All player state lives in memory and is discarded on reload. Inputs, time steps, object counts and particle pools are bounded. The game renders local geometry and fixed text or numbers via WebGL, canvas and DOM text. Tests cover invalid input and local-only asset use. No database or deployment migration is required.

## Credits

- Local Three.js modules and MIT license from the project's Island Drive vendor directory. See [vendor notes](vendor/README.md).
- [Lilita One](https://github.com/google/fonts/tree/main/ofl/lilitaone) by Juan Montoreano, bundled under the [SIL Open Font License](assets/LilitaOne-OFL.txt).
