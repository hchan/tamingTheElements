---
status: done
added: 2026-12-08
sim: no
size: S
---

# arena-feeds test cast helper

Replace repeated inline `as unknown as X` casts in src/game/scenes/arena-feeds.test.ts with one module-level `cast<T>` helper. No assertion changes; cast count drops from 7 to 0.
