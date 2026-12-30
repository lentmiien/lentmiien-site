# Fossil Quest

Standalone 2D game at /fossil-quest/ after the next server restart. The games index discovers the directory. Remove this directory and restart to roll back.

## Security contract

Fully public static game for anonymous visitors and all roles equally. Public media and content only. No machine principals, capabilities, object scope, admin override, uploads, private files, server mutations, CSRF surface, outbound services, analytics, application logs, credentials, migrations or special edge configuration. Existing static delivery and caching apply to fixed local assets. No request bodies or user-directed server work. Render with DOM properties and text nodes. Local progress stays in the browser until reset or site data deletion. Bound and validate saved values before use. Test corrupt, oversized and unexpected saves, storage denial and attempts to access undiscovered reconstructions.

## Playing

- Tap a sparkling bone, select a numbered dig on the field map, or use the compass shortcut. Tap paths to walk and drag the landscape to pan.
- Use W, A, S and D to follow trails and E to interact nearby. Alternatively, cycle between destinations with the arrow keys and press Enter. Escape closes a panel. In picture hunts the arrows move the targeting circle.
- Collect three pieces on one trail. The backpack holds partial and complete sets, including finds from other maps.
- Return to the lab and swap pieces to restore the scene. In a scene, use the picture to expand the painting, replay the narration, try the picture hunt or answer the question. The timeline orders the dinosaurs from oldest to youngest and lets you revisit unlocked stories.
- One reconstruction opens the next expedition. All five questions on a map open a five-clue badge challenge. Three hidden ammonites on each map unlock a narrated field note. The field map can point out a missing shell.
- Restore all 40 scenes for the ending. Optional completion goals include 40 picture stars, eight badges and eight field notes. Players can keep exploring after the ending.
- Every field puzzle and reconstruction offers repeatable hints. There are no time limits or penalties. The speaker in a panel reads its instructions or clue on request. The map speaker controls automatic narration. Story text is always available.
- The game saves completed steps and picture targets locally in this browser. Unfinished puzzles restart on the same board. Help contains a confirmed reset. If storage is unavailable the game still works for the current visit.

## Content and assets

Eight illustrated maps contain 120 field puzzles, split evenly between brushing, memory pairs, connecting the scanner, remembering tracks, scan grids, route planning, layer sorting and rotating fossil tiles. Each of the 40 lab scenes also has its own picture puzzle, three observation targets and a question.

The public files are self-hosted. Full-size reconstructions load on demand. The timeline and expedition selector use smaller WebP thumbnails. [Source notes](SOURCES.md) explain the dates and artistic choices. [Clip inventory](AUDIO.md) lists each English Piper narration and duration. Clips are mono 22.05 kHz MP3 encoded with LAME VBR quality 2. The included Lilita One font is licensed under the [SIL Open Font License](LilitaOne-OFL.txt).

## Implementation

- `collection.js` contains dates, real fossil locations, narration, clue categories and quiz answers. `details.js` contains normalized picture hunt targets. Keep item order stable because the save stores array indices.
- `paths.js` contains the connected paths for each painting. `world.js` handles camera, walking, input and markers.
- `progress.js` validates the bounded local save. `puzzles.js` uses reproducible per-site seeds. `ui.js` and `game.js` render dialogs, audio controls and game progression.
- To add or change a scene, check the date and clues, update the full and small WebP files, verify targets against the uncropped image and regenerate the relevant narration. Question audio uses the same seeded answer shuffle as the UI.

## Validation

Run the following from the repository root with the Volta-pinned Node version.

```sh
npm test -- tests/unit/fossilQuestGame.test.js tests/unit/dinosaurHistoryGame.test.js --coverage=false
PLAYWRIGHT_MODULE=/path/to/playwright node tests/browser/fossilQuest.cjs
```

The browser check starts an isolated static server on loopback. It uses the installed Playwright Chromium by default. Set `PLAYWRIGHT_ENGINE=webkit` to exercise WebKit and optionally `PLAYWRIGHT_EXECUTABLE` to select the browser binary. It uses accelerated timers, reduced motion and hints, so its runtime is not a playtime measurement.

For manual review, test one complete trail with normal motion and audio, change orientation during a puzzle, check off-screen destinations on the map, and reload before and after a reconstruction. Test both the 40-scene ending and unfinished side activities.

## Pacing notes

Allow roughly two to three hours for a thorough playthrough. This is a design estimate. Two paced, no-hint browser checks used normal walking, full scene narration and scripted choices with explicit pauses to simulate time between taps. The first trail took about two minutes through its question. The Tyrannosaurus trail took about four minutes including its picture hunt, measured in two parts split at the scene reveal. Those runs knew the answers. Solving unfamiliar puzzles or listening to every optional prompt can take longer. Hints and skipping side activities can make the game much shorter.

For a direct desktop preview, open `index.html` inside the checkout. That mode reads the shared theme from `../../public/css/color-theme.css`. The served game is preferred for persistent storage. Progress belongs to the browser origin and does not transfer between a file preview and the website.
