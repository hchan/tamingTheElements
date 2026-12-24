---
status: done
added: 2026-12-24
priority: medium
---

# Show and sound the 30-tick Super hold

## Problem
From reading src/game, nothing is drawn or played while Super is held for the late hit; the cue, shake and wash start only at the cast (event 88). The player and the foe cannot see the hold building for its 0.6 s.

## Proposed fix
A fill on the Super box and a rising sound while the hold runs, read from the command and the meter in the view (no sim change). Stop both on release.

## Test
A unit test of the fill value at 0, 15 and 30 ticks, and a real-game screenshot mid-hold.

## Outcome
While a player's late Super hold runs, the Super box on the action bar fills from the bottom and a tone rises with it. Both stop on release, on the cast and at round end; a pause or a hit-stop silences the tone. Nothing shows for a CPU or online foe (the foe therefore still gets no warning), and in local two-player each player's own box fills. Reduced motion has the same look: the level moves only with the hold. No sim change: the progress is counted in the view from the held button and the game clock, and `src/game/scenes/super-hold-notice.test.ts` pins the 30-tick length against the sim (also `src/game/hud/action-bar-view.test.ts` and `src/game/audio/arcade-audio.test.ts`).

The mid-hold real-game screenshot is still owed ([late-super-hold-cue-screenshot](../brainstorm/late-super-hold-cue-screenshot.md)), and the tone has not been listened to.
