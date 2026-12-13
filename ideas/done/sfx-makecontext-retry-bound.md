---
status: done
added: 2026-12-13
priority: low
---

# Bound makeContext retries in sfx unlock

`unlock()` in `src/game/audio/sfx.ts` left the gesture listeners attached when `makeContext` threw or returned undefined, so every later gesture
retried forever. Fixed: after 3 such failures the listeners are detached. A failed synth chunk load and a refused resume keep their retry paths.
Tests in `src/game/audio/sfx-unlock-failure.test.ts` (throws and returns-undefined cases).
