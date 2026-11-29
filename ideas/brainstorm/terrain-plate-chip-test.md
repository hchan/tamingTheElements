---
status: brainstorm
added: 2026-11-29
---

# Test terrain-plate drawChipPlate

sim: no | size: small | blocked-by: none

New src/game/fx/terrain-plate.test.ts with a fake Graphics recorder: drawChipPlate is deterministic and varies by stage, seed and high-contrast. Mutation: ignore stage, or nondeterministic jitter. Plan: ~/claudetmp/plans/s-slices-6.md (slice details). New test file only, no source change.
