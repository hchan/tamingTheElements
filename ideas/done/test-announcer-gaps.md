---
status: done
added: 2026-12-02
---

# Announcer test gaps

sim: no, size: S.

## Problem

`src/game/a11y/announcer.ts` has tests in `a11y.test.ts`, `live-region.test.ts` and `live-region.dom.test.ts`. Reading them, the real gaps are: the matchEnded "Rounds X to Y." suffix (best-of-3 score, including a missing `won1` and a draw) is untested; `tagNotReady` is only checked at 1 and 101 ticks, not at the 50/51 tick rounding boundary; `elementalCast` with element 0 (the empty table slot) and a negative element are untested. The transient repeat window, the `pending` and `queued` getters and an unknown element kind (5) are already covered.

## Proposed fix

Add the missing cases in a new `src/game/a11y/announcer-gaps.test.ts` (a11y.test.ts is near the 250-line guideline). No source change unless a case shows a real bug.

## Test

`corepack pnpm exec vitest run src/game/a11y/announcer-gaps.test.ts`; mutation check: change the Rounds suffix text or `s === 1` and see the new test fail.
