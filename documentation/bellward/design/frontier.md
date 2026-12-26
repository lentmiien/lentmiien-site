# Two roads out of the March

[Design book](README.md) · [Play the two requests](../README.md#two-roads-out-of-the-march) · [Story with spoilers](story.md#the-return-wind--salt-stair) · [Checked routes](../verification.md)

Both roads are open on the first walk out of town. A scout can see the mill sails from the Downs, avoid the kites and bring a freight line back into service. A runner on the lamp shore can bring half the marsh down on a friend. Each place rewards a different kind of attention.

[![Maps to the same scale with the two tested detours, home bearings of the kites and hearing ranges on the shore](two-roads.svg)](two-roads.svg)

The dotted paths come from the level-one [scout](../../../tests/browser/bellward/journey.cjs) and [full company walk](../../../tests/browser/bellward/expedition.cjs). Patrols move. Use the white crossing bars and the ends of the fences for bearings. Coordinates below are metres east and south of each local origin.

## Salt Stair

**Lower pans · field `stair` · working country and hunting ground.** Afternoon light, red clay and warm haze. Look west from the Salt vane for three wheels of pale sailcloth. Approach between the posts. On the other side Iven stands to the right of the rut, hens scratch beside the first pan and long dark wings cut across the farther slope. The bridge and the cable lead east on the return.

- **Road.** Cross at (−71, 0) in the Downs. The 5.6 m deck meets (60, 0) in Salt Stair. Walk straight back from Iven to retreat. The climb to the upper cradle is about 105 m by the rut, roughly a minute at walking pace. The direct line passes three mill towers and four kite patrols. The raised trays break up the exposed slopes. Their low edges stop movement but give no shelter from sight.
- **Perimeter.** The cut drops away on the east. Banks of clay, boulders and rising terraces mark the remaining rim. There is no upper road to Nine Kilns yet. Keep the strip south of the second fence walkable. In the quiet test a new courier got from Iven to the cradle via the counterweight in about 32 seconds at a run, including pauses to interact.
- **People.** Iven at (46, −3) starts the request. Fen at (17, 22) has heard air rising through the rock. Pin the counterweight at (10, 24). Go south of the fences and turn north along the west side, or take on the kites. Use the upper cradle at (−48, −12) outside combat. The first use pays 40 marks. Each later use returns that courier to the unloading frame at (−59, 5) in the Downs. The receiving end explains the one-way ride. Travel is an immediate field change.
- **Return trade.** Two ore exposures and one reed catchment. Bring two down and one hide to Vey in town for Felt gaiters. Keep a quill for the lamp shore. The farm remains useful after the lift works.

## Glassmere

**Lamp shore · field `mere` · hunting ground.** Silver light, cool mist and black channels. In Stillwood look north beyond the glade for planks between the pines. The dry landing carries the full width of the causeway into the marsh. From there the raised track winds through low pools. Reeds mark the edge of the eastern water. The amber stripe of an eel is visible between the lamps. Look north from the landing for Rookfast and follow its aqueduct eastward. Look south for the dark wall of trees on the return.

- **Road.** Pass east of the Hart, then cross at (0, −60) in Stillwood. The 7.6 m deck meets (0, 55) in Glassmere. Una at (−4, 42) is clear of the first patrol. Turn back here, or walk north. The far lamp is roughly 100 m up the winding track. Continue north through (0, −57) for [Rushbank and the ridge](rookfast.md). The two-lamp walk from the first eel and back took the full company just over two minutes. Keep walking after the kill. The first eel can be back by the return trip.
- **Perimeter.** Water, reed beds and stones enclose the low flats. The west side climbs into the trees. Shallow water inside the outline is passable. Both lamps are reachable on foot. Leave ice, the high causeway and the ferry for later visits.
- **People.** Speak to Una first. Every active helper with the request within 12 m of a defeated Wax eel gets oil for both lights. No pack space or winning roll needed. Rill at (−22, −28) remembers driving the posts. Light the east lamp at (28, 17) and north lamp at (3, −49) in either order. The amber reflections travel back toward land. Report to Una for 56 marks. Returning late still leaves a full request to try on the next hunt.
- **Return trade.** Three reed beds and one ore exposure. The moths among the western pines supply silk for Pell or the forge. A Riverlight charm needs a quill from Salt Stair as well as wax and silk. A courier who lost the roll can still finish the story and return with a friend for the charm.

## Ecology and rewards

The light and activity schedule is fixed. The lower pans hold five hens and four kites. The shore holds six eels and two Hush moths. Enemies patrol around home, warn for one second and pursue independently. Lose a lone pursuer by opening more than 14 m of separation or drawing it over 15 m from home. Attacking skips the warning. No transfers of pursuit between fields.

| Species | Level | Home circuit | First notice | HP | Element | One lot | Return |
| --- | ---: | --- | --- | ---: | ---: | --- | ---: |
| Salt hen | 4 | 1.5 m | Peaceful | 96 | Earth | Down | 42 s |
| Mill kite | 6 | 2.4 m | Sight, 10 m, 100° cone | 172 | Wind | Quill | 58 s |
| Wax eel | 7 | 1.8 m | Running within 9 m | 212 | Water | Wax | 65 s |
| Hush moth | 3 | 1.1 m | Running within 6 m | 70 | Ice | Silk | 55 s |

See [job levels and recipes](starter-guide.md), [one-winner lots](loot.md) and [fight comparisons](calibration.md#beyond-the-march). Level six opens Updraft and level seven opens Lampguard independently for each calling. A courier who finishes Toll’s survey and both requests can ask Toll about the connection. Each piece of evidence survives defeat, job changes and reconnects in this process. The lamps, lift and extra dialogue are personal, like Pell’s kite. A server restart still clears all progress. The [kill pool](battle.md#sharing-a-field) follows the highest eligible job at defeat. For the lamp shore, a Lightning attack gains 15% against an eel, a Fire attack loses 15%, and neutral weapons still work.

## Building and reviewing the fields

The [field catalog](../../../services/bellward/fields.js) owns the walking polygons, sites, obstacle dimensions and patrol origins. The [shared field module](../../../multiplayer/bellward/js/field.js) supplies ground and track functions for the terrain, maps and footfalls. The [machinery](../../../multiplayer/bellward/js/frontier.js), mills, birds and eels use original geometry with the existing [shared assets](../../../multiplayer/bellward/ASSETS.md). Reflections use the existing water pass. Keep one active landscape and at most one detached neighbour. No new asset packs or external downloads. At full detail the near grass covers a 27 m square on the salt crust and 32 m in the marsh. Areas of low growth need fewer distant tufts. The seed count scales with area to keep close blades at the same density.

Use the [art budgets](art.md#production-budgets-to-test) for each field. Investigate over 250 main draws or 300,000 visible triangles. Target under 12 MiB at launch and under 4 MiB of additional landscape transfers per field. Compare both settings and inspect the full width in both directions. See [measurements and limitations](../verification.md) for the browser runs. Collision still follows a horizontal polygon. The high terraces, distant arches and ice roads remain scenery or future work.
