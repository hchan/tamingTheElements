---
status: in-progress
added: 2026-12-23
size: S
priority: high
sim: no
class: chore
---

# E2E boot: do not preload audio in test builds (slice S3 of e2e-30min-cheaper-boot-1221)

Goal: in dev/test builds the 35 sound files (last assets to finish, 0.2-0.4 s of a 1.8 s arena boot, estimate from the S1 profile) are not on the Preload path unless the URL has `?ff=audio`. Production unchanged.
Files: src/game/assets/load-list.ts, src/game/scenes/Preload.ts, src/game/assets/load-list-audio-defer.test.ts.
