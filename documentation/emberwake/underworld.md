# The Underworld Gate

[Game guide](README.md) · [Orrery of Ruin](orrery.md) · [Expansion guide](expansion-development.md)

A flight of stone steps descends into the centre of Sunwake Cay. The gate is **locked** in this release. The Crownless King and the Devourer are still sealed. There is no key to collect yet.

## Finding the gate

1. On the original island, open **Field notes → Chart** and select **Mark the Underworld stairs**. On desktop, **M** opens the chart directly. This sets your home waypoint at **−145, 91**.
2. Stand between the lanterns on the south rim. Face north and follow the gold lines downhill. The walk is safe in both directions without jumping.
3. At **−145, 65**, aim at either side of the chained door or the keystone at its foot. Press **E** or tap **Use**. The inscription explains where the key will come from. It costs nothing to inspect the lock.

The sandstone arch and gold tablet of **The Listening Shell** stand together on the northeast rim at **−114, 45**. The first reading still pays **two pearls and four shells** per sailor. A previous reading counts. The **Singing Rain Chamber** beneath the island and its own treasure remain in place. Enter through the original cave at **−200, 74**.

[South stairs](validation/sunwake-descent.jpg) · [Inspecting the lock](validation/sunwake-locked.jpg) · [Phone controls](validation/sunwake-phone.jpg) · [The Listening Shell](validation/sunwake-shell.jpg) · [Night approach](validation/sunwake-night.jpg)

## Checkpoint upgrade

This change ships with the eight Orrery worlds in **payload v14**. Follow the [usual backup and release steps](README.md#checkpoints-and-maintenance). No new block numbers, recipes, keys, player flags or realm records are needed for the locked door.

The upgrade validates old home edits and storage references before fitting the gate. The original four offshore offsets, starter beach and both personal treasure receipts survive. The surface receipt is the `tropic` entry in `secrets`. The underground receipt uses the same ID in `caveFinds`.

- The fixed eight-block reserve and the nine-block-wide stairway exclude new edits from bedrock to sky. Obsolete holes in the reserve or the footprint of the relocated shell are cleared. Any loose placed blocks in the way move to available ground west of the hollow together with their facings, crops and chest contents. The original treasure reserve already ruled out pennants here.
- On this one upgrade, a sailor saved on land at surface height in the reshaped area starts on the lower landing facing the gate. Sailors in the old cave and on other charts keep their positions. Subsequent logins preserve positions as usual.
- Current checkpoints reject edits to the new gate and stairs. A forged key, unlock flag or destination fails validation. The gate has no portal pad, Wayfinder route or active destination.

## Security contract

This is a **logged-in** landmark in the existing shared EMBERWAKE Together room. Standard accounts (user, family and admin) and explicit grantees need `emberwake.world.play`. The private, no-store game and its Socket.IO connection use the existing session, principal, Origin, CSRF token and access refresh. There is no machine or administrative bypass. A sailor can inspect the door only through the usual bounded Use action. The server resolves the first voxel in reach from that sailor’s pose. Inspection changes no progression or inventory. A map marker conveys no travel rights.

The generated structure belongs to the room. The Listening Shell receipt remains personal. The server enforces the fixed gate reserve for building, mining and checkpoint validation. No new route, input field, upload, outbound call or stored identity is introduced. Existing checkpoint retention, backup permissions and failure reporting via the shared logger apply. Never log session material or private character data.

## Future passage

The intended key is a reward from the Devourer at the Orrery of Ruin. Spending a key here should permanently open the underground route for the **whole shared world**, including later arrivals. That update will need a validated, persistent room flag and an atomic server check of the opener’s reward. Do not require a personal win, seal or key from every traveller. Leave this gate without a destination until the underground series is ready.

## Verification

Use the pinned Node version. The [unit tests](../../tests/unit/emberwake/sunwake.test.js) cover seeded terrain, movement, gate protection, treasure rewards and checkpoint upgrades. The [browser scenario](../../tests/browser/emberwake/sunwake.cjs) uses synthetic sessions, the real socket and an in-memory world. Set `EVIDENCE_DIR` for screenshots.

```sh
npm test -- tests/unit/emberwake/sunwake.test.js --coverage=false
NODE_ENV=test PLAYWRIGHT_MODULE=/path/to/playwright CHROMIUM_PATH=/path/to/chrome \
  node tests/browser/emberwake/sunwake.cjs
```
