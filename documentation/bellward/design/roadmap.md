# Release sequence and playtest protocol

[Design book](README.md) · [Starter measurements](calibration.md) · [Maintenance contract](../security.md) · [Developer guide](../expansion-development.md)

## Order of work

**Current milestone · saved signed-in playtest.** One company can explore Larkspire, Rookfast, eight outdoor fields and [a monster nest](swift-court.md), complete twelve one-time requests and two repeatable errands and reach level ten in each job. The [two frontier routes](frontier.md) and [north road](rookfast.md) bring forward parts of milestones 5 and 6. The [first save format](online.md#persistence-design) preserves characters and shared deadlines between deployments. The desk supports individual restarts, levels and gifts while friends play, plus a saved maintenance pause and [ZIP backup and restore](../README.md#back-up-or-restore-a-company). [Run the checks](../verification.md) on synthetic accounts. Explicit membership, migration from an earlier durable schema and a production recovery rehearsal remain ahead.

**Level cap release check.** Every increase must ship one new skill per added level for every job. Check both training orders against [the skill tables](starter-guide.md#skills), including a returning character who already qualifies for an unlock.

For a fresh playtest follow one new courier from an empty Journal through acceptance, return and closure. Ask the other to change their name at the inn and try a support job. Use the [playtest desk](../README.md#playtest-admin) to raise that job while observing the ordinary player view. Watch whether both can read a friend’s MP, predict a kill share and explain why a much weaker creature let the veteran through. Resume balance testing from an unraised job or restart only the intended test courier.

| Milestone | Deliverable | Evidence to keep |
| --- | --- | --- |
| 0. Direction demo | A human-scale courier, rotating camera, three distinct starter places, an uninterrupted road through each boundary, moving residents and a readable passive and aggressive encounter | Browser captures, controls, test of a deliberate pull and a retreat, motion checklist, asset credits and current limitations |
| 1. Feel and network | Resolve clipping, pathfinding, target choice and animation timing. Measure polling with eight simultaneous users. Choose a transport based on measured corrections and delay. | Camera tour, device profiles, network trace without private data and a passing two-browser combat recording |
| 2. Safe persistence | Roster membership, permanent keys, versioned saves, atomic receipts, load validation, backup and recovery drill. Keep recovery separate from the temporary world. | Fresh and migrated saves, restart and power-loss tests, revoked membership tests and an actual restore |
| 3. Complete the March | Foundry neighbourhoods and inn, shore path, second forest loop, useful map, expanded residents, a complete investigation and optional requests. Revisit the starter skill paths after the first group tests. | Blind first outing, solo clears for six jobs, paired and eight-person surveys and a route map with return times |
| 4. Durable friends’ release | Hold a staged play evening. Review safety, balance, frame pacing, accessibility, reconnects and support procedure. Enable only the reviewed cohort. | Signed-off checklist below, documented rollback and explicit opening decision |
| 5. First frontier | The lower Salt Stair and earned return lift are playable. Extend the upper terraces and verify the shortcut across a save and restore. | One new field brief with all budgets, proof of a shortcut and a reason to come back to the March |
| 6. Branching travel | Rookfast, regional forging, the audience chamber and the first west hunt are playable. Extend travel to Ossa and the eastern landing. Introduce the support lesson system. | Two different ways to reach the same place. A late player can still see the causeway story. |
| 7. Deep country | Low Choir, Nine Kilns and the Rime Library. Add specialized jobs in response to real encounter needs. | Evidence of learned avoidance, meaningful equipment choices and mixed groups solving the same route differently |
| 8. Company trials | Hinge of Noon, optional challenging hunts and closure of the bell story | Sequential story completion, four-person and eight-person trials, an explicit recovery path and durable access to all previous places |

A later row never justifies opening an unfinished crossing today. Schedule extra terrain and art only when there is a playable route brief, a safe return, an encounter, a reward source and a person with a stake in the place.

**World scale.** Keep 500 [outdoor sites](atlas.md#reading-and-growing-the-survey) across the atlas, with cities and villages counted separately. [Thornhush](swift-court.md#thornhush) is the first shared nest. Use its approach to plan [later nests and dungeons](rookfast.md#later-dungeons-and-enemy-nests). Put harder sentries on the approach and another step up inside. Leave the through road legible, especially near a settlement.

## Blind playtest cards

Do not narrate the solution. Give a plain task, ask the player to think aloud if comfortable and record the first misunderstanding. Use synthetic accounts and a clean browser profile. Never record actual private chat or account details.

### A. The first walk

**Prompt.** Find out why the bell did not ring. Bring something useful home.

Observe the time to identify Sela, recognize the exit, choose the first animal, understand attack and collect one ingredient. Check whether the player later recognizes the tower from the field. At least four of five new players should get to a hare without an external guide. If everyone opens the map before moving, check the first framing and route cue before adding more text.

### B. Something is watching

**Prompt.** Get close enough to describe one creature that could hurt you. Get the ore and get home without fighting it.

Observe whether the player can name its likely sense, the moment attention changes and the route out. Repeat while muted. The player should have a plausible explanation of what happened even on a failed attempt. If the only effective strategy is sprinting through combat while healing, the patrol or warning needs work.

### C. The invitation

**Prompt.** One person stays to train, two go hunting and one joins them after the first fight. Arrange the next outing together.

Ensure the member in town gets no remote EXP. Have a healer stand at the edge of the fight and check personal credit. Change jobs, approach from another side, reconnect during recovery and repeat. Verify no forced regrouping or duplicate drops. Test [two consecutive kills](loot.md#a-worked-trip) with changing membership. Have one friend roll, one pass, and one decline to act. Observe settlement after the original participants split up.

### D. The place we came back for

**Prompt.** Find a sight you want to reach. Try the shortest way. Remember what stopped you. Try again with preparation or help.

Run this on the first frontier. Record the difference between an unreleased route, a route that needs a tool and a genuinely dangerous route. The player should be able to explain which one they encountered. A sign saying “level too low” fails this test on an open road. A clear development notice is correct for a field that does not exist yet.

### E. One ordinary evening

**Prompt.** Make a useful plan and play for half an hour. Stop when you want to.

Time finding friends, waiting, repeating a known route, learning a new one, choosing equipment and recovering after defeat separately. Ask which action they want to do next. Protect quiet exploration time. If a substantial part of the session is compulsory waiting or inventory sorting, remove the friction that caused it.

### F. The courier’s errand

**Prompt.** The tower keeper has heard a strange report. Investigate it and bring him an answer. See how much you can find without drawing your weapon.

Begin at level one with no previous story progress. Have the second player start late. See whether they discover Toll before or after seeing a vane, find the Journal and understand why one person's reading does not complete the other’s page. Check whether a player can recognize the mill terrace and the northern causeway from the map. After the return, ask which place they most want to visit next.

### G. Two hides

**Prompt.** Two of you are hunting together. Try to take home one hide each. A third person will come out of town to meet you halfway through.

Let two hares fall before the first result. Ask the third person which item they expect to see. Have one hunter return to the forge during the minute. Check which result they act on first and whether they know what happens when nobody rolls. Repeat with a clearly unwanted item. Compare the action history and recorded bags with [the example](loot.md#a-worked-trip) after the players explain their choices.

### H. One eel, two lights

**Prompt.** Find out what happened to the river. One courier needs wax for the forge. Help them get it and bring the news home.

Let one friend talk to Una after the first hunt. Check whether the others understand that they have oil even with the wax still in the box. Observe how they pass a second eel, explain the lamps to the newcomer and choose a way back. Repeat at the mills with one courier who has already repaired the lift.

### I. Paper windows

**Prompt.** Help someone send a letter. Finish one other piece of work along the way. Find out which neighbour still needs help.

Watch the first visit to the Journal. Do players know how to find work when the page is blank? After a delivery, ask which task is still active. Check whether the player can start a second letter, distinguish gathering from shopping and explain what happened to the two reeds. Time the extra walk and ask if four marks feel worthwhile on a first trip.

### J. The last pasture

**Prompt.** Lead a friend to the forest without a map. Choose a meeting place you could describe on the way back.

Ask where the forest begins. Record which trees, sounds or buildings gave it away, and any abrupt change at a field line. Repeat the walk with one job at level seven using the [playtest panel](../README.md#playtest-admin). Take the same route past the same copperback and moth. Ask both friends who they think is in danger before they try running.

### K. A reserve for the way home

**Prompt.** Take two friends to the lamp shore. Agree on a way to tell when to stop hunting. Bring everyone home together.

Have everyone choose a name in their room. Bring at least two different jobs. Watch whether a friend spots a low gauge, changes position or saves MP for a heal. Can the group tell which move works well against an eel and which one it resists? Check how long they wait between fights and when they use Ether. Compare the expected EXP split with the result of a fight as one friend crosses the edge of sharing range.

### L. The city ahead

**Prompt.** Walk out of the foundry court and take a friend as far north as you can go. Tell them when you first see the city. Draw the direction of the arches and try to reach the gate. Find your position on the atlas, then walk back together without its help.

Look for the first recognition at Glassmere. Count how often someone thinks they have passed the keep. Check for a sightline jump at each field line and look back after crossing. Can the group identify the safe market, the optional ram and the entrance to the keep? Let one courier skip Jori and roll for the shell. Ask who can still raise the net.

### M. The first company hunt

**Prompt.** Find out what happened to the birds in Rookfast. Bring a partner, pick up the watch’s work and report back after exploring the western woods.

Give one friend a level-seven job and another a level-eight job. Ask who could start the watch and whether changing jobs lost anything. For the deeper hunt, try two level-ten couriers. Observe how they find the room, change smiths, choose a route past the patrols, react to the first returning enemy and deal with each ring. Can one fall, find their way back and explain the other’s continued fight? Record clear time, use of supplies, defeated lives and which players earned credit.

## Measurement sheet

| Run detail | Record |
| --- | --- |
| Build | Content revision, graphics setting, device, renderer, viewport, controller and network conditions |
| Character | Job, level, natural or raised for this run, weapon, protection, food, experience with route. No account or character names. |
| Company | Present, within range, local roles and voluntary trial size |
| Journey | Seconds to first interaction, first useful upgrade, first danger, first retreat and safe return |
| Battle | Cause of engagement, warning seen, time to contact, damage taken, skill timing, element, MP spent, effective heal, kill time, personal EXP and outcome |
| Frame | Median and p95 frame time, draw calls, rendered triangles, cold asset transfer, first playable frame and crossing stall |
| Perception | What the player thought would happen, what actually happened and the first thing they would change |
| Decision | Keep, adjust or remove one variable. Repeat the same route and record the effect. |

## Opening checklist

- [ ] Service gate closed by default. Production cohort, authentication, capabilities, membership, cache, CSRF and revocation reviewed.
- [ ] An isolated test cannot start a public playable route. No query parameter, asset URL or role bypass. No external asset loads in a logged-in game.
- [ ] Saves, retry receipts, owner isolation, offline progress limits, restart, backup, restoration, catalog change, degraded storage and rollback rehearsed.
- [ ] Both sides of every open crossing reachable, safe and reversible. Every future route clearly unavailable. No reached perimeter looks like the end of the world.
- [ ] Full opening can be completed alone. All jobs have a useful action. An unprepared character can fail safely. A prepared group still has something to coordinate.
- [ ] Real simultaneous eight-person play, split areas, ninth admission, late join, connection loss, slow client and sleeping tabs tested.
- [ ] Chosen GPU and low setting meet agreed frame, loading and memory goals. All camera angles, reduced motion, mouse-free input and high-contrast daylight checked.
- [ ] Review rights for all imported media and licenses for redistributed code. Verify original names, world, maps, models or permitted placeholders and music.
- [ ] Focused suites, complete Jest run and separate browser tests attached to the release report. Explain skipped checks and resolve any that matter for release.
- [ ] Refresh the player guide, maintenance page, known issues and release notes. Keep an explicit rollback path for the last good content version.

## End of a milestone

Write a short status entry with the build, test population, new capabilities, known counterexamples, fixes tried and a recommendation for the next milestone. Do not mark a planned feature complete just because its design or a screenshot exists.
