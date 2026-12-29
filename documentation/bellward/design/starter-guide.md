# Starter reference

[How to play](../README.md) · [Job design](callings.md) · [Combat](battle.md) · [Inventory](craft.md)

This page follows the playable catalog. Run `node multiplayer/bellward/scripts/starter-guide.cjs` to refresh the tables and [status icons](status-icons.svg).

## Jobs and equipment categories

Values are for level one with the issued weapon. Each level adds 8 HP, 4 MP and 1 attack before passives. Other weapons replace the starting reach. Equipment bonuses and learned traits then add to these values.

| Job | Starts with | HP | MP | Attack | Reach | Allowed categories |
| --- | --- | --- | --- | --- | --- | --- |
| Bulwark | Sabre | 78 | 30 | 7 | 3 m | Knives, Guides, Cloth, Footwear, Charms, Sabres, Shields, Leather |
| Cantor | Chime | 54 | 42 | 6 | 7 m | Knives, Guides, Cloth, Footwear, Charms, Chimes, Focuses |
| Kestrel | Bow | 56 | 32 | 8 | 10 m | Knives, Guides, Cloth, Footwear, Charms, Bows, Quivers, Leather |
| Cinder | Wand | 48 | 40 | 9 | 8 m | Knives, Guides, Cloth, Footwear, Charms, Wands, Focuses |
| Dancer | Dirk | 60 | 30 | 8 | 3 m | Knives, Guides, Cloth, Footwear, Charms, Sabres, Leather |
| Gleaner | Spear | 65 | 34 | 7 | 4 m | Knives, Guides, Cloth, Footwear, Charms, Spears, Grips, Leather, Shields |

## Skills

Basic attacks are free. A successful ability spends MP once per use, even when several friends or enemies are affected. Outside combat, recover 2 MP every two seconds, or 8 in town or at home. Every job earns one skill per level. Passives take effect immediately. Assign an active skill to a key in Skills or Actions. Branches are shown in the default order. Train the other one first at Orrin or Captain Ren to switch the levels at which they unlock.

| Level | Total EXP | EXP since last level | Unlock |
| --- | --- | --- | --- |
| 1 | 0 | 0 | Signature |
| 2 | 240 | 240 | First passive |
| 3 | 640 | 400 | First active |
| 4 | 1300 | 660 | Second passive |
| 5 | 2400 | 1100 | Second active |
| 6 | 3700 | 1300 | Updraft |
| 7 | 5300 | 1600 | Lampguard |
| 8 | 7500 | 2200 | Job passive |
| 9 | 10300 | 2800 | Job passive |
| 10 | 13700 | 3400 | Job combat skill |

### Bulwark

| Level | Path | Skill | MP | Base damage | Recast | Effect |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Signature | Hold Fast | 6 | 18 neutral | 9 s | Draw the foe for 4s and block 6 damage per hit for 6s. |
| 2 | Bastion | Iron skin | — | — | — | Passive · +1 defense, +10% status resistance |
| 3 | Bastion | Shelter | 10 | — | 22 s | Guard nearby allies against 4 damage per hit for 8s. |
| 4 | Vanguard | Stalwart | — | — | — | Passive · +12 HP |
| 5 | Vanguard | Bell Rush | 7 | 23 Lightning | 15 s | Draw the foe for 4s and stop its movement for 3s. |
| 6 | Courier | Updraft | 8 | 24 Wind | 18 s | Leave a 6s opening for a friend to trigger Resonance. |
| 7 | Courier | Lampguard | 14 | — | 32 s | Heal allies within 6 m for 14 HP and guard against 5 damage per hit for 4s. |
| 8 | Mastery | Tempered hide | — | — | — | Passive · +1 defense |
| 9 | Mastery | Watchman’s breath | — | — | — | Passive · +5 MP |
| 10 | Mastery | Citadel | 13 | 29 Earth | 26 s | Draw the foe for 4s and guard allies within 7 m against 5 damage per hit for 5s. |

### Cantor

| Level | Path | Skill | MP | Base damage | Recast | Effect |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Signature | Refrain | 10 | 18 neutral | 9 s | Heal allies within 9 m for 24 HP. Strike only an engaged foe. |
| 2 | Chorus | Clear voice | — | — | — | Passive · +6 healing |
| 3 | Chorus | Daybreak | 14 | — | 24 s | Restore 38 HP to allies within 9 m. |
| 4 | Echo | Long note | — | — | — | Passive · +1 m reach |
| 5 | Echo | Undertone | 8 | 16 Water | 16 s | Hurt one foe and guard allies within 9 m for 5s. |
| 6 | Courier | Updraft | 8 | 24 Wind | 18 s | Leave a 6s opening for a friend to trigger Resonance. |
| 7 | Courier | Lampguard | 14 | — | 32 s | Heal allies within 6 m for 14 HP and guard against 5 damage per hit for 4s. |
| 8 | Mastery | Perfect pitch | — | — | — | Passive · +3 healing |
| 9 | Mastery | Deep lungs | — | — | — | Passive · +6 MP |
| 10 | Mastery | High Chorus | 16 | 28 Water | 26 s | Strike a foe and heal allies within 9 m for 28 HP. |

### Kestrel

| Level | Path | Skill | MP | Base damage | Recast | Effect |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Signature | Pinion | 6 | 22 neutral | 9 s | Pin a foe in place for 4s. |
| 2 | Horizon | Far sight | — | — | — | Passive · +1.5 m reach |
| 3 | Horizon | Felling Shot | 8 | 27 Lightning | 16 s | A heavy blow that pins the foe for 2s. |
| 4 | Falcon | Windreader | — | — | — | Passive · +1 attack |
| 5 | Falcon | Tailwind | 4 | — | 19 s | Double attack speed and add 2 attack for 5s without drawing a foe. |
| 6 | Courier | Updraft | 8 | 24 Wind | 18 s | Leave a 6s opening for a friend to trigger Resonance. |
| 7 | Courier | Lampguard | 14 | — | 32 s | Heal allies within 6 m for 14 HP and guard against 5 damage per hit for 4s. |
| 8 | Mastery | Steady draw | — | — | — | Passive · +1 attack |
| 9 | Mastery | Hawkeye | — | — | — | Passive · +0.5 m reach |
| 10 | Mastery | Gale Arrow | 12 | 32 Wind | 24 s | Pin a foe for 3s and leave a 6s opening for Resonance. |

### Cinder

| Level | Path | Skill | MP | Base damage | Recast | Effect |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Signature | Flashfire | 8 | 18 Fire | 9 s | Scorch other foes within 5 m for 14 damage. |
| 2 | Kiln | Firebrand | — | — | — | Passive · +3 potency |
| 3 | Kiln | White Coal | 7 | 29 Fire | 15 s | A hot, concentrated blast against one foe. |
| 4 | Ash | Cinder heart | — | — | — | Passive · +10 HP, +10% status resistance |
| 5 | Ash | Cold Ash | 8 | 16 Ice | 18 s | Stop a foe for 5s and drain up to 12 HP. |
| 6 | Courier | Updraft | 8 | 24 Wind | 18 s | Leave a 6s opening for a friend to trigger Resonance. |
| 7 | Courier | Lampguard | 14 | — | 32 s | Heal allies within 6 m for 14 HP and guard against 5 damage per hit for 4s. |
| 8 | Mastery | Banked coals | — | — | — | Passive · +5 MP |
| 9 | Mastery | White heat | — | — | — | Passive · +2 potency |
| 10 | Mastery | Starfall | 15 | 35 Fire | 26 s | Scorch other foes within 5 m for 16 damage. |

### Dancer

| Level | Path | Skill | MP | Base damage | Recast | Effect |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Signature | Quickstep | 6 | 18 neutral | 9 s | Double your attack speed for 6s. |
| 2 | Measure | Footwork | — | — | — | Passive · +1 attack |
| 3 | Measure | Cross Step | 7 | 21 neutral | 14 s | Cut and guard yourself against 5 damage per hit for 5s. |
| 4 | Reel | Second wind | — | — | — | Passive · +2 field recovery |
| 5 | Reel | Ring Dance | 12 | — | 24 s | Double allies’ attack speed and add 2 attack within 7 m for 4s. |
| 6 | Courier | Updraft | 8 | 24 Wind | 18 s | Leave a 6s opening for a friend to trigger Resonance. |
| 7 | Courier | Lampguard | 14 | — | 32 s | Heal allies within 6 m for 14 HP and guard against 5 damage per hit for 4s. |
| 8 | Mastery | Light feet | — | — | — | Passive · +1 defense |
| 9 | Mastery | Keen edge | — | — | — | Passive · +1 attack |
| 10 | Mastery | Blade Reel | 14 | 29 neutral | 28 s | Cut a foe and double attack speed for allies within 7 m for 5s. |

### Gleaner

| Level | Path | Skill | MP | Base damage | Recast | Effect |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Signature | Red Harvest | 7 | 18 neutral | 9 s | Drain up to 18 HP from a foe. |
| 2 | Furrow | Long haft | — | — | — | Passive · +0.75 m reach |
| 3 | Furrow | Thresh | 8 | 21 Earth | 16 s | Strike hard and sweep nearby foes for 9 damage. |
| 4 | Seed | Good soil | — | — | — | Passive · +4 healing, +15% status resistance |
| 5 | Seed | Green Rain | 10 | 17 Water | 18 s | Hurt one foe and heal allies within 7 m for 15 HP. |
| 6 | Courier | Updraft | 8 | 24 Wind | 18 s | Leave a 6s opening for a friend to trigger Resonance. |
| 7 | Courier | Lampguard | 14 | — | 32 s | Heal allies within 6 m for 14 HP and guard against 5 damage per hit for 4s. |
| 8 | Mastery | Field rest | — | — | — | Passive · +1 field recovery |
| 9 | Mastery | Rich soil | — | — | — | Passive · +2 potency |
| 10 | Mastery | Deep Furrow | 12 | 30 Earth | 24 s | Root a foe for 3s and drain up to 22 HP. |

## Action sets

Initial bindings in key order. Assign a learned action in any slot. Restore defaults affects only the displayed set.

| Set | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 0 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Signature | Tonic | Next foe | Lock on | Assess | Loot | Map | Journal | Ether | Empty |
| 2 | Signature | Tonic | Attack | Lock on | Next foe | Assess | Empty | Empty | Ether | Loot |
| 3 | Map | Journal | Field kit | Stats | Loot | Interact | Tonic | Signature | Ether | Empty |

## Gear and crafting

Issued gear and keepsakes take no space. Crafting consumes only carried ingredients at Vey or Senn. Only Senn in Rookfast works rooksteel and ivory. Put on the result in Gear. A bow or spear occupies both hands and accepts only its matching accessory.

### Weapon

| Item | Category | Effects | Conditions | Source |
| --- | --- | --- | --- | --- |
| Wayfarer knife | Knives | 2.75 m, +6 HP, -1 attack | — | Issued |
| Training sabre | Sabres | 3 m | Bulwark only | Issued |
| Tempered sabre | Sabres | 3 m, +4 attack | — | 2 ore + 1 hide |
| Rooksteel sabre | Sabres | 3 m, +8 attack, +2 potency | — | Senn only · 3 ore + 1 shell + 1 wax + 1 silk |
| Training chime | Chimes | 7 m | Cantor only | Issued |
| Tempered chime | Chimes | 7 m, +4 attack | — | 2 ore + 1 hide |
| Rooksteel chime | Chimes | 7 m, +8 attack, +2 potency | — | Senn only · 3 ore + 1 shell + 1 wax + 1 silk |
| Training bow | Bows | 10 m | Kestrel only, Two hands | Issued |
| Tempered bow | Bows | 10 m, +4 attack | Two hands | 2 ore + 1 hide |
| Rooksteel bow | Bows | 10 m, +8 attack, +2 potency | Two hands | Senn only · 3 ore + 1 shell + 1 wax + 1 silk |
| Training wand | Wands | 8 m | Cinder only | Issued |
| Tempered wand | Wands | 8 m, +4 attack | — | 2 ore + 1 hide |
| Rooksteel wand | Wands | 8 m, +8 attack, +2 potency | — | Senn only · 3 ore + 1 shell + 1 wax + 1 silk |
| Training dirk | Knives | 3 m | Dancer only | Issued |
| Tempered dirk | Knives | 3 m, +4 attack | — | 2 ore + 1 hide |
| Rooksteel dirk | Knives | 3 m, +8 attack, +2 potency | — | Senn only · 3 ore + 1 shell + 1 wax + 1 silk |
| Training spear | Spears | 4 m | Gleaner only, Two hands | Issued |
| Tempered spear | Spears | 4 m, +4 attack | Two hands | 2 ore + 1 hide |
| Rooksteel spear | Spears | 4 m, +8 attack, +2 potency | Two hands | Senn only · 3 ore + 1 shell + 1 wax + 1 silk |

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
| Watch brigandine | Leather | +6 defense, +16 HP | — | Senn only · 2 shell + 1 fleece + 3 ore |
| Swift surcoat | Cloth | +4 defense, +4 potency, +3 healing | — | Senn only · 2 silk + 1 wax + 2 fleece |

### Feet

| Item | Category | Effects | Conditions | Source |
| --- | --- | --- | --- | --- |
| Fell boots | Footwear | +8 HP | — | 2 hide + 1 ore |
| Marsh sandals | Footwear | +1 field recovery | — | 2 reed + 1 hide |
| Felt gaiters | Footwear | +1 defense, +1 field recovery, +15% status resistance | — | 2 down + 1 hide |
| Plume brogues | Footwear | +8 MP, +4 HP | — | 1 plume + 1 fleece + 1 hide |

### Charm

| Item | Category | Effects | Conditions | Source |
| --- | --- | --- | --- | --- |
| Riverlight charm | Charms | +3 potency, +3 healing | — | 1 wax + 1 quill + 1 silk |
| Carved antler | Charms | +1 attack | — | 1 antler + 1 silk |
| Shell clasp | Charms | +2 defense, +4 HP, +15% status resistance | — | 1 shell + 1 fleece + 1 ore |
| Shepherd’s whorl | Charms | +2 attack, +3 healing | — | 1 curl + 1 plume + 1 silk |
| Sela’s bell pin | Charms | +8 HP | — | Sela |
| Ivory diadem | Charms | +3 attack, +3 potency, +12 HP | — | Senn only · 1 ivory + 1 antler + 1 silk |

### Drinks

| Item | At either forge | Nim charges | Sell for | Use |
| --- | --- | --- | --- | --- |
| Bitterleaf | 2 reed + 1 ore | 10 marks | 8 marks | Adds 25% status resistance for 120s |
| Tonic | 2 reed | 6 marks | 3 marks | Restores 35 HP plus healing. Drinking in combat starts a 15s cooldown. |
| Ether | 1 reed + 1 ore | 8 marks | 6 marks | Restores 24 MP |

## Field rewards

The server rolls each item independently for the whole group. Quest evidence is personal and guaranteed. For starred animals the time below is the wait for the ordinary animal to return. See [rare sightings](../README.md#rare-sightings) and [timed effects](battle.md#timed-effects).

Use G for drop chances and hazards before a pull. Each creature takes extra damage from the element to its left in the cycle and resists the next. All other damage, including regular attacks, stays neutral. A gap of four levels in your favour stops unprovoked attacks.

Fire → Ice → Wind → Earth → Lightning → Water → Fire

| Enemy | Level | HP | Strike | Sense | Affinity | Weak to | Resists | Drops | Respawn |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Tuft hare | 1 | 30 | 4 | passive | Earth | Wind +5% | Lightning −5% | hide 95%, Tonic 8% | 60 s |
| Copperback | 2 | 54 | 7 | sight | Fire | Water +6% | Ice −6% | ore 85%, hide 10% | 60 s |
| Hush moth | 3 | 70 | 10 | sound | Ice | Fire +8% | Wind −8% | silk 100%, Ether 6% | 60 s |
| Salt hen | 4 | 96 | 12 | passive | Earth | Wind +8% | Lightning −8% | down 90%, reed 12% | 60 s |
| Mill kite | 6 | 172 | 18 | sight | Wind | Ice +12% | Earth −12% | quill 85%, down 12% | 60 s |
| Wax eel | 7 | 212 | 21 | sound | Water | Lightning +15% | Fire −15% | wax 90%, Ether 8% · Lamp oil 100% for the request in Glassmere | 65 s |
| Sedge crab | 7 | 174 | 18 | sound | Water | Lightning +14% | Fire −14% | shell 90%, ore 10% · Net float 100% for the request in Rushbank | 60 s |
| Tor ram | 6 | 144 | 16 | sight | Earth | Wind +11% | Lightning −11% | fleece 85%, Bitterleaf 8% | 60 s |
| Giltwing | 5 | 116 | 14 | passive | Fire | Water +9% | Ice −9% | plume 85%, down 10% | 60 s |
| Old Bellwether · Boss | 8 | 259 | 23 | territory | Wind | Ice +15% | Earth −15% | curl 100%, fleece 30%, Bitterleaf 12% | 150 s |
| Hollow Hart · Boss | 5 | 145 | 16 | territory | Lightning | Earth +10% | Water −10% | antler 100%, Ether 15% | 300 s |
| Rime moth | 8 | 207 | 20 | sound | Ice | Fire +15% | Wind −15% | silk 90%, Ether 10% | 60 s |
| Ironback | 8 | 207 | 20 | sight | Fire | Water +15% | Ice −15% | ore 90%, Bitterleaf 8% | 60 s |
| Shroud moth | 10 | 255 | 23 | sound | Ice | Fire +15% | Wind −15% | silk 90%, wax 25% | 60 s |
| Cinderback | 10 | 255 | 23 | sight | Fire | Water +15% | Ice −15% | shell 90%, ore 25% | 60 s |
| Briar hind | 11 | 279 | 25 | territory | Lightning | Earth +15% | Water −15% | antler 85%, fleece 25% | 60 s |
| The White Bough · Boss | 12 | 689 | 31 | territory | Lightning | Earth +15% | Water −15% | ivory 100%, antler 35%, Ether 15% | 300 s |
| Mooncrest hare · ★ Rare | 3 | 70 | 10 | passive | Earth | Wind +5% | Lightning −5% | hide 100%, Bitterleaf 35%, silk 20% | 60 s |
| Lantern moth · ★ Rare | 6 | 144 | 16 | sound | Ice | Fire +8% | Wind −8% | silk 100%, wax 35%, quill 20% | 60 s |

## EXP per courier

Compare the enemy to the highest active job in the [reward circle](battle.md#sharing-a-field) of 12 m at defeat. Each extra member adds 20% of the base before division. Round each share once. The table includes future level differences.

| Enemy relative to company | Base | Solo | Pair | Four | Eight |
| --- | --- | --- | --- | --- | --- |
| −4 or lower | 0 | 0 | 0 | 0 | 0 |
| -3 | 12.5 | 13 | 8 | 5 | 4 |
| -2 | 25 | 25 | 15 | 10 | 8 |
| -1 | 50 | 50 | 30 | 20 | 15 |
| Even | 100 | 100 | 60 | 40 | 30 |
| +1 | 150 | 150 | 90 | 60 | 45 |
| +2 | 200 | 200 | 120 | 80 | 60 |
| +3 | 250 | 250 | 150 | 100 | 75 |
| +4 | 300 | 300 | 180 | 120 | 90 |
| +5 | 350 | 350 | 210 | 140 | 105 |
| +6 | 400 | 400 | 240 | 160 | 120 |
| +7 | 450 | 450 | 270 | 180 | 135 |
| +8 or higher | 500 | 500 | 300 | 200 | 150 |
