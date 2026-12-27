# The north road to Rookfast

[Design book](README.md) · [World atlas](atlas.md) · [Field sheet](south-gate.svg) · [Inside the gate](west-watch.svg) · [Player directions](../README.md#the-north-road-to-rookfast) · [Balance measurements](calibration.md)

**Playable through the south gate.** Starting in the south of Glassmere, face north. The keep should be small enough to sit between two trees, large enough to count three spires. Walk toward the middle one. After the netting, the high turf and the striped awnings, walk under the raised portcullis into [Swift Court](swift-court.md). Turn around. You should see the country you just crossed.

[![The route to the south gate, with roads, settlements, patrols and signal detour](south-gate.svg)](south-gate.svg)

## One sightline across four fields

World metres run east along X and south along Z. The origin is Larkspire’s foundry court. Add the local field position to its origin to get world coordinates. Subtract a field origin from the fixed landmark to draw it there. The [shared geometry](../../../multiplayer/bellward/js/field.js) supplies both projections, the banks of the Weir and the survey used by [the chart](../../../multiplayer/bellward/scripts/map-world.cjs).

| Place | Centre X, Z | Gate from centre | What should be visible |
| --- | --- | --- | --- |
| Larkspire | 0, 0 | 853 m north | Dawn tower at (−8, −22), ferry quay east |
| Linnet Downs | 0, −108 | 745 m north | Salt mills west, tower south, oaks north |
| Salt Stair | −169, −108 | 764 m northeast | Mills, freight crossing back to the Downs |
| Oakfold Rise | 0, −250 | 603 m north | Sheepfold, pasture and pines |
| Stillwood | 0, −375 | 478 m north | The causeway into mist |
| Glassmere | 0, −532 | 321 m north | First three spires beyond the north lamp |
| Rushbank | 0, −633 | 220 m north | Gatehouse between the flanking towers |
| Brasswind Scar | 0, −721 | 132 m north | An eastward view down onto the water and the spans |
| Crownmead | 0, −809 | 44 m north | Red standards, lanterns, raised gate and Guard Aven |
| Rookfast | 0, −894 | 41 m south | Arcade west, keep ahead and orchard north |

The gate is at **(0, −853)** and the keep is centred on **(16, −894)**. The tallest spire stands one metre east and seven north of the keep’s centre. The Seven Arches run **east** from (35, −885) to (119, −885). Seven spans of 12 m reach solid ground beyond the two banks at X = 42 and X = 109. No part of this crossing lies on the north road. The west bridge out of the Downs occupies 38 m and Stillwood’s causeway occupies 42 m, even though play crosses each in one step. The arrival point lands six metres inside the next field.

Load the keep when the shortest horizontal distance between its anchor and the walking polygon is at most 395 m. This qualifies Glassmere at its north edge and excludes even Stillwood’s northern tip. Keep the same model attached to the field as the courier walks. Fog, intervening terrain and the camera decide which parts are actually visible. Increase gate detail at short range. Leave the distant city out of combat, interaction and collision. Crownmead and Rookfast both have gate and tower footprints. Aven waits on the Crownmead side.

![First sight of Rookfast beyond Una and the quiet channels](../FirstSpires.webp)

## Rushbank

**Levels 6–7.** Leave Glassmere at (0, −57). The path continues north across the wet ground between two old channels. Look behind the drying racks for pines on the near bank. The trees thin out as the road rises. A walker can follow the open centre or take the east shallows for a hunt.

Jori is drying a catch that swam uphill. **A net cast uphill** goes from Jori at (−5, 28) to one of three Sedge crabs, the drawnet at (26, 6), then Jori. Each courier with the request within 12 m of the defeat finds the red float immediately. Raising the rig shows that courier a taut net with the float back in place. Jori pays 42 marks and one Ether. The shell is a separate drop. Two Wax eels listen around the pools, and a Tor ram watches the rising turf at the north end.

![The view from Jori’s racks, with the spires above the green ridge and the drawnet to the east](../Rushbank.webp)

## Brasswind Scar

**Levels 5–8.** The high ground to the west breaks the view and shelters the old flock. Keep east of it for Nessa’s signal. A low wall hides the direct approach to the rope. Round its north end. There is a Tor ram beyond the bell and a view back down the Weir.

**Yesterday’s echo** starts with Nessa at (5, 29). Use the rope at (32, 1). Listen for the echo before the clapper strikes, or read the same clue in the message. The raised pennon confirms the signal. Follow the road to Aven at the north end of Crownmead. He heard it yesterday and pays 36 marks. Entry is independent of the signal.

**The ninth bell** starts one field farther north, with Hal at the west stall in Crownmead. Return to (−26, −4) on the Scar. The level-eight Old Bellwether defends an 8 m territory. At 157 and 58 HP he braces, stops taking damage and sets off a gold ring after 2.8 seconds. Stand **more than 5 m** away when it sounds. A wall will not stop the wave. A second friend can stay just outside the ring, ready to heal or resume fire. Stay within 12 m for credit at defeat. Each qualifying courier can report back to Hal for 72 marks and one fleece. The boss drops one curl, with separate chances for fleece (30%) and Bitterleaf (12%). Each successful drop has its own vote.

![A Kestrel outside the ring with a Bulwark holding the old ram’s attention](../Bellwether.webp)

## Crownmead

**Levels 4–6.** Follow the turf into a paved stock market. The drovers tolerate Salt hens and Giltwings. One Tor ram looks back toward the Scar near the southern edge. The average level of the six spawns falls from 6.8 at Rushbank through 6.0 on the Scar, including its boss, to 4.8 here. The player can stop to read at the gate without attracting an enemy from the market.

Hal (−8, −9) counts one too many bells. Bess walks the bread stall. **Guard Aven** stays just east of the open arch. Use the usual three-metre conversation range to deliver the signal. Walk through the centre to enter the city and return by the same road. The towers and wall block the rest of the approach.

![The south gate and the courier delivering Nessa’s message](../GuardAven.webp)

![The eastern landing of the Seven Arches seen from the meadow, clear of the route to the gate](../SevenArches.webp)

## Return trade

| Either forge | Ingredients, one each | Slot and effect |
| --- | --- | --- |
| Plume brogues | Giltwing plume, fleece, hide | Feet, +8 MP and +4 HP |
| Shell clasp | Sedge crab shell, fleece, ore | Charm, +2 defence, +4 HP and 15% status resistance |
| Shepherd’s whorl | Old Bellwether curl, plume, silk | Charm, +2 attack and +3 healing |

The two charms compete with one another and with Una’s Riverlight and Sela’s pin. Changing shoes cannot supply free MP. Check the [current item and wildlife tables](starter-guide.md) for attributes, elements and recovery times.

## Later dungeons and enemy nests

The first [nest in western Stillwood](swift-court.md#thornhush) follows this pattern. Keep the travelled route usable for scouts. A road beside a human settlement should ease down by about one or two ordinary levels, with fewer active sentries near residents. A future dungeon or nest should turn off that road. Show the danger from a place where a courier can safely turn around. Give the approach visibly stronger sentries, then make the first encounters inside another clear step up. Use the actual sight or hearing range and the [encounter curve](battle.md) when testing the retreat. A tough enemy guarding a side path should never be the only way home from a market.

Two possible continuations are a rook colony under the Seven Arches, with a call audible from the upper walk, and the drowned maintenance galleries, with a dry refuge above the flooded stair. Reserve their own maps outside the 500 outdoor sites. Before opening either, specify the escape route, regrouping rules, warning cues, boss, respawns and individual quest credit. Both eastern sites remain proposals.
