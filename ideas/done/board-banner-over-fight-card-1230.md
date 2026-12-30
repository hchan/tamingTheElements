---
status: done
added: 2026-12-30
priority: low
size: S
sim: no
class: bug
---

# The power point banner covers the fight result card

## Goal

A side that takes all six power points and fights within the banner's 3 s saw the banner stay over the result card.

## Outcome

Any card takes the banner down, as the end card already did. Test: `src/game/scenes/board-banner-under-card.dom.test.ts`
(failed before the fix). No browser run.

## Files

- `src/game/scenes/Board.ts`
