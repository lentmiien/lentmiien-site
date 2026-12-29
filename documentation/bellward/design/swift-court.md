# Swift Court and the west watch

[Design book](README.md) · [City, hall and nest map](west-watch.svg) · [Road from Glassmere](rookfast.md) · [Player directions](../README.md#swift-court) · [Battle rules](battle.md) · [Tables](starter-guide.md)

**Playable.** A courier at the gate can now walk right up to the keep they saw from the lamp shore. Their first two errands take them around that keep. The last takes them back to familiar trees, on a dangerous branch where the party can choose how far to press.

## From the south arch

![The south face of the keep from Swift Court](../Rookfast.webp)

The two gate lines meet at world (0, −853). The arch is four metres wide for travel. Both directions preserve the traveller’s offset and land six metres clear. Coming north, stop next to Aven to deliver Nessa’s signal before going under the raised portcullis. No job, signal or invitation gates entry.

| Ground | Routes and landmarks | Company rules |
| --- | --- | --- |
| Rookfast · `rookfast` | Origin (0, −894). At most 98 by 93 m. Enter at (0, 35). Face the southern curtain of the twelve-sided keep. The west circuit leads from the Swift & Crown through the shops to the forge. Loop east along the orchard and under the first arch for a view over the Weir. | Peaceful, shared, fast recovery. Captain Ren patrols the west side of the keep. Either town supports job, training path and appearance changes. |
| Swift & Crown · `room` | Blue door at (−15, 24). The [room window](../SwiftCrown.webp) looks out onto the keep. Leave at the door or in Storage. | Each guest has one private room, one chest and one home. Enter to bind this inn. Walk past to keep your previous home. |
| Audience chamber · `court` | Use the brass doors at (10, 18). The hall measures 26 by 34 m. The carpet leads to the Regent. Exit south at (0, 14), facing the street again. | Peaceful, shared, fast recovery. Keep the court visible to everyone inside and quest facts private. The throne, walls and columns block the camera and feet. |
| Stillwood · `wood` | Turn west at Z = 0. Look for a blue moth, a dark-backed boar and two hooked roots. The way north to Glassmere stays clear of both sentries. | The old patrol indices stay fixed. The two new level-eight lives come last. |
| Thornhush · `nest` | Origin (−86, −375). The 5.2 m opening at X = 32 meets Stillwood at X = −54. Enter at (26, 0). Walk east under the arch to retreat. | Shared by the same company. Nobody needs a quest, key, party leader or separate instance. Existing lot decisions cross the boundary. |

The castle and its seven spans use the survey from Glassmere. The west arcade has awnings over pots, cloth bolts and ingots. Inside, use the gate’s split pennons, brass, timber and limestone again. Pale blue and honey glass pick out the throne against the north wall. The eastern bridge and other castle rooms remain scenery. Keep one live landscape and at most one prepared neighbour. Reuse the room, town batches, animal joints, field materials and sound cues. Inspect repeated visits for growth in live WebGL resources.

## Four requests

![The herald by the carpet and the Regent under the rose window](../SwiftCourt.webp)

| Request | Start | Proof and return | Marks |
| --- | --- | --- | ---: |
| An empty spire | Regent Elin | Tavia has watched the birds leave the orchard. Return to Elin. | 36 |
| Count backwards | Archivist Vale | The Bellfounder remembers the first bell under the arches. Return to Vale. | 38 |
| The west watch | Marshal Io, current job level 8 or higher | Help defeat one Rime moth and one Ironback in Stillwood in either order. Return to Io. | 80 |
| A call in the thorns | Speak to Io again after reporting the two sentries | Help defeat the White Bough in Thornhush, then return to Io. | 180 |

Only the **start** of the series checks job level. A change of job keeps accepted work. Each accepted hunter within 12 m in the same field at defeat advances independently of who struck last or won a lot. Each hand-in pays once. The gap between the two hunts is a chance to decline the deeper trip. The Journal shows accepted work only. The court does not move or empty for people who arrive later.

## West arcade and forge

![Cloth awnings along the west arcade](../WestArcade.webp)

Lio sells Tonic, Ether, Bitterleaf and wax. Fara sells fleece, silk and hide. Meret sells ore, bucklers and boots. Carry shell from a crab or Cinderback. Carry ivory from the White Bough. Merchant offers retain the same personal tickets, quantity, capacity and outfit checks as the starter stalls.

Both smiths can use the 24 shared recipes. Senn at (−30, −25) adds nine. The smith checks carried ingredients. Equip the result separately. See [all requirements](starter-guide.md#gear-and-crafting).

| Work at Senn’s forge | Ingredients | Effect |
| --- | --- | --- |
| Six rooksteel weapons | 3 ore, shell, wax, silk | +8 attack, +2 potency. Preserve the original reach, job and hand restrictions. |
| Watch brigandine | 2 shell, fleece, 3 ore | Leather body, +6 defence and +16 HP |
| Swift surcoat | 2 silk, wax, 2 fleece | Cloth body, +4 defence, +4 potency and +3 healing |
| Ivory diadem | Ivory, antler, silk | Charm, +3 attack, +3 potency and +12 HP |

## Thornhush

![The White Bough carries brass bells in a branching crown](../WhiteBough.webp)

A visible break in the trees leads to ten guardians and a boss. Counting each patrol once across the full field outline, Thornhush has **4.15 enemies per 1,000 m²** (11 in 2,648 m²). Stillwood has **1.58** (14 in 8,875 m²), including the two new sentries. Cover and patrol routes concentrate encounters further.

The flat middle lane is exposed. Pine trunks and rocks break sight on either side. There is a reed bed north and an ore seam southwest. Walk to reduce unwanted contact. Watch behind the party as well as ahead.

| Species | Level | Count | HP / strike | Warning | Drops |
| --- | ---: | ---: | --- | --- | --- |
| Rime moth | 8 | 1 outside | 207 / 20 | Hears running within 8 m, poison | Silk 90%, Ether 10% |
| Ironback | 8 | 1 outside | 207 / 20 | Sees 8 m ahead in a 100° cone | Ore 90%, Bitterleaf 8% |
| Shroud moth | 10 | 5 | 255 / 23 | Sound, 8 m, poison | Silk 90%, wax 25% |
| Cinderback | 10 | 3 | 255 / 23 | Sight, 8 m | Shell 90%, ore 25% |
| Briar hind | 11 | 2 | 279 / 25 | Defends 6 m around home | Antler 85%, fleece 25% |
| The White Bough | 12 | 1 | 689 / 31 | Defends 8 m around home | Ivory 100%, antler 35%, Ether 15% |

The west crown hangs over an ivory stag at (−21, 0). Its 689 HP and 31 strike power are unchanged. Armour absorbs ten points from each normal swing down to a minimum of one. Spend MP on offensive arts and Resonance. A root buys at most one second. At **480, 280 and 100 HP** the stag braces for three seconds. The bell strikes through cover at and inside **5.5 m** for **66** before mitigation. A hit also weakens normal attacks by four for eight seconds before resistance. Ordinary strikes come every 1.75, 1.5, 1.25 and finally 1 second across the four stages. The first swing after a bell waits 1.25 seconds.

**Clear the two western guards.** The sound calls idle or alert survivors whose posts are within 14 m of the stag’s home, even if the fight has moved away from the clearing. This covers the hind and moth closest to it. A guard already fighting stays with its opponent. A dead guard waits for its normal one-minute return and can answer a later bell. Keep the eastern lane clear, move together and stay close enough to share the kill. The stag returns after five minutes. The [measurements](calibration.md#the-first-nest) separate the isolated boss from the live patrols.

For a repeatable check, run `node multiplayer/bellward/scripts/measure-nest.cjs`. A prepared Bulwark and Cantor must travel from the east landing, defeat each of the eleven spawns at least once, survive and both qualify for the report. A second Kestrel and Cantor run doubles back through the returning patrols until every spawn is down at once. Both routes use live respawns, finite supplies and the ordinary play commands. A [separate trip from level one](calibration.md#continue-to-level-ten) checks that a new character can earn the equipment and reach the cap. Compare the boss alone across all six jobs with `measure-bands.cjs`. For a human test, ask a pair to find the exit before pulling and keep the hunt active when one falls. Check [verification](../verification.md) for measured results and limits.
