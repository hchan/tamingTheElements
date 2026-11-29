---
status: brainstorm
added: 2026-11-29
---

# Unit-test arena teardown

sim: no | size: small | blocked-by: none

New src/game/scenes/arena-teardown.dom.test.ts: every part destroyed or cleared; all parts undefined does not throw; removeProbeHook deletes only arena and scene. Plan: ~/claudetmp/plans/s-slices-7.md. New test file only, no source change; fake scene helpers in src/game/fx/terrain-view-testkit.ts.
