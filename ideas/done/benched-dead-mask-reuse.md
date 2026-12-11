---
status: done
added: 2026-12-08
sim: no
size: S
---
# Benched/dead mask literal reuse

Seven src/game files wrote the benched/dead flag mask as `16 | 32`; replace with `EntityFlag.benched | EntityFlag.dead` (as aim-view.ts does) and guard with tests/repo/no-literal-benched-dead-mask.test.ts.
