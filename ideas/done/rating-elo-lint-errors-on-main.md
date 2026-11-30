---
status: done
added: 2026-11-29
---

# rating-elo.ts and its test fail lint on main (6 errors)

Files: src/game/app/rating-elo.ts, src/game/app/rating-elo.test.ts
Sim: no
Size: S

`eslint` reports 6 `@typescript-eslint/restrict-template-expressions` errors (rating-elo.ts lines 43, 77; rating-elo.test.ts line 53), from commit 1f5736980 (ladder-elo). A full `gate:commit` runs lint over everything, so this can fail the nightly precheck on its own. Found by the gate-steps-test builder (2026-11-29).

## Acceptance
`pnpm exec eslint src/game/app/rating-elo.ts src/game/app/rating-elo.test.ts` is clean; behaviour unchanged (wrap numbers in String(), no logic edits); rating tests still pass.

## Progress
2026-11-29: done in branch rating-elo-lint; numbers wrapped in String(), eslint clean, no logic change.
