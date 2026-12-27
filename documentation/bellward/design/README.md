# Bellward design book

**Working direction, December 2026.** Build a third-person, real-time adventure RPG about travelling together in a world too large and dangerous to master in one trip. One persistent company of up to eight friends shares the country. Their characters keep their own jobs, discoveries and stories. A friend joining after dinner can find the others at a landmark, take a different road or turn a losing fight around.

These are development decisions and testable proposals. The [player guide](../README.md) describes the signed-in test build. A feature belongs in that guide only after it can be played. The [release sequence](roadmap.md) separates the direction demo, first private release and later frontiers. The [implementation guide](../expansion-development.md) identifies files and current limits.

The [north road](fields.md#oakfold-rise) now spends a second pasture moving from the open Downs into the pines. Use it as a reference for gradual changes across a region. The [current battle rules](battle.md) and [starter tables](starter-guide.md) cover MP, elemental matchups, job levels and nearby credit. Start work through residents and keep the Journal for the next steps the courier actually owes.

[![World survey with the amber route to the south gate](../../../multiplayer/bellward/assets/sea-of-hours.svg)](atlas.md)

The [playable north road](rookfast.md) now passes through the south gate to [Rookfast’s audience chamber](swift-court.md). Use the [March survey](sea-of-hours.svg) to place the keep and the [north road field sheet](south-gate.svg) to inspect the encounters.

## The test for the game

In a future chapter you emerge from Stillwood onto Glassmere’s lamp shore. A silver road crosses the water beside the keep. A local says you could get there in an afternoon if the birds weren't nesting. You try anyway. While gathering reeds, you see two birds change direction together. You back down a bank, wait for them to pass, and get a little farther. Looking south you see Una’s lamps framed by the same trees you walked between. You mark the landing, survive the walk back and ask two friends to come next time.

Later the three of you reach that same landing. One of you knows when the birds leave, one has learned to interrupt their call and one brought climbing line. You cross. When you look back, the old route home has become a shortcut.

This is the experience to defend when making trade-offs. Seeing something, getting curious, judging danger and returning better prepared form the central loop. The city and hall are open. A separate west branch from Stillwood leads to the first [monster nest](swift-court.md#thornhush). The eastern landing, nesting birds and climbing line remain future content.

## Read by decision

| If deciding… | Use |
| --- | --- |
| Which qualities of the reference game to carry forward | [Research and adaptations](references.md) |
| What country exists beyond the player and how one route changes another | [Atlas and expansion graph](atlas.md) |
| How to build a field with safe ground, patrols, detours and exits | [Field design and starter layouts](fields.md) · [March to scale](foundry-march.svg) · [Salt Stair and Glassmere field briefs](frontier.md) · [North road](rookfast.md) · [City, hall and first nest](swift-court.md) |
| When to load and release maps, prepare a ferry arrival or grow a menu | [Field loading and future streaming](streaming.md) |
| Why people live there, what they ask and how stories survive a split party | [Story, residents and quest scripts](story.md) |
| Which creatures attack first, how to lose a pursuer and where rare lives appear | [Wildlife and danger](wildlife.md) · [Rare sightings](../README.md#rare-sightings) |
| How to choose a target, fight, resist ailments and share rewards | [Battle and balance](battle.md) · [Timed effects](battle.md#timed-effects) |
| What happens when one, two or eight friends face the same defender | [Starter measurements](calibration.md) |
| Which items drop and how the company shares them | [Field rewards](starter-guide.md#field-rewards) · [One-minute loot box](loot.md) |
| Which jobs, passives, support choices and techniques exist | [Current starter tables](starter-guide.md) · [Callings and progression](callings.md) |
| Where gear comes from and why gathering matters | [Equipment, trades and supplies](craft.md) |
| How to frame the vista, build characters, animate and budget a scene | [Art and motion](art.md) |
| What belongs on screen, how to steer and what the player should hear | [Controls, interface and sound](interface.md) |
| How to run a single world through joins, restarts and content changes | [Online world and saves](online.md) |
| What to build next and how to know it works | [Milestones and playtests](roadmap.md) |

## Decisions to hold constant

1. **The world has its own difficulty.** A band of hunters will still patrol the high road when a novice stumbles onto it. Level, equipment, timing, route knowledge and allies all change what the player can safely attempt. Ordinary fields never scale to the visitor.
2. **Danger can be read.** Observe a patrol before crossing its path. Inspect a target without engaging. Hear a warning and run. Death should teach something precise. A new player must be able to return to safe ground and prepare.
3. **Journey once, earn convenience.** Travel out on foot first. Repair a lift, chart a boat stop or open the far side of a weir. Make familiar routes shorter without erasing the country between them.
4. **One character can change vocation.** Jobs develop independently. Investments in friendships, maps and crafts stay with the person. Settlements are where a party re-equips and changes plans.
5. **Time with friends is scarce.** A healer in reach receives credit. An absent friend keeps their own quest. Two groups in different regions never change each other's encounter size or rewards. The first chapter and necessary equipment are attainable solo. Later optional hunts can genuinely require help.
6. **A restrained picture carries information.** Let a human figure, weapon, motion, light, path and skyline do most of the explaining. Reserve large effects for consequential moments. Keep a clear view of where a creature is looking.

Do not build competitive PvP, compulsory daily attendance, a global player market, a queue for strangers, open-ended world destruction or a raid that requires more than eight. Preserve the fixed geography, the limited company and the reason to read a place.

## Intended rhythms

| Time available | A satisfying stop | What carries into the next visit |
| --- | --- | --- |
| Five minutes | Talk to a mentor, change job and prepare a loadout | Recipe, next destination and one concrete clue |
| Fifteen minutes | Walk a loop for a component, observe a patrol and get back | A material, route knowledge and a useful upgrade |
| Half an hour | Pair up for a regional request or unlock a transit route | Permanent passage and a new relationship |
| An evening | Reach an outpost, explore a dangerous branch and attempt a named hunt | A settled camp, encounter knowledge and a distinctive reward |

These are planning targets. Record the time spent finding other players, repeating solved walks and waiting for spawns separately from time spent exploring. Shorten the first three before shrinking the landscape.

## Review practice

For each expansion write a one-page field brief, a level and reward table, the local story, an escape route and an asset budget. Every level cap increase must include one new skill for each new level of every job. Follow [the cap checklist](../expansion-development.md#raise-the-level-cap). Start from the [field template](fields.md#field-brief-template). Test with fresh characters and returning friends. Record the decision when production observations contradict a number in this book. Keep one owner for each rule, such as the battle guide for reward radius, the atlas for place names and the release sequence for scope.
