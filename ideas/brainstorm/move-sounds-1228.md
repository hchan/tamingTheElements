---
status: idea
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# A called partner's move, a Run start and every Super are now heard

Hunt for bugs a player would hear: a move with no sound or the wrong sound, a sound played twice, a sound for a
refused move, sounds still running after pause or leaving, an ignored volume or mute, an important cue dropped by the
voice cap, and overlapping stage music.

## Files

- src/game/scenes/arena-feeds.ts
- src/game/scenes/arena-tick-pipeline.ts
- src/game/audio/arcade-cues.ts
- src/game/audio/arcade-cues.test.ts
- src/game/audio/arcade-audio.test.ts
- src/game/scenes/assist-cast-sound.dom.test.ts
- tests/repo/presentation-coverage.test.ts

## Outcome

- A called partner's cast was silent in a live team fight: the sim puts the partner's cooldown back, so the action-bar
  detector never saw it. It now plays that ability's sound and the element cast cue from `assistCast`.
  Test: `src/game/scenes/assist-cast-sound.dom.test.ts`.
- The Super cue could be dropped by a full voice pool. It now ignores the cap and keeps the repeat gap.
  Test: `src/game/audio/arcade-cues.test.ts`.
- Run made no sound, on purpose until now (the HUD box and the moving hero). It now plays the Dash whoosh, the closest
  existing sound. Test: `src/game/audio/arcade-cues.test.ts`.

Seen but left alone: a replay still plays the hit synth and the status cues, although the docs say replays play stage
music only. Nothing was checked by ear or in a browser.
