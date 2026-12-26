# Building a country on foot

[Design book](README.md) · [Atlas](atlas.md) · [Wildlife](wildlife.md) · [Art](art.md)

## What a field must do

A field is a piece of a journey with an address, a decision and a safe way back. Block it out at eye level. Begin with a skyline and a route somebody would actually maintain. Place a road because a cart needs to turn, then a storage shed because goods change hands there. Place the creatures after the routes work. A lone tree can signal safety, a bent line of grass can point to water and an abandoned cart can warn of an ambush.

At 6 m/s, a straight 120 m path lasts only 20 seconds. Give the player a reason to look sideways. A later field should take roughly 60–150 seconds to cross along the main route and several minutes to investigate. Use bends, elevation, a material, an encounter and a new view before considering more empty distance. Between major decisions, aim to reveal something every 10–25 seconds on a first visit. Leave occasional long quiet stretches for scale and conversation.

## From road to wilderness

| Ground | Player expectation | Placement rule | Escape |
| --- | --- | --- | --- |
| Hearth | Organize equipment without interruption | No hostile perception, harmful hazards or kiting into services | Walk to a staffed exit |
| Working country | Meet mostly indifferent animals and other travellers | Clearly separate the first defensive creatures from harvesting and arrivals | Maintain a visible way back to people |
| Hunting ground | A bad approach can start a fight | A patrol crosses one route. Give it a visible turn and an alternate line | Cover, distance or the last camp |
| Frontier | Equipment, avoidance or allies determine progress | Two overlapping threats with a protected observation point | Retreat before a second group joins |
| Lair | Deliberate commitment to a high-risk objective | Clear warning and staging space. No random arrivals inside a trial | Retire, be rescued or return from a known checkpoint |

These are authoring categories. The HUD describes an actual threat. Avoid a constant danger meter or a painted boundary. A new player may reach an overlook far above their fighting level by moving carefully. A well-equipped veteran should be able to take the direct path on purpose.

## Starter layouts

The [field sheet](foundry-march.svg) uses the playable coordinates in [fields.js](../../../services/bellward/fields.js). All four panels have north at the top and ten metres to a square. The sketches below describe intended relationships. The details under **First release** extend the principal routes.

[![Equal-scale plans of Larkspire, Linnet Downs, Oakfold Rise and Stillwood with paths, sense ranges, two overlapping reward circles and an eastern detour](foundry-march.svg)](foundry-march.svg)

Read the red cones as a comparison at the authored home bearing. Copperbacks actually move and turn. Cover can hide part of a cone. The violet circles move with each moth. The red circle stays at the heart of the glade. The gold broken lines show residents’ rounds. Symbols for trees, resources and people are enlarged for legibility.

- **A and B** illustrate the [two hunts](loot.md) at the south end of the Downs. Stand near the reed at (6, 54) and you are within 12 m of both nests. Stand on the road at (0, 68) and you are in range of only the first. The animals may be away from their nests at defeat.
- **The dotted blue route** in Stillwood shows the [tested detour](../../../tests/browser/bellward/journey.cjs) to the Fen vane. A straight run up the middle would alert the defender. Keep an eye on any moths that have drifted toward the road.
- **The white bars** are open crossing lines. Confirm both the sight line along the road and the six metres of clearance before the traveller could cross back. The western span and northern causeway lead to [Salt Stair and Glassmere](frontier.md). Only the Ossa quay remains closed.

### Larkspire

```text
                     slope into the Downs
                              │
              tower      north road       cart yard
               Toll           │              Miri
           guild stairs   bronze inlay      forge      → ferry reach
                  Orrin     Sela              Vey
                              │
                         entry court
```

- **Read at spawn.** Sela stands in speaking range of the first arrivals. A trainer to the west and a working forge to the east are visible across the court. A gap between the roofs points uphill. Let the player walk through the gap. Avoid an oversized glowing objective.
- **Walking test.** Follow the north road from each spawn lane with the camera reset. Turn around at the first bend. Watch the tower clear the roofline. Follow Miri briefly and see which way the river runs.
- **First release.** Add an inn where players set a return point, an accessible gallery, two covered workshops and a quay below the court. The city should have neighbourhoods before acquiring more empty streets. Give each service an outdoor interaction point and an identifiable trade sign.

### Linnet Downs

```text
                       fence at Oakfold Rise
                                │
               bluff      upper grazing     lookout above the lake
                 ore           bend                 ore
     Salt Stair ← cut        old track        copperback scrub
                 reeds         rise               fence
                      hare meadow      hare      reeds
                          Pell   │
                         city approach
```

- **Reveal.** Come over grass into a view of water, woodland and mountains. Keep Rookfast beyond the horizon until Glassmere. A hare in the foreground establishes scale. The track and a few broken fence posts lead through it. Walk off the track and find a better angle on the water.
- **Choice.** The direct path stays viable without a mandatory guardian. The ore shelves make a useful but optional detour. A player collecting enough ore and hide to make a sabre should learn a creature's approach or guarding behaviour.
- **Survey today.** From the southern track walk across the open western slope. The Salt vane frames the rope bridge and the turning sails. The Weir vane looks back across the lake near the copperback’s circuit. A careful walker can use both. Follow the cart road west into the salt pans, or turn back here without crossing.
- **Return.** Look for Pell's red kite after delivering silk. The planned lower shore path will offer a longer route with reeds and no sentries.

### Oakfold Rise

[![The last grazing country beyond the Downs](../OakfoldRise.webp)](../OakfoldRise.webp)

- **South.** The Downs end with fence posts and a handful of oaks. Keep those shapes visible over the line. Reuse the grade of the neighbouring ground across both ends of this 132 m stretch. The sheep track bends while the view is still open.
- **At the fold.** Orla has tied the clapper of a bronze bell at her wall. Walk around the trough toward her or continue quietly north. The story of moths coming down to the fold makes their first appearance here legible. A traveller can collect silk for Pell a field early.
- **North.** The three successive thirds have 12, 32 and 41 trees. The last group includes 34 pines. The [first pines](../FirstPines.webp), darker turf, wind, softer light and fog prepare for the deep wood. Look back across both boundaries. The opening, trees, grade and road should still line up.
- **Play.** Level 1–3 hares, copperbacks and moths share the outer turf. Keep the road open for surveyors. The hares carry ordinary hides. Only the Downs nests contain Sela’s evidence and only moths in Stillwood count for Anet.

### Stillwood

```text
                        wetland beyond the trees
                                 │
                   stone bench   │     Hart's glade
                            sheltered bend
                   ore          trail          moth roost
                         dark hollow   pale birches
                               Anet
                           Oakfold trail
```

- **Change in scale.** Trade the horizon for layered trunks, narrow openings, cooler shadows and a bright gap ahead. Reserve a long lane to see the Hart before committing to melee. Place the first watcher far enough from the path that staying on it is a decision.
- **Teaching encounter.** Let a traveller approach a patrolling moth deliberately. Its wings rise, it notices, pursues, breaks off and returns. A walk back to Anet must be safe. The named animal holds its clearing. No ambush on arrival or immediate re-engagement after a transition.
- **Western branch.** [Thornhush](swift-court.md#thornhush) leaves at (−54, 0). Two level-eight sentries guard this optional side trail. Preserve the original north road and its escape routes.
- **Survey today.** The Fen vane stands beyond the clearing, west of the working causeway. Give a scout room to pass outside the Hart’s territory on the eastern side of the glade. Keep the route open through revisions to the tree cover.
- **First release.** Separate silk gathering and the Hart into two complete loops. One route passes a shaded brook where a quiet player can observe the patrol. The other crosses the broken bell rope that identifies the Hart's trail. Keep both loops connected to the causeway for couriers meeting a friend on the lamp shore.

## Transition rules

1. Build both sides of the same road. Carry the grade, surface, time of day, approximate width and a recognizable object across the cut. Keep a short harmless approach on both sides. No generic portal architecture. When the landscape changes slowly, spend more than one field on it. Move the first trees, reeds or stone shelves back along the approach, then carry some of the old landscape into the next view. Save sharper cuts for visible divides such as the river at Glassmere.
2. Let the road cross a line. A subtle place name on approach and a brief arrival title are enough. Preserve yaw and zoom across a straight crossing. On a turning road rotate the arrival heading by the difference in road directions.
3. Resolve the line, destination and arrival on the server. Put the traveller beyond the return trigger and clear local targets, interaction prompts, motion trails and camera collision history. Test held forward and held reverse. Never leave the player trapped in a bounce.
4. A closed connection needs a believable interruption such as high water, a washed-out trail or a ferry under repair. Tell players explicitly that the next area is unavailable. Do not imply an undiscovered item or quest will open it.
5. A production perimeter follows steep rises, banks, water, fences or dense cover. Let the view extend past it. Where a prototype still has a simplified collision limit, label that as a limitation and fix the exposed rim before expanding it.
6. The party roster continues across a crossing. Pursuit, healing, EXP and membership of each loot draw are determined in their own field. Existing [loot choices](loot.md) travel with the eligible players. Never allow an enemy at the far end to hit an arriving player in the old area.

## A worked frontier encounter

Beyond [Swift Court](swift-court.md), a future road to the Seven Arches rises past an empty cage. From a safe limestone lip a traveller can watch a red-winged sentry turn on a pier every 14 seconds. One loud cry alerts a second bird on the top walk. A courier in training clothes can see both from outside their detection range. The near bird is dangerous alone and the pair is overwhelming.

- **Scout.** Find the shaded inspection stair behind the winch. The turn leaves a visible four-second window to cross into the next recess. A long climb avoids the nest and ends beside a lamp oil cache.
- **Prepare.** Craft a felt lining for quieter running or take an interrupting tool from the watch. Better boots shorten the exposed section. Equipment helps without making a single recipe mandatory.
- **Partner.** A guardian draws the watcher onto the lower platform. A companion interrupts the cry. An additional friend holds the line at the top. The high walk rewards the group with a new vista and a reason to repair the lift.
- **Return.** Once the lift is open, gatherers still want the lower path's ingredients. Do not put an exclusive progression reward behind one exact party composition.

Test the field with a weak character, a prepared solo character, a mixed pair and a full group. A valid result includes the weak character turning back at the right place. If all four take the identical line, revise the patrol or geometry.

## Field brief template

Copy this into the next regional plan. Fill it out before commissioning final assets.

| Entry | Required decision |
| --- | --- |
| Identity | Stable region, field and crossing IDs, time and weather, nearest refuge |
| Vista | Landmark, first and return bearing, silhouettes at three distances, horizon colour |
| Footpath | Approach duration, path width, waypoint bends, optional loops, shortest retreat |
| Perimeter | Terrain occluding every non-exit edge, fallback if a player tries to pass |
| Inhabitants | Who lives here, what needs carrying, patrol bounds, interaction when interrupted |
| Ecology | Species, levels, senses, active hours, habitat, assistance rule and leash |
| Economy | Useful common item, uncommon item, recipe consumer and replacement path |
| Story | First clue, second viewpoint, late arrival behaviour, repeat dialogue |
| Technical | Height source, collision proxies, draw and memory budgets, archive licences |
| Proof | Arrival and reverse shots, eight positions, collision walk, solo retreat, mixed party and restoration tests |
