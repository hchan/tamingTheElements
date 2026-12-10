---
status: done
added: 2026-12-08
sim: no
size: S
---

# Arena audio disposer idempotent spy

The test "the disposer removes the listeners if no gesture ever came, and is idempotent" in `src/game/audio/arena-audio.test.ts` passes even without the `disposed` guard, because the fake target stores listeners in Sets. Count removeEventListener calls instead: after two `off()` calls it must be exactly 3. Test only; do not change `arena-audio.ts`.
