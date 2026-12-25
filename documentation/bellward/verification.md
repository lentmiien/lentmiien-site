# Checking the Bellward demo

[Try the demo](README.md#try-the-local-demo) · [Expansion guide](expansion-development.md) · [Playtest cards](design/roadmap.md#blind-playtest-cards) · [Assets](../../multiplayer/bellward/ASSETS.md)

**Scope.** These checks use a fresh in-memory world and synthetic principals on loopback. The Games listing uses the signed-in playtest policy. No test signs in to the live site. Run the browser scripts one at a time. Each starts and stops its own server and browser. The standalone [preview](../../tests/browser/bellward/preview.cjs) is for manual play.

## Market, recovery and combat · 25 December 2026

With Node 26.13.0 the 229 focused checks passed. The full run with coverage passed 8,240 tests in 552 suites and skipped 338 tests in 23 suites. See the [repository test guide](../testing-guide.md) for gated checks.

| Trial | Observed result |
| --- | --- |
| Interrupted purchase | Lost the catalog request, then the reply to an order for two reeds after the server charged six marks. Injected a 502 and a truncated JSON body. The same browser document resumed with six marks and two reeds. The company server received only one settled purchase. |
| Movement and access | A timed-out movement update led to a neutral poll without held input or a queued action. The local readout retained the failure. A subsequent HTTP 403 stopped polling. |
| Shops and crafting | The signed-in preview bought at [Nim’s stall](Market.webp), filtered recipes by ingredient, readiness and slot, then sold one reed in a 375-pixel viewport. Unit checks cover all sale values, quest awards, other outfits, stale offers, ownership and capacity. |
| Cinder and enemies | The [combat replay](../../tests/browser/bellward/combat.cjs) placed a caster within sight of two moths. Main and secondary hits shared one contact time. A repeated snapshot made no new hit. Checked a basic wand shot, [Flashfire](Flashfire.webp), a sword, a [copperback hit](Copperback.webp), reduced detail and reduced movement. |
| Area changes | Four circuits with eight simulated couriers stabilized at 140 textures, 789 buffers, 62 programs and 424 vertex arrays each. Counts alone cannot tell us how many bytes a scene uses. |
| Eight sessions under delay | With 0, 90, 180 and 280 ms added delay, update spacing at the 95th percentile was 129, 131, 216 and 295 ms. Travel stayed at 6 m/s through 180 ms and dropped to 5.14 m/s at 280 ms. No pacing refusals in the samples. |

The [benchmark](../../tests/browser/bellward/benchmark.cjs) used one Chromium renderer on integrated AMD Radeon graphics and seven additional HTTP clients in the court. At 1920 × 1080 the court with eight couriers averaged 59.25 fps on automatic detail and 60 fps on reduced detail over four seconds each. The new residents brought the main pass to 352,059 and 349,303 triangles respectively, about 28,200 more than the earlier samples below. This remains above the 300,000 target. Reduced detail saves shadow work and pixels but retains the nearby people. On the automatic solo trip, the worst frames near arrival were 16.8 ms in the Downs and 33.3 ms in Stillwood. Static responses including the catalog totalled 10.76 MB. The catalog alone was 36,755 bytes, including 26,091 bytes of field definitions.

Also reran two-player entry, loadouts and overflow, lock-on, controls, touch, shared loot and the long loot menu in Chromium. The fixtures use local synthetic sessions. The [connection notes](expansion-development.md#diagnosing-interruptions) describe how to compare actual devices. Household WiFi, production request latency and database-backed sign-in remain unmeasured.

## Signed-in playtest review · 24 December 2026

The test release enables a single in-memory company. A restart clears the characters, pending awards and field state. The [current screenshots](README.md) show the playtest interface. The [earlier reel](Bellward.mp4) records the first art study, before custom actions, private rooms and the slower progression curve.

| Trial | Observed result |
| --- | --- |
| Joining from Games | Two independent browser contexts opened the listing, saw each other, changed visible gear, toggled full screen and configured separate shortcuts. Both entered private rooms. One stored and retrieved a tonic across a page refresh and returned to the other player in town. |
| Skills and inventory | A level-three character selected Vanguard, learned Bell Rush, assigned key 9, lost the binding after changing path and used the skill after changing back and rebinding. A simulated clock exercised two full inventories, oldest-first recovery into pack, expiry of a second silk and recovery into room storage. |
| Targeting | Continuous lock followed a moving hare. Forward stopped at contact. Cycling maintained the lock and releasing it restored camera-relative movement. |
| Solo investigation with sound | A new courier met the guild trainer, collected hides, reed and ore, equipped a coat and sabre, walked quietly past moths, fought for silk, dodged one pulse, took the other, repaired Pell’s kite and brought the missing note to Sela. About 204 seconds with scripted navigation. |
| Survey with sound | A second fresh courier heard all three vanes, went east around the clearing and returned at level one with 78 HP, one hide, no combat EXP and no progress in Sela's story. About 162 seconds. |
| Two rendering clients | Each saw two identical hides with different deadlines. A friend travelled home before settlement. Each received one hide. On a separate run the server rejected a deliberately late pass and both clients recovered the results. |
| Eight HTTP sessions | Four shared the first hunt. One moved across the Downs to join three others. Only that courier saw both entries and earned 8 EXP. The solo hunter earned 12 EXP and one immediate hide. The other six earned 4 EXP each. One high roll, one fallback award and one solo drop yielded three hides. A ninth session was refused. |
| Controls | The camera orbited, zoomed and retreated from walls. Two-finger controls, cancelled taps, keyboard navigation and a ten-item list passed in Chromium. A focused item could expire without Enter activating its replacement. |
| Assets | Rebuilt both GLBs and ten landscape WebPs in a scratch directory from the [listed inputs](../../multiplayer/bellward/ASSETS.md). The outputs matched byte for byte. The [field sheet](design/foundry-march.svg) matched the authoring data. |

On Node 26.13.0, all 209 focused checks passed. The full Jest run with coverage passed 8,220 tests across 551 suites and skipped 338 tests across 23 suites. See the [repository test guide](../testing-guide.md) for externally gated checks. No live accounts, database recovery drill or production environment were exercised for this review.

These are repeatable development runs. The scripts know the paths. They cannot establish whether a newcomer will notice the road, understand a roll or want to come back. Run [the blind playtest cards](design/roadmap.md#blind-playtest-cards) with friends before expanding. In particular, record the time until the last friend has a coat and whether anyone waited at the forge for a pending result. Profile long frames on approach, close-up animation over slopes and eight actual devices before settling the first release budget.

## Automated checks

Run from the repository root with the Volta version in `package.json` and dependencies installed. The study uses the existing Express session, CSRF, Pug and capability middleware. No site database, real login, setup pipeline or application scheduler is needed.

```sh
node --version
npm test -- tests/unit/bellward tests/unit/navbarLayout.test.js --coverage=false
node tests/browser/bellward/expedition.cjs
node multiplayer/bellward/scripts/map-march.cjs --check
node multiplayer/bellward/scripts/starter-guide.cjs --check
npm test
```

| Scope | What a failure can mean |
| --- | --- |
| [Security](../../tests/unit/bellward/security.test.js) | Access granted to the wrong principal, policy or parser ordering changed, missing CSRF checks, exposure of the play bundle during maintenance or unbounded input |
| [Market](../../tests/unit/bellward/market.test.js) | Replay, remote sale, pricing loop, duplicate gear, coins from animals, changed pack after a refusal or an outfit losing equipped gear |
| [Fields](../../tests/unit/bellward/fields.test.js) | An unreachable site, blocked road, broken sight line, hostile on safe ground, incorrect hearing, patrol or leash regression |
| [World](../../tests/unit/bellward/world.test.js) | A ninth seat, lost character, invalid movement, broken story, job, credit, route or recovery |
| [Survey](../../tests/unit/bellward/survey.test.js) | Shared instead of personal progress, a repeat reading, remote activation, a second reward or a change to unrelated story state |
| [Hart](../../tests/unit/bellward/hart.test.js) | Missing threshold, hidden damage, wrong range, blocked heal, overlapping attacks or premature quest or loot credit |
| [Loot](../../tests/unit/bellward/loot.test.js) | Wrong membership, claim replay, early grant, tick duplication, timer reset, bad tie or draw, or multiple copies credited |
| [Commands](../../tests/unit/bellward/commands.test.js) | An unknown action, slot, item, quantity, ability, ownership field or invalid shape reaches the simulation |
| [Progression](../../tests/unit/bellward/progression.test.js) | Wrong EXP scaling, skill order, damage, effect or cooldown, or an early respawn |
| [Inventory](../../tests/unit/bellward/inventory.test.js) | Incompatible gear, unexpected auto-equip, a free heal, lost item, cross-room data or a renewed expiry |
| [Asset fixtures](../../tests/unit/bellward/assets.test.js) | Missing joint, invalid clip reference, external dependency or broken download budget |

[Split company](../../tests/browser/bellward/expedition.cjs) sends real requests with eight separate synthetic login sessions. It runs without a renderer. Four friends kill a hare. One joins a second group across the field. Both groups earn their own hide. An eighth player hunts alone, receives an immediate award and is refused access to the other two drops. The script waits for both one-minute deadlines and checks EXP, clocks, membership, winners, private receipts and every inventory. It also checks ninth-session refusal. Allow around 85 seconds.

For an isolated fight comparison, use `node multiplayer/bellward/scripts/measure-combat.cjs`. See the [results and assumptions](design/calibration.md) before drawing balance conclusions.

## Browser runs

The scripts use Playwright separately from Jest. With an existing installation available to Node, run each script directly. On a POSIX host the following uses a temporary npm package and the matching Chromium without adding repository dependencies.

```sh
npm exec --yes --package=playwright@1.55.1 -- playwright install chromium
npm exec --yes --package=playwright@1.55.1 -- sh -ec '
  export NODE_PATH="$(dirname "$(dirname "$(command -v playwright)")")"
  node tests/browser/bellward/playtest.cjs --capture
  node tests/browser/bellward/reconnect.cjs --capture
  node tests/browser/bellward/combat.cjs --capture
  node tests/browser/bellward/loadouts.cjs --capture
  node tests/browser/bellward/lock.cjs
  node tests/browser/bellward/controls.cjs
  node tests/browser/bellward/touch.cjs
  node tests/browser/bellward/loot-menu.cjs
  node tests/browser/bellward/rendering.cjs
  node tests/browser/bellward/cooperation.cjs --trace --settle
  node tests/browser/bellward/cooperation.cjs --trace --late
  node tests/browser/bellward/latency.cjs
  node tests/browser/bellward/journey.cjs --sound --capture
  node tests/browser/bellward/journey.cjs --sound --survey --capture
  node tests/browser/bellward/benchmark.cjs --party
  node tests/browser/bellward/benchmark.cjs --party --low
'
```

- [Playtest](../../tests/browser/bellward/playtest.cjs) walks two synthetic site members through Games, visible changes, custom keys, full screen, room privacy and rejoining.
- [Recovery and market](../../tests/browser/bellward/reconnect.cjs) intercepts requests in the browser while using the actual preview router and market. Test the reply lost after settlement, multiple failures, neutral rejoin and access denial.
- [Combat](../../tests/browser/bellward/combat.cjs) replays simulation snapshots in the real WebGL client. Use `--capture` to inspect the charge, bolt, primary and splash impacts, embers and enemy hit at fixed times.
- [Loadouts](../../tests/browser/bellward/loadouts.cjs) exercises a learned skill and two full inventories by intercepting the test page’s requests with a separate server simulation and controlled clock. No game endpoint accepts overrides.
- [Lock-on](../../tests/browser/bellward/lock.cjs) checks known targets, movement and camera release against the running world.
- [Controls](../../tests/browser/bellward/controls.cjs) checks a real client, including camera limits and collision, keyboard movement after orbit, wardrobe, menu focus, reduced detail, map dimensions, local requests and optional audio output. It probes layout at smaller viewport sizes.
- [Touch](../../tests/browser/bellward/touch.cjs) uses a touch-enabled Chromium context. It checks for clipped or overlapping controls with simultaneous loot, quiet walking, targeting and storage warnings from 320 × 640 to 768 × 1024, including landscape. It checks a two-finger zoom against Sela’s projected position, an orbit and immediate reset, dragging off a button to cancel, quiet walking with a second finger on the stick, release of the movement stick after a road crossing, targeting and the kit in both orientations. Touch hardware and screen readers still need hands-on checks.
- [Rendering](../../tests/browser/bellward/rendering.cjs) presents a simulated group of eight, all six weapons and four wardrobe variants through repeated field changes. It checks WebGL resource counts after warming up. This isolates the renderer from network timings.
- [Long loot list](../../tests/browser/bellward/loot-menu.cjs) isolates the Pug template and the live loot module with ten identical hides and eight responses per item. It verifies keyboard and touch choices, close-button access while scrolled down, the return to an unanswered item and focus when a row expires. This check uses synthetic snapshots and no graphics context.
- [Cooperation](../../tests/browser/bellward/cooperation.cjs) runs two separate browser sessions and an independent third principal. It checks the reward range shown on assessment, shared EXP, visible choices, disabled repeat actions and refusal of an outsider's vote. The longer `--settle` route kills a second hare, separates the party and waits through both real one-minute deadlines. One hide must reach each inventory. Before the first pass leaves, the script simulates a hidden document. It checks that a pending decision still goes out with zero movement. This exercises the client branch without suspending the browser process. Use `--trace` for a concise state history. Run again with `--late` to hold the second pass in transit until the item expires. Check for “Sending pass”, a refusal, recovery and the two correct awards.
- [Journey](../../tests/browser/bellward/journey.cjs) follows the actual roads in both directions. A single courier accepts both jobs from residents, visits Orrin, fights hares and a copperback, gathers, equips Vey's coat and tempered sabre, sneaks past moths, engages one, draws the Hart's attention, steps outside the first pulse, withstands the second, repairs Pell's kite and returns the note. It takes several minutes. Omit `--sound` for the silent run. With `--capture` the script prints a temporary folder of PNGs, outside the repository.
- **Survey** adds `--survey` to select a separate trip. A new level-one courier meets Toll, visits each vane, checks the map and journal, slips around the Hart and returns to Toll. Verify that one hide reaches the pack, the courier has no EXP and Sela’s investigation has not started.
- [Latency](../../tests/browser/bellward/latency.cjs) adds a delay to one Chromium session and keeps seven other sessions active through HTTP. It measures movement along the north road through the city and reports response spacing and pace refusals. A loopback fixture cannot measure a real household’s packet loss or the production cost of database-backed roles and sessions.
- [Benchmark](../../tests/browser/bellward/benchmark.cjs) samples one rendering client. `--party` adds seven other active HTTP clients in town and checks that the ninth is refused. Use `--native` to turn off automatic resolution adjustment, or `--low` to force reduced detail. The [launcher](../../tests/browser/bellward/launch.cjs) tries hardware rendering on supported Linux hosts and can fall back to software WebGL. Software timings and timeout failures are poor evidence about GPU frame rates.

## What to measure

At a 1920 × 1080 viewport record the reported buffer size, frames in four seconds, median and 95th percentile frame time and response sizes. The script counts geometry submitted to WebGL including instancing. Main-pass triangles include hidden surfaces that may later fail depth testing. The 95th percentile that includes shadows accounts for frames where the shadow map is refreshed. Counts exclude browser text and page compositing. Separately watch the worst frame around each crossing.

## December 2026 measurements

These numbers describe one local development computer. They establish checks for future changes. Re-run on the target hardware before setting release budgets.

### Looking north

Chromium on Linux using ANGLE and an integrated AMD Radeon GPU at a 1920 × 1080 viewport. Each run uses one WebGL client. For the second sample, seven more sessions stand in the court, all visible to the rendering client. They stop before the road trip. Allow 3.2 seconds to settle at each stop and measure the next four seconds. The viewport stays the same as the internal render buffer changes.

| Detail and scene | Buffer | Frames / mean fps | Median / p95 ms | Main calls / triangles | With shadows, p95 calls / triangles | Mean snapshot bytes |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Auto · Larkspire | 1920 × 1080 | 240 / 60.0 | 16.7 / 16.7 | 120 / 234,027 | 185 / 381,087 | 1,174 |
| Auto · eight in court | 1920 × 1080 | 240 / 60.0 | 16.7 / 16.7 | 174 / 323,868 | 303 / 576,742 | 2,198 |
| Auto · Downs | 1920 × 1080 | 211 / 52.8 | 16.7 / 33.4 | 149 / 230,402 | 192 / 322,262 | 3,676 |
| Auto · Stillwood | 1920 × 1080 | 216 / 54.0 | 16.7 / 33.3 | 159 / 255,172 | 207 / 351,792 | 2,916 |
| Reduced · Larkspire | 1146 × 645 | 240 / 60.0 | 16.7 / 16.7 | 119 / 231,271 | 119 / 231,271 | 1,174 |
| Reduced · eight in court | 1146 × 645 | 240 / 60.0 | 16.7 / 16.8 | 173 / 321,112 | 173 / 321,112 | 2,198 |
| Reduced · Downs | 1146 × 645 | 240 / 60.0 | 16.7 / 16.8 | 127 / 193,324 | 127 / 193,324 | 3,676 |
| Reduced · Stillwood | 1146 × 645 | 240 / 60.0 | 16.7 / 16.8 | 129 / 177,774 | 129 / 177,774 | 2,908 |

The runs took 1.37 and 1.36 seconds from navigation to two animation frames after the HUD appeared. Static responses including the page and catalog totalled about 10.73 MB. Snapshots arrived eight times per second. The company in town exceeded the [300k triangle guideline](design/art.md) even with reduced detail. Profile the cost of the seven additional skinned characters and their shadows before adding crowds to the court.

### Running north

Preparation spreads out the cost of a new field. Measure both the whole run and the last 22 frames up to 180 ms after the new location appears. A smooth arrival can conceal a long frame earlier on the road.

| Trip | Whole run p95 / worst ms | Worst near arrival ms |
| --- | ---: | ---: |
| Auto · into the Downs | 16.8 / 16.8 | 16.7 |
| Auto · into Stillwood | 33.3 / 50.1 | 50.0 |
| Reduced · into the Downs | 16.8 / 50.1 | 16.8 |
| Reduced · into Stillwood | 16.7 / 33.3 | 33.3 |

Both approaches still have occasional long frames. Capture a trace of scene creation, buffer uploads and shader compilation on a slower device before deciding which work to split again.

### Eight sessions on the same road

One 960 × 600 Chromium client on the north road, seven independent synthetic sessions in Larkspire. Add a fixed network delay to the browser through Chromium. Run up and down the same stretch of road. Allow 810 ms after changing the delay. Sample server-confirmed positions during each 3.6-second hold, omitting the initial position delta. The first run waited 119 ms **after** each response. The revised client budgets 125 ms from send to send and allows at least 8 ms after a reply, with one request in flight. Use the shortest of the last six reply times, before scene processing, so a slow upload or a burst of new joins does not immediately trigger another send.

| Added delay | Old median gap | Revised median / p95 gap | Old speed | Revised speed |
| ---: | ---: | ---: | ---: | ---: |
| 0 ms | 121 ms | 125 / 129 ms | 6.00 m/s | 6.00 m/s |
| 90 ms | 213 ms | 126 / 136 ms | 6.00 m/s | 6.00 m/s |
| 180 ms | 303 ms | 191 / 193 ms | 4.95 m/s | 6.00 m/s |
| 280 ms | 403 ms | 292 / 294 ms | 3.72 m/s | 5.13 m/s |

No pace refusals occurred in either run. The server grants at most 250 ms of motion per command, so an interval longer than that still costs speed. Keep the cap. Long delays, jitter and real session storage need more study. See [network options](design/online.md#if-network-latency-disrupts-play). At the loot deadline the timestamp of receipt on the server decides. A pending indicator can outlast a slow send and does not extend the window.

### Scene changes

With eight simulated couriers in the rendering test, all four warmed samples returned the same counts of live WebGL objects. They held at 119 textures, 777 buffers, 65 programs and 419 vertex arrays. Object counts alone do not measure the number of bytes allocated or guarantee constant memory use over an evening. The two skinned GLBs passed validation with zero errors and zero warnings.
