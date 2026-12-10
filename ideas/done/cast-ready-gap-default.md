---
status: done
sim: no
size: S
added: 2026-12-08
---

# Cast ready-gap default untested

`READY_GAP_TICKS` (25) in `src/game/audio/cast-sounds.ts` is private and the min-gap test builds `new ReadyChimeThrottle(25)`, so the default the app uses is untested. Export the constant and use the default constructor in the test.
