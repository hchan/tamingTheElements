---
status: done
sim: no
size: S
added: 2026-12-08
---

# platform-setting tests share one memory store

record-setting.test.ts and tutorial-setting.test.ts each define a Map-backed `memory()` Storage fake. Move it to `src/game/platform/memory-store-kit.ts` (`memoryStore()`, with a `data` map) and import it in both tests, keeping every assertion.
