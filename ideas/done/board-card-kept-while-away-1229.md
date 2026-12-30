---
status: done
added: 2026-12-29
priority: low
size: S
sim: no
class: bug
---
# The World Tour board's contest result card goes while the player is away

## Goal

A player who switches tab while the result of a contest is on screen should still find it on return.

## Outcome

The card leaves by itself after 8 s of wall-clock time, and that time went on in a hidden tab, so the first frame back removed it.
A blur, a hidden tab, or a sleep that sends neither (a gap in the wall clock between frames) now gives the card its full 8 s again.

Test: `src/game/scenes/board-card-hidden.dom.test.ts` (failed before the fix). No browser run and no real sleep.

## Files

- `src/game/scenes/Board.ts`
- `src/game/platform/wake-watch.ts`
- `src/game/scenes/board-card-hidden.dom.test.ts`
