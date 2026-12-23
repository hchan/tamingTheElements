---
status: done
added: 2026-12-23
size: S
priority: high
sim: no
class: chore
---

# E2E boot: do not preload audio in test builds (slice S3 of e2e-30min-cheaper-boot-1221)

Goal: in dev/test builds the 35 sound files (last assets to finish, 0.2-0.4 s of a 1.8 s arena boot, estimate from the S1 profile) are not on the Preload path unless the URL has `?ff=audio`. Production unchanged.
Files: src/game/assets/load-list.ts, src/game/scenes/Preload.ts, src/game/assets/load-list-audio-defer.test.ts.

## Outcome

Done. `loadAudioFor(testBuild, search)` in src/game/assets/load-list.ts; Preload skips the 35 sounds in dev/test builds unless `?ff=audio`; production unchanged. Pinned by src/game/assets/load-list-audio-defer.test.ts. No spec needed the opt-in (arcade audio is synth; arcade-audio, audio-mute, sfx-wiring, arcade-rounds: 7 passed, PC job 20261223-074851-short-4cbb84; smoke 12 passed, job 20261223-075028-short-427658). Boot saving not measured here (estimate 0.2-0.4 s per boot from the S1 profile).
