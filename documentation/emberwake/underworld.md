# The Underworld Gate

[Game guide](README.md) · [Orrery of Ruin](orrery.md) · [Expansion guide](expansion-development.md)

A flight of stone steps descends into the centre of Sunwake Cay. Bring a **Key to the Underworld** from [the Dawn Vault](descent.md#the-dawn-vault). A single sailor opens the passage permanently for the entire shared world, including future arrivals. Everyone can travel without a pennant or any Orrery progress once the chains come down.

## Finding the gate

1. On the original island, open **Field notes → Chart** and select **Mark the Underworld stairs**. On desktop, **M** opens the chart directly. This sets your home waypoint at **−145, 91**.
2. Stand between the lanterns on the south rim. Face north and follow the gold lines downhill. The walk is safe in both directions without jumping.
3. At **−145, 65**, aim at either side of the chained door or the keystone at its foot. Press **E** or tap **Use**. If you carry the key, the gate spends it and takes you straight underground. Until then, inspecting the lock is free. Once open, use the blue doorway to go through.

The sandstone arch and gold tablet of **The Listening Shell** stand together on the northeast rim at **−114, 45**. The first reading still pays **two pearls and four shells** per sailor. A previous reading counts. The **Singing Rain Chamber** beneath the island and its own treasure remain in place. Enter through the original cave at **−200, 74**.

[South stairs](validation/sunwake-descent.jpg) · [Inspecting the lock](validation/sunwake-locked.jpg) · [Phone controls](validation/sunwake-phone.jpg) · [The Listening Shell](validation/sunwake-shell.jpg) · [Night approach](validation/sunwake-night.jpg)

## The Prism Hollows

Enter at **0, 150**, facing north. The **Sunwake Ascent** behind you returns to the cay. The eleven galleries are joined by winding tunnels. You can dig through Ribbon basalt and Opaline basalt and build outside the protected sites. Bedrock closes the caves above, below and at the outer edge. There is no water, fishing or boss here. Prism bats and Basalt crabs defend the galleries.

- The full **Chart** shows the main passages at elevation **21**. The local map follows your current level and updates as you dig. Teal shows open paths, dark purple shows rock, brown shows excavated paths and slate blue marks drops. The orange square marks the assay counter. Mark a destination on the chart to guide you through the forks.
- The **Molten Stair** at **−95, −143** and the **Glass Chasm** at **95, −143** are sealed for a later descent.
- Craft a local **Hollow portal** at the Saltglass annealer with eight Ribbon basalt, one Ghost jade and one Deep iolite. Make four **Gemheart lamps** at the Artisan table with one Ember opal, one Star spinel and two Sea glass windows.

[Arrival](validation/hollow.jpg) · [Phone map](validation/hollow-390.jpg) · [Cave chart](validation/hollow-chart.jpg) · [Open gate](validation/sunwake-open.jpg)

## The daily mining contest

Find the gold dot in a gallery. The first is at **−5, 118**. Select any pickaxe, face the prismatic geode between the lamps and hold **Mine** or the left mouse button. The first sailor to finish receives one random stone with a measured size. A full pack leaves the spot ready. A spent spot turns grey on the map for **45 seconds of world time** for everyone.

| Stone | Size |
| --- | --- |
| Ember opal | 9–76 mm |
| Ghost jade | 20–136 mm |
| Star spinel | 5–48 mm |
| Deep iolite | 12–93 mm |

Open **Field notes → Mining** to see your personal bests and both days’ leaders. The board shows sizes in centimetres to the nearest millimetre. Each type has a separate prize. The largest find by **midnight UTC** wins, with ties going to the first finder. Spend or store your stones freely. The record stays with the miner.

The following day, aim at the gold **Assay counter** at **3, 145** beside the entrance and press **E** or tap **Use**. You collect all your wins together, **three Prism crystals and two pearls per winning type**. Make room and try again if your pack is full. Collect before the next midnight UTC. Fishing has its own [separate contest](homestead.md#the-daily-fishing-contest).

[Mining a geode](validation/geode.jpg) · [Spent geode](validation/geode-mined.jpg) · [Record board](validation/mining-board.jpg)

## Checkpoint upgrade

Payload **v15** adds the shared unlock, the three personal vault receipts and a separate mining board. The first successful Use consumes one key and saves the opener’s receipt and the open gate together. See [backup and release steps](README.md#checkpoints-and-maintenance).

The **v14** upgrade introduced the locked landmark. It validates old home edits and storage references before fitting the gate. The original four offshore offsets, starter beach and both personal treasure receipts survive. The surface receipt is the `tropic` entry in `secrets`. The underground receipt uses the same ID in `caveFinds`.

- The fixed eight-block reserve and the nine-block-wide stairway exclude new edits from bedrock to sky. Obsolete holes in the reserve or the footprint of the relocated shell are cleared. Any loose placed blocks in the way move to available ground west of the hollow together with their facings, crops and chest contents. The original treasure reserve already ruled out pennants here.
- On this one upgrade, a sailor saved on land at surface height in the reshaped area starts on the lower landing facing the gate. Sailors in the old cave and on other charts keep their positions. Subsequent logins preserve positions as usual.
- Current checkpoints reject edits to the new gate and stairs. A forged key, unlock flag or destination fails validation. Use the fixed gate for this trip. Hollow pads stay within the cave.

## Security contract

This is a **logged-in** landmark in the existing shared EMBERWAKE Together room. Standard accounts (user, family and admin) and explicit grantees need `emberwake.world.play`. The private, no-store game and its Socket.IO connection use the existing session, principal, Origin, CSRF token and access refresh. There is no machine or administrative bypass. A sailor can inspect the door only through the usual bounded Use action. The server resolves the first voxel in reach from that sailor’s pose. When closed, the server requires a vault victory, the Solar Reliquary receipt and its bound key to open the door. The server checks the shared flag before spending any key. A map marker conveys no travel rights.

The generated structure belongs to the room. The Listening Shell receipt remains personal. The server enforces the fixed gate reserve for building, mining and checkpoint validation. No new route, input field, upload, outbound call or stored identity is introduced. Existing checkpoint retention, backup permissions and failure reporting via the shared logger apply. Never log session material or private character data.

## Verification

Use the pinned Node version. The [unit tests](../../tests/unit/emberwake/sunwake.test.js) cover seeded terrain, movement, gate protection, treasure rewards and checkpoint upgrades. The [browser scenario](../../tests/browser/emberwake/sunwake.cjs) uses synthetic sessions, the real socket and an in-memory world. Set `EVIDENCE_DIR` for screenshots. The [Descent tests](descent.md#verification) also exercise the unlocked doorway, arrival without prior progression, excavation, mining prizes and return trip.

```sh
npm test -- tests/unit/emberwake/sunwake.test.js --coverage=false
NODE_ENV=test PLAYWRIGHT_MODULE=/path/to/playwright CHROMIUM_PATH=/path/to/chrome \
  node tests/browser/emberwake/sunwake.cjs
```
