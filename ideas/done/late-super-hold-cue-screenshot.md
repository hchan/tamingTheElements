---
status: done
added: 2026-12-24
priority: low
class: visual
---

# Screenshot and listen to the late Super hold cue

## Problem
The fill on the Super box and the rising tone ([late-super-hold-cue](../done/late-super-hold-cue.md)) are checked by unit tests only. No real-game frame of a mid-hold box exists, and nobody has heard the tone against the music.

## Proposed fix
In a real match, fill the meter, run the clock into the late window, hold Super for about 15 ticks and capture the action bar (Player 1, and local two-player for Player 2's small box). Check that the level reads over the icon and the ready glow, then tune the colour or volume if needed.

## Test
A PC e2e shot at mid-hold, named in this file's Outcome.

## Outcome
`tests/e2e/arcade-local.spec.ts` (long gate; the test ending "and the late Super hold fills each box") plays a local two-player
round into the late window and checks both "HOLD SUPER" meters, a half-filled Player 1 box at 15 ticks, the "Hold Super" notice
with no cast and the meter kept on an early release, Player 2's half-filled small box, and the cast on the 31st held tick. It reads
what the bar last drew (`hold` on `actionBarScreen`). Run it with `SHOT_DIR` to save the frames, for example
`.scratch/shots/late-super-hold-2-mid-hold.png`.

The fill reads clearly over the icon and the ready glow on both sizes, so no colour change was made. Seen and filed, not fixed:
[local-two-player-2-readout-overlapped](../brainstorm/local-two-player-2-readout-overlapped.md) (the notice lands on Player 2's
boxes) and, from the code, [local-player-2-hold-super-notice](../brainstorm/local-player-2-hold-super-notice.md).

**Still open:** nobody has listened to the rising tone, alone or against the music.
