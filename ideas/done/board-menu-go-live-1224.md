---
status: done
priority: medium
added: 2026-12-24
sim: no
size: S
blocked-by: board-fight-playable-1224, board-look-hero-tokens-1224, versus-montage-go-live-1224
---

# board-menu-go-live-1224

Goal: Ship the Board. Placement under the owner's 2026-12-23 decide-everything rule: the built, unticked Board toggle on Versus. Leave it off World Tour, because the board run does not use the tour ladder. Remove the boardMenu flag for Versus and close board-menu-placement-owner with that decision.

Files: src/game/platform/flags.ts, src/game/app/board-menu-option.ts, src/game/app/board-route.ts, src/game/app/arcade-versus.ts, src/game/app/tour-cards.ts, tests/e2e/board-toggle.spec.ts

Test: src/game/app/board-menu-option.test.ts and src/game/app/board-route.test.ts expect the Versus toggle and route with no flag and null for the tour; they fail on main.

Acceptance: Versus with Board unticked is unchanged; ticked opens the board; copy has no mode words; real-game screenshot.

## Outcome

The Board is live for players: the unticked Board toggle is on the Versus screen for everybody (in the free cell of the options grid, beside Arena), with no URL flag. Unticked Versus behaves as before. World Tour has no toggle and its board wiring and copy are removed. The `boardMenu` flag is gone; `boardDemo` stays.

- The result card now shows the winner's board health after the move (the same number as the caption), not the Arena's.
- With Board ticked the board drafts its own teams and the computer plays the other side, so "Who plays", team, AI level, handicap, arena, the hero grid, the team stacks and Random are switched off and dimmed (the earlier choices come back on untick), the line reads "Heroes are drawn for you; you face the computer", the button reads Start, and it works with empty hero slots.
- Tests: `src/game/app/board-menu-option.test.ts`, `src/game/app/board-route.test.ts`, `src/game/app/board-route-screens.dom.test.ts`, `src/ui/screens/board-toggle.dom.test.ts`, `src/game/scenes/board-scene.dom.test.ts` (card health), `tests/e2e/board-toggle.spec.ts` (long gate: visual).
