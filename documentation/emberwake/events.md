# Seasonal events

## Starfall Christmas · 2026–27

The whole crew sees the same hosts and decorations. Every sailor gets a separate set of six finds, three quest turn-ins and one Christmas present. Friends can help you locate a coffer. You have to visit it yourself.

| Japan Standard Time (UTC+9) | What happens on Starfall Shoal |
| --- | --- |
| December 18 through January 2 | The three hosts arrive and the Festival tab appears. Talk to them in any order. |
| December 25 only | Face the red and gold present between the pad and tree and press **E** for a Starfall snow globe. No quest required. |
| December 31 and January 1 | Every in-game night brings fireworks over the shoal. The sky cycles every 20 minutes of active play. |
| January 3 at 00:00 | Quests close and temporary inventory disappears. The pad still works. |

Sail north between Mossbell Reach and Saffron Atoll toward Sundial Mesa. Check **M** for the shoal’s exact location. If your crew has placed a Tideglass pad anywhere on the home chart, you can use it to go straight there.

### Treasure guide · spoilers

Stand on the sand, aim at a host and press **E**. Open **J → Festival** to check the clues. Use **E** on each coffer, even if you have already collected the ordinary treasure. An unopened coffer gives the festival find first. Use it again for the usual treasure. New routes still require the usual expedition progress. Return to the host and press **E** to exchange all the finds together. A full pack leaves the claim open for another attempt.

| Host | Chart | Coffer and find |
| --- | --- | --- |
| Pip the baker | Emberwake Isles | The Stargazer’s Watch · Sugar star |
| Juniper the wreath maker | Emberwake Isles | The Drifting Orchard · Holly sprig |
| Juniper | Wayfarer’s Reach | The Weaver’s Lunch · Silver ribbon |
| Noelle the bell keeper | Apricot Caldera | Fire in the Belly · Sun chime |
| Noelle | Winter Archive | The Undertitle · Ice chime |
| Noelle | Pulse Reef | The Little Bell · Midnight bell |

### What you keep

- **Five Winter starcakes** from Pip. Each restores up to 60 health and 85 food and grants five minutes of warmth. Assign a cake to your hotbar and press **F** to eat it.
- **Four Holly lanterns** from Juniper. Place these warm lights at home. The first contributes 20 furnishing points to camp Comfort.
- **One Wintertide charm** from Noelle. Equip it in **Pack → Accessories** for 25% faster swimming and half the usual food drain.
- **One Starfall snow globe** from the Christmas present. The first placed in camp contributes 26 furnishing points.

You can’t store, place or equip temporary finds. Turn them in before the deadline. Earned rewards have permanent IDs and follow the normal rules for food, furnishings and accessories. If the harbor is empty at the deadline, the server clears stale progress and finds on the next load, before players can use them.

[Developer guide](expansion-development.md#run-the-next-festival) · [Deployment and rollback](README.md#checkpoints-and-maintenance)

## Browser checks

The renderer survey stages the player’s position, festival dates and time of day. Compare [Christmas](validation/starfall-christmas.png), [New Year’s night](validation/starfall-fireworks.png) and [the same view between events](validation/starfall-off-season.png). The [Festival journal](validation/starfall-journal.jpg) shows a simulated Christmas Day with an actual gift receipt and accepted quest from the multiplayer browser harness.

## Security contract

Together events are logged in. Admin, family and user bundles retain the existing
`emberwake.world.play` capability. No admin override or machine principal.
Shared scenery belongs to the room. Private progress, gifts and inventory
belong to the validated session's sailor. Use the existing rate-limited,
origin-, session-, CSRF- and capability-checked voyage socket and its bounded
Use command. No uploaded data, public routes, external calls or new credentials.
The server resolves time, realm, reach, visibility, eligibility, capacity and
rewards. Only the owner receives progress. Render catalog strings with text
nodes and local WebGL assets under the existing private/no-store policy.
Checkpoint and admission failures retain the existing operational logging
without payloads. Expire temporary stock and progress on rollover or next
world load. Retain permanent prizes. Migrate existing checkpoints in memory,
preserving builds and claims. Test forged and repeated interactions, wrong
time, protected ground, transfer, full packs and invalid saves alongside
the existing socket authorization suite.
