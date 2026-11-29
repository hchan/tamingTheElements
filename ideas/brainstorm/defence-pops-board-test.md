---
status: brainstorm
added: 2026-11-29
---

# Unit-test defence-pops board

sim: no | size: small | blocked-by: none

New src/game/fx/defence-pops.test.ts: at most POP_POOL words; reset empties; publish writes the rects destroy withdraws (stub RenderView). Do not overlap merge-hud-fx-splits. Plan: ~/claudetmp/plans/s-slices-7.md. New test file only, no source change; fake scene helpers in src/game/fx/terrain-view-testkit.ts.
