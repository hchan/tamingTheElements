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
- `src/game/app/join-in-pad.ts`
- `src/game/app/solo-second-pad.dom.test.ts`

## Outcome

It was true in menus, in one-player fights, in fights a friend may join and Online. The pad whose button was last pressed in a menu
is now Player 1's. In a one-player fight (Online too) the seated pad keeps its seat once used in that fight, and until then a button
on another pad takes over. That press may be a bump, so a button on the pad that lost the seat takes it back. A stick alone never
moves the seat or the menus, because sticks drift. Two-player seats never move on a button.

While a friend may join and Player 1 is not at the keys, the seat moves to the pad known as theirs or to the first listed one, and
with no pad known to any. A pad taken with none known is only lent: its Start stays the friend's join, and a Player 1 key, the first
pad's button or the friend's hero pick gives the seat back. A known pad that slept is taken up again when pressed.

Where two rules clashed, never being worse than before won:

- Start on a lent pad opens the friend's join, so a mouse-only player on that pad cannot pause with it.
- A button on the pad that lost the seat takes it back even after the new pad was played, although that pad may be a friend's.
- A keyboard key takes the seat back from a lent pad even when the pad was Player 1's own.

Known limit: a second pad pressed in the menus and again in the fight before Player 1's first press, after a mouse start, still
holds the seat.

Tests are in `src/game/app/solo-second-pad.dom.test.ts`. Not tried on real gamepads or in a browser.
