---
status: brainstorm
added: 2026-11-29
---
# Test pose-layer.ts smoothing arrays against pose-layer-test-kit

sim: no | size: small | blocked-by: none

src/game/views/pose-layer.ts has no test. Using the existing pose-layer-test-kit (FakeImage, rig()), add src/game/views/pose-layer.test.ts covering the per-slot smoothing array interaction (a slot reused by a new entity must not inherit the previous smoothing state) and the dead/benched hide path. Mutation-check one rule. Files: the new test, plus moving this idea to done.
