# The Sea of Hours

[Design book](README.md) · [Field design](fields.md) · [People and story](story.md)

The playtest opens Larkspire, Rookfast, eight outdoor fields and one nest. Follow the amber road through the south gate of Rookfast. Branch west from Linnet Downs to Salt Stair or from Stillwood to [Thornhush](swift-court.md#thornhush). The rest of this chart gives writers, artists and field designers common ground. Numbers below are suggested **job** levels, never entry requirements.

[![World atlas of the Sea of Hours. The travelled roads are amber. Faint diamonds reserve unbuilt outdoor fields across both coasts and the islands.](../../../multiplayer/bellward/assets/sea-of-hours.svg)](../../../multiplayer/bellward/assets/sea-of-hours.svg)

[Full world chart](../../../multiplayer/bellward/assets/sea-of-hours.svg) · [March survey](sea-of-hours.svg) · [Starter plans](foundry-march.svg) · [Salt and lamp roads](two-roads.svg) · [The south gate](south-gate.svg)

## Reading and growing the survey

The north-up chart spans **4,400 × 3,460 metres**. The original five outdoor fields account for **1% of the 500 outdoor sites** by count. The north road brings the playable total to eight. The city, audience chamber, private room and monster nest are outside this count. The remaining [492 reserved centres](future-fields.csv) have permanent survey numbers F009–F500. They were chosen by spacing points across dry land, away from existing towns, coasts and waterways. Treat them as starting points for field briefs. A diamond implies neither an exit nor a playable polygon.

The [geography file](../../../multiplayer/bellward/scripts/atlas-data.cjs) places **16 cities and 57 villages**, including Larkspire. V19–V57 are village survey numbers waiting for names. Six land masses carry 28 woodland patches, 12 ranges of low peaks, eight inland water shapes including the Weir, and eleven other river courses. Settlements, interiors, later dungeons and nests have separate budgets. A place on this chart cannot confer travel, EXP or access to a server area.

For a new outdoor field, retire one row in the CSV, use [the shared origins](../../../multiplayer/bellward/js/field.js) to place its actual outline, and align its roads with the terrain and crossings already there. Do not renumber the remaining sites. For a new settlement, keep the field reservations and check the settlement footprint against nearby towns and river banks. Move the survey mark deliberately if an inlet or ridge needs more room. Rebuild both scales with `node multiplayer/bellward/scripts/map-world.cjs`. The [first example](rookfast.md#one-sightline-across-four-fields) includes the survey stations of the keep, landing and arches.

[![The Foundry March in detail. The dashed sightline begins in Glassmere. Rushbank, Brasswind Scar and Crownmead lead to the south gate.](sea-of-hours.svg)](sea-of-hours.svg)

## How the land fits together

The western shore of the Sea of Hours is a tilted shelf. Snowmelt descends from the library glaciers through Glassmere into a blue inland lake called the Weir. A single river flows from the lake past Larkspire to the tidal flats of Ossa. The road to the east crosses the lake on tall arches near Rookfast. The low crossing drowned a generation ago. Travellers now go around, take a boat, or wait for ice. Wind from the sea carries salt west into the terraces and keeps the high furnaces hot.

```mermaid
flowchart TB
  RL[Rime Library · 29–36] --- GM[Glassmere · 7 shore · 10–16 ice]
  GM --- SW[Stillwood · 3–6]
  GM --- RB[Rushbank · 6–7]
  RB --- BS[Brasswind Scar · 5–8]
  BS --- CM[Crownmead · 4–6]
  CM --- RF[Rookfast · safe]
  SW --- TH[Thornhush · 10–12]
  NK[Nine Kilns · 23–31] --- SS[Salt Stair · 4–6 pans · 6–11 upper]
  SS --- LD[Linnet Downs · 1–4]
  SW --- OAK[Oakfold Rise · 1–3]
  OAK --- LD
  LD --- LS[Larkspire · safe]
  LD -.-|repair the weir| RF
  LS -.-|ferry| OS[Ossa · safe port / 13–19 flats]
  RF --- OS
  OS --- LC[Low Choir · 18–26]
  LC -.-|drainage way| NK
  RL --- H[Hinge of Noon · 35–40]
  NK --- H
  LC --- H
```

Solid connections are planned overland routes or final approaches. Dotted connections are earned shortcuts or scheduled transport. In development a route can be surveyed but unavailable. Label that condition plainly on approach. Once the destination exists, remove the development restriction. Use terrain and creatures to control practical access.

## Landmarks that must agree across boundaries

| Landmark | First impression | Near approach and future payoff |
| --- | --- | --- |
| Dawn tower | Above the foundry court at Larkspire. Look back south from the Downs and see blue slate and brass. | The bell mount points toward the river. After chapter one a second hammer mark appears on the underside. |
| Rookfast | First visible from Glassmere, three tall spires on the west bank near the north end of the Weir. Seven pale arches stretch east. | The middle spire is hollow and occupied by swifts. Approach from Glassmere along the ridge to see the arches from above. A future ridge lift could bring travellers up under the same arches. |
| The Weir | Dark blue surface east of the main trail. The farther shore is pale in afternoon haze. | On the ice route a broken milestone is legible through the surface. The underwater street plan matches the one in Miri’s letter. |
| Salt fans | White cuts in red cliffs west of the Downs. Mill sails point inland while the grass streams the other way. | On the Stair the lower fans channel the return gust. In the kilns their pulse turns enormous bellows. |
| Twin needles | Two white peaks above the northern tree line. One tip remains dark at sunset. | At the library the second peak proves to be a vent in a warm archive roof. The warm side is the safe route. |

Keep these as geographic promises. Store a landmark's bearing, silhouette, colour breaks, distance class and landmark ID on the field brief. A far mesh has no interactable collision, loot or map marker for an unlocked destination. Before replacing it with a new playable field, photograph both approaches and compare at matched time of day. Conceal local mismatches with a road bend or a ridge. Never spin the landmark with the camera.

## Regional briefs

### 1. The Foundry March

**Larkspire, Linnet Downs, Oakfold Rise, Stillwood.** The entire starter loop fits in this region. A paved court gives way to farm fences, a wind-scoured sheep track and a pine hollow. The first silhouettes are a tower, a kite and antlers. The only compulsory fight beyond the hares is a named beast. An unprepared player can return to the foundry with the materials for a better attempt. See [starter layouts](fields.md#starter-layouts). The sheepfold on Oakfold Rise marks the last open pasture. Oaks thin out past the wall as pines take their place. Keep room for more stretches of the same country before a new region.

**Later revisit.** An upper gallery in the foundry becomes the map room. A tower keeper can point out a route someone else has surveyed without conferring personal credit. At dawn the hill above Pell's patch of grass is the best place to see the repaired causeway.

### 2. Salt Stair

**Lower pans · playable, levels 4–6.** Cross the western bridge toward the [three working mills](../ReturnWind.webp). Walk around the kites or take the direct path. Iven and Fen can help a courier bring the freight cradle back into service. The [field brief](frontier.md#salt-stair) records the route and its limits.

**Upper terraces · planned, levels 6–11.**

A series of flooded salt pans on red steps. The obvious climb crosses the windmills repeatedly. On the lee side, pay attention to the white dust blowing down from nests above the path. The narrowest path passes a wind-damaged ropeway. On foot, a scout can cut behind the vanes between patrols. A prepared pair can repair the cradle together. One player can secure the counterweight first and then move the cradle alone.

- **North fork** leads to the furnace ravine, visibly beyond an early party’s means. A place to turn around and see the entire basin precedes the first dangerous pack.
- **Dusk fork** drops to a market where a kite maker buys moth silk. Trade brine and linen for cured bindings. Learn Threadkeeper by saving the previous operator's load.
- **Return** on the cradle with a view down the cliffs. A quick trip still gives a reason to stop at the market.

### 3. Glassmere

**Lamp shore · playable, level 7.** Take the causeway beyond the Hart to [Una’s watch](../LampShore.webp). Quiet footsteps keep the eels down. Each courier can light two stranded lamps and trace the changing river. See the [field brief](frontier.md#glassmere).

**Ice roads · planned, levels 10–16.** Reed flats, black water and a lake that freezes in narrow bands. Floating reed shelters signal safe air pockets. Surface cracks travel in a visible wave. The long shore footpath always works. Short ice paths depend on weather and are signalled before the player steps onto them. A fallen skater is washed to the last bank with a short recovery, never stranded between weather states.

- The river road leads east to the high causeway and cold-adapted predators. The first half supports two short fishing loops and an encounter in which stillness buys safety.
- Drovers guide patient reed oxen between workshops. Surveyors chart a ruined signal tower by triangulating three cairns.
- Use Una’s lit lamps to sight a ferry path that remains useful after the thaw. Charting both banks opens a direct winter crossing.

### 4. Ossa

A safe town on stilt foundations, a tidal apron outside it and a second city below the piers. The tide clock hangs where a newcomer can see it from the ferry. In high water a skiff enters a loft where drowned documents dry. In low water the lower market vanishes into cellar workshops. Permanent planks connect every essential service. A player should never wait through an entire cycle for a chapter clue.

- Follow Miri's mail to a print shop that prints negative space. A child's guess about the margins makes more sense than the official explanation.
- Track a crab by claw marks, find the intact plates for one erased street and decide who receives a first impression.
- The Tidewright mentor teaches how to read air returning to a submerged bell. Reopen the upriver mail ferry for return visits. One group can sail while another explores the mud banks.

### 5. Rookfast and the Seven Arches

**The south road · playable.** Three [approach fields](rookfast.md) take the lamp path up through the reed pools and past the watch bell to a guarded market gate. Look east from the Scar to see the crossing. Walk through to the shops, inn and audience chamber. The span remains a future route.

**The city and eastern landing · planned.** A border keep and aqueduct laid over the Weir's drowned shore. Bird colonies use the arches as sounding chambers. Packs link on an audible call, with cover beneath each pier. Watch for the silhouette of one circling high before attempting the exposed span. The upper walk is shorter and more dangerous than following the repair gang.

The repair job connects the familiar starter vista to a late shortcut. Bring a survey, two bindings and a forged pawl. Protect a gang during one lowering cycle, chart the eastern landing and throw the counterweight from above. The company owns the infrastructure. Each traveller must have visited the far landing before using the lift as an express route. A friend can ride back immediately after charting it with the group.

### 6. Low Choir

A flooded fruit valley below Ossa. Skiffs tie to chimneys. The abbey is now a chamber of breathing stone. A bell strike transfers an air pocket between rooms. Dry niches on each loop provide somewhere to think. The quiet, longer gallery works alone. Taking the shorter submerged route invites a paired solution in which one traveller holds the note while another carries a lamp.

The first opposition to the Bellward comes from residents who remember the old valley. An Inkreader can record the warning call of a drowned sentry. A Lanternist can lead a pursuer into an empty chamber. Neither job is required to leave alive. The sluice outlet climbs toward the kilns and becomes a dry route out after the chapter.

### 7. Nine Kilns

A migrating furnace settlement on a black plateau. Each furnace cools while the next catches. The inn and transport stop remain fixed at an old stone yard. A cool furnace opens a low route under the workings. The dangerous rooftop line passes a nest whose sentries detect charged weapons. Heatproof bindings help survive mistakes. Ash clouds visibly dim the ledges before visibility changes.

Meet the people who cast the replacement clappers. Decide how to keep a line of furnaces awake long enough to raise an unfinished casting. Unlock Kilnhand, a forge method and a tram that returns to Salt Stair above the clouds. The trial asks the party to interrupt steam vents in sequence while a construct follows the last source of heat.

### 8. Rime Library

An aurora steppe, a caravan wall and the archive buried under a glacier. The dark needle shelters a chain of hot springs. A cold shortcut goes through a pack's migration ground. The caravan wall is navigable by its windward flags even in a whiteout. A traveller can shelter, return with provisions or follow a convoy.

The fifth set of bell records survives as a song memorized by archivists who distrust ink. Learn Stormglass by predicting a pressure change. Open a heated sled track from Glassmere. The final expedition begins when someone notices that all five transcriptions omit the same pause.

### 9. Hinge of Noon

Gardens climb the underside of a shelf suspended in a permanent storm. Each of the three approaches ends at a shared safe camp. Avoid forcing a group to march three separate roads simultaneously. A single courier who has walked the routes can perform the story sequence in succession. For the optional company encounter, divide attention among a resonant floor, a moving shadow and the returning echo. A four-person group can cover those duties. With eight, relief players can rescue or rotate.

After resolution the company chooses a road to maintain first. The rest remain earnable. No irreversible vote should remove an absent friend’s destination or lock them out of the ending.

## Journeys with more than one answer

| Journey | First attempt | Prepared return | Long-term convenience |
| --- | --- | --- | --- |
| Larkspire to Rookfast | Downs → Oakfold Rise → Stillwood → Glassmere → Rushbank → Brasswind Scar → Crownmead → Swift Court. | Approach from Ossa with a light that interrupts the call, or bring partners from the ridge. | Repaired weir lift after personal survey |
| Salt Stair to Ossa | Descend the terraces and return via the foundry quay. | Follow the dry sluice from the kilns for specialist materials on the way. | Mail boat and tram |
| Foundry to Rime Library | Bring cold provisions and travel with the convoy. | Scout the high route during a clear spell and survive the patrols. | Heated track between the two known shelters |

When planning a new region, connect it in two ways if feasible. A single long corridor that repeatedly branches into identical dead ends will feel smaller than a short loop that arrives at a familiar landmark from an unexpected side.
