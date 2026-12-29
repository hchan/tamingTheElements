---
status: done
added: 2026-12-29
priority: medium
sim: no
---
# Golden replays for the SIM_VERSION 192 rules

The determinism review of SIM_VERSION 192 found that no golden replay exercises its new rest rule, its wall-shot rule or its
time-over (sudden death) rule, so a later change or a browser engine difference could alter them without a golden going red.

## Outcome

Confirmed: with each rule disabled locally, the golden tests that existed all stayed green. Three hand-scripted Arcade goldens
(`tools/gen/arcade-rules.ts`, 1v1 and 2v2) now reach them: `arcade-rest-walls` (rest tick above the cap; point-blank shot at
the left wall, and one parried there), `arcade-top-wall` (the same far-corner test at the top wall) and `arcade-time-over`
(a draw only when life is floored once per team, then a sudden-death draw only against the starting share). Each rule, when
disabled, turns its golden red in `tests/repo/replay-fixtures.test.ts`, and `tests/repo/arcade-rules-golden.test.ts` asserts
from the events that each script still reaches its rule. The names are in `tests/browser/determinism.browser.test.ts` for the
cross-browser run. No sim, existing golden, baseline or SIM_VERSION change.

Also fixed in that browser test: its 2v2 Classic re-recording still used `DEFAULT_SIM_FLAGS`, which SIM_VERSION 192 changed, so
it was red in Chromium and WebKit; it now uses `CLASSIC_GOLDEN_FLAGS` like `tools/gen/record-golden.ts`.
