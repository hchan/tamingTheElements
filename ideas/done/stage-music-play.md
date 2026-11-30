---
status: done
added: 2026-11-30
---

# Play the per-element stage music score

Player for `src/game/audio/stage-music-score.ts`: `StageMusicPlayer` (`src/game/audio/stage-music-player.ts`) schedules the score's bass and pad notes as oscillators on the existing AudioManager music bus (so master gain, mute and the music volume slider apply), with a look-ahead `tick()`. Part of per-stage music in [audio-and-music](../brainstorm/audio-and-music.md).

## Progress

- DONE slice: player module plus unit test with a fake context.
- DONE slice: started on arena enter via `mountStageMusic` (arena-setup.ts, called from Arena.ts; `tick()` per frame, `dispose()` in the scene cleanups), shipped as [stage-music-hook](../done/stage-music-hook.md). This WP added the `mountStageMusic` unit test (mutation-checked: dropping the cleanup fails 2 tests).
