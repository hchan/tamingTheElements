---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---

# Trim own-element-fx e2e from 5 arena boots to 3 per night

Goal: tests/e2e/own-element-fx.spec.ts boots the arena 5 times (about 16 s each, 81 s recorded). Fold the 'both teams show
the effect' test into the loop case (after the leave check, call placeAt(rects, true) and expect teams [0,1]), and rotate the
sindarosa/cyclonius RACES entries by UTC day with pickDaySubset (2 slots). TTE_E2E_OWN_ELEMENT_FULL=1 or SHOT_DIR runs both.
The painter is already pinned by src/game/fx/own-element-view.test.ts and src/game/fx/own-element-fx.test.ts.

Acceptance: about 32 s of the recorded 81 s saved per nightly run (estimate). Both races still run within 2 days, and the
two-team assertion is kept.

## Outcome

Done. The both-teams check is folded into the race loop case (after the leave check: placeAt(rects, true), teams [0,1]); the
sindarosa/cyclonius entries rotate by UTC day (pickDaySubset, 2 slots); TTE_E2E_OWN_ELEMENT_FULL=1 or SHOT_DIR runs both.
Measured on the PC short lane (sum of test times): before 5 tests 86.6 s (9.2+21.6+24.2+19.0+12.6); after, default night
3 tests 56.7 s (10.0+30.1+16.6); full flag 4 tests 79.2 s. PC load made the per-test times noisy (the water test took 24 to 30 s),
so the saving is one arena boot per night in the default run and two in the 2 days average (the both-teams boot goes away
always; one race boot every other night). tools/ci/e2e-durations.json srcTests 4 -> 3.
