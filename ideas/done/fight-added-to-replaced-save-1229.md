---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# A fight no longer adds its Snagged hero to a save started or imported in another tab

## Goal

Find where progress is lost or awarded twice. Case: New game or an import in another tab while a story fight is running.

## Files

- `src/game/app/flow-screens.ts`
- `src/game/app/flow-ctx.ts`
- `src/game/app/flow-results.ts`
- `src/game/app/fight-over-replaced-save.dom.test.ts`
- `docs/qa-regressions/2026-12-29-fight-added-to-replaced-save.md`

## Outcome

One fault. The fight still running in the first tab added its Snagged hero (and, for the last boss, the completed game) to the
new save. Now nothing is written over another game, whether it was replaced before the read or between the read and the write,
and the results say the fight was played on another save. Retry already refused this; the first write now does too.
Test: `src/game/app/fight-over-replaced-save.dom.test.ts` (two of its tests fail on the old code).

The other cases (leaving after the knockout, double presses, leaving mid-series, refused writes) showed no new fault: the
existing DOM tests for them pass.

Not proven: no browser run, not tried in two real tabs.
