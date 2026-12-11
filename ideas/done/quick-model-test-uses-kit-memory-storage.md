---
status: done
sim: no
size: S
added: 2026-12-08
---

# online-quick-model.test.ts: use the kit's memoryStorage

The `rest store` tests define a local `mem(): Storage` with `key: () => null, length: 0`. `src/game/app/online-quick-kit.ts` already exports a full `memoryStorage()`. Import it and drop the local helper (node project: kit must not touch document/window at module load).
