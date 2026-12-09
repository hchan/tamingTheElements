---
status: done
added: 2026-12-08
sim: no
size: S
---

# Test for src/game/audio/white-noise.ts

`whiteNoise(ctx)` has no test (pool-untested lists it). Add `src/game/audio/white-noise.test.ts` with a fake NoiseContext
(sampleRate 48000): mono buffer, length `sampleRate >> 1`, every sample in [-1, 1), not constant. No source changes.
