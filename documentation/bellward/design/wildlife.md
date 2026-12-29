# Wildlife, perception and danger

[Design book](README.md) · [Field design](fields.md) · [Battle](battle.md)

The player should eventually recognize what an animal will do from its shape, movement and habitat. An indifferent hare can be a food source, a sentry a puzzle and a pack a reason to give a valley a wide berth. Preserve uneventful country as a contrast.

## What each sense means

| Behaviour | Cue before commitment | Trigger | Answer available without a special job |
| --- | --- | --- | --- |
| Indifferent | Grazing, eating or resting, no change on approach | Direct attack or a harmful area effect | Leave it alone |
| Sight | Head tracks a moving shape, forefeet plant | Within a forward cone and range, clear of sight-blocking cover | Wait for a turn, circle behind or break the sight line |
| Sound | Wings or ears turn before the body | Fast footsteps within a radius. Direction does not matter | Walk quietly or keep your distance |
| Territorial | A scrape, rubbed trunk or shed antler defines a small centre | Enter and linger in the defended patch | Observe from the edge and choose a different line |
| Call for help | A visible breath before a distinctive cry | An uninterrupted call reaches matching allies | Interrupt, leave range or draw one out first |
| Charge sense | Metallic filings rise or feelers glow | A nearby spell finishes or a charged weapon is released | Use ordinary swings or cast from outside the ring |
| Wounded prey | A high circling silhouette descends | A badly hurt traveller remains in open country | Reach cover or receive healing |

The first four belong in the starter study. Reserve assistance, charge and wounded-prey detection for later frontiers. Never hide an exception that sees through every countermeasure behind an ordinary model. A rare elder gets a new shape, inspection text and a recognizable wind-up.

## Starting bestiary

The values are starter tuning points. Measure with the actual walk speed and time to contact. Keep a clear path between hostile territories.

Assess the individual courier before applying sight, sound or territory. At four or more levels above the animal, a job earns no solo EXP and can pass in peace. Drop a pending notice if that visitor is now out of band. A weaker friend may still attract attention. A direct attack, a damaging ability or even a stray splash starts the usual retaliation. A fight already underway still needs an escape. Keep **G**, the map and the target card consistent with the [shared rule](battle.md#sharing-a-field). The [field guide](starter-guide.md) lists each species’ element, weakness and resistance.

| Creature | Ecology and read | Proposed engagement | Teaching purpose |
| --- | --- | --- | --- |
| Tuft hare · 1 | Sunlit tussocks. Hops a short way and stops. Ears lead a turn. | Indifferent. Kicks when struck. | Choose the first fight, see an auto-attack and learn the loot rules. |
| Copperback · 2 | Searches exposed ore. A low armoured back, visible snout and planted feet. | Sight, approximately 8 m and a 100° full cone. | Observe from behind. Let the player take an ore route without fighting every animal. |
| Hush moth · 3 | Circles a small opening. Large pale wings announce its range. | Sound, about 6 m while running. Can be passed at a quiet walk. | Show why changing gait can be stronger than another level. |
| Hollow Hart · 5 | Holds an open glade with antler-scraped trunks. A long silhouette through the trees. | Defends the centre. Short approach warning. [Two notes](battle.md#the-two-notes) force a choice between moving and absorbing a hit. Pursuit stays in this field. | Test preparation, distance and recovery. Always leave a view of the animal from a safe point. |
| Salt hen · 4 | White breast, short wings, scratches between pans | Indifferent, answers a hit. | Try a single even fight for down before braving the centre track. |
| Mill kite · 6 | Long wings, hooked beak and a dark tail against the clay | Sight, 10 m, 100° cone. Low pans leave the courier exposed. | Judge the turn, wait in a mill’s shadow or take a longer line. |
| Wax eel · 7 | A row of amber plates bends along the back | Sound, running within 9 m. | Walk quietly between pools or lead just one toward the causeway. |
| Sedge crab · 7 | A green shell and rust-red pincers in the shallows | Hears running within 7 m. | Recover a float while learning the difference between a personal clue and a rolled shell. |
| Tor ram · 6 | Cream fleece and ridged horns | Sight, 9 m in a 100° cone. | Read the head turn at a low wall. |
| Giltwing · 5 | Green and gold plumage along the stock enclosures | Peaceful until attacked. | A safer hunt near the market. |
| Old Bellwether · 8 | A larger ram with a red collar and brass bell | Defends 8 m around its home. Braces twice with a 5 m ring. | Practise range, retreat and support on a side ledge before crossing the ridge. |

The [western trail and nest](swift-court.md#thornhush) add two level-eight sentries, three stronger strains inside and a level-twelve stag with three warning rings. The animals inherit the sense and element of their local relatives.

Protect both ends of a crossing in the published layout. A chase can approach the boundary, but a newcomer standing in the arrival lane should be able to open the map. Keep predators away from essential service points. Let each species range over a recognizably different shape. A moth can arc over ferns while an animal with hooves follows the ground.

## State and ownership

```mermaid
stateDiagram-v2
    [*] --> Roam
    Roam --> Notice: eligible traveller sensed
    Notice --> Roam: stimulus disappears
    Notice --> Pursue: warning completes
    Roam --> Pursue: attacked
    Notice --> Pursue: attacked
    Pursue --> Strike: in reach
    Strike --> Pursue: target moves
    Strike --> Pursue: companion takes over after defeat
    Pursue --> Return: target lost or too far away
    Strike --> Return: no valid target
    Pursue --> Absent: defeated
    Strike --> Absent: defeated
    Absent --> Roam: respawn
    Return --> Roam: home and settled
```

- **Roam.** Provide authored waypoints or a deterministic circuit around a home. Alternate a short walk and a pause. Keep looking in the last direction when stopped. Validate the entire route against solids and the field perimeter. Every client sees the same side of the same creature.
- **Notice.** Choose the nearest eligible character with a stable tie break. A warning of roughly a second gives time to stop or step behind cover. If the stimulus vanishes, cancel. An attack skips the warning. A distant observer should be able to see a change in posture.
- **Pursue and strike.** Keep the species’ approach speed for the opening 1.5 seconds. After that, close at 6.6 m/s against a courier’s 6 m/s. Recheck reach (2.25 m) and line of sight after moving, so a runner cannot escape between steps. A root stops movement but allows a strike in reach. Check [recent damage and taunts](battle.md#target-choice) each combat tick. Neither a change of target nor a taunt restarts the swing timer or the opening approach.
- **Return.** Leaving a field or opening a gap over 28 m can break pursuit. Try the highest remaining recent attacker within 28 m first. Otherwise pick the nearest engaged courier within 12 m, breaking ties by company number. On defeat, a bystander within 12 m is also eligible. Carry wounds and the attack timer into a handoff. With no successor, or after forty consecutive blocked steps, clear targeting and recent damage and retrace the approach. A returning animal cannot attack or grant rewards. Its distance from home does not end pursuit.
- **Absent.** Resolve one kill. Stop advertising it as a target. A brief death or departure animation is visual only. A new life has clean health, hate, motion and ability history. Give new arrivals a grace interval. Do not let a stale command intended for the old life open on the replacement.

**Wounds.** Start a 30-second clock on disengagement. Each full interval restores a fifth of maximum HP rounded up, capped at full. Empty fields and saved games catch up by deadline. Pursuit stops recovery. A new retreat starts a fresh interval. Living enemies return to patrol at restart with wounds intact. A fight interrupted by restart starts recovery on restore.

**Rare replacements.** Two existing slots can change species for one life. [Sightings](../README.md#rare-sightings) give bearings, levels and odds. The Mooncrest keeps the hare’s passive behaviour. The Lantern keeps the moth’s six-metre hearing. The new silhouettes, star, names and appraisal warn of [ailments](battle.md#timed-effects). The west bank is optional and the novice road stays open.

Defeat of the normal life is the only draw. Check the scheduled return time against that slot’s next allowed appearance. Reserve the result until the ordinary respawn deadline. Only an actual rare appearance starts the interval. Retreat, wound recovery, field loading and restart keep the same species. Defeating a rare always restores the normal species next, even if the rare survived longer than its interval.

**Current respawn times.** Ordinary enemies wait 60 seconds except Wax eels at 65. Old Bellwether waits 150 seconds. The Hollow Hart and the White Bough each wait 300. Each spawn has its own deadline measured from defeat, even with no one present. The next simulation tick after the deadline can bring it back. A new rare species can use `respawnSeconds: 86400` for a day or a larger integer for longer. Leave those timers for optional rare encounters. A new courier should have a reasonable chance to finish the opening story with friends in one visit. A saved respawn deadline survives maintenance and server restarts. Live fights end on restart.

Use a bounded server step with a stable time source and explicit spawn IDs. Animation, camera, zoom and client frame rate cannot decide whether a player was seen. Cover used by the simulation must have a readable representation. Decorative grass can bend without hiding a player from a sight check. Test both sides of the cone, the rear, through a trunk, at zero distance, and after a crossing or disconnect.

## Later ecology

| Species and field | Route behaviour | Answer and reward |
| --- | --- | --- |
| Salt hen, Stair | Scratches near white seams, scatters at an alarm, draws a circling predator if pursued far | Leave a strip of grain and follow the retreat to an exposed salt pocket |
| Span rook, Rookfast | A watcher perches on alternating piers. A cry brings the second bird | Approach between turns, interrupt the cry or prepare for two. Oilproof feathers |
| Wax eel, Glassmere | Follows fast splashes, ignores still boats | Travel near the reed rafts or pole slowly. Lamp fat |
| Steeple crab, Ossa | Hears the splash of a lowered plank, raises its shell to block frontal attacks | Cross at ebb or draw it past the ladder. Rivet shell |
| Ash hound, Nine Kilns | Smells a heated weapon and follows the hottest member | Cool gear at a cistern or trade attention between two fighters. Heat-proof sinew |
| Choir warden, Low Choir | Turns toward a completed spell in the wet galleries | Save magic until the dry niche. Echo reed |
| Roof hunter, Rime Library | Glides above low-health travellers exposed between shelters | Split the journey at springs and protect the wounded. Down lining |

## Example tests for a named hunt

The **Lantern Heron** guards a lamp stranded on the Glassmere ice. First see it from the warm hut. A long call reveals where the next thin patch will break. Approach its flank at a walk. On taking flight it fixes on the last conspicuous movement. A slow player can let it overshoot. A partner can move deliberately to expose the bird’s breast. After two such turns it returns to guard the lamp.

Test the call with sound muted, in bad light, with two groups watching, and with a high-level player assisting a weak one. Confirm immediate credit for each eligible character, one recipient per awarded drop, a short repeat path for a friend who arrived late and no requirement to camp a random spawn for hours.
