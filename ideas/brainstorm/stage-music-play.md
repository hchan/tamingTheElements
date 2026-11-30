---
status: idea
added: 2026-11-30
---

# Play the per-element stage music score

Player for `src/game/audio/stage-music-score.ts`: `StageMusicPlayer` (`src/game/audio/stage-music-player.ts`) schedules the score's bass and pad notes as oscillators on the existing AudioManager music bus (so master gain, mute and the music volume slider apply), with a look-ahead `tick()`. Part of per-stage music in [audio-and-music](audio-and-music.md).

## Progress

- DONE slice: player module plus unit test with a fake context.
- OPEN slice: start it on arena enter (needs the stage's element in `arena-setup.ts`/`Arena.ts`, call `tick()` per frame, `dispose()` on teardown); see [stage-music-hook](../done/stage-music-hook.md).
