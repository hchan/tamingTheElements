---
status: idea
added: 2026-12-27
priority: medium
size: S
sim: no
---

# Late Super hold test fails at 3 workers, and the arena wait hides the real message (late-super-hold-flake-1227)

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
