---
status: brainstorm
added: 2026-11-29
---

# arena-online-step-test unit test

sim: no | size: small | blocked-by: none

`src/game/scenes/arena-online-step.ts` has no dedicated test. Add `src/game/scenes/arena-online-step.test.ts` (plain node) covering its exported pure functions: normal cases, boundaries and one degenerate input. If it needs Phaser or DOM, stop and report instead. Mutation-check one assertion before committing.
