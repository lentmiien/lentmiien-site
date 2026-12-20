# Sky Parade

An arcade flight for young pilots. Fly with a bear over Haven Cove, Candy Clouds and Frosty Peaks. Each trip takes about 80 seconds. The plane handles speed, turns, climbing and descending. Every pilot reaches the finish, even with no input. There are no crashes, lives, countdowns or lost prizes.

## Play

The site's games directory discovers this folder at **/sky-parade/** on startup. Sky Harbor and Rocket Rally have their own folders and saves. To run this game alone, use a local static server from the repository root and open http://127.0.0.1:8767/ in a WebGL 2 browser.

```sh
python3 -m http.server 8767 --bind 127.0.0.1 --directory games/sky-parade
```

All assets are included. The source uses ES modules and needs HTTP. No build step or package installation is required.

Choose an island by pressing its name, pick a paint colour and press **Fly!**. Your first flight can be completely hands-free.

| Action | Keyboard | Mouse or touch |
| --- | --- | --- |
| Steer | Arrows or WASD | Drag anywhere or use the blue stick |
| Follow the route | Release the controls | Let go |
| Spin | Space | Tap Spin |
| Pause or resume | P or Escape | Pause or Resume |

- Nudge toward a green gem when its arrow appears. Guidance takes you the rest of the way unless you steer away. Each island has seven gems. Found gems turn into extra stars next time.
- Tap when the spin button glows to roll through a ring. Spins also pop nearby balloons and collect stars. Finishing earns bronze. Spin through 5 of the 16 rings for silver or 10 for gold.
- Collect stars and pop balloons for points. Chain pickups within 2.4 seconds to raise the bonus up to double. Rockets add visible engines or boost the jet flames. The magnet reaches stars and balloons up to 15 metres away. The crown doubles points. Powers can overlap.
- The speaker toggles sound. The game pauses on focus loss. Reduced motion keeps the plane upright during spins and disables camera zoom and confetti, with the same scoring.

## Progress

**Upgrades** spends collected stars to add two seconds per level to a power on all future flights. The five upgrades for each power cost 20, 50, 100, 175 and 250 stars. **Records** shows lifetime totals, best scores, gems, best ring spin counts and highest medals per island. Ending a flight early keeps earned points, stars and gems. Medals require a finish.

**Hangar** lets you equip planes and wing trails. Every plane handles the same. Haven Cove, Candy Clouds, the Kestrel Cub, six paint colours and Cloud Puff trails are available from the start.

| Prize | How to earn it |
| --- | --- |
| Bumble Bee biplane | 15,000 lifetime points |
| Frosty Peaks | 50,000 lifetime points |
| Comet Jet | 120,000 lifetime points |
| Berry Pop, Mint Twist and Supernova trails | Find 3, 12 and 21 gems respectively |
| Sunburst and Rainbow trails | Earn gold on one island and on all three respectively |

Progress is saved automatically in this browser under `sky-parade.v1`. Clearing site data removes the save. If browser storage is blocked, the game works in memory until reload.

## Checks

Run the standalone tests from the repository root.

```sh
node --test games/sky-parade/tests/*.test.mjs
```

The optional browser check plays a whole flight using Chromium, including a simulated phone with multi-touch. Start the local server above, then run the following with an existing Playwright installation.

```sh
node games/sky-parade/tests/browser-smoke.cjs
```

Set `PARADE_URL` to override the local address (include the trailing slash), `PLAYWRIGHT_MODULE` or `CHROMIUM_PATH` to use existing installations and `PARADE_SHOTS` to an existing directory for screenshots.

## Security contract

Fully public anonymous play, using only public, cacheable static files. No machine principals, capabilities, object scopes, admin operations, server writes, sessions, CSRF requirements, uploads, private media, game logs or outbound services. Only fixed game art and text and validated numbers render through WebGL, canvas and DOM text. The game bounds time steps, controls and active objects. Non-sensitive progress and preferences stay in a bounded browser save until site data is cleared, with in-memory fallback. Treat storage as untrusted and test bad values, oversized records, unavailable storage and local-only assets. No server privileges or migration.

## Credits

- The game uses Sky Harbor's world axes and draws on Rocket Rally's progression, interface icons and local assets. The courses, toy scenery, planes, pickups and game logic live entirely in this folder.
- [Local Three.js modules](vendor/README.md) are distributed with their [MIT license](vendor/THREE-LICENSE.txt).
- Lilita One by Juan Montoreano is bundled under the [SIL Open Font License](assets/LilitaOne-OFL.txt).
