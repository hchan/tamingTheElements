---
status: brainstorm
added: 2026-11-29
---

# Unit-test super-cut fx

sim: no | size: small | blocked-by: none

New src/game/fx/super-cut.dom.test.ts (mock super-view, cutin-view, cutin-gate): tte:super-cut fires once per call; no superCut when view undefined; showCutin only when shouldCutin; side -1 when casterX < 640. Plan: ~/claudetmp/plans/s-slices-7.md. New test file only, no source change; fake scene helpers in src/game/fx/terrain-view-testkit.ts.
