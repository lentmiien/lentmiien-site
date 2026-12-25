# Starter encounter measurements

[Design book](README.md) · [Battle rules](battle.md) · [One-minute box](loot.md) · [Verification](../verification.md)

This is an experiment on the playable build. It answers two questions. Can every starting job make it through the glade after preparing? When eight friends arrive at once, is there anything left for the last person to see? Recheck when changing the damage table, hit timing, a skill, the glade, movement speed or supplies.

## Run the comparison

```sh
node multiplayer/bellward/scripts/measure-combat.cjs
```

The [script](../../../multiplayer/bellward/scripts/measure-combat.cjs) uses the server world and its input path. It picks a clear location 2.16 m from one creature, with no other live enemies, full health, a ready weapon and one tonic. The character acts every 125 ms. Simulation ticks are 250 ms. The first command is time zero in the results. Combat times exclude walking, noticing danger, deciding what to do, client animation and latency. They are useful for comparison, never a prediction of the time a new player will take.

- **Fresh** means job level 1, no coat and the ordinary issue weapon.
- **Prepared** means job level 3 with the first passive of the default path, the matching tempered weapon and either a hide coat or a silk robe for Cantor and Cinder. No feet, off hand or charm. Use the signature only so a newly learned second action is an extra option in real play.
- **Stand** means remaining in place. Use the ability as soon as available. Wait to sing until an engaged friend or the singer has lost at least 24 HP. Use a tonic after losing 35 HP or coming within one unmitigated hit of defeat.
- **Move** uses the same rules, stepping radially beyond the four-metre ring when the Hart braces. Stop outside it. Re-engage once back in reach. This simple script can lose time waiting for the animal to come back.
- The last solo column in the command output also tries starting 35 cm inside each weapon's reach. All results use a fixed action order, with no random accuracy, reaction time or connection jitter.

## One courier

Time to victory in seconds, rounded to one decimal. A dash means the courier returned to Larkspire defeated. Hares, copperbacks and moths use the fresh, stationary setup.

| Calling | Hare | Copperback | Moth | Hart, fresh stand | Hart, fresh move | Hart, prepared stand | Hart, prepared move |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Bulwark | 1.6 | 7.6 | 9.0 | — | — | 15.6 | 16.6 |
| Cantor | 6.1 | 7.6 | 12.1 | — | — | 17.1 | 18.6 |
| Kestrel | 0.1 | 4.6 | 7.6 | — | 19.8 | 15.6 | 15.6 |
| Cinder | 1.6 | 4.6 | 7.6 | — | — | 15.4 | 15.4 |
| Dancer | 0.9 | 3.1 | 4.6 | — | — | 11.9 | 14.4 |
| Gleaner | 1.6 | 7.6 | 9.0 | — | — | 15.6 | 16.1 |

The impatient courier is in real danger in the glade. All six prepared jobs can win. A bow at long range can prevent some incoming hits, while the same bow at sword range gets less value out of Pinion. Only the fresh Kestrel wins by moving in this trial. A fresh Bulwark and Cantor together won in 13.9 seconds standing still. Leave room for that discovery. A ready archer can dispatch a hare before the first arrow lands on screen. Check the readability of that first hit and the pause between pulls before changing the animal's health.

## Friends on the same target

Add one character at a time in the order below. Weapons, jobs and positioning matter. An alternative order or a late friend can change these times. The last column counts how many separate hits the two notes dealt if everyone stood still. All movers in this comparison escaped the notes.

| Group | Last to join | Prepared stand, seconds | Prepared move, seconds | Note hits, stand |
| ---: | --- | ---: | ---: | ---: |
| 1 | Bulwark | 15.6 | 16.6 | 2 |
| 2 | Cantor | 9.6 | 13.6 | 4 |
| 3 | Kestrel | 8.1 | 9.0 | 6 |
| 4 | Dancer | 6.6 | 8.6 | 8 |
| 5 | Cinder | 6.6 | 6.6 | 10 |
| 6 | Gleaner | 6.4 | 6.6 | 12 |
| 7 | Bulwark | 6.4 | 6.6 | 14 |
| 8 | Kestrel | 6.1 | 6.4 | 16 |

Before the two warning notes, the seven- and eight-person groups could finish on the opening packet of abilities. A prepared pair took about six seconds. Both notes now play for every group. A prepared party of four or more can still win before the Hart lands an ordinary blow. Protect the fun of arriving with friends. Treat this as the first lesson in moving out of harm, and give later guardians longer action sequences and objectives beyond emptying a health bar. The [trial proposal](battle.md#group-calibration) is for deliberate challenges later.

## Beyond the March

The same script tests ordinary frontier fights with a tempered weapon, coat or robe, one tonic and only the signature. The single courier is one level below the target. Times below are seconds to victory. For the group columns each member starts at the same level as the single courier.

| Encounter | Solo range | Solo wins | Bulwark and Cantor | Eight |
| --- | ---: | ---: | ---: | ---: |
| Salt hen at 3 | 3.9–9.1 | 6/6 | 4.6 | 0 |
| Mill kite at 5 | 7.6–13.6 | 6/6 | 6.1 | 0 |
| Wax eel at 6 | 9.0–16.6 | 5/6 | 7.6 | 0.125 |

The Cinder fell to the eel in 12.1 seconds at melee distance. In the [browser hunt](../../../tests/browser/bellward/frontier.cjs) a Cinder opened from 5.7 m with Updraft and used both branches to win. A ready company can overwhelm one ordinary animal in the first volley. Use a separate encounter for a coordinated trial. One eel can advance eight accepted lamp requests, including the seventh or eighth courier whose action arrived after the defeat. Only one gets the wax.

## A whole trip from level one

Run `node multiplayer/bellward/scripts/measure-journey.cjs` or add `--trace` to see each transaction and hunt. This [itinerary](../../../multiplayer/bellward/scripts/measure-journey.cjs) starts a new world and feeds one Bulwark normal movements and actions at 125 ms intervals. The simulation clock advances faster than real time. All experience, equipment, marks and clues come from play. The route knows the geography, waits for health and Hold Fast before each frontier pull, and camps by a single kite and a single eel.

On 25 December the courier prepared a coat and sabre, then reached levels two and three on the lower pans at 3:25 and 5:48. Kites took the job to four at 10:40 and five at 18:00. After the lift the courier made gaiters, sold spare down and quills, bought four tonics and hunted the Hart. The lamp shore brought six at 26:48 and seven at 36:31. The courier returned with five requests complete, 344 marks and both new crafts equipped at 40:07.

| Part of the itinerary | Simulated seconds |
| --- | ---: |
| Waiting for full health and a ready signature | 1,089 |
| Waiting for the chosen prey after recovery | 259 |
| Combat after reaching attack range | 398 |
| Walking, approaching prey, errands and other actions | 661 |

The 38 defeats included eight hens, ten kites and twelve eels. Most of the waiting comes from this particular cautious strategy. Compare a pair moving between patrols before retuning the pace. In early attempts, resting on the direct road put the player within sight when the kite returned. The Hart was back on the return from the lamps. Both hazards have safe alternatives.

## Materials change the result

Eight leather users making hide coats plus one tempered weapon apiece need **24 hides, 8 reeds and 16 ore**. In the measured mixed party, replace two coats with two robes, for 20 hides, four silk, eight reeds and 16 ore. The examples below compare the all-leather route. Pell's optional request takes another eight strands of silk if everyone does it. The main story requires two nearby hare defeats in the Downs per character and one nearby Hart defeat. It never requires winning a roll for a hide or an antler.

| Route for eight | Hides produced | Hare EXP per player | Timing consequence |
| --- | ---: | ---: | --- |
| Stay within reward distance for 24 hares | 24 | 72 | Still level one. Crafting a weapon can matter before the first passive unlocks. |
| Four pairs each take six hares far enough apart | 24 | 42 | Level one. Each pair can alternate the claim and gather ore during the last minute |
| Split up for three solo hares each | 24 | 36 | Level one. Immediate drops. The next ordinary fight matters |

Running the [vane survey](story.md#a-beat-ahead--optional-opening) as a detour earns one hide per courier. Eight personal hand-ins reduce the **remaining** hide bill to sixteen. If all eight share sixteen hare defeats, that gives 48 EXP each at level one. Split up for two solo hares each and the party earns the same materials with 24 EXP per person. The detour trades hunting time for careful navigation past a level-five defender. It leaves the eight reeds and sixteen ore unchanged.

There are ten hare nests in the Downs and two in the wood. Even an organised group needs respawns to outfit everyone. Random rolls alone can also leave one person short. Friends can agree on the next recipient and let that person roll while others pass. The latest drop still needs its own full minute. Gathering ore directly avoids another contested drop.

**For the first friends' test**, log the last player's time to a coat, time spent watching the loot panel, level on reaching the Hart and any missed departure caused by a pending roll. Compare one group travelling together with four independent pairs. Ask each player to predict the winner rules before the first expiry. Compare a hunting party with a group that chose the survey. If the full company still spends most of the trip hunting easy hares, test an alternative fibre recipe at Vey’s forge. Preserve one winner per dropped item, the whole minute and the benefit of a nearby friend.
