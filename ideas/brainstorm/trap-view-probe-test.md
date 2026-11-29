---
status: brainstorm
added: 2026-11-29
---

# Unit-test trap-view probe

sim: no | size: small | blocked-by: none

New src/game/fx/trap-view.test.ts: probe undefined before mount and after shutdown; one trap gives one marker with drawnL <= x <= drawnR. Plan: ~/claudetmp/plans/s-slices-7.md. New test file only, no source change; fake scene helpers in src/game/fx/terrain-view-testkit.ts.
