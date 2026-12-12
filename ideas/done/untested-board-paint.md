---
status: done
priority: medium
added: 2026-12-12
---

# Unit test for board-paint.ts

## Problem

src/game/scenes/board-paint.ts (paintItems and PieceLabelPool, moved out of Board.ts) had no test.

## Proposed fix

Add src/game/scenes/board-paint.test.ts with a mock Graphics and Text: pool reuse, hiding spares, label text and colour, itemStyle-driven painting.

## Test

`corepack pnpm exec vitest run src/game/scenes/board-paint`
