---
status: brainstorm
added: 2026-11-29
---
# Test columnEnvelope scaling and alphaPm ghost alpha in pose-projectiles

sim: no | size: small | blocked-by: none

pose-projectiles.test.ts (merged) skips columnEnvelope scaling and the alphaPm ghost-alpha path. Extend src/game/views/pose-projectiles.test.ts with cases for both (scaling at the column's start, middle and end; alphaPm 0, 500 and 1000 permille). Mutation-check one rule. Files: that test only, plus moving this idea to done.
