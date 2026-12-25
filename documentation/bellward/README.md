# Bellward · The Missing Note

**Signed-in playtest for one to eight friends.** Open [Games](/games) and choose **Bellward · Multiplayer**. You join the same company automatically. Each person needs their own account. The current route includes Larkspire, Linnet Downs, Stillwood, a private room, six jobs and three quests. Use a browser with WebGL 2.

**Everything resets on a server restart.** This includes characters, job training, shortcuts, room contents, pending drops and enemy respawns. Closing the game or refreshing the page keeps your progress while this server process is running.

[Equipment and skills](design/starter-guide.md) · [Design book](design/README.md) · [Regional map](design/sea-of-hours.svg) · [Starter fields to scale](design/foundry-march.svg) · [World guide](world.md) · [Development](expansion-development.md) · [Verification](verification.md) · [Security](security.md) · [Asset credits](../../multiplayer/bellward/ASSETS.md)

![A level-three Bulwark locked onto a tuft hare with Bell Rush bound to 9](LockOn.webp)

[Gear](Gear.webp) · [Stats](Stats.webp) · [Skills](Skills.webp) · [Custom actions](Actions.webp) · [Your room](Room.webp) · [Room extra space](ExtraSpace.webp)

[Nim’s stall](Market.webp) · [Flashfire in Stillwood](Flashfire.webp) · [A copperback strikes](Copperback.webp)

The earlier art study shows the original interface and equipment. The fields and quest route are still recognizable.

[Watch the original 81-second route, including the quest ending](Bellward.mp4) · [Linnet Downs](LinnetDowns.webp) · [Shot-by-shot review](design/art.md#what-the-current-build-achieves) · [Foundry court](Larkspire.webp) · [Two friends in combat](Company.webp) · [Salt Stair from the Downs](SaltStair.webp) · [Stillwood](Stillwood.webp) · [The Hart’s warning](Hart.webp) · [Loot box](LootBox.webp)

## Try the local demo

From the repository root with its Node dependencies installed, run the isolated preview.

```sh
node tests/browser/bellward/preview.cjs
```

Open the printed loopback URL in a WebGL 2 browser. Use a separate browser profile for a second courier on the same computer. Tabs that share a session control the same character and can hit the request limit. This fixture uses synthetic accounts and no site database. Keep it on loopback. Stop it with Ctrl+C.

The same character is available on refresh. After eight seconds without updates a character stops occupying an active seat. The server remembers up to 64 characters with up to eight active at once. Keep the tab visible to stay active. A menu leaves the world running.

**If the connection falters**, wait for the reconnect banner to clear. The browser reads your latest position, pack and balance without repeating an uncertain command. Check your results before trying an action again. Press **K** for the last measured round trip, automatic recovery count and most recent issue on this page. A lost login or graphics context has its own message. See [diagnosing interruptions](expansion-development.md#diagnosing-interruptions) and [how areas load](design/streaming.md).

## Try the market

Speak to Sela with **E** for a 12-mark advance. Walk north to Nim on the left or Daro on the right. Stand within three metres and press **E** to buy supplies or sell from your pack. Kes sells clothing south of Orrin. Select an item, adjust the quantity and confirm the total. Open **I → Market** from anywhere to check your balance and the stall locations.

Try buying two reeds from Nim for six marks. At Vey’s forge, open **I → Craft**, search for ‘reed’ and check **Ready to craft**. Brew a tonic. Keep it for the Downs or sell it for three marks. Gather your own ingredients to turn a profit. All three merchants buy loot and crafted gear. Unequip a piece on every job before selling it. Issued gear and Sela’s pin stay with you.

Wildlife drops items. Sela, Pell and Toll pay for completed work. [Prices and quest rewards](design/craft.md#a-small-company-economy) are playtest values. Marks reset on server restart along with everything else.

## First walk out of town

The people of Larkspire set their clocks by a bronze bell. This morning the clapper struck, the tower shook and nobody heard a thing. Sela needs a courier willing to listen outside the city.

1. **Take the job.** Press **E** by Sela in the brass ring. Each friend accepts separately. Try another appearance under **I → Gear** in town. Orrin, west of Sela, lets you switch jobs under **Jobs**. Each remembers its own experience. Bulwark is a good first choice for a solo trip.
2. **Leave by the north road.** Walk between the stalls and past the tower. Keep going to enter Linnet Downs. The road continues across the field line. Press **M** if you lose your bearings or **C** to face north. The pale keep beyond the lake is Rookfast, a future destination.
3. **Meet Pell and investigate two hares.** Look left along the fence for the kite maker. Use **E** to hear about the torn kite. Choose a hare with a click or **T**, assess it with **G**, press **R** to lock on and hold **W** to approach. Press **F** for automatic attacks or **1** to open with a job ability. A peaceful hare only fights back after a hit. A copperback can spot you and charge. Watch its head, approach from behind or break sight behind a tree.
4. **Prepare for the grove.** Press **E** by a reed bed or exposed ore. A node replenishes for you in 12 seconds. Copperbacks also drop ore. Take two hides and one reed to Vey at the east forge. Choose **I → Craft → Hide coat**. Two ore and another hide temper one weapon. Pick the recipe for your job. **Equip both pieces in Gear.** A new item stays in your pack until you choose it. Two reeds make a tonic. Shared drops take a minute, so friends may want to alternate who takes each hide.
5. **Return to Sela before hunting the Hart.** After two hare defeats she gives the next lead. Follow the north road through the Downs and on to Stillwood. Speak to Anet. Stop running or hold **Shift** when a Hush moth hears you. Fight one for Pell's silk. Keep a way back as you approach the clearing in the north. The Hollow Hart defends it even against a quiet walker.
6. **Watch the antlers.** Twice during the fight the Hart rears, stops taking damage and sounds a note three seconds later. Get more than four metres away before the note sounds. If your swings stopped, use **F** again when the Hart closes. Staying within 12 metres at the defeat keeps you eligible for EXP and loot.
7. **Bring the note home.** A prepared solo Bulwark can win with a coat, tempered sabre, well-timed guards and a tonic. Retreat or bring a friend if needed. Defeat returns you to Larkspire at full health with EXP intact. On success, return one silk to Pell to fly the red kite and receive two tonics and four pack spaces. Report to Sela for a bell pin. Equip it in **Gear → Charm** for eight extra HP. Any job can wear it. Look up at the tower.

The Ossa ferry, Salt Stair and Glassmere trail are closed. A damaged quay, washed-out crossing and flooded trail mark those boundaries. Their map entries explain what happened. Travel ends here for this build.

### A beat ahead · optional survey

Find Toll on his rounds just west of the tower. He saw the shadow of the bell move before the bell swung. Look for the three brass vanes on **M**. Use **E** beside each one and check **I → Journal** for the readings. You can start at a vane, visit in any order and read the clues with sound off. Each friend has to sound each vane personally.

- Look west from the broken bridge in the Downs. You can see the [sails of Salt Stair](SaltStair.webp) turning across the cut.
- Follow the eastern shore below the copperback’s ore shelf. Watch which way the sentry is facing.
- In Stillwood follow the edge of the clearing beyond the Hart and search west of the drowned trail. It is possible to make the trip at level one without a fight.

Return to Toll for a worn dispatch case that adds four pack spaces and provides one hide for crafting. Each courier can earn it once. The survey opens no new crossing and can be finished before or after Sela’s investigation.

## Controls

| Input | Use |
| --- | --- |
| WASD or arrows | Move relative to the camera. While locked on, W closes the gap, S backs away and A/D strafe. Hold Shift to walk quietly. |
| Drag the world, or J / L and U / O | Orbit and change elevation. |
| Wheel or − / + | Zoom out or in. C restores the initial north-facing view. |
| Click a creature, T / Shift+T | Select a visible creature within 24 m, or cycle forward / backward. Keep your lock as the target changes. |
| R / G | Toggle continuous lock-on / assess level, senses and possible rewards without pulling. |
| E | Talk, trade, gather, enter your room or sound a vane within three metres. Roads also cross automatically when you walk along them. |
| F | Start or stop attacking. Select another foe in reach and press F to switch attacks. |
| 1–9, 0 | Use the action in that slot or assign an empty slot. Set 1 starts with your job ability on 1 and a tonic on 2. |
| [ / ] | Switch between the three ten-key sets for the current job. |
| P / Z | Show numerical stats / toggle full screen. If unavailable, Z hides the site controls. |
| I / B / M | Open the field kit, loot box or current field map. The map arrow points along the camera heading. |
| K | Controls, reduced detail, automatic resolution, reduced motion, sensitivity, inverted vertical drag and sound levels. |
| V or the speaker | Start or mute field sound. It starts off. Try it before returning to Sela with the note. |
| H / Escape | Toggle the interface / close a menu or clear lock and explicit selection. Releasing a lock leaves attacks running. |

Touch controls include a movement stick, drag orbit, pinch zoom, a walk toggle, targeting and a camera reset. Tap the text below a creature's HP to assess it. The bottom right company line opens the journal and party roster. The desktop view is the main test target.

## Gear, skills and shortcuts

Open **I → Gear**, pick a slot and check the stat changes before equipping. You can switch between issued and crafted weapons out of combat. A weapon that needs two hands puts away incompatible off-hand gear. Your outfit, skill path, experience and three action sets belong to the current job. Try **P** for the breakdown by job level, gear and passive traits.

Each job starts with one signature. Choose which branch to train first at **Orrin → Skills**. One passive and one active unlock at levels 2 and 3. The other branch follows at 4 and 5. Switching the order is free and clears shortcuts to newly locked skills. Select a learned skill, a key and the highlighted action. You can also start in **I → Actions**, choose a set, select any slot and assign or clear it. Changing sets never resets a cooldown. See the [starter tables](design/starter-guide.md) for all six trees, equipment categories and recipes.

## Pack and personal room

Each unit uses one space, including worn crafted gear. Issued pieces and Sela's pin take no space. You start with **20** spaces and can reach **28** with Toll and Pell. A full pack sends new items to your **240-space** room. Only the contents of your pack are available for use and crafting.

Follow the road south from Sela to the **blue door of the Bell & Reed**. Press **E** to enter. Open **I → Storage** or use the chest. You can store and withdraw one item or a fitted stack. Remove equipped pieces first. Storing gear also removes it from other jobs' outfits. Use the door or **Leave room** to return to the city. Friends can see that you are home, but each room and chest is private.

**If both fill, each additional item has its own 24 hours in room extra space.** The field warning shows the next expiry. Click it to open Storage. At home, free space, then choose **to pack** or **to room**. The oldest units of that item move first. If needed, you can discard one carried material or tonic with a second confirmation. The countdown continues while you are away. Items still in extra space at their deadlines are discarded permanently. Later items keep their own time.

## Fighting together

| Job | Weapon | Reach | Default ability on 1 |
| --- | --- | ---: | --- |
| Bulwark | Sabre | 3 m | Hold Fast pulls focus and absorbs six damage per hit for six seconds |
| Cantor | Chime | 7 m | Refrain restores 24 HP to allies within nine metres, including the singer. It can heal without starting a fight. |
| Kestrel | Bow | 10 m | Pinion deals 22 damage and roots the foe for four seconds |
| Cinder | Wand | 8 m | Flashfire splashes 14 damage onto other foes within five metres of the target, including peaceful wildlife |
| Dancer | Dirk | 3 m | Quickstep doubles attack speed for six seconds |
| Gleaner | Spear | 4 m | Red Harvest draws up to 18 HP from a foe |

The six signatures recharge in nine seconds. Other skills have individual timers. Abilities share a 1.25-second pause. Land two different friends' abilities on the same foe within three seconds to trigger **Resonance** for 12 bonus damage. Use a Bulwark to take attention after a ranged pull. With friends online, **G** reports who is currently within EXP and loot range of the selected creature. Check again after it moves. Normal swings take 1.5 seconds. Moving out of reach stops your swings. The creature can continue to pursue.

All friends belong to one company and can split up. **At defeat**, every active friend in the same field within **12 metres of the enemy** gets eligible quest credit and EXP, including a healer or someone gathering. The highest **active job level** in that group sets the EXP rate. Equal or higher foes give 100%, one level lower gives 65%, two lower gives 25%, and three or more lower gives zero. Add 16% of the adjusted pool per extra member, divide by the group size and round to the nearest whole point. A hare pays 12 solo at level one, 7 each for a level-one pair, or 5 each if one of the pair is level two. Everyone still qualifies for drops and relevant evidence.

Each job reaches levels 2–5 at **240, 640, 1,300 and 2,400 total EXP**. Each level adds eight HP and one point of attack power. Enemies return after 35 seconds for a hare, 45 for a copperback, 55 for a moth and five minutes for the Hollow Hart.

### The loot box

- **If you are the only player nearby**, each drop is delivered immediately, using the room if necessary.
- **With two or more players nearby**, each item has a numbered lot and a full minute. Press **B**. Choose one final roll from 1 to 100 or pass. You can also wait. A later defeat adds entries with their own clocks and eligible friends. The box opens at the earliest item you can still decide on. From that row, **Tab** once for Roll or twice for Pass, then press **Enter**.
- **At expiry** the highest roll wins. Tied leaders draw at random. With no roll, the game draws among everyone who did not pass, including anyone who stayed silent. If everyone passed, the item goes unclaimed. One copy is awarded exactly once.
- **Leaving the field** keeps an existing claim. Joining the fight after a defeat gives no claim on its drops. Check recent results under Loot. A silent, disconnected friend can still win. With everyone offline the server applies expired results on the next update, as long as the same process is still running.

The [worked example](design/loot.md#a-worked-trip) follows two overlapping hunts with changing eligibility. Trading, durable saves, advanced jobs, the full city and travel beyond the three fields remain future work.
