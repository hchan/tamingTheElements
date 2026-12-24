---
status: idea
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
