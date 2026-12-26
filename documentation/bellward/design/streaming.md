# Loading Bellward as the world grows

[Development guide](../expansion-development.md) · [Field authoring](fields.md) · [Server model](online.md) · [Interface](interface.md)

## What happens on the current road

| Resource | Lifetime in this build |
| --- | --- |
| Field definitions | One authenticated `GET /bellward/catalog` loads every outline, obstacle, trail, site, spawn and the rest of the catalog. These descriptions and the imported JavaScript generators stay in the tab. |
| Shared art | The courier rigs, textures, common materials and reusable templates stay available across crossings. A distant keep or skyline is scenery drawn as part of this field. |
| Detailed landscapes | [Landscape](../../../multiplayer/bellward/js/landscape.js) keeps the current scene and at most one other scene, including work in progress. Only the current root is attached for drawing. |
| People and encounters | A [play reply](../../../services/bellward/world.js) contains the current field's living foes, people, visible characters and recent cues. Other areas contribute minimal roster data. A personal room hides its owner from other rooms. |
| Map in the field kit | [Map](../../../multiplayer/bellward/js/map.js) keeps one static drawing, replaced when the map next opens or refreshes in another field. Current positions are drawn over it. |
| World atlas | [Atlas](../../../multiplayer/bellward/js/atlas.js) requests a single local SVG when opened. Pan, pinch, zoom and the confirmed position marker are browser work. The 492 planning marks create no landscape, AI, catalog or play request. |
| Server | One process holds definitions, spawns and residents for all fields. It skips idle roaming in empty fields, checks respawn deadlines and keeps player, inventory and loot records independent of any browser cache. |

Walk north from Larkspire. Within 40 metres of an open road, the client selects the first qualifying trail and works on its destination in small stages, at least 85 ms apart. This runs on the render thread. The stages build terrain and scenery, warm shaders and ground shading, then prepare animal templates. There is no additional field download at this point. At the two Oakfold boundaries and along the north road from Glassmere, continue the neighbouring ground and nearest static scenery. The [keep, gate and arches](rookfast.md#one-sightline-across-four-fields) are fixed to world positions. This borrows placement data from the catalog. It requires neither a third detailed landscape nor updates from the far field.

After the server accepts a crossing, [the scene](../../../multiplayer/bellward/js/scene.js) removes the old actors, clears transient effects and cuts the camera to the new field. Unfinished work runs synchronously on entry. This can cost a frame or more if the player entered quickly. The detached old landscape becomes the spare. Turning straight back reuses it. Walking north through the Downs replaces Larkspire with Oakfold Rise, disposing of Larkspire's own geometry, materials, instancing buffers and shade texture. Shared assets survive. The old landscape can remain resident indefinitely if the player stays in the middle of the Downs. The inn is an interaction, so a cold room is built on entry. Both Salt Stair and Glassmere use the same one-spare policy. In Salt Stair the only road leads back to the Downs. Its landscape can be reused for the earned lift. A reconnect by the upper cradle may still pay the cold entry cost.

## Next step before adding many fields

Keep the owner, action protocol and field decision on the server. Split the current catalog into a small versioned index, shared rules and separately fetchable field descriptions. Keep the index small enough for a journal, town directory, regional map, survey clues, cross-field party names and the silhouettes of future destinations. Move detailed collision, spawns, patrols, scatter seeds and local resource references into field packages. Audit consumers that currently iterate over every zone, particularly the journal and survey. Have the server look up known package IDs. Retain the same session, capability and private response policy as the catalog.

1. **Enter safely.** Start from the authoritative current field in a neutral snapshot, including after reconnect, defeat or return from an inn. Fetch its description first. Bind the map, collision and scenery to the same version. Keep input neutral until the client can draw the arrival and evaluate movement.
2. **Prefetch by road.** Once the player can move, queue the descriptions of directly connected open walking destinations. Prioritize distance to the actual crossing and direction of travel. Deduplicate identical requests. Give play traffic priority and suspend speculative downloads during connection recovery.
3. **Spend memory by type.** Keep today's one-spare limit for expensive 3D work on a laptop. Prepare the likeliest exit and retain a cheap description for each other neighbour while under the byte budget. Count decoded textures, buffers and intermediate allocations separately from download size. Evict the least useful speculative package first under pressure. Never evict the active scene.
4. **Cross once.** Freeze old-field actions when committing, accept the server's destination and arrival, then replace actors and publish the new scene together. Recalculate the one-road set, cancel distant requests and dispose of unreferenced resources. A late download from two crossings ago must fail a generation check before attaching anything. A missing neighbour may delay travel but must never grant client-selected coordinates or duplicate rewards.
5. **Recover.** On an incompatible version refresh the index. On asset failure keep an explicit loading and retry view and fetch a fresh authoritative position. Plan a bounded safe arrival on the server before launching larger downloads. Client readiness alone cannot extend protection or hold a company slot indefinitely.

For example, leaving the Downs for Oakfold Rise keeps the Downs as a possible return. Larkspire is now two roads away and its package can go. The north road toward Stillwood joins the queue. A closed crossing has only a sign, description or distant model in the current field.

### Ferries, lifts and magic

Exclude scheduled or special links from the walking set. After the server accepts a journey, prefetch the destination during a short boat ride, lift ascent or teleport effect. Offer a quiet progress view for reduced motion. Use a server-owned journey ID, departure, destination, fare and arrival state. A reconnect resumes the same journey or reads the completed arrival. Never charge a second fare when a reply is lost. A cancelled trip needs an explicit server outcome. When the destination loads slowly, hold at a safe landing and keep showing progress. Other passengers need not wait for the slowest renderer.

### Server and menu growth

Only consider sleeping whole server fields after measuring idle simulation and resident memory. Preserve absolute respawn, quest, storage and loot deadlines, including rare monsters. Waking a field should check elapsed deadlines and build a fresh bounded population. Never tick through a day of missed combat. Moving the simulation to a separate service is independent of client streaming.

The recipe book currently filters by item, ingredient, equipment description, slot and readiness before building rows. As recipes reach the hundreds, keep a searchable index, group by trade and learned status, render a bounded page of results, and retain filters, selection and scroll position on return. Keep selected recipe details and missing ingredient sources available without scrolling through the list. Controls already links to keys, fighting, view and sound. Keep the connection readout near the top.

## Acceptance checks for the change

- Cross, reverse immediately, and cross again with a deliberately slow download. Check for one controllable player, one reward stream and the correct collision, camera and map.
- Test a junction, locked road, private room, death return, ferry interruption, stale version and failed speculative fetch. Verify that distant fields expose no live positions.
- Measure peak and settled memory, first usable frame, long frames and play delays on the slower laptop and an eight-player field. Repeat the [rendering circuit](../../../tests/browser/bellward/rendering.cjs) until resource counts level off. Counts alone cannot measure memory in bytes.
- Check keyboard, touch, screen-reader announcements and focus when changing filters or when an award changes recipe readiness mid-search.
