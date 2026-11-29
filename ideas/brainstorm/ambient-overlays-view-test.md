---
status: brainstorm
added: 2026-11-29
---

# Unit-test ambient overlay handle

sim: no | size: small | blocked-by: none

New src/game/fx/ambient-overlays-view.test.ts for the overlay handle lifecycle (create, update, destroy) using the fake-scene pattern of src/game/fx/weather-view.test.ts. Mutation: skip destroy of one layer. Plan: ~/claudetmp/plans/s-slices-6.md. New test file only, no source change.
