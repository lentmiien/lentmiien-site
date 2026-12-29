# Bellward · The Missing Note

**Signed-in playtest for one to eight friends.** Open [Games](/games) and choose **Bellward · Multiplayer**. You join the same company automatically. Each person needs their own account. Explore two settlements, eight open-country fields and a monster nest, take twelve one-time requests and two repeatable errands, train six jobs to level ten and keep your supplies in a private room. Use a browser with WebGL 2.

**Progress saves automatically on your signed-in account.** Come back after an update with the same courier, jobs, shortcuts, quests, marks, inventory and room. The world also remembers pending loot, wounded monsters and enemy respawn times. A sudden interruption may take you back a few steps. A fight in progress ends on a server restart. If you see a maintenance notice, reload after the world reopens.

[Equipment and skills](design/starter-guide.md) · [Design book](design/README.md) · [World atlas](../../multiplayer/bellward/assets/sea-of-hours.svg) · [Regional map](design/sea-of-hours.svg) · [Starter fields to scale](design/foundry-march.svg) · [Salt Stair and Glassmere](design/two-roads.svg) · [North road to scale](design/south-gate.svg) · [World guide](world.md) · [Development](expansion-development.md) · [Verification](verification.md) · [Security](security.md) · [Asset credits](../../multiplayer/bellward/ASSETS.md)

![A courier on the paved road through Crownmead, with the three spires of Rookfast above the gate.](Crownmead.webp)

[Enter Rookfast](#swift-court) · [Hunt the White Bough](#thornhush) · [Walk to the gate](#the-north-road-to-rookfast) · [The view from Oakfold Rise](OakfoldRise.webp) · [Fighting Old Bellwether](Bellwether.webp)

[First pines](FirstPines.webp) · [Active quests](Journal.webp) · [Helping a friend](Companions.webp) · [All eight couriers](GlassmereCompany.webp) · [The western crossing](ReturnWind.webp) · [Two roads out of the March](#two-roads-out-of-the-march) · [Mill kite](MillKite.webp) · [Locking onto a hare](LockOn.webp)

[Gear](Gear.webp) · [Stats](Stats.webp) · [Skills](Skills.webp) · [Custom actions](Actions.webp) · [Your room](Room.webp) · [Room extra space](ExtraSpace.webp)

[Nim’s stall](Market.webp) · [Flashfire in Stillwood](Flashfire.webp) · [A copperback strikes](Copperback.webp)

The following film and stills are an archive of the original art study. They predate the current interface and placed a distant keep in the Downs. Use [the current Downs](DownsToday.webp) and [the Glassmere reveal](FirstSpires.webp) for today’s route.

[Watch the original 81-second route, including the quest ending](Bellward.mp4) · [Linnet Downs](LinnetDowns.webp) · [Shot-by-shot review](design/art.md#what-the-current-build-achieves) · [Foundry court](Larkspire.webp) · [Two friends in combat](Company.webp) · [Salt Stair from the Downs](SaltStair.webp) · [Stillwood](Stillwood.webp) · [The Hart’s warning](Hart.webp) · [Loot box](LootBox.webp)

## Try the local demo

From the repository root with its Node dependencies installed, run the isolated preview.

```sh
node tests/browser/bellward/preview.cjs
```

Open the printed loopback URL in a WebGL 2 browser. Use a separate browser profile for a second courier on the same computer. Tabs that share a session control the same character and can hit the request limit. This fixture uses synthetic accounts and an isolated memory store. Stopping the preview clears it. Keep it on loopback. Stop it with Ctrl+C.

The same character is available on refresh. After eight seconds without updates a character stops occupying an active seat. The server remembers up to 64 characters with up to eight active at once. Keep the tab visible to stay active. A menu leaves the world running.

**If the connection falters**, wait for the reconnect banner to clear. The browser reads your latest position, pack and balance without repeating an uncertain command. Check your results before trying an action again. Press **K** for the last measured round trip, automatic recovery count and most recent issue on this page. A lost login or graphics context has its own message. See [diagnosing interruptions](expansion-development.md#diagnosing-interruptions) and [how areas load](design/streaming.md).

### Playtest admin

Open **Games → Bellward playtest admin** at [/bellward/admin](/bellward/admin). The [desk](PlaytestAdmin.webp) lists everyone who has joined, including offline couriers. Search by name or courier number. **You** marks the courier on your account. The desk uses no seat. You can keep Bellward open in a second window to watch a change arrive.

- **Raise level** grants just enough EXP for the selected level on the current job. HP, MP and skills advance as usual. Equipment, other jobs and quests stay as they were. Return to **Skills** to bind new arts.
- Open **Items, marks and character controls** to give an item or add marks. A gift fills the pack first, then the chest. If it won’t fit, the whole gift is refused. Gear stays unique. Issued pieces are already available. Giving Sela’s pin leaves her investigation unchanged.
- **Restart courier** asks for confirmation. It clears that courier’s name, training, stories, items, marks, room, return point and outstanding loot claims. They start again by Sela with the same courier number. Friends keep playing.
- **Save and pause** saves the company and disconnects everyone. Wait for **Maintenance · Play closed** and check the save time before updating the server. The desk still works while paused. Choose **Reopen Bellward** after the update and have players reload. Loot and extra-space deadlines keep running.

In the loopback fixture only, append `--admin` to the preview command and visit `/games` on that origin.

For a quick balance check, raise two Bulwarks to level five and hunt the Hollow Hart. Both should see 60 EXP if they stay in range. To compare awareness, try passing a copperback as a level-five Bulwark, then at six. See the [playtest cards](design/roadmap.md#blind-playtest-cards) for trips that leave the solution up to the players.

### Back up or restore a company

Choose **Save and pause** on the [admin page](/bellward/admin). The [World backup panel](Backups.webp) appears once play is closed. Both tools require maintenance and the corresponding administrator permissions.

1. Choose **Download backup ZIP** and keep the original file private. It contains account IDs and every courier’s saved progress, including offline players, room storage, shortcuts, quests, pending loot and monster timers.
2. To roll back, first download the current save so you can undo the change. Select a trusted, unmodified Bellward ZIP from the same site and a compatible game version. Choose **Restore backup…** and confirm the filename and save number. **This replaces the whole company.** Any progress since that backup will be lost.
3. Check the restored roster while play is still closed. If someone edits the save while you are choosing a file, review the updated roster and select the file again. After an interrupted restore, refresh and check the last save before retrying.
4. Choose **Reopen Bellward** when ready. Everyone must reload. Loot, recovery and respawn deadlines still use their original times. A backup does not rewind the clock or restore an active fight.

## Try the market

Speak to Sela with **E** for a 12-mark advance. Walk north to Nim on the left or Daro on the right. Stand within three metres and press **E** to buy supplies or sell from your pack. Kes sells clothing south of Orrin. Select an item, adjust the quantity and confirm the total. Open **I → Market** from anywhere to check your balance and the stall locations.

Try buying two reeds from Nim for six marks. At Vey’s forge, open **I → Craft**, search for ‘reed’ and check **Ready to craft**. Brew a tonic. Keep it for the Downs or sell it for three marks. Gather your own ingredients to turn a profit. All six merchants buy loot and crafted gear. Unequip a piece on every job before selling it. Issued gear and Sela’s pin stay with you.

Wildlife drops items. Sela, Pell, Toll, Iven, Una, Jori, Nessa’s watch, Hal and the court in Rookfast pay for one-time work. Miri and Anet also pay for small errands. [Prices and quest rewards](design/craft.md#a-small-company-economy) are playtest values.

## Following a request

**I → Journal** or **8** on the first set lists only requests you have accepted and still need to finish. Talk to the person offering the work to begin. The field reminder favours a step you can take nearby. Hand in the work to clear it. Named story rewards are once per courier, even after switching jobs. The **Company** button above the bottom right edge opens recent messages and the roster.

Two neighbours offer small errands. Talk to them again after payment for a fresh assignment.

- **Paper windows** starts with Miri in Larkspire. Cut two fresh reeds in **Linnet Downs**, then bring her two reeds for four marks.
- **The quiet trail** starts with Anet at the south end of **Stillwood**. Help defeat one Hush moth there and return for three marks. You can keep the silk.

## First walk out of town

The people of Larkspire set their clocks by a bronze bell. This morning the clapper struck, the tower shook and nobody heard a thing. Sela needs a courier willing to listen outside the city.

1. **Take the job.** Press **E** by Sela in the brass ring. Each friend accepts separately. Try another appearance under **I → Gear** in town. Orrin, west of Sela, lets you switch jobs. [Compare each job’s MP and opening move](Jobs.webp) in **Jobs**. Each remembers its own experience. Bulwark is a good first choice for a solo trip.
2. **Leave by the north road.** Walk between the stalls and past the tower. Keep going to enter Linnet Downs. The road continues across the field line. Press **M** if you lose your bearings or **C** to face north. Look west for the mills and north for the first trees. You’ll see Rookfast after you’ve crossed Stillwood’s causeway.
3. **Meet Pell and investigate two hares.** Look left along the fence for the kite maker. Use **E** to hear about the torn kite. Choose a hare with a click or **T**, assess it with **G**, press **F** to lock on and ready your attacks, then hold **W** to approach. To open with a job ability instead, use **R** to lock on and **1** once you’re in reach. A peaceful hare only fights back after a hit. A copperback can spot you and charge. Watch its head, approach from behind or break sight behind a tree.
4. **Prepare for the grove.** Press **E** by a reed bed or exposed ore. A node replenishes for you in 12 seconds. Copperbacks also drop ore. Take two hides and one reed to Vey at the east forge. Choose **I → Craft → Hide coat**. Two ore and another hide temper one weapon. Pick the recipe for your job. **Equip both pieces in Gear.** A new item stays in your pack until you choose it. Two reeds make a tonic. Shared drops take a minute, so friends may want to alternate who takes each hide.
5. **Return to Sela before hunting the Hart.** After two hare defeats she gives the next lead. Follow the north road through the Downs and Oakfold Rise to Stillwood. Speak to Anet. Stop running or hold **Shift** when a Hush moth hears you. Fight one for Pell's silk. Keep a way back as you approach the clearing in the north. The Hollow Hart defends it even against a quiet walker.
6. **Watch the antlers.** Twice during the fight the Hart rears, stops taking damage and sounds a note three seconds later. Get more than four metres away before the note sounds. If you’re still attacking, your swings resume as soon as the Hart is back in reach. Staying within 12 metres at the defeat keeps you eligible for EXP and loot.
7. **Bring the note home.** A prepared solo Bulwark can win with a coat, tempered sabre, well-timed guards and a tonic. Retreat or bring a friend if needed. Defeat returns you to your private room at full HP and MP with EXP intact. On success, return one silk to Pell to fly the red kite and receive two tonics and four pack spaces. Report to Sela for a bell pin. Equip it in **Gear → Charm** for eight extra HP. Any job can wear it. Look up at the tower.

The Ossa ferry is still under repair. Both the western bridge in the Downs and the northern causeway in Stillwood are open from the start.

### Oakfold Rise

The oaks along the northern fence of the Downs mark the beginning of a long uphill pasture. Follow the track past **Orla’s sheepfold**. Look for [her tied bell](Orla.webp) and the trough by the wall. There are reeds and ore off the road. Hares and copperbacks range among the oaks. As the pines close in, listen for moths. A strand of silk from the Rise suits Pell, though Anet needs help on the other side of the treeline.

### A beat ahead · optional survey

Speak to Toll on his rounds just west of the tower **before** taking readings. He saw the shadow of the bell move before the bell swung. Look for three brass vanes on **M**. Use **E** beside each one and check **I → Journal** for the readings. Visit in any order and read the clues with sound off. Each friend has to sound each vane personally.

- Look just south of the western bridge in the Downs. You can see the sails of Salt Stair turning across the cut.
- Follow the eastern shore below the copperback’s ore shelf. Watch which way the sentry is facing.
- In Stillwood follow the edge of the clearing beyond the Hart and search west of the causeway. It is possible to make the trip at level one without a fight.

Return to Toll for a worn dispatch case that adds four pack spaces and provides one hide for crafting. Each courier can earn it once. The survey opens no new crossing and can be finished before or after Sela’s investigation.

## Two roads out of the March

Choose either road, even if your friends are still investigating the bell. **M** shows the local landmarks. **I → Journal** keeps each request separate. The levels below describe the wildlife. You can scout both places on your first day.

### Salt Stair · The return wind

Follow the cart track west across **Linnet Downs** to the turning sails. Cross the rope bridge and speak to **Iven**. His freight cradle just flew uphill with nobody at the winch.

1. Find **Fen** south of the mills and press **E** beside the counterweight. Peaceful level-four Salt hens forage among the pans. Two down and a hide make **Felt gaiters** at Vey’s forge for extra defence, recovery and 15% status resistance.
2. Test the **cradle lift** in the northwest. Level-six Mill kites watch the direct road. Use **G** to check their senses, watch which way they face and use the mills for cover. A low-level courier can skirt the southern edge, pass below the fences and turn north along the western rim. If you hunt the first kite, fall back toward Iven before resting. It can return before you’ve healed.
3. Finish the repair out of combat for **40 marks**. Use the lift again to ride straight back to the Salt vane in the Downs. Each courier earns their own shortcut. The bridge always works in both directions.

### Glassmere · Two lights upstream

![A Wax eel on the wet grass beyond Una’s causeway, with reed beds and a misty shore behind it](LampShore.webp)

Slip around the **east side of the Hollow Hart’s clearing** in Stillwood and head north over the planks. **Una** waits left of the south road. Her father’s lamps used to mark the river mouth. Rill, on the far west bank, insists the posts haven’t moved.

1. Speak to Una **before** hunting a level-seven Wax eel. Hold **Shift** to walk quietly. Take on just one, close to the south road. Bring a friend or a trained job, good gear and a tonic.
2. Stay within **12 m** when it falls. Every nearby courier who took the request gets oil for both lamps immediately. The wax is a separate drop. You can pass on it and still finish.
3. Use **E** by the **east** and **north** lamps in either order. Look at [the reflections](NorthLight.webp), then return to Una for **56 marks**. Head south over the causeway to Stillwood. Check the clearing on the way back. The Hart can return during a long outing, so keep the eastern detour in mind.
4. Take **one wax, one Mill kite quill and one moth silk** to Vey for a **Riverlight charm**. It adds three potency and three healing. Swap back to Sela’s pin when you need more HP.

If you’ve finished both requests and returned the three readings, visit **Toll** again. He has a theory about what connects the two roads.

## The north road to Rookfast

Look north from **Glassmere**. The three spires belong to one keep. The [Seven Arches](SevenArches.webp) run east across the water behind its south wall. Follow the path past Una’s north lamp, through **Rushbank** and **Brasswind Scar** to **Crownmead**. A careful level-one courier can get to the gate without fighting. Take the east side of the Hart’s clearing on the way home, too.

![The first glimpse of the keep from the south end of Glassmere](FirstSpires.webp)

**M → World atlas → North road** fits the route from Larkspire to Rookfast. **Find me** centres on your position. Drag, use the arrow keys, pinch, scroll or press + and −. The readout gives the straight-line distance to the gate. Amber roads are open. Faint diamonds and distant settlements are plans. Go back to **Field map** to find people, gathering spots and wildlife.

- **A net cast uphill** starts with Jori by the [drying racks on the left](Rushbank.webp) in southern Rushbank. Help defeat one level-seven [Sedge crab](SedgeCrab.webp) within 12 m, take the float to the east drawnet and return for **42 marks and an Ether**. The shell has its own roll. Walk quietly around the crabs and eels.
- **Yesterday’s echo** starts with Nessa on the right near the south end of Brasswind Scar. Leave the track eastward at the north end of the low wall. Ring the [watch bell](WatchBell.webp) and tell [Guard Aven](GuardAven.webp) at the far end of Crownmead for **36 marks**. You can pass through the arch with or without a message for Aven.
- **The ninth bell** starts with Hal at the west stall in Crownmead. Return south to the high ground west of the road in Brasswind Scar. Bring friends to fight level-eight **Old Bellwether**. He braces twice. Step more than **5 m** away before each strike, then get back within **12 m** before he falls. Return to Hal for **72 marks and a fleece**. He always drops a horn curl. Fleece and Bitterleaf each have their own chance.

Vey in Larkspire and Senn in Rookfast can both make **Plume brogues** from plume, fleece and hide, a **Shell clasp** from shell, fleece and ore, and a **Shepherd’s whorl** from curl, plume and silk. Look for Giltwings near the drovers for plumes and Tor rams on the ridge for extra fleece. See the [field notes and recipes](design/rookfast.md).

## Swift Court

Walk north through the open arch beside **Guard Aven**. The road behind you leads back to Crownmead. Open **M** for the streets and each resident’s current position. See the [city, chamber and nest map](design/west-watch.svg).

- **Sleep at the Swift & Crown.** Turn left just inside the gate. Look for the blue door south of Wren. Press **E** to enter your room and set Rookfast as your new home.
- **Restock along the west arcade.** Go north past Lio for drinks and wax, Fara for silk, hide and fleece, then Meret for ore, bucklers and boots. Captain Ren patrols between the arcade and the keep. Stand near Ren to change jobs or training paths.
- **Find Senn at the northwest forge.** Open **I → Craft**. Both forges offer 24 shared recipes. Rookfast adds nine, including a rooksteel weapon for each job. Bring **three ore, one shell, one wax and one silk** for yours. Look for Sedge crabs in Rushbank for shell. Check **Gear** to equip it.
- **Meet the court.** Turn right at the keep’s south face. Press **E** at the brass doors to enter the audience chamber. The same doors lead out. The hall is shared, so you can meet friends here.

![Regent Elin and the court under the rose window in Rookfast](SwiftCourt.webp)

**An empty spire** starts with Regent Elin, under the rose window. Find Tavia in the north orchard, then bring the news back for **36 marks**. For **Count backwards**, speak to Archivist Vale on the right, seek out the Bellfounder west of the orchard and report back for **38 marks**. Both requests work at any level.

## Thornhush

**The west watch** starts with Marshal Io on the left of the audience chamber. Bring an active job of **level 8 or higher**. Return to Stillwood and follow the west trail halfway along the north road. Help defeat both the level-eight Rime moth and Ironback, in either order. Report for **80 marks**, then talk to Io again to accept **A call in the thorns**. Check **8** for your next step. Each friend accepts their own request.

![The White Bough under the pines in the west of Thornhush](WhiteBough.webp)

Follow the trail under the thorn arch into **Thornhush**. You can enter without taking the hunt. Bring two well-equipped level-ten jobs, tonics and Ether. The way out is east. The entry lane gives you room to pick your first target.

1. Walk quietly around Shroud moths. Watch the Cinderbacks’ facing. Briar hinds defend their clearings even if you walk. Fight in pairs and watch for returning patrols behind you.
2. **Clear both flanks** before pulling the level-twelve White Bough. Each bell calls the surviving Briar hind and Shroud moth stationed beside the stag. They can return after a minute. Save MP for your abilities. The stag absorbs ten damage from a normal swing and breaks roots after one second. Earth attacks have an advantage.
3. Back out **past 5.5 m** before each of the three [gold rings](BoughRing.webp) sounds. Keep the eastern lane open and move together for heals. A hit also weakens normal attacks. The stag strikes faster after each bell, so save a guard or a taunt for the last rush.
4. Stay within **12 m** when it falls. Everyone in range with the hunt gets credit. The ivory always drops. There’s a separate 35% chance of an antler. If you still need an antler, hunt a Briar hind or the Hollow Hart. Bring ivory, antler and silk to Senn for the **Ivory diadem**. Return to Io for **180 marks**.

See the [court and nest field notes](design/swift-court.md) for armour recipes and encounter details.

## Controls

| Input | Use |
| --- | --- |
| WASD or arrows | Move relative to the camera. While locked on, W closes the gap, S backs away and A/D strafe. Hold Shift to walk quietly. |
| Drag the world, or J / L and U / O | Orbit and change elevation. |
| Wheel or − / + | Zoom out or in. C restores the initial north-facing view. |
| Click a creature, T / Shift+T | Select a visible creature within 24 m, or cycle forward / backward. Keep your lock as the target changes. |
| R / G | Toggle continuous lock-on / assess level, senses, elemental matchups and possible rewards without pulling. |
| E | Talk, trade, gather, enter your room or the castle, sound a vane or operate a mechanism within three metres. Roads also cross automatically when you walk along them. |
| F | Lock on and ready attacks against a visible foe within 24 m. Press F again on the same foe to stop attacking and release the camera. Choose another foe first to switch targets. |
| 1–9, 0 | Use the action in that slot or assign an empty slot. Set 1 starts with your job ability on 1 and a tonic on 2, Journal on 8 and Ether on 9. |
| [ / ] | Switch between the three ten-key sets for the current job. |
| P / Z | Show numerical stats / toggle full screen. If unavailable, Z hides the site controls. |
| I / B / M | Open the field kit, loot box or current field map. The map arrow points along the camera heading. Choose **World atlas** for the whole coast. |
| K | Controls, reduced detail, automatic resolution, reduced motion, sensitivity, inverted vertical drag and sound levels. |
| V or the speaker | Start or mute field sound. It starts off. Try it before returning to Sela with the note. |
| H / Escape | Toggle the interface / close a menu or clear lock and explicit selection. Releasing a lock leaves attacks running. |

Touch controls include a movement stick, drag orbit, pinch zoom, a walk toggle, targeting and a camera reset. Tap the text below a creature's HP to assess it. Friends in your field appear above your own HP and MP. Low HP stands out in red. Tap **Company** to see even friends who have gone ahead. Each room stays private. The desktop view is the main test target.

## Gear, skills and shortcuts

Try **I → Gear → Appearance** in Larkspire or Rookfast. [Ember lynx](EmberLynx.webp) has copper fur, jade eyes and tall pointed ears. [Dusk lynx](DuskLynx.webp) has amber eyes, wider ears and a fuller tail. Press **H** to hide the interface and drag the camera around your courier. Run a few steps to see the tail sweep back. The look stays with you through job changes and has no effect on stats, reach or collision.

Open **I → Gear**, pick a slot and check the stat changes before equipping. You can switch between issued and crafted weapons out of combat. A weapon that needs two hands puts away incompatible off-hand gear. Your outfit, skill path, experience and three action sets belong to the current job. Try **P** for the breakdown by job level, gear and passive traits.

Each job starts with one signature. Choose which branch to train first in **Skills** near Orrin or Captain Ren. One passive and one active unlock at levels 2 and 3. The other branch follows at 4 and 5. Switching the order is free and clears shortcuts to newly locked skills. Select a learned skill, a key and the highlighted action. You can also start in **I → Actions**, choose a set, select any slot and assign or clear it. Changing sets never resets a cooldown. See the [starter tables](design/starter-guide.md) for all six trees, equipment categories and recipes.

Scroll below the two branches in **Skills** for two courier techniques. Each job learns them independently. Assign a key before you head out.

- **Level 6 · Updraft** costs 8 MP, deals 24 base Wind damage and gives a friend six seconds to trigger Resonance. Watch the countdown on the foe. Recharges in 18 seconds.
- **Level 7 · Lampguard** costs 14 MP. It heals you and nearby friends within six metres for 14 HP plus healing and absorbs five damage per hit for four seconds. You can cast it without a target. Recharges in 32 seconds.

Below Lampguard, [job mastery](Mastery.webp) completes the tree. **Every job unlocks one skill at each level.** The level 8 and 9 passives apply automatically. At level 10, select the combat skill in **I → Skills**, pick a key and confirm the highlighted action. Existing high-level jobs already know these skills. Your current shortcuts stay in place.

| Job | Level 8 | Level 9 | Level 10 |
| --- | --- | --- | --- |
| Bulwark | Tempered hide · +1 defense | Watchman’s breath · +5 MP | **Citadel** draws the foe and guards nearby allies. |
| Cantor | Perfect pitch · +3 healing | Deep lungs · +6 MP | **High Chorus** hits a foe and heals nearby allies. |
| Kestrel | Steady draw · +1 attack | Hawkeye · +0.5 m reach | **Gale Arrow** pins a foe and opens six seconds of Resonance. |
| Cinder | Banked coals · +5 MP | White heat · +2 potency | **Starfall** scorches the target and nearby foes. |
| Dancer | Light feet · +1 defense | Keen edge · +1 attack | **Blade Reel** cuts a foe and speeds up nearby allies’ attacks. |
| Gleaner | Field rest · +1 HP per field recovery | Rich soil · +2 potency | **Deep Furrow** roots a foe and drains HP. |

[![Citadel, High Chorus and Gale Arrow above Starfall, Blade Reel and Deep Furrow in Thornhush](MasteryArts.webp)](MasteryArts.webp)

## Pack and personal room

Each unit uses one space, including worn crafted gear. Issued pieces and Sela's pin take no space. You start with **20** spaces and can reach **28** with Toll and Pell. A full pack sends new items to your **240-space** room. Only the contents of your pack are available for use and crafting.

Follow the road south from Sela to the **blue door of the Bell & Reed**. Press **E** to enter. **After defeat you wake in your room at the last inn you entered.** Larkspire is your first home. Enter the Swift & Crown in Rookfast to move there, or the Bell & Reed to move back. Walking through a settlement keeps your old return point. The same chest travels with you. Check **Storage** to see where you’ll wake.

Open **I → Storage** or use the chest. You can store and withdraw one item or a fitted stack. Remove equipped pieces first. Storing gear also removes it from other jobs' outfits. Use the door or **Leave room** to step outside that inn. Friends can see that you are home, but each room and chest is private.

[**Choose a name**](Rename.webp) in Storage while in your room. Enter up to 16 characters starting with a letter. You can include digits, spaces, hyphens, apostrophes and ・. Change it as often as you like. Your name appears to friends alongside your courier number, so two friends can use the same name. Your name stays with your save.

**If both fill, each additional item has its own 24 hours in room extra space.** The field warning shows the next expiry. Click it to open Storage. At home, free space, then choose **to pack** or **to room**. The oldest units of that item move first. If needed, you can discard one carried material, tonic or Ether with a second confirmation. The countdown continues while you are away. Items still in extra space at their deadlines are discarded permanently. Later items keep their own time.

## Fighting together

![Lampguard heals a Cinder and a Kestrel as a Mill kite closes. The Kestrel’s Updraft leaves six seconds for Resonance.](Lampguard.webp)

| Job | Weapon | Reach | MP | Default ability on 1 |
| --- | --- | ---: | ---: | --- |
| Bulwark | Sabre | 3 m | 6 | Hold Fast pulls focus and absorbs six damage per hit for six seconds |
| Cantor | Chime | 7 m | 10 | Refrain restores 24 HP to allies within nine metres, including the singer. It can heal without starting a fight. |
| Kestrel | Bow | 10 m | 6 | Pinion deals 22 damage and roots the foe for four seconds |
| Cinder | Wand | 8 m | 8 | Flashfire splashes 14 damage onto other foes within five metres of the target, including peaceful wildlife |
| Dancer | Dirk | 3 m | 6 | Quickstep doubles attack speed for six seconds |
| Gleaner | Spear | 4 m | 7 | Red Harvest draws up to 18 HP from a foe |

**Basic attacks are free.** Abilities cost 4–16 MP. Your MP returns by two every two seconds outside combat, or eight in either town, in the audience chamber and at home. **Ether** restores up to 24 MP even in battle. Buy one from Nim or Lio for eight marks or combine a reed and an ore at either forge. Drink from the pack or press **9** on a default action set.

**G** shows the creature’s element and two matchups. Each element beats the next in the circle **Fire → Ice → Wind → Earth → Lightning → Water → Fire**. A Hush moth [takes 8% more from Fire](Weakness.webp) and 8% less from Wind. A Wax eel takes 15% more from Lightning and 15% less from Fire. Look for ↑ and ↓ beside the damage. Neutral attacks work normally everywhere. See [the field guide](design/starter-guide.md) for every ability and creature.

The six signatures recharge in nine seconds. Other skills have individual timers. Abilities share a 1.25-second pause. Follow a friend’s offensive ability with one of your own on the same foe for **Resonance** and 12 bonus damage. You have three seconds, or six if your friend opened with Updraft or Gale Arrow. Use a Bulwark to take attention after a ranged pull. With friends online, **G** reports who is currently within EXP and loot range of the selected creature. Check again after it moves. Normal swings take 1.5 seconds. Stepping out of reach or behind cover pauses your swings. They resume automatically with a clear line and enough reach. Moving more than 24 m away cancels the attack.

**Watch who the foe is fighting.** Its target panel can change from a friend’s number to “Fighting you” when you take a clear lead in recent damage. A Bulwark’s taunt takes priority for **four seconds**. A pursuer gets up to **6.6 m/s** after a short start. You run at **6 m/s**. Cover, roots, a well-timed rescue or a field exit can give you room.

**A Tonic used in combat starts a 15-second wait** before another one. The action bar and pack count down together. You can still use Ether and healing skills. Cancelling swings while your friend holds attention leaves you in combat if the foe remembers your damage.

**Stopping your attacks won’t end a pursuit.** Open a gap of more than **28 m** or leave the field. A pursuer first looks for another recent attacker in range, then an engaged courier within **12 m**. If its target fell, even a nearby healer can inherit the fight. With nobody eligible it walks home. Wounded enemies recover a fifth of their maximum HP every **30 seconds**, rounded up, until full. A fresh engagement interrupts recovery.

At defeat, every active friend in the same field **within 12 metres of the enemy** qualifies for EXP, drops and applicable quest credit. This includes nearby healers. The highest current job in that group sets the base award. Equal levels give 100 EXP. Add 50 per higher enemy level up to 500. Halve for each lower enemy level, dropping a base below ten to zero. **Four or more levels below you**, wildlife lets you pass unless you attack. Watch where Flashfire or Starfall lands.

Add **20% per additional nearby courier** before dividing evenly. Round each share once, to the nearest whole point. Two level-five friends defeating the level-five Hart each earn **60 EXP**. Press **G** to check your likely share. Eligible couriers still receive quest credit and loot rights when EXP is zero.

Each job reaches levels 2–10 at **240, 640, 1,300, 2,400, 3,700, 5,300, 7,500, 10,300 and 13,700 total EXP**. Each level adds eight HP, four MP and one point of attack power. Most enemies return after **one minute**. Wax eels take 65 seconds, Old Bellwether takes 2½ minutes, and the Hollow Hart and White Bough take five minutes.

### Reading your effects

[A strip of icons beside your gauges](StatusBar.webp) shows how many seconds each effect has left. [Tap the strip or press P](TimedStats.webp) for names, strength, current swing damage and status resistance. A shield means Guard, chevrons mean Haste and a sword with an arrow changes your normal attacks. Tailwind and Ring Dance now grant **+2 attack** alongside Haste. A downward arrow means a weaker swing. A skull means poison. It takes HP every two seconds but leaves at least one HP. Use **G** to check a foe before pulling.

Felt gaiters and a Shell clasp each add 15% resistance. Iron skin, Cinder heart and Good soil also help. Buy **Bitterleaf** for ten marks at Nim’s or Lio’s, or brew two reeds and one ore at either forge. Drink from your pack or bind it to an action key. The leaf shield lasts two minutes and adds 25% resistance. Prepare before the hit. Resistance shortens and weakens new ailments, up to 60% resistance, and never grants immunity.

### Rare sightings

Look for a **★** on the map or target card. Only a defeated local animal can make room for its rare neighbour. The normal animal returns one minute after a rare falls. Neither rare is required for a request.

- On the northwest grass of **Linnet Downs** near (−38, −31), one Tuft hare has a 10% chance to give way to a level-three [Mooncrest hare](Mooncrest.webp). It stays peaceful until attacked. Watch for a pale crest and an attack penalty. It counts for Sela. At most one appears per hour.
- By the western ore bank in **Glassmere** near (−26, −10), one Hush moth has a 15% chance to give way to a level-six [Lantern moth](StatusBar.webp). Its orange wings trail two golden lights. Walk quietly to avoid its poisonous strike. At most one appears per half hour.

### The loot box

**G** shows [drop chances](design/starter-guide.md#field-rewards). Each item gets a separate chance for the whole group. A Tuft hare might leave hide (95%), a tonic (8%), both or neither. A 100% drop always appears. Una’s lamp oil, Jori’s float and other personal evidence go straight to every eligible courier, even when no material drops.

- **If you are the only player nearby**, each drop is delivered immediately, using the room if necessary.
- **With two or more players nearby**, each item has a numbered lot and a full minute. Press **B**. Choose one final roll from 1 to 100 or pass. You can also wait. A later defeat adds entries with their own clocks and eligible friends. The box opens at the earliest item you can still decide on. From that row, **Tab** once for Roll or twice for Pass, then press **Enter**.
- **At expiry** the highest roll wins. Tied leaders draw at random. With no roll, the game draws among everyone who did not pass, including anyone who stayed silent. If everyone passed, the item goes unclaimed. One copy is awarded exactly once.
- **Leaving the field** keeps an existing claim. Joining the fight after a defeat gives no claim on its drops. Check recent results under Loot. A silent, disconnected friend can still win. With everyone offline the server applies expired results on the next world update, even after a restart.

The [worked example](design/loot.md#a-worked-trip) follows two overlapping hunts with changing eligibility. Player-to-player trading, advanced jobs, further castle rooms and travel across the Seven Arches remain future work.
