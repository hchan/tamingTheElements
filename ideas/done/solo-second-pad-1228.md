---
status: done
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
- `src/game/platform/input/pad-hand.ts`
- `src/ui/screens/pick-input.ts` (comment only)
- `src/game/app/join-in-pad.ts` (comment only)
- `src/game/app/solo-second-pad.dom.test.ts`

## Outcome

It was true in menus, in one-player fights, in fights a friend may join and Online. The pad last pressed in a menu is now Player 1's.
In a one-player fight (Online too) the seated pad keeps its seat once pressed in that fight, and until then a press on another pad
takes over. While a friend may join, that happens only when no pad of Player 1's is known, they do not play by keyboard and the
press is not Start. Two-player seats never move on a button. Tests are in `src/game/app/solo-second-pad.dom.test.ts`.
Not tried on real gamepads or in a browser.
