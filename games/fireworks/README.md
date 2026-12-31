# Hanabi

Open index.html directly in a modern browser. This is a standalone, client-side fireworks show. No build, service or account is needed.

## Security contract

- Fully public static game for anonymous visitors. All data and assets are public. No machine principals, capabilities, scoped objects or admin override.
- No browser writes to a server, uploads, application requests, CSRF surface, private storage, external services, logs or persistent state. Static files may be publicly cached. The browser discards the simulation on exit.
- Fixed HTML, local scripts and styles, local landscape, canvas rendering and opt-in Web Audio. Input is restricted to local pointer positions, keyboard shortcuts and predefined controls. Cap launch rate, live shells, particles, voices and drawing resolution. Test invalid input, repeated firing, resource bounds and offline operation.
- No deployment, migration, secrets or legacy dependencies. Remove this directory to roll back.

## Watching and playing

The site automatically serves this folder at `/fireworks/` on startup. The standalone file also works offline. The show starts muted, and starts paused if the device requests reduced motion. It contains bright flashes and sudden sounds.

| Action | Control |
| --- | --- |
| Browse the 30 shells | Swipe or drag the strip, use the mouse wheel over it, or click either chevron |
| Browse with the keyboard | Tab to a shell, then use Left, Right, Home or End |
| Select and fire a shell | Click its thumbnail or press Enter on the focused shell. Keys 1–9 and 0 fire the first ten |
| Aim the selected shell | Tap or click the sky |
| Zoom | Scroll over the sky or use Settings |
| Toggle automatic launches | A |
| Trigger a 15-second finale | Enter |
| Toggle sound | M |
| Pause or resume | Space |
| Show or hide controls | H or double-tap |
| Fullscreen when supported | F |

Settings includes volume, wind and zoom. The view stays pointed at Mount Fuji. Auto show interleaves the 24 new patterns with classic salvos. The finale runs independently of Auto show. Turning Auto show off lets the current launches finish.

## Simulation

- `show.js` simulates motion in metres and seconds. Stars expand in three dimensions, decelerate in moving air, shed embers, change colour and fall under gravity. The longer-lived willow uses a decreasing drag coefficient. The camera projects the scene in perspective and converts sky clicks back to world coordinates.
- `renderer.js` projects the trajectories into a WebGL 2 scene. The shader combines streaks, cooling sparks, a low-resolution pass for illuminated smoke, bloom and a distorted reflection of the current frame. Without WebGL 2 the game uses a simpler Canvas 2D renderer with the same 3D motion. The Mount Fuji backdrop uses a generated panorama.
- `sound.js` combines short recorded transients, synthesized pressure pulses, filtered noise, whistles and crackling. Each source is panned and delayed by its distance from the camera at 343 m/s. Discrete echoes and a stereo impulse response simulate the surrounding shores. A pause suspends Web Audio and the simulation together.
- `app.js` handles input, reduced motion, visibility changes and adaptive resolution. The simulation caps the number of live stars at 5,400 and uses a circular pool of 46,000 embers. It allows at most 56 concurrent sound sources.

## Adding a shell

Append a `pattern` to the `shells` array in `show.js`. Each `layer` specifies a star count, a colour and optional settings. Without a shape the stars spread over a sphere. A shape function takes a star index, the count and the burst centre, and returns an initial direction vector scaled by the desired relative speed.

For example, this adds two tilted rings around a central burst.

```js
pattern('Twins', [
  layer(84, pink, { shape: circle(.95, .55), end: gold }),
  layer(84, blue, { shape: circle(.95, -.55), end: silver }),
  layer(52, lemon, { power: .28, trail: .48, shed: 8 })
], { whistle: true, preview: 1.1 })
```

The selector draws a thumbnail by simulating the burst for `preview` seconds. The automatic show cycles through the patterns in order. Keep the six classic shells in place because the opening and finale reference them by index.

## References and assets

The fireworks are original procedural effects. No video is embedded. Reference footage on Wikimedia Commons informed the timing and appearance.

- [Bentenjima Fireworks 01](https://commons.wikimedia.org/wiki/File:Bentenjima_Fireworks_01.ogv) shows rising comets, nested shells, colour changes and the audible delay after a flash.
- [Videos of fireworks in Basel 1](https://commons.wikimedia.org/wiki/File:Videos_of_fireworks_in_Basel_1.ogv) shows overlapping salvos and coloured light in lingering smoke.
- [Salt Lake City Independence Day Fireworks](https://commons.wikimedia.org/wiki/File:Salt_Lake_City_Independence_Day_Fireworks.ogv) shows individual trails and falling sparks against dark sky.
- [Fireworks.ogg](https://commons.wikimedia.org/wiki/File:Fireworks.ogg) by Stephan, released into the public domain via pdsounds.org, supplies six brief attacks near 64.965, 70.925, 87.130, 94.125, 96.420 and 100.920 seconds. Each excerpt starts 16 ms before the peak and lasts 240 ms. They were downmixed, high-pass filtered, faded, normalized, and stored as 24 kHz mono PCM in `reports.js`.
- `fuji.webp` is an AI-generated illustration of the lake at night. The crest and shell thumbnails are original SVG and canvas drawings.

## Checks

Run from the repository root.

```sh
npm test -- tests/unit/fireworksGame.test.js --coverage=false
PLAYWRIGHT_MODULE=/path/to/playwright node tests/browser/fireworks.cjs
```

The browser check requires Chromium with WebGL 2 support. It also forces the Canvas 2D fallback, checks the app offline at desktop and phone sizes, and renders audio in offline contexts at 44.1 and 48 kHz.
