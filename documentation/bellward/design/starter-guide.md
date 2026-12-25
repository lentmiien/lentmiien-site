# Starter reference

[How to play](../README.md) · [Job design](callings.md) · [Combat](battle.md) · [Inventory](craft.md)

This page follows the playable catalog. Run `node multiplayer/bellward/scripts/starter-guide.cjs` to refresh it.

## Jobs and equipment categories

Values are for level one with the issued weapon. Each level adds 8 HP and 1 attack. Other weapons replace the starting reach. Equipment bonuses and learned traits then add to these values.

| Job | Starts with | HP | Attack | Reach | Allowed categories |
| --- | --- | --- | --- | --- | --- |
| Bulwark | Sabre | 78 | 7 | 3 m | Knives, Guides, Cloth, Footwear, Charms, Sabres, Shields, Leather |
| Cantor | Chime | 54 | 6 | 7 m | Knives, Guides, Cloth, Footwear, Charms, Chimes, Focuses |
| Kestrel | Bow | 56 | 8 | 10 m | Knives, Guides, Cloth, Footwear, Charms, Bows, Quivers, Leather |
| Cinder | Wand | 48 | 9 | 8 m | Knives, Guides, Cloth, Footwear, Charms, Wands, Focuses |
| Dancer | Dirk | 60 | 8 | 3 m | Knives, Guides, Cloth, Footwear, Charms, Sabres, Leather |
| Gleaner | Spear | 65 | 7 | 4 m | Knives, Guides, Cloth, Footwear, Charms, Spears, Grips, Leather, Shields |

## Skills

Each job has its own levels and three calling abilities plus two courier techniques. Branches are shown in the default order. Train the other one first at Orrin to switch the levels at which they unlock.

| Level | Total EXP | EXP since last level | Unlock |
| --- | --- | --- | --- |
| 1 | 0 | 0 | Signature |
| 2 | 240 | 240 | First passive |
| 3 | 640 | 400 | First active |
| 4 | 1300 | 660 | Second passive |
| 5 | 2400 | 1100 | Second active |
| 6 | 3700 | 1300 | Updraft |
| 7 | 5300 | 1600 | Lampguard |

### Bulwark

| Path | Passive | Action | Base damage | Recast | Effect |
| --- | --- | --- | --- | --- | --- |
| Signature | — | Hold Fast | 18 | 9 s | Draw the foe and block 6 damage per hit for 6s. |
| Bastion | Iron skin (+1 defense) | Shelter | — | 22 s | Guard nearby allies against 4 damage per hit for 8s. |
| Vanguard | Stalwart (+12 HP) | Bell Rush | 23 | 15 s | Draw the foe and stop its movement for 3s. |
| Courier | — | Updraft | 24 | 18 s | Leave a 6s opening for a friend to trigger Resonance. |
| Courier | — | Lampguard | — | 32 s | Heal allies within 6 m for 14 HP and guard against 5 damage per hit for 4s. |

### Cantor

| Path | Passive | Action | Base damage | Recast | Effect |
| --- | --- | --- | --- | --- | --- |
| Signature | — | Refrain | 18 | 9 s | Heal allies within 9 m for 24 HP. Strike only an engaged foe. |
| Chorus | Clear voice (+6 healing) | Daybreak | — | 24 s | Restore 38 HP to allies within 9 m. |
| Echo | Long note (+1 m reach) | Undertone | 16 | 16 s | Hurt one foe and guard allies within 9 m for 5s. |
| Courier | — | Updraft | 24 | 18 s | Leave a 6s opening for a friend to trigger Resonance. |
| Courier | — | Lampguard | — | 32 s | Heal allies within 6 m for 14 HP and guard against 5 damage per hit for 4s. |

### Kestrel

| Path | Passive | Action | Base damage | Recast | Effect |
| --- | --- | --- | --- | --- | --- |
| Signature | — | Pinion | 22 | 9 s | Pin a foe in place for 4s. |
| Horizon | Far sight (+1.5 m reach) | Felling Shot | 27 | 16 s | A heavy blow that pins the foe for 2s. |
| Falcon | Windreader (+1 attack) | Tailwind | — | 19 s | Hasten your attacks for 5s without drawing a foe. |
| Courier | — | Updraft | 24 | 18 s | Leave a 6s opening for a friend to trigger Resonance. |
| Courier | — | Lampguard | — | 32 s | Heal allies within 6 m for 14 HP and guard against 5 damage per hit for 4s. |

### Cinder

| Path | Passive | Action | Base damage | Recast | Effect |
| --- | --- | --- | --- | --- | --- |
| Signature | — | Flashfire | 18 | 9 s | Scorch other foes within 5 m for 14 damage. |
| Kiln | Firebrand (+3 potency) | White Coal | 29 | 15 s | A hot, concentrated blast against one foe. |
| Ash | Cinder heart (+10 HP) | Cold Ash | 16 | 18 s | Stop a foe for 5s and drain up to 12 HP. |
| Courier | — | Updraft | 24 | 18 s | Leave a 6s opening for a friend to trigger Resonance. |
| Courier | — | Lampguard | — | 32 s | Heal allies within 6 m for 14 HP and guard against 5 damage per hit for 4s. |

### Dancer

| Path | Passive | Action | Base damage | Recast | Effect |
| --- | --- | --- | --- | --- | --- |
| Signature | — | Quickstep | 18 | 9 s | Double your attack speed for 6s. |
| Measure | Footwork (+1 attack) | Cross Step | 21 | 14 s | Cut and guard yourself against 5 damage per hit for 5s. |
| Reel | Second wind (+2 field recovery) | Ring Dance | — | 24 s | Double nearby allies’ attack speed for 4s. |
| Courier | — | Updraft | 24 | 18 s | Leave a 6s opening for a friend to trigger Resonance. |
| Courier | — | Lampguard | — | 32 s | Heal allies within 6 m for 14 HP and guard against 5 damage per hit for 4s. |

### Gleaner

| Path | Passive | Action | Base damage | Recast | Effect |
| --- | --- | --- | --- | --- | --- |
| Signature | — | Red Harvest | 18 | 9 s | Drain up to 18 HP from a foe. |
| Furrow | Long haft (+0.75 m reach) | Thresh | 21 | 16 s | Strike hard and sweep nearby foes for 9 damage. |
| Seed | Good soil (+4 healing) | Green Rain | 17 | 18 s | Hurt one foe and heal allies within 7 m for 15 HP. |
| Courier | — | Updraft | 24 | 18 s | Leave a 6s opening for a friend to trigger Resonance. |
| Courier | — | Lampguard | — | 32 s | Heal allies within 6 m for 14 HP and guard against 5 damage per hit for 4s. |

## Action sets

Initial bindings in key order. Assign a learned action in any slot. Restore defaults affects only the displayed set.

| Set | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 0 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Signature | Tonic | Next foe | Lock on | Assess | Loot | Map | Journal | Empty | Empty |
| 2 | Signature | Tonic | Attack | Lock on | Next foe | Assess | Empty | Empty | Empty | Loot |
| 3 | Map | Journal | Field kit | Stats | Loot | Interact | Tonic | Signature | Empty | Empty |

## Gear and crafting

Issued gear and keepsakes take no space. Crafting consumes only carried ingredients at Vey. Put on the result in Gear. A bow or spear occupies both hands and accepts only its matching accessory.

### Weapon

| Item | Category | Effects | Conditions | Source |
| --- | --- | --- | --- | --- |
| Wayfarer knife | Knives | 2.75 m, +6 HP, -1 attack | — | Issued |
| Training sabre | Sabres | 3 m | Bulwark only | Issued |
| Tempered sabre | Sabres | 3 m, +4 attack | — | 2 ore + 1 hide |
| Training chime | Chimes | 7 m | Cantor only | Issued |
| Tempered chime | Chimes | 7 m, +4 attack | — | 2 ore + 1 hide |
| Training bow | Bows | 10 m | Kestrel only, Two hands | Issued |
| Tempered bow | Bows | 10 m, +4 attack | Two hands | 2 ore + 1 hide |
| Training wand | Wands | 8 m | Cinder only | Issued |
| Tempered wand | Wands | 8 m, +4 attack | — | 2 ore + 1 hide |
| Training dirk | Knives | 3 m | Dancer only | Issued |
| Tempered dirk | Knives | 3 m, +4 attack | — | 2 ore + 1 hide |
| Training spear | Spears | 4 m | Gleaner only, Two hands | Issued |
| Tempered spear | Spears | 4 m, +4 attack | Two hands | 2 ore + 1 hide |

### Off hand

| Item | Category | Effects | Conditions | Source |
| --- | --- | --- | --- | --- |
| Field primer | Guides | +3 healing | — | Issued |
| Brass buckler | Shields | +2 defense, -1 attack | — | 2 ore + 1 reed |
| Glass focus | Focuses | +2 potency | — | 1 ore + 1 silk |
| Song pick | Focuses | +5 healing | Cantor only | 1 ore + 1 reed |
| Reed quiver | Quivers | +1 m reach | Requires Bow | 1 hide + 2 reed |
| Wrapped grip | Grips | +1 attack | Requires Spear | 1 hide + 1 silk |

### Body

| Item | Category | Effects | Conditions | Source |
| --- | --- | --- | --- | --- |
| Linen wrap | Cloth | +4 HP | — | Issued |
| Hide coat | Leather | +3 defense | — | 2 hide + 1 reed |
| Silk robe | Cloth | +1 defense, +2 potency | — | 2 silk + 1 reed |

### Feet

| Item | Category | Effects | Conditions | Source |
| --- | --- | --- | --- | --- |
| Fell boots | Footwear | +8 HP | — | 2 hide + 1 ore |
| Marsh sandals | Footwear | +1 field recovery | — | 2 reed + 1 hide |
| Felt gaiters | Footwear | +1 defense, +1 field recovery | — | 2 down + 1 hide |

### Charm

| Item | Category | Effects | Conditions | Source |
| --- | --- | --- | --- | --- |
| Riverlight charm | Charms | +3 potency, +3 healing | — | 1 wax + 1 quill + 1 silk |
| Carved antler | Charms | +1 attack | — | 1 antler + 1 silk |
| Sela’s bell pin | Charms | +8 HP | — | Sela |

**Tonic** · 2 reed at Vey. Restore up to 35 HP plus healing.

## Field rewards

Each EXP column is the share per character at full rate for that group size. The [level penalty](battle.md#sharing-a-field) uses the highest job level within 12 m of the defeat.

| Enemy | Level | HP | Sense | Drops | Respawn | Solo | Pair | Four | Eight |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Tuft hare | 1 | 30 | passive | hide | 35 s | 12 | 7 | 4 | 3 |
| Copperback | 2 | 54 | sight | ore | 45 s | 20 | 12 | 7 | 5 |
| Hush moth | 3 | 70 | sound | silk | 55 s | 30 | 17 | 11 | 8 |
| Salt hen | 4 | 96 | passive | down | 42 s | 85 | 49 | 31 | 23 |
| Mill kite | 6 | 172 | sight | quill | 58 s | 180 | 104 | 67 | 48 |
| Wax eel | 7 | 212 | sound | wax | 65 s | 240 | 139 | 89 | 64 |
| Hollow Hart | 5 | 145 | territory | antler | 300 s | 60 | 35 | 22 | 16 |
