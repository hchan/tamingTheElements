---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# R shows a computer hero's true reach, power points included

## Goal

The reach preview of a computer hero is the reach it will have on its turn.

## Files

- `src/game/app/board-reach.ts`
- `src/game/app/board-frame.ts`
- `src/game/app/board-reach.test.ts`

## Outcome

The preview works out the other side's bonus from the power points it holds now. Test: `src/game/app/board-reach.test.ts`
(showed 9 squares where the hero could reach 16).
