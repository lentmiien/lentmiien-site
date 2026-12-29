# Checking the Bellward demo

[Try the demo](README.md#try-the-local-demo) · [Expansion guide](expansion-development.md) · [Playtest cards](design/roadmap.md#blind-playtest-cards) · [Assets](../../multiplayer/bellward/ASSETS.md)

**Scope.** These checks use synthetic principals. Browser scripts run on loopback with a fresh memory repository. The separate MongoDB drill uses a disposable Docker container. The Games listing uses the signed-in playtest policy. No test signs in to the live site. Run the browser scripts one at a time. Each starts and stops its own server and browser. The standalone [preview](../../tests/browser/bellward/preview.cjs) is for manual play.

## Lynx couriers, pursuit and Thornhush · 29 December 2026

On Node 26.13.0 the [focused run](#automated-checks) passed **586 tests in 24 suites**. Full Jest coverage passed **8,703 tests in 572 suites**. The repository skipped 338 tests in 23 suites under the [fixture rules](../testing-guide.md). No Bellward unit tests were skipped. The world map, March map and starter guide matched their generators.

| Check | Observed result |
| --- | --- |
| [Two looks](../../multiplayer/bellward/ASSETS.md#lynx-pilot) | Selected Ember and Dusk in Larkspire, turned the camera and checked the faces, side profiles and moving tails. Both choices survived checkpoints. Forged owner fields and attempts to restyle in the field failed. In the rendering exercise the two visitors had head-mounted ears and independent moving tails. Neither appeared in the private room. |
| [WebGL resources](../../tests/browser/bellward/rendering.cjs) | Four passes through 13 areas with eight couriers, including both rigs, swapped presets and field gear. Each lap ended with 142 textures, 1,526 buffers, 75 programs and 700 vertex arrays in the headless test. This measures reuse. Frame rate on the player's GPU still needs a separate check. |
| [Targeting](../../tests/unit/bellward/pursuit.test.js) | A runner took a hit at full speed. A trailing attacker drew attention. Splash could turn two pursuers. A narrow damage lead did not switch focus. A taunt took priority for four seconds and a fallen taunter handed the fight to a recent attacker ahead of a closer bystander. |
| [The first nest](design/calibration.md#the-first-nest) | Tested all 15 distinct pairs at levels eight, nine and ten with and without supplies. Separately ran two level-ten parties from the entrance with returning guards. Both survived the boss at nine button intervals. One Kestrel fell after the kill on the optional return sweep. These scripts use known paths and precisely timed dodges. |
| [Medicine](../../tests/browser/bellward/status.cjs) | The action bar and pack agreed on the 15-second wait at 320 × 568. The timer survived disengagement and checkpoint restoration. A premature drink used no item. Ether stayed available. An imported wait longer than the allowed recast failed validation. |
| Travel | The solo browser route reached the Hart, returned to Pell and reported to Sela. Eight independent preview sessions reached Jori, entered Rookfast, visited the court and returned to Crownmead. The [offline itinerary](design/calibration.md#continue-to-level-ten) also reached level ten and accepted the second hunt. |

**Save compatibility.** Existing checkpoints load without migration. An older build will reject a checkpoint containing a lynx appearance or the new Tonic cooldown key. Retain a pre-update save alongside the matching build if rollback is needed. The preview used synthetic state. No production account, database or save was changed.

## Drop chances, rare lives and timed effects · 27 December 2026

On Node 26.13.0 the [focused command](#automated-checks) passed **574 checks in 24 suites**, including the shared ZIP helper and navigation. Full Jest coverage passed **8,641 tests in 568 suites**. The repository skipped 338 tests in 23 suites under its [fixture rules](../testing-guide.md). No Bellward tests were skipped. The maps, atlas, starter tables and [icon key](design/status-icons.svg) matched their generators.

The field checks use the existing eight-seat company, private rooms and one-minute loot box. Scripted journeys that depend on common drops use a fixed percentile of 25 for field draws. Starting the preview manually keeps production randomness. The field percentile is separate from loot votes.

| Check | Observed result |
| --- | --- |
| [Drop boundaries](../../tests/unit/bellward/fieldRewards.test.js) | Tested hide only, tonic only, both and neither with eight nearby players. Each success opened one shared lot. An eel that dropped no materials still gave oil to all seven eligible players. A solo double award filled the pack and sent the second item to the room. A ZIP carrying the maximum 176 open lots restored and settled exactly 176 awards, once each. |
| [Two replacements](../../tests/unit/bellward/fieldRewards.test.js) | Only the selected placeholder could reserve a rare life. Confirmed chance boundaries, the exact hour and half-hour, withdrawal, fresh references, overdue load, wounds and the return to an ordinary life. Invalid species, excessive timers and impossible pending replacements were refused. |
| [Effects and resistance](../../tests/unit/bellward/status.test.js) | Equipment, passives and Bitterleaf reduced duration and magnitude. At 60% resistance Shroud poison still took HP at one and three seconds. The stronger Guard expired back to the weaker Guard. Checked private damage, expiry, defeat, distance, repeated drinks, forged fields, ZIP timers and elapsed offline time. |
| Earlier saves | A synthetic save from `9dccd9f2` kept eight owners, all 86 slots, a waiting hare, an injured moth and all 22 previous item and creature pairs in pending lots. The older reader rejected new character fields. Follow the [backup and rollback instructions](expansion-development.md#deploy-pause-and-recover). |
| Maintenance | The [MongoDB drill](#repeat-the-mongodb-drill) confirmed the single writer, shutdown, offline grant, pause, restart and both collection and ZIP restores. The [desk check](../../tests/browser/bellward/management.cjs) confirmed that maintenance blocked both couriers and the restored company reopened. The [reconnect check](../../tests/browser/bellward/reconnect.cjs) charged only once after a lost reply. |
| [Field view](../../tests/browser/bellward/status.cjs) | Assessed the [Mooncrest hare](Mooncrest.webp) and Lantern moth. Won three items together, drank Bitterleaf, used Tailwind and saw resisted poison in the [strip](StatusBar.webp) and [Stats](TimedStats.webp). The skull damage number appeared, the timers cleared and personal oil disappeared from assessment after the first award. The Stats table fit at 320 pixels. |
| Company | The [expedition](../../tests/browser/bellward/expedition.cjs) confirmed three hunts with changing groups, seven sets of lamp oil for eight hunters and the same split at Jori’s net. The eighth won wax or shell without gaining personal evidence. Both [two-browser runs](../../tests/browser/bellward/cooperation.cjs) passed, including an expired vote. |
| Opening journey | A [fresh Bulwark](../../tests/browser/bellward/journey.cjs) with sound on hunted three hares and a Copperback, wore the coat and tempered sabre, won silk from the Hush moth and antler from the Hollow Hart, then returned for Pell’s pack space and Sela’s pin. The frontier, Brasswind and court hunts passed, including the court route with reduced detail and motion. |
| Presentation | [Touch](../../tests/browser/bellward/touch.cjs) kept all six effects, seven teammates, storage, loot and target controls usable across eleven viewport sizes. Repeated rendering held at 141 textures, 1,464 buffers, 67 programs and 663 vertex arrays after warm-up. |
| [Balance](design/calibration.md#optional-replacements) | All six jobs defeated each rare at its own level. Both prepared pairs cleared every nest resident at all seven action intervals from 125 ms to 2 s. The level-ten solo journey reached the second hunt in 5,619 simulated seconds. Discovery time and how often human players notice the rare signs still need playtesting. |

A separate sample used the server’s default dice. In 100,000 Tuft hare defeats with eight eligible couriers, 87,443 produced only hide, 406 only a tonic, 7,501 both and 4,650 neither. Another 100,000 defeats at each selected slot, always at the first possible moment, produced 1,446 Mooncrest hares in 14,742 eligible draws (9.81%) and 2,813 Lantern moths in 18,424 (15.27%). The shortest intervals between appearances were 3,600 and 1,800 seconds. The automated tests use fixed rolls for boundary checks so natural variation cannot fail a build.

## Job mastery and maintenance backups · 27 December 2026

On Node 26.13.0 all **521 focused checks in 22 suites** passed, including the Emberwake archive tests for the shared ZIP helper. The full coverage run passed **8,553 tests in 563 suites**. The repository skipped 338 tests in 23 suites under its [fixture rules](../testing-guide.md). No Bellward checks were skipped. Field maps, the atlas and the [starter tables](design/starter-guide.md) matched their generators.

| Check | Observed result |
| --- | --- |
| [Skill progression](../../tests/unit/bellward/progression.test.js) | Every job earned exactly one skill per level in both branch orders. The twelve passives stacked with traits and equipment. All six arts checked level, job, costs, effects and recasts. Bindings survived a save and reload. |
| Existing couriers | A synthetic checkpoint from `b1bd5dce` with all six level-ten jobs loaded with EXP and shortcuts unchanged. Each job knew its new action. |
| [Browser combat](../../tests/browser/bellward/combat.cjs) | [Six distinct impacts](MasteryArts.webp) in Thornhush. Contact timing matched on reduced detail. Reduced motion skipped the delay. The repeated rendering test kept live resource counts level across four samples. |
| [Desk and game](../../tests/browser/bellward/management.cjs) | [Mastery](Mastery.webp) fit at 390 pixels. Citadel could be bound on the tenth key. [World backup](Backups.webp) fit at 375 pixels and disappeared on reopen. The operator downloaded a ZIP, edited a courier, rejected a truncated file, cancelled one confirmation and restored the original level while paused. Two-player play, loadouts, frontier and court walks passed. |
| [Access](../../tests/unit/bellward/security.test.js) | Enforced separate grants, maintenance, CSRF, origin, size, content type and rate limits. Reopening or revoking restore access during a streaming upload blocked the replacement. |
| [Restore](../../tests/unit/bellward/backup.test.js) | Verified private data, pending votes, original deadlines, wounds, fresh references and stale edit rejection. Foreign or damaged files left the company untouched. Simulated database failures before and after commit recovered the stored winner without replay. |
| [MongoDB drill](#repeat-the-mongodb-drill) | The ZIP restored into a third, empty database. The stored payload matched byte for byte. Both couriers kept their own data after a new process reopened play. Python’s ZIP reader also verified the single entry and its CRC. |
| [Balance](design/calibration.md#the-first-nest) | Both prepared pairs defeated all eleven residents at 125 ms and one second per action. At 1.5 seconds, the Kestrel pair defeated the boss and all patrols before a returning Cinderback defeated the Kestrel. The solo route to the second hunt finished in 1 hour 31 minutes. |

## Swift Court and Thornhush · 26 December 2026

This pass covers the [open gate, city and audience chamber](design/swift-court.md) and the [first nest](design/calibration.md#the-first-nest). Earlier reports below retain the results for their own builds.

On Node 26.13.0 all **480 checks in 20 focused suites** passed, including navigation. The full Jest run with coverage passed **8,491 tests in 560 suites**. The repository skipped 338 tests in 23 suites under its [fixture rules](../testing-guide.md). No Bellward tests were skipped. The atlas, field maps and starter guide all matched their generators.

| Check | Observed result |
| --- | --- |
| Saved progress | A synthetic company written by the previous build `7eb40be5` loaded and saved again. One character per earlier area kept their field, position, EXP, marks, home, bag and chest. All 73 old patrol slots kept the same species, with fresh life references for live enemies. Two sentries and the eleven nest lives appeared. A separate test keeps the original deadline and reference for an absent Hart. The previous reader rejected the expanded patrol list. It also rejected the new quest, level-ten EXP and rooksteel item in separate checks. Keep the [pre-upgrade backup](expansion-development.md#deploy-pause-and-recover). |
| Disposable MongoDB | The [writer and restore drill](../../tests/integration/bellward.cjs) restored the first courier at level ten with a coat and rooksteel sabre. The second stayed level one with no grants. Successful desk edits rotated their references. |
| Full solo progression | [Normal commands from a fresh character](../../multiplayer/bellward/scripts/measure-journey.cjs) reached the inn, traded with three merchants, crafted and equipped both watch pieces and completed the two city errands. After 5,627.9 simulated seconds the reloaded level-ten Bulwark had the next hunt, 623 marks and a Rookfast home. |
| Two-player nest | From prepared level-ten starts a Bulwark and Cantor defeated all eleven residents in 109.5 seconds. A Kestrel and Cantor defeated 17 in 115.25 seconds, leaving no one alive in the nest. Both pairs survived and received evidence. The boss defeated all six stationary solo jobs and five of six dodging jobs in the [isolated trial](design/calibration.md#the-first-nest). A separate two-player test checked each threshold, a 5.5 m hit and a 5.51 m miss, two lots through restart and a diadem made from the winnings. |
| Field behaviour | A ready swing waited outside reach. Leaving cover and moving back into reach resumed damage. Lethal strikes and a multi-victim pulse passed pursuit to a survivor. Defeat, flight, field departure, seat expiry and a live reset all started gradual recovery when no successor was eligible. Tests covered interrupted healing, empty fields and restart. |
| Streets and doors | An eight-session walk reached Rookfast after Jori’s net. Seven set home at the inn, one made a private deposit and the eighth retained a Larkspire home. All entered court. Seven accepted Elin’s request, Io refused all eight under-levelled couriers and they returned to Crownmead together. A lone level-one courier delivered the signal, crossed the gate and returned to Stillwood. The [intercepted walk](../../tests/browser/bellward/court.cjs) checked home binding, the two shared castle doors, Io’s journal, Lio’s shop, 32 recipes at Senn and 23 at Vey, then the west trail in both directions. |
| Repeated rendering | Eight couriers in all 13 areas, including rooksteel, both new garments and the diadem. Counts remained level across four laps at 141 WebGL textures, 1,464 buffers, 67 programs and 663 vertex arrays. Inspect the [keep](Rookfast.webp), [west arcade](WestArcade.webp), [chamber](SwiftCourt.webp) and [boss](WhiteBough.webp). |

[![Seven companions and the Herald visible in the audience chamber](CourtCompany.webp)](CourtCompany.webp)

The [warning on reduced detail](BoughRing.webp) shows the radius, time remaining and direction to move with sound off and reduced motion on. A Bulwark retreated east while locked, saw the safe message and kept all 132 remaining HP as the note sounded. The same check passed with sound and full detail. A southern approach drew a Briar hind that dealt 24 damage during the warning.

The [eight-session benchmark](../../tests/browser/bellward/benchmark.cjs) ran with one rendering client at 1920 × 1080 on integrated AMD Radeon graphics and seven HTTP clients. Each four-second sample in Rookfast and the chamber produced 240 frames. The median and p95 were 16.7 ms for both. Mean play responses were 3,017 and 2,582 bytes respectively. With reduced detail at a 1,146 × 645 internal resolution the same route produced 240 frames at each stop in the city and hall, with a median of 16.7 ms and p95 of 16.8 ms. Pip and the Herald each appeared alongside seven separate companion labels. The ninth login was refused. Measure other hardware separately.

To repeat the balance route, use the commands under [Automated checks](#automated-checks). To check the player experience, use [the first company hunt](design/roadmap.md#m-the-first-company-hunt) with two friends who have not seen the map. A successful scripted route measures feasibility. Time to discover the forge, learn the tells and regroup after a defeat still needs human playtesting.

## Saved company, inn returns and administration · 26 December 2026

The signed-in application now saves progress. The reports below this section describe earlier builds. On Node 26.13.0 the focused run passed **413 checks in 18 suites** including navigation. The full Jest run with coverage passed **8,424 tests in 558 suites**. The repository skipped 338 tests in 23 suites under its [fixture rules](../testing-guide.md). No Bellward tests were skipped. The map, atlas and starter guide checks matched their sources.

| Check | Observed result |
| --- | --- |
| [Checkpoint and failure tests](../../tests/unit/bellward/persistence.test.js) | Restored job progress, outfit and shortcuts, vitals, quests, marks, storage, harvest and recast times. Rebound pending votes by owner and settled once after restart. Checked expiry during maintenance, a failed write with and without a lost acknowledgement, stale pages, a failed pause, overlapping edits and rejected corrupt versions and contents. |
| [MongoDB drill](../../tests/integration/bellward.cjs) | The first desk read created no save. A second writer was refused. A graceful shutdown preserved two couriers. Gave one an offline coat, paused, replaced the runtime and confirmed it was still closed. Restored the paused document into another empty database and reopened with the same coat. |
| [Two-browser desk](../../tests/browser/bellward/management.cjs) | Raised one job with the quest still active, changed its name twice, added 325 marks online and gave four ore offline. Checked the [desk](PlaytestAdmin.webp) at desktop width and the expanded controls at 375 pixels. Reset only the selected character. Both clients stopped for maintenance. The desk reopened play through Games and one friend rejoined alone. |
| [Rooms and travel](../../tests/unit/bellward/persistence.test.js) | Defeat before a first visit led to the Larkspire room. A synthetic second settlement used the same chest and kept its own inn return after leaving, restarting and dying. An invalid position recovered at home. The second settlement exists only in the test. |
| [Access](../../tests/unit/bellward/security.test.js) | Denied ordinary and revoked grants, stale references, forged edit fields, invalid quantities, wrong origin, missing CSRF and closed assets. Checked that the maintenance desk remains protected while the game is closed. |

The [eight-session expedition](../../tests/browser/bellward/expedition.cjs) delivered exactly three hides from three hunts, including two overlapping lots with different members and one solo delivery. The [two-player trip](../../tests/browser/bellward/playtest.cjs) checked private rooms, storage, loadouts and rejoining. The [connection exercise](../../tests/browser/bellward/reconnect.cjs) verified that a lost purchase reply caused one debit. No production sign-in, site backup or live deployment was used.

### Repeat the MongoDB drill

With Docker running and `mongo:8.0` already available locally, run the following from the repository root.

```sh
node tests/integration/bellward.cjs
```

The script uses a random loopback port, temporary storage and three synthetic databases. It never reads a connection string from the environment. The container is removed in teardown. The [deployment procedure](expansion-development.md#deploy-pause-and-recover) covers the site backup and rollback.

## The south gate and atlas · 26 December 2026

The [atlas](design/atlas.md), [road brief](design/rookfast.md) and current screenshots supersede the earlier geography. Older timing tables below record the versions tested on those dates.

On Node 26.13.0 all **380 checks in 17 focused suites passed**. The full Jest run with coverage passed **8,391 tests in 557 suites**. Another 338 tests in 23 suites were skipped under the repository’s [fixture rules](../testing-guide.md). No Bellward tests were skipped. Both atlas scales, the four starter panels, two frontier panels, three new field plans and the starter guide reproduced exactly from their sources. The chart is a protected SVG. A revoked or anonymous session cannot read it. The normal journey downloads the chart only when the player opens the atlas.

| Check | Observed result |
| --- | --- |
| [Survey and crossings](../../tests/unit/bellward/rookfast.test.js) | 500 distinct dry outdoor sites, 16 cities and 57 villages. Every open exit agrees with its reverse after accounting for the two timber spans. The keep is in range from exactly four fields. The gate is 321, 220, 132 and 44 m north of the successive field centres. |
| [Journey to the gate](../../tests/browser/bellward/journey.cjs) | A new level-one courier walked from Larkspire, saw the first spires in [Glassmere](FirstSpires.webp), rang the [watch bell](WatchBell.webp), earned 36 marks from Aven, cleared the Journal and pushed against the barred door. The courier walked back from [Crownmead](Crownmead.webp) to Stillwood with all 78 HP. Sound was enabled. |
| [Eight sessions](../../tests/browser/bellward/expedition.cjs) | In 214 seconds all eight travelled from Larkspire to the guard. Seven accepted Jori’s request, got their floats and claimed their rewards during the vote. The eighth won the shell at the deadline and still had to find a float. The ninth session was refused. |
| [Prepared hunt](../../tests/browser/bellward/rookfast.cjs) | A Kestrel killed a [Sedge crab](SedgeCrab.webp), raised the net, hunted a Tor ram and two Giltwings, then joined a Bulwark for [Old Bellwether](Bellwether.webp). Checked both rings, two distinct loot lots and votes, Hal’s hand-in and the three new recipes and equipment changes at Vey. |
| [Balance](design/calibration.md#the-road-and-later-levels) | All six jobs using learned arts beat every ordinary opponent at its own level in isolation. Only one job in issued gear survived standing through both waves of the optional level-eight fight. With a full set and evasion all six won. The higher-level projections exercise temporary data in a separate process. The live cap stays at seven. |
| [Memory](../../tests/browser/bellward/rendering.cjs) | Four laps through the nine shared areas and the room with eight couriers and all six weapon types. All four samples returned 140 textures, 1,204 buffers, 65 programs and 579 vertex arrays. Only the four northern fields contained the two landmark meshes. The tip of the tallest spire held its position to within 1 cm. These counts do not estimate driver memory in bytes. |

The [touch check](../../tests/browser/bellward/touch.cjs) counted zero chart requests on the field map and one across opening, orientation change, pinch, drag and return. A two-finger slide of 38 pixels moved the courier marker by the same distance within two pixels. Returning immediately to Find me worked. The [access test](../../tests/unit/bellward/security.test.js) covered grants and revocation on the same session.

Fresh journeys with sound checked the original story through Pell’s repair and Sela’s pin, the three vane readings through Toll’s reward, both Oakfold crossings and a level-one scout through Salt Stair, the lift and Una’s landing. The prepared Cinder earned the last 300 EXP, completed both frontier requests, heard Toll’s observation and finished both crafts. A separate [simulated trip](design/calibration.md#a-whole-trip-from-level-one) took 2,389 seconds.

Rechecked Games, playtest admin, room names, private storage and expiry, active-only errands, combat cues, lock-on, gear, saved action bindings for the session, controls, interrupted purchases and the crowded loot panel. Two browser sessions split two hides in both the on-time and expired-vote checks. In the [delay check](../../tests/browser/bellward/latency.cjs) no play requests were refused for pacing. At 180 ms added latency the courier still ran at 6.01 m/s. At 280 ms it fell to 5.14 m/s.

The survey camera helper briefly referenced a missing tilt setting. Restoring its original horizontal turn fixed the run. Several test processes stopped with signal 15 during development. The affected story, prepared hunt and benchmark all passed on complete reruns. Only completed passes are reported here.

All results are local. Production sign-in, household network conditions, eight simultaneous renderers, physical touch devices and screen readers still need hands-on verification.

### Eight on the road

[Benchmark](../../tests/browser/bellward/benchmark.cjs) with `--gate --party` on a 1920 × 1080 Chromium viewport, Linux and integrated AMD Radeon graphics. One browser rendered the company and seven independent HTTP sessions walked with it. Samples cover four seconds at each stop. Each friend had HP and MP gauges. Jori, Nessa and Guard Aven each had a separate nameplate alongside all seven friends. The ninth session was refused.

| View | Detail | Buffer | Frames / mean fps | Median / p95 ms | Main calls / triangles | Including shadows, p95 calls / triangles | Mean snapshot bytes |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| Glassmere | Automatic | 1651 × 928 | 240 / 60 | 16.7 / 16.7 | 181 / 287,356 | 274 / 463,030 | 3,839 |
| Rushbank | Automatic | 1920 × 1080 | 240 / 60 | 16.7 / 16.8 | 186 / 267,960 | 277 / 433,428 | 3,481 |
| Brasswind Scar | Automatic | 1920 × 1080 | 218 / 54.5 | 16.7 / 33.4 | 180 / 282,418 | 282 / 460,896 | 3,483 |
| Crownmead | Automatic | 1920 × 1080 | 229 / 57.3 | 16.7 / 16.8 | 165 / 288,924 | 267 / 455,306 | 3,612 |
| Guard Aven | Automatic | 1920 × 1080 | 185 / 46.3 | 16.7 / 33.4 | 123 / 236,021 | 229 / 435,159 | 3,634 |
| Glassmere | Reduced | 1146 × 645 | 240 / 60 | 16.7 / 16.8 | 158 / 262,274 | 158 / 262,274 | 3,848 |
| Rushbank | Reduced | 1146 × 645 | 240 / 60 | 16.7 / 16.8 | 162 / 248,658 | 162 / 248,660 | 3,475 |
| Brasswind Scar | Reduced | 1146 × 645 | 241 / 60.3 | 16.7 / 16.8 | 154 / 256,304 | 164 / 258,988 | 3,491 |
| Crownmead | Reduced | 1146 × 645 | 241 / 60.3 | 16.7 / 16.7 | 135 / 236,758 | 135 / 236,758 | 3,614 |
| Guard Aven | Reduced | 1146 × 645 | 240 / 60 | 16.7 / 16.8 | 123 / 222,245 | 123 / 222,245 | 3,639 |

The first usable frame took 1.42 s on automatic and 1.34 s on reduced detail. The journey without opening the atlas transferred 10,888,383 static response bytes including the catalog. The atlas adds 289,125 bytes when requested. Automatic arrival frames on the three new fields peaked at 16.7, 16.8 and 16.8 ms. The longer walk included 66.7 ms at Stillwood, which still exceeded the 300,000 main-triangle investigation threshold in company on automatic detail.

An earlier eight-person pass measured 304,076, 328,502 and 328,806 main triangles in the three new fields. The smaller fields now use a shorter grass patch with the same density underfoot, wider terrain sampling beyond the walking edge and fewer faces for distant rubble, masonry and market details. The new measurements include a short walk toward the residents at the landings to check labels. Frame pacing also depends on buffer resolution and shadows. Check a slower laptop before drawing conclusions about other devices.

## Company play and Oakfold Rise · 26 December 2026

On Node 26.13.0, **338 focused checks passed** in 16 suites. The full Jest run with coverage passed **8,349 tests in 556 suites** with 338 tests skipped in 23 suites. See the [repository test guide](../testing-guide.md) for fixture requirements. Both scaled maps and the generated starter tables matched the catalog.

One repeat while a browser journey was running timed out in the unrelated `experimentalModelsAclLatency` suite. All five tests in that suite passed on their own. The final full run without browser work passed in 245.5 seconds. The same coverage and worker settings were used for both full runs.

| Check | Observed result |
| --- | --- |
| [Admin and two browsers](../../tests/browser/bellward/management.cjs) | A fresh [desk](PlaytestAdmin.webp) had zero players. Two joined. Before accepting Sela’s quest the Journal was empty. Raising Bulwark to level five kept that quest and increased the limits to 122 HP and 46 MP. The same courier [changed names twice](Rename.webp) at home, left and reappeared with the new name on a friend’s screen. Level 7 unlocked Lampguard. Refresh kept the name. Closing the game dropped the courier from the list. In a separate loopback run with all eight seats occupied, a ninth session could administer without joining. Two simultaneous promotions from level one yielded one success and one conflict. All eight saw the updated stats. |
| [Journal and errands](../../tests/browser/bellward/errands.cjs) | [Three active requests](Journal.webp) included two fresh errands. Turn-in removed the rows. Fresh acceptance required fresh evidence. A running level-seven Cinder stayed safe near a moth until provoking it with [Fire](Weakness.webp). Checked Ether from the market and forge, pack use and key 9. The [Jobs panel](Jobs.webp) showed the correct capacity and signature cost before changing jobs. |
| [Outdoor route](../../tests/browser/bellward/journey.cjs) | Walked from the Downs past [Orla](Orla.webp) and the [first pines](FirstPines.webp) to Stillwood and back unharmed. Two runs finished Sela’s and Pell’s requests in 244 and 243 seconds. Another returned all three readings to Toll. In all three runs, the final hand-in cleared the Journal. A level-one scout also repaired the lift and reached Una unhurt. |
| [Elemental damage and rescue](../../tests/browser/bellward/frontier.cjs) | A level-six Cinder earned 25 + 25 + 100 + 150 EXP, saw the [eel](LampShore.webp) resist Fire and reached seven. Finished both frontier requests and both crafts. The [warning at 23 HP](Companions.webp) cleared after [Lampguard](Lampguard.webp) restored 17 HP. Answering Updraft after 3.6 seconds still earned Resonance. |
| [Eight independent sessions](../../tests/browser/bellward/expedition.cjs) | Split three hunts and delivered exactly three hides. Eight couriers reached Glassmere unhurt on a separate trip. Seven had spoken to Una. All eight earned 120 EXP each and the eighth won the only wax. Seven received 56 marks each. The latecomer still needed oil. |
| [Two level-five jobs](../../tests/unit/bellward/progression.test.js) | The Hart pays each friend 60 EXP, including a nearby healer. In a separate simulation, two fresh Bulwarks raised to five started in reach with issued weapons. Both survived the full fight using Hold Fast and automatic attacks and gained 60 EXP each in 9.125 simulated seconds. |
| [Solo progression](design/calibration.md#a-whole-trip-from-level-one) | A fresh Bulwark reached level seven, finished the five one-time requests and equipped both frontier crafts in 39:49 of simulated time. The route includes 34 kills and time to recover. |
| [Controls and cooperation](../../tests/browser/bellward/cooperation.cjs) | Both players earned 60 EXP per equal-level hare. A friend saw the fighter drop to 24 MP after Hold Fast. The compact rows disappeared on crossing a field line. One run settled overlapping lots. Another recovered from a deliberately late vote. Checked seven other players with a selected target, loot and inventory alerts at 11 touch sizes including 320 × 568 and 568 × 320. |
| [Scene changes](../../tests/browser/bellward/rendering.cjs) | Each of four circuits of six outdoor fields and the private room with eight simulated couriers ended at 140 textures, 954 buffers, 64 programs and 481 vertex arrays. These counts test reuse without estimating memory in bytes. |
| [Delay](../../tests/browser/bellward/latency.cjs) | Seven additional HTTP clients. At 0, 90, 180 and 280 ms of added delay, the 95th percentile update intervals were 129, 130, 195 and 294 ms. No pacing refusals. Speed fell to 5.13 m/s at the longest delay. |

Also exercised full screen, camera control, targeting, gear, learned actions, extra space, a crowded loot list, reduced detail and motion, interrupted purchases, retry and session loss. Local results leave live sign-in, real networks, physical touch devices and eight simultaneous renderers unmeasured. A restart still clears every character.

### North road and bridge approaches

[Benchmark](../../tests/browser/bellward/benchmark.cjs) on Linux Chromium at 1920 × 1080, integrated AMD Radeon graphics. One browser draws the scene. In the eight-player runs, seven separate HTTP clients follow it along the road. The client checks all seven HP and MP rows in each field and tests name placement at Iven and [Una](GlassmereCompany.webp). Each sample spans four seconds after arrival. The buffer column shows the final resolution. Main calls and triangles exclude shadow passes. The catalog takes 53,934 bytes before compression including 41,159 for field definitions.

| Field and detail | Couriers | Buffer | Mean fps | p95 ms | Median main calls / triangles | Mean snapshot bytes |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| Linnet Downs · auto | 1 | 1920 × 1080 | 54 | 33.3 | 159 / 231,298 | 3,750 |
| Linnet Downs · reduced | 1 | 1146 × 645 | 60 | 16.8 | 137 / 194,220 | 3,750 |
| Linnet Downs · auto | 8 | 1920 × 1080 | 46.5 | 33.4 | 223 / 342,474 | 5,121 |
| Linnet Downs · reduced | 8 | 1146 × 645 | 60 | 16.8 | 201 / 305,396 | 5,121 |
| Oakfold Rise · auto | 1 | 1920 × 1080 | 57 | 33.2 | 164 / 226,723 | 2,706 |
| Oakfold Rise · reduced | 1 | 1146 × 645 | 60 | 16.8 | 122 / 158,996 | 2,704 |
| Oakfold Rise · auto | 8 | 1920 × 1080 | 51 | 33.4 | 228 / 337,899 | 4,070 |
| Oakfold Rise · reduced | 8 | 1146 × 645 | 60 | 16.7 | 186 / 270,172 | 4,079 |
| Stillwood · auto | 1 | 1920 × 1080 | 54 | 33.3 | 157 / 259,768 | 3,042 |
| Stillwood · reduced | 1 | 1146 × 645 | 60 | 16.8 | 127 / 181,714 | 3,039 |
| Stillwood · auto | 8 | 1651 × 928 | 60 | 16.7 | 220 / 361,328 | 4,365 |
| Stillwood · reduced | 8 | 1146 × 645 | 60 | 16.8 | 191 / 292,890 | 4,416 |
| Salt Stair · auto | 1 | 1920 × 1080 | 60 | 16.8 | 117 / 185,197 | 2,555 |
| Salt Stair · reduced | 1 | 1146 × 645 | 60 | 16.8 | 90 / 153,858 | 2,551 |
| Salt Stair · auto | 8 | 1920 × 1080 | 60 | 16.7 | 181 / 296,373 | 4,037 |
| Salt Stair · reduced | 8 | 1146 × 645 | 60.25 | 16.8 | 154 / 265,034 | 4,037 |
| Glassmere · auto | 1 | 1920 × 1080 | 60 | 16.7 | 109 / 178,564 | 2,380 |
| Glassmere · reduced | 1 | 1146 × 645 | 60.25 | 16.8 | 86 / 153,482 | 2,379 |
| Glassmere · auto | 8 | 1651 × 928 | 60 | 16.8 | 173 / 289,740 | 3,845 |
| Glassmere · reduced | 8 | 1146 × 645 | 60 | 16.7 | 150 / 264,658 | 3,845 |

The four runs reached the HUD and two rendered frames in 1.32–1.39 seconds. Static responses totalled 10,831,536 bytes on each run, with no further downloads on the road.

Both 1080p views of Oakfold used the same approach. The seven extra couriers added 64 main calls and 111,176 triangles, taking the company past the [300,000-triangle investigation threshold](design/art.md#production-budgets-to-test). The full company averaged 51 fps there. The slowest frame near the crossing took 66.6 ms, compared with 50.0 ms solo. These short stalls matter even when the median frame takes 16.7 ms. With **K → Reduced detail and resolution**, the same eight-player approach peaked at 16.8 ms and averaged 60 fps after arrival. These figures describe one renderer.

---

The dated reports below describe earlier builds, including their route lengths, awards and field counts. Some links now show the revised interface.

## Two roads out of the March · 25 December 2026

On Node 26.13.0, **280 focused checks passed** in 13 suites. The full Jest run with coverage passed **8,291 tests in 553 suites** and skipped 338 in 23 suites. See the [repository test guide](../testing-guide.md) for gated checks. Both scaled maps and the generated starter tables matched the catalog.

| Trip | Observed result |
| --- | --- |
| [Scout with field sound](../../tests/browser/bellward/journey.cjs) | A level-one Bulwark crossed [the bridge](ReturnWind.webp) in both directions, returned to Iven, pinned the weight, went south of the fences, earned 40 marks and rode the repaired lift. The same courier passed east of the Hart, crossed the northern causeway, spoke to Una and walked back to Stillwood at 78 HP. About 134 seconds. |
| Return lift with a late helper | In a separate simulation, eight fresh couriers took the quiet route with 125 ms inputs. Seven spoke to Iven. On testing the lift only those seven could return. They crossed the bridge to escort the eighth back to the cradle. All eight finished together in the Downs at 78 HP with exactly 40 marks each. |
| [Prepared Cinder](../../tests/browser/bellward/frontier.cjs) | Two hens, a [Mill kite](MillKite.webp) and a [Wax eel](LampShore.webp) supplied the last 300 EXP, two down, one quill and one wax. Lit both lamps, checked [the north reflection](NorthLight.webp), earned 56 marks, made and equipped both pieces at Vey. Assigned Lampguard in a 375-pixel viewport. Completed the lift and survey after the lamps. The journal led back to Toll for a new observation with no repeat pay. [Lampguard](Lampguard.webp) healed two couriers. A follow-up hit more than 3.6 seconds after a Kestrel’s Updraft earned Resonance. |
| [Eight fresh sessions](../../tests/browser/bellward/expedition.cjs) | A ninth session was refused. All eight reached Una unhurt. One eel gave 64 EXP each. The one courier without the request won the only wax. The other seven lit both lamps and earned 56 marks each. The latecomer accepted at the end and still needed oil. |
| [Fresh solo progression](design/calibration.md#a-whole-trip-from-level-one) | In 40:07 of accelerated world time a new Bulwark reached level seven, finished all five requests and returned with both crafts equipped. Includes 38 defeats and a long wait between pulls. The script knows the route. |
| Storage and recovery | With both inventories full, each of down, quill and wax reached the owner’s extra space and could be recovered at home. The browser also recovered from dropped purchase replies, a 502, a partial response and a timeout. Only one purchase was charged. |
| Original outings | Replayed the Hart and Pell route in 203 seconds and the level-one vane survey in 160 seconds with sound. Two browsers settled overlapping hides and recovered after a deliberately late vote. Eight HTTP sessions split three hunts across the Downs. |
| Field changes | Four circuits of all five outdoor fields and the private room with eight simulated couriers ended at 140 textures, 949 buffers, 64 programs and 480 vertex arrays each. These counts check reuse without estimating memory in bytes. |
| Delay | With seven other HTTP clients and 0, 90, 180 and 280 ms added delay the 95th percentile update intervals were 129, 130, 211 and 298 ms. No pacing refusals. Speed dropped to 5.14 m/s at the longest delay. |

Also checked two-player joining from Games, private rooms, equipment, attack timing, controls, targeting, touch, the long loot list, reduced motion and reduced detail. The local checks leave [blind play](design/roadmap.md#blind-playtest-cards), live authentication, household networks and eight physical devices unmeasured. A restart still clears the world.

### Views on arrival

[Benchmark](../../tests/browser/bellward/benchmark.cjs) on one Linux Chromium renderer with integrated AMD Radeon graphics and a 1920 × 1080 viewport. Each sample lasts four seconds. The solo samples use the same approaches as the full company. In the [eight-courier view](GlassmereCompany.webp), seven independent HTTP sessions follow the rendering client. At each destination the test checks that all seven names and the resident’s name remain visible without overlap. The automatic setting can reduce resolution during the approach. At both settings static responses totalled 10,797,275 bytes. The uncompressed catalog accounts for 43,552 bytes, including 31,663 for field definitions. No further static downloads occurred on either road.

| Field and detail | Couriers | Buffer | Frames / mean fps | p95 ms | Median main calls / triangles | Mean snapshot bytes |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| Salt Stair · auto | 1 | 1920 × 1080 | 240 / 60 | 16.7 | 117 / 185,197 | 2,489 |
| Glassmere · auto | 1 | 1920 × 1080 | 240 / 60 | 16.8 | 109 / 178,564 | 2,309 |
| Salt Stair · reduced | 1 | 1146 × 645 | 240 / 60 | 16.8 | 90 / 153,858 | 2,492 |
| Glassmere · reduced | 1 | 1146 × 645 | 240 / 60 | 16.7 | 86 / 153,482 | 2,315 |
| Salt Stair · auto | 8 | 1651 × 928 | 240 / 60 | 16.8 | 181 / 296,373 | 3,757 |
| Glassmere · auto | 8 | 1651 × 928 | 240 / 60 | 16.7 | 173 / 289,740 | 3,567 |
| Salt Stair · reduced | 8 | 1146 × 645 | 240 / 60 | 16.8 | 154 / 265,034 | 3,757 |
| Glassmere · reduced | 8 | 1146 × 645 | 241 / 60.25 | 16.7 | 150 / 264,658 | 3,568 |

On the automatic solo runs, the slowest frame near arrival took 16.8 ms at Salt Stair and 16.7 ms at Glassmere. The full approaches included frames of 50.0 and 50.1 ms respectively. The approach to Stillwood reached 83.4 ms. Measure entry and travel separately. The road can stutter while the next field is being prepared.

Before adjusting the draw distance of the grass, the eight-person views submitted 317,897 main-pass triangles in Salt Stair and 300,064 in Glassmere. The [current grass patches](design/frontier.md#building-and-reviewing-the-fields) keep the same density underfoot and bring both tested views under the [300,000 target](design/art.md#production-budgets-to-test). The older fields can still exceed it. With eight in view on automatic detail the court submitted 352,059 triangles, the Downs 343,110 and Stillwood 365,222. Reduced detail brought Stillwood below the target. The court and Downs remained above it.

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
npm test -- tests/unit/bellward tests/unit/emberwake/harbormaster.test.js tests/unit/navbarLayout.test.js --coverage=false
node tests/browser/bellward/expedition.cjs
node tests/browser/bellward/expedition.cjs --lamps
node tests/browser/bellward/expedition.cjs --gate
node multiplayer/bellward/scripts/measure-combat.cjs
node multiplayer/bellward/scripts/measure-bands.cjs
node multiplayer/bellward/scripts/measure-journey.cjs
node multiplayer/bellward/scripts/measure-journey.cjs --court
node multiplayer/bellward/scripts/measure-nest.cjs
node multiplayer/bellward/scripts/measure-nest.cjs --interval=1000
node multiplayer/bellward/scripts/map-march.cjs --check
node multiplayer/bellward/scripts/map-world.cjs --check
node multiplayer/bellward/scripts/starter-guide.cjs --check
npm test
```

| Scope | What a failure can mean |
| --- | --- |
| [Security](../../tests/unit/bellward/security.test.js) | Access granted to the wrong principal, policy or parser ordering changed, missing CSRF checks, exposure of the play bundle during maintenance or unbounded input |
| [Market](../../tests/unit/bellward/market.test.js) | Replay, remote sale, pricing loop, duplicate gear, coins from animals, changed pack after a refusal or an outfit losing equipped gear |
| [Fields](../../tests/unit/bellward/fields.test.js) | An unreachable site, blocked road, broken sight line, hostile on safe ground, incorrect hearing, patrol or leash regression |
| [Rookfast](../../tests/unit/bellward/rookfast.test.js) | Mismatched map, bank or crossing, misplaced keep, blocked approach, gate bypass, incorrect boss scaling, duplicated signal, hunt credit, ring, reward or equipment effect |
| [Swift Court](../../tests/unit/bellward/court.test.js) | Blocked streets, foreign offers, crafting outside Senn’s forge, private returns, lost hunt progress, old-save compatibility or an unfinishable nest |
| [Pursuit](../../tests/unit/bellward/pursuit.test.js) | Stale attack target, damage through cover, early disengagement, invalid successor after a defeat or healing outside its deadlines |
| [Frontier](../../tests/unit/bellward/frontier.test.js) | A bad road intersection, obstructed cart track, changed sense, early binding, bad Resonance window, leaked quest state, repeated pay or evidence tied to winning wax |
| [World](../../tests/unit/bellward/world.test.js) | A ninth seat, lost character, invalid movement, broken story, job, credit, route or recovery |
| [Survey](../../tests/unit/bellward/survey.test.js) | Shared instead of personal progress, a repeat reading, remote activation, a second reward or a change to unrelated story state |
| [Hart](../../tests/unit/bellward/hart.test.js) | Missing threshold, hidden damage, wrong range, blocked heal, overlapping attacks or premature quest or loot credit |
| [Loot](../../tests/unit/bellward/loot.test.js) | Wrong membership, claim replay, early grant, tick duplication, timer reset, bad tie or draw, or multiple copies credited |
| [Commands](../../tests/unit/bellward/commands.test.js) | An unknown action, slot, item, quantity, ability, ownership field or invalid shape reaches the simulation |
| [Progression](../../tests/unit/bellward/progression.test.js) | Wrong EXP scaling, skill order, damage, effect or cooldown, or an early respawn |
| [Battle rules](../../tests/unit/bellward/combatRules.test.js) | Changed elemental order, double cost, charging a failed cast, a blocked basic attack, overlevelled detection or incorrect regeneration |
| [Couriers](../../tests/unit/bellward/couriers.test.js) | A name accepted away from home, a forged or invalid name, disclosure of room details, stale evidence or repeated payment |
| [Playtest operations](../../tests/unit/bellward/playtest.test.js) | Wrong courier, stale form, excess healing, duplicate gear, unbounded gift or a reset affecting a friend |
| [Persistence](../../tests/unit/bellward/persistence.test.js) | Lost progress, duplicate loot, corrupt state, unconfirmed writes, expired timers, wrong home or a maintenance bypass |
| [Inventory](../../tests/unit/bellward/inventory.test.js) | Incompatible gear, unexpected auto-equip, a free heal, lost item, cross-room data or a renewed expiry |
| [Asset fixtures](../../tests/unit/bellward/assets.test.js) | Missing joint, invalid clip reference, external dependency or broken download budget |

[Split company](../../tests/browser/bellward/expedition.cjs) sends real requests with eight separate synthetic login sessions. It runs without a renderer. Four friends kill a hare. One joins a second group across the field. Both groups earn their own hide. An eighth player hunts alone, receives an immediate award and is refused access to the other two drops. The script waits for both one-minute deadlines and checks EXP, clocks, membership, winners, private receipts and every inventory. It also checks ninth-session refusal. Allow around 85 seconds.

`--lamps` takes eight fresh sessions from town to the lamp shore. Seven accept, all eight help and the eighth wins the single wax lot. The seven must finish and get paid while the last courier can still accept with no evidence. This test takes about three and a half minutes.

`--gate` follows eight level-one couriers north from the foundry court to Crownmead. Have seven accept Jori’s request, then have all eight hunt together. Repair the drawnet and collect the seven rewards before the shell vote ends. The eighth wins the shell and begins the request empty-handed. Take all eight through the arch, send seven inside the inn, deposit one Ether and check that nobody else sees it. Bring everyone to Elin. Have seven accept, then check that Io turns down all eight level-one jobs. Return to Crownmead with two different homes. Allow five minutes.

For a [fresh solo trip](design/calibration.md#a-whole-trip-from-level-one) through the first five one-time requests and both frontier crafts, use `measure-journey.cjs`. Its in-memory clock advances on every command. Append `--court` to carry that same character through the next five requests to the second watch commission. Use `measure-nest.cjs` for two live-field party routes. Add `--interval=1000` to space action buttons one second apart while movement continues. For an isolated fight comparison, use `node multiplayer/bellward/scripts/measure-combat.cjs`. Use `measure-bands.cjs` in a separate process to check all six jobs on live levels and project later encounters with today’s equipment. See the [results and assumptions](design/calibration.md) before drawing balance conclusions.

## Browser runs

The scripts use Playwright separately from Jest. With an existing installation available to Node, run each script directly. On a POSIX host the following uses a temporary npm package and the matching Chromium without adding repository dependencies.

```sh
npm exec --yes --package=playwright@1.55.1 -- playwright install chromium
npm exec --yes --package=playwright@1.55.1 -- sh -ec '
  export NODE_PATH="$(dirname "$(dirname "$(command -v playwright)")")"
  node tests/browser/bellward/playtest.cjs --capture
  node tests/browser/bellward/management.cjs --capture
  node tests/browser/bellward/errands.cjs --capture
  node tests/browser/bellward/reconnect.cjs --capture
  node tests/browser/bellward/combat.cjs --capture
  node tests/browser/bellward/status.cjs --capture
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
  node tests/browser/bellward/journey.cjs --rise --sound --capture
  node tests/browser/bellward/journey.cjs --sound --survey --capture
  node tests/browser/bellward/journey.cjs --scout --sound --capture
  node tests/browser/bellward/frontier.cjs --capture
  node tests/browser/bellward/journey.cjs --gate --sound --capture
  node tests/browser/bellward/rookfast.cjs --capture
  node tests/browser/bellward/court.cjs --capture
  node tests/browser/bellward/court.cjs --low --capture
  node tests/browser/bellward/benchmark.cjs --gate --party --capture
  node tests/browser/bellward/benchmark.cjs --gate --party --low
  node tests/browser/bellward/benchmark.cjs --frontier
  node tests/browser/bellward/benchmark.cjs --frontier --low
  node tests/browser/bellward/benchmark.cjs --frontier --party --capture
  node tests/browser/bellward/benchmark.cjs --frontier --party --low
'
```

- [Playtest](../../tests/browser/bellward/playtest.cjs) walks two synthetic site members through Games, visible changes, custom keys, full screen, room privacy and rejoining.
- [Playtest desk](../../tests/browser/bellward/management.cjs) starts a synthetic admin with a second active player. It follows the Games link, raises a level, renames twice in the room, verifies online and offline grants, restarts one courier, pauses both clients, checks the backup and restore controls and reopens the company. Also check access refusals in [the route tests](../../tests/unit/bellward/security.test.js).
- [Errands](../../tests/browser/bellward/errands.cjs) uses an isolated simulation for travel between residents. It checks active-only entries, payment, fresh acceptance, buying, brewing and drinking Ether, insufficient MP, a peaceful moth, retaliation and a Fire weakness in the WebGL client.
- [Recovery and market](../../tests/browser/bellward/reconnect.cjs) intercepts requests in the browser while using the actual preview router and market. Test the reply lost after settlement, multiple failures, neutral rejoin and access denial.
- [Rare encounters and effects](../../tests/browser/bellward/status.cjs) controls a local world and advances time between browser commands. It tests the two rare models, appraisal, independent awards, a drink, a job buff, resisted poison, Stats, expiry and conditional quest evidence. Add `--capture` for the two targets and both effect views.
- [Combat](../../tests/browser/bellward/combat.cjs) replays simulation snapshots in the real WebGL client. Use `--capture` to inspect the charge, bolt, primary and splash impacts, embers and enemy hit at fixed times.
- [Loadouts](../../tests/browser/bellward/loadouts.cjs) exercises a learned skill and two full inventories by intercepting the test page’s requests with a separate server simulation and controlled clock. No game endpoint accepts overrides.
- [Lock-on](../../tests/browser/bellward/lock.cjs) readies a swing at a distance, verifies lock-on, switches targets, checks movement and releases the camera on disengage.
- [Controls](../../tests/browser/bellward/controls.cjs) checks a real client, including camera limits and collision, keyboard movement after orbit, wardrobe, menu focus, reduced detail, map dimensions, local requests and optional audio output. It probes layout at smaller viewport sizes.
- [Touch](../../tests/browser/bellward/touch.cjs) uses a touch-enabled Chromium context. It checks for clipped or overlapping controls with all seven teammates, long names, six timed effects, loot, quiet walking, targeting and storage warnings at eleven sizes, including 320 × 568 and 568 × 320. It checks a two-finger zoom against Sela’s projected position, an orbit and immediate reset, dragging off a button to cancel, quiet walking with a second finger on the stick, release of the movement stick after a road crossing, targeting and the kit in both orientations. In the atlas check both orientations, pinch and pan, two quick taps on Find me and a return to the local map. Touch hardware and screen readers still need hands-on checks.
- [Rendering](../../tests/browser/bellward/rendering.cjs) presents a simulated group of eight, all six weapons and both crafting tiers through repeated field changes. It checks WebGL resource counts after warming up. On the scene drawn by the field camera, count the keep and gate, measure the tallest spire in world space and check the gate and bridge landing against their anchors. This isolates the renderer from network timings.
- [Long loot list](../../tests/browser/bellward/loot-menu.cjs) isolates the Pug template and the live loot module with ten identical hides and eight responses per item. It verifies keyboard and touch choices, close-button access while scrolled down, the return to an unanswered item and focus when a row expires. This check uses synthetic snapshots and no graphics context.
- [Cooperation](../../tests/browser/bellward/cooperation.cjs) runs two separate browser sessions and an independent third principal. It checks the reward range shown on assessment, shared EXP, visible choices, disabled repeat actions and refusal of an outsider's vote. The longer `--settle` route kills a second hare, separates the party and waits through both real one-minute deadlines. One hide must reach each inventory. Before the first pass leaves, the script simulates a hidden document. It checks that a pending decision still goes out with zero movement. This exercises the client branch without suspending the browser process. Use `--trace` for a concise state history. Run again with `--late` to hold the second pass in transit until the item expires. Check for “Sending pass”, a refusal, recovery and the two correct awards.
- [Journey](../../tests/browser/bellward/journey.cjs) follows the actual roads in both directions. A single courier accepts both jobs from residents, visits Orrin, fights hares and a copperback, gathers, equips Vey's coat and tempered sabre, sneaks past moths, engages one, draws the Hart's attention, steps outside the first pulse, withstands the second, repairs Pell's kite and returns the note. It takes several minutes. Omit `--sound` for the silent run. With `--capture` the script prints a temporary folder of PNGs, outside the repository.
- **Survey** adds `--survey` to select a separate trip. A new level-one courier meets Toll, visits each vane, checks the map and journal, slips around the Hart and returns to Toll. Verify that one hide reaches the pack, the courier has no EXP and Sela’s investigation has not started.
- **Rise** adds `--rise` to follow the new north road in both directions as a fresh level-one courier. Inspect the last oaks, view across the fold, first pines, field map and return views. Both crossings must work without starting quests or taking damage.
- **Scout** adds `--scout` to Journey. The same untrained courier crosses both roads in both directions, repairs the lift, tries the shortcut and asks Una for work.
- **Court** uses [an intercepted game](../../tests/browser/bellward/court.cjs) with the production simulation and synthetic starting supplies. It sets positions between points of interest. Walk through the gate and thorn arch, use doors, view a quest and make a rooksteel weapon in the actual client. Check the map, journal, ingredient spacing and recipe panel at 390 px. The fixture sets the stag one HP above its first warning threshold. Trigger the ring with a normal swing, back away while locked, verify that the note misses, then disengage. Assess a hind and the stag to verify only the latter advertises a warning ring. Repeat with `--low` for reduced detail, reduced motion and sound off.
- **Gate** adds `--gate` to Journey. A new courier carries Nessa’s signal to Aven, checks the map, enters Rookfast and returns to Stillwood. Compare the spires, market tents, shore, watch bell and road over each boundary, looking both ways. Use `--sound` to include the echo.
- [Rookfast hunt](../../tests/browser/bellward/rookfast.cjs) uses a prepared local Kestrel. Check Jori’s net, the three ordinary creatures, Hal’s request, both gold rings with a Bulwark nearby, the two separate loot votes and all three crafts. This fixture moves the courier between encounters. Use Journey for the uninterrupted walk.
- [Prepared frontier hunt](../../tests/browser/bellward/frontier.cjs) intercepts the test page’s play requests with a local world. The test starts a trained Cinder, places the courier near encounters and services, and restores HP and MP between hunts. The player still earns both down, a quill, wax and the last 300 EXP, lights both lamps, receives pay and manually crafts and equips both items. The courier also checks the link between all three optional investigations and follows a friend’s Updraft with Lampguard and a delayed Resonance hit.
- [Latency](../../tests/browser/bellward/latency.cjs) adds a delay to one Chromium session and keeps seven other sessions active through HTTP. It measures movement along the north road through the city and reports response spacing and pace refusals. A loopback fixture cannot measure a real household’s packet loss or the production cost of database-backed roles and sessions.
- [Benchmark](../../tests/browser/bellward/benchmark.cjs) samples one rendering client. `--frontier` extends the walk to the mills and lamp shore using normal movement. Use `--gate` to take the north road from Larkspire through Glassmere and Aven’s arch, then enter the audience chamber. `--party` adds seven other active HTTP clients in town and checks that the ninth is refused. With either route plus `--party` the seven additional couriers follow the browser through the Downs, Oakfold Rise and Stillwood and line up in two rows for the new fields. Every sample checks the count of local gauges. At Iven, Una, Jori, Nessa, Guard Aven, Pip and the Herald, check that the resident and seven friends have separate, readable nameplates. Add `--capture` to inspect the views after sampling. Use `--native` to turn off automatic resolution adjustment, or `--low` to force reduced detail. The [launcher](../../tests/browser/bellward/launch.cjs) tries hardware rendering on supported Linux hosts and can fall back to software WebGL. Software timings and timeout failures are poor evidence about GPU frame rates.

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
