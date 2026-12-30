---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# The Board stayed silent in three places

## Goal

A confirm that could do nothing got no answer; a resumed game did not say how long a side had held the Nexus (nothing else shows it); and a hero that won a fight onto a power point was not told of it, though a plain step there is.

## Files

`src/game/scenes/Board.ts`, `src/game/app/board-controller.ts`, `src/game/app/board-lines.ts`.

## Outcome

All three are said in the caption and the live region. Test: `src/game/scenes/board-said-lines.dom.test.ts`.
