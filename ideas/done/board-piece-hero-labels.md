---
status: done
priority: medium
added: 2026-12-12
parent: ideas/epics/archon-board-game.md
sim: no
---

# Board demo pieces show which hero they are

## Problem

In `?ff=boardDemo` all 16 pieces are identical discs per side; a player cannot tell the heroes apart.

## Proposed fix

Each piece shows a 3-letter hero abbreviation centred on the disc, in a colour that contrasts with the side colour, plus a thin element-colour ring. Pure mapping in `src/game/app/board-piece-label.ts`; the scene draws it with pooled Text objects (`src/game/scenes/board-paint.ts`).

## Test

`board-piece-label.test.ts` (unique labels for the roster, contrast per side, one label per piece); board-scene dom tests; `tests/e2e/board-power-points-shot.spec.ts` screenshot.
