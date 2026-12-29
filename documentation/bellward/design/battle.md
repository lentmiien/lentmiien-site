# Battle and balance

[Design book](README.md) · [Enemies](wildlife.md) · [Jobs](callings.md) · [Equipment](craft.md)

Direct a fighter in the same space you explore. Choose a target, positioning, ally, tool and moment. The character supplies routine swings. The player should have enough time between consequential choices to see a patrol, understand an ally's action or reconsider the fight. A danger that can only be avoided by a frame-perfect dodge is wrong for the intended connection and pace.

## One engagement

1. **Look.** Indicate the creature under consideration. Show the name, level, health, likely response, distance and a relative warning. Looking costs nothing. Changing camera angle does not start a fight.
2. **Pull.** Move into range or call it out with a ranged action. A sighted enemy may see you first. An interested enemy does not press Attack on the player's behalf.
3. **Commit.** Press F on a visible creature within 24 m to lock on and enter combat. A distant target waits for clear weapon reach before the first automatic swing. Readying alone does not alert the creature. A break in sight or reach pauses damage. Re-enter reach to resume. Press F again to release both swings and lock, or choose another enemy and press F to switch. Abilities retain weapon range. Never silently jump from a dead target to a grazing animal. If a new target is selected, indicate the change before spending an ability.
4. **React.** Use a job move to defend, interrupt, attack or heal. Show who a hostile is following. Guard and disengage leave the enemy's own motives intact.
5. **Cooperate.** A second player can answer an opening while a third watches for the next patrol. Keep the effect centred on the point of contact so the next patrol stays visible.
6. **Finish or leave.** A visible return to territory means the danger has ended. A kill gives nearby characters their own results. Recovery time offers a reason to talk and consider the next pull.

## Baseline to measure

These values describe the playable [catalog](../../../services/bellward/catalog.js). The same enemy can have different EXP value on the next fight, as jobs advance or friends join the hunt.

| Target | HP | Unmitigated strike | Level | Level 1 Bulwark swings at 7 | At 11 with tempered weapon |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tuft hare | 30 | 4 | 1 | 5 | 3 |
| Copperback | 54 | 7 | 2 | 8 | 5 |
| Hush moth | 70 | 10 | 3 | 10 | 7 |
| Salt hen | 96 | 12 | 4 | 14 | 9 |
| Giltwing | 116 | 14 | 5 | 17 | 11 |
| Hollow Hart · boss | 145 | 16 | 5 | 21 | 14 |
| Tor ram | 144 | 16 | 6 | 21 | 14 |
| Mill kite | 172 | 18 | 6 | 25 | 16 |
| Sedge crab | 174 | 18 | 7 | 25 | 16 |
| Wax eel | 212 | 21 | 7 | 31 | 20 |
| Old Bellwether · boss | 259 | 23 | 8 | 37 | 24 |

A normal swing takes 1.5 seconds. A fresh fighter with an immediate first hit lands five unopposed swings over about six seconds. Existing recovery, movement, job abilities and a partially used timer change this. The swing counts are lower bounds. They exclude abilities, pauses and damage clipped at a boss threshold. At the Hart's full attack rate, a stationary Bulwark could receive 15 returns at 16 damage apiece in 30 seconds. The two warning notes interrupt that exchange. At level two, the tempered sabre hits for 12. Two 18-point abilities leave 109 HP, or ten swings. A coat reduces each incoming strike by three, well-timed Hold Fast reduces it by another six while active, and a tonic covers a mistake. That is the type of change a first upgrade should make.

For the first release aim for ordinary prey in 5–12 seconds, a fair solo fight in 12–30, a prepared small-group guard in 25–55 and a local boss in 45–120. These are **playtest targets**. The current Hart will die much faster against a coordinated party. Do not silently raise the HP of a familiar animal when a friend walks over.

### Authoring encounter levels

[Enemy vitals](../../../services/bellward/bestiary.js) interpolate HP and strike between authored level anchors. Apply a species adjustment first, then multiply boss HP by 1.25 and strike by 1.15. Round each final stat once. A hardy ordinary kite or eel keeps its existing adjustment. A boss also needs an obvious tell and a way to act on it. Use **G** to identify the boss before a pull.

- At beginner levels an ordinary opponent on or just below the active job’s level should be approachable alone with the tools already learned.
- In the middle bands, outfit a job, respect its reach and spend MP deliberately. Aim for most jobs to win against ordinary enemies a level or two below. Try hardier species too, especially with an unfavourable element.
- At high levels only favourable matchups should be reliable alone against near peers. Test a front liner and a support job against the same creatures without changing either creature’s stats.
- Ease the road by a level or two near settled ground. Place the sharp rise around future [dungeons and nests](rookfast.md#later-dungeons-and-enemy-nests) off that route, with room to scout and turn around.

[Re-run the comparison](calibration.md#the-road-and-later-levels) after changing progression, job actions, equipment or enemy stats. The live job cap is ten. Higher bands are design probes for future content.

## MP and elemental damage

Automatic attacks stay free and neutral. Each [active ability](starter-guide.md#skills) has an MP cost between 4 and 16. Pay once on a valid cast, even if it protects the whole company or catches several enemies. Rejected attempts spend nothing. A valid support cast still costs MP at full HP. Check Refrain separately. It can always be sung for healing when ready and funded, but its attack requires an engaged, unbraced target.

A [level-ten art](../README.md#gear-skills-and-shortcuts) deals 28–35 base damage, costs 12–16 MP and recharges in 24–28 seconds. All six require a valid enemy in reach, including High Chorus. Its heal, Citadel’s guard and Blade Reel’s haste centre on the caster. Starfall splashes around the enemy. Deep Furrow’s drain cannot exceed the actual hit. Gale Arrow stops movement without stopping strikes. All six keep the same boss thresholds and single Resonance bonus on the main target.

The starting pool depends on the job. Gain four MP per level and recover two every two seconds outside combat, or eight inside town and the inn. A change of jobs clamps current MP to the new maximum. A level gain adds only the increase in capacity. Ether restores up to 24 MP without a healing bonus.

Each element beats the next, in order **Fire → Ice → Wind → Earth → Lightning → Water → Fire**. Against a creature, the preceding element gains the listed percentage and the following element loses it. Other attacks, including neutral and the creature’s own element, deal ordinary damage. Each target takes its own rounded result after potency. Then add the flat Resonance bonus on the main target only. Damage-based drains use the actual loss of HP.

Start with small differences. A Hush moth is Ice at 8%. Its Fire weakness brings an opening 18 damage to 19 before any gear or traits. A Wax eel is Water at 15%, so the same cast deals 15. Use Lightning for the edge or stay with neutral attacks. **G** shows the actual matchups, and floating ↑ and ↓ indicate the result. Tune later fights per species, preserving a viable physical approach. Avoid a compulsory job for ordinary travel.

## Timed effects

The [status strip](../StatusBar.webp) shows the strongest current effect of each kind. Select it or press P for [strength and effective stats](../TimedStats.webp). Same-strength repeats keep the later deadline. Different strengths overlap without adding. A shorter strong Guard can end while an older weaker Guard still protects you. Haste halves the next swing interval. Attack up and down offset one another on normal swings only, with a minimum of one damage. Both benefits from Tailwind (self, 5s) and Ring Dance (within 7 m, 4s) begin together, double speed and +2 attack. A private room always excludes other owners.

| Source | On a normal strike | Earliest repeat by this creature |
| --- | --- | --- |
| Mooncrest hare | Attack down 3 for 6s | 12s |
| Tor ram | Attack down 4 for 8s | 14s |
| Lantern moth, Rime moth | Poison 3 for 8s | 14s |
| Shroud moth | Poison 4 for 8s | 14s |

Poison first takes HP after one second and then every two seconds. It ignores armour and Guard, leaves at least one HP and never accumulates missed ticks. Rest and healing still work. Death removes all effects. Changing jobs clears combat effects and keeps Bitterleaf. Saved effects count down in real time.

**Resistance** applies once on contact. Add Felt gaiters (15%), Shell clasp (15%), the active job’s Iron skin or Cinder heart (10%) or Good soil (15%), and Bitterleaf (25% for 120s). Cap at 60%. Multiply both magnitude and duration by the remaining fraction. Round magnitude down with a minimum of one and time to milliseconds. At 25%, a Lantern moth inflicts two damage for six seconds, three ticks in all. At the cap a Shroud moth still inflicts one for 3.2 seconds. No avoidance roll, cleanse or immunity. Taking another drink while protected leaves the pack and deadline unchanged.

## The two notes

The playable Hollow Hart guards the missing sound. When damage first crosses 80 HP and again at 36 HP it plants its hind legs and raises its antlers. An amber circle follows the ground at a radius of four metres. A rising sound, text warning and three-second countdown tell people to move. The smaller ring moves outward toward the boundary unless reduced motion is enabled. The solid edge is the danger line.

During the warning the animal is stationary and protected. Automatic strikes pause. A rejected offensive move keeps its MP and cooldown available. Refrain and tonics still work. A previously opened Resonance opportunity closes. At the first server tick on or after three seconds, everyone within four metres inclusive in that field takes a single 12-point hit. A coat and Hold Fast still apply. Sound reaches behind cover. The note plays even if nobody is hit. The next physical strike waits at least 1.25 seconds.

Move beyond the boundary and watch the warning change. A healer or archer can stay in reach. Close fighters can back out and automatically resume when the Hart closes. Keep the 12-metre sharing radius in mind. Losing pursuit entirely cancels the note and starts [gradual recovery](wildlife.md#state-and-ownership). No loot or story credit is generated by either note.

On the west shoulder of Brasswind Scar, **Old Bellwether** braces at 157 and 58 HP. The 5 m ring sounds after 2.8 seconds and deals 28 before guard and defence. Wait beyond it. A cooperative burst cannot bypass either warning or drain HP from a blocked hit. Aven’s gate and Nessa’s signal can both be reached without this fight.

The **White Bough** in [Thornhush](swift-court.md#thornhush) braces at 480, 280 and 100 HP. Every bell hits everyone within 5.5 m three seconds later for 66 before mitigation and applies Attack down (−4 for eight seconds before resistance). The stag absorbs ten points from ordinary swings, with a minimum of one damage. Offensive arts including Updraft bypass this armour. Roots last at most one second. The stag calls surviving guards after each bell and its strike interval drops from 1.75 through 1.5 and 1.25 to 1 second.

[Starter measurements](calibration.md) cover all six jobs, both response strategies and groups up to eight. The longer target durations above are for later challenges.

## Sharing a field

At the authoritative instant a foe dies, find active company members in its field at a horizontal distance **at most 12 metres from the foe**. Proximity is enough. A healer, a recent arrival or a player picking a reed can all benefit. A distant player, a character back in town after defeat or someone in a separate field cannot. Centre the radius on the defeated creature. Keep normal player attack range inside the radius. For a future multi-storey dungeon add floor or encounter-cell tests to avoid rewards through ceilings.

Grant each eligible player the following whole amount of EXP for their active job. Apply story credit separately. A solo player receives drops immediately. Multiple eligible players share a [one-minute loot box](loot.md) with an independent vote and deadline for each item.

```text
N = number of eligible members
gap = enemy level − highest active job level among eligible members
base = min(500, 100 + 50 × gap) if gap ≥ 0, otherwise 100 × 2^gap
if base < 10, set base to 0
EXP each = round(base × (1 + 0.20 × (N − 1)) / N)
```

If N is zero, award nothing. Do not divide by zero. Reevaluate separately on each kill in a multi-target attack. Check individual quest conditions after determining the group. Cap each share separately. Capped members count toward level and group size. Even a zero-EXP fight can award loot and advance a quest. Apply the cutoff to the base before the bonus, then round the final shares once. Keep 12.5 in full until then.

| Enemy relative to highest job | 1 | 2 | 4 | 8 |
| --- | ---: | ---: | ---: | ---: |
| 4 or more below | 0 | 0 | 0 | 0 |
| 3 below | 13 | 8 | 5 | 4 |
| 2 below | 25 | 15 | 10 | 8 |
| 1 below | 50 | 30 | 20 | 15 |
| Equal | 100 | 60 | 40 | 30 |
| 1 above | 150 | 90 | 60 | 45 |
| 8 or more above | 500 | 300 | 200 | 150 |

Suppose two level-five friends are at 2 m and 12 m, a third at 12.1 m, a fourth at the same coordinates in town. The Hart pays 60 EXP to each of the first two. They can roll or pass for a single antler. Only a friend on the relevant stage receives investigation credit. If a nearby job were already level seven, the award would be 15 each before the personal cap. Walking across the line afterwards cannot alter the result.

## Relative danger

Use names and a brief sentence in addition to colour. For early testing, compare authored enemy level to active job level. Also show an explicit tag for a named defender or a possible link. A later estimator can simulate a simple stationary exchange with current gear and no borrowed buffs. Keep it honest about unknowns.

| Assessment | Suggested starting condition | What the player should infer |
| --- | --- | --- |
| Familiar | Opponent three or more levels below | A single one is manageable. A crowd or an alarm still matters. |
| Even | Difference −2 through 0 | Fight on your own terms and watch remaining HP. |
| Dangerous | Difference +1 or +2, or an unusually damaging return | Prepare a tool or bring a friend. |
| Overwhelming | Difference +3 or more, or an exceptional formation | Observe from outside detection range. Retreat is an intended outcome. |

For the public balance pass test a modest accuracy and mitigation adjustment for substantial level differences. Start by multiplying basic damage by `clamp(1 + 0.06 × (attackerLevel − defenderLevel), 0.65, 1.25)` before armour, with a minimum of one. Measure before adding misses. A high-level creature should look strong and hit hard even if it is unaware of a scout. Make success through a risky detour possible. Avoid hiding a level requirement in a 100% miss rate.

## Target choice

Detection still starts the fight. Each enemy then remembers actual HP removed, including splash and damage clipped at a boss threshold. Each attacker’s score halves over five seconds. A new hit adds to the decayed score. Twelve seconds without a hit clears its influence. On each 250 ms combat tick outside a bell warning, a challenger within 28 m needs **more than 120%** of the current score. A runner dealing no damage can lose attention on the very first hit from behind. Stopping automatic swings leaves the remaining score intact.

Hold Fast, Bell Rush and Citadel draw the foe for four seconds even under heavy allied damage. The next valid taunt takes over. Damage still accrues during the hold. The attack timer keeps running. On departure or defeat, forget that courier and [choose a survivor](wildlife.md#state-and-ownership). Healing generates no score. A healer can still inherit the fight if a companion falls. The server sends the current focus to clients and discards scores on retreat, respawn and restart.

**Combat Tonics.** A successful Tonic used while attacking, being pursued or remembered for recent damage starts a personal 15-second wait. It follows the courier across job switches, disengagement and save/load. Full health and empty bottles never start the timer. Once it expires, drinking outside combat starts no new timer. Ether, Bitterleaf and job cooldowns remain independent. The action bar and Gear pack display seconds remaining.

## Later combat layers to prototype one at a time

### Resources

Keep [MP and cooldowns](#mp-and-elemental-damage) as the shared limits on active moves. Watch for long gaps in solo play and whether healers run dry sooner than attackers. If weapon techniques later need their own rhythm, prototype **Resolve** from 0–100. A landed swing gives 15 and a damaging hit taken gives five, subject to a short cooldown against many attackers. Spend 60 on a weapon technique. Grant support jobs equivalent progress for effective assistance. Measure the extra decisions before adding a second resource to the HUD.

### Resonance

In the playtest a damaging action opens a three-second window on its main target. Updraft and Gale Arrow open six seconds. Only other couriers see the countdown. A different courier’s next damaging ability against that target before expiry gains 12 damage and replaces the opening. Normal swings and support alone do neither. The Hart’s warning clears the window. Lampguard heals and applies a four-second guard in a six-metre radius without a pull. Only the strongest unexpired guard reduces a given hit.

Later test a two-step exchange. A weapon technique establishes a **high** or **low** note for four seconds. Answer with the opposite note to stagger, or repeat the same note to increase damage. A compatible spell within three more seconds extends the chosen outcome. A single target carries one opening. A response consumes it, a third player cannot repeatedly retrigger one window, and latency feedback distinguishes an expired note from a missed target. Provide an audible cue and a readable text signal. One player can use techniques productively without a chain.

### Recovery

Defeat returns a character to their private room with full HP and MP. The door opens at the last settlement where they entered the room, initially Larkspire. Every enemy following the fallen player can continue against another nearby courier. A defeat never clears a partner’s fight. Later allow a short kneeling interval with a return-now option. A nearby friend can spend a dressing and a few uninterrupted seconds to assist. A solo traveller can always return to a surveyed refuge. Restore a basic kit, keep EXP, gear, materials and discoveries, and reset the encounter. Protect arrivals. Keep the usual recovery trip under three minutes. Loss of the current attempt provides the stakes.

## Group calibration

For regular fields keep authored enemies fixed. A returning company should be able to overwhelm a wolf it once feared. Only explicitly started trials can use a locked participant count. Count volunteers physically inside, never everyone logged in. Start a trial at base HP times `1 + 0.55 × (N − 1)`, so a four-person attempt starts at 2.65 times and an eight-person attempt at 4.85 times. Do not count someone twice after reconnect. Retain the selected scale until victory or reset. Let late arrivals watch safely or join the next attempt within minutes.

| Volunteers | Mechanic schedule | Acceptable alternative |
| --- | --- | --- |
| Solo | Break a defence then strike a hanging weight | The weight stays within reach long enough to do both |
| Pair | One holds attention, the other interrupts or uses the weight | Either member can do both at greater risk |
| Three or four | Two incidents overlap, one rescue opportunity | Use a supply or change position instead of requiring a specific job |
| Five to eight | Add a second approach, a rotating relief role and a vulnerable helper | A smaller group can finish if someone loses connection |

Require a party only for clearly optional high-level hunts. Do not put the only path to a city, a basic job or a necessary craft behind a full roster. Track outcomes separately for learned parties and first attempts.
