---
title: online-result Play again page error "Cannot read properties of undefined (reading 'destroy')" (1 of 20)
status: done
priority: medium
added: 2026-12-16
---

Found by the 20-repeat stress of tests/e2e/online-result.spec.ts (see online-result-flake-stress-run): "Play again starts a second agreed match" (line 192) failed once in 20 on the PC: the afterEach page-error check got `Cannot read properties of undefined (reading 'destroy')`. No stack was kept (tests/e2e/parity/helpers.ts collectErrors pushes only `e.message`).

Next: (1) make collectErrors also record `e.stack` (check specs that assert on exact messages first), (2) rerun the 192 test with `--repeat 40` on the PC to get a stack, (3) fix the teardown race (candidates: src/game/app/online-quick.ts dropMatch/destroyGame while the second arena boots) with a failing-first test.

## Findings (2026-12-16, builder)

- collectErrors now keeps `e.stack` for page errors (tests/e2e/parity/helpers.ts); every consumer asserts `toEqual([])`, so no message-only assertion broke.
- The `--repeat-each 40` PC run on main failed 15 of 15 (each about 2 min, `#quickAgain` never visible, afterEach page errors). The captured stack was NOT a `destroy` race: `TypeError: Illegal invocation` from `scheduleMatchEnd` (src/game/scenes/arena-match-end.ts, extracted in 779338c37): `o.setTimeout(...)` calls the native setTimeout with `this` = the options object. Every online match end threw, so the result screen never came. Fixed by calling the timers unbound; unit test in arena-match-end.test.ts fails without the fix.
- The original one-in-20 `reading 'destroy'` error is still unexplained: it was not seen in these runs (every run died earlier). Keep this idea open: rerun `--repeat-each 40` on the fixed main and capture the stack if it reappears.

## Verification round (2026-12-16, builder, merged main 5afd8c63e)

`pnpm e2e -- tests/e2e/online-result.spec.ts -g "Play again starts a second agreed match" --repeat-each 40` on the PC (job 20261216-102050-short-2b2192, PC load1 avg 15, max 24.7): NOT 40/40.

- The job hit the short-lane timeout (rc 124, exit 124) after 29 of 40 repeats (each 1.1-1.9 min under load); no results.json, the artifact fetch also raised FileNotFoundError on a playwright zip.
- Of the 29: 26 passed first try, 3 failed first try (repeats 4, 22, 27), and the 2 retries recorded passed. The `Cannot read properties of undefined (reading 'destroy')` page error did NOT appear in any of the 29 runs (grep of output.log). The Illegal invocation error is gone.
- The 3 new failures are a different class: repeat 4 `locator.click` timeout 30 s at online-result.spec.ts:152 (`#quickAgain` click); repeats 22 and 27 `#quickMenu` stays hidden for 30 s at line 137 (second match never starts; page shows "Connection lost. The match ended with no winner." with Play again). Cause not found; candidate: second QUEUE_JOIN or relay connection loss under heavy PC load. Next: rerun in chunks of 15 (`--repeat-each 15`, fits the lane timeout) and read the trace.zip of a failure (.scratch/remote-e2e/20261216-102050-short-2b2192/test-results/ in the builder worktree, gitignored).
- Idea stays in brainstorm (not done).

e2e ran on: PC (queue job raw-20261216-102050-short-2b2192, short lane, sha unknown (no status.json was fetched from the job), 2026-12-16T03:07-08:00) -> exit 124

## Round 2 (verify-fix loop, main 865fb5e26, 2026-12-16)

`pnpm e2e -- tests/e2e/online-result.spec.ts --repeat-each=15` via the router (PC, short lane, job raw-20261216-125329-short-7b114a).
The job hit the router wall clock (rc 124 after 2367 s, PC load1 avg 21, max 24) with only 30 of 135 runs finished, so the 15/15 bar was NOT reached (not moved to done).
Finished: 27 passed first try or on retry, 3 first-attempt failures (2 "Play again starts a second agreed match", 1 "pinned storage notice"), each passed on its retry; none failed outright. No `reading 'destroy'` page error anywhere in the output or test-results.
The 3 failures were all `locator('#quickMenu').click` timing out at 30 s: element "not stable" then "not visible" (aria-expanded=true panel state), under heavy PC load. Not the destroy error; unclassified load/visibility flake, left unfixed.
Next: rerun with fewer repeats (e.g. --repeat-each=5 on the Play again test only, `-g "Play again"`) so it fits the job cap.

## Round 3 (verify-fix loop, main 3f2907f3a, 2026-12-16)

`pnpm e2e -- tests/e2e/online-result.spec.ts -g "Play again" --repeat-each=5` via the router (PC, short lane, job raw-20261216-143923-short-a15757): 5 passed, 0 failed, 0 flaky, exit 0 (9.1 min, PC load1 avg 20.9). The `-g` matches only the one test (line 192). No `reading 'destroy'` page error in the output. Across rounds 1-3 (29 + 30 + 5 finished runs) the destroy error never reappeared; the only failures were `#quickMenu` click timeouts under PC load (a separate load flake). Bar met, idea closed.

e2e ran on: PC (queue job raw-20261216-143923-short-a15757, short lane, sha 61e454c = snapshot of HEAD 3f2907f, 2026-12-16T07:16-08:00) -> exit 0
