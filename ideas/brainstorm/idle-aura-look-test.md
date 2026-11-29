---
status: brainstorm
added: 2026-11-29
---

# Unit-test idle-aura-look helpers

sim: no | size: small | blocked-by: none

New src/game/fx/idle-aura-look.test.ts for the pure helpers (sstep, wallFade, life, count, put). Mutation: wallFade window 24 -> 12, or put returns the wrong index. Plan: ~/claudetmp/plans/s-slices-6.md (slice details). New test file only, no source change.
