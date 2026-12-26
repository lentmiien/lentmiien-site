# Expanding Bellward

[Player guide](README.md) · [Design decisions](design/README.md) · [Security contract](security.md) · [Current checks and limits](verification.md)

The signed-in Games listing opens a saved company for one to eight players. The company can explore Larkspire and Rookfast, eight road and frontier fields, the Thornhush nest, the shared audience chamber and a private room. The [two frontier routes](design/frontier.md) lead to Salt Stair and Glassmere. The [north road](design/rookfast.md) continues from Glassmere through the south gate into [Swift Court](design/swift-court.md). Each job can reach level ten. Use one server process. A second worker cannot take over a live writer lease. Use the [isolated preview](README.md#try-the-local-demo) for development. An explicit friends roster remains future work. Read the site [security framework](../security-framework.md) before adding an operation or changing an access boundary.

## Source map

| Concern | Start here |
| --- | --- |
| Games listing, capability and maintenance | [Application](../../app.js), [Games view](../../views/games.pug), [policy](../../services/bellward/policy.js), [router](../../routes/bellward.js) |
| Versioned saves and writer ownership | [Company](../../services/bellward/company.js), [checkpoint](../../services/bellward/checkpoint.js), [repository](../../services/bellward/repository.js), [model](../../models/bellward_world.js) |
| Maintenance backups | [Archive format](../../services/bellward/backup.js), [single-entry ZIP](../../utils/checkpointZip.js), [restore tests](../../tests/unit/bellward/backup.test.js) |
| Online and offline character administration | [Playtest service](../../services/bellward/playtest.js), [desk](../../views/bellwardAdmin.pug), [client](../../multiplayer/bellward/admin/panel.js), [browser exercise](../../tests/browser/bellward/management.cjs) |
| Jobs, creature definitions, appearances, recipes and story | [Catalog](../../services/bellward/catalog.js) |
| Level, stats, trees, powers and equipment | [Job definitions](../../services/bellward/jobs.js), [gear](../../services/bellward/equipment.js), [shared calculations](../../multiplayer/bellward/js/training.js), [combat](../../services/bellward/combat.js) |
| Allowed actions and private inventory | [Command schemas](../../services/bellward/commands.js), [inventory](../../services/bellward/inventory.js), [per-unit deadlines](../../services/bellward/overflow.js) |
| Equipment and command interface | [Gear and stats](../../multiplayer/bellward/js/gear.js), [trees and bindings](../../multiplayer/bellward/js/skills.js), [action bar](../../multiplayer/bellward/js/actions.js), [kit](../../multiplayer/bellward/css/kit.css), [controls](../../multiplayer/bellward/css/actions.css) |
| Room and storage | [Private interior](../../multiplayer/bellward/js/room.js), [transfers and recovery](../../multiplayer/bellward/js/storage.js) |
| Marks and market | [Payouts](../../services/bellward/world.js), [prices](../../services/bellward/catalog.js), [orders](../../services/bellward/market.js), [trade menu](../../multiplayer/bellward/js/trade.js) |
| Interrupted requests | [Transport](../../multiplayer/bellward/js/connection.js), [fault simulation](../../tests/browser/bellward/reconnect.cjs) |
| Spell and weapon effects | [Flight and contact](../../multiplayer/bellward/js/strikes.js), [shared masks and particles](../../multiplayer/bellward/js/particles.js), [visual checks](../../tests/browser/bellward/combat.cjs) |
| Sites, routes, colliders, spawns and seeded cover | [Fields](../../services/bellward/fields.js), [shared coordinates, heights and collision](../../multiplayer/bellward/js/field.js) |
| Admission, movement, interaction, battle and credit | [World](../../services/bellward/world.js), [residents and wildlife](../../services/bellward/actors.js) |
| Per-item membership, choices, deadlines and receipts | [LootBox](../../services/bellward/loot.js), [client rows](../../multiplayer/bellward/js/loot.js), [rules](design/loot.md) |
| Controls, status and map | [Page](../../views/bellward.pug), [style](../../multiplayer/bellward/css/world.css), [controls](../../multiplayer/bellward/js/controls.js), [HUD](../../multiplayer/bellward/js/hud.js), [map](../../multiplayer/bellward/js/map.js) |
| Transport, prediction and display | [Play loop](../../multiplayer/bellward/js/play.js), [scene](../../multiplayer/bellward/js/scene.js), [camera](../../multiplayer/bellward/js/camera.js), [resolution](../../multiplayer/bellward/js/detail.js) |
| Characters and combat cues | [Couriers](../../multiplayer/bellward/js/couriers.js), [equipment](../../multiplayer/bellward/js/equipment.js), [wildlife](../../multiplayer/bellward/js/wildlife.js), [effects](../../multiplayer/bellward/js/effects.js), [sound](../../multiplayer/bellward/js/sound.js) |
| Landscape construction and disposal | [Landscape](../../multiplayer/bellward/js/landscape.js), [terrain](../../multiplayer/bellward/js/terrain.js), [horizon](../../multiplayer/bellward/js/horizon.js), [lighting](../../multiplayer/bellward/js/lighting.js) |
| Vane models and animation | [Survey](../../multiplayer/bellward/js/survey.js), [sites and clues](../../services/bellward/fields.js), [journal](../../multiplayer/bellward/js/journal.js) |
| Accepted requests and neighbours | [Journal](../../multiplayer/bellward/js/journal.js), [company](../../multiplayer/bellward/js/company.js), [examples](../../tests/browser/bellward/errands.cjs) |
| Oakfold Rise | [Sheepfold](../../multiplayer/bellward/js/fold.js), [cover](../../multiplayer/bellward/js/grove.js), [terrain and edges](../../multiplayer/bellward/js/terrain.js) |
| Repeated field scenery | [Geometry](../../multiplayer/bellward/js/geometry.js), [trees](../../multiplayer/bellward/js/foliage.js), [grass](../../multiplayer/bellward/js/meadow.js), [stone and resources](../../multiplayer/bellward/js/country.js), [crossings](../../multiplayer/bellward/js/crossings.js) |
| Local identity | [Larkspire](../../multiplayer/bellward/js/larkspire.js), [Rookfast, court and nest](../../multiplayer/bellward/js/rookfast.js), [market](../../multiplayer/bellward/js/market.js), [windows and standards](../../multiplayer/bellward/js/facades.js), [Downs](../../multiplayer/bellward/js/pasture.js), [Stillwood](../../multiplayer/bellward/js/grove.js), [freight rigs, salt pans and lamp shore](../../multiplayer/bellward/js/frontier.js) |
| Source packs, conversions, runtime dependencies and licences | [Asset register](../../multiplayer/bellward/ASSETS.md), [Three.js shared with Emberwake](../../multiplayer/emberwake/vendor/README.md) |

## One trip through the simulation

1. The router admits authenticated principals with `bellward.world.play`. The saved gate closes the game page, catalog, assets and play while leaving the protected desk reachable. The emergency policy lock closes both. The fixture shares the policy and uses synthetic loopback sessions.
2. A browser reads the catalog once. It echoes its admission generation in `X-Bellward-Epoch`. A pause changes that value so a suspended tab stops even if it missed the entire outage. It submits one JSON intent at a time to POST `/bellward/play` with the session CSRF header. The client aims to start a request every 125 ms. After the first six replies use the shortest transit time in the last six to offset sustained latency. Leave at least 8 ms after the previous reply. Reset the timing after a pause or refusal. On an ordinary HTTP 429 pacing refusal keep the command and wait 180 ms, up to twice. A choice arriving after expiry is dropped and the client fetches the result. Never send in parallel or retry an action after an ambiguous failure. There is no independent simulation worker.
3. The server validates the complete shape, derives the owner from the principal and paces at 100 ms per character. Expired loot is resolved against absolute deadlines. At most eight characters with activity during the preceding eight seconds enter the active party. At most 64 characters may be retained. Only the eight-seat limit depends on recent activity. The 64 saved characters include offline owners.
4. An unrecognized or ineligible drop cannot move or reactivate the caller. Each valid choice can change an entry exactly once. A synchronous world update advances occupied fields in 250 ms steps, with at most one second of catch-up. An arriving player enters after that catch-up. Movement takes at most 250 ms of credit per intent, normalized to 6 m/s or 1.65 m/s while walking. Crossing takes precedence over ordinary actions.
5. An action sees the current authoritative field. Every damaging hit records a visual cue. Death captures the eligible company once, clears targets and awards personal EXP and evidence. One entry is created per item in the creature's `loot` array. Repeated names are separate copies. A single eligible courier gets the items directly. A shared entry uses a server UUID and the [one-minute rules](design/loot.md).
6. The reply contains the owner, a limited company roster, field appearances, living creatures, residents, recent local events and the owner's loot view. Across fields the [roster](design/online.md#what-can-cross-the-wire) shows a number, optional name, job, level, HP and area. Only couriers sharing a public field can see each other’s coordinates, HP limit, MP and MP limit. Keep separate owners in the inn isolated. Party numbers and names never identify an account.
7. The browser extrapolates its own move for up to 120 ms, reuses collision checks and eases toward the next confirmed transform. It interpolates remote actors. Confirmed cues have increasing sequence numbers. Up to 48 cues from the last 1.25 seconds are retained, then filtered by field. Repetition across snapshots is intentional. Animation timing and effects do not apply a second hit.

### Allowed intent

| Key | Meaning |
| --- | --- |
| `x`, `z` | Required finite components in the closed interval −1 to 1. The camera projects player input into world space. |
| `action` | Required empty string for movement only, or `use`, `attack`, an ability ID, `tonic`, `ether`, `roll`, `pass`, `leave`, a job, a recipe, an appearance key or a command below. Keys are case sensitive. |
| `walk` | Optional boolean. The server derives speed and noise. |
| `target` | Optional on attack or any ability only. A bounded field, spawn index and life reference, for example `downs-0-1`. A stale reference cannot select a fresh spawn. |
| `drop` | Required UUID on roll or pass only. The item, eligibility, score and deadline all belong to the server. |
| `equip` | Supply a slot and owned item ID, or the empty string to remove. The weapon slot falls back to issued training gear. |
| `branch` | Supply `first` of 0 or 1 while standing at Orrin or Captain Ren. |
| `selectSet`, `resetSet`, `bind` | Supply `set` from 0 through 2. Binding also needs a slot from 0 through 9 and a permitted action key or empty string. |
| `rename` | Supply only `name` beyond the movement and action keys. Validate using `characterName` in the shared training module. The server accepts a change in the owner’s room only. |
| `store`, `withdraw`, `recoverPack`, `recoverRoom` | Supply `item` and positive integer `amount` up to room capacity. Verify ownership, location, availability and room for the whole transfer. |
| `discard` | One carried material, tonic or Ether at a time. Only the item ID is accepted. Room only. |
| `buy`, `sell` | Supply `merchant`, `item`, `amount` (1–28) and the current owner’s `ticket` UUID. The nearest merchant must match. The server owns all prices, quantities and ownership checks. A successful order rotates the ticket. |

A client can queue at most four actions. A field change or hidden tab discards unsent local actions. Keep eligible loot choices queued and disable both buttons until the server responds. While hidden the client can finish sending these choices with zero movement, then stops polling. The browser may still suspend the tab. The client may retry an explicit pacing refusal. It never automatically repeats a command whose outcome is unknown. Check the saved state after an uncertain response. Automated replay of arbitrary commands would need unique operation IDs and durable retry receipts.

### Diagnosing interruptions

Use **K → Connection** to read the last sampled round trip, recovery count and most recent failure with local time. These are local to the page. The round trip includes request handling, body transfer and decoding on the browser thread. An occasional slow frame or WiFi stall can delay an update. In the site app, session, Passport account lookup, two-factor and capability middleware also precede the simulation. Loopback tests omit some of that work. A delayed request alone cannot identify the cause.

| Observation | What to check |
| --- | --- |
| Offline, network error, timed out or incomplete response | Compare the same laptop on Ethernet and WiFi at the same detail setting. Try reduced detail on the same link. Record whether the other player stalls at the same time. |
| HTTP 408, persistent 429 or 5xx | Look at the matching time in site and upstream service metrics. For 429, check for two active tabs on the same account. A 502 or 504 can originate at a proxy. |
| Session, access or maintenance message | The browser stops. Check login, two-factor state, capability, CSRF and maintenance before reconnecting. A full company also stops admission. |
| Graphics context closed | Check WebGL availability, memory and graphics driver stability. Use reduced detail and compare another browser. This has a separate failure path. |

The old loop ended on the first failed fetch or decode. The current client gives a play request four seconds and the initial catalog ten. After a transient failure, clear local commands and held input, suspend prediction, back off from 250 ms to five seconds with jitter, then ask for a neutral snapshot. Respect a server retry delay up to one minute. The server still enforces authentication and the normal eight-second seat timeout. It may have completed the last action and combat may continue. Check the next authoritative state before acting again. If someone filled a vacated seat, the returning member may need to wait. A saved checkpoint restores progress. An old market ticket, enemy target or administration form must be refreshed.

## Playtesting with saved characters

The [admin desk](README.md#playtest-admin) reads the same company without ticking the simulation, refreshing a seat or creating a player. The [security contract](security.md) lists the extra capabilities. The server chooses a courier by a random edit reference, rotated on join, reload from storage and every successful edit. The request must also match the selected job and level. Never accept account names or IDs as selectors. All edits share the play queue and wait for a confirmed save.

Use `gainExperience` for level increases. The catalog supplies item options. Stackable gifts allow 1–240 units. Gear allows one, including the weightless bell pin. Reject a duplicate or a gift that needs expiring space. Marks allow 1–1,000,000 per grant. A reset keeps the number and prior seat expiry, removes the claimant from unsettled lots and clears outgoing and incoming combat references. The next live poll synchronizes the fresh courier before applying more controls. Keep these commands out of `/play`.

## Add an inn

Every open settlement needs one reachable `kind: 'inn'` site with a name, inn label, local directions and a free interaction point. Add it to the settlement’s `sites` in [fields.js](../../services/bellward/fields.js). Use the same authoring pattern as the Bell & Reed. Include the settlement origin in [field.js](../../multiplayer/bellward/js/field.js) for the indoor atlas marker. Keep that key stable in future saves.

Using the door records the settlement key in the owner’s `home` and enters the shared floor plan in a private instance. Exiting looks up today’s door coordinates. Defeat enters the same room with full vitals, even before a first visit. Do not assign home at a road crossing. The [two-inn tests](../../tests/unit/bellward/court.test.js) check the return route after defeat and restart. An [additional fixture](../../tests/unit/bellward/persistence.test.js) verifies that a command cannot override the saved home.

## Raise the level cap

**Every cap increase must add exactly one skill at every new level for every job.** Count both active and passive skills. Unlocking a quest, a piece of gear or a higher stat ceiling does not fill a skill level. A new job also needs a complete tree from one through the current cap.

1. Extend the EXP table without moving earlier thresholds. Define new job skills in [jobs.js](../../services/bellward/jobs.js). Levels eight and nine use passive stat entries in `mastery`. Level ten uses a combat art. Reserve [catalog techniques](../../services/bellward/catalog.js) for shared skills learned separately by every job.
2. Check both branch orders in [training.js](../../multiplayer/bellward/js/training.js). Passives add to existing traits, including a second bonus to the same stat. Active skills need a stable ID, MP cost, cooldown, combat behaviour, icon and readable impact. Test reduced motion. Derive eligibility from saved job EXP. Leave existing bindings intact.
3. Run the [progression tests](../../tests/unit/bellward/progression.test.js). They compare the combined active and passive unlocks to every level in the catalog on both paths. Check early and wrong-job casts, the Skills view, bindings on reload, the desk and a pre-update save. Repeat the [encounter trials](design/calibration.md) with the new skills.
4. Regenerate the [starter tables](design/starter-guide.md) with `node multiplayer/bellward/scripts/starter-guide.cjs` and check them with `--check`. Keep the guide, player instructions and cap tests in the same change.

## Add a job, item or opponent

1. **Jobs.** Extend the [job catalog](../../services/bellward/jobs.js). Define accepted categories, base values, a signature, two paths and [skills through the current cap](#raise-the-level-cap). Give each new active effect a unique command ID outside the standard action keys. Wire the effect to the authoritative combat code, an animation cue, an icon and the skill preview. Preserve the signature key shared across jobs. Keep cooldowns per job and the brief shared recast independent of the selected action set. Courier techniques and thresholds live in the [catalog](../../services/bellward/catalog.js). The command schema and skill list read that table. Keep one ID per technique and teach it separately on each job. Extending the cap must leave earlier thresholds intact.
2. **Gear.** Add a piece to [equipment](../../services/bellward/equipment.js) with a stable key, slot, category, numeric modifiers and any job or weapon requirement. Decide how it is obtained. Give a new weapon a reach, a held model, a stowed model and an attack motion. Keep the preview and the server on the same [training rules](../../multiplayer/bellward/js/training.js). Test incompatible off hands, inactive outfits, capacity, stored gear in the recipe book and HP or MP changes without free recovery.
3. **Awards.** Send each new ordinary item through `award` with the actual server award time. The [transfer schema](../../services/bellward/commands.js) derives materials from recipe inputs. Check transfers and discard explicitly for any future non-recipe material. Equipment recipes must consume at least one unit before producing one result. A personal keepsake uses a separate flag if it must remain weightless. Never spill a voluntary transfer into extra space. Preserve the original deadline for any late lot. [Exercise both inventories at capacity](../../tests/unit/bellward/inventory.test.js).
4. **Opponents.** Use `vitals(level, { boss, health, force })` from the [bestiary](../../services/bellward/bestiary.js) for fixed HP and strike. Specify a boss’s thresholds, radius, wind-up and pulse power separately. Run `node multiplayer/bellward/scripts/measure-bands.cjs` to [check the level bands](design/calibration.md#the-road-and-later-levels) outside the server. Author a positive `respawnSeconds` and a home circuit radius `roam` on the species and a stable spawn location. The world checks absolute deadlines on its tick. Long waits need no JavaScript timer. Set 86,400 for a future daily rare encounter. Avoid making such a creature mandatory for an early quest. Revisit maximum simultaneous drops, enemy reach, the shared EXP curve and private room exclusions.
5. **Verification.** Regenerate [the starter tables](design/starter-guide.md) with `node multiplayer/bellward/scripts/starter-guide.cjs`. Use `--check` to detect drift. Review the [combat comparison](design/calibration.md) after effect, enemy or gear changes and test the keyboard and touch routes from the [verification guide](verification.md).

Keep the current cap and the shape of future costs separate in [progression](../../services/bellward/progression.js). Levels eight, nine and ten start at 7,500, 10,300 and 13,700 total EXP. The jump from seven costs 2,200. Each subsequent step costs 600 more than the preceding step. [Shared calculations](../../multiplayer/bellward/js/training.js) supply the kill pool, shares, peaceful cutoff, elemental counters, damage and MP limits on both sides. Do not restore species-specific EXP. Each art needs a positive MP cost. Give elemental damage an entry on the six-element circle. Omit the element for neutral damage. Test mixed splash targets, support, recasts and failed casts. The server charges the caster once and attaches the element to confirmed hit cues.

## Add a request

Start a request when the owner uses its starter NPC. Before that, a landmark may give directions. Emit a [Journal entry](../../multiplayer/bellward/js/journal.js) only between acceptance and completion. Include the next concrete step, its field and any counts. Preserve the final server state for one-time work. A repeatable errand instead clears its active counter on payment. Require another conversation and fresh work before paying again. Test each phase, credit in a different field with the same species, late helpers and changing jobs.

## Add one field

### Worked example · The south gate

[The north road brief](design/rookfast.md) places three consecutive fields, one castle and a sideways span. The [survey](../../multiplayer/bellward/scripts/atlas-data.cjs) is offline. Retire one [placeholder](design/future-fields.csv) when opening an outdoor field. Add the new centre to `origins` in [field.js](../../multiplayer/bellward/js/field.js). For a public crossing check both directions. Project the exit line into world space, step along its outward normal by `deckLength` (zero for a path) and match the far bank’s exit line. Spawn the traveller clear of the line and keep the lateral offset. A closed trail has no destination. Never preload an interior on a planning mark.

Author a landmark at its world coordinates and subtract the active origin to draw it. Test the polygon’s distance from its anchor, the projected site on both sides, the heading of the return view and actual occlusion. The [keep and arches](../../multiplayer/bellward/js/horizon.js) and [south wall](../../multiplayer/bellward/js/rampart.js) share one survey across four fields. Carry the grade and distant shore across each boundary. Dress the nearest static structures from the adjoining catalog. Only the foreground field contributes people and opponents. Keep changes to a net, banner or lamp personal even when the mechanism is visible from the neighbouring hill.

Run `node multiplayer/bellward/scripts/map-world.cjs` to rebuild the [protected atlas](../../multiplayer/bellward/assets/sea-of-hours.svg) and [regional detail](design/sea-of-hours.svg). Use `--check` in verification. Review labels and crossings at both scales, then open **Map → World atlas** with a courier on either side of the new road. Opening the chart should fetch one illustration and should never change the character’s position.

### Worked example · Swift Court and Thornhush

Use the [west watch sheet](design/west-watch.svg) alongside the [playable brief](design/swift-court.md). The Rookfast threshold joins Crownmead at world Z = −853. The west trail joins the Stillwood and Thornhush polygons at world X = −54. Keep road crossings automatic in both directions. The castle uses explicit `door` sites and server-authored landings instead. A `settlement` can have an inn and a trainer. The `interior` flag gives the audience chamber indoor lighting and rest. Only `private` hides other occupants and excludes them from support and events.

**Services.** Validate the closest site in the current field for every action. Both trainers have `trainer` and both smiths have `forge`. Mark each new local piece with its forge’s field key. Use `rules.recipeHere` in the craft panel and before consuming ingredients. The job’s weapon family still governs its offhand and reach. A trading post must identify both its merchant and its field and renew the personal offer after a sale. Use the existing authenticated play route. No command supplies a destination, a forge level or a reward.

**Story and saves.** Preserve the original twelve Stillwood spawn indices. Append the two sentries and seed the new field during reconstruction. The version-one codec accepts older characters without `swifts`, `founder` or `hunt`. It checks the optional steps on restore. Io reads the active job level when starting the series. Later credit uses the same personal 12 m check as EXP. Add a fixture for a saved mid-hunt character and a late arrival.

**Encounters.** A live spawn with missing HP adds HP and the next recovery deadline to its five-value row. Zero means combat was in progress. On restart it returns home wounded and begins its first thirty seconds there. An absolute deadline catches up elapsed fifths even in an empty field. The seat timeout is eight seconds. Closing the last tab starts recovery at expiry. A retreating enemy cannot be selected. In the field, an attack can wait on a visible life up to 24 m away. Every swing still checks the actual weapon reach and cover. Keep these distances distinct from the 28 m pursuit gap and the 12 m handoff after defeat.

Run the [two-pair nest drill](../../multiplayer/bellward/scripts/measure-nest.cjs), [pursuit tests](../../tests/unit/bellward/pursuit.test.js) and [intercepted browser walk](../../tests/browser/bellward/court.cjs). Test both directions at every gate. Capture local review views with `--capture` on the walk.

### Smoothing the north road

Oakfold Rise is an entire pasture between the Downs and Stillwood. `woodland(z)` in `field.js` carries one smooth gradient from the south oaks into the north pines. Terrain, undergrowth, light, fog and wind share it. Trees near each boundary appear from the far side using the neighbour’s static coordinates. Continue the ground grade, path, skyline and landmarks on both sides of the line. Keep live actors, collision and audio emitters local. Check `journey.cjs --rise --sound --capture` in both directions. Prefer several related fields where the countryside changes gradually. Reserve abrupt shifts for a visible cause such as an escarpment or a crossing.

### Worked example · Salt Stair and Glassmere

Start with [the field briefs](design/frontier.md). Two roads leave the original chapter. Each has a matching span in both directions. The open sites replace the old closure text on the map, in the survey clues and on approach. The upper cradle also sends a courier to a specific landing in the Downs. Its first successful use pays and unlocks the ride. A later use travels. The low end cannot start a return trip.

Author each mechanism with a stable ID, a reachable interaction point and an adjacent solid. Its ID links the [server response](../../services/bellward/world.js), [shared completion check](../../multiplayer/bellward/js/field.js), [map](../../multiplayer/bellward/js/map.js) and physical lamp. The client sends ordinary use, with no site, reward or destination. Keep the landing clear of the vane. Place each shore lamp at a water edge. Its local position supplies the direction of the moving reflection in [the water shader](../../multiplayer/bellward/js/horizon.js).

Use [the eight-session walk](../../tests/browser/bellward/expedition.cjs) with `--lamps` when changing hunt credit. It deliberately awards the wax to the courier without a request. `journey.cjs --scout` checks the whole road from town on foot. `frontier.cjs` starts with a prepared Cinder and checks both techniques, one level gain, hostile targets, the second request and both crafts. These fixtures add no live entry points.

### Survey the route first

Start with [the field brief](design/fields.md#field-brief-template) and [regional map](design/sea-of-hours.svg). Record what players see coming and going, what is visible but distant, what can be heard from safety, where the dangerous shortcut begins, which friend can help, what brings someone back and which side can still be walked when alone. Choose a firm departure and arrival point in each direction.

Run `node multiplayer/bellward/scripts/map-march.cjs` to regenerate [the March](design/foundry-march.svg), [both frontier maps](design/two-roads.svg), [the south gate](design/south-gate.svg) and [the city, court and nest](design/west-watch.svg) after changes. The [script](../../multiplayer/bellward/scripts/map-march.cjs) draws the authored outlines, principal track, solid footprints, sites, patrols, bearings, notice ranges and two examples of the reward radius. Review its label offsets, secondary tracks, survey detour, lift approach and lamp walk by hand. Pass `--check` for a comparison without writing.

### Personal observations

Toll's survey shows how to teach a route without a kill requirement. In `fields.js` pair a unique vane ID and text with a solid post. Leave an interaction point on the walkable side, within three metres. The server looks up the nearest usable site on **E**. A browser cannot submit an ID to check off a reading. Only speaking with Toll creates the record. A vane used earlier points back to him. The server emits a nearby animation and sound cue at most once per 1.8 seconds per observer. Other couriers get no discovery from the cue. On completion Toll marks the hand-in, adds four pack spaces and grants one hide. This state follows the character across jobs and deployments.

Keep IDs stable. The current three vanes form one set computed across the fields. Before adding an unrelated survey, group sites by quest and define how returning saves retain completed sets. Walk each route from spawn, with and without the UI open at the last reading. Check the field map, journal, repeated activation, silent mode and a second observer.

### Author a shared ground

- Coordinates are horizontal metres, X east, Z south. North is negative Z. A polygon outlines walkable space. `free` checks the polygon and rectangular or round solids. `walk` subdivides a step to prevent tunnelling. Obstacles at least one metre high obstruct sight. The camera sweeps a shortened arm around solid cover. Actual mesh and authored footprint must agree.
- Draw the outline clockwise as seen on the map. `perimeter(zone)` samples the outward side to dress it with slopes, rock and scrub. It leaves space around open **and closed** trail sites. The collision polygon still stops a traveller at the edge. Check for exposed hard stops on foot, including when walking back towards the field.
- Add a stable field key and definitions in `fields.js`. Author residents with short free routes, gathering sites with unique IDs, open and closed trails, spawns with home bearings in radians and solid cover. Keep clear space at both ends of a crossing. Test the whole usable width and each patrol with cover generation enabled.
- Add a height and path function in the shared field module. The server tests horizontal range. The renderer samples triangles for roots and ground marks. The current simulation assumes walkable slopes and one surface per horizontal coordinate. Bridges over walkable ground, caves and cliffs within a polygon require explicit traversable layers, slope rules and sight tests.
- Keep a visible trail beyond an open edge. For a straight centred north, south, east or west crossing set both endpoints, destination, arrival X and Z, and half-width in `fields.js`. The road helper derives an outward unit normal from its single nonzero coordinate. The simulation checks the signed intersection of the step and road line, carries the offset across and lands six metres clear of the reciprocal trigger. Set `deckLength` on a span to share the length between planks, rail ropes and the far bank. Test both directions at the shoulders, including diagonal, slow and reconnect cases. For a future angled or offset road give it an explicit normal and arrival basis first.
- A trail with a reason and no destination remains closed. Give it a terrain explanation in `crossings.js`, a direct map note and a message at the approach. The server must reject entry even when a player holds movement, presses E repeatedly or approaches the edge from one side. Remove the explanation and unblock the route together when both directions work.

### Build and budget the view

See [how areas load and the staged streaming plan](design/streaming.md) for the distinction between catalog data, shared art, live actors and resident landscapes. The current catalog includes every field description.

Follow the [art direction](design/art.md). Start with skyline, silhouette, light and horizon from both sides. Use one coherent source of ground heights. Then add middle-distance hills, distant structures, canopy and the few objects needed to read a nearby encounter. Include sight and camera collision for any large near prop. A distant model of a town has no movement or interaction logic.

`Landscape.build` yields between groups of scene objects. When a player is within 40 m of an open road, the preview works on one neighbouring field at intervals of at least 85 ms. After building the terrain and scenery, it prepares the lighting shaders, ground shade texture and one shared animal template at a time. Live positions and patrols arrive only with the new server snapshot. Changing direction can discard that work. Keep only the current field and one neighbour. A new generator must be safe to abandon after any yield. Release its unique maps, materials and buffers without disposing of textures or rigs shared with the next scene.

`RenderBudget` controls drawing resolution independently of the HTML interface. At normal detail it caps the back buffer near 2.25 million pixels. Automatic adjustment steps down after sustained slow frames, stepping back up only after six healthy windows. Manual reduced detail limits the buffer to 740,000 pixels, omits moving shadows and thins the vegetation. Profile the road fields, nest and both settlements with eight couriers before changing the thresholds.

Group the dense timber and market details into 18 m cells and the distant cliff faces into much larger groups. This lets the renderer skip a section outside the camera. Keep the smaller shrubs and rubble together. Splitting every type of scenery into small cells raised the number of draw calls and slowed a crowded square. The sun refreshes shadows at about 20 Hz during idle observation and every frame for the moving player, combat and recent local actions.

The two courier rigs share animation clips. The leg and torso layers can play different actions. Apply target elevation to both spine joints after mixing, and restore their local rotations before the next sample. Trigger actions from confirmed event numbers. The same contact time drives the impact, visible damage and optional field sound. Natural hearing is a server rule about movement speed. Muting the speaker and lowering sound levels have no effect on enemy attention.

The server supplies the ability ID and the main enemy key on splash events. Measure the same flight to the primary target for each recipient. Cast from the animated weapon tip, track the target until impact and freeze the origin for the burst. Keep starter shots compact, leave the Hart’s warning readable and reserve large effects for later encounters. The renderer shares four instanced particle batches, caps flights at 16 and impacts at 40, reduces particle counts under frame pressure and clears active effects on crossing or reducing motion. Combat rules remain entirely server-side.

Use the [asset register](../../multiplayer/bellward/ASSETS.md) for new packs, credit, conversion and validation. Keep high-polygon sources and private concepts outside the route. Review the actual game at both zoom limits, close to cover and at a lower resolution. Check a second trip back into the first field for leaked resources, doubled animations and a moving horizon.

### Give the route a reason to exist

- Add one resident who needs the traveller, another who disagrees, a useful local supply and a visual change after completion. Give each step explicit repeat, death, revisit and late-arrival behaviour. Use persistent identifiers before localization. Some demo interactions still compare display names.
- Define the first creature's level, perception, warning, spacing, pursuit, damage, return and drops in the catalog and actor logic. Select the correct animation and geometry. Update appraisal, the map and the field guide. If it can link, rehearse retreat before layering on a second encounter. Local steering around cover is deliberately limited. A complex route needs pathfinding with a bounded search and a safe fallback.
- Test the recipe or quest that consumes each new drop. Evidence that every helper needs belongs to each character separately. A shared item can enter only one pack. Verify that a friend who gets no materials can still follow the principal story. Keep advanced equipment and cross-region mentors out of the opening economy.

## Deploy, pause and recover

The application uses the existing MongoDB connection. No new secrets, manual schema installation or background simulation worker are needed. The signed-in company keeps its existing `foundry-march` record in `bellward_worlds`. Only an empty installation creates that record on first play or a maintenance change. The isolated loopback preview always uses a test repository.

**Skills at levels 8–10.** Current version-one saves grant the new skills on load. An older server cannot interpret a binding or cooldown for a new art. Take a pre-update backup before reopening and keep it with the corresponding build.

**Rookfast upgrade.** Load the existing version-one save in place. No reset or manual conversion is needed. [A round trip from the previous build](verification.md#swift-court-and-thornhush--26-december-2026) preserved character progress and the original patrol slots. Once this build saves the expanded list of patrols, the earlier reader rejects it, even if no one has entered Rookfast yet. To roll back, use the pre-upgrade backup with its matching code.

1. Warn testers and select **Save and pause** on the desk. Wait for the closed status, zero online players and a confirmed save time. If the request fails, verify the state again before stopping the server. A storage error is a retryable 503. A maintenance response also carries `X-Bellward-Maintenance` and ends browser polling.
2. Take a private MongoDB backup of `bellward_worlds` while paused and stop making desk edits. Keep the matching code revision with the backup under the site’s access and retention controls. The row contains account identifiers. Never put it in the repository, browser fixture, public directories or logs.
3. Stop the old process gracefully. SIGINT and SIGTERM drain the command queue and commit any pending movement before releasing the writer. Start one replacement. After an abrupt stop the old lease may take up to 30 seconds to expire. Do not force a takeover. Verify the desk is paused with the expected couriers, then choose **Reopen Bellward**. Players reload to obtain the new catalog.
4. If a deployment fails, keep access closed, stop all writers and restore the matching collection and code before starting a single process. Check the paused roster before reopening. A rollback discards progress since the backup. Never delete an unreadable record to force a fresh start. Use the static policy lock only for emergency closure of **all** Bellward routes, including the desk.

### Restore a compatible backup from the desk

For a routine save rollback on a healthy installation use [World backup](README.md#back-up-or-restore-a-company). Save and pause first, download a safety copy, choose a trusted ZIP, confirm the replacement and verify the roster before reopening. Preserve the matching site accounts. They are outside Bellward. Keep a separate database backup for schema changes, an unreadable checkpoint or a rollback to code that cannot read the current save.

The protected GET `/bellward/admin/backup` returns a single stored `bellward.json` entry with format `bellward-v1`, world `foundry-march`, schema version and the exact saved checkpoint. POST `/bellward/admin/restore` takes that original ZIP as `application/zip`, the session CSRF header and the desk’s current revision as a quoted `If-Match` value. Allow 12 MiB plus ZIP and envelope overhead at the site proxy. Do not unpack and recompress the file. A CRC detects accidental corruption. Only restore files from trusted storage.

Validation errors leave the company untouched. A conflict means the save changed, play reopened or a transfer is in progress. Refresh before selecting the archive again. After a storage outage or lost acknowledgement, wait for the database and inspect the saved revision and roster before deciding whether another restore is needed. The [disposable database test](../../tests/integration/bellward.cjs) exercises a paused restore into an empty company.

Read [the save format and failure model](design/online.md#persistence-design) before extending the catalog. A new durable fact needs an explicit field, validation and a round-trip test. A changed identifier, spawn ordering or incompatible shape needs an explicit migration, a synthetic old-save test and a rollback point. Exercise [the MongoDB drill](verification.md) with synthetic data. Never import the preview into the site.
