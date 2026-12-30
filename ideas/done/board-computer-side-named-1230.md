---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# The Board does not say which lines are about the computer

## Goal

A screen-reader user moving the cursor heard "Earth square, Sindarosa, 100 health." for either side's hero. After a
computer turn, "Nexus held for 2 turns of 3." did not say that the computer was one turn from winning.

## Files

`src/game/app/board-controller.ts`, `src/game/app/board-lines.ts`.

## Outcome

The cursor line says "computer's" before a computer hero, and the computer's Nexus hold reads "The computer has held the
Nexus for 2 turns of 3." The player's own lines are unchanged. Test: `src/game/scenes/board-computer-side.dom.test.ts`
(both cases failed before the fix). No browser run.
