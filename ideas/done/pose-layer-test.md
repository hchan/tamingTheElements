---
status: done
added: 2026-11-29
sim: no
size: S
---

# pose-layer.ts has no test

Closed without work: `git grep` shows `src/game/views/pose-layer.ts` is imported by `pose-layer-test-kit.ts` and covered by
`pose-layer.test.ts`, `pose-layer-poses/melee/walk/sheets/projectiles.test.ts` (about 1270 lines in all). The premise was wrong.
