---
status: brainstorm
added: 2026-11-29
---
# Unit test for src/game/replay/playtest-recorder.ts

sim: no | size: small | blocked-by: none

Add src/game/replay/playtest-recorder.test.ts (sibling; no Phaser or DOM unless the module needs it, then name it .dom.test.ts) covering the module's exported behaviour and defaults. Mutation-check one rule. Files: the new test, plus moving this idea to ideas/done/.
