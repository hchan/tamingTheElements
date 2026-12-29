---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# A drawn Board fight favoured the hero with more raw life

## Goal

The Board gave a fight with no winner to the side with more life points left, so a hero with a larger maximum had a built-in edge. Time over in the Arena compares each hero's share of their own maximum life, and FUN-DESIGN 2.30 says a drawn Board fight is judged "as in a normal round".

## Files

`src/game/scenes/board-fight-runner.ts`, `src/ui/screens/help-board.ts`, `docs/FUN-DESIGN.md` 2.30.

## Outcome

- Arena (what players see): a match is only drawn when its sudden-death round ends level by the time-over rule, which measures from the sudden-death starting life. The Board no longer judges it a second time on raw life: the defender keeps the square. Comparing against the full maximum instead would hand it to whichever starting life rounded down less.
- Headless runner (tests only): at the tick cap, the larger share of maximum life wins, compared by cross-multiplication; a tie holds for the defender.
- Help's Board section states the new rule.
- The round-limit rule for the whole board (total team health) is unchanged.

Tests: `src/game/scenes/board-fight-runner.test.ts`, `src/game/scenes/board-scene-arena.dom.test.ts`.
