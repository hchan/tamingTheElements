---
status: brainstorm
added: 2026-11-29
---

# pose-slots unit test

sim: no | size: small | blocked-by: none

`src/game/views/pose-slots.ts` (38 lines) has no test. Add `src/game/views/pose-slots.test.ts` (plain node) for its exported pure helpers: normal, boundary and degenerate inputs. Mutation-check one assertion. Stop and report if it needs Phaser or DOM.
