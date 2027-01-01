# Civilization · River of Ages (Version 2)

Open `/civilization-v2/` from the site's games list. The standalone files
also run without a build. From the repository root, serve both editions with
`python3 -m http.server 8000 --bind 127.0.0.1 --directory games` and visit
[Version 2](http://127.0.0.1:8000/civilization-v2/).

[Version 1](../civilization/) stays at `/civilization/` with its original
code, art and save slots. This directory contains its own copy of the game
engine and content, plus a new interface, council, map renderer and artwork.
Both versions use the same basic rules for turns, terrain, movement,
production, research, combat and victory.

## Give the council a direction

Start with one preference or select **Manual**. Open **Plan** (P) during a
turn to choose research and production independently. You can preview the
next advances before applying changes.

| Approach | Research | City priorities |
| --- | --- | --- |
| Balanced | Writing, Pottery, Mining | A mix of yields with an empire-wide target of one soldier per city |
| Expansion | Food, irrigation and farming | Food and a spare settler while below the city limit |
| Discovery | Philosophy, Mathematics and Printing | Science until the city's bonus reaches its cap |
| Prosperity | Currency, Commerce and Banking | Income and production |
| Defense | Archery, metalworking and fortifications | Two soldiers per city across the empire, then defenses |
| Manual | Pick each discovery | Pick each project |

- **Research** (R) opens the technology tree. Choose an available advance
  to override the next pick, or choose a locked goal and let the council
  work through its missing prerequisites. Stored science carries over.
  Your goal stays active across changes of approach until you finish,
  replace or release it. Manual research waits after your goal.
- **Cities** can follow the empire or keep an independent priority.
  Choosing a project directly protects it from changes to the plan. After
  it finishes, the city follows its priority again. Switching projects
  preserves invested shields. Stop production discards shields after
  confirmation and sets that city to Manual. The council leaves wonders
  and specialist units to you. When no useful project is available, a city
  waits and rechecks its options each turn.
- **Settlers** can see a recommended site within one move when the full
  harvest area is visible. The recommendation reflects your production
  approach. Moving there does not found a city. Review the resource
  bonuses and confirm the location yourself.
- **Auto-explore** moves a unit when you end the turn. It seeks a reachable
  frontier over known terrain and stops when it runs out of routes.
  **Hold position** leaves a unit in place. Both orders are optional.
  Move the unit yourself or cancel the order to take over. The council
  never initiates combat, makes diplomatic commitments or founds cities.

## Map and controls

Tap to select or move, drag to pan, pinch or use the zoom buttons, and hold
a tile to inspect it. Tap the bottom selection bar on phones for orders or
the latest turn recap. **Empire** lists city projects, rankings, diplomacy
and the event log. The folded map (M) lets you tap to center the main map
without issuing an order. The crosshair returns to your selection or capital.

C cycles cities, I idle cities, U all units and N units awaiting orders.
Hold Shift to reverse. Ready skips standing orders. Enter ends the turn
when no control or dialog has focus. The victory condition is conquest.

## Save and resume

Open **Saves** on desktop or **Empire → Saves** on phones. Choose one of
three manual slots. Use **Load saved game** on the opening screen to
resume on the same site and browser profile. The view, selection, progress,
council preferences and individual orders are saved. Version 1 slots are
separate. Clearing site data can erase saves. Local file storage support
varies by browser, so use HTTP for persistent play.

## Tests

Run these commands in `games/civilization-v2`. Only browser tests need
Playwright and its browser binaries.

```sh
npm test
npm ci
npx playwright install chromium webkit
npm run test:browser
npm run test:webkit
```

The engine tests cover every research route, overrides, project selection,
caps, settlement advice and safe exploration. Browser tests exercise touch,
keyboard, phone layouts, the map, goal changes, saving, restoring and
rejection of corrupted policies.

## Security contract

Fully public static game for anonymous visitors. The code and art are
public and cacheable. No server mutations, account data, private files,
third-party requests, uploads, analytics or security logs are involved.
There are no capabilities, object scopes, machine principals or admin
overrides. No new routes, configuration or migrations are required.

Three browser-local snapshots remain until deleted, overwritten or cleared
with site data. Validate versions, policies, goals, orders and game objects
before replacing the current game. Limit each snapshot to 1.5 million
characters. Render saved text with DOM text nodes or escaped markup.
The fixed technology tree, capped movement and finite map bound searches.
