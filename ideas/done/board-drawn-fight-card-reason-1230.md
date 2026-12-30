---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# A drawn Board fight did not say why the defender won

## Goal

After a drawn contest the Arena showed DRAW, then the Board card and spoken line said only that the defender won and the attacker was out.

## Files

`src/game/scenes/board-fight-runner.ts`, `src/game/scenes/Board.ts`, `src/game/app/board-result-card.ts`.

## Outcome

The card and the spoken line now add "The fight was a draw, so the defender keeps the square."

Test: `src/game/scenes/board-scene-arena.dom.test.ts`.
