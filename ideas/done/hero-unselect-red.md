---
status: done
added: 2026-11-29
size: S
sim: no
---

# hero-unselect e2e red

tests/e2e/hero-unselect.spec.ts was an unrecorded red in the 2026-11-29 nightly. Rerun, diagnose, fix.

## Findings (2026-11-29)

- Read the spec; no cause found by reading alone. Router could not run it: exit 89 (no runner), PC exit 95 (busy lock timeout), Mac load 23-34 over cap. Needs a rerun when the PC is free: `pnpm e2e -- tests/e2e/hero-unselect.spec.ts` x3.

## Progress (2026-11-29, hero-unselect-repeat-runs)

Three router runs of `pnpm e2e -- tests/e2e/hero-unselect.spec.ts`, all on the PC, all 4 passed, 0 failed (3/3 green):
- 20261129-093911-full-7d7239 (full lane): 4 passed, exit 0
- 20261129-094121-short-7c7f25 (short lane): 4 passed, exit 0
- 20261129-094523-short-81902a (short lane): 4 passed, exit 0

The nightly red did not reproduce; likely load or flake in the nightly. Recommendation: drop any known-red.json entry for hero-unselect (coordinator edits it); re-open if it reds again in a nightly.

## Findings (2026-11-29, hero-unselect-known-red-recheck)

Five more router runs against main d8310b9ec, all on the PC, all 4 passed, exit 0 (8 of 8 green with the earlier three):
- 20261129-104408-full-1ac366, 20261129-104516-short-b90e7d, 20261129-104538-full-bcad59, 20261129-104849-full-bd10d9, 20261129-104917-short-01261e
`tools/ci/known-red.json` has no hero-unselect entry (only status-ring), so nothing to remove. Closed: not reproducible; reopen if a nightly reds again.
