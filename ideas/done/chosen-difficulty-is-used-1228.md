---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# The computer plays at the difficulty the player chose, everywhere

Follow the chosen level (Easy, Normal, Hard) from the menu to the fight and fix the places that drop it: Versus, the Board, World Tour, Survival, Ladder, Daily, Training, and damaged saved values.

## Findings

- The computer's moves on the Board ignored the chosen level: `src/game/app/board-ai-turn.ts` called `chooseBoardMove` without it, so Easy moved as Normal. The fights already used the level.
- Versus, 1v1, SIM_VERSION 189, computer on both sides (not a human), 24 heroes each against two others, sides swapped, 96 matches a row: Normal beat Easy 96 to 0, Hard beat Normal 65 to 31.

## Files

- `src/game/app/board-ai-turn.ts`
- `src/game/app/board-ai-turn.test.ts`
- `src/game/app/chosen-level-reaches-every-hero.test.ts`

## Outcome

On Easy the computer now makes Easy moves on the Board, not Normal ones. Hard moves as Normal there on purpose, because the core's Hard board play is no stronger ([board-hard-moves-stronger](../brainstorm/board-hard-moves-stronger.md)); Hard shows in the fights.

Test `src/game/app/board-ai-turn.test.ts` failed before the fix (0 of 40 openings differed between Easy and Normal). `src/game/app/chosen-level-reaches-every-hero.test.ts` pins that every computer hero, partners too, gets the picked level and that a damaged value plays as Normal.

Checked in code and found right: Versus Rematch, Restart, back to the form, join-in and the results line; a page reload resets the whole form; a saved Board game keeps its level and an old one plays as Normal; World Tour levels and the retry easing match the stage and loss cards; Survival, Ladder, Daily and Training use their stated levels.
