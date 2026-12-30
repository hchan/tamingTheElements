---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# Replay Viewer: stepping frame by frame piles up sparks and damage numbers

## Goal

Effects move on as the replay is stepped.

## Files

- `src/game/scenes/arena-playback.ts`
- `src/game/scenes/Arena.ts`
- `src/game/scenes/replay-as-played.dom.test.ts`

## Outcome

Real: a paused replay holds its frame-timed effects, and Step left them held, so every spark, ring and damage number of the
stepped ticks stayed on screen however far the replay was stepped. The effects and damage numbers now age for the one drawn
frame after each step.

Test: `src/game/scenes/replay-as-played.dom.test.ts`.

Not checked: no browser run, so the look while stepping has not been seen. One drawn frame ages the effects by that frame's
length, not by exactly one tick.
