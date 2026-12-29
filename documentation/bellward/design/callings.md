# Callings and progression

[Design book](README.md) · [Battle](battle.md) · [Equipment](craft.md)

A calling is a job. A player who likes their character should be able to keep that person, relationships, discoveries, gear and craft progress while trying a different role. Put the changes in a safe place, where an unfamiliar weapon, a trainer and a harmless practice target belong together.

## Progression model

- **Signed-in playtest.** Change jobs at Orrin or Captain Ren. Each starts at level one. At 240, 640, 1,300, 2,400, 3,700, 5,300, 7,500, 10,300 and 13,700 total EXP it gains a level, eight HP, four MP and one attack. Stop earning EXP at level ten. See [the current trees and equipment](starter-guide.md). Every job remembers its outfit, branch order, active action set and all 30 bindings.
- **Skill choices.** Learn a signature at level one. The first branch grants its trait at two and its active at three. The second grants its trait at four and its active at five. Reorder them for free at either instructor. Changing the first branch removes newly locked actions from all sets. It preserves cooldowns and clamps current HP, so crossing between branches cannot heal the character.
- **Courier techniques.** After both branches each job can earn Updraft at six and Lampguard at seven. They give every pair a way to make time for the slower partner and cover a short retreat. Unlocks depend on that job’s EXP, independent of quest order. See [combat rules](battle.md#resonance).
- **Job mastery.** At levels eight and nine each calling earns two more passive traits. At ten it earns a stronger attack with a distinct combat effect. These depend on the current job’s EXP. Reordering the early branches has no effect on mastery. See [the six jobs side by side](../README.md#gear-skills-and-shortcuts).
- **Rule for every cap increase.** Every job must unlock exactly one active or passive skill at every new level, whichever branch the player chose first. A quest or an equipment upgrade is separate. Add the skills, verify both paths and [regenerate the tables](../expansion-development.md#raise-the-level-cap) in the same change as the cap.
- **Expansion proposal.** Add a related mentor and roughly five useful levels per regional arc, ending near 40. Set the level cap and active EXP limit per content version. At a cap show mastery and stop banking unbounded progress. A future expansion should begin with a fresh choice. Do not silently erase character history.
- **Cross-training proposal.** After two jobs reach five and the player completes Orrin's escort trial, equip one support lesson at an inn. A lesson is a specific passive or limited field action. It cannot grant full access to the second job, its strongest heal, a pet or another major cooldown. The supporting job earns no automatic EXP.

Recommended progression for playtests after the opening. Start with an unassisted player, then measure a pair and an experienced player levelling a second job. Change the rate with measured session data. Do not tune an entire chapter by making one required monster repeatable dozens of times.

| Effective levels | Typical outing | Solo fights from exact level thresholds | Other progress |
| --- | --- | ---: | --- |
| 1–5 | Downs, Oakfold Rise, Stillwood investigation | 3 hares to 2, 4 copperbacks to 3, 7 moths to 4 and 11 hens to 5 | These are separate examples. Excess EXP carries to the next level. |
| 5–7 | Salt pans, lamp shore and south gate road | 9 kites at level five, then 11 eels at six | Updraft and Lampguard. Hunt in pairs or try a prepared solo pull. |
| 8–10 | West trail in Stillwood and Thornhush | 22, 28 and 34 even fights | Marshal Io’s watch opens at eight. Prepare at Senn’s forge. |
| 11–15 | Glassmere ice roads and Ossa piers | To test | Route tool and first advanced mentor |
| 16–25 | Eastern road beyond Rookfast and Low Choir | To test | Second weapon technique, new equipment sidegrades |
| 26–35 | Kilns, glacier and archive | To test | Field mastery, trials and specialist gear |
| 36–40 | Final approaches and Hinge | To test | Equipment choices and optional coordinated hunts |

The current cap is ten. Later steps in [progression](../../../services/bellward/progression.js) cost 600 EXP more than the previous step, beginning at 2,200 for 7 → 8. At even strength, a pair takes 37 shared victories to earn that step. Test later bands with other sources of progress before authoring their final thresholds.

In a later expansion, try a modest training bonus for a new job from revisiting personal landmarks up to the highest cleared band. End the bonus at the existing highest job level. Keep dangerous fields fixed. For friends at different levels offer a voluntary ceiling at a camp with explicitly previewed temporary effects. Scale high gear down to the local ceiling, retain its identity and return to the actual job on leaving. Never pull a remote member into a ceiling.

## The next five levels

**Proposal for the ice roads and Ossa. The playable cap stays at ten.** First test the six level-12 actions in isolated encounters. A pair should have a reason to call out who needs help, where to stand or when to spend an opening. Each action should also solve a solo problem. Test one new action at a time before adding the passive traits.

The [level forecast](calibration.md#the-road-and-later-levels) gives a useful warning. With today's skills and the fixed comparison outfit, all six jobs clear every one-level-lower matchup at 24. At 32 only Cantor, Kestrel and Dancer do. At 40 only Kestrel and Dancer do. Both surviving jobs can double their attack speed. Test how haste scales with weapon damage and level before lengthening it or raising attack across the board. These opponents use projected vitals and existing moves. They cannot establish the balance of a future region.

### What each job brings

The numbers below are starting values for a trial. Keep the existing 1.25-second shared ability delay. Give each rescue a clear recipient in the HUD before use. “Ally” includes the user unless the description explicitly requires a companion.

| Job | Level 12 action | Decision and limit |
| --- | --- | --- |
| Bulwark | **Interpose** · 8 MP, 18 s | Protect the nearest threatened companion within 5 m for one direct hit in the next 3 s. Move up to 12 of their damage to yourself. Alone, block up to 8 instead. No transfer of bell damage or repeat interception. Save Hold Fast for taking attention. |
| Cantor | **Clear Note** · 8 MP, 18 s | Remove one poison or Attack down from the most affected ally within 7 m. If nobody needs cleansing, restore 12 HP to the most injured instead. Choose this or a larger heal when the bell lands. |
| Kestrel | **Warning Shot** · 6 MP, 18 s | Delay one incoming ordinary strike by 0.75 s. A second archer cannot delay that swing twice. Does no damage and never delays a bell. Trade one action for time to reach cover or finish a heal. |
| Cinder | **Cinder Veil** · 9 MP, 20 s | Ward yourself against the next direct blow for up to 12 damage within 4 s. If struck, the next White Coal within 4 s refunds 3 MP. Splash still risks drawing another foe. |
| Dancer | **Slip Step** · 6 MP, 18 s | From a flank, shed a quarter of your recent damage score once if a companion is engaged. Alone, soften the next direct hit by 6 within 3 s. No extra haste, forced retarget or reset of pursuit. |
| Gleaner | **Graft** · 7 MP, 16 s | For 5 s, send up to 12 of the next drain’s healing to the most injured nearby companion. Alone, bank up to 8 unused drain as protection for one hit. The same health cannot be spent twice. |

### One unlock per level

Use small traits at 11 and 13, a field technique at 14 and an alternative to the level-ten action at 15. The two finishers share a recast. A player can keep the original on the bar. Trial values can change independently of level thresholds.

| Job | 11 · read danger | 13 · reward timing | 14 · field tool | 15 · alternative finisher |
| --- | --- | --- | --- | --- |
| Bulwark | Show remaining taunt time | Refund 2 MP on a completed intercept | Highlight companions about to leave guard range | **Last Gate** trades Citadel damage for a second, brief pull on an engaged guard |
| Cantor | Highlight the next poison tick | Refund 2 MP on a timely cleanse | Show who would receive Refrain | **Still Choir** trades the High Chorus hit for a group cleanse |
| Kestrel | Mark the next ordinary swing | Refund 1 MP when a delayed swing misses | Show the selected patrol's sense and facing to friends | **Quiet Flight** trades Gale Arrow’s root for 2 s of quiet footsteps within 5 m. The target still fights back |
| Cinder | Preview splash victims | Recover 2 MP when White Coal closes Resonance | Warn before a spread cast would hit an idle patrol | **Glass Furnace** trades Starfall splash for protection from the target’s next direct hit |
| Dancer | Mark the selected enemy’s flank | Refund 2 MP on a successful flank feint | Mark a safe side of a selected threat for friends | **Counterturn** trades Blade Reel haste for a short guard on nearby allies |
| Gleaner | Preview wasted drain | Refund 2 MP on a fully used drain | Show the next recipient of Graft | **Winter Seed** trades Deep Furrow’s root for a delayed heal from its drain budget |

Keep essential safety cues available to everyone. Cap trait refunds at one per 12 s. A refund never exceeds the original cost. Avoid stacking two refunds on one cast. The level-14 tools can share a single contextual shortcut. Do not make players fill more than the ten slots on the current bar to contribute.

### Beyond Ossa

- **16–25** · Offer a second weapon technique and equipment sidegrades. Test a fast, lightly armoured attacker, a slow heavy swing and a patrol pair using the same total rewards. Change one variable at a time. Keep an unassisted route through the story for every job.
- **26–35** · Give specialists a reason to swap tactics. Test short defences, cleansing, interruption and burst windows against different foes. Check repeated roots, taunt rotations and overlapping haste with four and eight couriers before adding another team buff.
- **36–40** · Spend the biggest rewards on coordinated options and distinctive gear. Keep mandatory travel possible. Reserve linked packs, reinforcement calls and severe failure penalties for clearly marked optional hunts.

At every cap use the [same tests](calibration.md#the-first-nest) with ordinary gear, crafted gear, no tonics and a finite travel supply. Record time, MP, healing spent, threats switched, time a foe could not move and casualties. Repeat all 15 mixed pairs in both starting orders, then same-job pairs. On early and middle roads, aim for at least four jobs able to beat each equal-level species solo. On late roads, give each job a favourable matchup and a safe route around poor ones. For an optional two-player boss, aim for most prepared pairs surviving correct play, a clear cost for ignoring the warning and a viable win without either a Bulwark or Cantor. Check the result with people who have never seen the mechanics.

## Starter repertoire

For the playable version see [24 job actions, two courier techniques and 24 passives](starter-guide.md#skills). The following table keeps the initial ideas for later expansion experiments. Only the opening column is in use. The current costs use [MP and cooldowns](battle.md#mp-and-elemental-damage). Resolve and high or low notes are [possible later experiments](battle.md#later-combat-layers-to-prototype-one-at-a-time).

| Job | Opening action | Possible passive | Possible technique | Mentor lesson beyond 5 |
| --- | --- | --- | --- | --- |
| Bulwark · sabre | Hold Fast draws the enemy and reduces incoming blows | Brace reduces the first blow after standing still | Low Bell interrupts a wind-up with the guard | Escort another courier through a narrow pass to learn a short ally intercept |
| Cantor · chime | Refrain heals nearby companions | A completed effective heal returns a little MP once per cycle | High Note extends the next ally opening instead of dealing extra damage | Sing with the lamp tenders to cleanse a slowing effect |
| Kestrel · bow | Pinion damages and roots one creature | Read the Wind shows an approaching creature's turning direction | Split Flight makes a high opening from a flank | Learn a warning whistle to mark a patrol for present friends |
| Cinder · wand | Flashfire scorches an area and can start unwanted fights | Banked Heat stores a little power if a cast is held | Kiln Spark answers an opening with a concentrated hit | Help Vey quench a warped bar for a single-target controlled burn |
| Dancer · dirk | Quickstep increases the rate of swings | A precise flank reduces the next recovery by one beat | Cross Step trades the next swing for a low interrupt | Dance at the dry dock to learn an attention-reducing feint |
| Gleaner · spear | Red Harvest drains health from the target | A recovered hit briefly resists poison | Reap and Sow offers a high opening or a small self-heal | Harvest without damaging the roots to improve out-of-battle recovery |

### How they should play

**Bulwark.** Read which ally the enemy faces. Plant before a heavy attack and turn it away from the casters. A guardian who is moving between threats should trade some mitigation for flexibility. A diagonal cut, a compact block and a shield-side step read at a distance.

**Cantor.** Stay between two pockets of friends. Decide whether to hold a group heal or extend an opening. Let the healing radius be visible on request. An incomplete group should never need a full-time healer for ordinary travel. The chime hand opens on a release and settles on the next downbeat.

**Kestrel.** Draw one watcher without alerting its neighbour, root the first to arrive and move before shooting again. Give the player an opportunity to read approach angles. An arrow should leave a real bow and travel toward the server-selected target. Do not require ammunition errands for basic attacks.

**Cinder.** Close a shared opening, judge splash range and avoid catching passive creatures. Distinguish a narrow aim and a broad release. A restrained spark at the point of contact keeps the second creature visible. The single-target option matters more than a larger explosion.

**Dancer.** Move between front and flank during automatic attacks. A companion holding attention makes positioning easier. For solo play, a feint can create a brief opportunity. The stride and slash must coexist without locking the player in place.

**Gleaner.** Fight just outside the reach of the shortest blows. Save a drain until enough HP is missing. Careless spending on a nearly defeated creature should have a smaller benefit. Use the length of the shaft and hand placement to make reach legible.

### Support lessons

Choose one while safe. Start with six small, inspectable effects. Bulwark grants one point off the first physical hit of an engagement. Cantor improves medicine on the recipient by 10%. Kestrel makes a selected patrol mark last longer. Cinder shows the edge of the next hostile area cast. Dancer shortens the delay before out-of-combat movement returns to full speed if exhaustion is introduced. Gleaner identifies a second local plant use. If an effect becomes mandatory or does nothing in the actual game, redesign or remove it.

## Advanced mentors

Introduce an advanced calling through a field problem the player has already encountered. Offer more than one way to demonstrate readiness. Every job gets a useful opening action immediately, a later party response and a use while travelling. Add one when its associated region and weapon are ready.

| Job and place | How to meet the mentor | Decision in battle | Field identity and equipment |
| --- | --- | --- | --- |
| Threadkeeper · Salt Stair | Secure a moving load while the lift settles | Join two allies to share a burst, then sever early to remove a hindrance | Knotted line and a weighted hook. Repairs rigging |
| Surveyor · Glassmere | Take bearings from the three shore cairns | Lay two marks and line up a piercing shot as a foe crosses them | Folding sight and longbow. Reveals a resource trail |
| Drover · Glassmere | Escort a frightened ox home without defeating the herd | Order a companion to guard or intercept once, then recall it | Crook and halter. Carries a camp bundle |
| Tidewright · Ossa | Bring a crew through a tide change | Store relief in a buoy, then choose a shield or a delayed heal | Short staff and sounding float. Reads local water windows |
| Lanternist · Rookfast | Relight a lamp in a sentry’s path | Spend personal light to project a brief decoy and choose when to extinguish it | Lamp and buckler. Shows hidden steps |
| Inkreader · Low Choir | Record a warden’s call in three dry niches | Learn one enemy pattern per expedition and spend it to interrupt a matching move | Writing knife and plates. Reads erased signs |
| Kilnhand · Nine Kilns | Restart a cold furnace without losing a casting | Build heat for a hammer blow or spend it to harden an ally’s equipment | Hammer and tongs. Tempers field repairs |
| Stormglass · Rime Library | Predict pressure changes across two shelters | Commit to a forecast before the next pulse and alter the outcome | Prism baton. Locates shelter in poor visibility |

Develop the eight later jobs one at a time. Each mentor requires a weapon pose, an action cue, an alternative route for a party without the job, a solo fight and at least one cooperation test.

## Example parties

- **Two cautious explorers.** A Kestrel pulls the closest watcher. A Bulwark takes focus before the root ends and turns the heavy return away from the archer. Finish with a timed answer or retreat while the second watcher faces away.
- **Three travellers without a dedicated healer.** A Gleaner holds the first exchange, a Dancer interrupts the alarm and a Cinder waits for separation. When the drain is unavailable, use a dressing or yield space. Compare cost and speed to the same encounter with a Cantor.
- **Eight friends in different places.** Three are repairing the causeway, two fishing in Glassmere, one training a second job and two travelling to meet the repair crew. Only the crew affects the current encounter. Joining the landing before the next kill is enough for the next shared reward.

## Validation for each job

Check new ownership, unsupported equipment, change and change back, cap display, defeat and reconnect, effects ending on a job change, simultaneous allies and ability spam. A failed change never deletes equipped gear. A loadout saved against an old catalog must fall back to a usable training weapon with a clear explanation. Confirm that a job change cannot refill combat resources during a fight.
