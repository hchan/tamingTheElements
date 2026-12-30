---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---

# Start on both pads in the same frame pauses

## Goal

In a two-player fight both pads are read in the same frame, so Start pressed by both at once paused and resumed (or
resumed and paused) and nothing happened.

## Files

- `src/game/scenes/arena-input.ts`
- `src/game/scenes/arena-input-both-start.test.ts`

## Outcome

Confirmed by `src/game/scenes/arena-input-both-start.test.ts`, which failed before the fix.

Not proven: no browser run and no real gamepad.
