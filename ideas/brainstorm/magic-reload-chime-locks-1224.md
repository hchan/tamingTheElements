---
status: idea
added: 2026-12-24
priority: medium
sim: no
size: S
---

# magic-reload-chime-locks-1224

Goal: the Element "ready again" chime uses the lock the sim applies with magic on. `ELEMENTAL_READY_TICKS`
(src/game/audio/arcade-cues.ts) holds the magic-off cooldowns, so with magic on fire chimes at 1750 ticks instead of 750 and
water at 1250 instead of 500. The view's `actionBar(team).elemental.cooldownTicks` now carries the applied lock.

Files: src/game/audio/arcade-cues.ts, src/game/audio/arcade-audio.ts

Test: with magic on the chime is due after the magic lock; with magic off the timing is unchanged.

Acceptance: hashes unchanged.
