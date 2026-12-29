---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# A spare gamepad still counts as a player's in two cases

## Goal

1. Two players from the menu with Player 2 on the keyboard: a spare pad pressed earlier is not Player 2's, so unplugging it
   pauses nothing.
2. A second pad bumped before Player 1's first press in the fight: pulling Player 1's pad still pauses.

## Files

- `src/game/platform/input/pad-used.ts`, `pad-join.ts`
- `src/game/scenes/arena-input.ts`
- `src/game/app/arcade-versus.ts`

## Acceptance

Each fault has a test that fails without the fix.

## Outcome

Both faults were real; the tests named here failed before the fix.

- Keyboard Player 2: a key of theirs on the two-player hero picker is remembered. The pad their seat is dealt then counts as
  theirs only once it is pressed again. Test: `src/game/app/arena-pad-lost-before-fight.dom.test.ts`.
- Bumped second pad: the pad Player 1's seat was taken from on one press is still missed. A second press on the new pad makes
  the old one spare. So a player who switched pads with a single press and then pulls the old one now gets a pause. Test:
  `src/game/app/solo-second-pad.dom.test.ts`.

Limits: the game has nothing to go on when Player 2 presses none of their picker keys (a mouse pick, a team kept from the last
visit), so the spare still counts then. A spare seated for a Player 1 on the keyboard in a two-player fight also still counts.
The words over Player 2's boxes are unchanged. Not checked with a real gamepad.
