---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# The computer plays at the difficulty the player chose, everywhere

Follow the chosen level (Easy, Normal, Hard) from the menu to the fight and fix the places that drop it: Versus, the Board, World Tour, Survival, Ladder, Daily, Training, and damaged saved values.

## Findings

- The computer's moves on the Board ignore the chosen level: `src/game/app/board-ai-turn.ts` calls `chooseBoardMove` without it, so it always moves as Normal. The fights already use the level.

## Files

- `src/game/app/board-ai-turn.ts`
- `src/game/app/board-ai-turn.test.ts`
