# The Devourer and the Dawn Vault

[Game guide](README.md) · [The ten seals](circuit.md) · [The Underworld Gate](underworld.md)

## The Devourer’s Orbit

Earn a personal seal from each of the ten worlds beyond the [Sunfall Colosseum](orrery.md). Return to **The Orrery of Ruin** and use the red eye’s keystone at **0, 0**. Your entire crew shares the fight. Everyone needs their own ten seals to enter.

The entrance at **0, 36** is the only sanctuary. While you stand inside its eight-block circle, enemies ignore you and you cannot deal damage. Step out and the **Devourer** and its imps can find you anywhere. Bring armour, food and a ranged weapon. The Umbra bow from The Shattered Crown reaches 40 m. A Midnight dial restores one Life whenever you hurt the boss.

1. Follow the turquoise **Sun Eater** on the inner ring. It moves at **9.5 m/s**, ignores players and has **1,500 HP**. Intercept it or shoot across its path. The Devourer cannot take damage while it lives, even on Easy.
2. When it falls, the crew has **25 seconds** to deal double damage to the Devourer. The Sun Eater then returns at full health and restores the shield. The boss continues to cast throughout both parts of the cycle.
3. Two **Cinder imps** join every **30 seconds** while the arena is contested. Up to **ten imps** can be alive at once, in addition to the Sun Eater and the boss. Step away when they draw back. They disappear on victory.

The Devourer starts with **42,000 HP** and deals **1,100 base damage**. Watch the warning on the floor. The attacks speed up at each transition.

| Starting HP for the cast | Move | Dodge |
| --- | --- | --- |
| 28,001–42,000 | Falling star | Leave the red disc centred on the target. |
| 14,001–28,000 | Sun cleaver | Sidestep the cut running from the eye through the target. Clear the disc too. |
| 1–14,000 | Totality | Dodge diagonally between the two cuts and outside the disc. |

The first wound starts a **24-hour** hunt. If the boss recovers before you win, you must contribute again. The Devourer returns **five minutes** after a victory. Hunt and return times use the server clock. Wave and shield timers use world time.

[Ten lights](validation/ten-lights.jpg) · [Entrance sanctuary](validation/orbit.jpg) · [Totality and the combat map](validation/totality.jpg)

## The Dawn Vault

Deal **at least one point of damage to the Devourer** during the winning hunt. You keep credit if you leave or disconnect before the fight ends. Hitting the shield, Sun Eater or imps alone earns no access. After victory the gold stone at **−5, 36**, just west of the entrance, opens for each contributor permanently.

Each coffer is personal and pays once. A full pack lets you try again after making room.

| Direction | Coffer | Contents |
| --- | --- | --- |
| North, 0, −8 | The Solar Reliquary | Key to the Underworld |
| West, −9, 0 | Dawn pearls | 30 Lustre pearls and 15 Prism crystals |
| East, 9, 0 | First rays | 12 Gemheart lamps and 16 servings of Moonscale broth |

Use the southern arch to return to the entrance or use **Unstuck** to return home. Take the key to [Sunwake Cay](underworld.md#finding-the-gate). One sailor unlocks the passage for everyone. Other sailors keep their keys.

[Inside the vault](validation/dawn-vault.jpg) · [The open gate](validation/sunwake-open.jpg)

## Security contract

The finale, treasury and mining contest are logged-in features under the [existing play contract](README.md#authority-and-access). Admin, family and user accounts with `emberwake.world.play` participate as members of the shared room. There is no admin override or machine principal. Progress, inventory and personal bests are private to the validated character. Crew members see shared encounter state, the open door and contest standings by callsign.

All mutations use existing bounded input or actions on the Origin, session, capability and CSRF checked voyage socket. The server resolves hits, movement, gate and coffer eligibility, size rolls and payments. Ten summon slots, fixed sites and two contest days bound the work. No new uploads, public inputs, files, outbound services, analytics or secrets. The existing private no-store game renders catalog strings and numeric data through text nodes and WebGL. Keep the existing maintenance, deletion and operational error logging policy. No player data in logs.

Test locked travel, personal claims, shield bypasses, edited bedrock, malformed saves and duplicate payouts alongside existing session and socket tests. Deploy the v15 server, client and atlas together after a v14 backup. Restore that backup with v14 for rollback. No proxy or environment changes.

## Verification

The [simulation tests](../../tests/unit/emberwake/descent.test.js) play a full solo fight on Normal with movement and weapon cooldowns. Other tests stage earlier progression and selected HP values to check personal credit, the shared unlock, ZIP restore, map edits and contest payments. The [touch scenario](../../tests/browser/emberwake/descent.cjs) uses a disposable world and a real authenticated game socket. It stages the ten seals, inventory, positions, first wave timer, Sun Eater defeat and last point of boss health. It checks the final-stage warning, summons, final hit, vault, key, door, chart, mining cooldown, standings and return journey. It also checks the cave map in portrait and landscape phone layouts and tries both sealed descents to verify that neither allows passage. Set `EVIDENCE_DIR` for screenshots.

```sh
npm test -- tests/unit/emberwake/descent.test.js --coverage=false
NODE_ENV=test PLAYWRIGHT_MODULE=/path/to/playwright CHROMIUM_PATH=/path/to/chrome \
  node tests/browser/emberwake/descent.cjs
```
