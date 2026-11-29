---
status: brainstorm
added: 2026-11-29
---

# Unit-test defence-rope draw

sim: no | size: small | blocked-by: none

New src/game/fx/defence-rope.test.ts: grow 0 returns 0 and draws nothing; grow 1 draws on back and front; dark rim 0x2a1a08 drawn before the rope colour. Plan: ~/claudetmp/plans/s-slices-7.md. New test file only, no source change; fake scene helpers in src/game/fx/terrain-view-testkit.ts.
