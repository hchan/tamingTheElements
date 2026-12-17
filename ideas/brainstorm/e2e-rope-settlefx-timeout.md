---
status: brainstorm
added: 2026-12-16
priority: high
sim: no
size: S
---

# pseudo3d-rope settleFx times out at 240 s on the loaded PC

tests/e2e/pseudo3d-rope.spec.ts 'a Snag rope is still closed at the pulse high and low points' hit its 240 s timeout on every run (3 repeats x 2 attempts) on the PC at load ~20 (2026-12-17). settleFx ran 150 double-rAF frames twice under SwiftShader.

Fix: single rAF per frame, then poll arena.shockFx() until no pop or ring remains; raise the test timeout. Assertions unchanged.

Acceptance: `pnpm e2e -- tests/e2e/pseudo3d-rope.spec.ts --repeat-each 3` green via the router; tests/repo/e2e-raw-waits.test.ts green.
