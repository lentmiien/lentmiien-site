# Equipment, trades and supplies

[Design book](README.md) · [Jobs](callings.md) · [Fields](fields.md)

## Why leave town for an item?

At the forge a courier learns that the new sabre needs ore and a grip. A clear route leads to the first ore, a shorter one passes a watching animal and a third follows a fold to an outcrop marked by birds. A player who finds the outcrop can take a friend there. The subsequent weapon should visibly change the next outing. Prefer this over a long list of ingredients that all come from identical encounters.

## First workshop

See the [current recipes and categories](starter-guide.md#gear-and-crafting). Both Vey and Senn make tonics, Ether, Bitterleaf and 21 pieces of gear. [Senn’s forge](swift-court.md#west-arcade-and-forge) in Rookfast also offers six rooksteel weapons, two body pieces and the Ivory diadem. Two reeds brew a tonic. One reed and one ore brew an Ether, which restores 24 MP. Two reeds and one ore brew Bitterleaf for [status resistance](battle.md#timed-effects). One hide coat plus a tempered weapon costs three hides, two ore and a reed. Cantor and Cinder can instead pair the weapon with a silk robe. For the third hide, try [Toll’s survey](story.md#a-beat-ahead--optional-opening). One shared hide or silk goes to one eligible player. Each courier earns their own quest rewards.

**Two field recipes.** Two Salt hen down and one hide give Felt gaiters (+1 defence, +1 field recovery and 15% status resistance). Marsh sandals offer the same recovery with readily gathered reeds. Fell boots add eight HP. The Riverlight charm (+3 potency and +3 healing) takes one Mill kite quill, one Wax eel wax and one moth silk. It trades the safety of Sela’s pin for stronger actions. Both recipes use the ordinary forge and need no quest flag. A friend seeking the charm can take the only wax without holding up anyone’s lamp request.

## First-release inventory design

The five slots already work. Equipment is chosen manually out of combat. Every item has a slot, a category and a set of numeric modifiers. A job accepts only the categories it lists. An optional job restriction narrows this further. A song pick, for example, belongs to Focuses, but only a Cantor can use it. A quiver also requires a bow. Switching weapons drops an incompatible off-hand piece back into the carried pack.

| Slot | Playable choice | Later possibility |
| --- | --- | --- |
| Weapon | Training weapon, wayfarer knife, matching tempered weapons | Earlier recovery at a cost in power |
| Off hand | Guide, shield, focus, grip or quiver | Spell efficiency and situational utility |
| Body | Linen wrap, hide coat, silk robe | Resistance to wet terrain |
| Feet | Fell boots, marsh sandals or felt gaiters | Noise radius or stability on ice |
| Charm | Sela’s pin, carved antler or Riverlight charm | Improved medicine |

Each job remembers its own outfit. The same object may appear in several outfits, but always counts once. Gear previews show the net change, including loss of an incompatible item. A crafted item takes one pack space even while equipped. Issued gear and keepsakes are permanent choices. Each smith refuses duplicate unique equipment even if it is in storage.

### Storage and travel

Each carried unit costs one of 20 spaces. Pell and Toll each grant four extra spaces once, independent of job. Both rewards increase capacity before delivery. The inn behind Sela leads to a personal room with 240 storage spaces. Use the chest there to transfer items. Storing gear clears every remembered outfit that would rely on it. A weapon reverts to the corresponding training weapon.

New drops and gathered materials try the pack, then room storage, then [24-hour room extra space](loot.md#when-both-inventories-are-full). No remote withdrawal. The field kit shows a return route and the nearest deadline. The room menu can recover the oldest units into either destination. Future cities should open the same personal store and remember which door the courier entered.

## Equipment growth

Avoid a ladder where a mailed boot simply becomes a better silk boot. Keep one visible improvement in each region and one useful reason to carry an older item.

| Band | Material and source | Upgrade | Why keep older gear |
| --- | --- | --- | --- |
| Foundry March | Hide, reed, soft ore, moth silk | Tempered edge, functional coat | Simple gear is cheap and can be shared with a new calling |
| Salt Stair | Brine, felt, wind-cured cord | Quiet soles and line tools | Hide still absorbs harder direct blows |
| Lake and port | Driftwood, lamp oil, wax, shell | Water-resistant wraps, prism sights | Quiet soles matter on the dry approach |
| High works | Feather, rivet, ash glass, seal | Interrupt tool or reinforced grip | A balanced weapon may still finish a chain faster |
| Glacier | Fine down, warmstone, clear ice | Insulated lining and pressure lens | A doubled lining carries a cost in heavy rain |
| Hinge | Set-specific castings, earned signatures | A choice of role properties | A different technique may favour the earlier specialty |

## Four trades to prototype

**Founding.** Vey teaches sorting, heating and tempering. Start with the weapon recipes, add a shield and a counterweight repair. Let the smith choose where to apply the final temper. A correctly completed temper always succeeds.

**Binding.** The rope crew teaches tanning, twisting and sewing. Start with a coat. Later make a dry binding for the lift, a quiet boot lining and a spare strap. A well-made fastening is a visible seam or buckle on the character.

**Provisions.** Start with a reed tonic and Ether. Later combine a shore herb and a dried leaf into a dressing. Add one meal effect at a time. Supply explicitly named benefits lasting a complete outing, with no hunger damage or clock that punishes someone for signing out.

**Lenswork.** Learn in Glassmere. Use shell, glass and measured oil for a simple sight. In Rookfast turn a lens into a lamp that disrupts a watcher. A courier without this profession can borrow one from a named keeper or take a longer route.

Teach trades through doing. A vendor can quote a recipe the player lacks, point to the mentor and name a source for the first uncommon part. Unlock improvements by completing small commissions, using a method in more than one place and doing a mentor trial. Let one player learn all trades over time. Do not hard-lock a company behind the availability of its one specialist.

## Supply rules

1. **Personal nodes first.** A friend picking a reed leaves another player's opportunity intact. Cooldowns are keyed by field and permanent node ID. A rare community construction can have a shared work meter with personal contribution receipts.
2. **Bound the bag.** Prototype a 99-unit stack limit and a generous home locker. Quote required space before a transaction. For a full bag, issue a receipt the owner can redeem for the part later. Quest evidence advances once.
3. **Compute the whole change.** Validate permission, proximity, recipe, trade level, quantities, equipment restrictions, ownership and space against server data. Apply inputs, outputs, skill gain and completion ID once or apply none. Send the result to the owner.
4. **Avoid random destruction of rare work.** A common practice batch may yield a bonus. An expensive expedition item has a known result. Give a choice of finishing method for mastery instead of repeating the same recipe looking for a lucky roll.
5. **Player-to-player trade comes after persistence.** Begin with a repair supply chest containing ordinary materials only. Later allow direct two-party exchange with separate confirmations, revision checks, cancellation on disconnect and a transaction record for recovery. Never trade a bell pin or story discovery.

## A small-company economy

Eight friends cannot support a liquid auction market. Travelling buyers, local requests and a company order board provide demand. Use one currency for services and ordinary goods. Earn it from courier work, selling surplus to workshops and meeting the needs of a settlement. Selling and immediately buying an item back must never mint value. Avoid a fee for recovering from defeat.

### Playtest prices in marks

| Source | Payment or price |
| --- | --- |
| Sela | 12 on accepting, 24 on reporting the two hares, 60 when returning the note |
| Pell and Toll | 24 for repairing the kite, 32 for the survey |
| Iven and Una | 40 for restoring the cradle, 56 for reporting both lights |
| Jori, Guard Aven and Hal | 42 and Ether for raising the net, 36 for the signal, 72 and fleece for the flock |
| Regent Elin and Archivist Vale | 36 for the orchard report and 38 for the first bell |
| Marshal Io | 80 for the west watch and 180 for the White Bough |
| Miri and Anet | 4 for two newly gathered Downs reeds, 3 for helping defeat a Stillwood moth. Repeat after speaking again. |
| Lio, west arcade | Tonic 6, Ether 8, Bitterleaf 10, wax 38 |
| Fara, west arcade | Fleece 25, silk 18, hide 7 |
| Meret, forge lane | Ore 10, buckler 44, fell boots 48 |
| Nim, west stall | Tonic 6, Ether 8, Bitterleaf 10, reed 3 |
| Daro, east stall | Hide 7, ore 10 |
| Kes, south of the trainer | Marsh sandals 32, fell boots 48, hide coat 60 |

Each milestone pays its owner once. The company never splits a purse. No current species carries currency. A future coin-bearing opponent would need a specific design for ownership, sharing and settlement. In normal play only quest hand-ins, the first advance and selling goods increase a balance. Exclude [desk grants](../README.md#playtest-admin) from economy measurements.

All stalls buy back reeds for 1, hides for 2, ore for 4, silk for 7, antlers for 18, tonics for 3, Ether for 6 and Bitterleaf for 8. They pay 6 for down, 12 for a quill, 15 for wax, 22 for Felt gaiters and 39 for a Riverlight charm. The [north road](rookfast.md#return-trade) adds shell (13), fleece (10), plume (8), curl (29), Plume brogues (24), Shell clasp (32) and Shepherd’s whorl (51). The city adds ivory (60), rooksteel weapons (57), Watch brigandine (58), Swift surcoat (52) and Ivory diadem (94). Check [the catalog](../../../services/bellward/catalog.js) for every price. Vey’s outputs sell for more than the materials would fetch separately. Buying the ingredients and immediately selling the result loses money. Rare materials remain field rewards. The coat costs more than the first advance and hare report combined, so learning to craft still helps.

The current shops have unlimited stock and fixed prices. They trade only with a nearby courier. Pay for the full order at once, never spill purchases into storage and reject duplicate unique gear in the pack or room. A courier must remove gear from every saved outfit before selling it. Issued gear and keepsakes have no price. See [the transaction code](../../../services/bellward/market.js) and [economy tests](../../../tests/unit/bellward/market.test.js).

Measure a half-hour gathering loop against an outing’s consumables and a small improvement. Check whether eight friends prefer selling all their drops or saving for a shared crafting trip. Keep a route out of town available to a courier with an empty purse.

## Content tests

For every recipe enumerate renewable sources accessible before the output is needed. Build a dependency graph from training state. Reject a cycle such as a rope required to reach the only fibre. Reopen the graph from a character with an empty purse, a new job and no stored materials. Test a duo collecting the same node, spending the same ingredient twice, crafting during an area change, equipping in an unsupported slot and claiming after a network retry.
