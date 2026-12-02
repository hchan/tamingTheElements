---
status: done
added: 2026-12-02
---
# terrain-chips-water park-spot red after this morning's merges

## Problem
tests/e2e/terrain-chips-water.spec.ts:29 fails at line 51 ("park spots clear of every chip": a terrain chip box still meets a fighter body box after both fighters are placed at x 60 / 1100, y 640) on main cc8f804, both attempts, in two PC runs. It passed at 45edcde2f and was flaky at 9ed3c76f7 (about 4 h of merges, 242 first-parent commits). Candidates not yet bisected: floor veil/shadow changes (terrain-tiles FLOOR_VEIL_ALPHA, groundShadow*), arena-probe-setters split, test-hook split.

## Proposed fix
Bisect first-parent commits 45edcde2f..main with `pnpm e2e -- tests/e2e/terrain-chips-water.spec.ts` on the PC (the 121st commit was already flaky, so the first bad commit is in the first half), then fix the cause or the spec's park spots.

## Test
The spec passes 3 repeat PC runs without a retry.
