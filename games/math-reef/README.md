# Math Reef

Open /math-reef/ from the site's game directory or serve this folder alone with
`python3 -m http.server 8767 --bind 127.0.0.1 --directory games/math-reef`.
All art, the Lilita One font (see assets/LilitaOne-OFL.txt) and theme are local.

## Security contract

- Fully public static game for anonymous visitors and all roles. Public assets
  may be cached. No machine principals, capabilities, object scope or admin override.
- The existing games mount serves read-only files. No server mutations, CSRF
  surface, uploads, private files, outbound services, analytics or operational logs.
- Browser-only scores and preferences live in math-reef.v1 until site data is
  cleared. No identity is collected. Bound and validate loaded fields and render
  only plain text and bundled assets. Limit choices, history and particle counts.
- Test invalid, oversized and out-of-range saves, storage failure and anonymous play.
  No secrets, migrations, or Cloudflare changes. Remove the folder and restart to roll back.

## Playing

Choose an answer by tapping, clicking, or pressing 1–4 in reading order.
Questions rotate between equations, stacked numbers, short reef stories and
missing numbers. A missing number uses the inverse sign so the operation you
practice stays the same. For example, solving ? × 3 = 12 practices division.

Hint or H opens a notebook for the current problem. Follow the highlighted
columns through carrying, trading, partial products or long division.
Pause, step back and forth, replay, or close it early to finish independently.
Reduced motion starts the notebook paused. Short mental math clues appear
after a miss and every seventh solved problem, beginning on question five.
Select Mixed math to switch between a shuffled set and a single operation.
Select Progress for the skill chart, or the chest or companion to change buddies.
Sound can be switched off, and system reduced-motion settings are respected.

A first-try solution gives 10 XP and a pearl. Every fifth consecutive success
gives 10 extra XP. Ten pearls open a chest for 25 XP and the first 18 chests
each add a new companion. The original seven buddies keep their save IDs. The daily quest rotates through the four operations
at local midnight and awards 50 XP once for five first-try solutions.
100 XP increases the player level, independent of the math skills.

## Difficulty tuning

Each operation starts at skill 1 and tops out at 12. Edit `limits`, `rate`
and `score` in reef.js. A first-try success adds 0.40 for answers within
3 seconds plus half a second per whole skill level, 0.24 within twice
that interval, or 0.10 otherwise. Questions with tips use the smallest gain
regardless of reading time. The clock is invisible and pauses for dialogs
and hidden tabs. No time limit or speed-based rewards apply.

A miss resets the streak. Only consecutive first-try misses for the same
operation reduce that skill, by 0.18 per additional miss. Retries give
feedback without changing scores. No answer times are saved.

## Checks

From the repository root, run `npm test -- tests/unit/mathReef.test.js --coverage=false`.
For the optional browser check run `node tests/browser/mathReef.smoke.cjs`
with Playwright and Chromium installed. Set `PLAYWRIGHT_MODULE` to the path
of an external Playwright package if needed. It starts its own loopback server.
