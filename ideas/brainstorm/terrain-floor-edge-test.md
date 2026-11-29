---
status: brainstorm
added: 2026-11-29
---

# Unit-test terrain floor edge colour helper

sim: no | size: small | blocked-by: none

New src/game/fx/terrain-floor-edge.test.ts for the floor-edge colour helper in src/game/fx (find it with git grep floorEdge). Use a .dom.test.ts only if Phaser is imported at runtime. Mutation: change a stage colour or an edge threshold. Plan: ~/claudetmp/plans/s-slices-6.md. New test file only, no source change.
