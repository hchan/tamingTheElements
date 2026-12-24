---
status: idea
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
