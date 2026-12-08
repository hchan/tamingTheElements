---
status: done
added: 2026-11-30
---

# Unit test for pollLowHealth in arena-feeds

`pollLowHealth` (src/game/scenes/arena-feeds.ts) has no test. Cover it with a stub vignette `{set}` and a stub watch `{update}`: no announcer returns the passed vignette untouched; with an announcer the vignette gets the hp/maxHp fraction and `LOW_HEALTH` is said only when `watch.update` returns true; no active hero gives fraction undefined. No Phaser camera is built (vignette passed in). Size S, risk low.
