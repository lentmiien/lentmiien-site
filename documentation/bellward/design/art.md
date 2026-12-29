# Art direction and animation

[Design book](README.md) · [Interface and sound](interface.md) · [Field layouts](fields.md)

## Picture to aim for

Sun on worn leather, a hare in knee-high grass, the pale side of a cliff turning into blue haze, and the idea that someone lives in the keep across the lake. A hill and a nervous animal need to feel real enough that a player can estimate how long it will take to cover the ground. Spend the most detail where a person would naturally look. The target is a grounded, economical fantasy illustration in motion.

The private concept frame supplied for this study is a direction reference. Keep it out of distributable assets and documentation. The comparisons in the [player guide](../README.md) should be screenshots from the running build.

### Frame study

| Element | In the concept | Translation to play |
| --- | --- | --- |
| Figure | Seen from behind toward one side, adult proportions. A visible hand, belt, folded hood, wrapped boots and a blade with a pale edge. | Shoulder offset, foot contact and a readable weapon. Leave space on the open side for a target. Avoid super-deformed proportions and a permanent bird’s-eye view. |
| Creature | Small relative to the player, legible because of ears and a lighter breast against grass. | Preserve real size differences. Clear a little grass around a close target. A subtle indicator can carry health without making the animal enormous. |
| Ground | Blade tips, tiny flowers, long variations in colour, stone and a fence at human height. | Use individually shaped tufts close by, sparse clumps at middle distance and tonal changes at the horizon. A continuous ground material connects them. |
| Distance | Water interrupts the green. Ravines and a causeway cast dark shapes. Mountains are paler and bluer with every layer. | Separate the near playable relief, larger non-interactive landforms, a few recognisable silhouettes and a distant sky. Give every orbit direction a horizon. |
| Interface | Small dark command box and compact health readouts. Most of the image remains unobstructed. | Keep site theme tokens, fine edging and quiet type. Move map and long explanations to an intentional panel. Show combat information when there is a target. |

Judge the staging against the reference at normal play distance. A detailed blade seen from above a tiny figure will still fail this direction.

### What the current build achieves

See the signed-in test captures for [the target and attack stance](../LockOn.webp), [a dressed courier with the buckler stowed](../Room.webp) and [the new equipment controls](../Gear.webp). A locked camera follows the moving target with a shoulder offset. The inn is a small walkable scene with a separate light rig, a storage chest and a view back to the tower.

[Review the original 81-second gameplay reel](../Bellward.mp4) with sound. It contains the end of the opening investigation. The cuts shorten travel and switch between solo and two-player sessions. Every shot uses the live client, including the HUD toggle and orbit. The recording samples 1440 × 900 game frames and presents them at 1088 × 680 and 25 frames per second. Use the [browser measurements](../verification.md) for performance.

| Time | What works in this shot | Where to spend the next art pass |
| --- | --- | --- |
| [0:00 · Larkspire](../Larkspire.webp) | The blue mantle stands out against the warm stone. The gap beside the tower points north. | Vary the market canvas and timber by age. Give Sela a work apron and a bell key so she can be identified without her label. |
| [0:10 · The ridge](../LinnetDowns.webp) | From the road, a pale hare, a break of water and the high keep read at three different distances. At close zoom the drawn sword leads towards the animal. | Preserve that line when adding ground cover. The grass still repeats in patches. Follow water runoff with bands of flowering plants and wheel ruts. |
| [0:25 · Two friends](../Company.webp) | At normal speed a bow draw, a second character's lunge and the arrow flight remain distinct. | Watch boots when a strike crosses a slope. The current rig positions the root on the ground. Test inverse kinematics for each foot on uneven ground before adding more clips. |
| [0:33 · The loot box](../LootBox.webp) | Two identical hides have different numbers and remaining times. A friend's roll is visible without revealing inventory. | Keep the two decisions on screen together on a laptop. The [ten-item test](../../../tests/browser/bellward/loot-menu.cjs) covers a keyboard and a narrow touch viewport. Validate it on real devices and with a controller before carrying the panel into a longer hunt. |
| [0:38 · Across Salt Stair](../SaltStair.webp) | The movement of the blades carries across the gap. A small brass instrument in the foreground helps judge distance. | The new [cart track and bridge](../ReturnWind.webp) follow the freight line. Preserve the apparent spacing of the three mills when adding service huts. |
| [0:48 · Stillwood](../Stillwood.webp) | The sky narrows as the player enters. A scrap of pale water draws the eye towards the defensive clearing. | Vary bark height and lower boughs along the approach. Leave the animal's head visible for its warning. |
| [0:56 · The Hart](../Hart.webp) | Raised antlers, the expanding inner line, a fixed outer ring and a written warning agree. The player can move beyond the strike. | The neck and legs still read as joined rigid shapes. A skinned quadruped is the first creature replacement. Preserve the rearing silhouette and plant both hind hooves through the warning. |
| 1:09 · Return trip | The kite and the moving tower bell let the player see what changed. | The final chime should eventually have a response along the waterline visible from the same plaza. Keep the effect personal until the story state is shared by design. |

For a side-by-side review, use the linked stills at their native resolution. Record one observation about the route, one about how the avatar moves and one about the most distracting shape. Change a single variable and repeat the same camera path. Evaluate the quiet view and the busy one separately.

### On the roads beyond the March

On the road north, reveal the first trees from the Downs. On [Oakfold Rise](../OakfoldRise.webp) keep the southern slope bright enough to see the shepherd’s wall, trough and the bell above them. A few pines among the oaks beyond the wall point toward [the mixed wood](../FirstPines.webp). Darken the ground and soften the skyline with distance along the track. Compare the view before a crossing and after turning back. A road line alone cannot explain a change in the whole countryside.

Follow the rope rail into the [lower pans](../ReturnWind.webp). Round towers and pale sails should stay recognizable from the Downs. In the [kite encounter](../MillKite.webp), the wings cross a strip of bare orange clay. Keep that gap between the low salt trays and the turning sails. Watch [two couriers using Lampguard](../Lampguard.webp) at contact. The brief light must clear in time to see the next attack.

On [the shore](../LampShore.webp), a pale stripe along the eel’s back separates it from the reeds. Keep the full width of the causeway landing dry. The shore beyond can cover the tops of boots in places. Light the [north lamp](../NorthLight.webp) and look back over the water. Broken bands of light move toward the post. With motion reduced the flame, map mark and journal still give the clue.

### The keep belongs to the west bank

The old ridge study above predates the [shared survey](rookfast.md#one-sightline-across-four-fields). Check the same camera heading from the Downs through Stillwood. The three spires and Seven Arches should first appear in [Glassmere](../FirstSpires.webp). They stay on the same line from the hanging nets through the [watch bell](../WatchBell.webp) to [Crownmead](../Crownmead.webp). From the east shoulder, the bridge leads sideways across the Weir. The road passes through an open arch between two round towers. Close up, match Aven’s mantle and brass shield to the gate pennons.

Carry the same three spires and stone courses into [Rookfast](../Rookfast.webp). Follow the blue inn door to the coloured canopies of the [west arcade](../WestArcade.webp). The keep must read clearly from every street crossing. Repeat the split pennons, bell and brass on the double doors and in [the audience chamber](../SwiftCourt.webp). Frame the Regent between two lines of columns, under the amber and blue spokes of the rose window.

In [Thornhush](swift-court.md#thornhush), repeat the fork of the broken boughs in the silhouettes of the hinds and the [white stag](../WhiteBough.webp). Keep the warning ring readable through low vegetation. The western moths shift from clear blue to violet as the player goes deeper. Read the armoured boars by the contrast of their spines against the ground.

Read a [crab](../SedgeCrab.webp) by the separation of the pincers above the water, a Tor ram by the light wool and turned horn, and a Giltwing by its gold crest. The old ram has darker fleece, brass rings, a collar and a clapper. Check the [warning band](../Bellwether.webp) against the full slope. Trace combat circles over the water surface in the shallows.

## Camera contract

- Orbit around a point between upper chest and eye level. The default view looks along the travel direction with some ground visible ahead. Place the player slightly left of centre. At normal exploration zoom aim for roughly a third to half the height of the screen. At close zoom allow the larger figure of the concept. Keep both boots visible at exploration distance on even ground.
- Permit continuous horizontal rotation in either direction. Include controllable elevation, bounded wheel zoom and an immediate reset to a useful orientation. Keyboard rotation must be viable. Forward means toward the horizon at the centre of the view. Input projects onto the horizontal plane, never the view slope.
- On a slope use actual feet height and ease the focus point without letting the camera dive through the ground. Shorten the camera arm in front of a solid. Restore distance smoothly after clearing it. Minimize disorienting snaps, motion blur, involuntary shake and rapid changes of field of view.
- Gameplay must never depend on the camera touching a target. A combat action may turn the character. Do not force a locked cinematic shot for ordinary combat. Avoid rotating the entire world when clicking a different creature.
- Preserve a useful heading when stepping over a boundary. A teleport, death or corrected position resets interpolation. Never sweep the camera through the intervening town to reach a new start.

## Character and equipment kit

Use one metre per world unit and a base adult height in the region of 1.7–1.9 m from soles to crown. Read silhouette first. Hands close around a grip. Knees and elbows bend naturally. Give the shoulder, hip, knee, heel and toe enough loops for deforming, even if a buckle has just a few faces. Keep heads near adult scale and eyes subtle. Hair should separate cleanly from a collar. Rig movement matters more than expensive skin shading.

The Bellward courier wears earth-coloured cloth, weathered leather, a mantle that can catch the wind and a small piece of brass. Job changes should be visible at long range through weapon, stance and one accent. In close view, stitched edging, worn corners and slightly different values separate layers. Keep the palette of a starting weapon modest. The first tempered edge gains a clearer highlight. Save elaborate ornament for equipment earned abroad.

For a placeholder, license one compatible humanoid family, include only required body parts under the clothing, and test its motion before making bespoke parts. Never ship an unclothed fit-check mesh. Build original handheld equipment to the same scale. For future revisions publish hand sockets, rest pose, unit conversion, scale and facing direction. Give major characters separate faces, hair arrangements, height, attire and signature movement. A merchant's work table often matters more to recognition than a name plate.

### First workshop project

**Next experiment.** Start a separate local Codex project with the [two lynx presets](../../../multiplayer/bellward/ASSETS.md#lynx-pilot) as its first cases. Bring one reference you like and a short description of what should change. Try one sharp, confident character and one softer, playful character side by side on the same body. Keep the rig, grips, camera and light fixed so the comparison shows the art direction. Leave creature families on the existing procedural path.

An example brief for the first session follows.

> Make two versions of Dusk using this reference. Keep her face recognisable and the current armour fit. Give one low, rounded ears, a pale tail tip and an inquisitive idle. Give the other a swept silhouette, narrow eyes and an alert forward lean. Show both beside the current Dusk at normal play distance, in profile and running away from the camera. Keep the changes I approve and save both variants.

1. **Prompt Codex beside the viewer.** Codex reads the brief and optional local concept art and proposes a named variant. Start with a local Three.js viewer, a small file catalog, duplicate, compare and undo. Use the Codex session for the initial AI interaction. A separate chat service, paid generation credits and custom 3D controls can wait. A user should approve pictures, describe corrections and pick favourites.
2. **Record decisions as data.** Save a versioned recipe per variant covering compatible body, hair, ear angle and width, cheek pattern, iris colour, tail shape and motion, palette, garment family and accessories. Add a new part generator only when the chosen design exceeds the existing options. Keep the brief, references, rejected versions and source archives private. A saved recipe and source revision should reproduce an approved result without prompting again.
3. **Test an outfit change.** Use one cloth family and one leather family, each fitted to both bodies. Map several game items to one shape with different trims or dyes. The game owns stats, names and restrictions. Attach rigid details to named joints, retain the existing weights for deforming garments, and declare hair or body regions hidden by a part. A different torso or limb length needs another fit profile. Check the tail against the satchel and quiver in idle, sprint, attack, guard and drink. Review at gameplay distance and close up.
4. **Export only the selection.** Make a local folder or ZIP with a versioned manifest, stable IDs, source credits and licences, units, axes, rest pose, rig version, joint and socket names, compatible outfits, material variants, bounds, dependencies, previews and file hashes. Include GLBs and textures with shared dependencies once. Keep gameplay rules and executable scripts outside the pack. Bake procedural face and eye effects into textures. Include the fitted face, ear attachments and tail morphs with keyed idle and run weights, or declare a required runtime adapter for continuous speed blending. A plain GLB export omits the current Three.js shader callbacks and live tail logic.
5. **Prove the round trip.** Start with a single exported Dusk, one bow and both outfits. Reopen the pack in a clean viewer with the workshop sources unavailable. Compare stance, colour, tail, attachments, triangle and material counts, file size and motion. Reject missing dependencies, an unknown rig version, a broken grip or a visible second pair of ears. Then add an offline Bellward importer which maps pack IDs to the existing appearance and equipment catalog. Test a second game or a vanilla viewer before calling the pack portable.

The pilot succeeds when a prompt can revise a look, a previous version can be restored and a clean viewer can replay the exported selection. That is the point to consider a local image-to-3D experiment for a rigid ornament or a new weapon. A whole generated body would also need a compatible skeleton, weighted clothes, matching hand poses and a new fit pass.

### Motion set

| Action | Starting pose, weight and contact | Exit or interruption |
| --- | --- | --- |
| Idle | Body weight settles on a heel. Small breathing and eye-line changes. Different residents hold or inspect tools. | Blend toward stride on actual motion. Offset cycles among nearby people. |
| Walk and run | Root follows server motion. Feet pass below the hips, opposing arm swing. Stride rate matches speed on the ground. | Decelerate in a fraction of a second. Do not play a full extra step into a fence. |
| Ready | Lead foot and weapon come forward, head turns toward the opponent. | Release on disengage, retreat or target loss. |
| Light strike | Shift weight, give the weapon a short lead, land and recover. Alternate occasional cuts. | Upper body can act over moving feet. Limit twisting at the waist. An interrupted clip cannot create a hit. |
| Ability | Block low on a guard, reach out for a cast, draw back for a shot. Short coloured trace at the important hand or contact. | Recover to fight stance. Hide unused effects and obsolete gear on a job change. |
| Interact and gather | Speak with a small gesture, reach down to a plant, drink with the hand at the mouth. | Move to cancel presentation. The transaction is authoritative. |
| Damage and defeat | Recoil from the chest, brace with a foot, settle or fall. For animals, stagger in their own gait. | Preserve local control and make respawn distinct from a walking motion. |
| Wildlife | Hare compresses then hops, moth banks and flutters, Hart transfers weight diagonally across its legs, copperback plants before turning. Hen pecks, kite dips to strike, eel lifts its head as a wave runs down its tail. | Show alert intent before closing distance and let the animal visibly withdraw. |

Use a bound skinned rig for people. Animate articulated roots and joints for simple animals. No flat image warps. For humanoids keep a locomotion track and an action track. Reserve root translation for the simulation. Match a visual contact frame to the authoritative attack cadence, and distinguish action start from confirmed damage. A remote player should see the same movement without receiving the other character's bag or quest record.

## Terrain and the horizon

1. **At the feet, 0–12 m.** Ground relief, road edges, grass cut through by footpaths, stems and flower heads. Sample the same height for feet, rocks, map placement and scenery roots. Use subtle wind, variation by patch and shadow at the contact. Avoid uniform blobs and repeating checkerboards.
2. **Playable middle, roughly 12–120 m.** Group rocks along breaks in grade. Trees grow in sheltered pockets. Fences turn at corners, vendors stand near something they use and a track curves over a rise. Keep the silhouette of a travelling companion visible against moving leaves.
3. **Distance, hundreds of metres.** Spend triangles on the coarse form of the far shore, cliffs, ridges and key silhouettes. A few lines of receding trees and openings under an elevated road communicate size. Colour and contrast fade before the last geometry disappears.
4. **Sky.** Use a local panoramic sky or a light procedural sky. The camera can turn indefinitely without reaching a texture edge. Clouds belong far away. Place the keep in its own geographic layer so it has credible parallax. A sky can never substitute for walkable ground.

Use seeded variation so that a useful landmark stays where a player remembers it. Match the distant terrain to the next route. Share a few silhouettes between fields but vary the near foreground decisively. Reserve the most saturated values for an actual cue. Use soft ambient light in shadow, a warm key light from one direction and a cooler sky. Dim distant shadows coherently. A noon field should still have dark darks under a cart.

| Region | Surface and weather | Repeated shapes | Local proof of life |
| --- | --- | --- | --- |
| Larkspire | Warm dressed stone, limewash, slates and dark beams. Clear reflected light. | Pitched eaves, curved struts, bell lips | Furnace, tools, cloth awnings, brass marks |
| Linnet Downs | Olive grass lit gold at the tips, dusty tracks and grey outcrops. Clear blue afternoon. | Shallow shelves, leaning posts, scattered broadleaf crowns | Kite, split rails, grazing trails |
| Oakfold Rise | Sunlit southern pasture, then mixed woods, cooler shade and pine litter. | Low stone walls, a tied bell and a winding sheep track | Sheep country giving way to moths |
| Stillwood | Rust needles, damp moss, dark bark. Cool air and shafts of warm light. | Vertical trunks, layered boughs, pale wings | Shed antler, listener’s shelter, frayed rope |
| Ossa | Wet wood, oxidized green fasteners and bright hanging sheets | Long horizontal piers changing height | Print racks, tide floats, mooring lines |
| Salt Stair | Warm clay steps, glare off pale salt, striking shadows | Vanes, ropes, terraced angles | Kites and working cradles |
| Glassmere | Cool mist, dark pools and a pale raised track | Thin reeds and tall lamp posts | Eels ripple through the shallows and lit lamps cast amber streaks upstream |
| Rushbank | Silver flats, dark pools, rising turf | Drying racks and a suspended net | The red float returns to the line |
| Brasswind Scar | Upland grass, exposed stone, returning sun | Low walls and the watch frame | A pennon rises above the water |
| Crownmead | Warm pasture and worn cobbles | Bell pennons, blue slate and tower drums | The bread stall, a waiting guard and Giltwings |

## Production budgets to test

These are targets for a desktop WebGL2 browser. Record actual numbers per scene before tightening them. Maintain a reduced detail mode for slower hardware. Measure frame time on a real GPU separately from a browser using a software renderer.

| Resource | Target and response to pressure |
| --- | --- |
| Frame | Aim for 60 Hz at 1080p on a mid-range GPU and a steady 30 Hz on the low setting. Record median and slowest 5% over a repeatable route. Reduce internal resolution, shadows and small foliage first. |
| Characters | Aim near 12–25k triangles for a close courier and 2–8k for a distant figure. Share geometry, textures and animation clips. Keep separate skeleton poses. Update distant poses less often. |
| Field | Start near 300k visible triangles and 250 draw submissions before shadows. Treat these as investigation thresholds. Batch repeated foliage, roofs, fences and masonry. Profile shadow passes and fragment cost, especially transparent foliage. |
| Textures | Reserve 1k maps for frequently seen surfaces. Prefer 512 or smaller shared accessories. Record transfer bytes, decoded GPU size, mip levels and additional channels. Limit resident regions. |
| Loading | Aim under 12 MiB transferred for a first local play kit and under 4 MiB per new landscape after shared assets. Do not include source archives or all animations. Show a useful loading state and a recoverable error. |

### Review strip for a new build

Capture the same six views from the game. Include the spawn, a 180-degree view back into the city, the ridge with a creature in the near field, a close weapon action, a forest retreat and an off-axis view at maximum zoom. Test a narrow and a wide aspect ratio. Take a second sequence with the interface hidden for art review only. Look for a floating sole, detached weapon, camera inside walls, shadow acne, a landscape seam, a tree that erases the skyline, a hot highlight on a UI label and identical synchronized idles. Reject any art pass that makes an enemy's warning harder to read.
