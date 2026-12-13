# Amber Isle overhaul validation

Tested 2026-12-13 using Node 26.13.0 and a loopback static server rooted at the game directory.

| Check | Result |
| --- | --- |
| Module tests | 41 passed |
| Chromium with SwiftShader WebGL 2 | 37 passed |
| Broader game tests in Jest | 135 passed in 15 suites |

The [browser results](validation/browser-results.json) list the assertions. See the [game README](../README.md) for reproduction commands.

## Geometry and driving

The placement checks compare every object footprint to every road segment, including intersections, and test all pairs of objects for overlap. The seven ramp decks are sampled separately. Each has a clear approach extending 100 m before the toe and a protected corridor extending 240 m from the toe.

| Measurement | Result |
| --- | --- |
| Connected road routes | 15 |
| Total centreline length | 10.872 km |
| Candidate sites / simultaneous markers | 67 / 4 |
| Solid objects excluding ramps | 1,248 |
| Buildings / trees / rocks / lamps / landmarks | 61 / 493 / 64 / 42 / 5 |
| Crates / drums / hay bales | 195 / 198 / 190 |
| Minimum footprint gap beyond a road edge | 4.046 m |

All four cars landed straight runs on all seven ramps without collision. All four also reached the first jump by accelerating straight from the original harbour start. The tests compare flight at 30, 60 and 144 Hz, verify that airborne input cannot redirect the car, and check rear ramp impacts. Damage tests cover glancing blows, sustained and alternating contacts, each breakable object type, wreck recovery, dry placement after water entry and clean restart.

## Browser checks

Chromium drove the Prism GT at 1440 × 1000 and exercised touch controls at 390 × 844. The harness injects a simulation reference in the test context to set up jumps, collisions and water entry. It checks the HUD, pause and focus behavior, map routing, optional local speech and sound, visible WebGL and texture failures and same-origin traffic. Recovery from both a wreck and a swim preserved smashed objects. Restart cleared them.

Screenshots from the overhaul are in [the harbour](validation/harbour.webp), [on the ramp approach](validation/ramp.webp), [in flight](validation/jump.webp), [at impact](validation/impact.webp), [at recovery](validation/wreck.webp) and [on a mobile viewport](validation/mobile.webp). The numbered PNGs in this folder are historical captures of the original release.

## Limits

The software renderer verifies gameplay and UI behavior. Physical mobile devices, hardware GPU performance, Firefox and Safari were not tested. The broader run was limited to relevant game suites with coverage disabled for that partial run. The application, databases and production services were left untouched.
