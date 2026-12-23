# Solstice

## The two keys

Open Expedition with J. Press E at each treasure and then at the matching key coffer. Previous treasure finds count. The first key coffer lies below the west rim of the arrival plinth. The second lies below the east rim of the guardian’s arch. Your crew must have defeated that guardian. Every sailor crafts and uses a separate key. The Wayfinder remembers each crossing.

| Door | First and second treasure | Finish both parts with | Destination |
| --- | --- | --- | --- |
| Summer Door | The Absent Queen, A Bird’s Ransom | 2 spun sunsilk and 6 crystal nectar at the Saltglass annealer | Apricot Caldera |
| Soundless Door | The Open Oyster, The Angler’s Lure | 2 cultured moon pearls and 6 night opals at the Galvanic loom | Winter Archive |

## The two wards

Bring an iron pick, workbench and forge. Look for ore beside the monuments. Gather three personal treasures and craft a writ at the workbench. Present it at the gold lock at **0, −107**. Your writ opens the arena for you alone. Winning opens the portal precinct for the crew. Each guardian recovers 24 real hours after the first hit, even after defeat. The Smoke and Unwritten doors now lead to [Afterglow](afterglow.md).

- **Apricot Caldera.** Search the Bottle Kiln, Eight Chimneys and Hammerfall. Combine the clay horn, glass bellows and brass brand with two crucible steel for the Foundry writ. Mine magma geodes for fire rubies. Bring a Dayforge maul and Ruby scale coat to the Crucible Ram. Jump between its rails on Hammerfall, then move along the gap to avoid Crossbar.
- **Winter Archive.** Wear a Hearthfire brooch, carry a coat or eat a warming meal. Search the Scriptorium, Icebound Ark and Leaning Library. Combine the quill, map and seal with two polar silver for the Archive writ. Mine polar geodes for star quartz. Bring a Solstice staff and Silversnow mantle to the Midnight Owl. Run straight toward or away from it on Falling Stars. Stay in the eye on Midnight.

Both guardians punish anyone standing at their feet. Strike during the glow after impact for double damage. Each chart has two more optional caches, its own portal pads and a dew well at **3, 172**. Gather one drop daily per chart, resetting at midnight UTC.

## The second legend

Claim First Light, open both Solstice wards and secure both crew victories. Bring two Smouldering dew and two Winter dew to Starbreaker’s pedestal at the Treasury of Rain at **0, 0** on either Highwater chart. Press E to review the offering and claim it once. Starbreaker pierces all guardian shells.

## The weekly hunt and home

One Comet fox patrols each chart in a figure eight. Watch the centre and both flanks. Move away from the marked spot as the fox circles. Strike back during the 1.5-second pause after each lunge. It breaks off after three lunges, including misses. The first wound starts a seven-day real-time clock. At the deadline the fox heals fully or respawns. The last hit awards one Comet hearth if there is room in the pack. A full pack leaves the fox alive.

Place the hearth near your home pennant for 60 Comfort. A [roofed house](houses.md) grants 60 more. Once both Highwater routes are open, each Solstice route adds three levels to the cap, reaching 22 at 420 Comfort. Opening both Afterglow routes raises the cap to 28. See [Gardens](gardens.md) for new seeds, meals and catches. The Skylark anklet adds about 1.5 blocks to a normal land jump.

## Security contract

Solstice extends the logged-in shared voyage. Admin, family and user accounts with `emberwake.world.play` act through the existing session, Origin and CSRF-checked voyage socket. No machine principals, admin override, new commands, uploads, outbound calls or public endpoints. Personal inventory, equipment, quest receipts and offerings are owner-only. Crew members share the world, enemies and victories. Camp actions retain pennant ownership checks. The server resolves targets, timers, ingredients, damage and comfort from bounded inputs. Existing socket limits, eight online players, per-map limits and the 8 MiB checkpoint ceiling apply. HTML and game assets stay private/no-store. The client renders catalog text and scoped state with DOM text, SVG icons and WebGL. No private media. Existing room failure logs omit personal data. The private world retains its normal checkpoint and backup lifecycle. Test forged or duplicate claims, locked travel, invalid saves, foreign camp actions and inventory overflow alongside the existing session and revocation suite.

Back up the paused harbor before deploying the server, browser and regenerated assets together. Version 7 adds two empty regions to v6 on load. The Mongo envelope stays at 1. Restore the backup before rolling back. No configuration or credential changes.
