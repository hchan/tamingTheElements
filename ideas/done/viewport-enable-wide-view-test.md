---
status: done
sim: no
size: S
added: 2026-12-08
---

# enableWideView test

`enableWideView(scene, max)` in `src/game/boot/viewport.ts` has no test. Pin it in `src/game/boot/viewport-wide.test.ts`: immediate `setGameSize`, resize refit, returned `off`, shutdown restore, destroy unhook.
