---
status: done
added: 2026-12-27
priority: medium
size: S
sim: no
---

# Late Super hold test waits for drawn frames, and the arena wait shows the real error (late-super-hold-flake-1227)

## Problem

PC run raw-20261227-173905-short-22c7dc (3 workers, load1 about 32): the test "late Super hold fills each box" in the local
Versus spec failed 4 of 10 on 10 s polls (no "HOLD SUPER" captions, or the meter not spent). Separately, the arena wait helper
waits 55 s and then says "arena scene never became active" when the game is showing "The battle could not start".

## Files

- `tests/e2e/arcade-local.spec.ts`
- `tests/e2e/support/wait.ts`

## Test

PC only: the one test, `--retries=0 --repeat-each=10 --workers 3`, before and after. A unit test for the wait helper.

## Acceptance

The cause is written down from evidence (test or game); no assertion is removed or weakened; a game cause is reported, not patched.

## Outcome

Cause: the test, not the game. Its HUD probes change only when a frame is drawn, and it polled them against a 10 s wall
clock. The HUD scene updates before the Arena, so a new hold caption needs two drawn frames; in the red run a frame took
1.5 to 6 s. Three failures were before any key was pressed, and the last screencast image of one (about 9 s after the step)
still showed the pre-step HUD (timer 86, SUPER 0 and 2 percent). In the fourth the cast happened (the closing page snapshot
shows SUPER spent) but the meter probe had not been redrawn inside the poll. The hold itself is counted in ticks.

Change: every late-hold HUD probe is now read after two drawn frames (`frames`) with the same expected values, as a plain
`expect`. `waitForArena` fails at once with the text of the "The battle could not start" page, and `waitFor` says when the
page is already closed; `tests/repo/wait-arena-detail.test.ts` covers both and fails on the old helper. Long gate (no tag).

PC, that one test, `--retries=0 --repeat-each=10 --workers 3`: before 6 of 10 (load1 average 32, sha 505e3d0), after
10 of 10 (load1 average 26.5, sha 28e1df2). The loads differ, so the counts alone do not prove the fix.

Not proven: the number of game frames drawn in a failing run (a trace does not record it); the error-page path in a real
browser (unit test with a fake page only).

