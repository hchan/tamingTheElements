---
status: done
added: 2026-12-24
priority: medium
class: bug
sim: no
---
# Online sounds and headroom

Items 1 to 3 of `ideas/brainstorm/sound-leftovers-1224.md`:

1. Online matches play the same synth cues as a local fight, for the local side, once each through a rollback.
2. A music duck or KO cut ends in real time while the game is paused.
3. A limiter between the master output and the destination, so loud moments do not clip.

## Outcome

Nobody has listened to any of it. What is still open is in `ideas/brainstorm/sound-leftovers-1224.md`.

1. `src/game/app/battle-sound.ts` mounts the synth layer for local and online fights. The cues follow the local side.
   Online events come through the same play-once filter as samples and sparks; once-a-round stingers that a rollback
   moves are dropped (`MovedStingers`). Tests: `src/game/app/online-sounds.dom.test.ts`,
   `src/game/audio/moved-stingers.test.ts`.
2. The KO cut is a window on the manager beside the duck, and the Arena updates both every frame, also while paused.
   Test: `src/game/scenes/arena-duck-pause.dom.test.ts`.
3. `src/game/audio/limiter.ts`, one per audio context. Wiring only is tested: `src/game/audio/limiter.test.ts`.
- The heal chime plays again: the view called it on the audio wrapper instead of its manager, and the tests faked the wrong shape (`src/game/fx/heal-fx.test.ts`).
- Checked in Chromium on 2026-12-24 with two pages in one online match (temporary spec, deleted): the FIGHT! cue played
  exactly once on each side. Two copies of the ice shock cast at once would peak at 2.14 and came out of the limiter at
  0.77. Not covered there: the KO, round-end and match-end cues. The test match ended on its tick limit, which gives no
  `matchEnded` event and so no cue.
