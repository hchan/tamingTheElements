---
status: done
added: 2026-12-08
sim: no
size: S
---

# primeSfx test

`primeSfx()` (src/game/audio/sfx.ts) had no test. Add `src/game/audio/sfx-prime.dom.test.ts` pinning that priming creates the shared sfx once
(a second call arms no further listeners) and arms the first-gesture unlock, so the first pointerdown or keydown creates and resumes the AudioContext.
