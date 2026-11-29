---
status: brainstorm
added: 2026-11-29
---

# Test hud-classic-row

sim: no | size: small | blocked-by: none

New src/game/hud/hud-classic-row.test.ts with a fake scene and ./hud-ctx mocked: hide, healing colour, reduce-motion alpha, hideFrom, destroy. Mutation: hideFrom loop bound, or drop the reduce-motion guard. Plan: ~/claudetmp/plans/s-slices-6.md (slice details). New test file only, no source change.
