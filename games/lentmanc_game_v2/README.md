# The Great Adventure II — Across the Hand

A single-player third-person adventure in eight regions. Explore the Hand as
Aren Vale, follow the trail of seven crystals and decide who can cross the gate.
Built alongside the [original adventure](../lentmanc_game/README.md).

![Aren on the Birchwood path above Willowmere](docs/birchwood.jpg)

## Play

Open `/games/lentmanc_game_v2/` from the site's Games list. WebGL 2 and an HTTP
origin are required. The game uses the application's local Three.js build and
addons under `/vendor/three/`, plus `/css/color-theme.css`. There is no build
step, new dependency, account, network game session, combat or stat system.

| Action | Keyboard and pointer | Touch |
| --- | --- | --- |
| Walk or run | WASD or arrows, hold Shift to sprint | Drag the left pad |
| Look around | Drag, Q/R to turn, scroll to zoom | Drag the scene |
| Walk to a point | Click ground, marker, direction hint or map entry | Tap it |
| Talk, inspect or advance | E, Space or Enter | Tap the prompt or reply |
| Answer | Numbers or arrows and Enter | Tap a reply |
| Map and route history | M | Map icon |
| Story so far, discoveries, people and transcript | J or click the chapter | Book icon or chapter |
| Pause or abandon unfinished dialogue | Escape | Pause or close |

The seven bars under the chapter title show the main journey. A short thought
from Aren or a companion plays as you walk. You can move immediately, ignore it,
or open **Journal → Story** to see the current goal, its purpose and a recap of
your own route. The separate lights in the journal match the stones in the 3D
gate. They count restored circles. There is no countdown.

Gold marks the main route. Blue feathers mark optional stops and the replies
they unlock. Walk to either kind of destination, click a marker or choose a
destination on the local map or in the journal. In some
conversations you can step away to investigate a clue, then return to try a new
reply. Once you finish a rescue, finding its clue later won't change the result.
The world chart is available from the local map. Travel commits only when you
accept the named destination at the end of the conversation. Cancelling returns
you to the same area and discards that unfinished conversation.

![The Story tab shows why Mira needs help, an optional lead at the tide staff and the two restored circles.](docs/journal.jpg)

The game saves position, facing and completed interactions under `great-adventure.3d.v1`. The
suffix is a save format version. Mute and reduced camera motion are separate
preferences. Denied storage falls back to memory. **Revisit a choice** replaces
the current timeline with the prefix before that decision, at the zone entrance.
**New journey** clears the current run after confirmation. Neither touches V1.

## Story structure (spoilers)

- **Birchwood and Willowmere** — gather three varieties, decide what to tell
  your parents, inspect a warning, find the memorial and hear Bram and Cael.
  Choose one of two gated roads. The army reaches the other community first.
- **Greenwake and Ashfinger** — the tide staff unlocks a ferry rescue and
  travelling companion. The mill wheel can save seed as well as people. Late
  arrivals instead investigate a ticket or broken rope. Rest at the fire.
- **Cinder Thumb** — reading the steam pattern buys an audience with Edric.
- **Crown City** — choose a study or vault key, confront Cael and choose a tool.
  The Starling can carry evidence or fuel. Mira can help keep both.
- **Frostcrown** — the chosen tool opens the corresponding ledge. Present evidence
  or signal Mara. The glassbreaker permits The Severed Dawn, the fork permits
  A Crown of Ash and Peace. Pursuit is open with either tool.
- **Veyra** — follow Edric into a playable coda and negotiate The Open Sky.
  Closing letters remember the rescue, the fire and the winter road.

Optional stories have no required steps on the main route. A letter in
Willowmere puts an envelope in Aren's bag until he reaches Ada, the baker in
Crown City. A chalk message in the village reached second lets him direct her
spare cart to its survivors. Either discovery works without the other. On
Frostcrown the courier lamp offers another way past the guards with either tool,
even without the royal records. Veyra's waiting letters change the homecoming.

This is a separate adaptation. The high-risk actions of the 2D version are
replaced by outcomes involving rescue, evidence and access. No death/retry loop.
The dialogue, testimony and ending letters are newly written around the original
characters and outcomes. The journal fills during play. Spoken lines are a subset
of the dialogue. New lines are text only.

![Mira asks how to evacuate Greenwake. A feather shows the reply unlocked by reading the tide staff.](docs/conversation.jpg)

## Reusable dialogue

`js/dialogue.js` is a standalone script with CommonJS and classic browser exports.
It has no dependency on this cast, Three.js, DOM, storage, socket transport or game
state. Graphs are trusted local content. Use stable branch and reply IDs. Context
is a flat record of primitive facts. Treat callback arguments as read-only and
keep callbacks deterministic. Never evaluate player-provided code.

```js
const graph = {
  start: [{
    speaker: 'keeper',
    text: f => f.met ? 'Back again?' : 'Can I help?',
    options: [
      { id: 'ask', label: 'Who rang the bell?', next: 'answer',
        when: f => !f.asked, set: { asked: true } },
      { id: 'show', label: 'Show the receipt.', next: 'receipt',
        require: f => f.hasReceipt, hint: 'Find the receipt first' },
      { id: 'leave', label: 'Goodbye.', next: 'end' }
    ]
  }],
  answer: [{ speaker: 'keeper', text: 'The ferryman.', next: 'start' }],
  receipt: [{ speaker: 'keeper', text: 'You may pass.', set: { invited: true } }],
  end: [{ speaker: 'keeper', text: 'Safe travels.' }]
};
const session = Dialogue.open(graph, { hasReceipt: false }, 'courier');
session.read();          // speaker, text, optional voice/cue, visible replies
session.advance('ask');  // records a reply in the draft
session.advance();       // back to the topic list without the spent topic
session.advance('leave');
session.advance();       // returns null on completion
const result = session.result(); // facts, transcript, selections and lastReply
```

A host can render `history()` during a conversation, discard a session to cancel
or replay its stable selections with `Dialogue.replay(graph, initialFacts, ids,
playerSpeaker)`. The engine validates graph references and reply IDs, enforces
locks and bounds loops. Audio and camera cues are presentation requests only.
`js/story.js` demonstrates optional questions, clue checks, callbacks, branching,
staged reveals and merging paths. The optional `notice` and `continueLabel`
fields give a host a short choice prompt and a specific action for the next
button. A reply's `source` ID lets the host credit an earlier discovery without
showing the player an unearned clue. These annotations have no effect on
dialogue state. `js/journey.js` checks site availability and
reconstructs all facts from the ordered event log. Version the log or migrate
IDs deliberately if existing reply meanings change.

`js/chapters.js` derives the live objective, optional suggestions and recap from
those same facts. The order of chapters three and four follows the player's
choice. No parallel progress counters or spoilers from future encounters are
stored. Existing version 1 event logs still replay. New main destinations need
a goal in that module, and optional ones need a detour hint.

For a multiplayer host such as Bellward, keep authoritative story facts, NPC
availability, proximity checks and effects on the server. Validate capability
and object scope for the principal and scene. Bind the current node to that
player and conversation revision. Accept only an available reply ID or advance,
reject stale or duplicate input, and persist each completed effect once. Send
only the current view to the client. Decide explicitly which events are personal
and which belong to the party. The local game's save channel is not suitable
for multiplayer authority. No Bellward files or endpoints are used at runtime.

## Rendering and assets

- `field.js` defines terrain height, prop placement, gates, collision buckets and
  walking routes. `world.js` owns the orbit camera and movement. `landscape.js`,
  `geometry.js`, `foliage.js`, `scenery.js` and `events.js` build the zones and cues.
  `actors.js` and `party.js` handle skinned actors, props and followers.
- Quaternius CC0 Universal Base Characters, Modular Character Outfits (Fantasy)
  and Universal Animation Library 1/2, copied from the repository's local
  converted courier and traveller rigs. Only non-combat animations are played.
  Poly Haven CC0 diffuse surfaces and sky used here are local copies. See
  [the source register](../../multiplayer/bellward/ASSETS.md) for pack names,
  texture IDs, licenses and conversion provenance.
- The eight portraits, chart, ending pictures and ten English MP3s are local
  copies of V1's generated illustrations and Piper voices. See the original
  [asset notes](../lentmanc_game/README.md) and audio manifest. Wind and
  footsteps use filtered noise generated locally. No soundtrack or remote media.

## Verification

Run from the repository root with the pinned Node release.

```sh
npm test -- tests/unit/greatAdventureV2.test.js tests/unit/lentmancGame.test.js tests/unit/friendlyMonstersStatic.test.js --coverage=false
npm test
# Optional, with Playwright and its Chromium executable available to Node
node tests/browser/greatAdventureV2.cjs
```

The browser test starts and closes its own loopback static server, walks the
Greenwake route through Veyra, cancels travel, steps away to inspect a clue,
delivers Kit's letter, uses the signal, reloads a save and rewinds an ending.
Set ADVENTURE_CAPTURES to an existing scratch
directory to capture scenes. No production startup, setup, or database required.

## Security contract

Fully-public standalone game. Anonymous visitors including all roles read public static
assets only. No capabilities, machine principals, admin override, object scope, personal
data, analytics, private files, uploads, outbound services, server writes or session
operations. CSRF and request bodies are inapplicable. Use existing static delivery,
cache rules and perimeter limits for public files. Browser-only progress persists
until reset or site storage deletion. Bound and replay validated interaction IDs
from storage against the authored graph. Use textContent and fixed local asset paths.
No new server logging, configuration, secrets, database or migration. Negative tests
cover malformed saves, invalid choices, locked routes and public static boundaries.
Rollback by removing the folder and its listing/alias. V1 remains independent.
