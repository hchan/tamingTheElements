---
status: idea
added: 2026-12-28
priority: high
size: small
sim: no
class: bug
---

# A person playing alone can use whichever connected gamepad they hold

## Goal

Player 1 is seated on the first connected pad. When a computer lists an idle device first, the pad in the player's hands may do nothing. In menus and in one-player fights the pad that is actually pressed becomes Player 1's.

## Files

- `src/game/platform/input/pad-select.ts`
- `src/game/platform/input/pad-join.ts`
- `src/game/platform/input/pad-used.ts`
- `src/game/scenes/arena-input.ts`
- `src/ui/pad-nav.ts`
- `src/game/app/arcade-results-view.ts`
