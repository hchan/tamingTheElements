---
status: idea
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
