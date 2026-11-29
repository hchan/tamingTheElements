---
status: brainstorm
added: 2026-11-29
---

# pose-projectiles-test unit test

sim: no | size: small | blocked-by: none

`src/game/views/pose-projectiles.ts` has no dedicated test. Add `src/game/views/pose-projectiles.test.ts` (plain node) covering its exported pure functions: normal cases, boundaries and one degenerate input. If it needs Phaser or DOM, stop and report instead. Mutation-check one assertion before committing.
