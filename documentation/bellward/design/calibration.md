# Encounter measurements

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
- **Move** uses the same rules, stepping radially beyond the four-metre ring when the Hart braces. Wait outside it until the pulse ends, then move back into weapon reach. This matters when a root or another courier holds the foe on the far side.
- The last solo column in the command output also tries starting 35 cm inside each weapon's reach. All results use a fixed action order, with no random accuracy, reaction time or connection jitter. Each fighter starts with their job’s MP pool. All casts check the normal MP and recast rules. The scripted trials use no Ether.

## One courier

Time to victory in seconds, rounded to one decimal. A dash means the courier returned to Larkspire defeated. Hares, copperbacks and moths use the fresh, stationary setup.

| Calling | Hare | Copperback | Moth | Hart, fresh stand | Hart, fresh move | Hart, prepared stand | Hart, prepared move |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Bulwark | 1.6 | 7.6 | 9.0 | — | — | 15.6 | 16.1 |
| Cantor | 6.1 | 7.6 | 12.1 | — | — | 17.1 | 18.6 |
| Kestrel | 0.1 | 4.6 | 7.6 | — | 19.8 | 15.6 | 15.6 |
| Cinder | 1.6 | 4.6 | 7.6 | — | — | 15.4 | 15.4 |
| Dancer | 0.9 | 3.1 | 4.6 | — | — | 11.9 | 12.4 |
| Gleaner | 1.6 | 7.6 | 9.0 | — | — | 15.6 | 15.6 |

The impatient courier is in real danger in the glade. All six prepared jobs can win. A bow at long range can prevent some incoming hits, while the same bow at sword range gets less value out of Pinion. Only the fresh Kestrel wins by moving in this trial. A fresh Bulwark and Cantor together won in 13.9 seconds standing still. Leave room for that discovery. A ready archer can dispatch a hare before the first arrow lands on screen. Check the readability of that first hit and the pause between pulls before changing the animal's health.

## Friends on the same target

Add one character at a time in the order below. Weapons, jobs and positioning matter. An alternative order or a late friend can change these times. The last column counts how many separate hits the two notes dealt if everyone stood still. All movers in this comparison escaped the notes.

| Group | Last to join | Prepared stand, seconds | Prepared move, seconds | Note hits, stand |
| ---: | --- | ---: | ---: | ---: |
| 1 | Bulwark | 15.6 | 16.1 | 2 |
| 2 | Cantor | 9.6 | 10.1 | 4 |
| 3 | Kestrel | 8.1 | 8.4 | 6 |
| 4 | Dancer | 6.6 | 7.1 | 8 |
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

## The road and later levels

Run `node multiplayer/bellward/scripts/measure-bands.cjs` in a separate process. It uses [normal play commands](../../../multiplayer/bellward/scripts/measure-combat.cjs) at 125 ms intervals. Start solo 35 cm inside the base weapon reach, or start a Bulwark and Cantor at 2.16 m. Use learned abilities on the default branch as MP, injury and cooldowns permit. The full set adds the matching tempered weapon, coat or robe, appropriate offhand where available, Fell boots and Shell clasp. No tonic, Ether, adds, accuracy rolls or human reaction delays. Each number counts jobs able to finish one isolated fight across all six jobs.

**Opening result.** With issued weapons, every job won against each ordinary species at the same level and one below where the cap allows. The level-five Hart takes all six jobs longer than the level-five Giltwing. Against Old Bellwether at eight, one job in issued equipment won while holding position. All six won with the full set in both strategies. A fully equipped Bulwark and Cantor holding position finished in about 11 seconds without losing either player. This is an optional early group lesson.

**Western patrols.** All six jobs could defeat a single Rime moth or Ironback at eight, then a Shroud moth or Cinderback at ten with issued gear. With Rookfast equipment, all six level-ten jobs could defeat an isolated level-eleven Briar hind. Overlapping patrols and the three protected warnings on the White Bough change the outcome.

**Forecast only.** Extend the EXP table to 40 in the offline process and apply the proposed [vitals curve](../../../services/bellward/bestiary.js) to the existing species one at a time. Keep each species’ movement, ground and elemental affinity, along with all jobs’ current arts and equipment. The table follows one Sedge crab to isolate the effect of stats. The hardy comparison adds 12% of ordinary HP and two strike points. The script restores its catalog even on failure.

| Job vs foe | Solo with arts | Solo, auto-attack alone | Solo vs hardy with arts | Bulwark + Cantor vs ordinary |
| --- | ---: | ---: | ---: | ---: |
| 20 vs 19 | 6/6 | 0/6 | 6/6 | Both standing |
| 24 vs 23 | 6/6 | 0/6 | 5/6 | Both standing |
| 36 vs 35 | 2/6 | 0/6 | 2/6 | Both standing |
| 40 vs 39 | 2/6 | 0/6 | 2/6 | Both standing |

The wider check gives all fourteen ordinary species the same HP and strike one level below the job. Across 84 job and enemy pairings, all six jobs won every matchup at 20 and 24. At 32, Cantor, Kestrel and Dancer won all fourteen each for **42 wins**. At 36 and 40, Kestrel and Dancer accounted for all **28 wins** at each level. These forecasts hold skills at today’s level-ten set. Rerun them with the required new skills before shipping any higher cap. The Bulwark and Cantor stayed standing throughout.

The late results favour the same jobs regardless of opponent. Before opening those levels, try different enemy reach, wind-ups and pressure on ranged attackers. Repeat with each real region’s roster, gear and recovery costs. Aim for changing advantages as a party travels.

## Optional replacements

The [level-band probe](../../../multiplayer/bellward/scripts/measure-bands.cjs) places each rare in its own slot. At level three all six jobs beat the Mooncrest hare with issued equipment and learned skills, in 2–11 seconds rounded up. At level six all six beat the Lantern moth in 4–11 seconds. These trials have no Bitterleaf or other consumables. The level-matched Bulwark and Cantor pairs took five and two seconds respectively. For a first outing check whether the star, crest or trailing lights prompt an assessment before engagement.

## The first nest

Test the [White Bough](swift-court.md#thornhush) with level-ten jobs and the matching rooksteel weapon, watch brigandine or swift surcoat, appropriate offhand, Fell boots and Shell clasp. No one starts with ivory. The isolated trials above use no consumables. Holding position lost all six solo fights. Dodging the warnings let the Kestrel win in 32 seconds. The Bulwark and Cantor won together in 18 seconds holding and 20 seconds dodging, both still standing in each case. A time advantage for staying put is only safe if a healer can keep up with all three hits.

For the entire field, run `node multiplayer/bellward/scripts/measure-nest.cjs`. The [drill](../../../multiplayer/bellward/scripts/measure-nest.cjs) starts on the east landing with the second hunt accepted, full vitals and felt gaiters. Both take six tonics each. The slower pair wears Shell clasps and takes three Ethers each. The faster pair wears Shepherd’s whorls and takes five Ethers each. The Cantor holds restorative attacks until a friend has lost at least the base heal. Each command passes through the normal play handler. Time advances 125 ms between turns. Enemies notice, pursue and return during the run.

| Level-ten pair | Time | Defeats | Still alive in the nest | Tonic / Ether used by the pair |
| --- | ---: | ---: | ---: | ---: |
| Bulwark and Cantor | 107.25 s | 11 | 6 | 3 / 6 |
| Kestrel and Cantor | 120.00 s | 17 | 0 | 0 / 10 |

Both pairs defeated every resident once or more, survived and received hunt credit. The first pair passed the entrance patrols on the way in and finished on the west side. The second took the south flank, looped back north and cleared the returning patrols while the stag was down. The empty field is temporary. Players can return to Io as soon as the boss falls. The drill knows the path and can press a button every 125 ms. To separate action timing from movement, add `--interval=1000` to limit each player to one command button per second. Held movement, targeting decisions and evasion still update every 125 ms. The Bulwark pair took 108 seconds. The Kestrel pair took 119 seconds and needed 17 defeats to leave the field empty.

Both pairs beat the boss and each of the ten patrols at all seven tested intervals. The Kestrel pair left the field completely empty at 125, 500, 750, 1,000, 1,250, 1,500 and 2,000 ms. Changing the time of a pull also changes where the next patrol will be. Compare the results with a first visit by two friends, especially the cost of drawing a second patrol and returning from the inn.

## A whole trip from level one

Run `node multiplayer/bellward/scripts/measure-journey.cjs` or add `--trace` to see each transaction and hunt. This [itinerary](../../../multiplayer/bellward/scripts/measure-journey.cjs) starts a new world and feeds one Bulwark normal movements and actions at 125 ms intervals. The simulation clock advances faster than real time. All experience, equipment, marks and clues come from play. For repeatability this itinerary uses a fixed 25 on every drop and replacement check. Live gathering times will vary. The route knows the geography, waits for health and Hold Fast before each frontier pull, and camps by a single kite and a single eel.

With the level-based [EXP rule](battle.md#sharing-a-field), the courier reached level two in the Downs at 0:33 and three on the lower pans at 2:32. Levels four and five followed at 4:47 and 12:17. Eels supplied levels six and seven at 22:43 and 36:20. By **40:18** the courier had returned through Oakfold Rise, completed the first five one-time requests and equipped both frontier crafts, with 308 marks left. This is a repeatable route for comparison. A first visit includes exploration and time reading.

| Part of the itinerary | Simulated seconds |
| --- | ---: |
| Waiting for full health and a ready signature | 1,080 |
| Waiting for the chosen prey after recovery | 267 |
| Combat after reaching attack range | 345 |
| Walking, approaching prey, errands and other actions | 727 |

The 34 defeats included two hens, eight kites and sixteen eels. Equal-level hares now give 100 EXP instead of 12. An eel at six pays 150 instead of 240. The opening levels come sooner while the last stretch takes longer. Most of the waiting comes from this particular cautious strategy. Compare a pair moving between patrols before retuning the pace. In early attempts, resting on the direct road put the player within sight when the kite returned. The Hart was back on the return from the lamps. Both hazards have safe alternatives.

### Continue to level ten

Run `node multiplayer/bellward/scripts/measure-journey.cjs --court` to keep going with the same character. The measured Bulwark carried one wax from the lamp shore, gathered ore and silk on the west trail and took three shells in Rushbank. The courier reached eight at **55:22**, finished Jori’s net and Nessa’s signal, entered the Swift & Crown, traded at all three stalls and equipped Senn’s sabre and brigandine at **58:02**.

The courier accepted all three court requests, spoke to both witnesses on a circuit of the keep, collected both rewards and returned to Stillwood for Io’s sentries. At the edge of Thornhush the courier alternated between a Cinderback and the northern Shroud moth, resting between the entrance pines. The courier reached level nine at **1:12:48** and ten at **1:30:50**. Having defeated 18 of each species, the courier returned to the Marshal. At **1:33:39** the saved courier had 13,700 EXP, 623 marks, a home in Rookfast and the second watch request active. This route ends before the boss fight. Test the boss with a partner.

## Materials change the result

Eight leather users making hide coats plus one tempered weapon apiece need **24 hides, 8 reeds and 16 ore**. In the measured mixed party, replace two coats with two robes, for 20 hides, four silk, eight reeds and 16 ore. The examples below compare the all-leather route. Pell's optional request takes another eight strands of silk if everyone does it. The main story requires two nearby hare defeats in the Downs per character and one nearby Hart defeat. It never requires winning a roll for a hide or an antler.

The table assumes every hare drops a hide. At 95% per ordinary hare, expect 25.3 defeats for 24 hides, or 16.8 for 16 after the survey. The binomial chance of at least 24 hides in 27 defeats is 95.6%. This assumes no wasted rolls or extra hides from copperbacks, merchants or rare hares. EXP still arrives when materials miss.

| Route for eight | Hides produced | Hare EXP per player | Timing consequence |
| --- | ---: | ---: | --- |
| Stay within reward distance for 24 hares | 24 | 480 | Level two after eight victories. The next sixteen each pay half as much. |
| Four pairs each take six hares far enough apart | 24 | 300 | Level two after four shared wins. Alternate the claim and gather ore during the last minute. |
| Split up for three solo hares each | 24 | 300 | Level two. Immediate drops. No waiting for rolls. |

Running the [vane survey](story.md#a-beat-ahead--optional-opening) as a detour earns one hide per courier. Eight personal hand-ins reduce the **remaining** hide bill to sixteen. If all eight share sixteen hare defeats, that gives 360 EXP each from a fresh start. Split up for two solo hares each and the party earns the same materials with 200 EXP per person. The detour trades hunting time for careful navigation past a level-five defender. It leaves the eight reeds and sixteen ore unchanged.

There are ten hare nests in the Downs, three on the Rise and two in the wood. Even an organised group needs respawns to outfit everyone. Random rolls alone can also leave one person short. Friends can agree on the next recipient and let that person roll while others pass. The latest drop still needs its own full minute. Gathering ore directly avoids another contested drop.

**For the first friends' test**, log the last player's time to a coat, time spent watching the loot panel, level on reaching the Hart and any missed departure caused by a pending roll. Compare one group travelling together with four independent pairs. Ask each player to predict the winner rules before the first expiry. Compare a hunting party with a group that chose the survey. If the full company still spends most of the trip hunting easy hares, test an alternative fibre recipe at Vey’s forge. Preserve one winner per dropped item, the whole minute and the benefit of a nearby friend.
