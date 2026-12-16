---
title: online-result Play again page error "Cannot read properties of undefined (reading 'destroy')" (1 of 20)
status: idea
priority: medium
added: 2026-12-16
---

Found by the 20-repeat stress of tests/e2e/online-result.spec.ts (see online-result-flake-stress-run): "Play again starts a second agreed match" (line 192) failed once in 20 on the PC: the afterEach page-error check got `Cannot read properties of undefined (reading 'destroy')`. No stack was kept (tests/e2e/parity/helpers.ts collectErrors pushes only `e.message`).

Next: (1) make collectErrors also record `e.stack` (check specs that assert on exact messages first), (2) rerun the 192 test with `--repeat 40` on the PC to get a stack, (3) fix the teardown race (candidates: src/game/app/online-quick.ts dropMatch/destroyGame while the second arena boots) with a failing-first test.

## Findings (2026-12-16, builder)

- collectErrors now keeps `e.stack` for page errors (tests/e2e/parity/helpers.ts); every consumer asserts `toEqual([])`, so no message-only assertion broke.
- The `--repeat-each 40` PC run on main failed 15 of 15 (each about 2 min, `#quickAgain` never visible, afterEach page errors). The captured stack was NOT a `destroy` race: `TypeError: Illegal invocation` from `scheduleMatchEnd` (src/game/scenes/arena-match-end.ts, extracted in 779338c37): `o.setTimeout(...)` calls the native setTimeout with `this` = the options object. Every online match end threw, so the result screen never came. Fixed by calling the timers unbound; unit test in arena-match-end.test.ts fails without the fix.
- The original one-in-20 `reading 'destroy'` error is still unexplained: it was not seen in these runs (every run died earlier). Keep this idea open: rerun `--repeat-each 40` on the fixed main and capture the stack if it reappears.
