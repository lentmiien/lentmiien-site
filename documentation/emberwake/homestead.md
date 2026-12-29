# Life at the pennant

## Meet the residents

Plant a harbor pennant, open **J → Camp** and check the list of residents. Face someone on foot and press **E**. Visitors see the same people even if you sign out, but only you can talk to them, collect supplies and fill orders. Every pennant has its own crew.

| Resident | Camp level | What to do |
| --- | ---: | --- |
| Kit the builder | 1 | Ask for ideas as soon as you plant the pennant. Choose a design to see its recipe or put a piece from your pack into your current hotbar slot. |
| Tansy the gardener | 2 | Place at least one Garden bed. Tansy grows one item per real hour per bed, up to four per hour. |
| Flint the gatherer | 3 | Collect two basic materials an hour from a mix of logs, stone, fiber, resin and sand. |
| Cove the fisher | 4 | Have at least four open water squares at sea level. Cove brings in one silverfin, lagoon darter or bluewater bonito an hour. |
| Nell the cook | 5 | Bring the ingredients for today’s meal in exchange for prepared food. |
| Orin the shipwright | 7 | Deliver shipbuilding supplies for pearls, copper and coal, or crystals. |
| Mica the prospector | 34 | Open [both Understory crossings](understory.md) and reach 660 Comfort. Look for the golden helmet with a green headlamp. Collect one rare find per four real hours. |

Each of Mica’s finds is a fresh random draw from fire ruby, star quartz, storm brass, iris opal, foxfire, cinnabar, gale bronze and iris glass. Time before qualifying earns nothing. A full basket holds four days of work.

Each 20 comfort points earns a level up to your current cap. Kit looks at the same 24-block radius and 14-level vertical range as the comfort score. Only the first copy of each design scores. Kit shows the minimum gain for missing craftable designs and any special furnishings still in your pack. Category and layout bonuses can add more. Kit also checks the next building and overhead bonuses and whether you have a [complete house](houses.md). When you’ve exhausted the suggestions, Kit says “This is a very nice base!”

Bed and fishing requirements use the **whole 64-block claim**. For a place to stand, leave a full, flat floor within nine blocks of the flag and three levels of its foot, with two air blocks above and room at the side. Residents can relocate if you build in their spot. Check Camp for their current coordinates.

Each worker saves up to **24 items**. A full pack leaves the delivery available. Tansy never uses your seeds, changes your planted beds or harvests the crops you grow yourself. Workers earn stock even when nobody is online. Adding beds affects future hours only. Losing the level, required squares or pennant pauses production and preserves earned stock. Move the pennant and the residents who qualify at the new location will return.

Nell and Orin each have one order per sailor per **UTC day**. Preview the shopping list in Camp. When you have the supplies, press **E** at the resident and choose **Deliver supplies**. Moving home won’t reset a completed order.

## Echo the tide

Place a music furnishing such as Shell wind chimes anywhere in your claim. Face it, press **E** and select **Play tune**. Watch the keys light up or listen to the five notes, then click the keys in order. Replay as often as you like. The first correct performance each UTC day earns two lustre pearls and an Amber-isle tea. Later performances are practice. Use the instrument again for a different tune.

## The daily fishing contest

The [daily mining contest](underworld.md#the-daily-mining-contest) has a separate board and prize counter underground. Stone records have no effect on your fishing log.

Select a fishing rod and press **E** toward open water from a low shore. Stay close until the line comes in. Each landed fish gets a random length for its species. The fish itself stacks normally in your pack. Only your own successful rod catches count. Trading, storage and Cove’s deliveries never enter the contest.

**J → Angling** lists all twenty-six species, where to find them, your best lengths and the crew’s leaders today and yesterday. Every three species in your log shortens the wait by a second, from six seconds down to three. Catch any twelve species to earn a pearl every second catch instead of every fourth. If you completed the collection before [Afterglow](afterglow.md), you keep that bonus. Look for gilt sailfin in the Brass Aerie and Inkwell puffers in the Inksea Labyrinth. Both have [recipes for the range cooker](gardens.md). For the eight newest specialties, see [Orrery fish and crops](orrery.md#fishing-and-cooking).

The longest fish of **each species** wins at midnight UTC (09:00 in Japan). An exact tie goes to the first angler. A gold burst, a banner and an optional chime celebrate taking the lead. Someone else can beat that mark until the day ends.

The next day, find **Maris the weighmaster** at the starter beach and press **E** before the next midnight UTC. One visit collects **three lustre pearls and one prism crystal per winning species**. Make room and try again if your pack is full. Angling shows the current coordinates, including the fallback spot on Starfall Shoal if the starter beach has no clear ground. You can play without founding a base.

## Security contract

- **Feature and zone** — Camp residents, deliveries, angling and music are logged-in Emberwake Together gameplay.
- **Interactive principals** — Admin, family and user have `emberwake.world.play` through the existing bundles. Explicit play grants also work. No machine principals or admin override.
- **Private data and scope** — World members see nearby home figures, roles and crew numbers. Only the session-bound owner can use them, see their stocks and records, or earn rewards. Personal progress persists with the character in the shared checkpoint until deletion of that world.
- **Browser mutations** — The existing voyage socket checks Origin, session, CSRF and capability and refreshes access. The server checks current realm, sight, reach, ownership, time, inventory, challenge and daily receipts as applicable. No public routes.
- **Limits** — 2 KiB socket limit, 16 actions per second, exact action shapes, seven roles per base, bounded search and stock, fixed note count, one transient tune per player. No uploads, private media or outbound services.
- **Output and operations** — Private/no-store assets and game, text nodes, local icons and WebGL. Existing socket and checkpoint error logs omit command contents. No new secrets, scheduled jobs or Cloudflare changes.
- **Negative tests** — Retain the socket admission, CSRF, capability and revocation suite. Exercise foreign owners, obstructions, invalid actions, stale and replayed requests, full packs, clock changes and invalid saves.
- **Migration** — Upgrade v8 to v9 with an empty personal record. Deploy both ends together after pausing and backing up. Restore that backup for rollback.

The daily fishing contest uses the same logged-in contract. The server measures successful casts, stores only the best lengths per species in the private log and the current and previous UTC leaders on the shared board, and identifies winners by stable crew number. The shared weighmaster pays only the caller’s own previous-day records, once, with private payout status. No account IDs or other players’ logs are exposed. The board and payout receipts rotate without a scheduler. Test forged lengths and winners, late claims, ties, competing players and full packs.
