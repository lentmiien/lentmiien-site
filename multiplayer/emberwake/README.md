# Emberwake Together

This is the browser client and shared voxel code for the logged-in cooperative game at `/emberwake-online/`. Future multiplayer changes belong here and in `services/emberwake/`. The standalone game under `games/emberwake-isles/` has its own code and save format.

Start a new expansion with the [expansion development manual](../../documentation/emberwake/expansion-development.md). It traces the current realm transition from the player’s keystone interaction through the server checkpoint and the new browser scene.

| Change | Start here |
| --- | --- |
| Camp residents, daily orders, music and angling | [Activity guide](../../documentation/emberwake/homestead.md), `js/homestead.js`, `activities.js`, `residents.js`, `provisions.js`, then `services/emberwake/homestead.js` and `angling.js` |
| Seasonal events, host positions, clocks, quests and rewards | [Festival guide](../../documentation/emberwake/expansion-development.md#run-the-next-festival), `js/events.js`, `event-catalog.js`, `winter-festival.js` |
| New islands, reefs, treasure sites | `js/data.js`, `expansions.js`, `spectrum.js`, `sky-isles.js`, `soundings.js`, then `world.js` and `cartography.js` |
| Realm geometry, fixed crossings, sanctuary footprints, hazards and exploration sites | `js/realm-content.js`, `realm-terrain.js`, `expedition-terrain.js`, `frontier-terrain.js`, `highwater-terrain.js`, `solstice-terrain.js`, `afterglow-terrain.js`, `understory-terrain.js`, `world.js`, `actors.js` |
| Per-player difficulty, recovery and backups | [Difficulty rules](../../documentation/emberwake/expansion-development.md#keep-difficulty-personal-in-new-encounters), `js/actors.js`, `js/game.js`, `services/emberwake/simulation.js`, `room.js`, `backup.js` and [harbor administration](../../documentation/emberwake/README.md#harbor-administration) |
| Personal restoration, local portal networks and respawn | `services/emberwake/voyager.js`, `simulation.js`, `state.js`, then `js/game.js` |
| New blocks, items, recipes, household furniture or icons | `js/reach-catalog.js`, `expedition-catalog.js`, `frontier-catalog.js`, `highwater-catalog.js`, `solstice-catalog.js`, `house-catalog.js`, `afterglow-catalog.js`, `understory-catalog.js`, `data.js`, `mesher.js`, `scripts/inventory-art.cjs`, `scripts/legend-art.cjs`, `scripts/generate-assets.cjs` |
| Movement, interactions or player rewards | `js/game.js` and `services/emberwake/voyager.js` |
| Shared rules, ownership or persistence | `services/emberwake/simulation.js`, `state.js`, `room.js` and `repository.js` |
| Controls, menus, chart and crew avatars | `js/boot.js`, `player-motion.mjs`, `renderer.js`, `crew-avatars.js`, `css/` and `views/emberwake/` |
| Authenticated requests and realtime messages | `routes/emberwake.js`, `socket_io/emberwake.js`, `services/emberwake/policy.js` and `protocol.js` |

Allocate voxel buffers with `D.createChunk()` in both the browser and server. Each `Uint16Array` holds 16 × 16 × 80 cells. Block IDs run from 0 through 65,535 including air. IDs 301–304 are Starfall rewards and 305–504 are seasonal slots. [Afterglow](../../documentation/emberwake/afterglow.md) uses 505–529. [Understory](../../documentation/emberwake/understory.md) uses 530–552, including the four [statue rewards](../../documentation/emberwake/expansion-development.md#add-a-statue-challenge). The next permanent ID is 553. Use `D.atlas.columns` for tile lookups. The v12 checkpoint and socket messages already carry numeric IDs. [Block IDs and textures](../../documentation/emberwake/expansion-development.md#block-ids-and-textures)

Keep existing numerical block IDs, item keys, personal treasure IDs and seeded geometry stable once a multiplayer world has been created. Add a migration in the checkpoint decoder when changing a persisted layout. A new object type needs an explicit owner or sharing rule, an authoritative action and a round-trip test. Natural treasure belongs in the base-exclusion list. Gate interactive storage at transfer time as well as on opening. The local camera replays timestamped server positions with a 125 ms buffer. The renderer eases eye height over automatic block steps and short drops without changing the replayed position used for targeting or portal contact. Mouse look updates immediately. Portal travel, respawn and boarding reset the position buffer.

The renderer draws up to two gulls, two butterflies and two fish. Animals fade near the camera and regain opacity as they move away. Separate instanced meshes for air and water let the ocean surface blend between them. `wildlife-motion.mjs` checks nearby loaded terrain and recycles animals as they leave view. `ambient-wildlife.js` animates them locally. They never enter targeting, fishing, encounters, socket messages or checkpoints. The modules use the existing logged-in, private/no-store game assets route with `emberwake.world.play` access.

Rebuild illustrations with `node multiplayer/emberwake/scripts/generate-assets.cjs`. Run `npm test -- tests/unit/emberwake --coverage=false` from the repository root. The operations guide covers the database, the harbormaster, the local multi-browser test and its screenshots. [Operations and verification](../../documentation/emberwake/README.md)
