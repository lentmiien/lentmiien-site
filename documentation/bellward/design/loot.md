# Battle loot and the one-minute box

[Design book](README.md) · [Eligibility and EXP](battle.md#sharing-a-field) · [Equipment](craft.md) · [Online world](online.md)

**Decision for the demo and future fields.** One dropped item has one eventual owner at most. Fighting nearby earns a place in that decision. Friends can keep moving, help with the next fight or go home while the box runs. Every item has its own clock. No command on one item shortens, extends or rerolls another.

## At defeat

Freeze a fresh set of active company members in the same field **within 12 metres, inclusive, of the defeated creature**. Use the server positions at that instant. Include a nearby healer, gatherer or newly arrived friend. Ignore membership in the group that pulled the creature, personal damage dealt, camera position and the location of a previous kill.

Use **G** to see the item percentages, guaranteed personal evidence you still need and who is inside the circle right now. It uses the last confirmed positions in the current field. It cannot promise credit or reserve a place. The [field sheet](foundry-march.svg) draws two such circles around the southern hare nests so that a designer can compare distances without moving either animal.

Apply the [EXP rule](battle.md#sharing-a-field) and any eligible personal story credit immediately. Then process each actual dropped item separately.

| Nearby | Where does the item go? |
| --- | --- |
| None | No award. This is exceptional with the current ranges. |
| One | Deliver it to that character immediately. No allocation roll or timer. |
| Two to eight | Create one row for that item. The members recorded above can see it, roll or pass for 60 seconds. |

**Drop chance comes before allocation.** Each [catalog row](starter-guide.md#field-rewards) independently succeeds on a server draw from 1 to 100 at or below its percentage. A guaranteed row skips the draw. The group gets one set of results per kill. Repeated items still require distinct IDs and separate rows. A hare gives both items 7.6% of the time and neither 4.6%. The lowest current chance is 6%, for an extra Ether on a Hush moth. Its silk remains guaranteed for Pell. Eight nearby couriers still share that one silk. All items from a single kill can have the same deadline. A new kill one second later gets its own full minute.

## What the player sees

A compact **Loot** command appears above the field actions. It shows the number of open items the player is eligible for and the shortest remaining time. **B** or **Field kit → Loot** opens the list. The world keeps running. Each row has its own lot number, seconds remaining and a shrinking bar. Friends see the same number for the same drop, even for two hides from the same species. Each row also identifies the creature, item and the other eligible characters by party number. Only that group sees its choices and outcome. Read recent awards on the same page.

Opening the box finds the earliest unanswered item. Focus starts on the row so opening the menu cannot accidentally roll. Tab moves to Roll and then Pass. After a decision, Tab skips the disabled buttons. If the focused row closes, the next available row receives focus without selecting either action. Keep the close button within reach while the list scrolls. Check this with the [ten-item browser test](../../../tests/browser/bellward/loot-menu.cjs).

- **Roll** takes one uniform server roll from 1 through 100. The result is visible immediately. A second click or a retried command cannot change it.
- **Pass** withdraws from this item. The player can still act on every other eligible item.
- **Wait** by leaving both buttons alone. A waiting member is eligible for a fallback draw only if no one rolls.

The first roll or pass is final in this build. Clicking disables both controls on that row straight away. “Sending” means the choice is still pending. Only an acknowledged roll can show a number. A field change or hidden tab discards unsent movement and local actions but keeps explicit loot choices in the queue. A browser can suspend a background tab, so leave time for a reply. If a choice arrives too late the client records that the item has closed and reads the authoritative result. The row remains visible until the deadline even when everybody has decided. After a field change, defeat or brief absence the same choices remain. A friend arriving after the kill has no row for that drop. A new character using a vacant party slot cannot inherit an old claim.

## At the deadline

Only decisions received strictly before the server deadline count. Resolve the oldest expired rows before handling a new command. Stop accepting decisions, then apply the first matching rule.

1. There is at least one roll. Find the largest. If several players tied for first, draw uniformly among just those players. An undecided player can never beat even a roll of one.
2. Nobody rolled and at least one member did not pass. Draw uniformly among the non-passers, including an eligible character who has since disconnected.
3. Everybody passed. Discard the item. Announce that all passed.

Award a single copy, remove the row, and record one result for each original participant. Other members of the company learn nothing about that item through this interface. A roll does not reserve bag space, prevent travelling or require the player to stay online through settlement.

### A worked trip

| Clock | Event | Visible decisions |
| --- | --- | --- |
| 00:00 | A and B defeat a hare. C is 12.1 m away. | A and B see one hide until 01:00. Both receive EXP now. |
| 00:11 | B goes south. C joins A at a copperback. | B retains the hide row. C cannot see it. |
| 00:18 | The copperback falls. A and C are within 12 m. | A sees hide and ore. B sees hide. C sees ore. The ore closes at 01:18. |
| 00:25 | A and B each roll 82 on the hide. A passes on the ore. | The hide has two highest rolls. C has made no choice. |
| 01:00 | The server chooses one of A and B for the hide. | The ore still has 18 seconds left. B has no open entries. |
| 01:18 | C never rolled. | A passed, so only C can receive the ore. |

## When both inventories are full

[Delivery](../../../services/bellward/inventory.js) tries the pack first, then personal storage. If both are full, every item gets its own **24 hours** in [room extra space](../../../services/bellward/overflow.js). The actual award time is the start. For a solo drop this is the kill time. For a shared drop this is the end of its minute, even if the winner is offline. If the ore above goes to extra space, it expires at 01:18 on the following day on the same clock. Sorting inventory, refreshing, later arrivals and the next server update cannot extend it.

The warning is visible to the owner in the field. In the room, show each item type, quantity and time left on its oldest unit. Remove the oldest first on recovery. Space must be available for the requested quantity. At or past a deadline purge that unit before recovery, show a count of permanently discarded units and preserve every younger deadline. A player may discard a carried material, tonic or Ether with a confirmation to make space. Equipment cannot be discarded.

An inventory transfer has a different contract from an award. If there is no room, reject it and leave the source untouched. A transfer can never reset a timer or push something into extra space.

## Implementation and release tests

[World](../../../services/bellward/world.js) records the group separately for each death, including each victim of an area attack. The [loot box](../../../services/bellward/loot.js) holds a map of server-owned character references per drop, an opaque item ID and an absolute deadline. The running lot number is for display and conversation. The server requires the opaque ID and the original membership for each choice. Its capacity follows the authored population and respawn rates. Only a confirmed kill can add an item. Each of the 86 lives has a respawn time of at least one minute. Each can yield two items, with one additional possibility on each of the two rare slots, Old Bellwether and the White Bough. The theoretical bound is **176** simultaneous lots. Oil for Una, the float for Jori and evidence for Hal and Marshal Io are personal evidence. They add no lots. Hal gives one fleece directly on hand-in, even when someone else won the boss’s fleece. The [client](../../../multiplayer/bellward/js/loot.js) never supplies candidates, dice, an item name, time or an owner. The server filters pending rows and keeps the last eight receipts for each character.

The signed-in test runs in one process. If nobody is connected the deadline still passes. Settlement runs on the next accepted world update before any new roll, craft or bag read. The [company save](online.md#persistence-design) binds the eligibility set to immutable account IDs, keeps choices and deadlines through restarts, and commits each settlement receipt with its award. Restarting one courier at the desk removes just that claimant and vote. Everyone else keeps their choice and the original deadline. Keep a lost connection distinct from a revoked grant. A revoked user cannot connect or vote.

Run [the deterministic tests](../../../tests/unit/bellward/loot.test.js) and [the two-browser trip](../../../tests/browser/bellward/cooperation.cjs) with `--settle`. The [full company check](../../../tests/browser/bellward/expedition.cjs) covers a friend moving from one group to another between kills and an independent solo hunter. Also test the case where friends each need one strand of silk. One moth can supply one player. Compare the [three routes for equipping eight](calibration.md#materials-change-the-result). If materials become a bottleneck, tune field supply and recipes while preserving one-winner rolls and immediate story credit.
