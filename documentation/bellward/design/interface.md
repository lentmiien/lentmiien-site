# Steering, information and sound

[Design book](README.md) · [Art](art.md) · [Battle](battle.md)

## Reading the view

Most of the time the player should see a route and the person taking it. Reserve the strongest contrast for a selected creature, an urgent change of attention or a nearby action. Match the shared Graphite theme for dark surfaces, golden focus and Ember actions. Use thin inset rules, compact typography, measured transparency and a small shadow against bright ground. Keep site navigation reachable. A game menu must not style the shared site dialog.

| Situation | Information to show without a click | What can wait |
| --- | --- | --- |
| Entering | Place name, orientation, current objective and a single next control | Complete controls and quest log |
| Exploring | Small direction cue, current job, HP and MP, nearest useful action | Full roster, recipes, descriptions of inactive quests |
| Near a person | Name, short role and conversation key. The speaker's words remain long enough to read. | Other names around the plaza |
| Near wildlife | One considered creature, its condition, reach and likely behaviour | Other health bars unless they join or notice |
| In battle | Lower left actions, lower right health and job, target health, recast, danger direction and who is targeted | Navigation legend and long encouragement |
| On defeat | A brief cause, recovery choice and what was preserved | Rewards unrelated to that encounter |
| On disconnect | A trustworthy status and retry path. Disable stale inputs. | Movement that only pretends to be accepted |

Use the corners for short-lived information. Do not lay a large panel over the crosshair, the player's feet or the route. The centre must remain clear even with eight friends in the field. Use a simple active-character marker on the map. Show the other members’ field names and health in an expandable company view. Players in another area should be easy to count but hard to mistake for nearby help.

**Company.** Up to seven [compact rows](../Companions.webp) sit above the local gauges. Show number, name or current job and the HP and MP amounts over proportional bars. Highlight HP at a third or less. Hide empty rows and everyone across a field line. Company opens the wider roster and recent messages. Keep a full name available if the compact row needs an ellipsis.

**Journal.** Show [active work](../Journal.webp) only. Give each accepted job a next step. Show the survey clues after speaking to Toll. A hand-in clears the row. Discovery and closure belong in conversation. A quiet Journal has a short invitation to talk to residents.

In a crowded view, keep resident and interaction labels in place first. When a friend’s name would overlap an existing label, stack it just above that label. Keep it within three lines of the courier’s head. A tag with no clear space returns as the camera or party moves. Company still shows everyone. Compare [the crowded landing](../GlassmereCompany.webp) with [the measurements](../verification.md#views-on-arrival) at both road ends.

## Desktop controls

Current key assignments belong in the [player guide](../README.md). The intent for each control is durable.

- Forward, back and strafe use the horizontal camera basis. Continuous mouse or pointer drag changes heading and elevation. The wheel changes distance. Give keyboard players a way to rotate, zoom and reset. Do not require pointer lock to inspect a view.
- On a target-less action choose one plausible candidate and preview it before confirmation. Give the player a next-target command when candidates overlap. Do not change the target of a committed automatic attack as the camera moves. An interaction uses the same nearest valid resident or node that the server will check.
- Holding a direction and pressing Attack must not stop movement. A tap on a command should queue once even between network updates. Ignore key repeat for expensive one-shot commands. Losing focus clears held movement and prevents a stuck key. Opening the site navigation or a game dialog releases movement immediately.
- Provide full keyboard access to job changes, crafting, inventory and the quest journal. Use native buttons, focus order, Escape dismissal and return focus. A menu never grants safety in the simulation. Make it obvious when the company is still in combat.
- Keep settings local to the device. Prioritize inversion, sensitivity, default zoom, reduced motion, text scale and quality. Later prototype a gamepad with movement and camera on separate sticks, a cycling shoulder button and a four-action menu. Validate target cycling before trying to squeeze this onto a phone.

## Combat interaction study

Use compact real-time commands with a clear distinction between a toggle, a recast and an item count. Leave E, F and I available alongside the [ten customizable keys](starter-guide.md#action-sets). Choose a set with the bracket keys or arrows above the bar. Use P for numeric stats and Z for full screen. Select a target before spending the expensive action. A chosen target that is out of range should yield a range message. When the creature dies, remove its bar and use a short receipt for the result. Avoid a screen of permanent floating numbers. Put MP cost on each learned ability and distinguish low MP from a running timer or an empty slot. **G** previews weaknesses, resistance, possible ailments before protection, item chances, eligible personal evidence, the EXP radius and the caller’s current share. A star on a target or map label marks a rare life. Brief ↑ and ↓ signs beside damage show a favourable or unfavourable matchup. An Ether receipt names MP explicitly. Keep these facts available without motion.

**[Timed effects](battle.md#timed-effects).** Keep one [icon and countdown](../StatusBar.webp) beside the gauges for each active effect. Use distinct silhouettes and arrows alongside blue benefits and coral ailments. Show the skull with poison damage without replaying an attack. Hide the empty strip. A click, tap or P opens [Stats](../TimedStats.webp) with names, magnitudes, seconds and effective totals. Use the same text for the button’s accessible name. Reduced motion keeps the timers and suppresses floating damage.

The [vector glyphs](../../../multiplayer/bellward/js/actions.js) cover Guard, Haste, Attack up, Attack down, Poison and the leaf shield for resistance. Defence up and down, regeneration, slow, silence, root and blind are available for future effects. The flask with a leaf identifies the drink in the action set.

[![Six active effects, Bitterleaf and the seven reserve icons](status-icons.svg)](status-icons.svg)

**Lock-on.** R keeps the view on the selected creature, including while the character strafes or the animal moves. Forward aims from the player to the target and stops at contact. T and Shift+T cycle through unobstructed creatures within 24 m using stable spawn order. Clicking the scene selects directly. R releases continuous tracking. Escape also clears an explicit choice. Neither starts or ends an attack. A lost or replaced creature releases its lock. F locks onto a server-confirmed enemy up to 24 m away, even before weapon reach. It readies attacks and can switch them to a new choice. Pressing F on the same opponent stops them and releases lock-on. Movement into reach starts swings without a second input. The target card shows the reach needed while approaching, reports blocked strikes behind cover and switches to the [ring countdown](../BoughRing.webp) during a warning.

**Storage.** The shortest extra-space timer stays in the field and opens Storage on click. Clear room around it for the target panel, stick, set selector and quiet-walk indicator. The room page can recover the oldest units first to either destination. See [delivery and expiry](loot.md#when-both-inventories-are-full). Show the name field only inside the room. Keep editing keys in the form. Saving a new name leaves the courier number intact.

For shared drops show one small countdown command. Open the [loot box](loot.md) on request. Keep each row and its controls attached to the original drop through changing timers. Announce a result once.

Display the enemy's state in words as well as shape. A still open circle can denote a passive creature. A rising marker plus a head turn and warning text means it has noticed someone. A filled shape, a forward lean and a directional alert mean it is closing. A retreating creature drops the combat marker. Show who is being chased when multiple couriers stand together.

Messages have a priority order. Connection failures take precedence. Then imminent danger and defeat, then accepted or rejected input, story dialogue and finally receipts. Keep a short history so a friend triggering a reward cannot erase a sentence before it has been read. Announce important changes through a polite live region, never every position, meter tick or animation frame.

## Map and field guide

**World atlas.** From **M** choose **World atlas** for the [full chart](../../../multiplayer/bellward/assets/sea-of-hours.svg). **North road** frames the village, salt pans and Rookfast. **Find me** centres the last confirmed position, using the home settlement as the anchor inside the inn. **World** resets the zoom. Drag or use arrow keys to pan and use the wheel, +/− or pinch to zoom. Keep the current place, straight-line gate distance and route status readable even on short landscape screens. The atlas carries no travel commands. Return to **Field map** for live positions and route status.

A field map tells a traveller what the party knows. North is always up on the full map. The player has a facing indicator, a visible route back and an obvious distinction between roads under construction and presently usable roads. An initial study can show all local sites. Later hide optional caches until observed and reveal creatures at scouting distance. Discovery must survive on the server if it affects access. A player may share a mark with the company without granting it to a distant character.

An entry for a creature should answer four questions. Will it approach first? How does it notice me? Can others respond? What is here that I need? Earn more exact behavioural notes by watching or helping with a fight. A guide can teach a sound through a short sample and a caption.

## Acoustic direction

**In the demo.** Turn on the speaker with V or the button. K has separate controls for the world, cues and music. Web Audio synthesizes wind, footsteps timed to the moving rig, a forge, birds, warnings and action sounds. Tread changes between paving, road and grass. The first conversation that awards the bell pin triggers a two-part bronze strike and a five-note phrase. The world remains playable in silence. No continuous score is present.

**Direction for the full regions**

- **Larkspire.** Shoes on stone, a furnace draft and two different hammer timbres. Leave the expected dawn strike absent until the story earns it. The returning note has a faint second onset from downstream.
- **Linnet Downs.** A steady wind, isolated fence creaks and skylarks. Let the grass and the wind move together. A close hare is audible only nearby. The copperback has a short scrape against grit before it advances.
- **Oakfold Rise.** Let the wind narrow gradually as open grass gives way to shelter. Orla tied the bell at the fold. Leave the clapper quiet.
- **Stillwood.** Low wind in the upper canopy, leaf litter and occasional rope creaks. Wings flutter in groups of three. An approaching Hart breaks a twig followed by a beat of silence. Make its warning distinct from ambient calls.
- **Music.** Original melodic material. Reserve a short five-note motif with a deliberate gap for story events, then reharmonize locally. Exchange instrumentation when crossing into new country. Avoid restarting battle music on every hare. Let a quiet pulse join when a serious foe commits, then dissolve after danger passes.

Sound must be optional. Start audio only on a deliberate user gesture. Offer independent music, world and cue levels, captions for important calls, position cues on screen and a mono-compatible warning. Limit simultaneous loops, prioritize threats near the player and dispose all sources on region change or exit.

## Accessibility and comfort review

Complete a route with the mouse disconnected, a second with sound muted and a third with reduced motion. Check focus after a dialogue closes. Use an increased browser zoom setting, bright ground and dark forest backgrounds. Keep warnings readable without colour and provide time to respond even on a slow connection. Suppress unnecessary flashing, camera impacts, view bob and fast full-screen fades.
